'use strict';
(() => {
  const modes = document.querySelector('#studio-modes');
  const images = document.querySelector('#studio-root');
  const panel = document.querySelector('#studio-3d-panel');
  const mount = document.querySelector('#studio-3d-mount');
  const status = document.querySelector('#studio-3d-status');
  const retry = document.querySelector('#studio-3d-retry');
  const I = window.A1I18n;
  if (!modes || !images || !panel || !mount || !status || !retry || !I) return;

  I.register({
    '미리보기 방식': 'Preview mode',
    '실사 스타일 이미지 · 2D': 'Photoreal style images · 2D',
    '3D 보기를 선택하면 모델을 불러옵니다.': 'Choose the 3D view to load its model.',
    '스타일 이미지 · 2D': 'Style images · 2D',
    '실제 3D 인체 샘플': 'Actual 3D human sample',
    '실제 3D 인체 샘플을 준비하고 있습니다.': 'Preparing the actual 3D human sample.',
    '기본 3D 인체를 불러옵니다. 사진 분석에서 동의하면 이 기기에서 추정한 비율을 3D 체형에 적용할 수 있습니다.': 'Start with a sample 3D body. With consent in photo analysis, estimated proportions can shape the avatar on this device.',
    '3D 피팅은 연결이 확인되면 열립니다.': '3D fitting opens once access is confirmed.',
    '3D 피팅 화면을 받지 못했습니다. 다시 불러오기를 눌러주세요.': 'The 3D fitting view could not load. Choose Reload to try again.',
    '3D 뷰어 파일을 읽지 못했습니다. 페이지를 새로고침하거나 기존 3D 화면에서 열어주세요.': 'The 3D viewer files could not load. Reload this page or open the existing 3D viewer.',
    '실제 3D 인체를 회전하고 확대해보세요.': 'Rotate and zoom the actual 3D human.',
    '3D 인체를 읽지 못했습니다. 아래 다시 불러오기를 사용하거나 기존 3D 화면에서 열어주세요.': 'The 3D human could not load. Use Reload below or open the existing 3D viewer.',
    '페이지 새로고침': 'Reload page',
    '3D 다시 불러오기': 'Reload 3D',
    '기존 3D 화면에서 열기': 'Open the existing 3D viewer'
  });

  const preview = Boolean(window.A1Preview && /^[a-z0-9-]+\.a1fashion\.pages\.dev$/.test(location.hostname.toLowerCase()));
  const canOpen = () => preview || (location.origin === 'https://a1fashion.pages.dev'
    && window.A1PublicLocal?.mode === 'server-public-local');
  const buttons = [...modes.querySelectorAll('[data-studio-mode]')];
  const threeButton = buttons.find(item => item.dataset.studioMode === 'three');
  let mode = 'images', loaded = false, loading = null, importFailed = false, observer = null;
  let revealAfterLoad = false;
  const viewer = () => mount.querySelector('#gltf-proof-root');
  const viewerState = () => viewer()?.dataset.loadState || 'uninitialized';
  const publishMode = () => {
    modes.dataset.mode = mode;
    images.hidden = mode !== 'images';
    panel.hidden = mode !== 'three';
    // The panel lives in a collapsed <details>. Only an explicit request for the 3D view
    // (open/choose('three')) may expand it; the page never opens it on its own.
    if (mode === 'three') { const section = panel.closest('details'); if (section) section.open = true; }
    for (const button of buttons) {
      const active = button.dataset.studioMode === mode;
      button.setAttribute('aria-selected', String(active));
      button.setAttribute('aria-pressed', String(active));
      button.tabIndex = active ? 0 : -1;
    }
  };
  function message(source) { I.setText(status, source); }
  function event(name) { window.dispatchEvent(new CustomEvent(name)); }
  function revealCanvas() {
    const canvas = mount.querySelector('#gltf-canvas');
    if (!canvas || mode !== 'three') return;
    const box = canvas.getBoundingClientRect();
    if (box.top >= 20 && box.bottom <= innerHeight - 20) return;
    canvas.scrollIntoView({ block: 'center', behavior: 'auto' });
  }
  function sync() {
    if (mode !== 'three') return;
    const state = viewerState();
    panel.dataset.state = state;
    retry.hidden = state !== 'error';
    I.setText(retry, '3D 다시 불러오기');
    if (state === 'ready') {
      message('실제 3D 인체를 회전하고 확대해보세요.');
      if (revealAfterLoad) { revealAfterLoad = false; requestAnimationFrame(revealCanvas); }
    } else if (state === 'error') {
      message('3D 인체를 읽지 못했습니다. 아래 다시 불러오기를 사용하거나 기존 3D 화면에서 열어주세요.');
    } else if (state === 'loading') message('실제 3D 인체 샘플을 준비하고 있습니다.');
  }

  async function ensureViewer(initialLook) {
    if (loaded) return;
    if (loading) return loading;
    loading = (async () => {
      if (!viewer()) {
        const view = await window.A1LabTemplates.load('studio');
        if (mode !== 'three') return;
        const fragment = document.importNode(view, true);
        const look = fragment.querySelector('#gltf-look');
        if (!fragment.querySelector('#gltf-proof-root') || !look) throw Error('viewer_markup_invalid');
        if (initialLook === 'nova') look.value = initialLook;
        mount.append(fragment);
      }
      try {
        await import('./gltf-proof.js');
        if (!window.A1GltfProof) throw Error('viewer_not_started');
      } catch (error) {
        importFailed = true;
        throw error;
      }
      loaded = true;
      observer = new MutationObserver(sync);
      observer.observe(viewer(), { attributes: true, attributeFilter: ['data-load-state'] });
    })();
    try { await loading; } finally { loading = null; }
  }

  async function choose(next, initialLook) {
    if (!['images', 'three'].includes(next)) return;
    if (next === 'three' && !canOpen()) return;
    mode = next; publishMode();
    if (mode === 'images') {
      revealAfterLoad = false;
      if (loaded) event('a1:gltf-suspend');
      return;
    }
    retry.hidden = true;
    revealAfterLoad = true;
    message('실제 3D 인체 샘플을 준비하고 있습니다.');
    try {
      await ensureViewer(initialLook);
      // A user may return to images while the module graph is loading.
      if (mode !== 'three') { event('a1:gltf-suspend'); return; }
      importFailed = false;
      if (viewerState() === 'disposed') event('a1:gltf-resume');
      sync();
    } catch {
      if (mode !== 'three') return;
      panel.dataset.state = 'error';
      message(importFailed ? '3D 뷰어 파일을 읽지 못했습니다. 페이지를 새로고침하거나 기존 3D 화면에서 열어주세요.'
        : '3D 피팅 화면을 받지 못했습니다. 다시 불러오기를 눌러주세요.');
      I.setText(retry, importFailed ? '페이지 새로고침' : '3D 다시 불러오기');
      retry.hidden = false;
    }
  }

  function showAvailability() {
    if (!threeButton) return;
    const available = canOpen();
    threeButton.disabled = !available;
    threeButton.title = available ? '' : I.t('3D 피팅은 연결이 확인되면 열립니다.');
  }
  document.addEventListener('a1:public-local-ready', showAvailability);
  document.addEventListener('a1:language-changed', showAvailability);
  if (!panel.querySelector('[data-studio-3d-fallback]')) {
    const fallback = document.createElement('a'); fallback.href = 'gltf-proof.html';
    fallback.dataset.studio3dFallback = ''; fallback.className = 'studio-3d-fallback';
    I.setText(fallback, '기존 3D 화면에서 열기');
    retry.after(fallback);
  }
  modes.addEventListener('click', e => {
    const button = e.target.closest('[data-studio-mode]');
    if (button && modes.contains(button) && !button.disabled) choose(button.dataset.studioMode);
  });
  modes.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const enabled = buttons.filter(button => !button.disabled);
    const current = enabled.indexOf(document.activeElement);
    if (current < 0) return;
    e.preventDefault();
    const index = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1
      : (current + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length;
    enabled[index].focus(); choose(enabled[index].dataset.studioMode);
  });
  retry.addEventListener('click', () => {
    // A failed module dependency remains failed in the document's ESM cache.
    // An explicit page reload is honest recovery; no automatic import loop.
    if (importFailed) { location.reload(); return; }
    const inner = mount.querySelector('#gltf-retry');
    if (inner) inner.click(); else void choose('three');
  });
  panel.addEventListener('click', e => {
    if (e.target.closest('#gltf-front,#gltf-side,#gltf-back,#gltf-left,#gltf-right,#gltf-zoom-in,#gltf-zoom-out')) requestAnimationFrame(revealCanvas);
  });
  panel.addEventListener('change', e => {
    if (e.target.matches('#gltf-look')) revealAfterLoad = true;
    else if (e.target.matches('#gltf-garment,#gltf-material,#gltf-skin-proof')) requestAnimationFrame(revealCanvas);
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted && mode === 'three' && canOpen() && loaded && viewerState() === 'disposed') event('a1:gltf-resume');
  });
  Object.defineProperty(window, 'A1FittingStudio3D', { value: Object.freeze({ snapshot() {
    return { mode, loaded, loading: Boolean(loading) || viewerState() === 'loading', state: viewerState(), actual3D: mode === 'three' && loaded && viewerState() === 'ready' };
  }, open({look} = {}) { return choose('three', look); }, close() { return choose('images'); } }), writable: false, configurable: false });
  showAvailability();
  publishMode();
})();
