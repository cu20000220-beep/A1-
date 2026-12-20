'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const Q = require('../assets/shopping-query.js');
const D = require('../assets/product-discovery.js');
const observed = require('../assets/observed-products.json');

// Execute the complete production avatar bridge and shared conversation with
// small DOM/view doubles. No browser, photo analysis or image rendering is claimed.
function fixture() {
  const nodes = new Map(), searches = [];
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {};
      this.hidden = false; this.disabled = false; this.value = ''; this.checked = false;
      this.listeners = new Map(); this.attributes = {}; this._text = ''; this.className = '';
      this.classList = { add() {}, contains: value => this.className.split(' ').includes(value) };
    }
    set id(value) { this._id = value; nodes.set('#' + value, this); }
    get id() { return this._id; }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(child => child.textContent || '').join(' '); }
    append(...children) { for (const child of children) child.parentNode = this; this.children.push(...children); }
    prepend(...children) { for (const child of children) child.parentNode = this; this.children.unshift(...children); }
    before(...children) { this.parentNode?.append(...children); }
    after(...children) { this.parentNode?.append(...children); }
    replaceChildren(...children) { this._text = ''; this.children = []; this.append(...children); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); }
    get firstElementChild() { return this.children[0]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    addEventListener(type, listener) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(listener); }
    removeEventListener(type, listener) { this.listeners.set(type, (this.listeners.get(type) || []).filter(value => value !== listener)); }
    dispatchEvent(event) { for (const listener of this.listeners.get(event.type) || []) listener(event); }
    querySelector(selector) { return this.children.find(child => selector === '#' + child.id || selector === '.' + child.className) || null; }
    closest(selector) { for (let node = this; node; node = node.parentNode) if (selector === '#' + node.id) return node; return null; }
    focus() {} scrollIntoView() {}
  }
  const document = new Element('document'), window = new Element('window');
  document.createElement = tag => new Element(tag);
  document.querySelector = selector => nodes.get(selector) || null;
  document.documentElement = new Element('html'); document.body = new Element('body');
  const studio = new Element('section'); studio.id = 'ai-studio'; document.body.append(studio);
  const intro = new Element('p'); intro.className = 'ai-intro'; studio.append(intro);
  const form = new Element('form'); form.id = 'ai-form'; studio.append(form);
  for (const id of ['ai-analyze', 'ai-result', 'lab-open-avatar']) {
    const element = new Element(id === 'ai-result' ? 'section' : 'button'); element.id = id; form.append(element);
  }
  const dictionary = {};
  const I = { language: 'ko', locale: 'ko-KR', register: data => Object.assign(dictionary, data),
    t: (text, values = {}) => String(text).replace(/\{([^}]+)\}/g, (_, key) => values[key] ?? ''),
    setText: (element, text, values) => { element.textContent = I.t(text, values); } };
  Object.assign(window, { window, document, A1I18n: I, A1Preview: {}, A1ShoppingQuery: Q, A1ProductDiscovery: D,
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } },
    URL, AbortController, DOMException, setTimeout, clearTimeout });
  const context = vm.createContext(window);
  const run = file => vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets', file), 'utf8'), context);
  run('product-discovery-view.js');
  let summary = { state: 'idle', count: 0, unconfirmed: 0, products: [], productUrls: [] };
  window.A1ProductDiscoveryView = { ...window.A1ProductDiscoveryView, create: () => ({
    clear() { summary = { state: 'idle', count: 0, unconfirmed: 0, products: [], productUrls: [] }; },
    async search(filters, options) {
      searches.push({ filters: structuredClone(filters), options: structuredClone(options) });
      const result = D.search(observed, filters, { now: observed.observedAt + 1000 });
      const products = result.candidates.map(row => row.product).filter(product => !options.excludeProductUrls.includes(product.productUrl));
      summary = { state: 'ready', count: products.length, unconfirmed: 0, products, productUrls: products.map(product => product.productUrl) };
    },
    summary: () => summary
  }) };
  run('shopping-conversation.js');
  const create = window.A1ShoppingConversation.create;
  let chat;
  window.A1ShoppingConversation = { ...window.A1ShoppingConversation, create(target, options) { chat = create(target, options); return chat; } };
  run('avatar-photo-bridge.js');
  const show = () => { nodes.get('#studio-personal-workbench').hidden = false; };
  show();
  return { chat, searches, document, window, show, summary: () => summary,
    text: () => nodes.get('#avatar-conversation').textContent };
}

test('avatar chat asks for a garment before searching and retains blue/XL for the answer', async () => {
  const f = fixture();
  assert.equal(await f.chat.ask('파랑으로'), false);
  assert.equal(f.searches.length, 0);
  assert.equal(f.summary().count, 0);
  assert.match(f.text(), /찾는 옷의 종류나 용도/);
  assert.doesNotMatch(f.text(), /상품 자료를 확인할 수 없습니다/);
  await f.chat.ask('반팔 티셔츠 XL');
  assert.equal(f.searches.length, 1);
  assert.equal(f.searches[0].filters.color, 'blue');
  assert.equal(f.searches[0].filters.sleeve, 'short');
  assert.equal(f.searches[0].filters.size, 'XL');
  assert.deepEqual(f.summary().products.map(product => product.id), ['wikimedia-93069306-217722766']);
});

test('size-only clarification is held without a search and applied to the next garment request', async () => {
  const f = fixture();
  await f.chat.ask('사이즈 XL');
  assert.equal(f.searches.length, 0);
  assert.match(f.text(), /찾는 옷의 종류나 용도/);
  await f.chat.ask('파랑 반팔 티셔츠');
  assert.equal(f.searches[0].filters.size, 'XL');
  assert.deepEqual(f.summary().products.map(product => product.id), ['wikimedia-93069306-217722766']);
});

test('clear, reset, rejected input and privacy lifecycle discard unsubmitted avatar preferences', async () => {
  const actions = [
    f => f.chat.clear(),
    f => f.chat.ask('처음부터'),
    f => f.chat.ask('나이키 티셔츠'),
    f => f.chat.ask('옷을 추천하지 마세요'),
    f => f.chat.ask('전화번호 010-1234-5678'),
    ...['a1:analysis-cleared', 'a1:analysis-revoked', 'a1:auth-changed'].map(type => f => f.document.dispatchEvent({ type })),
    f => f.window.dispatchEvent({ type: 'pagehide' })
  ];
  for (const action of actions) {
    const f = fixture();
    await f.chat.ask('파랑 사이즈 XL');
    assert.equal(f.searches.length, 0);
    await action(f); f.show();
    await f.chat.ask('반팔 티셔츠');
    assert.equal(f.searches.length, 1);
    assert.equal(f.searches[0].filters.color, 'any');
    assert.equal(f.searches[0].filters.size, '');
  }
});

test('a completed request still supports other products and a later reset clears all filters', async () => {
  const f = fixture();
  await f.chat.ask('파랑 반팔 티셔츠 XL');
  const first = f.searches[0].filters;
  f.chat.clear();
  await f.chat.ask('다른 상품 보기');
  assert.deepEqual(f.searches[1].filters, first);
  assert.equal(f.searches[1].options.excludeProductUrls.length, 1);
  await f.chat.ask('처음부터');
  assert.equal(f.summary().count, 0);
  await f.chat.ask('반팔 티셔츠');
  assert.equal(f.searches.at(-1).filters.color, 'any');
  assert.equal(f.searches.at(-1).filters.size, '');
});
