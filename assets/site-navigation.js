/* Shared public navigation. Only the existing language preference is persisted. */
'use strict';
(() => {
  const I = window.A1I18n;
  if (!I) return;
  const harmonized = document.body.classList.contains('a1-harmonized');
  I.register({
    '주요 서비스': 'Main services',
    '홈': 'HOME',
    '옷 찾기': 'FIND CLOTHES',
    '사진·피팅': 'PHOTO & FITTING',
    '스타일 상담': 'STYLE ADVICE',
    '무료 베타 · 이용 및 개인정보 안내': 'FREE BETA · Service & privacy details',
    '개발 미리보기 · 이용 및 개인정보 안내': 'DEVELOPMENT PREVIEW · Service & privacy details',
    '무료 스타일 상담':'FREE STYLE ADVICE',
    '미리보기에서 사진 분석, 의류 추천, 규칙 기반 스타일 상담을 기기 안에서 이용할 수 있습니다.':'In this preview you can use photo analysis, clothing recommendations and rule-based style advice on your device.',
    '상품 출처와 가격 확인 시각을 표시합니다. 원본 이미지는 이용이 승인된 경우에만 표시합니다.':'Product cards show the source and when the price was checked. Original product images are shown only with permission.',
    '미리보기: 회원·DB·서버 API는 격리돼 있으며 검색·규칙 상담은 브라우저 안에서 작동합니다.':'Preview: accounts, databases and server APIs are isolated; searches and rule-based advice run in your browser.',
    'AI 스타일 스튜디오': 'AI STYLE STUDIO',
    '스타일·피팅': 'STYLE & FITTING',
    '글로벌 쇼핑': 'GLOBAL SHOPPING',
    'AI 스타일리스트': 'AI STYLIST',
    '가격 비교': 'PRICE COMPARISON',
    '멤버십': 'MEMBERSHIP',
    '내 계정': 'MY ACCOUNT',
    'A1 AI 스타일 상담 · 현재 모의 운영': 'A1 AI style consultation · currently simulated',
    'AI 가격 비교 상담 · 현재 모의 운영': 'AI price comparison consultation · currently simulated',
    '미리보기: 회원가입·로그인·구독·AI 상담은 연결하지 않았습니다. 화면과 무료 사진 분석을 확인하세요.': 'Preview: registration, sign-in, subscriptions and AI consultation are disconnected. You can explore the pages and free photo analysis.',
    'A1 FASHION · 무료 베타': 'A1 FASHION · FREE BETA',
    '무료 베타에서 사진 분석, 의류 추천 및 공식 판매처 검색을 이용할 수 있습니다.': 'The free beta includes photo analysis, clothing recommendations and official retailer searches.',
    '계정에 저장하려면 무료로 로그인하세요. 구독 가입과 자동 결제는 제공하지 않습니다.': 'Sign in for free to save to your account. Paid subscription enrollment and automatic billing are unavailable.'
  });
  const links = harmonized ? [
    ['clothes', '옷 찾기', 'index.html#shopping-search'],
    ['fitting', '사진·피팅', 'index.html#main-fitting-studio'],
    ['stylist', '스타일 상담', 'stylist.html']
  ] : [
    ['home', '홈', 'index.html'],
    ['clothes', '옷 찾기', 'index.html#shopping-search'],
    ['fitting', '스타일·피팅', 'index.html#main-fitting-studio'],
    ['studio', 'AI 스타일 스튜디오', 'index.html#ai-studio'],
    ['shopping', '글로벌 쇼핑', 'global.html#shopping'],
    ['stylist', 'AI 스타일리스트', 'stylist.html'],
    ['comparison', '가격 비교', 'global.html#comparison'],
    ['membership', '멤버십', 'global.html#membership'],
    ['account', '내 계정', 'account.html']
  ];
  const update = () => {
    for (const link of document.querySelectorAll('[data-site-navigation] a')) {
      const target = new URL(link.href), here = new URL(location.href);
      const samePage = target.pathname === here.pathname || (target.pathname.endsWith('/index.html') && here.pathname.endsWith('/'));
      const fittingSection = harmonized && link.dataset.siteLink === 'fitting' &&
        ['#ai-studio', '#studio-3d-panel', '#main-fitting-lab'].includes(here.hash);
      const current = samePage && (fittingSection || (target.hash ? target.hash === here.hash : !here.hash));
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  };
  for (const mount of document.querySelectorAll('[data-site-navigation]')) {
    if (mount.childElementCount) continue;
    for (const [name, label, href] of links) {
      const link = document.createElement('a');
      link.href = document.querySelector('#main-fitting-studio') && href.startsWith('index.html#') ? href.slice('index.html'.length) : href;
      link.dataset.siteLink = name;
      I.setText(link,!harmonized&&window.A1Preview&&name==='stylist'?'무료 스타일 상담':label); mount.append(link);
      link.addEventListener('click', event => {
        const target = new URL(link.href);
        if (target.pathname !== location.pathname || !target.pathname.endsWith('/global.html') || !target.hash) return;
        const button = document.querySelector(`[data-tab="${target.hash.slice(1)}"]`);
        if (button) { event.preventDefault(); button.click(); update(); }
      });
    }
  }
  const navigation = document.querySelector('[data-site-navigation]');
  if (navigation && !document.querySelector('[data-beta-notice]')) {
    const notice = document.createElement(harmonized ? 'details' : 'section');
    notice.className = 'beta-notice'; notice.dataset.betaNotice = '';
    // Keep the original three paragraph positions inside the content wrapper.
    // Existing free-beta and preview policy scripts update those exact nodes.
    let content = notice;
    if (harmonized) {
      const summary = document.createElement('summary');
      I.setText(summary, window.A1Preview ? '개발 미리보기 · 이용 및 개인정보 안내' : '무료 베타 · 이용 및 개인정보 안내');
      content = document.createElement('div'); content.className = 'beta-notice-content';
      notice.append(summary, content);
    }
    const title = document.createElement('p'); title.className = 'beta-notice-title';
    I.setText(title, 'A1 FASHION · 무료 베타');
    const available = document.createElement('p');
    I.setText(available,window.A1Preview?'미리보기에서 사진 분석, 의류 추천, 규칙 기반 스타일 상담을 기기 안에서 이용할 수 있습니다.':'무료 베타에서 사진 분석, 의류 추천 및 공식 판매처 검색을 이용할 수 있습니다.');
    const planned = document.createElement('p');
    I.setText(planned,window.A1Preview?'상품 출처와 가격 확인 시각을 표시합니다. 원본 이미지는 이용이 승인된 경우에만 표시합니다.':'계정에 저장하려면 무료로 로그인하세요. 구독 가입과 자동 결제는 제공하지 않습니다.');
    content.append(title, available, planned);
    navigation.insertAdjacentElement('afterend', notice);
  }
  if (location.hostname.toLowerCase().replace(/\.$/, '').endsWith('.a1fashion.pages.dev')) {
    const mount = document.querySelector('[data-site-navigation]');
    if (mount && !document.querySelector('[data-preview-notice]')) {
      const notice = document.createElement('p');
      notice.className = 'preview-notice'; notice.dataset.previewNotice = '';
      I.setText(notice,'미리보기: 회원·DB·서버 API는 격리돼 있으며 검색·규칙 상담은 브라우저 안에서 작동합니다.');
      const content = harmonized && document.querySelector('[data-beta-notice] .beta-notice-content');
      if (content) content.append(notice);
      else mount.insertAdjacentElement('afterend', notice);
    }
  }
  window.addEventListener('hashchange', update);
  update(); I.refresh();
})();
