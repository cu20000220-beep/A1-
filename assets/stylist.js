'use strict';
(() => {
  const previewExperience = window.A1Preview;
  // Free advice is an on-device capability, independent of server sessions.
  // Never change account/policy globals or call an external model from this page.
  const local = previewExperience || window.A1LocalFashionCore?.create({I:window.A1I18n,scope:'public-beta'});
  let previewCatalogError=false,previewCatalogTimer;
  let previewAnswer = null, previewCatalog={version:1,generatedAt:null,products:[]};
  const Catalog=window.A1ProductCatalog,Query=window.A1ShoppingQuery,OfferComparison=window.A1OfferComparison;
  const $ = selector => document.querySelector(selector);
  const I = window.A1I18n;
  I.register({'현재 조건에 맞는 승인 피드 상품은 없습니다. 공식페이지 확인 후보는 별도로 표시합니다.':'No approved feed products match these conditions. Official-page candidates are shown separately.',
    '요청한 품목은 현재 검색에서 구분할 수 없습니다. 다른 품목으로 바꾸어 추천하지 않았습니다.':'This clothing type is not supported by the current search. No different type has been recommended instead.',
    '브랜드 조건은 현재 자동으로 구분하지 않습니다. 브랜드가 다른 상품을 대신 추천하지 않았습니다.':'Brand filters are not supported yet. No other brand has been recommended instead.',
    '바꿀 색상을 하나만 골라 주세요.':'Choose one replacement color.',
    '요청에 따라 상품을 추천하지 않았습니다.':'No products were recommended, as requested.',
    '착용감 선호':'Comfort preference','편안함':'Comfort','신축성':'Stretch','통기성':'Breathability','움직임의 편안함':'Ease of movement',
    '판매처가 공개한 근거를 우선합니다. 실제 착용감은 확인할 수 없습니다.':'We prioritize published seller evidence. Actual comfort cannot be verified.',
    '서버 DEMO 상담 후 공개 상품 자료를 별도로 표시합니다. 실시간 상품 검증이나 AI 착용 결과가 아닙니다.':'Public product observations are shown separately after server DEMO advice. They are not live product verification or AI try-on results.'});
  const t = (source, values) => I.t(source, values);
  const tx = (element, source, values) => I.setText(typeof element === 'string' ? $(element) : element, source, values);
  const form = $('#stylist-form'), chat = $('#stylist-chat');
  const merchants = new Set(['www.coupang.com','search.shopping.naver.com','www.ebay.com','www.ebay.co.uk','www.ebay.de','www.amazon.com','www.amazon.co.jp','www.amazon.co.uk','www.amazon.de','search.rakuten.co.jp','www.zalando.de']);
  const currencies = new Set(['KRW','USD','EUR','GBP','JPY']);
  const conversations = [], pending = new Set(), discoveryViews = new Set(), publicDiscoveryPending = new Map();
  // Preview needs are bounded parser fields in page memory, never raw history
  // concatenated into search terms. Only real control edits replace a prior turn.
  const previewControlEdits = new Set();
  const seenProductUrls = new Set();
  let previewNeeds = null, clarificationNeeds = null, latestDiscovery = null, explanationTurn = [];
  let generation = 0, busy = false, configuration = { mode: 'DEMO', liveEnabled: false }, accessUntil = 0, expiryTimer;
  const node = (tag, text, className) => { const element = document.createElement(tag); if (text !== undefined) element.textContent = text; if (className) element.className = className; return element; };
  const finitePrice = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const money = (value, currency) => finitePrice(value) && currencies.has(currency) ? new Intl.NumberFormat(I.locale, {style:'currency',currency,currencyDisplay:'code',maximumFractionDigits:['KRW','JPY'].includes(currency)?0:2}).format(value) : t('미확인');
  const time = value => Number.isSafeInteger(value) && value > 0 ? new Intl.DateTimeFormat(I.locale,{dateStyle:'medium',timeStyle:'short'}).format(value) : t('미확인');
  function safeLink(value, label) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !(merchants.has(url.hostname) || merchants.has('www.' + url.hostname))) return null;
      const link = node('a', label); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
    } catch { return null; }
  }
  function status(source, error = false, values) { tx('#stylist-status', source, values); $('#stylist-status').classList.toggle('is-error', error); }
  function setBusy(value) { busy = value; $('#stylist-send').disabled = value; if(latestDiscovery?.moreButton)latestDiscovery.moreButton.disabled=value; form.setAttribute('aria-busy', String(value)); }
  function ratioInputs() { for (const name of ['shoulderHipRatio','legTorsoRatio']) form.elements[name].disabled = !$('#stylist-analysis-consent').checked; }
  function readiness() {
    tx('#stylist-config', local ? '무료 기기 내 스타일 상담 · 입력은 이 화면에서만 처리합니다. 규칙 기반 안내이며 실제 GPT를 호출하지 않습니다.' : configuration.liveEnabled === true && configuration.mode === 'LIVE'
      ? 'GPT 상담이 활성화되어 있습니다. 외부 AI 전송에 동의한 경우에만 호출합니다.'
      : configuration.mode === 'UNAVAILABLE' ? '상담 연결을 준비 중입니다. 기존 무료 사진 분석과 회원 기능은 계속 이용할 수 있습니다.'
      : 'DEMO 모의 상담 · 실제 GPT를 호출하지 않습니다. 실제 상품이 확인되지 않으면 상품·가격을 생성하지 않습니다.');
  }
  function welcome() {
    const block = node('div', undefined, 'stylist-welcome'); block.id = 'stylist-welcome';
    block.append(node('span', 'A1 / STYLE STARTS WITH YOU'));
    const title = node('h3'); tx(title, '오늘은 어떤 옷을 입고 싶으세요?');
    const copy = node('p'); tx(copy, '상황·스타일·예산을 알려주세요. 요청 전에는 상품을 표시하지 않으며, 조건에 맞는 자료가 없으면 먼저 알려드립니다.');
    block.append(title, copy); chat.replaceChildren(block);
  }
  function clearDiscovery(){
    generation++;
    for(const view of discoveryViews){view.dispose();view.target.remove();}
    discoveryViews.clear();publicDiscoveryPending.clear();latestDiscovery=null;
    for(const prior of explanationTurn)prior.remove();
    explanationTurn=[];
    previewAnswer=null;previewNeeds=null;clarificationNeeds=null;previewControlEdits.clear();seenProductUrls.clear();
    clearTimeout(previewCatalogTimer);previewCatalogTimer=undefined;
  }
  function clearConversation({resetProfile = false, clearMetrics = true} = {}) {
    clearDiscovery();
    clearTimeout(expiryTimer); expiryTimer = undefined; accessUntil = 0;
    for (const controller of pending) controller.abort();
    pending.clear(); conversations.length = 0; setBusy(false);
    if (resetProfile) form.reset();
    $('#stylist-message').value = '';
    $('#stylist-external-consent').checked = false;
    $('#stylist-analysis-consent').checked = false;
    ratioInputs();
    if (clearMetrics) { form.elements.shoulderHipRatio.value = ''; form.elements.legTorsoRatio.value = ''; $('#stylist-analysis-imported').hidden = true; }
    welcome();
  }
  function expireConversation() {
    clearConversation();
    status('구독 확인 기간이 끝나 이전 상담을 지웠습니다. 상담을 다시 요청해 권한을 확인해주세요.', true);
  }
  function protectResponse(result) {
    if (local && result.previewLocal === true) return;
    if (result.freeBetaMode === true && result.mode === 'DEMO') {
      clearTimeout(expiryTimer); expiryTimer = undefined; accessUntil = 0;
      return;
    }
    if (!Number.isSafeInteger(result.accessUntil) || result.accessUntil <= Date.now()) {
      const error = new Error('expired-response'); error.status = 403; throw error;
    }
    accessUntil = Math.min(accessUntil || result.accessUntil, result.accessUntil);
    if (accessUntil <= Date.now()) { const error = new Error('expired-response'); error.status = 403; throw error; }
    clearTimeout(expiryTimer);
    const check = () => {
      if (accessUntil <= Date.now()) expireConversation();
      else expiryTimer = setTimeout(check, Math.min(accessUntil - Date.now(), 2147483647));
    };
    expiryTimer = setTimeout(check, Math.min(accessUntil - Date.now(), 2147483647));
  }
  function refreshPrivateContext() {
    if (local) return;
    if (accessUntil && accessUntil <= Date.now()) { expireConversation(); return; }
    // No internal identity is exposed to the browser. Returning to a paid
    // conversation starts fresh so a different/revoked session cannot inherit it.
    if (conversations.length || busy) {
      clearConversation();
      status('상담을 다시 요청해 현재 계정과 구독 권한을 확인해주세요. 이전 대화는 지웠습니다.');
    }
  }
  const comfortLabels=Object.freeze({general:'편안함',stretch:'신축성',breathable:'통기성',active:'움직임의 편안함'});
  function requestedComfort(message) {
    const text=message.normalize('NFKC');
    if(/신축성(?:이|은)?\s*(?:좋|있)|스트레치\s*원단|\b(?:stretchy|stretch fabric)\b/i.test(text))return 'stretch';
    if(/통기성(?:이|은)?\s*(?:좋|있)|\bbreathable\b/i.test(text))return 'breathable';
    if(/움직이기\s*편|움직임(?:이|은)?\s*자유|활동하기\s*편|활동성(?:이|은)?\s*좋|\b(?:ease of movement|easy to move in)\b/i.test(text))return 'active';
    if(/(?:^|[^가-힣])편(?:한|하게|안한)(?=$|[^가-힣])|\b(?:comfortable|comfort)\b/i.test(text))return 'general';
    return null;
  }
  function resolvePreviewNeeds(request, { refinement = false } = {}) {
    const parsed=Query.parse(request.message),prefs=request.preferences||{},changed=new Set(request.previewControlEdits||[]);
    // As on the home form, a named garment starts its own request. Only
    // modifier-only replies and same-garment replacements inherit spoken filters.
    // Form preferences remain deliberate settings even after their edit flag
    // has been consumed by a previous successful recommendation.
    const previous=request.previewPreviousNeeds;
    const namedGarment=parsed.type!=='clothing'||parsed.category!=='all';
    const differentGarment=parsed.type!=='clothing'&&parsed.type!==previous?.type
      ||parsed.category!=='all'&&parsed.category!==previous?.category;
    const fresh=!previous||namedGarment&&(!refinement||differentGarment);
    const conditions={...(fresh?Query.parse('의류'):previous)};
    for(const key of ['gender','style','category','currency','budget'])if(fresh||changed.has(key)){
      const value=prefs[key];if(value!==undefined)conditions[key]=value;
    }
    if(changed.has('category')&&conditions.type!=='clothing'&&Query.parse(Query.term(conditions,'ko')).category!==conditions.category){
      conditions.type='clothing';delete conditions.comfort;
    }
    // A currency edit uses the amount shown alongside it; no exchange rate is
    // inferred for a budget inherited from a different currency.
    if(changed.has('currency'))conditions.budget=prefs.budget??null;
    // A missing-garment clarification is not an accepted search. Carry only
    // validated modifiers to the next compatible garment; new values win.
    if(fresh&&namedGarment){
      if(request.previewClarificationNeeds?.color)conditions.color=request.previewClarificationNeeds.color;
      if(request.previewClarificationNeeds?.size)conditions.size=request.previewClarificationNeeds.size;
      if(request.previewClarificationNeeds?.sleeve&&['tops','outerwear','dresses'].includes(parsed.category))conditions.sleeve=request.previewClarificationNeeds.sleeve;
    }
    if(parsed.type!=='clothing'){
      if(parsed.type!==conditions.type)delete conditions.comfort;
      conditions.type=parsed.type;conditions.category=parsed.category;
    }
    if(['bottoms','accessories'].includes(conditions.category)&&parsed.sleeve==='any')conditions.sleeve='any';
    for(const [key,empty]of [['color','any'],['sleeve','any'],['fit','any'],['purpose','any'],['style','all'],['season','any']])if(parsed[key]!==empty)conditions[key]=parsed[key];
    if(parsed.purpose!=='any')conditions.occasion=parsed.occasion;
    if(parsed.gender!=='all'||/공용|유니섹스|전체\s*(?:컬렉션|성별)|\bunisex\b|\ball\s+(?:genders|collections)\b/i.test(request.message))conditions.gender=parsed.gender;
    // Comfort is a ranking preference, never a substitute for a named cut.
    const comfort=requestedComfort(request.message);
    if(comfort&&(comfort!=='general'||!conditions.comfort))conditions.comfort=comfort;
    if(parsed.size)conditions.size=parsed.size;
    if(parsed.budget!==null){if(prefs.currency&&prefs.currency!=='KRW')throw Error('currency');conditions.budget=parsed.budget;conditions.currency='KRW';}
    Query.term(conditions,'ko');return conditions;
  }
  function previewClarification(error) {
    if(error.message==='ambiguous_color')return '바꿀 색상을 하나만 골라 주세요.';
    if(error.message==='unsupported_sleeve')return '긴팔 또는 반팔 중 하나를 골라 주세요.';
    if(error.message==='unsupported_type')return '요청한 품목은 현재 검색에서 구분할 수 없습니다. 다른 품목으로 바꾸어 추천하지 않았습니다.';
    if(error.message==='unsupported_brand')return '브랜드 조건은 현재 자동으로 구분하지 않습니다. 브랜드가 다른 상품을 대신 추천하지 않았습니다.';
    if(error.message==='recommendation_declined')return '요청에 따라 상품을 추천하지 않았습니다.';
    return error.message==='unsupported_color'?'지금은 검정·네이비·파랑·흰색·베이지·회색 조건을 구분할 수 있습니다. 다른 색을 임의의 상품으로 바꾸지 않았습니다.':error.message==='unsupported_season'?'계절은 하나만 선택해 알려주세요.':error.message==='invalid_query'?'상담 내용은 300자 이내로 입력해주세요.':error.message==='unsupported_exclusion'?'제외 조건은 아직 해석하지 않습니다. 원하는 색상·핏만 입력해주세요.':error.message==='unsupported_size'?'사이즈는 ‘사이즈 M’처럼 하나만 입력해주세요.':error.message==='currency'?'원화 예산은 KRW에서 검색해주세요. 통화를 바꿀 때 임의 환산하지 않습니다.':/budget/.test(error.message)?'예산은 ‘5만원 이하’처럼 상한 금액 하나로 입력해주세요.':'짧은 의류 조건만 입력해주세요. 연락처·이메일·사진·링크는 입력하지 마세요.';
  }
  function meaningfulConditions(conditions) {
    if(window.A1ProductDiscoveryView?.hasRequestedConditions)return window.A1ProductDiscoveryView.hasRequestedConditions(conditions);
    return [['type','clothing'],['category','all'],['color','any'],['fit','any'],['purpose','any'],['style','all'],['season','any'],['sleeve','any'],['gender','all']].some(([key,empty])=>conditions[key]&&conditions[key]!==empty&&!(key==='gender'&&conditions[key]==='unisex'))||Boolean(conditions.size);
  }
  const asksForProducts=text=>/추천|찾아|찾고|검색|보여|골라|구매|\b(?:recommend|find|search|show|buy|suggest)\b/i.test(text);
  function wantsProducts(request,conditions) {
    const text=request.message;
    const action=asksForProducts(text);
    // A garment noun in a question does not request products. An explicit
    // recommendation/search verb still permits a constrained garment request.
    const advice=/세탁|관리법|관리\s*방법|무슨\s*뜻|차이|설명|어떻게|어때요|어울|뭐(?:예요|야)|\b(?:wash|care|explain|meaning|difference|how)\b|\bwhat\s+(?:is|are)\b/i.test(text);
    if(!action&&(advice||requestedComfort(text)&&/있(?:나요|어요|는지)|좋(?:나요|아요|은지)/u.test(text)))return false;
    const refinement=request.previewPreviousNeeds&&/좀\s*더|조금\s*더|그\s*조건|같은\s*조건|전체\s*(?:컬렉션|성별)|\b(?:more|those conditions|same conditions|instead|all genders|all collections)\b/i.test(text);
    const typed=Query.parse(text);
    // The shared parser validates the amount and converts 미만 to an inclusive
    // ceiling. Only a complete price instruction can refine an existing search.
    const budgetReply=request.previewPreviousNeeds&&typed.budget!==null&&
      /^(?:그럼\s+)?(?:예산(?:은|을)?\s*)?(?:\d+(?:\.\d+)?\s*만\s*(?:\d+\s*천\s*)?|\d+\s*천\s*|\d[\d,]*\s*)원\s*(?:이하|미만)(?:으?로)?(?:\s*(?:바꿔|변경해)\s*(?:주세요|줘(?:요)?)?)?[.!]*$/u.test(text.normalize('NFKC').trim());
    const comfortReply=request.previewPreviousNeeds&&requestedComfort(text)&&!/[?？]/u.test(text);
    const cutReply=request.previewPreviousNeeds&&typed.fit!=='any'&&/(?:핏|와이드|스트레이트|루즈|슬림|일자)\s*(?:으?로)(?:\s*(?:바꿔|변경해|부탁).*)?[.!]*$/u.test(text);
    return meaningfulConditions(conditions)&&(action||refinement||budgetReply||comfortReply||cutReply||typed.type!=='clothing'||typed.sleeve!=='any'||['compare','discount'].includes(request.intent));
  }
  function localAdvice(request,conditions,base) {
    const styles={
      minimal:'미니멀 코디는 셔츠나 단색 니트와 일자 팬츠를 기본으로 두고, 전체 색을 두세 가지로 맞춰보세요.',
      casual:'캐주얼 코디는 티셔츠나 편한 니트에 데님 또는 면 팬츠를 조합하고, 외출 시간에 맞춰 가벼운 겉옷을 더해보세요.',
      classic:'클래식 코디는 셔츠·슬랙스·재킷 중 두 가지를 기본으로 고르고, 네이비나 베이지 계열로 색을 연결해보세요.',
      streetwear:'스트리트 코디는 여유 있는 상의와 일자 또는 와이드 팬츠를 비교하고, 상의와 하의 중 한쪽에 색이나 패턴 포인트를 주세요.'
    };
    const seasons={
      winter:'겨울에는 얇은 이너와 니트, 겉옷을 겹쳐 입고 활동 장소의 실내외 온도에 맞춰 조절해보세요.',
      summer:'여름에는 움직임이 편한 여유와 밝은 색을 먼저 비교하고, 실제 상품 설명에서 소재와 비침 여부를 확인하세요.',
      spring:'봄에는 셔츠나 얇은 니트 위에 벗기 쉬운 가벼운 겉옷을 더해 일교차에 대비해보세요.',
      autumn:'가을에는 셔츠나 니트에 가벼운 재킷을 더하고, 베이지·네이비·차콜 중 두 색으로 연결해보세요.'
    };
    if(/세탁|관리|\b(?:wash|care)\b/i.test(request.message))base.advice=[{id:'care',text:t('세탁 전 의류 안쪽의 관리 라벨을 먼저 확인하세요. 물세탁·건조기 가능 여부를 확인하고, 색이 진한 옷과 밝은 옷은 분리해 관리하세요.')}];
    else{
      if(styles[conditions.style])base.advice.unshift({id:'style',text:t(styles[conditions.style])});
      if(seasons[conditions.season])base.advice.push({id:'season',text:t(seasons[conditions.season])});
      if(/색|컬러|\bcolou?r\b/i.test(request.message)&&!base.advice.some(row=>row.id==='color'))base.advice.push({id:'color',text:t('기본 색 한두 가지에 포인트 색 하나를 더해보세요. 검정·네이비에는 아이보리, 베이지에는 흰색이나 차콜을 비교할 수 있습니다.')});
    }
    base.advice=base.advice.slice(0,5);
    base.reply=t(base.catalogRequested?'요청한 조건에 맞춰 코디 방향을 정리했습니다. 아래 상품은 해당 조건으로만 찾습니다.':'지금 입력한 내용으로 코디 방향을 정리했습니다. 상품을 보려면 원하는 옷의 종류나 색상·용도를 함께 알려주세요.');
  }
  const colorToken = /^(?:검정(?:색)?|검은색?|블랙|네이비|남색|파랑(?:색)?|파란색?|청색|블루|흰(?:색)?|하얀색?|화이트|베이지(?:색)?|회색|그레이|차콜|black|navy|(?:royal )?blue|white|beige|gr[ae]y|charcoal)$/iu;
  const colorChoices=new RegExp('(?:^|\\s)'+colorToken.source.slice(1,-1)
    +'(?:이나|나|\\s*(?:또는|혹은|/|,)|\\s+or\\s+)\\s*'+colorToken.source.slice(1,-1)
    +'(?=$|\\s|[.,!?]|으?로(?:$|\\s))','iu');
  function standaloneSleeve(text) {
    return text.match(/^(반\s*팔|반\s*소매|짧은\s*소매|긴\s*팔|긴\s*소매|(?:short|long)[\s-]+sleeve(?:d|s)?)(?:\s*(?:으?로))?(?:\s+(?:(?:바꿔|변경해|추천(?:해)?|보여)\s*(?:주세요|줘(?:요)?)?|부탁(?:해요|해|합니다)|please))?$/iu)?.[1];
  }
  function compoundColorTerm(text) {
    const words=text.replace(/^그럼\s+/u,'').split(/\s+/u);
    for(let boundary=1;boundary<words.length;boundary++){
      const color=words.slice(0,boundary).join(' ');
      if(!colorToken.test(color))continue;
      const extra=words.slice(boundary).join(' ');
      const size=standaloneSize(extra);
      if(size)return color+' 사이즈 '+size;
      const sleeve=standaloneSleeve(extra);
      if(sleeve)return color+' '+sleeve;
    }
    return null;
  }
  function missingGarment(reason,request,parsed){
    const needs={...request.previewClarificationNeeds};
    if(parsed.color!=='any')needs.color=parsed.color;
    if(parsed.size)needs.size=parsed.size;
    if(parsed.sleeve!=='any')needs.sleeve=parsed.sleeve;
    return Object.assign(Error(reason),{clarificationNeeds:needs});
  }
  function contextualColorRequest(request) {
    const text = request.message.trim().normalize('NFKC');
    if(request.previewClarificationNeeds&&standaloneSleeve(text))throw missingGarment('sleeve_needs_garment',request,Query.parse(text));
    const ko = text.match(/^(.+?)\s*(?:말고|대신)\s*(.+)$/u);
    const en = text.match(/^(.+?)\s+(?:instead of|rather than)\s+(.+)$/i);
    const change = text.match(/^(?:그럼\s+)?([가-힣]+?)(?:으)?로(?:\s*(?:(?:바꿔|변경해)\s*(?:주세요|줘(?:요)?)?|부탁(?:해요|해|합니다)))?[.!?]*$/u);
    const trimEnding = value => value.trim().replace(/[.!?]+$/u, '').trim();
    const rejected = ko ? trimEnding(ko[1]) : en ? trimEnding(en[2]) : '';
    if (rejected && !colorToken.test(rejected)) {
      if (en || /대신/.test(text)) throw Error('unsupported_exclusion');
      return null;
    }
    const target = change ? change[1] : trimEnding(ko ? ko[2] : en ? en[1] : text);
    const action = asksForProducts(target);
    const asksAdvice=/세탁|관리법|어떻게|어때요|어울|뭐(?:예요|야)|\b(?:wash|care|explain|how)\b|\bwhat\s+(?:is|are)\b/i.test(target);
    if(!action&&asksAdvice&&!ko&&!en)return null;
    if(colorChoices.test(target))throw Error('ambiguous_color');
    const compound=!change&&!/[?？]\s*$/u.test(text)&&compoundColorTerm(target);
    if(compound){
      const parsed=Query.parse(compound);
      if(!request.previewPreviousNeeds||request.previewPreviousNeeds.type==='clothing')throw missingGarment('color_needs_garment',request,parsed);
      const conditions=resolvePreviewNeeds({...request,message:compound},{refinement:true});
      if(conditions.type==='clothing')throw missingGarment('color_needs_garment',request,parsed);
      return conditions;
    }
    if(!ko&&!en&&!change&&!colorToken.test(text))return null;
    if (/(?:말고|대신)|\b(?:instead of|rather than)\b/i.test(target)) throw Error('unsupported_exclusion');
    // Bare changes can include polite request words; full phrases go through
    // the same guarded size, brand, color and garment parser as fresh requests.
    const bare = target.match(/^([가-힣]+?)(?:으?로)?(?:\s+(?:바꿔|추천(?:해)?|보여)\s*(?:주세요|줘(?:요)?)?)?$/u);
    const bareColor = colorToken.test(target) ? target : bare && colorToken.test(bare[1]) ? bare[1] : '';
    if (change && !bareColor) return null;
    const requestText = bareColor || target;
    const parsed = Query.parse(requestText);
    if (parsed.color === 'any' || !bareColor && parsed.type === 'clothing') throw Error('unsupported_exclusion');
    if (!bareColor && asksAdvice && !action) throw Error('unsupported_exclusion');
    if ((!request.previewPreviousNeeds || request.previewPreviousNeeds.type === 'clothing') && !action) {
      if(bareColor)throw missingGarment('color_needs_garment',request,parsed);
      throw Error('unsupported_exclusion');
    }
    const conditions = resolvePreviewNeeds({...request,message:requestText},{refinement:true});
    if (conditions.type === 'clothing') throw missingGarment('color_needs_garment',request,parsed);
    return conditions;
  }
  function standaloneSize(message) {
    const text=Query.normalizeSizeAliases(message.trim().normalize('NFKC')).replace(/[.!]+$/u,'').trim();
    // Only a standalone size selection, not a measurement, sizing question,
    // or a compound line that might introduce other filters.
    const match=text.match(/^(?:그럼\s+)?(?:(사이즈(?:는|은|를)?|size)\s*[:=]?\s*)?(XXXS|XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|FREE|[0-9]{1,3})\s*(사이즈)?\s*(으?로)?(?:\s*(?:(?:바꿔|변경해|보여|추천(?:해)?|검색(?:해)?|찾아|골라)\s*(?:주세요|줘(?:요)?)?|부탁(?:해요|해|합니다)|please))?$/iu);
    if(!match||/^[0-9]+$/.test(match[2])&&!match[1]&&!match[3]&&!match[4])return null;
    return match[2];
  }
  function contextualSizeRequest(request) {
    const size=standaloneSize(request.message);
    if(!size)return null;
    const previous=request.previewPreviousNeeds;
    const parsed=Query.parse('사이즈 '+size);
    if(!previous||previous.type==='clothing')throw missingGarment('size_needs_garment',request,parsed);
    const conditions=resolvePreviewNeeds({...request,message:'사이즈 '+size});
    if(conditions.type==='clothing')throw missingGarment('size_needs_garment',request,parsed);
    return conditions;
  }
  function catalogAnswer(request){
    if(!Query){const base=local.consult(request);base.searchLinks=[];base.clothingConditions=null;return base;}
    const conversation = window.A1ShoppingConversation;
    const more = conversation?.requestIntent(request.message) === 'more';
    if(more){
      try {
        const conditions = request.previewPreviousNeeds;
        if(!meaningfulConditions(conditions || {}))return {previewLocal:true,reply:t('찾는 옷의 종류나 용도를 알려주세요.'),products:[],searchLinks:[]};
        conversation.moreConditions(request.message,conditions);
        return {previewLocal:true,catalogRequested:true,moreProducts:true,clothingConditions:conditions,reply:t('같은 조건의 다른 상품을 찾습니다.'),products:[],searchLinks:[]};
      } catch {
        return {previewLocal:true,needsClarification:true,reply:t('새 색상이나 품목을 원하면 새 검색을 요청해 주세요.'),products:[],searchLinks:[]};
      }
    }
    let conditions, refinement;try{refinement=contextualColorRequest(request)||contextualSizeRequest(request);conditions=refinement||resolvePreviewNeeds(request);
      if(conditions.size&&conditions.type==='clothing'&&!meaningfulConditions({...conditions,size:''})&&asksForProducts(request.message))throw missingGarment('size_needs_garment',request,conditions);
    }catch(error){
      // Invalid exclusions/ranges must not become a broad clothing search.
      return {previewLocal:true,mode:'DEMO',needsClarification:true,clarificationNeeds:error.clarificationNeeds||null,reply:t(error.clarificationNeeds?'찾는 옷의 종류나 용도를 알려주세요.':previewClarification(error)),advice:[],products:[],searchLinks:[],bodySearchSuggestions:[],notices:[]};
    }
    const boundedMessage=Query.term(conditions,'ko')+(conditions.budget!==null&&conditions.currency==='KRW'?' '+conditions.budget+'원 이하':'');
    const base=local.consult({...request,message:boundedMessage});
    base.clothingConditions=conditions;base.catalogRequested=Boolean(refinement)||wantsProducts(request,conditions);
    localAdvice(request,conditions,base);
    base.products=[];base.catalogSearchRows=[];base.searchLinks=[];base.bodySearchSuggestions=[];
    // Default form values and a generic greeting must never list arbitrary clothes.
    if(!base.catalogRequested)return base;
    base.bodySearchSuggestions=request.consents?.analysis===true?Query.bodySuggestions(conditions,{metrics:request.metrics,consent:true}):[];

    return base;
  }
  function catalogProductLink(product,label,{purchase=false}={}){
    const current=()=>{
      try{return Catalog?.validateSnapshot(previewCatalog).find(p=>p.id===product.id&&p.productUrl===product.productUrl&&!p.commercial?.sponsored&&(!purchase||p.stock==='in_stock'));}
      catch{return null;}
    };
    const allowed=current();if(!allowed)return null;
    const a=node('a',label);a.href=allowed.productUrl;a.rel=(allowed.commercial?.affiliate?'sponsored ':'')+'noopener noreferrer';a.referrerPolicy='no-referrer';a.dataset.stylistCatalogBuy=allowed.id;
    const expected=a.href;
    a.addEventListener('click',event=>{if(!event.isTrusted||a.href!==expected||!current())event.preventDefault();});
    return a;
  }
  function affiliateDisclosure(product){
    if(product.commercial?.affiliate!==true)return null;
    const disclosure=node('p',t('제휴 링크')+' · '+product.commercial.label+' · '+t('외부 판매처에서 구매하면 A1이 수수료를 받을 수 있습니다. 추천 순위와는 별개입니다.'),'stylist-source');disclosure.dataset.stylistAffiliate=product.id;return disclosure;
  }
  function catalogComparison(rows,options={destination:'KR',currency:'KRW'}){
    const section=node('section',undefined,'stylist-comparison');section.dataset.stylistCandidateComparison='';section.append(node('h4',t('등록 후보 상품 비교 · 동일 상품 최저가 비교가 아닙니다.')));
    const wrap=node('div',undefined,'stylist-offer-table-wrap'),table=node('table'),head=node('tr');for(const label of ['상품','판매자','상품 가격','사이즈'])head.append(node('th',t(label)));table.append(head);
    for(const {product:p}of rows){const row=node('tr');for(const value of [p.name,p.retailerName,money(p.price,p.currency),p.sizes.join(', ')||t('사이즈표 미제공')])row.append(node('td',value));table.append(row);}wrap.append(table);section.append(wrap,node('p',t('서로 다른 후보의 특성·상품금액 비교이며 동일 의류의 판매처별 최저가를 뜻하지 않습니다.')));
    section.append(node('p',t('판매자 등록 자료 기준이며 실시간 가격·배송·세금·착용감은 보장하지 않습니다.')));
    section.append(catalogOfferComparisons(rows,options));return section;
  }
  function catalogOfferComparisons(rows,options){
    const section=node('section');section.dataset.stylistOfferComparisons='';
    if(!OfferComparison?.compare){section.append(node('p',t('동일 상품 비교 코드를 불러오지 못했습니다. 페이지를 새로고침해주세요.')));return section;}
    // Validate the entire built snapshot, then keep stale offers visible only as
    // excluded rows. Sponsored offers never enter organic recommendation or cost rankings.
    Catalog.validateSnapshot(previewCatalog);const products=previewCatalog.products.filter(p=>!p.commercial?.sponsored),seen=new Set();let groups=0;
    for(const {product:selected}of rows){
      const comparison=OfferComparison.compare(products,selected,{destination:options.destination,currency:options.currency,now:Date.now()});
      if(comparison.status!=='exact_variant'||!Array.isArray(comparison.rows))continue;
      const sellers=new Set(comparison.rows.map(p=>p.retailerName.normalize('NFC').trim().toLowerCase()));
      if(sellers.size<2)continue;
      const key=comparison.rows.map(p=>p.id).sort().join('|');if(seen.has(key))continue;seen.add(key);groups++;
      const group=node('section',undefined,'stylist-comparison');group.dataset.stylistExactComparison=selected.id;
      group.append(node('h4',t('동일 상품·색상·사이즈·상태의 판매처별 비용 비교')+' · '+selected.name));
      group.append(node('p',t('동일성 기준')+': '+[selected.brand,selected.gtin?'GTIN '+selected.gtin:'MPN '+selected.mpn,selected.color,selected.offerSize,selected.sizeSystem,selected.condition].join(' / ')),node('p',t('배송 목적지 {destination} · 비교 통화 {currency}',options)));
      const totalAvailable=comparison.lowestOfferId&&finitePrice(comparison.minimumAmount);
      group.append(node('p',totalAvailable?t('확인된 비교 대상 중 최저 예상 비용: {price}',{price:money(comparison.minimumAmount,options.currency)}):t('미확인 비용·배송·재고 또는 오래된 자료로 최저가를 정할 수 없습니다.')));
      const wrap=node('div',undefined,'stylist-offer-table-wrap'),table=node('table'),head=node('tr');
      for(const label of ['판매자','상품 가격','배송비','세금','관세','총액','재고','사이즈','마지막 확인','구매 조건'])head.append(node('th',t(label)));table.append(head);
      for(const offer of comparison.rows){const row=node('tr');row.dataset.stylistOffer=offer.id;
        const stock=offer.stock==='in_stock'?t('재고 있음'):offer.stock==='out_of_stock'?t('품절'):t('미확인');
        const size=[offer.offerSize,offer.sizeSystem].filter(Boolean).join(' / ')||t('미확인');
        for(const value of [offer.retailerName,money(offer.price,offer.currency),money(offer.shipping,offer.currency),money(offer.tax,offer.currency),money(offer.duties,offer.currency),money(offer.total,options.currency),stock,size,time(offer.checkedAt),offer.purchaseConditions||t(offer.purchaseConditionsVerified===true?'추가 구매 조건 없음 · 자료 확인':'구매 조건 미확인')])row.append(node('td',value));
        if(offer.id===comparison.lowestOfferId&&totalAvailable)row.dataset.stylistLowest='';
        table.append(row);
      }
      wrap.append(table);group.append(wrap);
      for(const offer of comparison.rows){
        const detail=node('p',offer.retailerName+' · ');const link=catalogProductLink(offer,t('판매처에서 이 상품 구매하기'),{purchase:true});if(link){const disclosure=affiliateDisclosure(offer);if(disclosure)group.append(disclosure);detail.append(link);}else detail.append(document.createTextNode(t('현재 이용 가능한 상품 링크가 없습니다.')));
        if(offer.eligible!==true)detail.append(document.createTextNode(' · '+t('미확인 비용·배송·재고 또는 오래된 자료로 최저가 선정에서 제외됩니다.')));group.append(detail);
      }
      group.append(node('p',t('미확인 금액을 0으로 계산하거나 임의 환율을 적용하지 않습니다. 전 세계 최저가·최종 결제금액 보장이 아닙니다.')));section.append(group);
    }
    if(!groups)section.append(node('p',t('동일 상품으로 확인된 다른 판매처 자료가 없습니다. 후보 비교만 제공합니다.')));
    return section;
  }
  if(local)I.register({'등록 상품 자료를 확인하지 못했습니다. 공식 검색 대안을 이용해주세요.':'Registered product data could not be verified. Use official search alternatives.','예산 범위':'Within budget','스타일 일치':'Style matches','색상 일치':'Color matches','용도 일치':'Occasion matches','사이즈 표기 일치':'Listed size matches','컬렉션 일치':'Collection matches','사진상 비율 참고 규칙':'Photo-ratio reference rule','등록 후보 상품 비교 · 동일 상품 최저가 비교가 아닙니다.':'Registered candidate comparison · not a lowest-price comparison of identical items.','판매자 등록 자료 기준이며 실시간 가격·배송·세금·착용감은 보장하지 않습니다.':'Based on registered seller data; live prices, shipping, taxes and fit are not guaranteed.','조건 일치 점수':'Condition-match score','사이즈표 미제공':'Size chart not supplied'});
  if(local)I.register({
    '긴팔 또는 반팔 중 하나를 골라 주세요.':'Choose either long or short sleeves.',
    '해석한 검색 조건':'Interpreted search conditions','예산':'Budget','예산 미지정':'No budget specified',
    '일부 검색 조건을 해석하지 못했습니다. 원하는 의류와 예산 상한을 다시 입력해주세요.':'Some search conditions could not be interpreted. Re-enter the clothing you want and one upper budget.',
    '동일성 기준':'Identity basis','배송 목적지 {destination} · 비교 통화 {currency}':'Delivery destination {destination} · comparison currency {currency}',
    '상품':'Product','판매자':'Seller','상품 가격':'Item price','사이즈':'Size','마지막 확인':'Last checked',
    '배송비':'Shipping','세금':'Tax','관세':'Duties','총액':'Total','재고':'Stock','재고 있음':'In stock','품절':'Out of stock','구매 조건':'Purchase conditions','추가 구매 조건 없음 · 자료 확인':'No additional purchase conditions · reviewed in source','구매 조건 미확인':'Purchase conditions unknown',
    '판매처에서 상품 확인':'Check product at seller','제휴 링크':'Affiliate link',
    '외부 판매처에서 구매하면 A1이 수수료를 받을 수 있습니다. 추천 순위와는 별개입니다.':'A1 may receive a commission if you buy from the external seller. This is separate from recommendation ranking.',
    '서로 다른 후보의 특성·상품금액 비교이며 동일 의류의 판매처별 최저가를 뜻하지 않습니다.':'This compares different candidates and their item prices, not the lowest seller price for the same garment.',
    '동일 상품 비교 코드를 불러오지 못했습니다. 페이지를 새로고침해주세요.':'The same-item comparison code did not load. Reload this page.',
    '동일 상품·색상·사이즈·상태의 판매처별 비용 비교':'Seller costs for the same product, color, size and condition',
    '미확인 비용·배송·재고 또는 오래된 자료로 최저가를 정할 수 없습니다.':'Unknown costs, delivery, stock or stale data prevent a lowest-price result.',
    '현재 이용 가능한 상품 링크가 없습니다.':'No currently available product link.',
    '미확인 금액을 0으로 계산하거나 임의 환율을 적용하지 않습니다. 전 세계 최저가·최종 결제금액 보장이 아닙니다.':'Unknown amounts are not treated as zero and exchange rates are not invented. This is not a worldwide lowest-price or final checkout guarantee.',
    '동일 상품으로 확인된 다른 판매처 자료가 없습니다. 후보 비교만 제공합니다.':'No other seller is confirmed for the same product. Only candidate comparison is available.'
  });
  if(local)I.register({
    '제외 조건은 아직 해석하지 않습니다. 원하는 색상·핏만 입력해주세요.':'Exclusion conditions are not supported yet. Enter only the color and fit you want.',
    '예산은 ‘5만원 이하’처럼 상한 금액 하나로 입력해주세요.':'Enter one upper budget, such as “50,000원 이하”.',
    '사이즈는 ‘사이즈 M’처럼 하나만 입력해주세요.':'Enter one explicit size, such as “size M”.',
    '원화 예산은 KRW에서 검색해주세요. 통화를 바꿀 때 임의 환산하지 않습니다.':'Use KRW when entering a won budget. Changing currency does not apply an invented exchange rate.',
    '짧은 의류 조건만 입력해주세요. 연락처·이메일·사진·링크는 입력하지 마세요.':'Enter short clothing conditions only. Do not enter contact details, email, photos or links.',
    '조건을 확인한 뒤 다시 보내주세요. 상품 추천과 판매처 검색은 준비하지 않았습니다.':'Check the conditions and send again. No product recommendations or retailer searches were prepared.',
    '체형 참고 검색 제안 · 실제 상품 목록 아님':'Body-reference search ideas · not an actual product list',
    '선택하면 상담 내용에 의류 조건만 채웁니다. 보내기를 직접 눌러야 적용하며 사진·신체 수치는 검색어에 넣지 않습니다.':'Selecting fills only clothing conditions into your message. Press Send to apply them. Photos and body measurements are never included in search terms.',
    '사진의 어깨·골반 기준점 비율을 참고해 단정한 상의와 여유 있는 하의 조합을 비교해보세요.':'Using the photo shoulder-to-hip landmark ratio as a reference, compare a neat top with more relaxed bottoms.',
    '사진상 비율을 참고해 가벼운 상의 레이어와 일자 하의 조합을 비교해보세요.':'Using the photo ratios as a reference, compare light top layers with straight trousers.',
    '사진상 비율을 참고해 상의 끝선과 바지 길이가 다른 조합을 비교해보세요.':'Using the photo ratios as a reference, compare outfits with different top and trouser lengths.',
    '사진 한 장으로 치수나 맞는 사이즈를 판정하지 않습니다. 실제 상품 실측·소재·반품 조건을 확인하세요.':'One photo cannot determine measurements or a fitting size. Check actual garment measurements, fabric and return conditions.',
    '이 조건을 상담 내용에 넣기':'Use these conditions in my message',
    '선택한 의류 조건을 상담 내용에 넣었습니다. 확인한 뒤 보내기를 눌러주세요.':'The clothing conditions were added to your message. Review them and press Send.',
    '판매처에서 이 상품 구매하기':'Buy this product at the seller',
    '선택한 상품으로 사진 미리보기':'Preview this product on my photo',
    '다른 상품 보기':'See other products',
    '이전 상품을 아직 불러오는 중입니다. 잠시 뒤 다시 요청해 주세요.':'Your previous results are still loading. Try again in a moment.',
    '상품 자료를 연결하는 중입니다.':'Connecting to product data.',
    '방금 추천한 이유':'Why these products were shown',
    '추천 조건을 초기화했습니다. 원하는 옷의 종류나 용도를 새로 알려주세요.':'Recommendation filters reset. Tell me a new clothing type or occasion.',
    '최근 검색에서 설명할 일치 상품이 없습니다. 원하는 옷을 먼저 찾아보세요.':'There are no matching products to explain from the latest search. Search for an item first.',
    '판매처 표기로 확인한 조건만 설명합니다. 실제 착용감이나 내 몸에 맞는지는 확인하지 못했습니다.':'These reasons reflect seller-listed information. Actual comfort and how the garment fits you are not confirmed.',
    '추천 조건과 일치하는 세부 표기는 확인하지 못했습니다.':'No specific seller-listed details were confirmed for the requested conditions.',
    '같은 조건에서 확인된 후보를 이미 모두 보여드렸습니다. 조건은 그대로이며 설명할 새 상품은 없습니다.':'You have already seen all verified matches for these filters. The filters are unchanged and there is no new product to explain.',
    '현재 조건에 일치하는 확인 상품이 없어 설명할 추천이 없습니다.':'No verified product matched the current filters, so there is no recommendation to explain.'
  });
  function rerenderPreviewAnswer(){
    if(!local||!previewAnswer)return;const {request,question}=previewAnswer;
    const result=catalogAnswer({...request,language:I.language});for(const view of discoveryViews)view.dispose();discoveryViews.clear();chat.replaceChildren();
    const bubble=node('article',undefined,'stylist-message is-user');bubble.dataset.i18nIgnore='';bubble.append(node('h3',t('나의 질문')),node('p',question));chat.append(bubble);renderAnswer(result,request.intent,request);
  }
  function schedulePreviewCatalogRefresh(){
    clearTimeout(previewCatalogTimer);previewCatalogTimer=undefined;if(!local||!previewAnswer)return;
    const now=Date.now(),deadlines=previewCatalog.products.filter(p=>!p.commercial?.sponsored).flatMap(p=>[p.expiresAt,p.checkedAt+86400000+1]).filter(n=>Number.isSafeInteger(n)&&n>now);if(!deadlines.length)return;
    previewCatalogTimer=setTimeout(()=>{if(!previewAnswer)return;try{rerenderPreviewAnswer();}catch{clearConversation();status('등록 상품 자료를 확인하지 못했습니다. 공식 검색 대안을 이용해주세요.',true);}},Math.min(Math.min(...deadlines)-now,2147483647));
  }
  async function api(method, value) {
    if (!local) throw new Error('local-unavailable');
    if (method==='GET') return {mode:'DEMO',liveEnabled:false,previewLocal:true,freeBetaMode:true,available:true};
    // Advice must remain usable when API/policy/catalogue requests are blocked.
    // Product data is fetched separately by the request-gated discovery view.
    return catalogAnswer(value);
  }
  function errorMessage(error) {
    if (local) return local.source('invalid');
    if (error.status === 401) return '회원가입·로그인 후 유효한 구독을 확인해주세요.';
    if (error.status === 403) return form.elements.intent.value === 'style' ? '스타일 상담에는 유효한 일반 또는 프리미엄 구독이 필요합니다.' : '가격 비교와 할인 추천에는 유효한 프리미엄 구독이 필요합니다.';
    if (error.code === 'external_ai_consent_required') return '실제 GPT 상담을 이용하려면 외부 AI 전송에 별도로 동의해주세요.';
    if (error.code === 'analysis_consent_required') return '체형 참고 수치를 사용하려면 별도 동의와 두 비율을 확인해주세요.';
    if (error.status === 429) return '상담 이용량 또는 비용 한도에 도달했습니다. 잠시 후 다시 시도해주세요.';
    if (error.status === 400 || error.status === 413) return '입력값·비율·동의 여부를 확인해주세요. 사진·파일·링크·비밀키는 전송할 수 없습니다.';
    if (error.status === 502 || error.status === 504) return 'AI 서비스가 응답하지 않거나 결과를 검증하지 못했습니다. 자동으로 재시도하거나 추가 호출하지 않습니다.';
    return '상담을 불러오지 못했습니다. 기존 무료 사진 분석은 계속 이용할 수 있습니다.';
  }
  function productCard(product) {
    if (!product || typeof product.name !== 'string' || !finitePrice(product.price) || !currencies.has(product.currency)) return null;
    const link = local?catalogProductLink(product,t('판매처에서 상품 확인')):safeLink(product.productUrl, t('확인된 상품 보기 →')); if (!link) return null;
    const card = node('article', undefined, 'stylist-product'); card.dataset.i18nIgnore = '';
    card.append(node('h4', product.name), node('p', [product.brand,product.color,product.size,product.condition].filter(Boolean).join(' / ')), node('p', money(product.price, product.currency), 'stylist-price'));
    card.append(node('p', t('판매처: {name}',{name:product.retailerName||t('미확인')})), node('p', t('가격 확인: {time}',{time:time(product.checkedAt)}),'stylist-source'));
    if (product.source) card.append(node('p',t('가격 출처: {source}',{source:product.source}),'stylist-source'));
    if (product.sku || product.gtin) card.append(node('p', ['SKU '+(product.sku||'—'),'GTIN '+(product.gtin||'—')].join(' · '),'stylist-source'));
    if(local&&Catalog){const img=node('img');img.src=product.imageUrl;img.alt=product.name;img.referrerPolicy='no-referrer';img.height=180;card.prepend(img);const reasons=node('ul');for(const reason of product.matchReasons||[]){const label={within_budget:'예산 범위',style_match:'스타일 일치',color_match:'색상 일치',occasion_match:'용도 일치',listed_size_match:'사이즈 표기 일치',collection_match:'컬렉션 일치',photo_ratio_reference:'사진상 비율 참고 규칙'}[reason];if(label)reasons.append(node('li',t(label)));}card.append(reasons,node('p',t('판매자 등록 자료 기준이며 실시간 가격·배송·세금·착용감은 보장하지 않습니다.')));}
    if(local&&product.proportionReasons?.length){
      const reasons=product.proportionReasons.map(reason=>window.A1ProductDiscoveryView?.proportionText(reason,{evidence:true})).filter(Boolean);
      if(reasons.length){const list=node('ul');list.dataset.stylistCatalogProportions='';for(const reason of reasons)list.append(node('li',reason));card.append(list);}
    }
    if(local){window.A1ProductDiscoveryView?.appendSuitability?.(card,product.suitability);const disclosure=affiliateDisclosure(product);if(disclosure)card.append(disclosure);
      const expected=Catalog?.fittingProduct?.(previewCatalog,product.id);
      if(expected&&window.A1CatalogFitting){const fit=node('button',t('선택한 상품으로 사진 미리보기'));fit.type='button';fit.dataset.stylistCatalogFitting=product.id;fit.addEventListener('click',event=>{if(event.isTrusted&&Catalog.fittingProduct(previewCatalog,product.id))window.A1CatalogFitting.open(product.id,expected);});card.append(fit);}
    }card.append(link); return card;
  }
  function renderBodySuggestions(result) {
    if(!local||!Query||!$('#stylist-analysis-consent').checked||!Array.isArray(result.bodySearchSuggestions)||!result.bodySearchSuggestions.length)return null;
    const section=node('section',undefined,'stylist-comparison');section.dataset.stylistBodySuggestions='';
    section.append(node('h4',t('체형 참고 검색 제안 · 실제 상품 목록 아님')),node('p',t('선택하면 상담 내용에 의류 조건만 채웁니다. 보내기를 직접 눌러야 적용하며 사진·신체 수치는 검색어에 넣지 않습니다.')));
    const reasons={shoulder_balance:'사진의 어깨·골반 기준점 비율을 참고해 단정한 상의와 여유 있는 하의 조합을 비교해보세요.',light_layers:'사진상 비율을 참고해 가벼운 상의 레이어와 일자 하의 조합을 비교해보세요.',balanced_lengths:'사진상 비율을 참고해 상의 끝선과 바지 길이가 다른 조합을 비교해보세요.'},token=generation;
    for(const idea of result.bodySearchSuggestions.slice(0,2)){
      let safeMessage;try{safeMessage=Query.term(idea.conditions,'ko')+(idea.conditions.budget!==null&&idea.conditions.currency==='KRW'?' '+idea.conditions.budget+'원 이하':'');Query.parse(safeMessage);}catch{continue;}
      const item=node('article'),button=node('button',t('이 조건을 상담 내용에 넣기'));button.type='button';button.dataset.stylistBodyCondition='';
      item.append(node('h5',Query.term(idea.conditions,I.language)),node('p',t(reasons[idea.reason]||reasons.balanced_lengths)),node('p',t('사진 한 장으로 치수나 맞는 사이즈를 판정하지 않습니다. 실제 상품 실측·소재·반품 조건을 확인하세요.')));
      button.addEventListener('click',event=>{if(!event.isTrusted||token!==generation||!$('#stylist-analysis-consent').checked)return;$('#stylist-message').value=safeMessage;$('#stylist-message').focus();status('선택한 의류 조건을 상담 내용에 넣었습니다. 확인한 뒤 보내기를 눌러주세요.');});item.append(button);section.append(item);
    }
    return section;
  }
  function renderComparison(value) {
    const block = node('section', undefined, 'stylist-comparison');
    block.append(node('h4',t('같은 상품의 확인된 비용 비교')));
    if (!value || !Array.isArray(value.results)) { block.append(node('p',t('비교할 수 있는 검증 상품이 없습니다. 최저가 확인 불가'))); return block; }
    block.append(node('p',value.lowestOfferId ? t('확인된 비교 대상 중 최저 예상 비용: {price}',{price:money(value.minimumAmount,value.currency)}) : t('최저가 확인 불가')));
    for (const row of value.results.slice(0,12)) {
      const card = node('article',undefined,'stylist-product');
      card.append(node('h4',row.retailerName||t('미확인')),node('p',money(row.estimatedTotal,row.currency),'stylist-price'));
      card.append(node('p',t('배송비: {shipping} · 세금: {tax} · 관세: {duties}',{shipping:money(row.shipping,row.originalCurrency),tax:money(row.tax,row.originalCurrency),duties:money(row.duties,row.originalCurrency)})));
      card.append(node('p',t('가격 확인: {time}',{time:time(row.checkedAt)}),'stylist-source'));
      if (row.eligible !== true) card.append(node('p',t('미확인 비용·배송·재고 또는 오래된 자료로 최저가 선정에서 제외됩니다.')));
      const link = safeLink(row.productUrl,t('확인된 상품 보기 →')); if (link) card.append(link);
      block.append(card);
    }
    if (Array.isArray(value.similarOffers) && value.similarOffers.length) block.append(node('p',t('색상·사이즈·상태가 다른 유사 상품은 동일 상품 비교에서 제외했습니다.')));
    if (value.fx) block.append(node('p',t('환율 출처: {source} · 적용 시각: {time}',{source:value.fx.source||t('미확인'),time:time(value.fx.asOf)}),'stylist-source'));
    return block;
  }
  // Only explicit clothing requests may attach public catalogue results.
  // Keep consented, dimensionless styling ratios only in this page's memory.
  // Never put them into the catalog URL, storage, or a retailer link.
  function discoveryProfile(request){
    if(request?.consents?.analysis!==true||!$('#stylist-analysis-consent').checked)return null;
    try{
      const {shoulderHipRatio,legTorsoRatio}=request.metrics||{};
      const profile=window.A1ProportionProfile?.build({shoulderHipRatio,legTorsoRatio});
      return profile&&Object.keys(profile).length?profile:null;
    }catch{return null;}
  }
  function queuePublicDiscovery(bubble,result,request){
    if(!result.catalogRequested||!result.clothingConditions||result.needsClarification)return;
    if(!result.moreProducts)seenProductUrls.clear();
    latestDiscovery?.moreButton?.remove();
    latestDiscovery={excludeProductUrls:[...seenProductUrls],conditions:Object.freeze({...result.clothingConditions}),profile:discoveryProfile(request),generation,moreProducts:result.moreProducts===true};
    publicDiscoveryPending.set(bubble,latestDiscovery);
    attachPublicDiscoveries();
  }
  function attachPublicDiscoveries(){
    for(const [bubble,record]of publicDiscoveryPending){
      if(record.generation!==generation||!bubble.isConnected){publicDiscoveryPending.delete(bubble);continue;}
      if(!window.A1ProductDiscoveryView?.create)continue;
      if(bubble.querySelector('[data-stylist-discovery]')){publicDiscoveryPending.delete(bubble);continue;}
      const section=node('section');section.dataset.stylistDiscovery='';bubble.append(section);
      const settled=summary=>{
        if(record!==latestDiscovery||record.generation!==generation||!bubble.isConnected)return;
        record.moreButton?.remove();record.moreButton=null;
        if(summary?.state!=='ready')return;
        const urls=summary.productUrls||[];
        for(const url of urls)seenProductUrls.add(url);
        if(!urls.length)return;
        const moreButton=node('button',t('다른 상품 보기'),'text-button');moreButton.type='button';moreButton.dataset.stylistMore='';
        record.moreButton=moreButton;moreButton.disabled=busy;
        moreButton.addEventListener('click',()=>{if(record===latestDiscovery)return submitMessage('다른 상품 보기');});
        bubble.append(moreButton);
      };
      const view=window.A1ProductDiscoveryView.create(section,{requireProportionEvidence:Boolean(record.profile),includeApproved:true,cardOnly:true,pageSize:2,onSettled:settled});
      if(!view){section.remove();continue;}
      discoveryViews.add(view);record.view=view;
      bubble.querySelector('[data-stylist-catalog-pending]')?.remove();publicDiscoveryPending.delete(bubble);
      const {comfort,...searchConditions}=record.conditions;
      const preferences=comfort&&comfort!=='general'?{comfort}:{};
      record.ready=Promise.resolve(view.search(searchConditions,{profile:record.profile,preferences,requested:true,excludeProductUrls:record.excludeProductUrls})).catch(()=>{});
    }
  }
  document.addEventListener('a1:public-beta-ready',()=>queueMicrotask(attachPublicDiscoveries));
  document.addEventListener('a1:public-local-ready',()=>queueMicrotask(attachPublicDiscoveries));
  function renderAnswer(result, intent, request) {
    const bubble = node('article',undefined,'stylist-message'); bubble.dataset.i18nIgnore = '';
    bubble.append(node('h3','A1 AI STYLIST'), node('p',t('무료 기기 내 상담 · 규칙 기반 안내'),'stylist-answer-mode'));
    if (typeof result.reply === 'string') bubble.append(node('p',result.reply));
    if(local&&result.catalogRequested&&result.clothingConditions&&Query){
      const conditions=node('section',undefined,'stylist-comparison');conditions.dataset.stylistConditions='';conditions.append(node('h4',t('해석한 검색 조건')),node('p',Query.term(result.clothingConditions,I.language)),node('p',t('예산')+': '+(result.clothingConditions.budget==null?t('예산 미지정'):money(result.clothingConditions.budget,result.clothingConditions.currency))));
      if(result.clothingConditions.type==='clothing'&&result.clothingConditions.category!=='all')conditions.append(node('p',t('카테고리')+': '+t({tops:'상의',bottoms:'하의',outerwear:'아우터',dresses:'원피스',accessories:'액세서리'}[result.clothingConditions.category])));
      if(result.clothingConditions.size)conditions.append(node('p',t('사이즈')+': '+result.clothingConditions.size));
      const comfortLabel=comfortLabels[result.clothingConditions.comfort];
      if(comfortLabel)conditions.append(node('p',t('착용감 선호')+': '+t(comfortLabel)),node('p',t('판매처가 공개한 근거를 우선합니다. 실제 착용감은 확인할 수 없습니다.')));
      bubble.append(conditions);
    }
    if (Array.isArray(result.advice)) { const list=node('ul'); for (const item of result.advice.slice(0,8)) if (typeof item?.text === 'string') list.append(node('li',item.text)); bubble.append(list); }
    const products = (Array.isArray(result.products)?result.products:[]).slice(0,12);
    if (products.length) for (const product of products) { const card = productCard(product); if (card) bubble.append(card); }
    else if(result.catalogRequested&&!result.needsClarification&&!window.A1ProductDiscoveryView){const waiting=node('p',t('상품 자료를 연결하는 중입니다.'));waiting.dataset.stylistCatalogPending='';bubble.append(waiting);}
    const bodySuggestions=renderBodySuggestions(result);if(bodySuggestions)bubble.append(bodySuggestions);
    if (Array.isArray(result.searchLinks) && result.searchLinks.length) {
      const links = node('details',undefined,'stylist-search-links'); links.append(node('summary',t('공식 판매처에서 직접 찾기')),node('p',t('판매처 검색 연결 · 개별 상품 연동이 아닙니다.')));
      if (local) { for(const row of (result.catalogSearchRows||local.retailers(Object.fromEntries(new FormData(form)),I.language).retailers)) links.append(local.retailerActions(row)); }
      else for (const item of result.searchLinks.slice(0,12)) { const link=safeLink(item.url,item.label||item.store||t('판매처 검색 열기 →')); if(link) links.append(link); }
      bubble.append(links);
    }
    if(local&&result.catalogRequested&&result.catalogRows?.length)bubble.append(catalogComparison(result.catalogRows,result.catalogComparisonOptions));else if (intent === 'compare' || result.comparison) bubble.append(renderComparison(result.comparison));
    if (Array.isArray(result.discounts) && result.discounts.length) {
      bubble.append(node('h4',t('확인된 기간 내 할인 정보')));
      for (const discount of result.discounts.slice(0,12)) {
        const row=node('p',t('확인된 할인 가격: {price} · 적용 기간: {start} ~ {end}',{price:money(discount.promotionPrice,discount.currency),start:time(discount.startsAt),end:time(discount.endsAt)}));bubble.append(row);
      }
    } else if (intent === 'discount') bubble.append(node('p',t('현재 확인된 할인 정보가 없습니다. 할인율을 만들어 표시하지 않습니다.')));
    if (Array.isArray(result.notices)) for (const notice of result.notices.slice(0,6)) if (typeof notice === 'string') bubble.append(node('p',notice,'stylist-source'));
    if (Number.isSafeInteger(result.usage?.remainingUserRequests) && result.usage.remainingUserRequests >= 0) bubble.append(node('p',t('오늘 남은 상담: {count}',{count:result.usage.remainingUserRequests}),'stylist-source'));
    chat.append(bubble); while (chat.children.length > 16) chat.firstElementChild.remove();for(const view of discoveryViews)if(!view.target.isConnected){view.dispose();discoveryViews.delete(view);}if(local)schedulePreviewCatalogRefresh();
    queuePublicDiscovery(bubble,result,request);
    bubble.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  // An explanation is a read of the latest connected, settled cards. It
  // never calls the matcher, adds cards, mutates filters or resets pagination.
  function explainVisible(message,followUp){
    const record=latestDiscovery, view=record?.view;
    const summary=record?.generation===generation&&view?.target?.isConnected?view.summary():null;
    for(const prior of explanationTurn)prior.remove();
    $('#stylist-welcome')?.remove();
    const question=node('article',undefined,'stylist-message is-user');question.dataset.i18nIgnore='';
    question.append(node('h3',t('나의 질문')),node('p',message));
    const bubble=node('article',undefined,'stylist-message');bubble.dataset.i18nIgnore='';bubble.dataset.stylistExplanation='';
    bubble.append(node('h3',t('방금 추천한 이유')));
    const rows=summary?.state==='ready'?(summary.explanations||[]).filter(row=>!row.expiresAt||row.expiresAt>Date.now()):[];
    if(rows.length){
      const list=node('ul');
      for(const row of rows){
        const item=node('li');item.append(node('strong',row.name),node('p',row.reasons.length?row.reasons.join(' · '):t('추천 조건과 일치하는 세부 표기는 확인하지 못했습니다.')));list.append(item);
      }
      bubble.append(list,node('p',t('판매처 표기로 확인한 조건만 설명합니다. 실제 착용감이나 내 몸에 맞는지는 확인하지 못했습니다.'),'stylist-source'));
    }else{
      let detail='최근 검색에서 설명할 일치 상품이 없습니다. 원하는 옷을 먼저 찾아보세요.';
      if(summary?.state==='loading'||record&&!view)detail='이전 상품을 아직 불러오는 중입니다. 잠시 뒤 다시 요청해 주세요.';
      else if(summary?.state==='ready'&&!summary.productUrls?.length){
        detail=record.moreProducts&&record.excludeProductUrls.length
          ?'같은 조건에서 확인된 후보를 이미 모두 보여드렸습니다. 조건은 그대로이며 설명할 새 상품은 없습니다.'
          :'현재 조건에 일치하는 확인 상품이 없어 설명할 추천이 없습니다.';
      }
      bubble.append(node('p',t(detail)));
      if(summary?.state==='ready'&&!summary.productUrls?.length&&record){
        const terms=Query.term(record.conditions,I.language);
        bubble.append(node('p',[terms,record.conditions.size].filter(Boolean).join(' · ')));
      }
    }
    explanationTurn=[question,bubble];chat.append(question,bubble);
    if(followUp===undefined)$('#stylist-message').value='';
    status('무료 스타일 안내를 준비했습니다. 실제 GPT를 호출하지 않았습니다.');
    bubble.scrollIntoView({block:'nearest'});
  }
  function resetRecommendations(message){
    clearDiscovery();
    // Keep the earlier conversation text and independent body consent, but
    // remove controls that could act on a recommendation from before reset.
    for(const child of chat.children)for(const selector of ['[data-stylist-conditions]','[data-stylist-more]','[data-stylist-catalog-pending]','[data-stylist-body-suggestions]'])child.querySelector(selector)?.remove();
    for(const name of ['gender','style','category','currency','destination','budget']){
      const field=form.elements[name],options=Array.from(field.options||[]);
      field.value=options.length?(options.find(option=>option.defaultSelected)||options[0]).value:field.defaultValue;
    }
    conversations.length=0;setBusy(false);
    $('#stylist-welcome')?.remove();
    const question=node('article',undefined,'stylist-message is-user');question.dataset.i18nIgnore='';
    question.append(node('h3',t('나의 질문')),node('p',message));chat.append(question);
    const reply='추천 조건을 초기화했습니다. 원하는 옷의 종류나 용도를 새로 알려주세요.';
    renderAnswer({reply:t(reply)},'style',{});
    $('#stylist-message').value='';status(reply);
  }
  form.addEventListener('submit',event=>{event.preventDefault();return submitMessage();});
  async function submitMessage(followUp) {
    const message = followUp ?? $('#stylist-message').value.trim();
    const localIntent=local&&window.A1ShoppingConversation?.requestIntent(message);
    if(localIntent==='reset'){resetRecommendations(message);return;}
    if(busy)return;
    if (!message) {status('찾는 옷이나 궁금한 스타일을 입력해주세요.',true);$('#stylist-message').focus();return;}
    if(localIntent==='explain'){explainVisible(message,followUp);return;}
    const isMore=localIntent==='more';
    const awaiting=clarificationNeeds;clarificationNeeds=null;
    const token = generation, externalAI = false, analysis = $('#stylist-analysis-consent').checked;
    const values = Object.fromEntries(new FormData(form));
    const preferences = Object.fromEntries(['gender','style','category','currency','destination'].map(name=>[name,values[name]])); preferences.budget=values.budget===''?null:Number(values.budget);
    if(!isMore&&preferences.budget!==null&&(!Number.isFinite(preferences.budget)||preferences.budget<=0||preferences.budget>100000000)){status('예산은 0보다 큰 금액으로 입력하거나 비워두세요.',true);const details=form.elements.budget.closest?.('details');if(details)details.open=true;form.elements.budget.focus();return;}
    const request = {message,language:I.language,preferences,intent:values.intent,history:conversations.slice(-4).map(item=>({...item,content:item.content.slice(0,1200)})),consents:{externalAI,analysis}};
    if(local){request.previewPreviousNeeds=previewNeeds?{...previewNeeds}:null;request.previewClarificationNeeds=awaiting?{...awaiting}:null;request.previewControlEdits=[...previewControlEdits];}
    if (analysis) {
      const shoulderHipRatio=Number(values.shoulderHipRatio),legTorsoRatio=Number(values.legTorsoRatio);
      if (!values.shoulderHipRatio || !values.legTorsoRatio || !Number.isFinite(shoulderHipRatio) || !Number.isFinite(legTorsoRatio) || shoulderHipRatio<0.45 || shoulderHipRatio>2.5 || legTorsoRatio<0.6 || legTorsoRatio>3.5) { status('체형 참고 수치를 사용하려면 별도 동의와 두 비율을 확인해주세요.',true);const details=form.elements.shoulderHipRatio.closest?.('details');if(details)details.open=true;form.elements.shoulderHipRatio.focus();return; }
      request.metrics={shoulderHipRatio,legTorsoRatio};
    }
    setBusy(true); status('기기 안에서 요청한 스타일 조건을 확인하고 있습니다.');
    try {
      if(isMore&&latestDiscovery){
        if(!latestDiscovery.ready){status('이전 상품을 아직 불러오는 중입니다. 잠시 뒤 다시 요청해 주세요.',true);return;}
        const current=latestDiscovery;
        await current.ready;
        if(token!==generation||current!==latestDiscovery)return;
        const summary=current.view?.summary?.();
        if(summary?.state==='loading'){status('이전 상품을 아직 불러오는 중입니다. 잠시 뒤 다시 요청해 주세요.',true);return;}
        for(const url of summary?.productUrls||[])seenProductUrls.add(url);
      }
      const result = await api('POST',request); if(token!==generation)return;
      protectResponse(result);
      $('#stylist-welcome')?.remove();
      const question=node('article',undefined,'stylist-message is-user');question.dataset.i18nIgnore='';question.append(node('h3',t('나의 질문')),node('p',message));chat.append(question);
      if (local){clarificationNeeds=result.clarificationNeeds?{...result.clarificationNeeds}:null;previewAnswer={request,question:message};if(result.catalogRequested&&result.clothingConditions&&!result.needsClarification){previewNeeds={...result.clothingConditions};if(!result.moreProducts)for(const key of request.previewControlEdits)if(String(form.elements[key].value)===String(request.preferences[key]))previewControlEdits.delete(key);}}
      renderAnswer(result,request.intent,request); conversations.push({role:'user',content:message},{role:'assistant',content:typeof result.reply==='string'?result.reply.slice(0,1200):''});while(conversations.length>8)conversations.shift();
      if(!result.needsClarification&&followUp===undefined)$('#stylist-message').value='';
      status(result.needsClarification?'조건을 확인한 뒤 다시 보내주세요. 상품 추천과 판매처 검색은 준비하지 않았습니다.':'무료 스타일 안내를 준비했습니다. 실제 GPT를 호출하지 않았습니다.',result.needsClarification===true);
    } catch(error) {
      if(token===generation){const source=errorMessage(error);if(error.status===401||error.status===403)clearConversation({resetProfile:false,clearMetrics:true});status(source,true);}
    } finally {if(token===generation)setBusy(false);}
  }
  if(local)for(const name of ['gender','style','category','budget','currency','destination'])for(const type of ['input','change'])form.elements[name].addEventListener(type,()=>previewControlEdits.add(name));
  $('#stylist-clear').addEventListener('click',()=>{clearConversation();status('대화를 지웠습니다. 진행 중인 요청과 체형 참고 수치도 제거했습니다.');});
  $('#stylist-analysis-consent').addEventListener('change',()=>{if(!$('#stylist-analysis-consent').checked){clearConversation();status('체형 수치 사용 동의를 철회했습니다. 대화와 진행 중인 요청을 지웠습니다.');}else ratioInputs();});
  $('#stylist-external-consent').addEventListener('change',()=>{if(!$('#stylist-external-consent').checked){clearConversation();status('외부 AI 전송 동의를 철회하고 대화를 지웠습니다. 이미 전송된 정보의 회수나 처리 취소는 보장할 수 없습니다.');}});
  window.addEventListener('storage',event=>{if(event.key==='a1-fashion:auth-event'){clearConversation({resetProfile:true});status('로그인 상태가 바뀌어 이전 대화와 체형 참고 수치를 지웠습니다.');}});
  document.addEventListener('a1:auth-changed',()=>{clearConversation({resetProfile:true});status('로그인 상태가 바뀌어 이전 대화와 체형 참고 수치를 지웠습니다.');});
  window.addEventListener('pagehide',()=>clearConversation({resetProfile:true}));
  window.addEventListener('focus', refreshPrivateContext);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPrivateContext();});
  document.addEventListener('a1:language-changed',()=>{
    readiness();
    // Keep existing messages in their original language; new replies use the selection.
    // Each discovery view refreshes its labels without changing accepted filters.
  });
  if (previewExperience) previewExperience.hydrateStylist();
  // A user-opened analysis page may transfer just two numbers over an exact-
  // origin, exact-opener, one-use nonce handshake. Consent remains unchecked.
  const nonce = new URLSearchParams(location.hash.slice(1)).get('analysis');
  if (nonce && /^[a-zA-Z0-9-]{16,80}$/.test(nonce) && window.opener) {
    history.replaceState(null,'',location.pathname+location.search);
    const opener=window.opener;let received=false;
    window.addEventListener('message',event=>{
      const value=event.data;
      if(event.origin!==location.origin||event.source!==opener||!value||value.nonce!==nonce)return;
      if(value.type==='a1:analysis-cleared'){received=true;clearConversation();status('원래 분석이 지워지거나 계정이 바뀌어 상담 수치와 대화를 제거했습니다.');return;}
      const metrics=value.metrics;
      if(received||value.type!=='a1:analysis-transfer'||!metrics||Object.keys(metrics).sort().join(',')!=='legTorsoRatio,shoulderHipRatio'||!Number.isFinite(metrics.shoulderHipRatio)||!Number.isFinite(metrics.legTorsoRatio)||metrics.shoulderHipRatio<0.45||metrics.shoulderHipRatio>2.5||metrics.legTorsoRatio<0.6||metrics.legTorsoRatio>3.5)return;
      received=true;
      form.elements.shoulderHipRatio.value=String(metrics.shoulderHipRatio);
      form.elements.legTorsoRatio.value=String(metrics.legTorsoRatio);
      const consent=$('#stylist-analysis-consent');
      consent.checked=false;
      const panel=consent.closest('details');
      if(panel)panel.open=true;
      ratioInputs();
      $('#stylist-analysis-imported').hidden=false;
      tx('#stylist-analysis-imported','무료 분석에서 두 비율을 가져왔습니다. 상담에 사용하려면 아래에서 별도로 동의해주세요.');
    });
    opener.postMessage({type:'a1:request-analysis',nonce},location.origin);
  }
  $('#stylist-external-consent').checked=false;$('#stylist-external-consent').disabled=true;
  api('GET').then(result=>{configuration=result;readiness();status('찾는 옷이나 코디 상황을 입력하면 무료로 안내합니다.');}).catch(()=>{configuration={mode:'UNAVAILABLE',liveEnabled:false};readiness();});
})();
