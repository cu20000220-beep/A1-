/* The owned studio front frames are the only pixel source. This is a 2D
   proportion preview; no user image, identity, or 3D geometry enters here. */
const width = 341;
const height = 512;
const templates = {
  male: {
    center: 172, faceEnd: 91, shoulder: 116, waist: 217, hip: 245, crotch: 291,
    knee: 356, ankle: 462, wrist: 260, figureHeight: 470, waistHip: .87,
    armBand: [40, 44, 72, 96],
    landmarks: [[220,116],[123,116],[212,245],[132,245],[200,356],[143,356],
      [198,462],[143,462],[229,193],[114,191],[227,260],[116,260]]
  },
  female: {
    center: 183, faceEnd: 93, shoulder: 111, waist: 198, hip: 239, crotch: 278,
    knee: 356, ankle: 465, wrist: 260, figureHeight: 473, waistHip: .78,
    armBand: [35, 41, 69, 94],
    landmarks: [[229,111],[141,112],[218,239],[149,239],[208,356],[161,356],
      [202,465],[167,465],[234,191],[136,192],[235,260],[132,260]]
  }
};
const frames = new Map();

function loadFrame(model) {
  if (frames.has(model)) return frames.get(model);
  const task = new Promise((resolve, reject) => {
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
        if (image.naturalWidth !== 1024 || image.naturalHeight !== 1536) throw new Error('studio_model_dimensions');
        tile.width = width;
        tile.height = height;
        const context = tile.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height, 0, 0, width, height);
        resolve(context.getImageData(0, 0, width, height));
        finish();
      } catch (error) {
        finish(error);
      } finally {
        tile.width = tile.height = 1;
      }
    };
    image.src = new URL('./studio/' + model + '-sheet.png', import.meta.url).href;
  });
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

function deformation(template, profile, frontWaistRatio) {
  const { center, faceEnd, shoulder, waist, hip, crotch, knee, ankle, wrist, figureHeight, armBand, landmarks } = template;
  const value = axis => profile[axis]?.value;
  const shoulderHip = (landmarks[0][0] - landmarks[1][0]) / (landmarks[2][0] - landmarks[3][0]);
  const breadth = value('shoulderHip') ? clamp(Math.log(value('shoulderHip') / shoulderHip), -.57, .57) : 0;
  const upperWidth = clamp(Math.exp(breadth * .54), .81, 1.22);
  const hipWidth = clamp(Math.exp(-breadth * .46), .80, 1.22);
  const waistWidth = frontWaistRatio!==null
    ? clamp(frontWaistRatio/.16, .80, 1.22)
    : value('waistHip')
      ? clamp(hipWidth * Math.pow(value('waistHip') / template.waistHip, .39), .80, 1.22)
      : mix(upperWidth, hipWidth, .65);
  const desiredHip = [];
  if (value('legTorso')) desiredHip.push(shoulder + (ankle - shoulder) / (1 + value('legTorso')));
  if (value('torsoHeight')) desiredHip.push(shoulder + value('torsoHeight') * figureHeight);
  if (value('legHeight')) desiredHip.push(ankle - value('legHeight') * figureHeight);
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

  const desiredArm = [];
  if (value('armLeg')) desiredArm.push(value('armLeg') * (ankle - hip - hipShift));
  if (value('armHeight')) desiredArm.push(value('armHeight') * figureHeight);
  const armShift = desiredArm.length
    ? clamp(desiredArm.reduce((total, length) => total + length, 0) / desiredArm.length - (toY[wrist] - shoulder), -14, 16)
    : 0;
  const armRows = Float64Array.from({length: height}, (_, y) => armShift * ramp(shoulder + 33, wrist - 4, y) * (1 - ramp(wrist + 39, wrist + 108, y)));
  const armColumns = Float64Array.from({length: width}, (_, x) => {
    const d = Math.abs(x - center);
    return ramp(armBand[0], armBand[1], d) * (1 - ramp(armBand[2], armBand[3], d));
  });
  const radius = 89;
  function mapX(x, scale, inverse = false) {
    const isLeft = x < center, span = isLeft ? center : width - 1 - center;
    const d = Math.abs(x - center), target = radius * scale;
    const input = inverse ? target : radius, output = inverse ? radius : target;
    const dx = d <= input ? d / input * output : mix(output, span, (d - input) / (span - input));
    return center + (isLeft ? -dx : dx);
  }
  function inverse(x, y, row, point) {
    let sourceY = row;
    // Vertical arm adjustments are smooth and bounded alongside the torso,
    // with fixed shoulders and feet. Solve the small coupled shift in place.
    if (armShift && row >= shoulder + 20 && row <= wrist + 123) {
      for (let step = 0; step < 3; step++) {
        const sourceX = mapX(x, at(breadthByRow, sourceY), true);
        sourceY = at(fromY, y - at(armRows, sourceY) * at(armColumns, sourceX));
      }
    }
    point[0] = mapX(x, at(breadthByRow, sourceY), true);
    point[1] = sourceY;
  }
  return {
    sourceRow: y => fromY[y], inverse,
    project: ([x, y]) => ({x: mapX(x, breadthByRow[y]), y: toY[y] + armRows[y] * armColumns[x], visibility: 1})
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

export async function renderStudioModel(model, profile = {}, {signal, frontWaistRatio=null} = {}) {
  if (!Object.hasOwn(templates, model)) throw new TypeError('studio_model_unknown');
  const proportions = globalThis.A1ProportionProfile.validate(profile);
  // This renderer accepts only a direct front width divided by entered height.
  // It never interprets that value as girth, a size or a 3D body depth.
  if(frontWaistRatio!==null&&(!Number.isFinite(frontWaistRatio)||frontWaistRatio<.08||frontWaistRatio>.34)){
    throw new TypeError('studio_waist_ratio_invalid');
  }
  if (signal?.aborted) throw new DOMException('Model rendering cancelled.', 'AbortError');
  const frame = await loadFrame(model);
  if (signal?.aborted) throw new DOMException('Model rendering cancelled.', 'AbortError');
  const template = templates[model], mapping = deformation(template, proportions, frontWaistRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const applied = Object.keys(proportions);
  if(frontWaistRatio!==null)applied.push('frontWaistRatio');
  if (applied.length) paint(context, frame, mapping, template.faceEnd);
  else context.putImageData(frame, 0, 0);
  // MODEL A/B's front frames do not reveal real joint depth. Keep only the
  // fitted 2D positions, using null for the uncalibrated finger landmarks.
  const landmarks = [...template.landmarks.map(mapping.project), null,null,null,null,null,null];
  return {canvas, landmarks, applied, model};
}

export function releaseStudioModel(result) {
  delete result.canvas.fittingLandmarks;
  result.canvas.width = result.canvas.height = 1;
  result.landmarks.length = 0;
}
