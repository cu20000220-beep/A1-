'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { makeMesh, outfitSilhouette, outfitPlacement } = require('../assets/garment-pose.js');

const width = 240;
const height = 240;
const point = (x, y, visibility = 1) => ({ x, y, z: 0, visibility });

function standingPose() {
  const points = [];
  points[11] = point(160, 50);
  points[12] = point(80, 50);
  points[13] = point(180, 100);
  points[14] = point(60, 100);
  points[15] = point(200, 150);
  points[16] = point(40, 150);
  points[23] = point(150, 150);
  points[24] = point(90, 150);
  return points;
}

function vertexAt(mesh, x, y) {
  const column = Math.round(x / width * mesh.columns);
  const row = Math.round(y / height * mesh.rows);
  return mesh.vertices[row * (mesh.columns + 1) + column];
}

test('matching garment and wearer poses preserve the mesh coordinates', () => {
  const source = standingPose();
  const mesh = makeMesh(width, height, source, standingPose());
  assert.ok(mesh);
  const { columns, rows, vertices } = mesh;
  assert.equal(vertices.length, (columns + 1) * (rows + 1));
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const vertex = vertices[row * (columns + 1) + column];
      assert.ok(Math.abs(vertex.x - column * width / columns) < 1);
      assert.ok(Math.abs(vertex.y - row * height / rows) < 1);
    }
  }
});

test('the sleeves follow a bend in each arm while the torso remains centered', () => {
  const source = standingPose();
  const target = standingPose();
  target[13] = point(200, 100);
  target[14] = point(40, 100);
  target[15] = point(160, 130);
  target[16] = point(80, 130);

  const mesh = makeMesh(width, height, source, target);
  assert.ok(mesh);
  const rightCuff = vertexAt(mesh, 200, 150);
  const leftCuff = vertexAt(mesh, 40, 150);
  const chest = vertexAt(mesh, 120, 100);
  assert.ok(rightCuff.x < 180 && rightCuff.y < 145, JSON.stringify(rightCuff));
  assert.ok(leftCuff.x > 60 && leftCuff.y < 145, JSON.stringify(leftCuff));
  assert.ok(Math.abs(chest.x - 120) < 5 && Math.abs(chest.y - 100) < 5, JSON.stringify(chest));
});

test('missing or unreliable joints and invalid torso measurements reject the warp', () => {
  const source = standingPose();
  const target = standingPose();
  delete target[15];
  assert.equal(makeMesh(width, height, source, target), null);
  target[15] = point(200, 150, 0.1);
  assert.equal(makeMesh(width, height, source, target), null);
  target[15] = point(200, 150);
  target[11] = target[12];
  assert.equal(makeMesh(width, height, source, target), null);

  source[13] = point(Number.NaN, 100);
  assert.equal(makeMesh(width, height, source, standingPose()), null);
});

test('layer placements preserve the authorized image proportions and rest on the wearer axis', () => {
  const garment = { width: 70, height: 100 };
  const source = { fittingLandmarks: [point(60, 30), point(140, 30), point(84, 150), point(149, 150), null, null, point(100, 255), point(168, 255)] };
  const top = outfitPlacement(garment, source, 'tops');
  const bottom = outfitPlacement(garment, source, 'bottoms');
  const outer = outfitPlacement(garment, source, 'outerwear');
  for (const frame of [top, bottom, outer]) {
    assert.ok(frame.y > 30 && frame.angle < 0);
    assert.ok(Math.abs(frame.width / frame.height - garment.width / garment.height) < 1e-12);
  }
  assert.ok(bottom.y > top.y);
  assert.ok(outer.width > top.width);
  assert.ok(Math.abs(top.x + Math.sin(top.angle) * top.height / 2 - 100) < 1e-12);
  assert.ok(Math.abs(top.y - Math.cos(top.angle) * top.height / 2 - 30) < 1e-12);
  source.fittingLandmarks[7] = null;
  assert.equal(outfitPlacement(garment, source, 'bottoms'), null);
  assert.ok(outfitPlacement(garment, source, 'tops'));
});

function silhouetteRaster(width, height, rectangles, left = 4, top = 6) {
  const crop = { left, top, width, height };
  const pixels = { width: width + left + 3, data: new Uint8ClampedArray((width + left + 3) * (height + top + 8) * 4) };
  for (const [x1, y1, x2, y2] of rectangles) {
    for (let y = y1; y < y2; y++) {
      for (let x = x1; x < x2; x++) pixels.data[((top + y) * pixels.width + left + x) * 4 + 3] = 255;
    }
  }
  return { pixels, crop };
}

test('wide sleeves no longer shrink the bodice and a raised collar remains above the shoulder line', () => {
  const { pixels, crop } = silhouetteRaster(124, 106, [[27, 14, 97, 106], [47, 0, 77, 14], [0, 19, 124, 27], [0, 27, 20, 78], [104, 27, 124, 78]]);
  const silhouette = outfitSilhouette(pixels, crop, 'tops');
  assert.deepEqual(silhouette, { x: 62, y: 14, span: 70 });
  const source = { fittingLandmarks: [point(60, 30), point(140, 30), point(84, 150), point(149, 150)] };
  const legacy = outfitPlacement(crop, source, 'tops');
  const placement = outfitPlacement(crop, source, 'tops', {silhouette});
  const scale = placement.width / crop.width;
  assert.ok(scale * silhouette.span > legacy.width / crop.width * silhouette.span);
  assert.ok(Math.abs(placement.width / placement.height - crop.width / crop.height) < 1e-12);
  const anchorHeight = (crop.height / 2 - silhouette.y) * scale;
  assert.ok(Math.abs(placement.x + Math.sin(placement.angle) * anchorHeight - 100) < 1e-12);
  assert.ok(Math.abs(placement.y - Math.cos(placement.angle) * anchorHeight - 30) < 1e-12);
  const slim = outfitPlacement(crop, source, 'tops', {silhouette, fit: 'slim'});
  const oversized = outfitPlacement(crop, source, 'tops', {silhouette, fit: 'oversized'});
  assert.ok(slim.width < placement.width && placement.width < oversized.width);

  const croppedPhoto = {fittingLandmarks: [point(60, 0), point(140, 0), point(62, 120), point(138, 120)]};
  const visibleCollar = outfitPlacement(crop, croppedPhoto, 'tops', {silhouette});
  assert.ok(Math.abs(visibleCollar.y - visibleCollar.height / 2) < 1e-12);
});

test('wide-leg trousers anchor by the visible waistband and keep distinct hem lengths', () => {
  const lower = height => {
    const { pixels, crop } = silhouetteRaster(100, height, [[49, 0, 52, 8], [20, 5, 80, 35], [0, 35, 48, height], [52, 35, 100, height]]);
    const silhouette = outfitSilhouette(pixels, crop, 'bottoms');
    assert.deepEqual(silhouette, { x: 50, y: 5, span: 60 });
    return outfitPlacement(crop, {fittingLandmarks: [point(60, 30), point(140, 30), point(72, 140), point(140, 140),
      null, null, point(70, 275), point(135, 275)]}, 'bottoms', {silhouette});
  };
  const cropped = lower(95), full = lower(145);
  assert.ok(full.y + full.height / 2 > cropped.y + cropped.height / 2 + 30);
  assert.ok(full.y + full.height / 2 <= 275.1);
});

test('an open item without a confident bodice span keeps the original fallback placement', () => {
  const { pixels, crop } = silhouetteRaster(124, 106, [[0, 0, 46, 106], [78, 0, 124, 106]]);
  assert.equal(outfitSilhouette(pixels, crop, 'outerwear'), null);
  const source = { fittingLandmarks: [point(60, 30), point(140, 30), point(84, 150), point(149, 150)] };
  assert.deepEqual(outfitPlacement(crop, source, 'outerwear', {silhouette: null}), outfitPlacement(crop, source, 'outerwear'));
});

function isolatedJacket({opaque=false, short=false, merged=false} = {}) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.abs(x - 120);
      const torso = y >= 13 && y < 226 && distance < 56 && (y >= 25 || distance > 20);
      const sleeve = y >= 28 && y < (short ? 82 : 194) &&
        Math.abs(distance - (57 + y * .22)) < (y < 86 ? 20 : 16);
      if (opaque || torso || sleeve || merged && y > 90 && y < 195 && distance < 104) data[(y*width+x)*4+3] = 255;
    }
  }
  return {width, height, data};
}

test('a transparent isolated jacket maps both cuffs and shoulders without a model in the garment photo', () => {
  const {isolatedGarmentPose} = require('../assets/garment-pose.js');
  const original = isolatedGarmentPose(isolatedJacket(), 'outerwear');
  assert.ok(original);
  assert.ok(original[15].x < 30 && original[16].x > 210);
  assert.ok(original[15].y >= 186 && original[15].y <= 195);

  const neutral = original.map(p => p && {...p});
  const bent = original.map(p => p && {...p});
  // The right arm follows a bend while the jacket body and the other
  // sleeve stay put. The input pose and garment pixels are not modified.
  bent[14] = {...bent[14],x:210,y:91};
  bent[16] = {...bent[16],x:184,y:157};
  const n = makeMesh(width,height,original,neutral), b = makeMesh(width,height,original,bent);
  assert.ok(n && b);
  const cuff = p => vertexAt(p, original[16].x, original[16].y);
  assert.ok(cuff(b).x < cuff(n).x-28 && cuff(b).y < cuff(n).y-27,JSON.stringify([cuff(n),cuff(b)]));
  const left = p => vertexAt(p, original[15].x, original[15].y);
  assert.deepEqual(left(b),left(n));
  assert.deepEqual(vertexAt(b,120,125),vertexAt(n,120,125));
  const avatar=[];
  for (const [id,x,y] of [[11,220,116],[12,123,116],[13,229,193],[14,114,191],[15,227,260],[16,116,260],[23,212,245],[24,132,245]]) avatar[id]=point(x,y);
  assert.ok(makeMesh(width,height,original,avatar),'default studio model can receive the same garment');
  avatar[15]=null;
  assert.equal(makeMesh(width,height,original,avatar),null,'hidden cuff forces fallback');
});

test('an opaque, short-sleeved, or overlapped photo cannot silently enable isolated-sleeve warp', () => {
  const {isolatedGarmentPose} = require('../assets/garment-pose.js');
  for (const shape of [{opaque:true},{short:true},{merged:true}]) assert.equal(isolatedGarmentPose(isolatedJacket(shape),'outerwear'),null);
  assert.equal(isolatedGarmentPose(isolatedJacket(),'bottoms'),null);
});

test('optional garment inference checks WebGL before loading or starting MediaPipe', async () => {
  const fs = require('node:fs'), vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../assets/ai-studio.js'), 'utf8');
  for (const support of ['none', 'throws', 'webgl', 'webgl2']) {
    const events = [], probes = [], garment = {width: 402, height: 388};
    let released = 0;
    const gl = {getExtension: () => ({loseContext() { released++; }})};
    const window = {
      addEventListener() {},
      Pose: class {
        constructor() { events.push('construct'); }
        setOptions() {}
        onResults(callback) { this.callback = callback; }
        async initialize() { events.push('initialize'); }
        async send({image}) { assert.equal(image, garment); events.push('send'); this.callback({}); }
        async close() { events.push('close'); }
      }
    };
    // Cover both an unloaded library and one already loaded by photo analysis.
    if (support === 'none') delete window.Pose;
    const document = {
      currentScript: {src: 'https://a1.example/assets/ai-studio.js'},
      querySelector: () => ({addEventListener() {}, before() {}, after() {}}),
      addEventListener() {},
      head: {append() { throw new Error('Model download must not start without WebGL'); }},
      createElement(tag) {
        if (['button', 'details', 'summary', 'p', 'a'].includes(tag)) {
          return {style: {}, addEventListener() {}, append() {}};
        }
        assert.equal(tag, 'canvas');
        return {getContext(type) {
          probes.push(type);
          if (support === 'throws') throw new Error('WebGL disabled');
          return type === support ? gl : null;
        }};
      }
    };
    vm.runInNewContext(source, {window, document, URL, DOMException, setTimeout, clearTimeout});
    assert.equal(await window.A1GarmentPose.estimate(garment), null);
    if (['none', 'throws'].includes(support)) {
      assert.deepEqual(events, [], 'unsupported browsers must never initialize the optional model');
      assert.equal(released, 0);
    } else {
      assert.deepEqual(events, ['construct', 'initialize', 'send', 'close']);
      assert.equal(released, 1, 'the temporary capability probe releases its WebGL context');
    }
    assert.ok(probes.includes('webgl2'));
    if (support === 'webgl') assert.ok(probes.includes('webgl'));
  }
});

function openJacket({center=120,half=6,from=0,to=240}={}) {
  const pixels=isolatedJacket();
  for(let y=from;y<to;y++)for(let x=center-half;x<=center+half;x++)pixels.data[(y*width+x)*4+3]=0;
  return pixels;
}

test('a centered open jacket aligns the bent sleeve without closing its placket', () => {
  const {isolatedGarmentPose} = require('../assets/garment-pose.js');
  const pixels=openJacket(), originalAlpha=Buffer.from(pixels.data);
  const src=isolatedGarmentPose(pixels,'outerwear');
  assert.ok(src);
  const pose=src.map(p=>p&&{...p});Object.assign(pose[14],{x:210,y:91});Object.assign(pose[16],{x:184,y:157});
  const bent=makeMesh(width,height,src,pose);
  assert.ok(bent);
  assert.ok(vertexAt(bent,src[16].x,src[16].y).x<src[16].x-28);
  const placket=vertexAt(bent,120,125);
  assert.ok(Math.abs(placket.x-120)<1);
  assert.deepEqual(Buffer.from(pixels.data),originalAlpha,'geometry does not fill the transparent source');
  assert.equal(pixels.data[(125*width+120)*4+3],0);
});

test('wide, off-center, and interrupted gaps do not qualify for open-jacket alignment', () => {
  const {isolatedGarmentPose} = require('../assets/garment-pose.js');
  for(const options of [{half:18},{center:104},{from:80,to:150}]){
    assert.equal(isolatedGarmentPose(openJacket(options),'outerwear'),null);
  }
});

const {studioShirt} = require('../assets/garment-pose.js');
const pair = (left,right,y) => [{x:left,y},{x:right,y}];
function frontFrame() {
  return {
    neck:pair(154,191,94), shoulders:pair(116,228,113), chest:pair(127,217,145),
    armpits:pair(129,215,168), sleeveEnds:pair(102,242,164), waist:pair(131,214,193),
    hem:pair(126,218,219), hips:pair(123,221,245)
  };
}

test('studio shirt requires a calibrated panel and complete usable contour', () => {
  const pose=frontFrame(), origin={left:5,top:6};
  for (const key of [undefined,'other','constructor','__proto__']) assert.equal(studioShirt(key,pose,origin),null);
  assert.equal(studioShirt('black',pose,null),null);
  for (const key of Object.keys(pose)) {
    for (const bad of [null,[],pair(2,1,100),pair(10,35,NaN)]) {
      assert.equal(studioShirt('black',{...pose,[key]:bad},origin),null);
    }
  }
  assert.equal(studioShirt('royal',{...pose,waist:pair(100,242,160)},origin),null);
});

test('calibrated flat lays follow sleeves and waist without folding or stretching the print', () => {
  const area=([a,b,c],x,y)=>(b[x]-a[x])*(c[y]-a[y])-(b[y]-a[y])*(c[x]-a[x]);
  for (const [key,left,x,y] of [['black',5,202,124],['royal',18,179,145]]) {
    const origin={left,top:6};
    for (const narrow of [true,false]) {
      const pose=frontFrame();
      pose.shoulders=narrow?pair(126,217,113):pair(104,240,113);
      pose.waist=narrow?pair(135,210,194):pair(125,220,194);
      const {triangles,print}=studioShirt(key,pose,origin);
      for (const triangle of triangles) {
        assert.ok(area(triangle,'x','y')*area(triangle,'u','v')>0,key+' triangle winding');
      }
      const vertices=triangles.flat();
      for (const i of [0,1]) {
        const side=i?1:-1;
        assert.ok(vertices.some(v=>v.x===pose.sleeveEnds[i].x+side*2 && v.y===pose.sleeveEnds[i].y+3));
        assert.ok(vertices.some(v=>v.x===pose.waist[i].x+side*4));
      }
      // Verify all four print corners in photo coordinates after trimming.
      for(const dx of [-1,1])for(const dy of [-1,1]){
        const corner=vertices.find(v=>v.u+left===x+dx*46 && v.v+origin.top===y+dy*46);
        assert.equal(corner.x,print.x+dx*print.radius);
        assert.equal(corner.y,print.y+dy*print.radius);
        assert.equal(corner.light,1);
      }
    }
  }
});
