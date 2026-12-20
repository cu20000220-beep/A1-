'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// Run the production routing function against a small DOM double. This tests
// visibility restoration, not MediaPipe inference or browser rendering.
const source = fs.readFileSync(path.join(__dirname, '../assets/fitting-studio-photo.js'), 'utf8');
const routeSource = source.slice(source.indexOf('  function showFlowSection(target) {'), source.indexOf('  function loadScript(path) {'));

function element(id, tagName = 'SECTION', children = []) {
  const styles = new Map();
  const result = {
    id, tagName, children, hidden: false, disabled: false, textContent: '',
    style: {
      setProperty(name, value) { styles.set(name, value); },
      removeProperty(name) { styles.delete(name); },
      getPropertyValue(name) { return styles.get(name) || ''; }
    },
    contains(target) { return children.some(child => child === target || child.contains(target)); },
    querySelector(selector) {
      if (selector === ':scope > h2') return children.find(child => child.tagName === 'H2') || null;
      for (const child of children) {
        if (selector === '#' + child.id) return child;
        const match = child.querySelector(selector);
        if (match) return match;
      }
      return null;
    },
    closest(selector) { return selector === 'section' ? result : null; }
  };
  return result;
}

function setup() {
  const analysis = element('ai-studio');
  const estimate = element('studio-estimated-avatar-mount');
  const portrait = element('studio-personal-model');
  const manual = element('avatar-proportion-input');
  const gallery = element('gallery', 'DIV', [portrait, manual]);
  const heading = element('studio-personal-workbench-title', 'H3');
  const guidance = element('guidance', 'P');
  const conversation = element('avatar-conversation');
  const personal = element('studio-personal-workbench', 'SECTION', [heading, guidance, estimate, gallery, conversation]);
  const local = element('lab-local-photo-fitting');
  const research = element('research');
  const fitting = element('lab-fitting', 'SECTION', [element('fitting-heading', 'H2'), local, research]);
  const preferences = element('lab-preferences', 'SECTION', [element('preferences-heading', 'H2')]);
  const catalog = element('lab-catalog', 'SECTION', [element('catalog-heading', 'H2')]);
  const clear = element('lab-clear', 'BUTTON'), clearSection = element('clear-section', 'SECTION', [clear]);
  clear.closest = selector => selector === 'section' ? clearSection : null;
  const lab = element('lab-root', 'SECTION', [analysis, personal, preferences, catalog, fitting, clearSection]);
  const controls = ['lab-fixtures', 'lab-show-all', 'lab-reload-image', 'lab-open-compare'].map(id => element(id, 'BUTTON'));
  lab.children.push(...controls);
  const mount = element('mount', 'DIV', [lab]);
  const route = vm.runInNewContext('(' + routeSource.trim() + ')', { mount, I: { setText(node, value) { node.textContent = value; } } });
  const visible = node => !node.hidden && node.style.getPropertyValue('display') !== 'none';
  return { route, visible, analysis, estimate, portrait, manual, gallery, heading, guidance, personal, conversation, local, research, fitting, preferences, catalog, controls, clearSection };
}

test('standalone studio keeps the shared clear-all action available on every step', () => {
  const t = setup();
  for (const step of ['fitting', 'analysis', 'recommendations']) {
    t.route(step);
    assert.ok(t.visible(t.clearSection), step);
  }
});

test('analysis shows the observed avatar without exposing stock portraits, unrelated corrections or product lists', () => {
  const t = setup();
  t.route('analysis');
  for (const node of [t.analysis, t.personal, t.estimate, t.heading, t.guidance]) assert.ok(t.visible(node), node.id);
  for (const node of [t.gallery, t.manual, t.portrait, t.conversation, t.catalog, t.preferences, t.fitting, ...t.controls]) assert.equal(t.visible(node), false, node.id);
});

test('switching fitting and analysis restores the estimate instead of leaving stale display:none rules', () => {
  const t = setup();
  t.route('fitting');
  for (const node of [t.personal, t.estimate, t.gallery, t.portrait, t.local]) assert.ok(t.visible(node), node.id);
  assert.equal(t.visible(t.manual), false);
  assert.equal(t.visible(t.research), false);
  t.route('analysis');
  for (const node of [t.personal, t.estimate, t.heading, t.guidance]) assert.ok(t.visible(node), node.id);
  assert.equal(t.visible(t.manual), false);
  assert.equal(t.visible(t.portrait), false);
  t.route('fitting');
  assert.ok(t.visible(t.portrait));
  assert.ok(t.visible(t.estimate));
  assert.equal(t.visible(t.manual), false);
});

test('recommendation routing preserves the bridge-owned readiness flag and does not reveal an unready avatar', () => {
  const t = setup();
  t.personal.hidden = true;
  t.route('analysis');
  assert.equal(t.personal.hidden, true);
  t.personal.hidden = false;
  t.route('recommendations');
  assert.equal(t.personal.hidden, false);
  assert.equal(t.visible(t.personal), false);
  assert.ok(t.visible(t.preferences));
  assert.ok(t.visible(t.catalog));
  t.route('analysis');
  assert.ok(t.visible(t.personal));
  assert.ok(t.visible(t.estimate));
});

// Exercise each entry point's real bridge wiring without a browser or AI
// model. The surrounding runtime is a small double; the loader, prepare
// function and same-origin ratio broker below are the production sources.
function bridgeFixture() {
  const broker = fs.readFileSync(path.join(__dirname, '../assets/stylist-analysis-bridge.js'), 'utf8');
  const listeners = () => {
    const events = new Map();
    return {
      events,
      addEventListener(type, handler) {
        if (!events.has(type)) events.set(type, []);
        events.get(type).push(handler);
      },
      removeEventListener(type, handler) {
        events.set(type, (events.get(type) || []).filter(value => value !== handler));
      },
      dispatchEvent(event) {
        for (const handler of [...(events.get(event.type) || [])]) handler(event);
      }
    };
  };
  const location = { href: 'https://a1.example.test/fitting-studio', origin: 'https://a1.example.test' };
  const button = { ...listeners(), disabled: true };
  const status = { textContent: '' };
  const nodes = new Map([
    ['#stylist-analysis-open', button], ['#stylist-analysis-status', status],
    ['#lab-root', { dataset: { loadState: 'ready' } }], ['#ai-studio', {}],
    ['#lab-open-avatar', { dataset: { naturalBridge: 'true' } }],
    ...['avatar-reference-consent', 'ai-form', 'ai-photo', 'lab-local-photo-fit', 'lab-local-photo-consent'].map(id => ['#' + id, {}])
  ]);
  const document = {
    ...listeners(), scripts: [],
    querySelector(selector) { return nodes.get(selector) || null; },
    querySelectorAll(selector) { return nodes.has(selector) ? [nodes.get(selector)] : []; },
    createElement() { return { remove() {} }; }
  };
  const messages = [], opened = [], loaded = [];
  const child = { postMessage(data, origin) { messages.push({ data: JSON.parse(JSON.stringify(data)), origin }); } };
  const I = { setText(node, value) { node.textContent = value; }, refresh() {} };
  const window = {
    ...listeners(), A1I18n: I,
    open(url, name) { opened.push({ url, name }); return child; },
    A1BodyAnalysis: { analyzePose() {} }, A1ProductMatching: { validMetrics() {} },
    A1ProductCatalog: { validateSnapshot() {} }, A1CatalogFitting: { open() {} },
    A1ProductDiscovery: { search() {} }, A1ProductDiscoveryView: { create() {} },
    A1ShoppingQuery: { parse() {}, links() {} }, A1LabTemplates: { load() {}, initialize() {} },
    A1LabNavigation: { open() {} }, initializeProductLab() {}
  };
  const context = vm.createContext({
    window, document, location, I, URL, setTimeout, clearTimeout,
    crypto: { randomUUID: () => '123e4567-e89b-42d3-a456-426614174000' },
    scripts: new Map(), revision: 0, mounted: false,
    requireRuntime(condition) { assert.ok(condition, 'required studio runtime is ready'); },
    markReload() { assert.fail('entry wiring must not require a page reload'); }
  });
  document.head = { append(script) {
    script.src = new URL(script.src, location.href).href;
    document.scripts.push(script);
    const file = new URL(script.src).pathname.slice(1);
    loaded.push(file);
    if (file === 'assets/stylist-analysis-bridge.js') vm.runInContext(broker, context);
    script.onload();
  } };
  const loaderSource = source.slice(source.indexOf('  function loadScript(path) {'), source.indexOf('  async function prepare(token) {'));
  const prepareSource = source.slice(source.indexOf('  async function prepare(token) {'), source.indexOf('  async function open(target'));
  vm.runInContext(loaderSource + '\n' + prepareSource, context);
  return {
    button, document, window, child, messages, opened, loaded,
    async load(entry) {
      if (entry === 'product-lab') {
        const html = fs.readFileSync(path.join(__dirname, '../product-lab.html'), 'utf8');
        const paths = [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(match => match[1].split('?')[0]);
        const bridges = paths.filter(file => file === 'assets/stylist-analysis-bridge.js');
        assert.equal(bridges.length, 1, 'standalone lab must mount the consultation broker once');
        assert.ok(paths.indexOf(bridges[0]) < paths.indexOf('assets/ai-studio.js'), 'broker must listen before analysis can finish');
        vm.runInContext(broker, context);
      } else {
        await context.prepare(0);
        await context.prepare(0);
        assert.equal(loaded.filter(file => file === 'assets/stylist-analysis-bridge.js').length, 1, 'reopening the lazy studio must not duplicate the broker');
        assert.ok(loaded.indexOf('assets/stylist-analysis-bridge.js') < loaded.indexOf('assets/ai-studio.js'), 'lazy analysis must load after its consultation listener');
      }
    }
  };
}

for (const entry of ['product-lab', 'lazy-studio']) {
  test(`${entry} enables consultation only for valid analysis and transfers two ratios once`, async () => {
    const f = bridgeFixture();
    await f.load(entry);
    assert.equal(f.document.events.get('a1:analysis-ready').length, 1);
    assert.equal(f.button.disabled, true);
    f.document.dispatchEvent({ type: 'a1:photo-reference-ready', detail: { photo: 'PRIVATE-REFERENCE' } });
    assert.equal(f.button.disabled, true, 'a manual photo is not an AI measurement result');
    f.document.dispatchEvent({ type: 'a1:analysis-ready', detail: { metrics: { shoulderHipRatio: NaN, legTorsoRatio: 1.4 } } });
    assert.equal(f.button.disabled, true);
    f.document.dispatchEvent({ type: 'a1:analysis-ready', detail: {
      metrics: { shoulderHipRatio: 1.1, legTorsoRatio: 1.5 },
      photo: 'PRIVATE-PHOTO', filename: 'PRIVATE-FILENAME', landmarks: [999]
    } });
    assert.equal(f.button.disabled, false);
    f.button.dispatchEvent({ type: 'click' });
    assert.equal(f.opened.length, 1);
    const target = new URL(f.opened[0].url);
    const nonce = target.hash.slice('#analysis='.length);
    assert.equal(target.pathname, '/stylist.html');
    assert.equal(target.search, '');
    assert.doesNotMatch(target.href, /PRIVATE|1\.1|1\.5/);
    const request = { type: 'message', origin: 'https://a1.example.test', source: f.child,
      data: { type: 'a1:request-analysis', nonce } };
    f.window.dispatchEvent({ ...request, origin: 'https://other.example.test' });
    assert.equal(f.messages.length, 0);
    f.window.dispatchEvent(request);
    f.window.dispatchEvent(request);
    assert.deepEqual(f.messages, [{ origin: 'https://a1.example.test', data: {
      type: 'a1:analysis-transfer', nonce, metrics: { shoulderHipRatio: 1.1, legTorsoRatio: 1.5 }
    } }]);
    f.document.dispatchEvent({ type: 'a1:analysis-cleared' });
    assert.equal(f.button.disabled, true);
    assert.equal(f.messages.at(-1).data.type, 'a1:analysis-cleared');
    f.window.dispatchEvent(request);
    assert.equal(f.messages.filter(message => message.data.type === 'a1:analysis-transfer').length, 1);
    assert.doesNotMatch(JSON.stringify(f.messages), /PRIVATE|filename|landmarks/);
  });
}
