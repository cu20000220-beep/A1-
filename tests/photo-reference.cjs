'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { Blob, File } = require('node:buffer');
const source = fs.readFileSync(require.resolve('../assets/ai-studio.js'), 'utf8');

// DOM/decoder doubles exercise the shipped controller's error and privacy
// lifecycle. These tests do not claim to run MediaPipe or decode real photos.
function fixture({ webgl = false, Pose, fetchPhoto } = {}) {
  const nodes = new Map(), events = [], urls = new Map(), revoked = [], timers = new Map();
  const fetches = [], submissions = [];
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
    requestSubmit() { const result = this.emit('submit'); submissions.push(result); return result; }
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
  nodes.get('#ai-clear').disabled = true; // Matches the initial HTML before a photo has been chosen.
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
  const context = { window, document, URL: LocalURL, Image, DOMException, AbortController, File,
    fetch(url, options) {
      fetches.push({ url, options });
      return fetchPhoto ? fetchPhoto(url, options) : Promise.resolve({ ok: true,
        blob: async () => new Blob(['Fixture image bytes'], { type: 'image/jpeg' }) });
    },
    CustomEvent: class { constructor(type, { detail } = {}) { this.type = type; this.detail = detail; } },
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  vm.runInNewContext(source, context);
  const get = id => nodes.get('#' + id);
  const choose = file => { get('ai-photo').files = [file]; return get('ai-photo').emit('change'); };
  const confirm = async (crop = '30') => {
    get('ai-photo-reference').open = true;
    await get('ai-photo-reference').emit('toggle');
    get('ai-reference-crop').value = crop; await get('ai-reference-crop').emit('input');
    get('ai-reference-face-confirm').checked = true; await get('ai-reference-face-confirm').emit('change');
    await get('ai-reference-apply').emit('click');
  };
  return { get, choose, confirm, events, revoked, timers, urls, settings, window, document, context, fetches, submissions };
}
const jpg = { name: 'full-body.jpg', size: 150000, type: 'image/jpeg' };
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

test('unsupported WebGL exposes an explicitly manual, face-cropped photo without AI metrics', async () => {
  const f = fixture();
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  assert.match(f.get('ai-status').textContent, /WebGL/);
  assert.equal(f.get('ai-reference-recovery').dataset.failure, 'capability');
  assert.match(f.get('ai-reference-recovery').textContent, /브라우저의 그래픽/);
  assert.doesNotMatch(f.get('ai-reference-recovery').textContent, /다시 찍어/);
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
  assert.equal(f.get('ai-reference-recovery').dataset.failure, 'library');
  assert.match(f.get('ai-reference-recovery').textContent, /인터넷 연결/);
  assert.doesNotMatch(f.get('ai-reference-recovery').textContent, /다시 찍어/);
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

test('retry waits for a cancelled runtime initialization before starting another one', async () => {
  let finishFirst;
  const initialized = [], sent = [], closed = [];
  let created = 0;
  const f = fixture({ webgl: true, Pose: class {
    constructor() { this.id = ++created; }
    setOptions() {} onResults() {}
    initialize() {
      initialized.push(this.id);
      return this.id === 1 ? new Promise(resolve => { finishFirst = resolve; }) : Promise.resolve();
    }
    async reset() {}
    async send() { sent.push(this.id); throw Error('Fixture stops before real inference'); }
    async close() { closed.push(this.id); }
  } });
  await f.choose(jpg);
  const first = f.get('ai-form').emit('submit');
  await flush();
  await f.get('ai-analysis-cancel').emit('click');
  await first;
  const retry = f.get('ai-form').emit('submit');
  await flush();
  assert.deepEqual(initialized, [1], 'MediaPipe must not overwrite its shared loader factories concurrently');
  assert.match(f.get('ai-status').textContent, /이전 AI 실행기/);
  finishFirst();
  await retry;
  await flush();
  assert.deepEqual(initialized, [1, 2, 3]);
  assert.deepEqual(sent, [2, 3], 'only the new photo run and its joints-only fallback see a photo');
  assert.deepEqual(closed, [1, 2, 3]);
  assert.equal(f.get('ai-analyze').disabled, false);
  assert.equal(f.timers.size, 0);
});

test('cancelled queued initialization is skipped after an earlier loader failure', async () => {
  let failFirst;
  const initialized = [], closed = [];
  let created = 0;
  const f = fixture({ webgl: true, Pose: class {
    constructor() { this.id = ++created; }
    setOptions() {} onResults() {}
    initialize() {
      initialized.push(this.id);
      return this.id === 1 ? new Promise((_, reject) => { failFirst = reject; }) : Promise.resolve();
    }
    async close() { closed.push(this.id); }
    async send() { assert.fail('cancelled work cannot process a photograph'); }
  } });
  await f.choose(jpg);
  const first = f.get('ai-form').emit('submit');
  await flush();
  await f.get('ai-analysis-cancel').emit('click');
  await first;
  const queued = f.get('ai-form').emit('submit');
  await flush();
  await f.get('ai-analysis-cancel').emit('click');
  await queued;
  failFirst(Error('Fixture download failed'));
  await flush();
  await flush();
  assert.deepEqual(initialized, [1]);
  assert.deepEqual(closed, [1]); // Queued cancellation never allocated a second Pose.
  assert.equal(f.get('ai-output').attributes['aria-busy'], 'false');
  assert.equal(f.timers.size, 0);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
});

test('optional garment pose skips a busy body graph and can estimate on a later request', async () => {
  let failBody;
  const initialized = [], sent = [];
  let created = 0;
  const f = fixture({ webgl: true, Pose: class {
    constructor() { this.id = ++created; }
    setOptions() {} onResults(callback) { this.onResult = callback; }
    initialize() {
      initialized.push(this.id);
      return this.id === 1 ? new Promise((_, reject) => { failBody = reject; }) : Promise.resolve();
    }
    async close() {}
    async send() { sent.push(this.id); this.onResult({}); }
  } });
  await f.choose(jpg);
  const body = f.get('ai-form').emit('submit');
  await flush();
  const garment = f.window.A1GarmentPose.estimate({ width: 320, height: 480 });
  await flush();
  assert.deepEqual(initialized, [1], 'body and optional garment estimators share the vendor loader');
  failBody(Error('Fixture download failed'));
  await body;
  assert.equal(await garment, null, 'the overlapping optional estimator falls back');
  assert.deepEqual(initialized, [1]);
  await flush();
  assert.equal(await f.window.A1GarmentPose.estimate({ width: 320, height: 480 }), null);
  assert.deepEqual(initialized, [1, 2]);
  assert.deepEqual(sent, [2]);
  assert.equal(f.timers.size, 0);
});

test('the opt-in public example preserves an existing photo until explicitly requested and uses real error handling', async () => {
  const f = fixture();
  const button = f.get('ai-sample-analyze');
  assert.equal(f.fetches.length, 0);
  assert.equal(Boolean(f.get('ai-sample-check').open), false);
  await f.choose(jpg);
  await f.get('ai-sample-check').emit('toggle');
  assert.equal(f.fetches.length, 0, 'opening the example details does not load or replace any photo');
  assert.equal(f.submissions.length, 0);
  assert.match(button.textContent, /예시 사진으로 바꾸고/);
  assert.match(f.get('ai-file-info').textContent, /full-body.jpg/);
  await button.emit('click');
  await Promise.all(f.submissions);
  assert.equal(f.fetches.length, 1);
  assert.equal(f.fetches[0].url, 'https://a1.example/assets/photos/man.jpg');
  assert.equal(f.fetches[0].options.credentials, 'omit');
  assert.equal(f.submissions.length, 1, 'the example invokes the existing analysis submit path');
  assert.match(f.get('ai-file-info').textContent, /공개 예시 사진/);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-cleared').at(-1).detail.reason, 'sample-photo');
  assert.match(f.get('ai-status').textContent, /WebGL/, 'unsupported AI cannot be disguised as a successful example');
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  assert.equal(f.urls.size, 0);
  assert.equal(f.timers.size, 0);
  await f.get('ai-clear').emit('click');
  assert.equal(f.get('ai-preview-canvas').width, 1);
  assert.equal(f.get('ai-reference-canvas').width, 1);
  assert.equal(f.get('ai-analyze').disabled, true);
});

test('lab reset reaches the photo owner even when the photo-only control is disabled', async () => {
  const f = fixture();
  assert.ok(f.get('ai-clear').disabled);
  await f.get('ai-form').emit('a1:clear-all');
  assert.equal(f.events.at(-1).detail.reason, 'all');
  await f.get('ai-sample-manual').emit('click');
  assert.equal(f.get('ai-reference-crop').value, '26');
  assert.equal(f.get('ai-reference-crop').min, '26');
  assert.ok(f.get('ai-reference-apply').disabled);
  await f.confirm('26');
  assert.equal(f.get('ai-clean-canvas').publicSample, true);
  await f.get('ai-form').emit('a1:clear-all');
  assert.equal(f.get('ai-clean-canvas').width, 1);
  assert.equal(f.get('ai-clean-canvas').publicSample, undefined);
  await f.choose({...jpg, name: 'public-example.jpg'});
  assert.equal(f.get('ai-reference-crop').value, '22');
  assert.equal(f.get('ai-reference-crop').min, '5');
  await f.confirm('26');
  assert.equal(f.get('ai-clean-canvas').publicSample, false);
});

test('missing requestSubmit keeps the prepared photo ready for manual analysis', async () => {
  for (const example of [true, false]) {
    const f = fixture();
    const form = f.get('ai-form');
    form.requestSubmit = undefined;
    if (example) {
      await f.get('ai-sample-analyze').emit('click');
    } else {
      const consent = f.document.createElement('input');
      consent.id = 'avatar-reference-consent';
      consent.checked = true;
      await f.choose(jpg);
      assert.equal(consent.checked, true, 'the checked option reaches the same auto-start path');
      assert.equal(f.fetches.length, 0, 'personal photo remains on-device');
    }
    assert.equal(f.get('ai-photo-preview').hidden, false);
    assert.equal(f.get('ai-analyze').disabled, false);
    assert.equal(f.get('ai-clear').disabled, false);
    assert.equal(f.get('ai-analysis-cancel').hidden, true);
    assert.match(f.get('ai-status').textContent, /사진이 준비됐습니다. 무료 분석 버튼/);
    assert.equal(f.submissions.length, 0);
    assert.equal(f.get('ai-reference-recovery').hidden, true, 'no diagnosis before analysis');
    await form.emit('submit');
    assert.match(f.get('ai-status').textContent, /WebGL/, 'the manual submit reaches the actual capability check');
    assert.equal(f.get('ai-reference-recovery').dataset.failure, 'capability');
    assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
    await f.get('ai-clear').emit('click');
    assert.equal(f.get('ai-analyze').disabled, true);
    assert.equal(f.get('ai-photo-preview').hidden, true);
  }
});

test('clearing or choosing a personal photo aborts a pending example and ignores a late download', async () => {
  for (const replace of [false, true]) {
    let finish;
    const f = fixture({ fetchPhoto: () => new Promise(resolve => { finish = resolve; }) });
    const loading = f.get('ai-sample-analyze').emit('click');
    await flush();
    assert.equal(f.get('ai-clear').disabled, false);
    assert.equal(f.get('ai-sample-analyze').disabled, true);
    if (replace) await f.choose({ ...jpg, name: 'my-replacement.jpg' });
    else await f.get('ai-clear').emit('click');
    assert.equal(f.fetches[0].options.signal.aborted, true);
    finish({ ok: true, blob: async () => new Blob(['Fixture image bytes'], { type: 'image/jpeg' }) });
    await loading;
    assert.equal(f.submissions.length, 0);
    assert.equal(f.get('ai-sample-analyze').disabled, false);
    assert.equal(f.get('ai-analyze').disabled, !replace);
    if (replace) assert.match(f.get('ai-file-info').textContent, /my-replacement.jpg/);
    else assert.match(f.get('ai-status').textContent, /지웠습니다/);
    assert.equal(f.timers.size, 0);
    assert.equal(f.urls.size, 0);
  }
});

test('a missing or stalled public example remains retryable without creating an AI result', async () => {
  for (const stalled of [false, true]) {
    const f = fixture({ fetchPhoto: () => stalled ? new Promise(() => {}) : Promise.resolve({ ok: false }) });
    const loading = f.get('ai-sample-analyze').emit('click');
    await flush();
    if (stalled) [...f.timers.values()].find(timer => timer.delay === 15000).callback();
    await loading;
    assert.match(f.get('ai-status').textContent, /공개 예시 사진을 불러오지 못했습니다/);
    assert.equal(f.fetches[0].options.signal.aborted, true);
    assert.equal(f.get('ai-sample-analyze').disabled, false);
    assert.equal(f.get('ai-analyze').disabled, true);
    assert.equal(f.get('ai-clear').disabled, true);
    assert.equal(f.submissions.length, 0);
    assert.equal(f.timers.size, 0);
  }
});

test('only a rejected photo pose recommends retaking; runtime and display failures keep the same photo', async () => {
  for (const failure of ['runtime', 'inference', 'result', 'quality']) {
    const f = fixture({ webgl: true, Pose: class {
      setOptions() {} onResults(callback) { this.onResult = callback; }
      async initialize() { if (failure === 'runtime') throw Error('Fixture initialization failure'); }
      async reset() {}
      async send() {
        if (failure === 'inference') throw Error('Fixture runtime failure');
        this.onResult({});
      }
      async close() {}
    } });
    if (failure === 'quality') f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
    await f.choose(jpg);
    const help = f.get('ai-reference-recovery');
    assert.equal(help.hidden, true, 'preparing a new photo does not diagnose a failure');
    await f.get('ai-form').emit('submit');
    assert.equal(help.hidden, false);
    assert.equal(help.dataset.failure, failure === 'inference' ? 'runtime' : failure);
    if (failure === 'quality') {
      assert.match(help.textContent, /다시 찍어/);
      assert.match(f.get('ai-status').textContent, /전신 기준점을 찾지 못했습니다/);
    } else {
      assert.doesNotMatch(help.textContent, /다시 찍어/);
      assert.match(help.textContent, /같은 사진/);
      assert.doesNotMatch(f.get('ai-status').textContent, /다른 사진/);
    }
    assert.equal(f.get('ai-analyze').disabled, false);
    await f.choose({ ...jpg, name: 'new-photo.jpg' });
    assert.equal(help.hidden, true, 'the old diagnosis does not follow a replacement photo');
    assert.equal(help.dataset.failure, undefined);
  }
});

// Synthetic landmarks exercise real ratio validation; the Pose double below
// deliberately does not claim actual model inference or device compatibility.
const uprightLandmarks = () => {
  const points = Array.from({ length: 33 }, () => ({ x: .5, y: .1, visibility: .95 }));
  for (const [id, x, y] of [[11,.35,.2], [12,.65,.2], [23,.4,.5], [24,.6,.5],
    [25,.4,.72], [26,.6,.72], [27,.4,.95], [28,.6,.95]]) points[id] = { x, y, visibility: .95 };
  return points;
};

test('a settled segmentation error retries once with joints only, never claiming an outline', async () => {
  const calls = [];
  const f = fixture({ webgl: true, Pose: class {
    setOptions(options) { this.mask = options.enableSegmentation; calls.push(['start', this.mask]); }
    onResults(callback) { this.callback = callback; }
    async initialize() {}
    async reset() {}
    async send() {
      if (this.mask) throw Error('Simulated optional mask pipeline error');
      this.callback({ poseLandmarks: uprightLandmarks() });
    }
    async close() { calls.push(['close', this.mask]); }
  }});
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  await flush();
  assert.deepEqual(calls, [['start',true],['close',true],['start',false],['close',false]]);
  await f.confirm('0');
  assert.equal(f.get('ai-result').dataset.photoMode, 'ai');
  assert.match(f.get('ai-notes').textContent, /옷 윤곽은 적용하지 않았습니다/);
  assert.equal(f.window.A1PhotoProportions.silhouette(), null);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 1);
  const ratios = f.events.find(event => event.type === 'a1:analysis-ready').detail.metrics;
  assert.ok(Math.abs(ratios.shoulderHipRatio - 1.5) < 1e-10);
  assert.ok(Math.abs(ratios.legTorsoRatio - 1.5) < 1e-10);
  assert.equal(f.urls.size, 0);
});

test('a landmark-only retry with no detected body stays a failure without invented ratios', async () => {
  const modes = [];
  const f = fixture({ webgl: true, Pose: class {
    setOptions(options) { this.mask = options.enableSegmentation; modes.push(this.mask); }
    onResults(callback) { this.callback = callback; }
    async initialize() {} async reset() {} async close() {}
    async send() {
      if (this.mask) throw Error('Simulated optional mask failure');
      this.callback({ poseLandmarks: [] });
    }
  } });
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  assert.deepEqual(modes, [true, false]);
  assert.equal(f.get('ai-result').hidden, true);
  assert.equal(f.window.A1PhotoProportions.proportions(), null);
  assert.equal(f.window.A1PhotoProportions.silhouette(), null);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  assert.match(f.get('ai-status').textContent, /전신 기준점을 찾지 못했습니다/);
  assert.equal(f.get('ai-reference-recovery').dataset.failure, 'quality');
  assert.equal(f.get('ai-analyze').disabled, false, 'the unchanged photo remains available for a retry');
});

test('cancel during failed-graph teardown prevents fallback from using the photo', async () => {
  let finishClose;
  const modes = [], sent = [];
  const f = fixture({ webgl: true, Pose: class {
    setOptions(options) { this.mask = options.enableSegmentation; modes.push(this.mask); }
    onResults() {} async initialize() {} async reset() {}
    async send() { sent.push(this.mask); throw Error('Simulated optional mask failure'); }
    close() { return new Promise(resolve => { finishClose = resolve; }); }
  } });
  await f.choose(jpg);
  const run = f.get('ai-form').emit('submit');
  for (let i = 0; i < 10 && !finishClose; i++) await flush();
  assert.equal(typeof finishClose, 'function');
  await f.get('ai-analysis-cancel').emit('click');
  await run;
  finishClose(); await flush();
  assert.deepEqual(modes, [true]);
  assert.deepEqual(sent, [true]);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  assert.equal(f.get('ai-analyze').disabled, false);
  assert.equal(f.get('ai-output').attributes['aria-busy'], 'false');
  assert.match(f.get('ai-status').textContent, /분석을 취소했습니다/);
  assert.equal(f.timers.size, 0);
});

test('valid landmarks without a usable mask succeed with an explicit outline limitation and no retry', async () => {
  const modes = [];
  const f = fixture({ webgl: true, Pose: class {
    setOptions(options) { modes.push(options.enableSegmentation); }
    onResults(callback) { this.callback = callback; }
    async initialize() {} async reset() {} async close() {}
    async send() { this.callback({ poseLandmarks: uprightLandmarks() }); }
  } });
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  assert.deepEqual(modes, [true]);
  await f.confirm('0');
  assert.equal(f.get('ai-result').hidden, false);
  assert.match(f.get('ai-notes').textContent, /옷 윤곽은 적용하지 않았습니다/);
  assert.equal(f.window.A1PhotoProportions.silhouette(), null);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 1);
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

async function until(test) {
  for (let i = 0; i < 12 && !test(); i++) await flush();
  assert.ok(test(), 'expected asynchronous step to start');
}

for (const interruption of ['cancel','deadline','replace']) {
  test(`body retry waits for both old send and close after ${interruption}, without optional overlap`, async () => {
    const events = [];
    let ids = 0, finishSend, finishClose;
    const f = fixture({ webgl: true, Pose: class {
      constructor() { this.id = ++ids; events.push('new ' + this.id); }
      setOptions() {}
      onResults(cb) { this.cb = cb; }
      async initialize() { events.push('init ' + this.id); }
      async reset() {}
      send() {
        events.push('send ' + this.id);
        if (this.id === 1) return new Promise(resolve => { finishSend = () => { this.cb({poseLandmarks:uprightLandmarks()}); resolve(); }; });
        this.cb({poseLandmarks:uprightLandmarks()});
        return Promise.resolve();
      }
      close() {
        events.push('close ' + this.id);
        if (this.id === 1) return new Promise(resolve => { finishClose = resolve; });
        return Promise.resolve();
      }
    }});
    f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
    await f.choose(jpg);
    const old = f.get('ai-form').emit('submit');
    await until(() => finishSend);
    if (interruption === 'cancel') await f.get('ai-analysis-cancel').emit('click');
    if (interruption === 'deadline') [...f.timers.values()].find(timer => timer.delay === 45000).callback();
    if (interruption === 'replace') await f.choose({...jpg,name:'replacement.jpg'});
    await old;
    assert.equal(f.get('ai-analyze').disabled, false);
    const estimate = () => f.window.A1GarmentPose.estimate({width:320,height:480});
    assert.equal(await estimate(), null);
    const retry = f.get('ai-form').emit('submit');
    await until(() => [...f.timers.values()].some(timer => timer.delay === 12000));
    assert.deepEqual(events, ['new 1','init 1','send 1']);
    finishSend();
    await until(() => finishClose);
    assert.equal(await estimate(), null);
    assert.equal(ids, 1, 'close must finish, not just begin, before admission');
    assert.equal(f.events.filter(e => e.type === 'a1:analysis-ready').length, 0);
    finishClose();
    await retry;
    await flush();
    assert.deepEqual(events, ['new 1','init 1','send 1','close 1','new 2','init 2','send 2','close 2']);
    await f.confirm('0');
    assert.equal(f.events.filter(e => e.type === 'a1:analysis-ready').length, 1);
    assert.equal(f.timers.size, 0);
  });
}

test('optional native cleanup cannot be interrupted; a bounded body wait restores manual recovery', async () => {
  let ids=0, finishSend, finishClose;
  const f=fixture({webgl:true,Pose:class {
    constructor(){ ids++; }
    setOptions() {} onResults() {} async initialize() {}
    send(){ return new Promise(resolve=>{ finishSend=resolve; }); }
    close(){ return new Promise(resolve=>{ finishClose=resolve; }); }
  }});
  const controller=new AbortController();
  const optional=f.window.A1GarmentPose.estimate({width:320,height:480},{signal:controller.signal});
  await until(()=>finishSend);
  controller.abort();await assert.rejects(optional,{name:'AbortError'});
  await f.choose(jpg);
  const retry=f.get('ai-form').emit('submit');
  await until(()=>[...f.timers.values()].some(timer=>timer.delay===12000));
  [...f.timers.values()].find(timer=>timer.delay===12000).callback();
  await retry;
  assert.equal(ids,1);
  assert.equal(f.get('ai-analyze').disabled,false);
  assert.match(f.get('ai-status').textContent,/아직 정리되지 않았습니다/);
  assert.equal(f.get('ai-photo-reference').open,true);
  finishSend();await until(()=>finishClose);
  assert.equal(await f.window.A1GarmentPose.estimate({width:320,height:480}),null);
  await f.get('ai-clear').emit('click');
  finishClose();await flush();
  assert.equal(f.get('ai-result').hidden,true);
  assert.equal(f.timers.size,0);
});

test('close failure keeps further native work disabled until reload', async()=>{
  let count=0;
  const f=fixture({webgl:true,Pose:class{
    constructor(){count++}
    setOptions(){} onResults(){} async initialize(){throw Error('mock initialization failure')}
    close(){throw Error('mock teardown failure')}
  }});
  await f.choose(jpg);await f.get('ai-form').emit('submit');await flush();
  await f.get('ai-form').emit('submit');await flush();
  assert.equal(count,1);
  assert.match(f.get('ai-status').textContent,/새로고침하거나 수동 2D/);
  assert.equal(f.get('ai-analyze').disabled,false);
});

// Execute the installed combined handler; simulate the native submit button
// and record the consent state at submit. No device or Pose claim.
test('combined photo analysis submits once with consent, even without requestSubmit', async () => {
  const bridge = fs.readFileSync(require.resolve('../assets/avatar-photo-bridge.js'), 'utf8');
  const end = bridge.indexOf(' label.append(consent, copy);');
  const start = bridge.indexOf(" combined.addEventListener('click'");
  assert.ok(start >= 0 && end > start);
  for (const browserHasRequestSubmit of [true, false]) {
    const f = fixture();
    const consent = { checked: false };
    const query = f.document.querySelector;
    f.document.querySelector = selector => selector === '#avatar-reference-consent' ? consent : query(selector);
    const analyze = f.get('ai-analyze');
    analyze.disabled = true; // The initial HTML submit button is disabled.
    const form = f.get('ai-form');
    const calls = [];
    const submit = method => {
      calls.push([method, consent.checked]);
      f.submissions.push(form.emit('submit'));
    };
    form.requestSubmit = undefined; // Keep JPEG preparation explicit below.
    analyze.form = form;
    analyze.click = () => submit('click');
    const combined = f.document.createElement('button');
    combined.id = 'ai-analyze-fit';
    vm.runInNewContext(bridge.slice(start, end), { analyze, consent, combined });
    // No prepared image: no change to consent and no submit.
    await combined.emit('click');
    assert.deepEqual(calls, []);
    assert.equal(consent.checked, false);
    await f.choose(jpg);
    if (browserHasRequestSubmit) form.requestSubmit = submitter => {
      assert.equal(submitter, analyze);
      submit('requestSubmit');
    };
    assert.equal(analyze.disabled, false);
    analyze.click();
    await Promise.all(f.submissions.splice(0));
    assert.deepEqual(calls.splice(0), [['click', false]], 'ordinary analysis does not opt in');
    await combined.emit('click');
    await Promise.all(f.submissions.splice(0));
    assert.deepEqual(calls, [[browserHasRequestSubmit ? 'requestSubmit' : 'click', true]]);
    assert.match(f.get('ai-status').textContent, /WebGL/, 'the existing form handler ran');
  }
});

test('the manual crop is allocated only on demand and erased when it is closed', async () => {
  const f = fixture();
  await f.choose(jpg);
  const panel = f.get('ai-photo-reference'), crop = f.get('ai-reference-canvas');
  assert.equal(crop.width * crop.height, 1);
  assert.equal(crop.draws.length, 0);
  panel.open = true;
  await panel.emit('toggle');
  assert.ok(crop.width > 1);
  assert.equal(crop.draws.length, 1);
  f.get('ai-reference-face-confirm').checked = true;
  panel.open = false;
  await panel.emit('toggle');
  assert.equal(crop.width * crop.height, 1);
  assert.equal(f.get('ai-reference-face-confirm').checked, false);
  assert.equal(f.get('ai-reference-apply').disabled, true);
  await f.get('ai-form').emit('submit');
  assert.equal(panel.open, true, 'WebGL failure still opens the manual photo path');
  assert.ok(crop.width > 1);
  assert.equal(f.get('ai-metrics').children.length, 0);
});

test('a share provider generic MIME can use the local decoder for a recognized raster extension only', async () => {
  const f = fixture();
  await f.choose({ ...jpg, name: 'ALBUM.JPG', type: 'application/octet-stream' });
  assert.match(f.get('ai-file-info').textContent, /ALBUM.JPG/);
  assert.equal(f.get('ai-analyze').disabled, false);
  f.settings.decode = 'error';
  await f.choose({ ...jpg, name: 'unknown.jpg', type: 'application/octet-stream' });
  assert.match(f.get('ai-status').textContent, /JPG·PNG/);
  assert.equal(f.get('ai-analyze').disabled, true);
  await f.choose({ ...jpg, name: 'not-photo.zip', type: 'application/octet-stream' });
  assert.match(f.get('ai-status').textContent, /사진 파일을 선택/);
  assert.equal(f.urls.size, 0);
});

test('legacy combined submit after photo replacement waits for the old runtime; only the replacement publishes', async () => {
  const bridge = fs.readFileSync(require.resolve('../assets/avatar-photo-bridge.js'), 'utf8');
  const start = bridge.indexOf(" combined.addEventListener('click'");
  const end = bridge.indexOf(' label.append(consent, copy);');
  assert.ok(start >= 0 && end > start);
  let created = 0, finishOldSend, finishOldClose;
  const f = fixture({webgl:true,Pose:class{
    constructor(){ this.id=++created; }
    setOptions() {} onResults(cb){this.cb=cb;} async initialize() {} async reset() {}
    send(){
      const deliver=()=>this.cb({poseLandmarks:uprightLandmarks()});
      if(this.id===1) return new Promise(resolve=>{finishOldSend=()=>{deliver();resolve();};});
      deliver(); return Promise.resolve();
    }
    close(){return this.id===1?new Promise(resolve=>{finishOldClose=resolve;}):Promise.resolve();}
  }});
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  const analyze=f.get('ai-analyze'), form=f.get('ai-form'), combined=f.document.createElement('button');
  const consent={checked:false};
  let dispatchCount=0;
  form.requestSubmit=undefined;
  analyze.form=form;
  analyze.click=()=>{dispatchCount++;f.submissions.push(form.emit('submit'));};
  vm.runInNewContext(bridge.slice(start,end),{analyze,consent,combined});
  await f.choose(jpg);
  analyze.click();
  await until(()=>finishOldSend);
  assert.equal(consent.checked,false);
  await f.choose({...jpg,name:'new.jpg'});
  await f.submissions.shift();
  await combined.emit('click');
  await until(()=>[...f.timers.values()].some(timer=>timer.delay===12000));
  assert.equal(consent.checked,true);
  assert.equal(dispatchCount,2);
  const analysis=()=>f.events.filter(e=>e.type==='a1:analysis-ready');
  assert.equal(created,1);
  finishOldSend();await until(()=>finishOldClose);
  assert.equal(created,1);
  assert.equal(analysis().length,0);
  finishOldClose();
  await f.submissions.shift();
  assert.equal(created,2);
  await f.confirm('0');
  assert.equal(analysis().length,1);
  assert.equal(f.get('ai-result').dataset.photoMode,'ai');
  await f.get('ai-clear').emit('click');
  assert.equal(f.get('ai-result').hidden,true);
  assert.equal(f.urls.size,0);
  assert.equal(f.timers.size,0);
});


test('AI review withholds ratios and the fitting canvas, then rebases landmarks to the explicitly confirmed extra crop', async () => {
  const points = uprightLandmarks();
  const f = fixture({ webgl: true, Pose: class {
    setOptions() {} onResults(callback) { this.callback = callback; }
    async initialize() {} async reset() {} async close() {}
    async send() { this.callback({ poseLandmarks: points }); }
  } });
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');

  const panel = f.get('ai-photo-reference'), apply = f.get('ai-reference-apply');
  assert.equal(panel.dataset.mode, 'ai-review');
  assert.equal(panel.open, true);
  assert.equal(apply.disabled, true);
  assert.equal(f.get('ai-result').hidden, true);
  assert.equal(f.get('ai-clean-canvas'), undefined);
  assert.equal(f.get('ai-preview-canvas').width, 1);
  assert.equal(f.window.A1PhotoProportions.proportions(), null);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  await apply.emit('click');
  assert.equal(f.get('ai-result').hidden, true);

  const checkbox = f.get('ai-reference-face-confirm');
  checkbox.checked = true;
  await checkbox.emit('change');
  f.get('ai-reference-crop').value = '13';
  await f.get('ai-reference-crop').emit('input');
  assert.equal(checkbox.checked, false);
  assert.equal(apply.disabled, true);

  const shoulderCrop = Math.floor(Math.min(points[11].y, points[12].y) * 1274);
  const extraCrop = Math.floor((1274 - shoulderCrop) * .13);
  await f.confirm('13');
  const clean = f.get('ai-clean-canvas');
  assert.equal(clean.height, 1274 - shoulderCrop - extraCrop);
  assert.equal(clean.fittingLandmarks[0], null); // The cropped-away shoulder is unavailable.
  assert.equal(clean.fittingLandmarks[2].y, points[23].y * 1274 - shoulderCrop - extraCrop);
  assert.equal(f.get('ai-reference-canvas').width, 1);
  assert.equal(f.get('ai-result').dataset.photoMode, 'ai');
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 1);
  await f.get('ai-clear').emit('click');
  assert.equal(clean.width * clean.height, 1);
  assert.equal(clean.fittingLandmarks, undefined);
  assert.equal(f.window.A1PhotoProportions.proportions(), null);
});

test('replacing the photo invalidates unconfirmed AI review before downstream use', async () => {
  const f = fixture({ webgl: true, Pose: class {
    setOptions() {} onResults(callback) { this.callback = callback; }
    async initialize() {} async reset() {} async close() {}
    async send() { this.callback({ poseLandmarks: uprightLandmarks() }); }
  } });
  f.window.A1BodyAnalysis.analyzePose = require('../assets/body-analysis.js').analyzePose;
  await f.choose(jpg);
  await f.get('ai-form').emit('submit');
  assert.equal(f.get('ai-photo-reference').dataset.mode, 'ai-review');
  f.get('ai-reference-face-confirm').checked = true;
  await f.choose({ ...jpg, name: 'new.jpg' });
  await f.get('ai-reference-apply').emit('click');
  assert.equal(f.get('ai-photo-reference').dataset.mode, 'manual');
  assert.equal(f.get('ai-reference-face-confirm').checked, false);
  assert.equal(f.get('ai-reference-canvas').width, 1);
  assert.equal(f.events.filter(event => event.type === 'a1:analysis-ready').length, 0);
  assert.equal(f.get('ai-analyze').disabled, false);
});
