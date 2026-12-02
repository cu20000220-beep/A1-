/* Home presentation only. Existing recommendation, consent and fitting engines
   keep ownership of their state and trusted user actions. */
'use strict';
(() => {
  if (!document.body.classList.contains('a1-harmonized')) return;
  const I = window.A1I18n;
  I?.register({
    'A1 FASHION — 내게 맞는 옷을 찾다': 'A1 FASHION — Find your kind of clothing',
    '본문으로 건너뛰기': 'Skip to main content',
    'A1 FASHION · 무료 베타 · 나를 위한 옷 찾기': 'A1 FASHION · FREE BETA · Clothing chosen for you',
    '옷은 많아도,': 'So many clothes.',
    '내게 맞는 옷은 따로.': 'Find your kind.',
    '여러 판매처의 옷을 내 취향과 체형에 맞춰 살펴보세요. A1은 옷을 직접 판매하지 않아요. 구매는 원래 판매처에서 진행합니다.': 'Explore clothing from different retailers with your style and proportions in mind. A1 helps you choose; purchases take place with the original retailer.',
    '내 스타일로 옷 찾기': 'Find my style',
    '내 사진으로 시작하기': 'Start with my photo',
    '가상 피팅 스튜디오 열기': 'Open the fitting studio',
    '사진 없이도 시작할 수 있어요. 가격 조건은 원할 때만 추가하세요.': 'Start without a photo. Add a budget only when you want one.',
    'A1 스타일 연구를 위한 가상 모델': 'Fictional model for an A1 style study',
    '가상 모델 연구 이미지 · 판매 상품의 피팅 결과 아님': 'Fictional model study · not a retailer-product fitting result',
    'A1 이용 흐름': 'How to use A1',
    '취향으로 찾기': 'Find your style',
    '색상·핏·용도와 추천 이유를 함께 살펴봐요.': 'Explore colors, fits, occasions and the reasons behind each suggestion.',
    '내 비율 더하기': 'Add your proportions',
    '원할 때 사진을 분석하고, 체형을 추천에 반영해요.': 'Optionally analyze a photo and use your proportions in recommendations.',
    '같은 옷으로 이어가기': 'Keep the same garment',
    '피팅 가능한 상품을 입혀 보고 원래 판매처로 이동해요.': 'Try eligible items and continue to the original product page.',
    '내 취향에서 시작하는 옷 찾기': 'Find clothing your way',
    '품목·색상·핏을 알려주세요. 사진과 예산은 선택사항입니다.': 'Tell us the item, color and fit. A photo and budget are optional.',
    '예: 남성 검정 와이드 슬랙스 출근용': 'e.g. men black wide slacks for work',
    '검정 슬랙스': 'Black slacks',
    '핏·용도·사이즈 등 조건 더 고르기': 'More fit, occasion and size options',
    '최대 예산(원) · 선택': 'Maximum budget (KRW) · optional',
    '어떤 옷이 좋을지 함께 정해볼까요?': 'Need help deciding what to look for?',
    '다른 판매처에서도 찾아보기': 'Explore more retailers',
    '글로벌 쇼핑 둘러보기': 'Explore global shopping',
    '상품 자료 제공 안내': 'Providing product data',
    '계정과 추가 서비스 안내': 'Accounts and additional services',
    '옷 찾기와 사진 분석은 위에서 바로 이용할 수 있어요. 계정과 별도 서비스의 이용 범위는 여기에서 확인하세요.': 'Use clothing search and photo analysis above. Find account information and the scope of additional services here.',
    '다음 옷은,': 'Your next outfit.',
    '조금 더 나답게.': 'A little more you.',
    '원하는 옷 찾아보기': 'Find clothing I like',
    '의류 구매는 각 판매처에서 진행합니다.': 'Clothing purchases take place with each retailer.'
  });

  // Keep older #membership/#premium links usable after moving their original
  // DOM into a disclosure. This reveals presentation only, never a feature
  // permission, photo consent, hidden result or server capability.
  function reveal(hash) {
    if (!hash || hash === '#') return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    let parent = target.parentElement;
    while (parent) {
      if (parent.tagName === 'DETAILS') parent.open = true;
      parent = parent.parentElement;
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const target = new URL(link.href, location.href);
    const isHome = path => path === '/' || path.endsWith('/index.html');
    if (target.origin === location.origin &&
      (target.pathname === location.pathname || isHome(target.pathname) && isHome(location.pathname))) {
      reveal(target.hash);
    }
  });
  window.addEventListener('hashchange', () => reveal(location.hash));
  reveal(location.hash);
  I?.refresh();
})();
