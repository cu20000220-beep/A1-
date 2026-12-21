'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const form = $('#ai-form');
  if (!form || form.dataset?.a1PhotoInitialized === 'true') return;
  if (form.dataset) form.dataset.a1PhotoInitialized = 'true';
  const advisor = window.A1BodyAnalysis;
  const assets = new URL('.', document.currentScript.src);
  const vendor = new URL('vendor/mediapipe/', assets);
  // For the bundled photo only, 22% still includes the mouth and chin.
  const sampleCrop = 26;
  // Preview has no policy API: its on-device flow is the free beta. This
  // changes presentation only; Production still follows server policy below.
  let freeBeta = Boolean(window.A1Preview);
  const analysisComplete = '무료 체형 분석을 완료했습니다. 사진과 체형 비율은 이 기기에만 남습니다.';
  const localFeatures = '무료 체형 분석을 완료했습니다. 같은 화면에서 가상 피팅과 맞춤 의류 추천을 이용할 수 있습니다.';
  let photograph = null;
  let pendingPhoto = null;
  let analysis = null;
  let photoSilhouette = null;
  let photoReference = false;
  let pendingAnalysis = null;
  let referencePanel = null;
  let referenceCrop, referenceConsent, referenceApply, referenceContinue, referenceCanvas, referenceHelp;
  let referenceSummary, referenceDescription, referenceCropCaption;
  let busy = false;
  let revision = 0;
  let libraryPromise = null;
  let runtimeDrained = null;
  let runtimeCleanupFailed = false;
  const runtimeDrainLimit = 12000;
  let activeRun = null;
  let statusSource = '사진을 선택해주세요. 분석 결과까지 무료로 확인할 수 있습니다.';
  let statusError = false;
  let fileSource = '사진은 외부 서버로 전송하거나 저장하지 않습니다.';
  let fileParams = {};

  window.A1PhotoProportions = Object.freeze({
    proportions: () => analysis?.photoProportions || null,
    silhouette: () => photoSilhouette
  });
  const analysisStages = Object.freeze({
    cleanup: '이전 AI 분석이 아직 정리되지 않았습니다. 페이지를 새로고침하거나 수동 2D 미리보기를 사용하세요.',
    library: 'AI 분석 실행 파일을 불러오지 못했습니다. 다시 시도하거나 사진만으로 2D 미리보기를 사용하세요.',
    runtime: 'AI 모델 또는 WASM을 시작하지 못했습니다. 다시 시도하거나 사진만으로 2D 미리보기를 사용하세요.',
    inference: 'AI가 사진의 기준점을 처리하지 못했습니다. 다시 시도하거나 사진만으로 2D 미리보기를 사용하세요.',
    result: '기준점은 찾았지만 분석 화면을 표시하지 못했습니다. 다시 시도하거나 사진만으로 2D 미리보기를 사용하세요.'
  });
  const referenceAdvice = Object.freeze({
    capability: '이 브라우저의 그래픽 기능으로 AI를 실행할 수 없습니다. 최신 Safari 또는 Chrome이나 다른 기기에서 다시 열어주세요. 이 사진으로 수동 2D 미리보기도 사용할 수 있습니다.',
    library: '인터넷 연결을 확인하고 페이지를 새로고침해 분석 파일을 다시 불러오세요. 같은 사진으로 재시도하거나 수동 2D 미리보기를 사용할 수 있습니다.',
    runtime: 'AI 실행기에서 문제가 발생했습니다. 인터넷 연결을 확인하고 다른 앱을 닫은 뒤 새로고침해 같은 사진으로 다시 시도하거나 수동 2D 미리보기를 사용해주세요.',
    result: '분석 결과를 화면에 표시하지 못했습니다. 새로고침해 같은 사진으로 다시 시도하거나 수동 2D 미리보기를 사용해주세요.',
    quality: '한 사람이 밝은 곳에서 정면으로 서고, 어깨와 양쪽 발목이 프레임 안에 여유 있게 들어오도록 다시 찍어주세요. 신체 기준점 없이 수동 2D 미리보기도 사용할 수 있습니다.'
  });
  window.A1I18n?.register({
    [analysisComplete]: 'Your free analysis is complete. Your photo and proportions stay on this device.',
    [analysisStages.cleanup]: 'The previous AI analysis has not finished closing. Reload the page or use the manual 2D preview.',
    [analysisStages.library]: 'The AI analysis script could not be loaded. Retry or use the photo-only 2D preview.',
    [analysisStages.runtime]: 'The AI model or WebAssembly runtime could not start. Retry or use the photo-only 2D preview.',
    '이전 AI 실행기를 정리하고 있습니다. 오래 걸리면 페이지를 새로고침한 뒤 다시 분석해주세요.': 'Waiting for the previous AI runtime to finish. If this takes too long, reload the page and retry.',
    'AI 모델과 기기 실행기를 준비하고 있습니다.': 'Preparing the AI model and on-device runtime.',
    '공개 예시 사진으로 AI 작동 확인': 'Check AI using a public example photo',
    '공개 예시 사진으로 시작하기': 'Start with a public example photo',
    '내 사진 없이 이 기기의 AI 분석을 확인할 수 있습니다. 버튼을 누르면 현재 사진과 분석을 공개 예시로 바꿉니다. 예시 인물의 분석 결과입니다.': 'Check AI on this device without your own photo. The button replaces the current photo and analysis with a public example. Results describe the example person.',
    '공개 예시 사진으로 분석하기': 'Analyze the public example photo',
    '예시 사진으로 바꾸고 분석하기': 'Replace with the example photo and analyze',
    '공개 예시 사진으로 2D 시작하기': 'Start 2D with the public example photo',
    '예시 사진으로 바꾸고 2D 시작하기': 'Replace with the example photo and start 2D',
    'AI 분석 없이 같은 공개 예시 사진으로 2D 미리보기를 준비합니다. 현재 사진이 있으면 예시로 대체됩니다. 얼굴 제외 확인과 2D 사용 동의는 직접 해야 하며, 체형 수치는 만들어지지 않습니다.': 'Prepare a 2D preview from the same public example photo without AI. Any current photo is replaced by the example. You confirm the face is excluded and agree to the 2D use yourself, and no body measurements are created.',
    '공개 예시 사진을 불러왔습니다. 얼굴이 제외된 것을 확인한 뒤 2D 미리보기에 사용하세요. AI 분석은 실행하지 않았습니다.': 'The public example photo is loaded. Confirm the face is excluded, then use it for the 2D preview. No AI analysis was run.',
    '공개 예시 사진 · AI 분석 없는 2D 시작용': 'Public example photo · for a 2D start without AI analysis',
    '사진 출처 보기': 'View photo credits',
    '공개 예시 사진을 불러오고 있습니다.': 'Loading the public example photo.',
    '공개 예시 사진을 불러오지 못했습니다. 인터넷 연결을 확인하거나 직접 사진을 선택해주세요.': 'The public example photo could not load. Check your connection or choose a photo yourself.',
    '공개 예시 사진 · AI 작동 확인용': 'Public example photo · AI function check',
    '옷 윤곽 없이 같은 사진의 신체 기준점을 다시 찾습니다.': 'Retrying the same photo with body landmarks only.',
    '옷 윤곽은 적용하지 않았습니다. 확인된 신체 기준점으로 사진상 비율을 계산했습니다.': 'The clothing outline was not used. Photo proportions were calculated from detected body landmarks.',
    '분석 취소': 'Cancel analysis',
    '분석을 취소했습니다. 같은 사진으로 다시 분석하거나 다른 사진을 선택할 수 있습니다.': 'Analysis canceled. Retry with this photo or choose a different one.',
    [referenceAdvice.capability]: 'This browser cannot run AI with its available graphics. Open the page in an updated Safari or Chrome, or on another device. You can also use this photo in the manual 2D preview.',
    [referenceAdvice.library]: 'Check your connection and reload the page to load the analysis files again. Retry with the same photo or use the manual 2D preview.',
    [referenceAdvice.runtime]: 'The AI runtime encountered a problem. Check your connection, close other apps, and reload to retry the same photo, or use the manual 2D preview.',
    [referenceAdvice.result]: 'The analysis result could not be displayed. Reload and retry with the same photo, or use the manual 2D preview.',
    [referenceAdvice.quality]: 'Retake the photo in good light with one person facing forward and space around the shoulders and both ankles. You can also use the manual 2D preview without body landmarks.',
    [analysisStages.result]: 'Landmarks were found, but the analysis could not be displayed. Retry or use the photo-only 2D preview.',
    [analysisStages.inference]: 'AI could not process the photo landmarks. Retry or use the photo-only 2D preview.',
    'AI 분석에는 인터넷 연결과 WebGL이 필요합니다. 사진 선택 후 AI 분석 없이 내 사진으로 2D 미리보기도 사용할 수 있습니다.': 'AI analysis requires an internet connection and WebGL. After choosing a photo, you can also use the photo-only 2D preview without AI analysis.',
    'AI 분석 결과의 얼굴 제외 확인': 'Confirm face removal for the AI analysis',
    '어깨 높이부터 아래를 표시합니다. 미리보기에 얼굴이 남았다면 더 아래로 잘라낸 뒤 확인하세요. 확인 전에는 사진이나 체형 정보가 추천과 피팅에 반영되지 않습니다.': 'The preview starts at shoulder height. If any part of the face remains, crop farther down before confirming. Recommendations and fitting use no photo or body data until you confirm.',
    '어깨 아래에서 더 잘라낼 범위': 'Crop farther down from shoulder height',
    '얼굴이 제외된 사진으로 분석 결과 보기': 'View analysis results with the face excluded',
    '신체 기준점을 찾았습니다. 얼굴이 제외된 미리보기를 확인하면 분석 결과를 볼 수 있습니다.': 'Landmarks found. Confirm that the crop excludes the face to view the analysis results.',
    'AI 분석 없이 내 사진으로 2D 미리보기': 'Preview my photo in 2D without AI analysis',
    'AI 분석이 안 되거나 기다리지 않으려면 얼굴 아래로 자른 사진을 직접 사용할 수 있습니다. 체형 수치나 신체 기준점은 만들지 않습니다.': 'If AI analysis is unavailable or you do not want to wait, use a photo cropped below the face. No body measurements or landmarks are created.',
    '사진 위쪽에서 잘라낼 범위': 'Crop from the top of the photo',
    '미리보기에서 얼굴이 완전히 제외된 것을 확인했습니다.': 'I checked that the preview excludes the entire face.',
    '이 사진을 2D 미리보기에 사용': 'Use this photo for a 2D preview',
    '사진을 직접 준비했습니다 · AI 체형 분석 아님': 'Photo prepared manually · not AI body analysis',
    '얼굴을 제외한 기기 내 참고 사진입니다. 체형 비율을 추정하지 않았으며 의류 위치와 크기는 직접 조절합니다.': 'This is an on-device reference photo with the face excluded. Body proportions were not estimated; adjust the garment position and size manually.',
    '의류를 선택해 2D 미리보기 계속하기': 'Choose a garment and continue the 2D preview',
    '사진 준비 완료 · 의류를 선택하면 이 사진 위에서 2D 미리보기를 할 수 있습니다.': 'Photo ready · choose a garment for a 2D preview on this photo.',
    'AI 분석을 완료하지 못했습니다. 아래의 AI 분석 없이 내 사진으로 2D 미리보기를 이용하거나 다른 사진으로 다시 분석하세요.': 'AI analysis did not finish. Use the photo-only 2D option below or retry with another photo.',
    '얼굴을 제외할 범위를 조절하고 미리보기를 확인해주세요.': 'Adjust the crop to exclude the face, then check the preview.',
    '얼굴을 제외한 직접 준비 사진 · AI 분석 아님': 'Manually prepared photo with the face excluded · not AI analysis',
    '사진 속 팔 / 다리 기준점 길이': 'Arm / leg landmark lengths in the photo',
    '3D 아바타와 의류 추천에 사진상 체형 비율을 사용할 수 있습니다.': 'You can use estimated proportions for the 3D avatar and clothing recommendations.',
    '무료 체형 분석을 완료했습니다. 같은 화면에서 가상 피팅과 맞춤 의류 추천을 이용할 수 있습니다.': 'Free analysis is complete. Try on garments and get tailored clothing recommendations on this page.'
  });

  function t(source, params = {}) {
    return window.A1I18n?.t(source, params) ?? source.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => Object.hasOwn(params, key) ? String(params[key]) : match);
  }

  function text(element, source, params = {}) {
    if (window.A1I18n) window.A1I18n.setText(element, source, params);
    else element.textContent = t(source, params);
  }

  function fileInfo(source, params = {}) {
    fileSource = source;
    fileParams = params;
    text($('#ai-file-info'), source, params);
  }

  function renderAnalysisCopy() {
    if (photoReference) {
      text($('#ai-summary'), '사진을 직접 준비했습니다 · AI 체형 분석 아님');
      text($('#ai-notes'), '얼굴을 제외한 기기 내 참고 사진입니다. 체형 비율을 추정하지 않았으며 의류 위치와 크기는 직접 조절합니다.');
      $('#ai-metrics').replaceChildren();
      return;
    }
    if (!analysis) return;
    text($('#ai-summary'), analysis.summary);
    $('#ai-metrics').replaceChildren();
    for (const [label, ratio] of [
      ['사진 속 어깨 / 골반 기준점 간격', analysis.metrics.shoulderHipRatio],
      ['사진 속 다리 / 몸통 기준점 길이', analysis.metrics.legTorsoRatio],
      ['사진 속 팔 / 다리 기준점 길이', analysis.photoProportions?.armLegRatio]
    ]) {
      if (!Number.isFinite(ratio)) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      text(dt, label);
      text(dd, '{ratio}배', { ratio: ratio.toFixed(2) });
      $('#ai-metrics').append(dt, dd);
    }
    // Retain the original analysis data; only its visible copy changes language.
    const localReady = window.A1PublicLocal || window.A1Preview;
    const accountNote = '의류 추천과 판매처 연결은 구독 이용권 확인 후 별도로 제공합니다.';
    $('#ai-notes').textContent = analysis.notes.filter(note => localReady || note !== accountNote)
      .map(note => t(note === accountNote ? '3D 아바타와 의류 추천에 사진상 체형 비율을 사용할 수 있습니다.' : note)).concat(
      analysis.withoutOutline ? [t('옷 윤곽은 적용하지 않았습니다. 확인된 신체 기준점으로 사진상 비율을 계산했습니다.')] : []
    ).join(' ');
  }

  function status(message, error = false) {
    statusSource = message;
    statusError = error;
    const completed = message === analysisComplete;
    const completion = window.A1PublicLocal
      ? localFeatures
      : freeBeta ? '무료 분석을 완료했습니다. 무료 베타 스타일 예시도 이용할 수 있습니다.' : message;
    text($('#ai-status'), completed ? completion : message);
    $('#ai-status').classList.toggle('is-error', error);
  }

  const cancelAnalysis = document.createElement('button');
  cancelAnalysis.id = 'ai-analysis-cancel';
  cancelAnalysis.type = 'button';
  cancelAnalysis.hidden = true;
  text(cancelAnalysis, '분석 취소');
  $('#ai-clear').before(cancelAnalysis);
  cancelAnalysis.addEventListener('click', () => {
    if (!activeRun) return;
    revision++;
    activeRun.cancel();
    activeRun = null;
    busy = false;
    status('분석을 취소했습니다. 같은 사진으로 다시 분석하거나 다른 사진을 선택할 수 있습니다.');
    controls();
  });

  // A real, opt-in model check uses the same decoder and inference path as a
  // selected photo. Merely opening the page/details never loads the example.
  const samplePanel = document.createElement('details');
  samplePanel.id = 'ai-sample-check'; samplePanel.className = 'ai-guide';
  const sampleSummary = document.createElement('summary');
  text(sampleSummary, '공개 예시 사진으로 시작하기');
  sampleSummary.style.cursor = 'pointer'; sampleSummary.style.minHeight = '44px';
  const sampleDescription = document.createElement('p');
  text(sampleDescription, '내 사진 없이 이 기기의 AI 분석을 확인할 수 있습니다. 버튼을 누르면 현재 사진과 분석을 공개 예시로 바꿉니다. 예시 인물의 분석 결과입니다.');
  const sampleButton = document.createElement('button');
  sampleButton.id = 'ai-sample-analyze'; sampleButton.type = 'button'; sampleButton.className = 'text-button';
  text(sampleButton, '공개 예시 사진으로 분석하기');
  const sampleCredits = document.createElement('a');
  sampleCredits.href = new URL('../credits.html', assets).href;
  text(sampleCredits, '사진 출처 보기');
  const manualDescription = document.createElement('p');
  text(manualDescription, 'AI 분석 없이 같은 공개 예시 사진으로 2D 미리보기를 준비합니다. 현재 사진이 있으면 예시로 대체됩니다. 얼굴 제외 확인과 2D 사용 동의는 직접 해야 하며, 체형 수치는 만들어지지 않습니다.');
  const manualButton = document.createElement('button');
  manualButton.id = 'ai-sample-manual'; manualButton.type = 'button'; manualButton.className = 'dark-button';
  text(manualButton, '공개 예시 사진으로 2D 시작하기');
  samplePanel.append(sampleSummary, sampleDescription, sampleButton, manualDescription, manualButton, sampleCredits);
  $('#ai-status').after(samplePanel);
  // Both buttons load the same local public photo only when pressed. `manual` skips every
  // AI step: no form submit, no model/Pose load, no analysis event; the existing face-exclusion
  // panel opens and the person confirms and consents there.
  async function startSample(manual) {
    if (sampleButton.disabled) return;
    // Example-person measurements must not inherit consent for the user's
    // photo or automatically open personalized recommendations.
    clear('sample-photo');
    const token = revision, controller = new AbortController();
    const load = { cancel: () => controller.abort() };
    const failure = '공개 예시 사진을 불러오지 못했습니다. 인터넷 연결을 확인하거나 직접 사진을 선택해주세요.';
    pendingPhoto = load;
    status('공개 예시 사진을 불러오고 있습니다.');
    controls();
    try {
      const blob = await timeout((async () => {
        const response = await fetch(new URL('photos/man.jpg', assets).href,
          { signal: controller.signal, credentials: 'omit' });
        if (!response.ok) throw new Error(failure);
        return response.blob();
      })(), 15000, failure);
      if (token !== revision) return;
      if (pendingPhoto === load) pendingPhoto = null;
      const file = new File([blob], 'public-example.jpg', { type: blob.type || 'image/jpeg' });
      await preparePhoto(file, token, { sample: true, manual });
    } catch {
      if (token === revision) status(failure, true);
    } finally {
      controller.abort();
      if (pendingPhoto === load) pendingPhoto = null;
      controls();
    }
  }
  sampleButton.addEventListener('click', () => startSample(false));
  manualButton.addEventListener('click', () => startSample(true));

  function controls() {
    cancelAnalysis.hidden = !busy;
    $('#ai-analyze').disabled = busy || !photograph || Boolean(pendingAnalysis);
    const fit = $('#ai-analyze-fit');
    if (fit) fit.disabled = $('#ai-analyze').disabled;
    text($('#ai-analyze'), busy ? 'AI 분석 중…' : analysis ? '무료 분석 완료' : '무료로 사진 분석하기');
    if (referencePanel) referencePanel.hidden = !photograph;
    if (referenceApply) referenceApply.disabled = !photograph || !referencePanel.open || !referenceConsent.checked;
    sampleButton.disabled = Boolean(pendingPhoto);
    manualButton.disabled = sampleButton.disabled;
    text(sampleButton, photograph || analysis || photoReference || busy
      ? '예시 사진으로 바꾸고 분석하기' : '공개 예시 사진으로 분석하기');
    text(manualButton, photograph || analysis || photoReference || busy
      ? '예시 사진으로 바꾸고 2D 시작하기' : '공개 예시 사진으로 2D 시작하기');
    $('#ai-clear').disabled = !photograph && !analysis && !photoReference && !busy && !pendingPhoto;
    $('#ai-output').setAttribute('aria-busy', String(busy));
  }

  function eraseCanvas(canvas) {
    if (canvas) {
      canvas.width = 1; canvas.height = 1;
      delete canvas.fittingLandmarks;
      delete canvas.publicSample;
      if (canvas.dataset) delete canvas.dataset.referenceMode;
    }
  }

  const avatarConsent = () => $('#avatar-reference-consent')?.checked === true;

  function clear(reason = 'user') {
    revision++;
    pendingPhoto?.cancel();
    pendingPhoto = null;
    activeRun?.cancel();
    activeRun = null;
    busy = false;
    eraseCanvas(photograph);
    photograph = null;
    analysis = null;
    photoSilhouette = null;
    photoReference = false;
    pendingAnalysis = null;
    if (referencePanel) {
      referencePanel.open = false;
      referencePanel.hidden = true;
      setReferenceMode(false);
    }
    referenceRecovery();
    if (referenceContinue) referenceContinue.hidden = true;
    eraseCanvas(referenceCanvas);
    eraseCanvas($('#ai-canvas'));
    eraseCanvas($('#ai-clean-canvas'));
    eraseCanvas($('#ai-preview-canvas'));
    $('#ai-photo-preview').hidden = true;
    $('#ai-photo').value = '';
    fileInfo('사진은 외부 서버로 전송하거나 저장하지 않습니다.');
    $('#ai-result').hidden = true;
    delete $('#ai-result').dataset.photoMode;
    const resultLabel = $('#ai-result .eyebrow');
    if (resultLabel) resultLabel.textContent = 'FREE AI POSE ANALYSIS · 2D';
    document.dispatchEvent(new CustomEvent('a1:analysis-cleared', {detail: {reason: typeof reason === 'string' ? reason : 'user'}}));
    $('#ai-placeholder').hidden = false;
    text($('#ai-summary'), '');
    $('#ai-metrics').replaceChildren();
    $('#ai-notes').textContent = '';
    status('사진과 분석 결과를 지웠습니다.');
    controls();
  }

  async function readPhoto(file) {
    if (!file || file.size <= 0 || file.size > 20 * 1024 * 1024) throw new Error('20MB 이하의 사진을 선택해주세요.');
    // Some mobile file providers omit MIME metadata or use a generic byte
    // type. For known raster filenames, the local decoder still verifies
    // the selected bytes locally. HEIC is accepted only if this browser can
    // actually decode it, otherwise the existing JPG/PNG guidance is shown.
    const mimeType = (file.type || '').toLowerCase();
    const genericType = mimeType === '' || mimeType === 'application/octet-stream';
    if (!mimeType.startsWith('image/') && !(genericType && /\.(?:jpe?g|png|webp|heic|heif|avif)$/i.test(file.name || ''))) throw new Error('사진 파일을 선택해주세요. JPG나 PNG를 권장합니다.');
    const url = URL.createObjectURL(file);
    const image = new Image();
    let rejectLoad, timer;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      image.onload = image.onerror = null;
      image.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
    const load = { cancel() { release(); rejectLoad?.(new Error('분석을 취소했습니다.')); } };
    pendingPhoto = load;
    controls();
    try {
      // Load events work in iPad Safari too; the URL is used only on-device.
      await new Promise((resolve, reject) => {
        rejectLoad = reject;
        image.onload = resolve;
        image.onerror = () => reject(new Error('이 사진 형식을 열 수 없습니다. JPG·PNG 또는 사진의 스크린샷을 선택해주세요.'));
        timer = setTimeout(() => reject(new Error('사진을 여는 데 시간이 오래 걸립니다. JPG·PNG 또는 사진의 스크린샷을 선택해주세요.')), 15000);
        image.src = url;
      });
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 30000000) {
        throw new Error('사진이 너무 큽니다. 사진을 줄이거나 스크린샷을 선택해주세요.');
      }
      const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    } catch (error) {
      if (error.name === 'EncodingError') throw new Error('이 사진 형식을 열 수 없습니다. JPG·PNG 또는 사진의 스크린샷을 선택해주세요.');
      throw error;
    } finally {
      release();
      if (pendingPhoto === load) pendingPhoto = null;
    }
  }

  // The official, integrity-checked model and runtime are hosted with this site.
  // No CDN, API, analytics or photo upload request is made here.
  function loadLibrary() {
    if (window.Pose) return Promise.resolve();
    if (libraryPromise) return libraryPromise;
    const script = document.createElement('script');
    script.src = new URL('pose.js', vendor).href;
    libraryPromise = timeout(new Promise((resolve, reject) => {
      script.onload = () => window.Pose ? resolve() : reject(new Error(analysisStages.library));
      script.onerror = () => reject(new Error(analysisStages.library));
      document.head.append(script);
    }), 45000, analysisStages.library).catch(error => {
      script.remove();
      libraryPromise = null;
      throw error;
    }).finally(() => { script.onload = script.onerror = null; });
    return libraryPromise;
  }

  function checkWebGL() {
    const probe = document.createElement('canvas');
    let gl;
    try { gl = probe.getContext('webgl2') || probe.getContext('webgl'); } catch { /* Unsupported or restricted graphics. */ }
    if (!gl) throw new Error('이 브라우저에서 AI 실행에 필요한 WebGL을 사용할 수 없습니다. 최신 Safari 또는 Chrome에서 다시 열어주세요.');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  function timeout(promise, milliseconds, message = 'AI 분석 시간이 길어졌습니다. 다른 앱을 닫고 페이지를 새로고침한 뒤 다시 시도해주세요.') {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), milliseconds);
    })]).finally(() => clearTimeout(timer));
  }

  function createPose({ segmentation = false } = {}) {
    const pose = new window.Pose({ locateFile: file => new URL(file, vendor).href });
    pose.setOptions({ modelComplexity: 0, smoothLandmarks: false, enableSegmentation: segmentation, minDetectionConfidence: .6, minTrackingConfidence: .6 });
    return pose;
  }

  function claimRuntime() {
    if (runtimeDrained || runtimeCleanupFailed) return null;
    let release;
    runtimeDrained = new Promise(resolve => { release = resolve; });
    return () => { runtimeDrained = null; release(); };
  }

  async function closePose(pose) {
    try { await pose.close(); }
    catch (error) {
      // A failed close cannot certify that the native resources are gone.
      runtimeCleanupFailed = true;
      throw error;
    }
  }

  function releaseAfterNativeWork(release, pose, work) {
    if (!release) return;
    const dispose = () => pose ? closePose(pose) : undefined;
    // UI cancellation is immediate. Native teardown must wait for initialize,
    // reset, or send to settle, then wait for close itself.
    const closing = work ? work.then(dispose, dispose) : dispose();
    Promise.resolve(closing).then(release, release);
  }

  function bodyLandmarks(landmarks) {
    if (!Array.isArray(landmarks) || landmarks.length < 29) return null;
    // Keep Pose indices for existing fitting math while using only the
    // shoulder-to-ankle range.
    const points = Array(29);
    for (let index = 11; index <= 28; index++) {
      const point = landmarks[index];
      if (point) points[index] = { x:point.x, y:point.y, z:point.z, visibility:point.visibility };
    }
    return points;
  }

  // Only coarse clothed silhouette widths are retained. The mask is sampled
  // below the shoulders and discarded in this callback; it never leaves the page.
  function silhouetteWidths(mask, points, source) {
    if (!mask || !points) return null;
    const shoulders = [points[11], points[12]], hips = [points[23], points[24]];
    const knees = [points[25], points[26]], ankles = [points[27], points[28]];
    if (![...shoulders, ...hips, ...knees, ...ankles].every(p =>
      p && [p.x, p.y, p.visibility].every(Number.isFinite) && p.visibility >= .65)) return null;

    const scale = Math.min(1, 192 / Math.max(source.width, source.height));
    const width = Math.round(source.width * scale), height = Math.round(source.height * scale);
    const mid = (pair, axis) => (pair[0][axis] + pair[1][axis]) / 2;
    const top = Math.ceil(Math.max(...shoulders.map(point => point.y)) * height);
    const bottom = Math.min(height, Math.ceil(Math.max(...ankles.map(point => point.y)) * height));
    const standingHeight = (mid(ankles, 'y') - mid(shoulders, 'y')) * height * 1.18;
    const shoulderSpan = Math.abs(shoulders[0].x - shoulders[1].x) * width;
    if (top < 0 || bottom - top < 30 || standingHeight < 35 || shoulderSpan < 7) return null;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = bottom - top;
    try {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(mask, 0, -top, width, height);
      const pixels = ctx.getImageData(0, 0, width, canvas.height).data;
      // MediaPipe texture output can carry mask probability as alpha or red.
      // Prefer alpha when the outer background is transparent.
      const corner = [0, width - 1, (canvas.height - 1) * width, canvas.height * width - 1];
      const channel = corner.some(index => pixels[index * 4 + 3] < 128) ? 3 : 0;
      const rowAt = (x, y) => {
        const row = Math.round(y * height) - top, center = Math.round(x * width);
        if (row < 0 || row >= canvas.height || center < 1 || center >= width - 1) return null;
        const hit = column => pixels[(row * width + column) * 4 + channel] >= 153;
        if (!hit(center)) return null;
        let left = center, right = center;
        while (left > 0 && hit(left - 1)) left--;
        while (right < width - 1 && hit(right + 1)) right++;
        if (left === 0 || right === width - 1) return null;
        return { left, right, span: right - left + 1 };
      };
      const interpolate = (a, b, axis, position) => a[axis] + (b[axis] - a[axis]) * position;
      const pairCenter = pair => ({ x: mid(pair, 'x'), y: mid(pair, 'y') });
      const samples = [-.025, 0, .025];
      const median = values => {
        if (values.length < 2) return undefined;
        values.sort((a, b) => a - b);
        const span = values[Math.floor(values.length / 2)] / standingHeight;
        return span >= .02 && span <= .65 ? Math.round(span * 1000) / 1000 : undefined;
      };
      const torso = position => {
        const a = pairCenter(shoulders), b = pairCenter(hips);
        return median(samples.flatMap(offset => {
          const fraction = position + offset;
          const row = rowAt(interpolate(a, b, 'x', fraction), interpolate(a, b, 'y', fraction));
          // Arms that merge into the silhouette can produce a false torso width.
          if (!row || row.span < shoulderSpan * .45 || row.span > shoulderSpan * 1.35) return [];
          return [row.span];
        }));
      };
      const leg = (upper, lower, position) => median(samples.flatMap(offset => {
        const fraction = position + offset;
        const rows = upper.map((point, index) =>
          rowAt(interpolate(point, lower[index], 'x', fraction),
            interpolate(point, lower[index], 'y', fraction)));
        // Two distinct foreground runs are required before naming either a leg width.
        if (rows.some(row => !row || row.span > shoulderSpan * .8)) return [];
        if (rows[0].left <= rows[1].right && rows[1].left <= rows[0].right) return [];
        return [(rows[0].span + rows[1].span) / 2];
      }));
      const widths = {
        shoulders: torso(.18),
        chest: torso(.34),
        waist: torso(.72),
        hips: torso(.96),
        thigh: leg(hips, knees, .34),
        calf: leg(knees, ankles, .38)
      };
      for (const name of Object.keys(widths)) if (widths[name] === undefined) delete widths[name];
      return Object.keys(widths).length ? Object.freeze(widths) : null;
    } catch {
      // A missing/unreadable mask cannot prevent ordinary landmark analysis.
      return null;
    } finally {
      eraseCanvas(canvas);
    }
  }

  // A separate short-lived inference for a seller photograph already loaded
  // by the fitting UI. Only coordinates leave this function.
  async function estimateGarmentPose(canvas, { signal } = {}) {
    const abortReason = () => signal.reason ?? new DOMException('Garment pose cancelled', 'AbortError');
    if (signal?.aborted) throw abortReason();
    if (!canvas || canvas.width < 2 || canvas.height < 2 || busy || runtimeDrained || runtimeCleanupFailed) return null;
    // Garment landmarks are optional: keep manual 2D placement available
    // without starting a runtime that can show a blocking WebGL error.
    try { checkWebGL(); } catch { return null; }
    let abort;
    const cancellation = new Promise((_, reject) => {
      abort = () => reject(abortReason());
      signal?.addEventListener('abort', abort, { once: true });
    });
    const wait = async (work, milliseconds) => {
      await timeout(Promise.race([work, cancellation]), milliseconds);
      if (signal?.aborted) throw abortReason();
    };
    let pose, work, release, points = null, current = true;
    try {
      await wait(loadLibrary(), 45000);
      if (busy || !(release = claimRuntime())) return null;
      pose = createPose();
      pose.onResults(result => { if (current && !signal?.aborted) points = bodyLandmarks(result.poseLandmarks); });
      work = Promise.resolve().then(() => pose.initialize());
      await wait(work, 90000);
      work = pose.send({ image: canvas });
      await wait(work, 45000);
      work = null; // Successful send settled; initiate close before returning.
      return points;
    } finally {
      current = false;
      signal?.removeEventListener('abort', abort);
      releaseAfterNativeWork(release, pose, work);
    }
  }

  window.A1GarmentPose = Object.freeze({ estimate: estimateGarmentPose });

  function croppedPhoto(source, crop) {
    const output = $('#ai-canvas');
    output.width = source.width;
    output.height = Math.max(1, source.height - crop);
    const ctx = output.getContext('2d');
    ctx.drawImage(source, 0, crop, source.width, source.height - crop, 0, 0, output.width, output.height);
    // Keep only the same face-cropped analysis image, without annotation lines,
    // for a later explicitly consented local fitting preview. Never keep a
    // second full-face original, URL, encoded image, or persistent record.
    let clean = $('#ai-clean-canvas');
    if (!clean) {
      clean = document.createElement('canvas');
      clean.id = 'ai-clean-canvas';
      clean.hidden = true;
      clean.setAttribute('aria-hidden', 'true');
      output.after(clean);
    }
    clean.width = output.width;
    clean.height = output.height;
    clean.getContext('2d').drawImage(output, 0, 0);
    delete clean.fittingLandmarks;
    return { output, clean, ctx };
  }

  function drawResult(source, review, crop) {
    const { points, sourceHeight, shoulderCrop } = review;
    const { output, clean, ctx } = croppedPhoto(source, crop);
    const projectY = point => point.y * sourceHeight - shoulderCrop - crop;
    clean.dataset.referenceMode = 'ai';
    $('#ai-result').dataset.photoMode = 'ai';
    output.setAttribute('aria-label', t('얼굴을 제외한 사진과 AI가 추정한 어깨·골반·다리 기준점'));
    // The body analyzer accepts missing optional arm/hand landmarks. Preserve
    // their array positions without inventing coordinates, so valid torso and
    // leg measurements still reach recommendations and the rigid fitting fallback.
    clean.fittingLandmarks = [11, 12, 23, 24, 25, 26, 27, 28, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].map(id => {
      const point = points[id];
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
          !Number.isFinite(point.visibility)) return null;
      const y = projectY(point);
      if (y < 0 || y >= output.height) return null;
      return {
        x: point.x * source.width,
        y,
        z: point.z,
        visibility: point.visibility
      };
    });
    ctx.strokeStyle = '#c9ff85';
    ctx.fillStyle = '#c9ff85';
    ctx.lineWidth = Math.max(3, output.width / 180);
    const connections = [[11,12],[11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28]];
    for (const [a,b] of connections) {
      ctx.beginPath();
      ctx.moveTo(points[a].x * source.width, projectY(points[a]));
      ctx.lineTo(points[b].x * source.width, projectY(points[b]));
      ctx.stroke();
    }
    for (const id of [11,12,23,24,25,26,27,28]) {
      const y = projectY(points[id]);
      if (y < 0 || y >= output.height) continue;
      ctx.beginPath();
      ctx.arc(points[id].x * source.width, y, ctx.lineWidth * 1.6, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function setReferenceMode(review) {
    referencePanel.dataset.mode = review ? 'ai-review' : 'manual';
    text(referenceSummary, review ? 'AI 분석 결과의 얼굴 제외 확인' : 'AI 분석 없이 내 사진으로 2D 미리보기');
    text(referenceDescription, review
      ? '어깨 높이부터 아래를 표시합니다. 미리보기에 얼굴이 남았다면 더 아래로 잘라낸 뒤 확인하세요. 확인 전에는 사진이나 체형 정보가 추천과 피팅에 반영되지 않습니다.'
      : 'AI 분석이 안 되거나 기다리지 않으려면 얼굴 아래로 자른 사진을 직접 사용할 수 있습니다. 체형 수치나 신체 기준점은 만들지 않습니다.');
    text(referenceCropCaption, review ? '어깨 아래에서 더 잘라낼 범위' : '사진 위쪽에서 잘라낼 범위');
    text(referenceApply, review ? '얼굴이 제외된 사진으로 분석 결과 보기' : '이 사진을 2D 미리보기에 사용');
    referenceCrop.min = review ? '0' : '5';
    referenceCrop.value = review ? '0' : '22';
    referenceConsent.checked = false;
  }

  // Wait for controls() to remove the cancel button or the open crop panel.
  // WebKit otherwise restores the upload form's position as the panel closes.
  function revealPhotoStep(step) {
    const token = revision;
    window.requestAnimationFrame?.(() => {
      if (token !== revision || !step.getClientRects().length) return;
      const review = step === referencePanel;
      if (review) {
        const bounds = form.getBoundingClientRect();
        if (!step.open || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      }
      const header = Math.max(0, $('header')?.getBoundingClientRect().bottom || 0);
      const rect = step.getBoundingClientRect();
      if (rect.top >= header && rect.bottom <= window.innerHeight) return;
      // Fit the confirmation button too when possible, keeping the crop instructions below the header.
      const offset = review ? Math.max(header, Math.min(header + 12, window.innerHeight - rect.height - 8)) : header + 12;
      window.scrollBy({ top: rect.top - offset, behavior: 'instant' });
    });
  }

  function requestAnalysisReview(source, points, result, widths) {
    const sourceHeight = source.height;
    const shoulderCrop = Math.max(0, Math.floor(Math.min(points[11].y, points[12].y) * sourceHeight));
    const cropped = document.createElement('canvas');
    cropped.width = source.width;
    cropped.height = sourceHeight - shoulderCrop;
    try {
      cropped.getContext('2d').drawImage(source, 0, shoulderCrop, source.width, cropped.height,
        0, 0, cropped.width, cropped.height);
    } catch (error) {
      eraseCanvas(cropped);
      throw error;
    }
    pendingAnalysis = { points, result, widths, sourceHeight, shoulderCrop };
    eraseCanvas(source);
    photograph = cropped;
    $('#ai-photo-preview').hidden = true;
    eraseCanvas($('#ai-preview-canvas'));
    eraseCanvas(referenceCanvas);
    setReferenceMode(true);
    referencePanel.open = true;
    renderReferenceCrop();
    status('신체 기준점을 찾았습니다. 얼굴이 제외된 미리보기를 확인하면 분석 결과를 볼 수 있습니다.');
    revealPhotoStep(referencePanel);
  }

  function completeAnalysis(source, crop) {
    const review = pendingAnalysis;
    drawResult(source, review, crop);
    analysis = review.result;
    photoSilhouette = review.widths || null;
    photoReference = false;
    renderAnalysisCopy();
    pendingAnalysis = null;
    referencePanel.open = false;
    referenceConsent.checked = false;
    eraseCanvas(referenceCanvas);
    eraseCanvas(source);
    photograph = null;
    $('#ai-result').hidden = false;
    $('#ai-placeholder').hidden = true;
    const { shoulderHipRatio, legTorsoRatio } = analysis.metrics;
    document.dispatchEvent(new CustomEvent('a1:analysis-ready', {
      detail: Object.freeze({ metrics: Object.freeze({ shoulderHipRatio, legTorsoRatio }) })
    }));
    status(analysisComplete);
    // With avatar consent the photo bridge already navigates to the fitting studio.
    if (!avatarConsent()) revealPhotoStep($('#ai-result'));
  }

  function renderReferenceCrop() {
    if (!photograph || !referenceCanvas) return;
    const crop = Math.floor(photograph.height * Number(referenceCrop.value) / 100);
    referenceCanvas.width = photograph.width;
    referenceCanvas.height = photograph.height - crop;
    referenceCanvas.getContext('2d').drawImage(photograph, 0, crop, photograph.width,
      photograph.height - crop, 0, 0, referenceCanvas.width, referenceCanvas.height);
  }

  function referenceRecovery(kind) {
    if (!referenceHelp) return;
    const category = kind === 'inference' ? 'runtime' : kind;
    text(referenceHelp, referenceAdvice[category] || '');
    referenceHelp.hidden = !referenceAdvice[category];
    if (category) referenceHelp.dataset.failure = category;
    else delete referenceHelp.dataset.failure;
  }

  function prepareReferenceOption() {
    if (referencePanel) return;
    const element = (tag, source) => {
      const item = document.createElement(tag);
      if (source) text(item, source);
      return item;
    };
    referencePanel = element('details');
    referencePanel.id = 'ai-photo-reference';
    referencePanel.className = 'ai-guide';
    referenceSummary = element('summary');
    referenceSummary.style.cursor = 'pointer'; referenceSummary.style.minHeight = '44px';
    referenceHelp = element('p'); referenceHelp.id = 'ai-reference-recovery'; referenceHelp.hidden = true;
    referenceDescription = element('p');
    const cropLabel = element('label');
    referenceCropCaption = element('span');
    referenceCrop = element('input'); referenceCrop.id = 'ai-reference-crop'; referenceCrop.type = 'range';
    referenceCrop.max = '80'; referenceCrop.step = '1';
    referenceCrop.style.width = '100%'; referenceCrop.style.minHeight = '44px';
    cropLabel.append(referenceCropCaption, referenceCrop);
    referenceCanvas = element('canvas'); referenceCanvas.id = 'ai-reference-canvas';
    eraseCanvas(referenceCanvas);
    referenceCanvas.style.display = 'block'; referenceCanvas.style.margin = '8px auto 0';
    referenceCanvas.style.maxWidth = '100%'; referenceCanvas.style.maxHeight = 'clamp(260px, 38vh, 420px)'; referenceCanvas.style.height = 'auto';
    referenceCanvas.setAttribute('role', 'img');
    referenceCanvas.setAttribute('aria-label', t('얼굴을 제외할 범위를 조절하고 미리보기를 확인해주세요.'));
    const consentLabel = element('label'); consentLabel.style.display = 'block'; consentLabel.style.margin = '16px 0';
    referenceConsent = element('input'); referenceConsent.type = 'checkbox'; referenceConsent.id = 'ai-reference-face-confirm';
    consentLabel.append(referenceConsent, element('span', '미리보기에서 얼굴이 완전히 제외된 것을 확인했습니다.'));
    referenceApply = element('button'); referenceApply.id = 'ai-reference-apply';
    referenceApply.type = 'button'; referenceApply.className = 'dark-button'; referenceApply.disabled = true;
    referenceApply.style.textWrap = 'balance'; referenceApply.style.wordBreak = 'keep-all';
    referencePanel.append(referenceSummary, referenceHelp, referenceDescription, cropLabel, referenceCanvas, consentLabel, referenceApply);
    setReferenceMode(false);
    $('#ai-clear').before(referencePanel);
    // Do not allocate a second full photo canvas during ordinary AI analysis.
    // On a failed analysis the existing recovery path opens and draws this
    // panel immediately; opening manually also makes the crop available.
    referencePanel.addEventListener('toggle', () => {
      if (referencePanel.open) {
        if (referenceCanvas.width <= 1) renderReferenceCrop();
      } else {
        referenceConsent.checked = false;
        eraseCanvas(referenceCanvas);
      }
      controls();
    });
    referenceCrop.addEventListener('input', () => { referenceConsent.checked = false; renderReferenceCrop(); controls(); });
    referenceConsent.addEventListener('change', controls);
    referenceApply.addEventListener('click', () => {
      if (!photograph || !referencePanel.open || !referenceConsent.checked) return;
      // Let the person continue locally while a model download/inference is
      // still waiting. Revision checks discard every late AI completion.
      if (busy) { revision++; activeRun?.cancel(); activeRun = null; busy = false; }
      const source = photograph, crop = Math.floor(source.height * Number(referenceCrop.value) / 100);
      if (pendingAnalysis) {
        try { completeAnalysis(source, crop); }
        catch {
          eraseCanvas($('#ai-canvas'));
          eraseCanvas($('#ai-clean-canvas'));
          $('#ai-result').hidden = true;
          delete $('#ai-result').dataset.photoMode;
          analysis = null;
          photoSilhouette = null;
          $('#ai-metrics').replaceChildren();
          referenceConsent.checked = false;
          status(analysisStages.result, true);
        }
        controls();
        return;
      }
      const { output, clean } = croppedPhoto(source, crop);
      clean.dataset.referenceMode = 'manual';
      clean.publicSample = source.publicSample === true && Number(referenceCrop.value) === sampleCrop;
      output.setAttribute('aria-label', t('얼굴을 제외한 직접 준비 사진 · AI 분석 아님'));
      analysis = null; photoSilhouette = null; photoReference = true;
      $('#ai-result').dataset.photoMode = 'manual';
      const resultLabel = $('#ai-result .eyebrow');
      if (resultLabel) resultLabel.textContent = 'LOCAL PHOTO REFERENCE · 2D';
      renderAnalysisCopy();
      $('#ai-result').hidden = false; $('#ai-placeholder').hidden = true; $('#ai-photo-preview').hidden = true;
      eraseCanvas($('#ai-preview-canvas')); eraseCanvas(referenceCanvas); eraseCanvas(source); photograph = null;
      if (!referenceContinue) {
        referenceContinue = element('button', '의류를 선택해 2D 미리보기 계속하기');
        referenceContinue.type = 'button'; referenceContinue.id = 'ai-reference-continue'; referenceContinue.className = 'dark-button';
        $('#ai-result .ai-result-copy').append(referenceContinue);
        referenceContinue.addEventListener('click', () => {
          const selected = window.A1CatalogFitting?.current();
          const search = $('#shopping-query');
          if (selected || !search) window.A1LabNavigation?.open('#lab-local-photo-fitting');
          else { search.scrollIntoView({ block: 'center' }); search.focus({ preventScroll: true }); }
        });
      }
      referenceContinue.hidden = false;
      // Manual preparation is deliberately a separate event: downstream AI
      // recommendations must not receive made-up ratios or body landmarks.
      document.dispatchEvent(new CustomEvent('a1:photo-reference-ready', { detail: Object.freeze({ mode: 'manual' }) }));
      status('사진 준비 완료 · 의류를 선택하면 이 사진 위에서 2D 미리보기를 할 수 있습니다.');
      controls();
      revealPhotoStep($('#ai-result'));
    });
  }

  async function preparePhoto(file, token, { sample = false, manual = false } = {}) {
    status('사진을 기기 안에서 준비하고 있습니다.');
    try {
      const decoded = await readPhoto(file);
      if (token !== revision) { eraseCanvas(decoded); return; }
      photograph = decoded;
      prepareReferenceOption();
      if (sample) {
        decoded.publicSample = true;
        // Also use this framing when analysis falls back to manual preview.
        referenceCrop.min = referenceCrop.value = String(sampleCrop);
      }
      const preview = $('#ai-preview-canvas');
      preview.width = decoded.width;
      preview.height = decoded.height;
      preview.getContext('2d').drawImage(decoded, 0, 0);
      $('#ai-photo-preview').hidden = false;
      $('#ai-placeholder').hidden = true;
      if (manual) fileInfo('공개 예시 사진 · AI 분석 없는 2D 시작용');
      else if (sample) fileInfo('공개 예시 사진 · AI 작동 확인용');
      else fileInfo('{name} · 사진 준비 완료', { name: file.name });
      if (manual) {
        referencePanel.hidden = false; referencePanel.open = true;
        renderReferenceCrop();
        status('공개 예시 사진을 불러왔습니다. 얼굴이 제외된 것을 확인한 뒤 2D 미리보기에 사용하세요. AI 분석은 실행하지 않았습니다.');
        controls();
        revealPhotoStep(referencePanel);
        return;
      }
      status('사진이 준비됐습니다. 무료 분석 버튼을 눌러주세요.');
      controls();
      // Older Safari has no requestSubmit. Leave the prepared photo and
      // enabled Analyze button in place instead of reporting a decode error.
      if (sample || avatarConsent()) {
        const form = $('#ai-form');
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
      }
    } catch (error) { if (token === revision) status(error.message, true); }
    controls();
  }

  $('#ai-photo').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    clear('photo-replacement');
    await preparePhoto(file, revision);
  });

  $('#ai-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (!photograph || pendingAnalysis) return;
    const source = photograph;
    const token = revision;
    const run = { work: null, current: true };
    run.cancellation = new Promise((_, reject) => {
      run.cancel = () => { run.current = false; reject(new Error('분석을 취소했습니다.')); };
    });
    // Static asset downloads may finish, but cancellation releases the UI now.
    const wait = (promise, milliseconds, message) => timeout(Promise.race([promise, run.cancellation]), milliseconds, message);
    activeRun = run;
    let pose, release, stage = 'cleanup', resultError;
    busy = true;
    referenceRecovery();
    controls();
    try {
      if (runtimeDrained) {
        status('이전 AI 실행기를 정리하고 있습니다. 오래 걸리면 페이지를 새로고침한 뒤 다시 분석해주세요.');
        await wait(runtimeDrained, runtimeDrainLimit, analysisStages.cleanup);
      }
      if (!run.current || token !== revision) return;
      release = claimRuntime();
      if (!release) throw new Error(analysisStages.cleanup);
      stage = 'capability';
      checkWebGL();
      stage = 'library';
      if (!advisor?.analyzePose) throw new Error('AI 분석 실행 파일을 불러오지 못했습니다. 페이지를 새로고침해주세요.');
      status('무료 AI 모델을 불러오는 중입니다. 첫 실행에는 시간이 걸릴 수 있어요.');
      await Promise.race([loadLibrary(), run.cancellation]);
      if (token !== revision) return;
      let points, widths, withoutOutline = false, rejectedSend = false;
      const infer = async segmentation => {
        stage = 'runtime';
        const operation = (callback, milliseconds, trackSend = false) => {
          // Track real failures separately from cancellation/deadlines. A
          // timeout may leave native work alive; never start a second graph
          // while the first one is still running.
          run.work = Promise.resolve().then(callback).catch(error => {
            if (trackSend) rejectedSend = true;
            throw error;
          });
          return wait(run.work, milliseconds, analysisStages[stage]);
        };
        pose = createPose({ segmentation });
        const current = pose;
        current.onResults(result => {
          if (token !== revision || current !== pose) return;
          points = bodyLandmarks(result.poseLandmarks);
          if (segmentation) widths = silhouetteWidths(result.segmentationMask, points, source);
        });
        await operation(() => {
          if (!run.current || token !== revision) throw new Error('분석을 취소했습니다.');
          if (segmentation) status('AI 모델과 기기 실행기를 준비하고 있습니다.');
          return current.initialize();
        }, 90000);
        if (token !== revision) return;
        stage = 'inference';
        if (segmentation) status('AI가 사진 속 어깨·골반·다리 기준점을 찾고 있습니다.');
        await operation(() => current.reset(), 10000);
        if (token !== revision) return;
        await operation(() => current.send({ image: source }), 45000, segmentation);
      };
      try {
        await infer(true);
      } catch (error) {
        if (token !== revision || !rejectedSend) throw error;
        const failed = pose;
        pose = null;
        if (failed) {
          run.work = Promise.resolve().then(() => closePose(failed));
          await wait(run.work, 5000, analysisStages[stage]);
        }
        if (token !== revision) return;
        points = widths = null;
        withoutOutline = true;
        status('옷 윤곽 없이 같은 사진의 신체 기준점을 다시 찾습니다.');
        await infer(false);
      }
      if (token !== revision) return;
      stage = 'result';
      const result = advisor.analyzePose(points, source.width, source.height);
      if (!result.ok) { resultError = result.error; throw new Error(resultError); }
      // Do not expose the photo, body landmarks or ratios to fitting and
      // recommendations until the user confirms the adjustable face crop.
      requestAnalysisReview(source, points,
        withoutOutline || !widths ? { ...result, withoutOutline: true } : result, widths);
    } catch (error) {
      if (token === revision) {
        eraseCanvas($('#ai-clean-canvas'));
        eraseCanvas($('#ai-canvas'));
        $('#ai-result').hidden = true;
        delete $('#ai-result').dataset.photoMode;
        analysis = null;
        photoSilhouette = null;
        $('#ai-metrics').replaceChildren();
        const message = stage === 'capability' ? error.message : resultError || analysisStages[stage];
        status(message || analysisStages.inference, true);
        referenceRecovery(resultError ? 'quality' : stage);
        if (photograph && referencePanel) {
          referencePanel.open = true;
          renderReferenceCrop();
          revealPhotoStep(referencePanel);
        }
      }
    } finally {
      run.current = false;
      releaseAfterNativeWork(release, pose, run.work);
      if (activeRun === run) {
        activeRun = null;
        busy = false;
        controls();
      }
    }
  });

  document.addEventListener('a1:policy-ready', event => { freeBeta = event.detail.freeBetaMode === true; });
  document.addEventListener('a1:public-local-ready', () => {
    if (!window.A1PublicLocal || !analysis || $('#ai-result').hidden || statusSource !== analysisComplete) return;
    status(analysisComplete);
    renderAnalysisCopy();
  });
  document.addEventListener('a1:language-changed', () => {
    // Language selection never re-runs inference, clears a photo, or sends data.
    status(statusSource, statusError);
    fileInfo(fileSource, fileParams);
    controls();
    renderAnalysisCopy();
  });
  $('#ai-clear').addEventListener('click', clear);
  // The lab can hold clothes and filters even when no photo has been chosen.
  form.addEventListener('a1:clear-all', () => clear('all'));
  window.addEventListener('pagehide', () => clear('pagehide'));
})();
