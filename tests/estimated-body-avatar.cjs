'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const avatar = import('../assets/estimated-body-avatar.js');

test('entered widths override only their regions and preserve observed/default provenance', async () => {
  const { shapeFrom } = await avatar;
  const shape = shapeFrom({
    height: 180,
    outline: { chest: .18, shoulders: .22, hips: .21, calf: .07 },
    corrections: { chest: 42, thigh: 19, waist: 500 }
  });
  assert.equal(shape.height, 180);
  assert.deepEqual(shape.front.chest, { value: 42 / 180, source: 'entered' });
  assert.deepEqual(shape.front.thigh, { value: 19 / 180, source: 'entered' });
  assert.deepEqual(shape.front.shoulders, { value: .22, source: 'front' });
  assert.deepEqual(shape.front.hips, { value: .21, source: 'front' });
  assert.deepEqual(shape.front.calf, { value: .07, source: 'front' });
  assert.equal(shape.front.waist.source, 'estimate');
  assert.deepEqual(shape.side, {});
});

test('a front-only photo supplies lengths without inferring side depth or centimeters', async () => {
  const { shapeFrom } = await avatar;
  const p = (x, y) => ({ x, y, visibility: .95 });
  const points = [p(170, 0), p(70, 0), p(150, 105), p(90, 105), null, null,
    p(150, 330), p(90, 330), p(185, 65), p(55, 65), p(190, 130), p(50, 130)];
  const shape = shapeFrom({ outline: null, points });
  assert.equal(shape.height, null);
  assert.deepEqual(shape.side, {});
  for (const key of ['shoulders', 'torso', 'legs', 'arms']) assert.equal(shape.front[key].source, 'joints');
  assert.equal(shape.front.chest.source, 'estimate');
});

test('accepted side depths come from the independent side outline, with missing regions labeled', async () => {
  const { shapeFrom } = await avatar;
  const shape = shapeFrom({ outline: { chest: .25 }, depth: { chest: .14, waist: .115, hips: .12 } });
  assert.deepEqual(shape.front.chest, { value: .25, source: 'front' });
  assert.deepEqual(shape.side.chest, { value: .14, source: 'side' });
  assert.equal(shape.side.calf.source, 'estimate');
});

const landmarks = () => {
  const p = (x, y) => ({ x, y, visibility: .95 });
  return [p(170, 0), p(70, 0), p(150, 105), p(90, 105), null, null,
    p(150, 330), p(90, 330), p(185, 65), p(55, 65), p(190, 130), p(50, 130)];
};

test('joint lengths use the same photo-height basis as the clothing outline', async () => {
  const { shapeFrom } = await avatar;
  const result = shapeFrom({ points: landmarks(), outline: { chest: .21 } });
  const standingHeight = 330 * 1.18;
  assert.equal(result.front.shoulders.value, 100 / standingHeight);
  assert.equal(result.front.torso.value, 105 / standingHeight);
  assert.equal(result.front.legs.value, 225 / standingHeight);
  assert.equal(result.front.chest.value, .21);
  assert.equal(result.front.shoulders.source, 'joints');
});

test('invalid coordinates and unsupported centimeter values never become observations', async () => {
  const { shapeFrom } = await avatar;
  const points = landmarks();
  points[0].x = Infinity;
  const invalid = shapeFrom({ height: 80, points, outline: { chest: .2 }, corrections: { waist: 6.4 } });
  assert.equal(invalid.front.shoulders.source, 'estimate');
  assert.equal(invalid.front.torso.source, 'estimate');
  assert.equal(invalid.front.waist.source, 'estimate', 'supported ratio alone does not make an unsupported cm value valid');
  assert.equal(invalid.front.chest.source, 'front');
  const optional = landmarks();
  optional[8].y = NaN;
  const partial = shapeFrom({ points: optional, corrections: null });
  assert.equal(partial.front.arms.source, 'estimate');
  assert.equal(partial.front.torso.source, 'joints', 'missing optional arms do not erase observed torso proportions');
});

test('extreme accepted shapes and comparison curves fit fully inside their canvas', async () => {
  const { shapeFrom, avatarDrawing } = await avatar;
  const before = shapeFrom({ depth: { chest: .14, waist: .11, hips: .13 } });
  const corrected = shapeFrom({ height: 200, corrections: {
    shoulders: 72, chest: 68, waist: 68, hips: 72, arm: 17,
    thigh: 32, calf: 24, torso: 34, legs: 64, arms: 94
  }, depth: { shoulders: .27, chest: .3, waist: .3, hips: .32, thigh: .2, calf: .15 } });
  for (const item of Object.values(corrected.front)) assert.equal(item.source, 'entered');
  for (const view of ['front', 'side']) for (const comparison of [null, before]) {
    const result = avatarDrawing(corrected, view, comparison);
    assert.ok(Number.isFinite(result.scale) && result.scale > 0);
    for (const path of [...result.current, ...result.before]) for (const [x, y] of path.points) {
      assert.ok(Number.isFinite(x) && x >= 20 - 1e-8 && x <= result.width - 20 + 1e-8);
      assert.ok(Number.isFinite(y) && y >= 20 - 1e-8 && y <= result.height - 20 + 1e-8);
    }
    assert.equal(result.before.length > 0, Boolean(comparison));
  }
});

test('comparison preserves untouched limbs on one scale and does not invent a side view', async () => {
  const { shapeFrom, avatarDrawing } = await avatar;
  const outline = { chest: .19, shoulders: .23, hips: .2 };
  const before = shapeFrom({ height: 180, outline });
  const corrected = shapeFrom({ height: 180, outline, corrections: { chest: 50 } });
  const result = avatarDrawing(corrected, 'front', before);
  assert.deepEqual(result.current.slice(0, 4), result.before.slice(0, 4), 'a chest edit cannot rescale the arms or legs');
  assert.notDeepEqual(result.current[4], result.before[4], 'the torso must visibly reflect the entered width');
  assert.throws(() => avatarDrawing(before, 'side'), /avatar_side_unavailable/);
});

// A small DOM/canvas double exercises memory and input lifecycle without a
// browser or external assets. Pixel appearance is covered by the site UI review.
function documentFixture() {
  const listeners = new Map();
  const doc = { activeElement: null };
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();this.children = [];this.dataset = {};this.attributes = new Map();
      this.events = new Map();this.value = '';this.checked = false;this.hidden = false;
      if (tag === 'canvas') {
        this.width = 300;this.height = 150;
        this.getContext = () => ({
          drawImage() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
          quadraticCurveTo() {}, closePath() {}, fill() {}, stroke() {}, setLineDash() {},
          createLinearGradient: () => ({ addColorStop() {} })
        });
      }
    }
    append(...nodes) { for (const node of nodes) { if (node instanceof Element) { node.remove();node.parentElement = this; }this.children.push(node); } }
    replaceChildren(...nodes) { for (const child of this.children) if (child instanceof Element) child.parentElement = null;this.children = [];this.append(...nodes); }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(node => node !== this);this.parentElement = null; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    removeAttribute(name) { this.attributes.delete(name); }
    addEventListener(type, handler) { this.events.set(type, handler); }
    dispatch(type) { return this.events.get(type)?.({ target: this }); }
    focus() { doc.activeElement = this; }
    get textContent() { return this.children.map(child => child instanceof Element ? child.textContent : String(child)).join(''); }
    set textContent(value) { this.replaceChildren(String(value)); }
    get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
    get validity() { return { valid: this.value === '' || Number.isFinite(this.valueAsNumber) && this.valueAsNumber >= Number(this.min) && this.valueAsNumber <= Number(this.max) }; }
  }
  doc.createElement = tag => new Element(tag);
  doc.addEventListener = (name, handler) => listeners.set(name, handler);
  doc.removeEventListener = (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name); };
  const find = (root, test) => {
    if (!(root instanceof Element)) return null;
    if (test(root)) return root;
    for (const child of root.children) { const result = find(child, test);if (result) return result; }
    return null;
  };
  const target = doc.createElement('div');
  const byId = id => find(target, node => node.id === id);
  const byText = (tag, copy) => find(target, node => node.tagName === tag.toUpperCase() && node.textContent === copy);
  const I = {
    locale: 'ko-KR', register() {},
    setText(node, copy, values = {}) { node.textContent = copy.replace(/\{(\w+)\}/g, (token, key) => String(values[key] ?? token)); }
  };
  return { doc, target, byId, byText, I, listeners };
}

test('same-canvas reanalysis replaces photo copies and clears stale manual and comparison state', async () => {
  const { mountEstimatedAvatar } = await avatar;
  const previousDocument = global.document;
  const fixture = documentFixture();global.document = fixture.doc;
  let view;
  try {
    const { doc, target, byId, byText, I } = fixture;
    const source = doc.createElement('canvas');source.width = 360;source.height = 640;
    source.dataset.referenceMode = 'ai';source.fittingLandmarks = landmarks();
    const outline = { chest: .2, hips: .21 };
    view = mountEstimatedAvatar(target, I);view.show(source, outline);
    const grid = byId('studio-estimated-avatar').children.find(node => node.className === 'studio-estimated-avatar-views');
    const copiedPhoto = () => grid.children[0].children[1];
    const firstPhoto = copiedPhoto();
    byId('avatar-correction-height').value = '180';byId('avatar-correction-chest').value = '42';
    byText('button', '치수 적용').dispatch('click');
    const comparison = byId('avatar-compare-corrections');comparison.checked = true;comparison.dispatch('change');
    assert.match(byId('studio-estimated-avatar-sources').textContent, /직접 입력 1곳/);
    assert.equal(comparison.parentElement.hidden, false);
    view.show(source, outline);
    assert.equal(copiedPhoto(), firstPhoto, 'an unchanged redraw keeps the current photo and corrections');
    assert.equal(byId('avatar-correction-height').value, '180');
    assert.equal(comparison.checked, true);

    source.fittingLandmarks = landmarks();source.fittingLandmarks[2].y += 10;
    view.show(source, outline);
    assert.notEqual(copiedPhoto(), firstPhoto, 'new analysis on the existing canvas updates the copied pixels');
    assert.equal(firstPhoto.width * firstPhoto.height, 1, 'the previous copied photo is erased');
    assert.equal(byId('avatar-correction-height').value, '');
    assert.equal(comparison.checked, false);assert.equal(comparison.parentElement.hidden, true);
    assert.match(byId('studio-estimated-avatar-sources').textContent, /직접 입력 0곳/);

    const secondPhoto = copiedPhoto();
    outline.chest = .24;
    view.show(source, outline);
    assert.notEqual(copiedPhoto(), secondPhoto, 'in-place observation updates also refresh the shape');
    assert.equal(secondPhoto.width * secondPhoto.height, 1);
    const finalPhoto = copiedPhoto(), finalDrawing = grid.children[1].children[1];
    view.clear();
    assert.equal(finalPhoto.width * finalPhoto.height, 1);assert.equal(finalDrawing.width * finalDrawing.height, 1);
    assert.equal(grid.children.length, 0);assert.equal(byId('studio-estimated-avatar').hidden, true);
    assert.equal(source.width, 360, 'the avatar owns its copy, not the analysis canvas');
    view.destroy();view = null;
    assert.equal(fixture.listeners.size, 0);
  } finally { view?.destroy();global.document = previousDocument; }
});

test('correction errors focus the relevant field and reset restores observations without deleting the photo', async () => {
  const { mountEstimatedAvatar } = await avatar;
  const previousDocument = global.document;
  const fixture = documentFixture();global.document = fixture.doc;
  let view;
  try {
    const { doc, target, byId, byText, I } = fixture;
    const source = doc.createElement('canvas');source.dataset.referenceMode = 'ai';source.fittingLandmarks = landmarks();
    view = mountEstimatedAvatar(target, I);view.show(source, { chest: .2 });
    const height = byId('avatar-correction-height'), chest = byId('avatar-correction-chest');
    chest.value = '42';byText('button', '치수 적용').dispatch('click');
    assert.equal(doc.activeElement, height);assert.equal(height.getAttribute('aria-invalid'), 'true');
    assert.match(byId('avatar-correction-status').textContent, /키를 먼저/);
    height.value = '80';chest.value = '85';byText('button', '치수 적용').dispatch('click');
    assert.equal(doc.activeElement, chest);assert.equal(chest.getAttribute('aria-invalid'), 'true');
    height.value = '180';chest.value = '42';byText('button', '치수 적용').dispatch('click');
    assert.equal(chest.getAttribute('aria-invalid'), null);
    assert.equal(byId('avatar-correction-status').textContent, '');
    assert.match(byId('studio-estimated-avatar-sources').textContent, /직접 입력 1곳/);
    byText('button', '치수 지우기').dispatch('click');
    assert.equal(height.value, '');assert.equal(chest.value, '');
    assert.equal(byId('studio-estimated-avatar').hidden, false);
    assert.match(byId('studio-estimated-avatar-sources').textContent, /직접 입력 0곳/);
    assert.equal(byId('avatar-compare-corrections').parentElement.hidden, true);
  } finally { view?.destroy();global.document = previousDocument; }
});

test('2D portrait receives only an applied front waist width relative to entered height', async () => {
  const { mountEstimatedAvatar } = await avatar;
  const previousDocument = global.document;
  const { doc, target, byId, byText, I } = documentFixture();
  global.document = doc;
  let view;
  try {
    const source = doc.createElement('canvas');
    source.dataset.referenceMode = 'ai';
    source.fittingLandmarks = landmarks();
    const applied = [];
    view = mountEstimatedAvatar(target, I, { onWaistChange: () => applied.push(view.frontWaistRatio()) });
    view.show(source, { waist: .21 });
    assert.equal(view.frontWaistRatio(), null, 'observed width is not an entered correction');
    byId('avatar-correction-height').value = '170';
    byId('avatar-correction-waist').value = '30';
    assert.equal(view.frontWaistRatio(), null, 'typing does not apply a correction');
    byText('button', '치수 적용').dispatch('click');
    assert.deepEqual(applied, [30 / 170]);
    byText('button', '치수 지우기').dispatch('click');
    assert.deepEqual(applied, [30 / 170, null]);
    byId('avatar-correction-height').value = '170';
    byId('avatar-correction-waist').value = '31';
    byText('button', '치수 적용').dispatch('click');
    assert.equal(view.frontWaistRatio(), 31 / 170);
    source.fittingLandmarks = landmarks();
    view.show(source, { waist: .22 });
    assert.equal(view.frontWaistRatio(), null, 'replacement invalidates the prior width');
  } finally { view?.destroy();global.document = previousDocument; }
});

test('both studio portraits keep clothing contours registered to body pixels and release them together', async t => {
  const {renderStudioModel, releaseStudioModel, studioMappingFor} = await import('../assets/studio-personal-model.js');
  const profile = require('../assets/proportion-profile.js');
  const {Image, document, A1ProportionProfile} = global;
  t.after(() => Object.assign(global, {Image, document, A1ProportionProfile}));
  global.A1ProportionProfile = profile;
  const requested = [];
  let missingFront = false;
  global.Image = class {
    naturalWidth = 1024;
    naturalHeight = 1536;
    set src(value) {
      this.file = value.split('/studio/').at(-1);
      requested.push(this.file);
      if (this.file === 'female-front.webp') {
        if (missingFront) return queueMicrotask(() => this.onerror());
        this.naturalWidth = 464;
        this.naturalHeight = 1024;
      }
      queueMicrotask(() => this.onload());
    }
    removeAttribute() {}
  };
  // Encode each source coordinate as color to check the actual resampled
  // pixels at the projected landmarks without a native canvas dependency.
  const data = new Uint8ClampedArray(341 * 512 * 4);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 341; x++) {
    const i = (y * 341 + x) * 4;
    data[i] = x / 2;
    data[i + 1] = y / 2;
    data[i + 3] = 255;
  }
  const frontData = data.slice();
  for (let i = 2; i < frontData.length; i += 4) frontData[i] = 144;
  global.document = {createElement() {
    const canvas = {};
    canvas.getContext = () => ({
      drawImage(image) { canvas.front = image.file === 'female-front.webp'; },
      getImageData: () => ({data: (canvas.front ? frontData : data).slice()}),
      createImageData: () => ({data: new Uint8ClampedArray(data.length)}),
      putImageData(image) { canvas.pixels = image.data; }
    });
    return canvas;
  }};
  assert.equal(studioMappingFor({}), null);
  const width = pair => pair[1].x - pair[0].x;
  for (const model of ['male','female']) {
    const stock = await renderStudioModel(model);
    const front = stock.canvas.fittingContour;
    assert.equal(front.hair?.length, model === 'female' ? 11 : undefined);
    assert.equal(studioMappingFor(stock.canvas).model, model);
    assert.equal(studioMappingFor(stock.canvas).personalized, false);
    if (model === 'male') {
      assert.deepEqual(stock.canvas.pixels, data);
      assert.deepEqual(requested, ['male-sheet.png']);
    } else {
      const pixels = stock.canvas.pixels;
      assert.deepEqual(pixels.subarray(0, 94 * 341 * 4), data.subarray(0, 94 * 341 * 4));
      for (const [x,y] of [[136,192],[234,191],[132,260],[235,260]]) {
        assert.equal(pixels[(y * 341 + x) * 4 + 2], 144, 'elbows and wrists use the short sleeve front');
      }
      assert.equal(pixels[(190 * 341 + 70) * 4 + 2], 0, 'the outside backdrop is untouched');
    }
    const corrected = await renderStudioModel(model, {}, {frontWaistRatio: .18});
    assert.ok(width(corrected.canvas.fittingContour.waist) > width(front.waist));
    assert.equal(studioMappingFor(corrected.canvas).personalized, true);
    const extended = await renderStudioModel(model, profile.build({armLegRatio: .85}));
    assert.ok(extended.landmarks[10].y > stock.landmarks[10].y + 10);
    assert.deepEqual(extended.landmarks.slice(0,4), stock.landmarks.slice(0,4));
    assert.deepEqual(extended.canvas.fittingContour.hem, front.hem, 'the sleeve cannot pull up the belt');
    const fit = await renderStudioModel(model, profile.build({
      shoulderHipRatio: 2, legTorsoRatio: 2.5, armLegRatio: .81
    }), {frontWaistRatio: .22});
    const {fittingContour: contour, fittingLandmarks: pose, pixels} = fit.canvas;
    const registration = studioMappingFor(fit.canvas);
    assert.equal(registration.model, model);
    assert.equal(registration.personalized, true);
    const wrist = front.cuffs[0];
    assert.deepEqual(registration.mapping.project([wrist.x, wrist.y]), pose[11]);
    assert.equal(pose.length, 18);
    assert.deepEqual(pose.slice(12), Array(6).fill(null));
    assert.ok(width(contour.shoulders) > width(front.shoulders));
    assert.ok(width(contour.hips) < width(front.hips));
    assert.ok(Math.abs(pose[8].x - pose[10].x) < 13, 'the broad waist must not kink either forearm');
    assert.ok(Math.abs(pose[9].x - pose[11].x) < 13);
    assert.deepEqual(pixels.subarray(0, 92 * 341 * 4), data.subarray(0, 92 * 341 * 4));
    for (const [key, points] of Object.entries(front)) {
      if (key !== 'hair') assert.ok(width(contour[key]) > 0);
      points.forEach((origin, index) => {
        const {x, y} = contour[key][index];
        const i = (Math.round(y) * 341 + Math.round(x)) * 4;
        assert.ok(Math.abs(pixels[i] * 2 - origin.x) <= 2, key + ' x');
        assert.ok(Math.abs(pixels[i + 1] * 2 - origin.y) <= 2, key + ' y');
      });
    }
    for (const result of [fit, stock, extended, corrected]) {
      releaseStudioModel(result);
      assert.equal(studioMappingFor(result.canvas), null);
      assert.equal(result.canvas.fittingContour, undefined);
      assert.equal(result.canvas.fittingLandmarks, undefined);
      assert.equal(result.canvas.width * result.canvas.height, 1);
      assert.equal(result.landmarks.length, 0);
    }
  }
  assert.deepEqual(requested, ['male-sheet.png', 'female-sheet.png', 'female-front.webp']);
  missingFront = true;
  const fallback = await import('../assets/studio-personal-model.js?missing-front');
  const original = await fallback.renderStudioModel('female');
  assert.deepEqual(original.canvas.pixels, data, 'an unavailable short sleeve frame keeps the original portrait usable');
  fallback.releaseStudioModel(original);
});
