'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/ai-studio.js'), 'utf8');

// DOM/decoder doubles exercise the shipped controller's error and privacy
// lifecycle. These tests do not claim to run MediaPipe or decode real photos.
function fixture({ webgl = false, Pose } = {}) {
  const nodes = new Map(), events = [], urls = new Map(), revoked = [], timers = new Map();
  const settings = { decode: 'ok' };
  let nextTimer = 0, nextUrl = 0;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.dataset = {}; this.style = {}; this.attributes = {};
      this.listeners = new Map(); this.children = []; this.hidden = false; this.disabled = false;
      this.checked = false; this.value = ''; this.width = 1; this.height = 1; this.textContent = '';
      this.draws = []; this.classList = { toggle() {} };
    }
    set id(value) { this._id = value; nodes.set('#' + value, this); }
    get id() { return this._id; }
    addEventListener(name, callback) { const callbacks = this.listeners.get(name) || []; callbacks.push(callback); this.listeners.set(name, callbacks); }
    async emit(name, detail = {}) { for (const callback of this.listeners.get(name) || []) await callback({ type: name, target: this, preventDefault() {}, ...detail }); }
    append(...items) { for (const item of items) item.parent = this; this.children.push(...items); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(item => item !== this); }
    after(...items) { this.append(...items); }
    before(...items) { this.append(...items); }
    replaceChildren(...items) { this.children = [...items]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    getContext(kind) {
      if (kind !== '2d') return webgl ? { getExtension: () => ({ loseContext() {} }) } : null;
      return { drawImage: (...args) => this.draws.push(args), clearRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} };
    }
    focus() {} scrollIntoView() {}
  }
  for (const id of ['ai-form', 'ai-photo', 'ai-analyze', 'ai-clear', 'ai-output', 'ai-status', 'ai-file-info',
    'ai-result', 'ai-summary', 'ai-metrics', 'ai-notes', 'ai-placeholder', 'ai-photo-preview', 'ai-preview-canvas', 'ai-canvas']) {
    const element = new Element(id.includes('canvas') ? 'canvas' : 'div'); element.id = id;
  }
  nodes.get('#ai-result').hidden = true;
  nodes.set('#ai-result .eyebrow', new Element('p'));
  nodes.set('#ai-result .ai-result-copy', new Element('div'));
  const document = {
    currentScript: { src: 'https://a1.example/assets/ai-studio.js' },
    querySelector: selector => nodes.get(selector) || null,
    createElement: tag => new Element(tag),
    addEventListener() {},
    dispatchEvent: event => events.push(event),
    head: new Element('head')
  };
  class LocalURL extends URL {
    static createObjectURL(file) { const url = 'blob:test/' + (++nextUrl); urls.set(url, file); return url; }
    static revokeObjectURL(url) { revoked.push(url); urls.delete(url); }
  }
  class Image {
    constructor() { this.naturalWidth = 850; this.naturalHeight = 1274; }
    set src(url) {
      this._src = url;
      if (settings.decode === 'pending') return;
      queueMicrotask(() => { if (!this._src) return; if (settings.decode === 'error') this.onerror?.(); else this.onload?.(); });
    }
    removeAttribute() { this._src = ''; }
  }
  const window = { addEventListener() {}, A1BodyAnalysis: { analyzePose() { throw Error('No fabricated analysis'); } }, Pose };
  const context = { window, document, URL: LocalURL, Image, DOMException,
    CustomEvent: class { constructor(type, { detail } = {}) { this.type = type; this.detail = detail; } },
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  vm.runInNewContext(source, context);
  const get = id => nodes.get('#' + id);
  const choose = file => { get('ai-photo').files = [file]; return get('ai-photo').emit('change'); };
  const confirm = async (crop = '30') => {
    get('ai-reference-crop').value = crop; await get('ai-reference-crop').emit('input');
    get('ai-reference-face-confirm').checked = true; await get('ai-reference-face-confirm').emit('change');
    await get('ai-reference-apply').emit('click');
  };
  return { get, choose, confirm, events, revoked, timers, urls, settings, window, document, context };
}
const jpg = { name: 'full-body.jpg', size: 150000, type: 'image/jpeg' };
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

test('unsupported WebGL exposes an explicitly manual, face-cropped photo without AI metrics', async () => {
  const f = fixture();
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  assert.match(f.get('ai-status').textContent, /WebGL/);
  assert.equal(f.get('ai-photo-reference').open, true);
  assert.equal(f.get('ai-reference-apply').disabled, true);
  assert.equal(f.document.head.children.length, 0, 'unsupported graphics must not start a model download');
  await f.confirm('30');
  const clean = f.get('ai-clean-canvas');
  assert.equal(clean.width, 850);
  assert.equal(clean.height, 1274 - Math.floor(1274 * .30));
  assert.equal(clean.dataset.referenceMode, 'manual');
  assert.equal(clean.fittingLandmarks, undefined);
  assert.equal(f.window.A1PhotoProportions.proportions(), null);
  assert.equal(f.window.A1PhotoProportions.silhouette(), null);
  assert.equal(f.get('ai-metrics').children.length, 0);
  assert.equal(f.get('ai-result').dataset.photoMode, 'manual');
  assert.match(f.get('ai-summary').textContent, /AI 체형 분석 아님/);
  assert.equal(f.get('ai-result').hidden, false);
  assert.equal(f.get('ai-clear').disabled, false);
  assert.equal(f.get('ai-preview-canvas').width, 1);
  assert.equal(f.get('ai-reference-canvas').width, 1);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  assert.equal(f.events.filter(event => event.type === 'a1:photo-reference-ready').length, 1);
  assert.equal(f.urls.size, 0, 'decoded blob URL is released');
  await f.get('ai-clear').emit('click');
  assert.equal(clean.width * clean.height, 1);
  assert.equal(clean.dataset.referenceMode, undefined);
  assert.equal(f.get('ai-result').hidden, true);
  assert.equal(f.get('ai-reference-continue').hidden, true);
  assert.equal(f.get('ai-clear').disabled, true);
});

test('manual preparation cancels a waiting model and discards its late completion', async () => {
  let finishInitialize, closed = 0;
  const f = fixture({ webgl: true, Pose: class {
    setOptions() {} onResults() {}
    initialize() { return new Promise(resolve => { finishInitialize = resolve; }); }
    async close() { closed++; }
    async send() { throw Error('Cancelled model must not process the photo'); }
  } });
  await f.choose(jpg);
  const run = f.get('ai-form').emit('submit');
  await flush();
  assert.equal(typeof finishInitialize, 'function');
  await f.confirm();
  await run;
  assert.equal(f.get('ai-output').attributes['aria-busy'], 'false');
  assert.equal(f.get('ai-result').dataset.photoMode, 'manual');
  assert.equal(f.timers.size, 0, 'cancellation must release pending inference timers');
  finishInitialize(); await flush();
  assert.equal(closed, 1);
  assert.equal(f.get('ai-clean-canvas').dataset.referenceMode, 'manual');
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
});

test('mobile missing MIME works, unsupported HEIC fails clearly and cannot retain a previous photo', async () => {
  const f = fixture();
  await f.choose({ ...jpg, type: '' });
  assert.equal(f.get('ai-analyze').disabled, false);
  await f.confirm();
  f.settings.decode = 'error';
  await f.choose({ name: 'photo.heic', size: 100000, type: 'image/heic' });
  assert.match(f.get('ai-status').textContent, /JPG·PNG/);
  assert.equal(f.get('ai-analyze').disabled, true);
  assert.equal(f.get('ai-result').hidden, true);
  assert.equal(f.get('ai-clean-canvas').width, 1);
  assert.equal(f.get('ai-photo-reference').hidden, true);
  assert.equal(f.urls.size, 0);
  assert.equal(f.timers.size, 0);
});

test('stalled decoding times out, remains replaceable, and duplicate initialization attaches no handlers', async () => {
  const f = fixture(); f.settings.decode = 'pending';
  const waiting = f.choose(jpg); await flush();
  const [id, timer] = [...f.timers].find(([, value]) => value.delay === 15000);
  assert.ok(timer); timer.callback(); await waiting;
  assert.equal(f.timers.has(id), false);
  assert.match(f.get('ai-status').textContent, /사진을 여는 데 시간이 오래/);
  assert.equal(f.get('ai-photo').disabled, false);
  assert.equal(f.get('ai-analyze').disabled, true);
  assert.equal(f.urls.size, 0);
  const handlers = f.get('ai-photo').listeners.get('change').length;
  vm.runInNewContext(source, f.context);
  assert.equal(f.get('ai-photo').listeners.get('change').length, handlers);
  f.settings.decode = 'ok'; await f.choose(jpg);
  assert.equal(f.get('ai-analyze').disabled, false);
});


test('a stalled model script is removed and a new photo can cancel the retry', async () => {
  const f = fixture({ webgl: true });
  await f.choose(jpg);
  const first = f.get('ai-form').emit('submit');
  await flush();
  const oldScript = f.document.head.children[0];
  const timer = [...f.timers.values()].find(item => item.delay === 45000);
  assert.ok(timer, 'a script request has a deadline even without a browser error event');
  timer.callback();
  await first;
  assert.match(f.get('ai-status').textContent, /AI 분석 실행 파일/);
  assert.equal(f.document.head.children.length, 0);
  assert.equal(f.get('ai-photo-reference').open, true);

  const retry = f.get('ai-form').emit('submit');
  await flush();
  const newScript = f.document.head.children[0];
  assert.ok(newScript);
  assert.notEqual(newScript, oldScript);
  assert.equal(f.get('ai-photo').disabled, false);
  await f.choose({ ...jpg, name: 'replacement.jpg' });
  await retry;
  assert.equal(f.get('ai-output').attributes['aria-busy'], 'false');
  assert.match(f.get('ai-file-info').textContent, /replacement.jpg/);
  assert.equal(f.get('ai-result').hidden, true);
  assert.equal(f.get('ai-analyze').disabled, false);
  newScript.onerror();
  await flush();
  assert.equal(f.timers.size, 0);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
});

test('cancel preserves the decoded photo and blocks the pending run from publishing', async () => {
  const f = fixture({ webgl: true });
  const cancel = f.get('ai-analysis-cancel');
  assert.equal(cancel.hidden, true);
  await f.choose(jpg);
  const run = f.get('ai-form').emit('submit');
  await flush();
  assert.equal(cancel.hidden, false);
  await cancel.emit('click');
  await run;
  assert.equal(cancel.hidden, true);
  assert.equal(f.get('ai-analyze').disabled, false);
  assert.equal(f.get('ai-photo-preview').hidden, false);
  assert.equal(f.get('ai-result').hidden, true);
  f.document.head.children[0].onerror();
  await flush();
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
});

test('a settled segmentation error retries once with joints only, never claiming an outline', async () => {
  const calls = [];
  const f = fixture({ webgl: true, Pose: class {
    setOptions(options) { this.mask = options.enableSegmentation; calls.push(['start', this.mask]); }
    onResults(callback) { this.callback = callback; }
    async initialize() {}
    async reset() {}
    async send() {
      if (this.mask) throw Error('Simulated optional mask pipeline error');
      this.callback({poseLandmarks: Array.from({ length: 33 }, (_, id) =>
        ({x: id % 2 ? .37 : .63, y: .20 + .04 * (id - 11), visibility: .95}))});
    }
    async close() { calls.push(['close', this.mask]); }
  }});
  f.window.A1BodyAnalysis.analyzePose = points => {
    assert.equal(points.length, 29, 'fallback still requires landmarks from the model, not defaults');
    return {ok: true, summary: 'Analyzed', notes: [], metrics: {shoulderHipRatio: 1.2, legTorsoRatio: 1.8}};
  };
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  await flush();
  assert.deepEqual(calls, [['start',true],['close',true],['start',false],['close',false]]);
  assert.equal(f.get('ai-result').dataset.photoMode, 'ai');
  assert.match(f.get('ai-notes').textContent, /옷 윤곽은 적용하지 않았습니다/);
  assert.equal(f.window.A1PhotoProportions.silhouette(), null);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 1);
  assert.equal(f.urls.size, 0);
});

test('a timed out segmentation graph does not launch another model alongside still-running work', async () => {
  let count = 0, finish, closed = 0;
  const f = fixture({ webgl: true, Pose: class {
    constructor() { count++; }
    setOptions() {} onResults() {}
    async initialize() {}
    async reset() {}
    send() { return new Promise(resolve => { finish = resolve; }); }
    async close() { closed++; }
  }});
  await f.choose(jpg);
  const run = f.get('ai-form').emit('submit');
  for (let i = 0; i < 10 && !finish; i++) await flush();
  assert.equal(typeof finish, 'function');
  const deadline = [...f.timers.values()].find(item => item.delay === 45000);
  deadline.callback();
  await run;
  assert.equal(count, 1);
  assert.equal(closed, 0, 'do not free WASM memory while it is in use');
  assert.equal(f.get('ai-photo-reference').open, true);
  assert.equal(f.get('ai-result').hidden, true);
  finish(); await flush();
  assert.equal(closed, 1);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
});
