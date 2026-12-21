/* The owned studio front frames are the only pixel source. This is a 2D
   proportion preview; no user image, identity, or 3D geometry enters here. */
const width = 341;
const height = 512;
// Top-left front tile, in canvas pixels. Each contour pair goes from screen
// left to screen right, unlike the body-relative order of the pose landmarks.
// Neck = base at the collarbone, shoulders = outer shoulder seam, chest =
// torso sides, armpits = inner sleeve joins, sleeveEnds = outer short sleeve
// edges. Waist = tapered sides, hem = stock top's bottom corners, hips =
// outside trouser edges, cuffs = wrists.
// Hair is a polygon enclosing the hanging strands on MODEL B only.
const templates = {
  male: {
    center: 172, faceEnd: 91, shoulder: 116, waist: 193, hip: 245, crotch: 291,
    knee: 356, ankle: 462, wrist: 260, figureHeight: 470, waistHip: .87,
    armBand: [46, 52, 72, 96],
    contour: {
      neck: [[154,94],[191,94]], shoulders: [[116,113],[228,113]],
      chest: [[127,145],[217,145]], armpits: [[129,168],[215,168]],
      sleeveEnds: [[102,164],[242,164]], waist: [[131,193],[214,193]],
      hem: [[126,219],[218,219]], hips: [[123,245],[221,245]]
    },
    landmarks: [[220,116],[123,116],[212,245],[132,245],[200,356],[143,356],
      [198,462],[143,462],[229,193],[114,191],[227,260],[116,260]]
  },
  female: {
    center: 183, faceEnd: 93, shoulder: 111, waist: 183, hip: 239, crotch: 278,
    knee: 356, ankle: 465, wrist: 260, figureHeight: 473, waistHip: .78,
    armBand: [42, 48, 69, 94],
    contour: {
      // The short-sleeve frame has a lower collar and sloping cuffs. Its
      // right sleeve reaches farther out when the shoulders narrow.
      neck: [[169,96],[202,96]], shoulders: [[135,109],[238,109]],
      chest: [[145,140],[223,140]], armpits: [[149,161],[220,161]],
      sleeveEnds: [[129,154],[242,154]], waist: [[152,183],[218,183]],
      hem: [[144,216],[225,216]], hips: [[137,239],[230,239]],
      hair: [[149,89],[184,89],[184,109],[179,122],[174,131],[164,139],
        [164,152],[165,170],[147,170],[138,141],[139,110]]
    },
    landmarks: [[229,111],[141,112],[218,239],[149,239],[208,356],[161,356],
      [202,465],[167,465],[234,191],[136,192],[235,260],[132,260]]
  }
};
const frames = new Map();
const studioMappings = new WeakMap();

// An overlay can share this exact projection while the canvas is active.
export function studioMappingFor(canvas) {
  return studioMappings.get(canvas) ?? null;
}

function loadTile(file, imageWidth, imageHeight, draw) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    function finish(error) {
      clearTimeout(timeout);
      image.onload = image.onerror = null;
      image.removeAttribute('src');
      if (error) reject(error);
    }
    const timeout = setTimeout(() => finish(new Error('studio_model_timeout')), 10000);
    image.onerror = () => finish(new Error('studio_model_image'));
    image.onload = () => {
      const tile = document.createElement('canvas');
      try {
        if (image.naturalWidth !== imageWidth || image.naturalHeight !== imageHeight) throw new Error('studio_model_dimensions');
        tile.width = width;
        tile.height = height;
        const context = tile.getContext('2d', { willReadFrequently: true });
        draw(context, image);
        resolve(context.getImageData(0, 0, width, height));
        finish();
      } catch (error) {
        finish(error);
      } finally {
        tile.width = tile.height = 1;
      }
    };
    image.src = new URL('./studio/' + file, import.meta.url).href;
  });
}

// Register the short-sleeve frame to B's existing shoulder, waist,
// wrist and ankle rows before any personal proportions are applied.
function drawShortSleeves(context, image) {
  const rows = [[93,177],[111,205],[145,270],[183,346],[216,409],
    [260,495],[295,580],[465,940],[512,1024]];
  context.imageSmoothingQuality = 'high';
  for (let i = 1; i < rows.length; i++) {
    const [y, source] = rows[i-1], [next, end] = rows[i];
    context.drawImage(image, 0, source, 464, end-source, 69, y, 232, next-y);
  }
}

function combineFront([sheet, front]) {
  const {center, faceEnd} = templates.female;
  for (let y = faceEnd + 1; y < height; y++) {
    const rowWeight = ramp(faceEnd, faceEnd + 7, y);
    for (let x = center - 100; x <= center + 100; x++) {
      const weight = rowWeight * (1 - ramp(68, 100, Math.abs(x - center)));
      const offset = (y * width + x) * 4;
      for (let i = offset; i < offset + 3; i++) sheet.data[i] = mix(sheet.data[i], front.data[i], weight);
    }
  }
  return sheet;
}

function loadFrame(model) {
  if (frames.has(model)) return frames.get(model);
  const sheet = loadTile(model + '-sheet.png', 1024, 1536,
    (context, image) => context.drawImage(image, 0, 0, width, height, 0, 0, width, height));
  // Never cache the obsolete long-sleeve body when the front fails. Retrying
  // must reload the missing image before a shirt can be fitted on MODEL B.
  const task = model === 'female'
    ? Promise.all([sheet, loadTile('female-front.webp', 464, 1024, drawShortSleeves)
      .catch(() => { throw new Error('studio_short_sleeve_unavailable'); })]).then(combineFront)
    : sheet;
  frames.set(model, task);
  task.catch(() => frames.delete(model));
  return task;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, weight) => a + (b - a) * weight;
function ramp(start, end, value) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

function lookupTable(points, size, smooth = false) {
  const samples = new Float64Array(size);
  let segment = 0;
  for (let index = 0; index < size; index++) {
    while (segment < points.length - 2 && index > points[segment + 1][0]) segment++;
    const [start, a] = points[segment], [end, b] = points[segment + 1];
    samples[index] = mix(a, b, smooth ? ramp(start, end, index) : clamp((index - start) / (end - start), 0, 1));
  }
  return samples;
}

function at(samples, index) {
  const position = clamp(index, 0, samples.length - 1), low = Math.floor(position);
  return mix(samples[low], samples[Math.min(low + 1, samples.length - 1)], position - low);
}

// Only six widths can come from AI segmentation. A front-facing silhouette
// is a clothed outline, not a body circumference. Explicit corrections may
// additionally control arm width and lengths, never side depth or pixels.
const photoRegions = ['shoulders','chest','waist','hips','thigh','calf'];
const studioRanges = {
  shoulders:[.12,.36], chest:[.10,.34], waist:[.08,.34], hips:[.10,.36],
  arm:[.02,.085], thigh:[.045,.16], calf:[.025,.12],
  torso:[.17,.43], legs:[.32,.62], arms:[.22,.47]
};
function studioFront(profile, outline, corrections) {
  const front = {}, entered = new Set();
  for (const [key, [low, high]] of Object.entries(studioRanges)) {
    const valid = value => Number.isFinite(value) && value >= low && value <= high;
    if (valid(corrections?.[key])) {
      front[key] = corrections[key];
      entered.add(key);
      continue;
    }
    if (!photoRegions.includes(key) || !valid(outline?.[key])) continue;
    if (profile.shoulderHip?.basis === 'manual' && (key === 'shoulders' || key === 'hips')) continue;
    if (profile.waistHip?.basis === 'manual' && key === 'waist') continue;
    front[key] = outline[key];
  }
  return {front:Object.freeze(front), entered};
}

function deformation(template, profile, {front, entered}) {
  const { center, faceEnd, shoulder, waist, hip, crotch, knee, ankle, wrist, figureHeight, armBand, landmarks } = template;
  const value = axis => profile[axis]?.value;
  // Blend observed fabric widths with the existing landmark fit to limit
  // changes due to loose clothes. A confirmed correction takes full priority.
  const adjust = (key, neutral, base) => {
    if (!front[key]) return base;
    const scale = clamp(front[key] / neutral, .80, 1.22);
    return entered.has(key) ? scale : mix(base, scale, .48);
  };
  const shoulderHip = (landmarks[0][0] - landmarks[1][0]) / (landmarks[2][0] - landmarks[3][0]);
  const breadth = value('shoulderHip') ? clamp(Math.log(value('shoulderHip') / shoulderHip), -.57, .57) : 0;
  const upperWidth = adjust('shoulders', .23, clamp(Math.exp(breadth * .54), .81, 1.22));
  const hipWidth = adjust('hips', .20, clamp(Math.exp(-breadth * .46), .80, 1.22));
  const requestedWaist = adjust('waist', .16, value('waistHip')
      ? clamp(hipWidth * Math.pow(value('waistHip') / template.waistHip, .39), .80, 1.22)
      : mix(upperWidth, hipWidth, .65));
  // These frames have little clearance between the arms and hips. Ease out
  // large local width changes without reversing the direction of an edit.
  const waistDelta = requestedWaist - hipWidth;
  const waistWidth = hipWidth + .20 * Math.tanh(waistDelta / .20);
  const desiredHip = [];
  if (front.torso && front.legs) {
    desiredHip.push(shoulder + (ankle - shoulder) * front.torso / (front.legs + front.torso));
  } else if (front.torso) desiredHip.push(shoulder + front.torso * figureHeight);
  else if (front.legs) desiredHip.push(ankle - front.legs * figureHeight);
  else {
    if (value('legTorso')) desiredHip.push(shoulder + (ankle - shoulder) / (1 + value('legTorso')));
    if (value('torsoHeight')) desiredHip.push(shoulder + value('torsoHeight') * figureHeight);
    if (value('legHeight')) desiredHip.push(ankle - value('legHeight') * figureHeight);
  }
  const hipShift = desiredHip.length
    ? clamp(desiredHip.reduce((total, point) => total + point, 0) / desiredHip.length - hip, -31, 36)
    : 0;
  const vertical = [[0,0],[faceEnd,faceEnd],[shoulder,shoulder],[waist,waist+hipShift*.75],
    [hip,hip+hipShift],[crotch,crotch+hipShift*.79],[knee,knee+hipShift*.49],[ankle,ankle],[height-1,height-1]];
  const toY = lookupTable(vertical, height);
  const fromY = lookupTable(vertical.map(([a,b]) => [b,a]), height);
  const breadthByRow = lookupTable([[0,1],[faceEnd,1],[shoulder,upperWidth],[waist,waistWidth],
    [hip,hipWidth],[crotch,mix(1,hipWidth,.82)],[knee,mix(1,hipWidth,.39)],
    [ankle,mix(1,hipWidth,.10)],[height-1,1]], height, true);
  // Localized smooth corrections keep the endpoints (e.g. shoulder and
  // waist, or knee and ankle) anchored to their own observations.
  function band(key, neutral, from, peak, to, limit) {
    if (!front[key]) return;
    const delta = adjust(key, neutral, breadthByRow[peak]) - breadthByRow[peak];
    const amount = limit * Math.tanh(delta / limit);
    for (let y = from; y <= to; y++) {
      breadthByRow[y] += amount * ramp(from,peak,y) * (1-ramp(peak,to,y));
    }
  }
  band('chest', .19, shoulder, template.contour.chest[0][1], waist, .14);
  band('thigh', .095, hip, crotch, knee, .12);
  band('calf', .065, knee, Math.round(mix(knee,ankle,.38)), ankle, .11);

  const desiredArm = [];
  if (front.arms) desiredArm.push(front.arms * figureHeight);
  else {
    if (value('armLeg')) desiredArm.push(value('armLeg') * (ankle - hip - hipShift));
    if (value('armHeight')) desiredArm.push(value('armHeight') * figureHeight);
  }
  const armShift = desiredArm.length
    ? clamp(desiredArm.reduce((total, length) => total + length, 0) / desiredArm.length - (toY[wrist] - shoulder), -14, 16)
    : 0;
  const armRows = Float64Array.from({length: height}, (_, y) => armShift * ramp(shoulder + 33, wrist - 4, y) * (1 - ramp(wrist + 39, wrist + 108, y)));
  const [inner, start, outer, end] = armBand;
  const columns = (low, high) => Float64Array.from({length: width}, (_, x) => {
    const d = Math.abs(x - center);
    return ramp(low, high, d) * (1 - ramp(outer, end, d));
  });
  // Thumbs rest on the trousers. Widen the moving region below the shirt
  // so the whole hand follows the wrist without pulling the hem or hip joints.
  const hipRadius = Math.max(landmarks[2][0] - center, center - landmarks[3][0]);
  const armColumns = columns(inner, start), handColumns = columns(hipRadius, hipRadius + 3);
  const handRows = Float64Array.from(armRows, (_, y) => ramp(wrist - 40, wrist + 5, y));
  function projectY(y, arm, hand) {
    return toY[y] + armRows[y] * mix(arm, hand, handRows[y]);
  }
  // Keep the sleeve-to-wrist contour smooth when the waist changes. The
  // trunk and the outer arm move on separate curves, with a bounded stretch
  // between them. A single scale across each row bent the forearms at the belt.
  const armBreadth = lookupTable([[0,1],[faceEnd,1],[shoulder,upperWidth],[wrist,hipWidth]], height, true);
  const armDelta = (adjust('arm', .04, 1) - 1) * (outer - inner);
  const armEdge = Float64Array.from(breadthByRow, (scale, y) => {
    const follow = ramp(shoulder, shoulder + 35, y) * (1 - ramp(wrist + 36, wrist + 75, y));
    const desired = outer + inner * (armBreadth[y] - 1) + armDelta * (1 - ramp(shoulder + 48, wrist - 38, y));
    const offset = clamp(desired - inner * scale, (outer-inner)*.82, (outer-inner)*1.20);
    return mix(outer * scale, inner * scale + offset, follow);
  });
  function mapX(x, row, inverse = false) {
    const isLeft = x < center, span = isLeft ? center : width - 1 - center;
    const d = Math.abs(x - center), trunk = inner * at(breadthByRow, row), arm = at(armEdge, row);
    const a = inverse ? trunk : inner, b = inverse ? arm : outer;
    const u = inverse ? inner : trunk, v = inverse ? outer : arm;
    const dx = d <= a ? d / a * u : d <= b ? mix(u,v,(d-a)/(b-a)) : mix(v,span,(d-b)/(span-b));
    return center + (isLeft ? -dx : dx);
  }
  function inverse(x, y, row, point) {
    // Vertical deformation precedes the horizontal pass. Invert in reverse
    // order so that the projected points and sampled pixels stay registered.
    const sourceX = mapX(x, row, true);
    let sourceY = row;
    if (armShift && row >= shoulder + 20 && row <= wrist + 123) {
      const hand = at(handColumns, sourceX);
      if (hand) {
        const arm = at(armColumns, sourceX), limit = at(fromY, y - armShift);
        let lo = Math.floor(Math.min(row, limit)) - 1, hi = Math.ceil(Math.max(row, limit)) + 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (projectY(mid, arm, hand) < y) lo = mid;
          else hi = mid;
        }
        const startY = projectY(lo, arm, hand);
        sourceY = lo + (y - startY) / (projectY(hi, arm, hand) - startY);
      }
    }
    point[0] = sourceX;
    point[1] = sourceY;
  }
  return {
    sourceRow: y => fromY[y], inverse,
    project([x, y]) {
      const projectedY = projectY(y, armColumns[x], handColumns[x]);
      return {x: mapX(x, at(fromY, projectedY)), y: projectedY, visibility: 1};
    }
  };
}

function paint(context, frame, mapping, faceEnd) {
  const output = context.createImageData(width, height);
  const {data} = output, input = frame.data;
  const faceBytes = (faceEnd + 1) * width * 4;
  data.set(input.subarray(0, faceBytes));
  let offset = faceBytes;
  const point = [0,0];
  for (let y = faceEnd + 1; y < height; y++) {
    const row = mapping.sourceRow(y);
    for (let x = 0; x < width; x++) {
      mapping.inverse(x, y, row, point);
      const [sourceX, sourceY] = point;
      const left = clamp(Math.floor(sourceX), 0, width - 1), upper = clamp(Math.floor(sourceY), 0, height - 1);
      const right = Math.min(left + 1, width - 1), lower = Math.min(upper + 1, height - 1);
      const tx = sourceX - left, ty = sourceY - upper;
      const topL = (upper * width + left) * 4, topR = (upper * width + right) * 4;
      const lowL = (lower * width + left) * 4, lowR = (lower * width + right) * 4;
      for (let channel = 0; channel < 4; channel++) {
        data[offset++] = mix(mix(input[topL+channel], input[topR+channel], tx),
          mix(input[lowL+channel], input[lowR+channel], tx), ty);
      }
    }
  }
  context.putImageData(output, 0, 0);
}

export async function renderStudioModel(model, profile = {}, {signal, frontWaistRatio=null, frontOutline, frontCorrections} = {}) {
  if (!Object.hasOwn(templates, model)) throw new TypeError('studio_model_unknown');
  const proportions = globalThis.A1ProportionProfile.validate(profile);
  // The older waist-only input remains a front width, not girth or depth.
  if(frontWaistRatio!==null&&(!Number.isFinite(frontWaistRatio)||frontWaistRatio<.08||frontWaistRatio>.34)){
    throw new TypeError('studio_waist_ratio_invalid');
  }
  if (signal?.aborted) throw new DOMException('Model rendering cancelled.', 'AbortError');
  const frame = await loadFrame(model);
  if (signal?.aborted) throw new DOMException('Model rendering cancelled.', 'AbortError');
  const inputs = studioFront(proportions, frontOutline, frontWaistRatio === null
    ? frontCorrections : {...frontCorrections, waist:frontWaistRatio});
  const template = templates[model], mapping = deformation(template, proportions, inputs);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const applied = Object.keys(proportions);
  for (const key of Object.keys(inputs.front)) applied.push(key === 'waist' ? 'frontWaistRatio' : 'front.' + key);
  if (applied.length) paint(context, frame, mapping, template.faceEnd);
  else context.putImageData(frame, 0, 0);
  // MODEL A/B's front frames do not reveal real joint depth. Keep only the
  // fitted 2D positions, using null for the uncalibrated finger landmarks.
  const landmarks = [...template.landmarks.map(mapping.project), null,null,null,null,null,null];
  const contour = {};
  for (const [key, points] of Object.entries(template.contour)) {
    contour[key] = points.map(point => {
      const {x, y} = mapping.project(point);
      return {x, y};
    });
  }
  contour.cuffs = [landmarks[11], landmarks[10]].map(({x, y}) => ({x, y}));
  canvas.fittingLandmarks = landmarks;
  canvas.fittingContour = contour;
  studioMappings.set(canvas, Object.freeze({mapping, model, personalized: Boolean(applied.length), frontRatios:inputs.front}));
  return {canvas, landmarks, applied, model};
}

export function releaseStudioModel(result) {
  studioMappings.delete(result.canvas);
  delete result.canvas.fittingLandmarks;
  delete result.canvas.fittingContour;
  result.canvas.width = result.canvas.height = 1;
  result.landmarks.length = 0;
}
