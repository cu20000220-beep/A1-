/* Presentation follows the server policy. This script never grants API access. */
'use strict';
(() => {
  if (window.A1Preview) return;
  const I = window.A1I18n;
  I.register({ '찜을 저장하려면 무료 회원으로 로그인해주세요.': 'Sign in for free to save favorites.', '무료 베타 이용 중': 'Free beta active', '검증된 상품·가격·할인 정보는 준비 중입니다.': 'Verified products, prices and discounts are being prepared.' });
  const copies = {
    style: ['무료 베타 스타일 예시', 'FREE BETA / STYLE EXAMPLES'],
    search: ['무료 베타 맞춤 검색', 'Free beta personalized searches'],
    analysis: ['사진 속 비율을 기기 안에서 무료로 분석하고, 원하는 경우 의류 추천과 공식 판매처 검색으로 이어가세요.', 'Analyze photo proportions on your device for free, then explore clothing recommendations and official retailer searches.'],
    beta: ['무료 베타 이용 중', 'Free beta active'],
    scope: ['무료 베타에서 사진 분석, 의류 추천, DEMO 상담, 공식 판매처 검색을 이용할 수 있습니다. 계정에 저장하려면 무료로 로그인하세요.', 'The free beta includes photo analysis, clothing recommendations, demo advice and official retailer searches. Sign in for free to save to your account.'],
    billing: ['현재 결제·자동 청구는 없습니다. 실제 GPT 호출, 자동 상품 수집, 프로모션 이메일·SMS 발송은 비활성입니다.', 'No payments or automatic charges. Live GPT calls, automated catalog collection and promotional email or SMS delivery are disabled.'],
    available: ['무료 베타에서 체형과 취향에 맞는 옷을 찾아보세요.', 'Find clothes for your proportions and preferences in the free beta.'],
    server: ['무료 베타의 서버 스타일 제안', 'Server style suggestions in the free beta'],
    saving: ['계정에 저장하려면 무료 회원으로 로그인해주세요. 기존 구독 기록은 변경하지 않습니다.', 'Sign in for free to save to your account. Existing subscription records are unchanged.'],
    compare: ['가격 비교 · 검증 자료 준비 중', 'Price comparison · verified data being prepared'],
    comparisonNote: ['검증된 실제 상품·가격·할인 정보는 준비 중입니다. 실제 최저가나 할인율을 만들어 표시하지 않습니다.', 'Verified products, prices and discounts are being prepared. No real lowest prices or discounts are invented.']
  };
  for (const pair of Object.values(copies)) I.register({ [pair[0]]: pair[1] });
  function set(selector, key) {
    document.querySelectorAll(selector).forEach(el => I.setText(el, copies[key][0]));
  }
  function apply() {
    set('#premium>.section-heading .eyebrow', 'style');
    set('#ai-shopping .small-note,.global-results-heading', 'search');
    if (!document.querySelector('#ai-analyze-fit')) set('.ai-intro', 'analysis');
    set('.global-results-heading+.global-note', 'scope');
    set('[data-panel=watchlist]>.global-note', 'saving');
    set('[data-panel=comparison] .eyebrow,[data-panel=alerts]>.eyebrow', 'beta');
    const external = document.querySelector('#stylist-external-consent');
    if (external) { external.checked = false; external.disabled = true; }
    document.querySelectorAll('#preferences-form [name=emailEnabled],#preferences-form [name=smsEnabled],#preferences-form [name=phone]').forEach(el => { el.disabled = true; });
    set('[data-beta-notice] .beta-notice-title,.membership-pending,.global-plans button,.plan-pending,.plan-price,.global-plans article>p,#premium-badge', 'beta');
    set('[data-beta-notice] p:nth-child(2),.membership-intro', 'scope');
    set('[data-beta-notice] p:nth-child(3),.membership-scope', 'billing');
    set('#membership-title,.intro p', 'available');
    set('.premium-lock h3', 'server');
    set('.membership-plan .plan-note,.global-plans+.global-note,.account-member-info p', 'saving');
    set('.account-member-info strong', 'beta');
    set('.membership-plan .plan-price,.membership-plan .plan-pending', 'beta');
    set('#premium-results .catalog-note:last-child', 'comparisonNote');
    set('[data-panel="comparison"] .global-pill,[data-panel="comparison"] .global-note', 'comparisonNote');
    set('#comparison-form [name="productId"] option[value="demo-tee"]', 'compare');
    const intents = document.querySelectorAll('#stylist-form [name="intent"] option');
    const labels = [['무료 기기 내 스타일 상담', 'Free on-device style advice'], ['가격 비교 · 자료 준비 중', 'Price comparison · data being prepared'], ['할인 정보 · 자료 준비 중', 'Discounts · data being prepared']];
    intents.forEach((el, i) => { I.register({ [labels[i][0]]: labels[i][1] }); I.setText(el, labels[i][0]); });
    // Option values stay canonical; only their visible labels change.
    I.refresh();
  }
  // Where the public bootstrap is present it already checks the exact URL,
  // content type, flags and deadline. Avoid a competing cookie-bearing GET.
  // The event is a notification only. Read the validated state, never detail.
  if (location.origin === 'https://a1fashion.pages.dev' &&
      document.querySelector('script[src="assets/public-beta-bootstrap.js"]')) {
    function showPolicy() {
      if (window.A1PublicLocal?.mode !== 'server-public-local') return;
      document.removeEventListener('a1:public-local-ready', showPolicy);
      const freeBetaMode = window.A1PublicBeta?.mode === 'server-free-beta-local';
      if (freeBetaMode) apply();
      document.dispatchEvent(new CustomEvent('a1:policy-ready', { detail: { freeBetaMode } }));
    }
    document.addEventListener('a1:public-local-ready', showPolicy);
    showPolicy();
    return;
  }
  fetch('api/policy', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(async response => { if (!response.ok) return; const policy = await response.json();
      if (policy.freeBetaMode === true) apply();
      document.dispatchEvent(new CustomEvent('a1:policy-ready', { detail: { freeBetaMode: policy.freeBetaMode === true } }));
    }).catch(() => { /* Fail closed: retain the normal subscription presentation. */ });
})();
