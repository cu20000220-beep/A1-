'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the shipped view, translator, observation matcher and image validator.
// This small DOM double covers state transitions; it does not decode images or
// replace the separate production-browser visual checks.
class Element {
  constructor(tag, ownerDocument) {
    this.tagName = tag.toUpperCase(); this.ownerDocument = ownerDocument;
    this.children = []; this.dataset = {}; this.attributes = {}; this.listeners = new Map();
    this.className = ''; this.hidden = false; this._text = ''; this.parentNode = null;
    this.classList = {
      add: (...values) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...values])].join(' '); },
      contains: value => this.className.split(/\s+/).includes(value)
    };
  }
  get isConnected() { return Boolean(this._root || this.parentNode?.isConnected); }
  get parentElement() { return this.parentNode; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(' '); }
  set textContent(value) { this.replaceChildren(); this._text = String(value); }
  append(...children) {
    for (let child of children) {
      if (typeof child === 'string') child = {textContent: child};
      child.parentNode = this; this.children.push(child);
    }
  }
  prepend(...children) { for (const child of children) child.parentNode = this; this.children.unshift(...children); }
  replaceChildren(...children) {
    for (const child of this.children) child.parentNode = null;
    this.children = []; this._text = ''; this.append(...children);
  }
  get childElementCount() { return this.children.filter(child => child.tagName).length; }
  get firstElementChild() { return this.children.find(child => child.tagName); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) {
    if (name.startsWith('data-')) return this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? null;
    if (name === 'id') return this.id ?? null;
    if (name === 'class') return this.className;
    return this.attributes[name] ?? null;
  }
  hasAttribute(name) { return this.getAttribute(name) !== null; }
  matches(selector) {
    return selector.split(',').some(part => {
      part = part.trim();
      if (part.startsWith('.')) return this.classList.contains(part.slice(1));
      if (part.startsWith('#')) return this.id === part.slice(1);
      const attribute = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(part);
      if (attribute) return this.hasAttribute(attribute[1]) && (attribute[2] === undefined || this.getAttribute(attribute[1]) === attribute[2]);
      return this.tagName.toLowerCase() === part;
    });
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => child.tagName ? [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)] : []);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { for (let current = this; current; current = current.parentNode) if (current.matches?.(selector)) return current; return null; }
  addEventListener(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(listener);
  }
  removeEventListener(name, listener) { this.listeners.set(name, (this.listeners.get(name) || []).filter(value => value !== listener)); }
  dispatchEvent(event) { for (const listener of [...(this.listeners.get(event.type) || [])]) listener(event); }
  cloneNode(deep = false) {
    const copy = new Element(this.tagName, this.ownerDocument);
    copy._text = this._text; copy.className = this.className;
    copy.attributes = {...this.attributes}; copy.dataset = {...this.dataset};
    if (deep) for (const child of this.children) copy.append(child.cloneNode?.(true) || child.textContent);
    return copy;
  }
  focus() {}
  set src(value) {
    this._src = value;
    if (this.tagName === 'IMG') queueMicrotask(() => { this.naturalWidth = 402; this.dispatchEvent({type: 'load'}); });
  }
  get src() { return this._src; }
}

function harness({failApproved = false, failObserved = false, onSettled = null, realSizes = false, compareObserved = false} = {}) {
  const observations = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/observed-products.json'), 'utf8'));
  const images = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/product-images.json'), 'utf8'));
  // Keep the original, reviewed grant within its recorded validity period.
  const auditedAt = Math.max(observations.observedAt, ...observations.products.map(row => row.checkedAt), ...images.products.map(row => row.checkedAt)) + 1000;
  class AuditDate extends Date { constructor(...args) { super(...(args.length ? args : [auditedAt])); } static now() { return auditedAt; } }
  const document = new Element('document'); document.ownerDocument = document;
  document.documentElement = new Element('html', document); document.documentElement._root = true;
  document.body = new Element('body', document); document.documentElement.append(document.body);
  document.readyState = 'complete'; document.createElement = tag => new Element(tag, document);
  document.querySelectorAll = selector => document.documentElement.querySelectorAll(selector);
  document.querySelector = selector => document.documentElement.querySelector(selector);
  // The regression is in bound element text. Static text-node layout is outside
  // this test; the real translator's binding refresh and events run unchanged.
  document.createTreeWalker = () => ({nextNode: () => false});
  const window = new Element('window', document), requests = [];
  let imageGate = null, releaseImage = null;
  const config = {failApproved, failObserved};
  Object.assign(window, {window, document, console, URL, AbortController, DOMException, setTimeout, clearTimeout, queueMicrotask, Date: AuditDate,
    NodeFilter: {SHOW_TEXT: 4}, MutationObserver: class {disconnect() {} observe() {}},
    CustomEvent: class {constructor(type, options) { this.type = type; this.detail = options?.detail; }},
    localStorage: {getItem: () => 'ko', setItem() {}}, navigator: {language: 'ko'}, location: {origin: 'https://a1.test'},
    A1Preview: {}, A1ProductCatalog: {validateSnapshot: () => [], search: () => ({matches: [], excluded: []})},
    fetch: async url => {
      requests.push(url);
      if (url === '/assets/product-images.json') await imageGate;
      if (url === '/assets/observed-products.json' && config.failObserved) throw Error('isolated fixture: observed catalog unavailable');
      if (url === '/assets/approved-products.json' && config.failApproved) throw Error('isolated fixture: approved feed unavailable');
      const data = url === '/assets/observed-products.json' ? observations : url === '/assets/product-images.json' ? images : {version: 1, products: []};
      return {ok: true, url: 'https://a1.test' + url, headers: {get: () => 'application/json'}, text: async () => JSON.stringify(data)};
    }
  });
  const context = vm.createContext(window);
  for (const file of ['i18n.js', 'shopping-query.js', ...(realSizes ? ['wardrobe-suitability.js'] : []), 'product-discovery.js', 'product-images.js', 'product-discovery-view.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets', file), 'utf8'), context, {filename: file});
  const target = document.createElement('section'); document.body.append(target);
  const view = window.A1ProductDiscoveryView.create(target, {includeApproved: true, onSettled, compareObserved});
  const feedback = {
    status: target.querySelector('.product-discovery-status'),
    image: target.querySelector('.product-discovery-image-status'),
    source: target.children.find(node => node.tagName === 'P' && node.getAttribute('role') === 'status' && !node.className),
    excluded: target.querySelector('[data-suitability-exclusions]')
  };
  return {window, target, view, feedback, config, requests,
    query: text => window.A1ShoppingQuery.parse(text),
    settle: async () => { for (let i = 0; i < 3; i++) await new Promise(resolve => setImmediate(resolve)); },
    holdImages() { imageGate = new Promise(resolve => { releaseImage = resolve; }); },
    releaseImages() { releaseImage?.(); imageGate = null; }
  };
}

test('an image-free search cannot restore its translated warning after a current product image is ready', async () => {
  const h = harness(), I = h.window.A1I18n;
  assert.equal(await h.view.search(h.query('여성 네이비 카디건'), {requested: true}), true);
  await h.settle(); I.refresh();
  assert.equal(h.target.dataset.imageCount, '0');
  assert.match(h.feedback.image.textContent, /2D 피팅 이용 권한이 확인된 상품 이미지가 없습니다/);

  assert.equal(await h.view.search(h.query('검정 티셔츠'), {requested: true}), true);
  await h.settle(); I.refresh();
  assert.equal(h.target.dataset.imageCount, '1');
  assert.equal(h.feedback.image.textContent, '');
  assert.ok(h.target.querySelector('[data-discovery-fit-state="available"]'));
  assert.equal(h.target.querySelector('.product-discovery-photo').src, '/assets/catalog-images/wikimedia-144573623-330289193.jpg');
  I.setLanguage('en'); await h.settle(); I.refresh();
  assert.equal(h.target.dataset.imageCount, '1');
  assert.equal(h.feedback.image.textContent, '');
  assert.match(h.feedback.status.textContent, /Recommended products/);

  h.view.clear(); const reads = h.requests.length;
  I.setLanguage('ko'); await h.settle(); I.refresh();
  assert.equal(h.target.hidden, true);
  assert.equal(h.requests.length, reads, 'changing language after reset must not restart the request');
  for (const element of Object.values(h.feedback)) assert.equal(element.textContent, '');
});

test('partial-source and size-exclusion feedback is cleared with its translations on a new successful request', async () => {
  const h = harness({failApproved: true}), I = h.window.A1I18n;
  assert.equal(await h.view.search({...h.query('검정 티셔츠'), size: 'XL'}, {requested: true}), true);
  await h.settle(); I.refresh();
  assert.match(h.feedback.source.textContent, /일부 상품 정보를 불러오지 못했습니다/);
  assert.match(h.feedback.excluded.textContent, /사이즈 불일치/);
  assert.equal(h.feedback.source.hidden, false);
  assert.equal(h.feedback.excluded.hidden, false);

  h.config.failApproved = false;
  assert.equal(await h.view.search(h.query('검정 티셔츠'), {requested: true, refresh: true}), true);
  await h.settle(); I.refresh();
  for (const name of ['source', 'excluded']) {
    assert.equal(h.feedback[name].hidden, true);
    assert.equal(h.feedback[name].textContent, '');
  }
  assert.equal(h.feedback.image.textContent, '');
  h.view.clear(); I.setLanguage('en'); await h.settle();
  for (const element of Object.values(h.feedback)) assert.equal(element.textContent, '');
});

test('reset during an image read cannot restore translated warnings or obsolete results', async () => {
  const h = harness(), I = h.window.A1I18n;
  await h.view.search(h.query('여성 네이비 카디건'), {requested: true}); await h.settle();
  assert.notEqual(h.feedback.image.textContent, '');
  h.holdImages();
  try {
    await h.view.search(h.query('검정 티셔츠'), {requested: true, refresh: true});
    I.refresh();
    assert.equal(h.feedback.image.textContent, '', 'old image warning must already be absent while new images are loading');
  } finally {
    h.view.clear(); h.releaseImages();
  }
  await h.settle();
  I.setLanguage('en'); await h.settle(); I.refresh();
  assert.equal(h.target.hidden, true);
  assert.equal(h.target.dataset.state, 'cleared');
  assert.equal(h.target.dataset.imageCount, undefined);
  assert.equal(h.target.querySelector('[data-discovery-id]'), null);
  for (const element of Object.values(h.feedback)) assert.equal(element.textContent, '');
});


test('the shipped retry button reports its recovered real summary and disposed views cannot notify again', async () => {
  const settled=[];
  const h=harness({failApproved:true,failObserved:true,onSettled:summary=>settled.push({state:summary.state,urls:[...(summary.productUrls||[])]})});
  assert.equal(await h.view.search(h.query('검정 티셔츠'),{requested:true}),false);
  assert.equal(settled.length,1);assert.equal(settled[0].state,'error');assert.deepEqual(settled[0].urls,[]);
  h.config.failApproved=false;h.config.failObserved=false;
  const retry=h.target.querySelectorAll('button').find(button=>button.textContent==='상품 정보 다시 불러오기');
  assert.ok(retry);assert.equal(retry.hidden,false);
  retry.dispatchEvent({type:'click'});await h.settle();
  assert.equal(settled.length,2);assert.equal(settled[1].state,'ready');assert.ok(settled[1].urls.length);
  assert.deepEqual(settled[1].urls,Array.from(h.view.summary().productUrls));
  h.window.A1I18n.setLanguage('en');await h.settle();
  assert.equal(settled.at(-1).state,'ready');assert.deepEqual(settled.at(-1).urls,settled[1].urls);
  h.view.dispose();const count=settled.length;
  h.window.A1I18n.setLanguage('ko');await h.settle();
  assert.equal(settled.length,count);
});

test('cards distinguish reviewed black outline, manual blue outline, and no fitting image', async () => {
  const h = harness({realSizes: true});
  for (const [query, id, state, copy] of [
    ['파랑 티셔츠 M', 'wikimedia-93069306-217722762', 'manual-outline', /옷의 가장자리를 직접/],
    ['검정 티셔츠 XL', 'wikimedia-144573623-330289201', 'available', /상품 원본으로 2D 피팅/],
    ['파랑 티셔츠 XL', 'wikimedia-93069306-217722766', 'rights-unconfirmed', /이용 권한을 확인하지 못했습니다/]
  ]) {
    assert.equal(await h.view.search(h.query(query), {requested: true}), true);
    await h.settle();
    const card = h.target.querySelector('[data-discovery-id="'+id+'"]');
    assert.ok(card, query);
    assert.match(card.querySelector('[data-discovery-fit-state="'+state+'"]')?.textContent ?? '', copy, query);
    const action = card.querySelector('[data-discovery-fit]');
    assert.equal(Boolean(action), state !== 'rights-unconfirmed');
    if (action) assert.equal(action.disabled, false);
  }
});

test('an empty multi-filter search does not blame sleeves when size or other conditions may be missing', async () => {
  const h = harness({realSizes: true});
  await h.view.search(h.query('베이지 반팔 티셔츠 M'), {requested: true});
  assert.ok(h.target.querySelector('[data-discovery-id="29cm-3239399"]'));
  for (const request of ['베이지 반팔 티셔츠 XL', '베이지 긴팔 티셔츠 M']) {
    await h.view.search(h.query(request), {requested: true});
    assert.equal(h.target.querySelectorAll('[data-discovery-id]').length, 0);
    assert.match(h.feedback.status.textContent, /조건에 맞는 상품이 없습니다/);
    assert.doesNotMatch(h.feedback.status.textContent, /소매 조건/);
  }
});

test('home comparison preserves the exact option and distinguishes reference and seller garment measurements', async () => {
 const h = harness({compareObserved:true,realSizes:true});
 await h.view.search(h.query('파란 반팔 티셔츠 XL'), {requested:true});
 const variant='wikimedia-93069306-217722766';
 const compare=h.target.querySelector('[data-observed-compare="'+variant+'"]');
 assert.ok(compare);
 const details=h.target.querySelector('[data-discovery-source="'+variant+'"]').parentNode;
 assert.match(details.textContent,/Anvil 980 \(2019\) 참고 치수표 \(cm\).*X-Large · 총장 77.*현재 판매분의 실측은 아닙니다/);
 compare.dispatchEvent({type:'click',isTrusted:true});
 const compared=h.target.querySelector('[data-observed-comparison-item="'+variant+'"]');
 assert.ok(compared);
 assert.match(compared.textContent,/Anvil 980 \(2019\) 참고 치수표 \(cm\).*X-Large · 총장 77.*현재 판매분의 실측은 아닙니다/);
 assert.doesNotMatch(compared.textContent,/판매처 의류 실측표/);
 const exact=h.target.querySelector('[data-discovery-buy="'+variant+'"]').href;
 assert.match(exact,/\?variant=217722766$/);
 assert.equal(compared.querySelector('a').href,exact);
 h.window.A1I18n.setLanguage('en'); await h.settle();
 assert.match(h.target.querySelector('[data-observed-comparison-item="'+variant+'"]').textContent,/Anvil 980 \(2019\) reference measurements \(cm\).*X-Large · Length 77/);

 await h.window.A1I18n.setLanguage('ko');
 await h.view.search(h.query('출근용 검정 세미와이드 슬랙스 080 사이즈'), {requested:true});
 const ordinary='29cm-3735911';
 h.target.querySelector('[data-observed-compare="'+ordinary+'"]').dispatchEvent({type:'click',isTrusted:true});
 const sellerChart=h.target.querySelector('[data-observed-comparison-item="'+ordinary+'"]');
 assert.match(sellerChart.textContent,/판매처 의류 실측표 \(cm\).*허벅지 단면 너비 32\.9/);
 assert.doesNotMatch(sellerChart.textContent,/Anvil|참고 치수표/);
});
