'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
test('style sheets bind the actual image bytes and grid to an explicitly synthetic 2D source', () => {
  const base = path.join(root, 'assets/studio');
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json')));
  assert.equal(manifest.kind, 'synthetic-editorial-style-images');
  assert.equal(manifest.actual3D, false);
  assert.equal(manifest.actualRetailProducts, false);
  assert.equal(manifest.userBodyReconstruction, false);
  assert.equal(manifest.sheets.columns * manifest.sheets.rows, 9);
  assert.equal(manifest.sheets.cells.length, 9);
  assert.deepEqual(manifest.files.map(file => file.path).sort(), ['female-sheet.png', 'hero.png', 'male-sheet.png']);
  for (const file of manifest.files) {
    assert.match(file.path, /^[a-z-]+\.png$/);
    const bytes = fs.readFileSync(path.join(base, file.path));
    assert.equal(bytes.length, file.bytes);
    assert.ok(bytes.length < 3 * 1024 * 1024);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), file.sha256);
    assert.equal(bytes.readUInt32BE(16), file.width);
    assert.equal(bytes.readUInt32BE(20), file.height);
    if (file.path !== 'hero.png') assert.equal(file.width / file.height, 2 / 3);
  }
});
test('studio confines its optional real 3D asset reads to this origin and packages explicit local resources', () => {
  const html = fs.readFileSync(path.join(root, 'fitting-studio.html'), 'utf8');
  const view = fs.readFileSync(path.join(root, 'assets/fitting-studio-view.html'), 'utf8');
  const headers = fs.readFileSync(path.join(root, '_headers'), 'utf8');
  const policy = headers.match(/^\/fitting-studio\*\r?\n\s+Content-Security-Policy:\s*([^\r\n]+)/m)?.[1];
  assert.ok(policy);
  assert.match(policy, /(?:^|;)\s*connect-src 'self'(?:;|$)/);
  const scriptTokens = policy.match(/(?:^|;)\s*script-src ([^;]+)/)?.[1].trim().split(/\s+/);
  assert.ok(scriptTokens?.includes("'self'"));
  assert.ok(scriptTokens.every(token => ["'self'", "'wasm-unsafe-eval'"].includes(token)), 'only the existing local analysis WASM permission may accompany self');
  assert.match(policy, /(?:^|;)\s*img-src 'self' blob:(?:;|$)/);
  assert.match(policy, /(?:^|;)\s*frame-ancestors 'none'(?:;|$)/);
  assert.doesNotMatch(html, /<iframe\b|id="gltf-proof-root"/i);
  assert.doesNotMatch(html, /\son\w+\s*=|<script(?![^>]*\bsrc=)[^>]*>/i);
  assert.match(view, /id="studio-3d-view"/);
  assert.match(view, /id="gltf-proof-root"/);
  assert.match(view, /<option value="nova" selected>/);
  assert.doesNotMatch(view, /<(?:iframe|script)\b|\son\w+\s*=/i);
  for (const tag of html.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
    assert.match(tag[1], /^assets\/[a-z0-9/_.-]+(?:\?v=[a-z0-9-]+)?$/i);
    assert.equal(fs.statSync(path.join(root, tag[1].split('?')[0])).isFile(), true);
  }
  const build = fs.readFileSync(path.join(root, 'scripts/build-site.cjs'), 'utf8');
  for (const entry of ['fitting-studio.html','assets/fitting-studio.css','assets/fitting-studio.js','assets/fitting-studio-3d.css','assets/fitting-studio-3d.js','assets/fitting-studio-view.html','assets/fitting-studio-photo.js','assets/fitting-studio-photo.css','assets/studio']) assert.ok(build.includes("'" + entry + "'"));
});

test('the fictional jacket study leads to proportion analysis without selecting a catalog product', () => {
  const html = fs.readFileSync(path.join(root, 'fitting-studio.html'), 'utf8');
  const section = html.match(/<section id="look-benchmark"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section, /실험용 이미지입니다/);
  assert.match(section, /데님 질감도 달라져/);
  assert.match(section, /href="#studio-photo-flow"/);
  assert.doesNotMatch(section, /data-(?:catalog|discovery|outfit)-(?:fit|buy)|[?&]product=/);
  const files = [...section.matchAll(/src="(assets\/studio\/look-study-[a-z]+\.webp)"[^>]+loading="lazy"/g)];
  assert.equal(files.length, 3);
  for (const [, file] of files) {
    const bytes = fs.readFileSync(path.join(root, file));
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
    assert.ok(bytes.length < 50000);
  }
});

test('portrait refresh preserves the chosen target but clears pixels and requires fresh consent', () => {
  const vm = require('node:vm');
  const lab = fs.readFileSync(path.join(root, 'assets/product-lab.js'), 'utf8');
  const start = lab.indexOf(' function syncFitTarget(){');
  const end = lab.indexOf(' function eraseLocalResult(){', start);
  assert.ok(start >= 0 && end > start);
  const events = new Map(), callbacks = new Map();
  const photo = {current: true}, portrait = {state: 'ready', canvas: {width: 100, height: 200}};
  const c = {
    localOutfit: null, localGarment: {}, localCatalogProduct: {id: 'wikimedia-144573623-330289201'}, preparedGarment: {},
    userSelectedTarget: false, consentedProfile: () => false,
    reviewedFlatLay: () => true, suggestedFlatLay: () => false,
    isCurrentCatalogProduct: () => true, isCurrentOutfit: () => true,
    hasAnalyzedPhoto: () => photo.current, studioPortrait: () => portrait.state === 'ready' ? portrait.canvas : null,
    window: {A1StudioPortrait: {fittingTargetPending: () => portrait.state === 'loading'}},
    fitTarget: {value: 'portrait-headless', options: ['photo','portrait','portrait-headless'].map(value => ({value})), addEventListener: (key, fn) => callbacks.set(key, fn)},
    fitTargetLabel: {}, singleControls: {}, renderFitTargetCopy() {},
    photoFitButton: {disabled: false}, photoConsent: {checked: true}, before: {checked: true},
    portraitReadyText: 'ready', portraitPendingText: 'default_pending', portraitRefreshText: 'refreshing', photoReadyText: 'photo',
    discardPoseFit() { c.photoFitButton.disabled = false; }, eraseLocalResult() { c.oldPixels = false; },
    presetCatalogPlacement() {}, preparePoseFit() { c.poseRuns = (c.poseRuns || 0) + 1; },
    localMessage(message) { c.message = message; }, oldPixels: true,
    document: {addEventListener: (key, fn) => events.set(key, fn)}
  };
  vm.runInNewContext(lab.slice(start, end), c);
  const notify = events.get('a1:studio-portrait-changed');
  for (const target of ['portrait-headless','portrait']) {
    c.fitTarget.value = target; c.photoConsent.checked = true; c.oldPixels = true;
    const runs = c.poseRuns || 0;
    portrait.state = 'loading'; notify();
    assert.equal(c.fitTarget.value, target);
    assert.equal(c.fitTargetLabel.hidden, false);
    assert.equal(c.photoFitButton.disabled, true);
    assert.equal(c.photoConsent.checked, false);
    assert.equal(c.oldPixels, false);
    assert.equal(c.poseRuns || 0, runs);
    assert.equal(c.message, 'refreshing');
    portrait.state = 'ready'; notify();
    assert.equal(c.fitTarget.value, target);
    assert.equal(c.photoFitButton.disabled, false);
    assert.equal(c.photoConsent.checked, false);
    assert.equal(c.poseRuns, runs + 1);
    assert.equal(c.localCatalogProduct.id, 'wikimedia-144573623-330289201');
  }
  c.consentedProfile = () => photo.current;
  c.fitTarget.value = 'photo'; notify();
  assert.equal(c.fitTarget.value, 'portrait', 'an eligible product uses the confirmed model by default');
  portrait.state = 'loading'; notify();
  c.fitTarget.value = 'photo'; callbacks.get('change')();
  portrait.state = 'ready'; notify(); assert.equal(c.fitTarget.value, 'photo');
  c.fitTarget.value = 'portrait'; portrait.state = 'loading'; notify();
  portrait.state = 'error'; notify();
  assert.equal(c.fitTarget.value, 'photo');
  assert.equal(c.photoConsent.checked, false);
  photo.current = false; portrait.state = 'ready'; notify();
  assert.equal(c.fitTarget.value, 'portrait-headless');
  assert.equal(c.fitTarget.options[0].disabled, true);
});
