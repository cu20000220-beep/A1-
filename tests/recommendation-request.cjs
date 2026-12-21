'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Q = require('../assets/shopping-query.js');
const Chat = require('../assets/shopping-conversation.js');

// These are DOM-independent regression checks for the request boundary. Actual
// image loading, layout, and browser interaction are verified separately.
class Node {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {};
    this.hidden = false; this.value = ''; this.checked = false; this.isConnected = true;
    this.validity = {valid: true, badInput: false}; this.valueAsNumber = NaN;
    this.listeners = new Map(); this.attributes = {}; this._text = '';
    const classes = new Set();
    this.classList = {add: (...values) => values.forEach(value => classes.add(value)), contains: value => classes.has(value)};
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent || '').join(' '); }
  append(...children) { for (const child of children) { child.parentNode = this; this.children.push(child); } }
  prepend(...children) { for (const child of children) child.parentNode = this; this.children.unshift(...children); }
  replaceChildren(...children) { this._text = ''; this.children = []; this.append(...children); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, listener) { if (!this.listeners.has(name)) this.listeners.set(name, []); this.listeners.get(name).push(listener); }
  removeEventListener(name, listener) { this.listeners.set(name, (this.listeners.get(name) || []).filter(item => item !== listener)); }
  async emit(name, event = {}) { await Promise.all((this.listeners.get(name) || []).map(listener => listener({preventDefault() {}, ...event}))); }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  focus() {}
  closest(tag) { for (let node = this.parentNode; node; node = node.parentNode) if (node.tagName.toLowerCase() === tag) return node; return null; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(node => node !== this); }
  get firstElementChild() { return this.children[0]; }
  get childElementCount() { return this.children.length; }
}

function harness({holdRead = false} = {}) {
  const document = new Node('document'), window = new Node('window');
  document.readyState = 'complete'; document.body = new Node('body');
  document.createElement = tag => new Node(tag);
  const nodes = new Map();
  for (const [, id] of fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').matchAll(/\bid="([^"]+)"/g)) {
    const node = new Node(); node.id = id; nodes.set(id, node);
  }
  document.querySelector = selector => selector.startsWith('#') ? nodes.get(selector.slice(1)) || null : null;
  const retailers = new Node('details'); retailers.append(nodes.get('shopping-search-results'));
  nodes.get('shopping-currency').value = 'KRW'; nodes.get('shopping-destination').value = 'KR';
  const dictionary = {}, searches = [], requests = [], outfits = [];
  const i18n = {language: 'ko', locale: 'ko-KR', register: map => Object.assign(dictionary, map),
    t: (source, values = {}) => String(i18n.language === 'en' ? dictionary[source] || source : source).replace(/\{([^}]+)\}/g, (_, key) => values[key] ?? ''),
    setText: (target, source, values) => { target.textContent = i18n.t(source, values); }};
  let release;
  const held = holdRead ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  Object.assign(window, {window, document, console, URL, AbortController, DOMException, setTimeout, clearTimeout,
    location: {origin: 'https://a1.test'}, A1I18n: i18n, A1ShoppingQuery: Q,
    A1Preview: {consult: () => ({advice: [{text: 'Local style advice.'}]}), retailerActions: () => new Node(), validMetrics: () => false},
    A1OfferComparison: {},
    A1ProductCatalog: {validateSnapshot: () => [], search: () => ({matches: [], excluded: []})},
    A1ProductDiscovery: {validateSnapshot() {}, priceAmount: product => product.price, search: (_data, filters) => {
      searches.push(structuredClone(filters)); return {candidates: [], budgetUnconfirmed: [], excluded: [], snapshotCount: 0};
    }},
    A1WardrobeOutfits: {compose: (_rows, options) => { outfits.push(options); return {state: 'empty'}; }},
    fetch: async url => { requests.push(url); await held; return {ok: true, url: 'https://a1.test' + url,
      headers: {get: () => 'application/json'}, text: async () => JSON.stringify({version: 1, products: []})}; }
  });
  const context = vm.createContext(window);
  const run = name => vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets', name), 'utf8'), context);
  run('product-discovery-view.js');
  return {window, document, nodes, retailers, searches, requests, outfits, run, release,
    api: window.A1ProductDiscoveryView, tick: () => new Promise(resolve => setImmediate(resolve))};
}

test('shared recommendations cannot list or fetch on load, rerender, or empty/default requests', async () => {
  const h = harness(), target = new Node(), view = h.api.create(target, {includeApproved: true});
  assert.equal(target.hidden, true);
  await view.search(Q.parse('검정 슬랙스'));
  assert.equal(target.hidden, true);
  await view.search(Q.parse('의류'), {requested: true});
  assert.equal(view.summary().state, 'awaiting_conditions');
  assert.match(target.textContent, /찾는 옷의 종류나 용도/);
  await h.document.emit('a1:language-changed');
  assert.deepEqual(h.requests, []);
  assert.deepEqual(h.searches, []);
  assert.deepEqual(h.outfits, []);
});

test('a submitted request and language refresh preserve every chosen condition without adding an outfit', async () => {
  const h = harness(), view = h.api.create(new Node(), {includeApproved: true});
  const filters = {...Q.parse('여성 검정 슬랙스 여름 출근용 5만원 이하'), size: 'M'};
  assert.equal(await view.search(filters, {requested: true}), true);
  assert.deepEqual(h.searches[0], filters);
  h.window.A1I18n.language = 'en';
  await h.document.emit('a1:language-changed'); await h.tick();
  assert.deepEqual(h.searches.at(-1), filters);
  assert.equal(h.requests.length, 2, 'one observed and one approved read; refresh uses the same data');
  assert.deepEqual(h.outfits, [], 'a garment request must not expand into unsolicited outfit pieces');
  view.clear(); await h.document.emit('a1:language-changed');
  assert.equal(view.target.hidden, true);
});

test('clearing a request while data is loading cannot restore cards after the read completes', async () => {
  const h = harness({holdRead: true}), view = h.api.create(new Node());
  const pending = view.search(Q.parse('검정 셔츠'), {requested: true});
  view.clear(); h.release();
  assert.equal(await pending, false);
  assert.equal(view.target.hidden, true);
  assert.equal(view.summary().count, 0);
  assert.deepEqual(h.searches, []);
});

test('meaningful search conditions exclude defaults, size, budget, currency, destination, and body data alone', () => {
  const h = harness(), base = Q.parse('의류');
  for (const filters of [null, {}, base, {...base, currency: 'USD'}, {...base, destination: 'US'}, {...base, profile: {shoulderHipRatio: 1.2}}, {...base, size: '  '}, {...base, size: 'M'}, {...base, budget: 0}, Q.parse('5만원 이하')])
    assert.equal(h.api.hasRequestedConditions(filters), false);
  for (const filters of [Q.parse('셔츠'), Q.parse('출근용'), Q.parse('여름'), {...Q.parse('셔츠'), size: 'M', budget: 50000}])
    assert.equal(h.api.hasRequestedConditions(filters), true);
});

test('homepage starts empty; selecting a filter and asking for style advice do not request catalogue data', async () => {
  const h = harness(); h.run('shopping-search.js');
  assert.deepEqual(h.requests, []);
  assert.equal(h.nodes.get('shopping-products').hidden, true);
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.equal(h.retailers.hidden, true);
  h.nodes.get('shopping-category').value = 'tops';
  await h.nodes.get('shopping-product-filters').emit('input');
  await h.nodes.get('shopping-style-button').emit('click');
  await h.document.emit('a1:language-changed');
  assert.deepEqual(h.requests, []);
  assert.deepEqual(h.searches, []);
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.match(h.nodes.get('shopping-style-advice').textContent, /Local style advice/);
});

test('homepage empty submit remains empty, explicit submit searches, and clearing the query removes results', async () => {
  const h = harness(); h.run('shopping-search.js');
  const form = h.nodes.get('shopping-search-form'), input = h.nodes.get('shopping-query');
  await form.emit('submit'); await h.tick();
  assert.deepEqual(h.requests, []);
  assert.match(h.nodes.get('shopping-query-status').textContent, /찾는 옷/);
  input.value = '검정 슬랙스 출근용 5만원 이하';
  await form.emit('submit'); await h.tick();
  assert.ok(h.searches.length);
  assert.equal(h.searches.at(-1).type, 'slacks');
  assert.equal(h.searches.at(-1).color, 'black');
  assert.equal(h.searches.at(-1).budget, 50000);
  const accepted = h.searches.at(-1);
  h.window.A1I18n.language = 'en'; await h.document.emit('a1:language-changed'); await h.tick();
  assert.deepEqual(h.searches.at(-1), accepted);
  h.nodes.get('shopping-size').value = 'M';
  input.value = ''; await form.emit('submit'); await h.tick();
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.equal(h.nodes.get('shopping-products').hidden, true);
  assert.equal(h.nodes.get('shopping-comparison').hidden, true);
  assert.equal(h.retailers.hidden, true);
});

test('reset clears filters, interpreted conditions and the selected fitting without a new catalogue read', async () => {
  const h = harness();
  let fittingCleared = false;
  h.window.A1CatalogFitting = {clear: () => { fittingCleared = true; }};
  h.run('shopping-search.js');
  const form = h.nodes.get('shopping-search-form');
  h.nodes.get('shopping-query').value = '검정 셔츠';
  h.nodes.get('shopping-size').value = 'M';
  await form.emit('submit'); await h.tick();
  assert.equal(h.searches.at(-1).size, 'M');
  const reset = form.children.find(child => child.id === 'shopping-search-reset');
  const reads = h.requests.length;
  await reset.emit('click'); await h.tick();
  await h.document.emit('a1:language-changed'); await h.tick();
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.equal(h.nodes.get('shopping-interpreted').hidden, true);
  assert.equal(h.nodes.get('shopping-query').value, '');
  assert.equal(h.nodes.get('shopping-size').value, '');
  assert.equal(h.requests.length, reads);
  assert.equal(fittingCleared, true);
});

test('homepage free-text size reaches discovery and conflicting size controls stop the search', async () => {
  const h = harness(); h.run('shopping-search.js');
  const form = h.nodes.get('shopping-search-form');
  h.nodes.get('shopping-query').value = '검정 티셔츠 사이즈 XL';
  await form.emit('submit'); await h.tick();
  assert.equal(h.searches.at(-1).size, 'XL');
  assert.match(h.nodes.get('shopping-interpreted').textContent, /원하는 사이즈.*XL/);
  const D = require('../assets/product-discovery.js'), snapshot = require('../assets/observed-products.json');
  const actual = D.search(snapshot, h.searches.at(-1), {now: Math.max(Date.now(), snapshot.observedAt)});
  assert.ok(actual.candidates.some(row => row.product.variantId === '330289201' && row.product.offerSize === 'X-Large'));
  assert.ok(actual.candidates.every(row => row.product.offerSize !== 'Small'));
  const before = h.searches.length;
  h.nodes.get('shopping-size').value = 'M';
  await form.emit('submit'); await h.tick();
  assert.equal(h.searches.length, before);
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.match(h.nodes.get('shopping-query-status').textContent, /사이즈는 하나만/);
});

test('replacing a photo preserves an explicitly requested size while clearing body data and consent', async () => {
  const D = require('../assets/product-discovery.js'), snapshot = require('../assets/observed-products.json');
  const productIds = node => [...(node.dataset.discoveryId ? [node.dataset.discoveryId] : []), ...node.children.flatMap(productIds)];
  for (const reason of ['photo-replacement', 'sample-photo']) for (const sizeSource of ['query', 'filter']) {
    const h = harness(), preferences = [], advice = [];
    let profileCleared = 0;
    Object.assign(h.window.A1ProductDiscovery, D, {validateSnapshot: () => D.validateSnapshot(snapshot),
      search: (_data, filters, options) => {
        h.searches.push(structuredClone(filters)); preferences.push(structuredClone(options.preferences));
        return D.search(snapshot, filters, {...options, now: snapshot.observedAt});
      }});
    h.window.A1ProportionControls = {create: () => ({current: () => null, setPhoto() {}, clear() { profileCleared++; }})};
    h.window.A1Preview.validMetrics = () => true;
    h.window.A1Preview.consult = request => { advice.push(request); return {advice: []}; };
    h.run('shopping-search.js');
    await h.document.emit('a1:analysis-ready', {detail: {metrics: {shoulderHipRatio: 1.2, legTorsoRatio: 1.3}}});
    const consent = h.nodes.get('shopping-analysis-consent'), chest = h.nodes.get('shopping-measure-chest');
    Object.defineProperty(chest, 'valueAsNumber', {get: () => chest.value === '' ? NaN : Number(chest.value)});
    consent.checked = true; chest.value = '92';
    const query = '검정 반팔 티셔츠' + (sizeSource === 'query' ? ' XL' : '');
    h.nodes.get('shopping-query').value = query;
    h.nodes.get('shopping-size').value = sizeSource === 'filter' ? 'XL' : '';
    await h.nodes.get('shopping-search-form').emit('submit'); await h.tick();
    assert.equal(h.searches.at(-1).size, 'XL');
    assert.equal(h.nodes.get('shopping-discovery').dataset.count, '1', 'only the verified XL option is shown');
    assert.deepEqual(productIds(h.nodes.get('shopping-discovery')), ['wikimedia-144573623-330289201']);
    assert.equal(preferences.at(-1).measurements.chest, 92);
    const accepted = h.searches.at(-1);

    await h.document.emit('a1:analysis-cleared', {detail: {reason}}); await h.tick();
    assert.deepEqual(h.searches.at(-1), accepted, reason + ' / ' + sizeSource);
    assert.equal(h.nodes.get('shopping-discovery').dataset.count, '1', 'photo changes must not add size-unconfirmed garments');
    assert.deepEqual(productIds(h.nodes.get('shopping-discovery')), ['wikimedia-144573623-330289201']);
    assert.equal(h.nodes.get('shopping-query').value, query);
    assert.equal(h.nodes.get('shopping-size').value, sizeSource === 'filter' ? 'XL' : '');
    assert.match(h.nodes.get('shopping-interpreted').textContent, /원하는 사이즈.*XL/);
    assert.equal(profileCleared, 1);
    assert.equal(consent.checked, false); assert.equal(consent.disabled, true);
    assert.equal(chest.value, ''); assert.deepEqual(preferences.at(-1).measurements, {});
    await h.nodes.get('shopping-style-button').emit('click');
    assert.equal(advice.at(-1).consents.analysis, false);
    assert.equal(Object.hasOwn(advice.at(-1), 'metrics'), false);

    await h.document.emit('a1:analysis-cleared', {detail: {reason: 'user'}}); await h.tick();
    assert.equal(h.searches.at(-1).size, '', 'an explicit photo clear keeps the existing size-reset behavior');
    assert.equal(h.nodes.get('shopping-size').value, '');
    const reset = h.nodes.get('shopping-search-form').children.find(child => child.id === 'shopping-search-reset');
    await reset.emit('click'); await h.tick();
    assert.equal(h.nodes.get('shopping-query').value, '');
    assert.equal(h.nodes.get('shopping-discovery').hidden, true);
    assert.equal(h.nodes.get('shopping-interpreted').hidden, true);
  }
});

async function submitHome(h, message) {
  h.nodes.get('shopping-query').value = message;
  await h.nodes.get('shopping-search-form').emit('submit');
  await h.tick();
}

async function submitSide(h, message) {
  const find = (node, match) => match(node) ? node : node.children.map(child => find(child, match)).find(Boolean);
  const form = find(h.nodes.get('shopping-conversation'), node => node.className === 'shopping-conversation-form');
  find(form, node => node.tagName === 'INPUT').value = message;
  await form.emit('submit'); await h.tick();
}

test('lab clear-all discards submitted and unfinished filters, including delayed replies and language refreshes', async () => {
  for (const phase of ['asked', 'ready', 'loading']) {
    const h = harness({holdRead: phase === 'loading'});
    h.run('shopping-conversation.js'); h.run('shopping-search.js');
    await submitSide(h, '파랑 XL');
    if (phase !== 'asked') await submitHome(h, '반팔 티셔츠');
    if (phase === 'ready') assert.equal(h.searches.at(-1).size, 'XL');
    if (phase === 'loading') assert.ok(h.requests.length);
    const reads = h.requests.length, searches = h.searches.length;
    await h.document.emit('a1:analysis-cleared', {detail: {reason: 'all'}});
    h.release?.(); await h.tick();
    await h.document.emit('a1:language-changed'); await h.tick();
    assert.equal(h.nodes.get('shopping-query').value, '');
    assert.equal(h.nodes.get('shopping-size').value, '');
    assert.equal(h.nodes.get('shopping-discovery').hidden, true);
    assert.equal(h.nodes.get('shopping-interpreted').hidden, true);
    await submitHome(h, '검정으로');
    assert.equal(h.nodes.get('shopping-discovery').hidden, true);
    assert.equal(h.searches.length, searches);
    assert.equal(h.requests.length, reads);
    await submitHome(h, '반팔 티셔츠');
    assert.equal(h.searches.at(-1).color, 'black');
    assert.equal(h.searches.at(-1).size, '');
  }
});

test('home and side chat retain a requested color and size until the clothing question is answered', async () => {
  const D = require('../assets/product-discovery.js'), snapshot = require('../assets/observed-products.json');
  const blueOption = snapshot.products.find(product => product.variantId === '217722766');
  const flatten = node => [node, ...node.children.flatMap(flatten)];
  for (const first of [submitHome, submitSide]) for (const finish of [submitHome, submitSide]) {
    const h = harness();
    Object.assign(h.window.A1ProductDiscovery, D, {validateSnapshot: () => D.validateSnapshot(snapshot),
      search: (_data, filters, options) => {
        h.searches.push(structuredClone(filters));
        return D.search(snapshot, filters, {...options, now: snapshot.observedAt});
      }});
    h.run('shopping-conversation.js'); h.run('shopping-search.js');
    await first(h, '파랑으로');
    await finish(h, '사이즈 XL');
    assert.deepEqual(h.requests, [], 'clarification must not read a product feed');
    assert.deepEqual(h.searches, []);
    assert.equal(h.nodes.get('shopping-discovery').hidden, true);
    if (first === submitSide || finish === submitSide) {
      assert.match(h.nodes.get('shopping-conversation').textContent, /찾는 옷의 종류나 용도를 알려주세요/);
      assert.doesNotMatch(h.nodes.get('shopping-conversation').textContent, /상품 자료를 확인할 수 없습니다/);
    }
    await finish(h, '반팔 티셔츠');
    const accepted = h.searches.at(-1), shown = flatten(h.nodes.get('shopping-discovery'));
    assert.deepEqual(accepted, Q.parse('파랑 반팔 티셔츠 XL'));
    assert.deepEqual(shown.filter(node => node.dataset.discoveryId).map(node => node.dataset.discoveryId), [blueOption.id]);
    const query = Q.parse(h.nodes.get('shopping-query').value);
    assert.equal(query.color, 'blue'); assert.equal(query.size, 'XL'); assert.equal(query.sleeve, 'short');
    assert.match(h.nodes.get('shopping-interpreted').textContent, /색상 파랑/);
    assert.match(h.nodes.get('shopping-interpreted').textContent, /원하는 사이즈 XL/);
    const links = shown.filter(node => node.tagName === 'A').map(node => node.href);
    assert.ok(links.includes(blueOption.productUrl));
    assert.ok(links.every(link => !link?.includes('330289201')));
  }
});

test('an explicit replacement color wins and a completed request does not color a new named garment', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  await submitHome(h, 'make it blue');
  await submitHome(h, 'black short sleeve t-shirt XL');
  assert.deepEqual(h.searches.at(-1), Q.parse('검정 반팔 티셔츠 XL'));
  await submitHome(h, '청바지');
  assert.deepEqual(h.searches.at(-1), Q.parse('청바지'));
});

test('empty, reset, invalid, conversation-clear and page-exit actions discard an incomplete clothing request', async () => {
  const clearChat = async h => {
    const find = node => node.id === 'shopping-conversation-clear' ? node : node.children.map(find).find(Boolean);
    await find(h.nodes.get('shopping-conversation')).emit('click'); await h.tick();
  };
  for (const cancel of [
    h => submitHome(h, ''), h => submitSide(h, ''),
    h => submitHome(h, '조건 초기화'), h => submitSide(h, '조건 초기화'),
    h => submitHome(h, '초록 셔츠'), h => submitSide(h, '초록 셔츠'),
    h => submitHome(h, 'tester@example.test'), h => submitSide(h, 'tester@example.test'),
    clearChat, async h => { await h.window.emit('pagehide'); await h.window.emit('pageshow', {persisted: true}); }
  ]) {
    const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
    await submitHome(h, '파랑으로'); await submitSide(h, '사이즈 XL'); await cancel(h);
    assert.deepEqual(h.requests, []); assert.deepEqual(h.searches, []);
    await submitHome(h, '반팔 티셔츠 M');
    assert.equal(h.searches.at(-1).color, 'any');
    assert.equal(h.searches.at(-1).size, 'M');
  }
});

test('size-only side-chat clarification stores parsed criteria in the search owner without fetching', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  await submitSide(h, '사이즈 XL');
  assert.deepEqual(h.requests, []); assert.deepEqual(h.searches, []);
  await submitHome(h, '반팔 티셔츠');
  assert.equal(h.searches.at(-1).size, 'XL');
});

test('the primary home form preserves the exact garment and size through color, explanation, more and sleeve replies', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  const D = require('../assets/product-discovery.js'), snapshot = require('../assets/observed-products.json');
  const matched = () => D.search(snapshot, h.searches.at(-1), {now: Math.max(Date.now(), snapshot.observedAt)}).candidates;
  await submitHome(h, '검정 반팔 티셔츠 XL');
  assert.ok(matched().some(row => row.product.variantId === '330289201'));
  const first = h.searches.at(-1);
  await submitHome(h, '그럼 파랑으로');
  assert.deepEqual(h.searches.at(-1), {...first, color: 'blue'});
  assert.match(h.nodes.get('shopping-interpreted').textContent, /원하는 사이즈.*XL/);
  assert.ok(matched().some(row => row.product.variantId === '217722766'));
  assert.ok(matched().every(row => row.product.offerSize !== 'Medium'));
  const blue = h.searches.at(-1);
  await submitHome(h, '왜 추천했어');
  assert.deepEqual(h.searches.at(-1), blue, 'explanation keeps the accepted filters');
  await submitHome(h, '다른 거');
  assert.deepEqual(h.searches.at(-1), blue);
  await submitHome(h, '긴팔로');
  assert.deepEqual(h.searches.at(-1), {...blue, sleeve: 'long'});
  assert.deepEqual(matched(), [], 'no long-sleeve blue XL can become another garment or size');
  const reads = h.requests.length;
  await submitHome(h, '조건 초기화');
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.equal(h.nodes.get('shopping-interpreted').hidden, true);
  assert.equal(h.nodes.get('shopping-size').value, '');
  const searches = h.searches.length;
  await submitHome(h, '파랑으로');
  assert.equal(h.searches.length, searches);
  assert.equal(h.requests.length, reads);
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.match(h.nodes.get('shopping-query-status').textContent, /찾는 옷의 종류나 용도/);
});

test('primary refinements preserve style, season and budget and remain stable when filters rerender', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  await submitHome(h, '여성 검정 반팔 티셔츠 XL 여름 캐주얼 5만원 이하');
  const first = h.searches.at(-1);
  await submitHome(h, '검정 말고 파랑으로 바꿔줘');
  assert.deepEqual(h.searches.at(-1), {...first, color: 'blue'});
  const accepted = h.searches.at(-1);
  await h.nodes.get('shopping-product-filters').emit('input'); await h.tick();
  assert.deepEqual(h.searches.at(-1), accepted, 'the accepted phrase includes size, style and budget');
  h.window.A1I18n.language = 'en';
  await h.document.emit('a1:language-changed'); await h.tick();
  assert.deepEqual(h.searches.at(-1), accepted);
  await submitHome(h, 'white instead of blue');
  assert.deepEqual(h.searches.at(-1), {...accepted, color: 'white'});
});

test('explanation and more replies retain every accepted condition when the home filters rerender', async () => {
  for (const message of ['왜 추천했어', '다른 거']) {
    const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
    await submitHome(h, '여성 검정 반팔 티셔츠 XL 여름 캐주얼 5만원 이하');
    const accepted = h.searches.at(-1);
    await submitHome(h, message);
    await h.nodes.get('shopping-product-filters').emit('input'); await h.tick();
    assert.deepEqual(h.searches.at(-1), accepted, message);
  }
});

test('a side-chat reset discards original filter tracking before the next primary request', async () => {
  const h = harness();
  let fittingClears = 0;
  h.window.A1CatalogFitting = {clear: () => { fittingClears++; }};
  h.run('shopping-conversation.js'); h.run('shopping-search.js');
  h.nodes.get('shopping-size').value = 'M';
  await submitHome(h, '검정 티셔츠');
  await submitHome(h, '다른 거');
  const find = (node, match) => match(node) ? node : node.children.map(child => find(child, match)).find(Boolean);
  const form = find(h.nodes.get('shopping-conversation'), node => node.className === 'shopping-conversation-form');
  assert.ok(form, 'exercise the real side-chat submit handler');
  find(form, node => node.tagName === 'INPUT').value = '조건 초기화';
  await form.emit('submit'); await h.tick();
  assert.equal(h.nodes.get('shopping-size').value, '');
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  assert.equal(fittingClears, 1);
  await submitHome(h, '청바지');
  assert.deepEqual(h.searches.at(-1), Q.parse('청바지'));
  assert.equal(h.nodes.get('shopping-size').value, '');
});

test('a new named garment does not inherit controls populated by a conversation reply', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  await submitHome(h, '검정 반팔 티셔츠 XL');
  await submitHome(h, '다른 거');
  assert.equal(h.nodes.get('shopping-category').value, 'tops');
  assert.equal(h.nodes.get('shopping-size').value, 'XL');
  await submitHome(h, '청바지');
  assert.deepEqual(h.searches.at(-1), Q.parse('청바지'));
  assert.equal(h.nodes.get('shopping-category').value, '');
  assert.equal(h.nodes.get('shopping-size').value, '');
});

test('manually selected filters still apply to refinements and later new garment requests', async () => {
  const h = harness(); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  h.nodes.get('shopping-size').value = 'M';
  h.nodes.get('shopping-purpose').value = 'work';
  h.nodes.get('shopping-budget').value = '50000';
  await submitHome(h, '검정 반팔 티셔츠');
  const first = h.searches.at(-1);
  await submitHome(h, '그럼 파랑으로');
  assert.deepEqual(h.searches.at(-1), {...first, color: 'blue'});
  await submitHome(h, '다른 거');
  await submitHome(h, '청바지');
  assert.deepEqual(h.searches.at(-1), {...Q.parse('청바지'), size: 'M', purpose: 'work', occasion: 'work', budget: 50000});
  h.nodes.get('shopping-category').value = 'outerwear';
  await h.nodes.get('shopping-category').emit('input');
  await submitHome(h, '검정 셔츠');
  assert.equal(h.searches.at(-1).category, 'outerwear', 'an explicit category control retains its existing priority');
  assert.equal(h.searches.at(-1).type, 'clothing');
});

test('a primary reset during loading prevents late results and style questions never trigger a search', async () => {
  const h = harness({holdRead: true}); h.run('shopping-conversation.js'); h.run('shopping-search.js');
  await submitHome(h, '검정 반팔 티셔츠 XL');
  await submitHome(h, '조건 초기화');
  h.release(); await h.tick();
  assert.deepEqual(h.searches, []);
  assert.equal(h.nodes.get('shopping-discovery').hidden, true);
  const reads = h.requests.length;
  await submitHome(h, '검정 셔츠가 어울리나요?');
  assert.deepEqual(h.searches, []);
  assert.equal(h.requests.length, reads);
});

test('unsupported or refused homepage requests remove earlier results and do not fetch broader matches', async () => {
  const h = harness(); h.run('shopping-search.js');
  const form = h.nodes.get('shopping-search-form');
  h.nodes.get('shopping-query').value = '검정 티셔츠';
  await form.emit('submit'); await h.tick();
  const before = h.searches.length;
  for (const [message, reason] of [
    ['검정 패딩', /품목은 현재 검색에서 구분할 수 없습니다/],
    ['초록 셔츠', /색상은 아직 검색 조건으로 지원하지 않습니다/],
    ['나이키 검정 티셔츠', /브랜드 조건은 현재 자동으로 구분하지 않습니다/],
    ['검정 티셔츠를 추천하지 말아주세요', /요청에 따라 상품을 추천하지 않았습니다/]
  ]) {
    h.nodes.get('shopping-query').value = message;
    await form.emit('submit'); await h.tick();
    assert.equal(h.searches.length, before, message);
    assert.equal(h.nodes.get('shopping-discovery').hidden, true, message);
    assert.equal(h.nodes.get('shopping-products').hidden, true, message);
    assert.match(h.nodes.get('shopping-query-status').textContent, reason, message);
  }
});

test('clothing style questions are advice, while garment requests and explicit recommendations remain searches', () => {
  for (const message of ['검정 셔츠가 어울리나요?', '와이드핏이 뭐예요?', '흰 셔츠랑 어떻게 코디해요?', 'How should I style a black shirt?', 'What is a relaxed fit?'])
    assert.equal(Chat.requestIntent(message), 'advice', message);
  for (const message of ['검정 셔츠', '출근용 셔츠 추천해줘', '어울리는 검정 셔츠 찾아줘', 'Find office shirts'])
    assert.equal(Chat.requestIntent(message), 'search', message);
  assert.equal(Chat.requestIntent('추천 이유 알려줘'), 'explain');
  assert.equal(Chat.requestIntent('추천 상품 비교해줘'), 'compare');
});

test('conversation does not search for unspecified recommendations or style questions, but explicit criteria work', async () => {
  const h = harness(); h.run('shopping-conversation.js');
  const calls = [], target = new Node();
  const chat = h.window.A1ShoppingConversation.create(target, {getConditions: () => Q.parse('의류'), search: async filters => {
    calls.push(structuredClone(filters)); return {state: 'ready', count: 0, products: []};
  }});
  assert.equal(await chat.ask('옷 추천해줘'), false);
  assert.equal(await chat.ask('검정 셔츠가 어울리나요?'), true);
  assert.equal(await chat.ask('추천 상품 비교해줘'), false);
  assert.deepEqual(calls, []);
  assert.equal(await chat.ask('검정 셔츠 출근용'), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, 'shirt');
  assert.equal(calls[0].purpose, 'work');
});

test('only the latest chat search links to the shared result list, even while changing colors', async () => {
  const h = harness(); h.run('shopping-conversation.js');
  const target = new Node();
  let release;
  const chat = h.window.A1ShoppingConversation.create(target, {
    resultId: 'avatar-recommendation-results',
    search: async filters => {
      if (filters.color === 'blue') await new Promise(resolve => { release = resolve; });
      const names = {black: 'Globe Black', blue: 'Globe Royal'};
      const products = names[filters.color] ? [{name: names[filters.color]}] : [];
      return {state: 'ready', count: products.length, products};
    }
  });
  const replies = target.children.find(node => node.id === 'shopping-conversation-replies');
  const linked = () => replies.children.filter(panel => panel.children.some(node => node.href === '#avatar-recommendation-results'));
  await chat.ask('검정 티셔츠');
  await chat.ask('검정 셔츠가 어울리나요?');
  assert.deepEqual(linked(), [replies.children[0]], 'advice keeps the existing search');
  const next = chat.ask('파랑 티셔츠');
  assert.equal(linked().length, 0, 'old result link disappears before the new search finishes');
  release(); await next;
  assert.match(replies.children[0].textContent, /Globe Black/);
  assert.deepEqual(linked(), [replies.children.at(-1)]);
  assert.match(linked()[0].textContent, /Globe Royal/);
  await chat.ask('베이지 티셔츠');
  assert.equal(linked().length, 0, 'no matches leave no result link');
  await chat.ask('검정 티셔츠');
  await chat.ask('처음부터');
  assert.equal(linked().length, 0, 'reset retires the last result link');
});

test('other-product phrasing keeps all existing filters and requests an explicit new search for changes', () => {
  const conversation = require('../assets/shopping-conversation.js');
  const current = {...require('../assets/shopping-query.js').parse('검정 티셔츠'), size:'S',currency:'USD'};
  for(const message of ['다른 상품 보기','다른 검정 티셔츠','show more','another black t-shirt']){
    assert.equal(conversation.requestIntent(message),'more');
    assert.deepEqual(conversation.moreConditions(message,current),current);
  }
  assert.throws(()=>conversation.moreConditions('다른 흰색 티셔츠',current),/different_conditions/);
  assert.throws(()=>conversation.moreConditions('다른 검정 셔츠',current),/different_conditions/);
});

test('home chat keeps the sleeve and size criteria without blaming only sleeves for no results', async () => {
  const h = harness(); h.run('shopping-conversation.js');
  const target = new Node(), actual = require('../assets/observed-products.json');
  const D = require('../assets/product-discovery.js');
  const chat = h.window.A1ShoppingConversation.create(target, {getConditions: () => Q.parse('의류'), search: async filters => {
    assert.equal(filters.sleeve, 'short');
    assert.equal(filters.size, 'XL');
    const count = D.search(actual, filters, {now: actual.observedAt + 1000}).candidates.length;
    assert.equal(count, 0);
    return {state: 'ready', count, products: []};
  }});
  assert.equal(await chat.ask('베이지 반팔 티셔츠 XL'), true);
  assert.match(target.textContent, /이 조건과 맞는 후보가 없습니다/);
  assert.doesNotMatch(target.textContent, /요청하신 소매 조건/);
});
