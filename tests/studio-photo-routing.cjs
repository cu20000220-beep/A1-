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
  const lab = element('lab-root', 'SECTION', [analysis, personal, preferences, catalog, fitting]);
  const controls = ['lab-fixtures', 'lab-show-all', 'lab-reload-image', 'lab-open-compare'].map(id => element(id, 'BUTTON'));
  lab.children.push(...controls);
  const mount = element('mount', 'DIV', [lab]);
  const route = vm.runInNewContext('(' + routeSource.trim() + ')', { mount, I: { setText(node, value) { node.textContent = value; } } });
  const visible = node => !node.hidden && node.style.getPropertyValue('display') !== 'none';
  return { route, visible, analysis, estimate, portrait, manual, gallery, heading, guidance, personal, conversation, local, research, fitting, preferences, catalog, controls };
}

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
