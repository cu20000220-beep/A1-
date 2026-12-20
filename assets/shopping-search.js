'use strict';
(()=>{
 function initialize(){
 const preview=Boolean(window.A1Preview),P=window.A1Preview||(window.A1PublicLocal?.mode==='server-public-local'?window.A1PublicLocal:null)||(window.A1PublicBeta?.mode==='server-free-beta-local'?window.A1PublicBeta:null);
 const I=window.A1I18n,Q=window.A1ShoppingQuery,C=window.A1ProductCatalog,O=window.A1OfferComparison,$=s=>document.querySelector(s);
 const root=$('#shopping-search');if(!root||!P||!I||!Q||!C||!O||root.dataset.localShoppingInitialized||!window.A1ProductDiscoveryView)return;
 root.dataset.localShoppingInitialized='true';document.removeEventListener('a1:public-local-ready',initialize);document.removeEventListener('a1:public-beta-ready',initialize);
 I.register({
 '소매':'Sleeves','긴팔 또는 반팔 중 하나를 골라 주세요.':'Choose either long or short sleeves.',
 '다른 상품 보기':'See other products',
 '추천 초기화':'Reset recommendations',
 '찾는 옷의 종류나 용도를 입력하고 의류 추천 받기를 눌러주세요.':'Enter a clothing type or occasion, then choose Get clothing recommendations.',
 '찾는 옷의 종류나 용도를 알려주세요. 예: 검정 슬랙스, 출근용 셔츠':'Tell us the clothing type or occasion. For example: black slacks or office shirts.',
 '상품을 보고 싶다면 조건을 입력한 뒤 의류 추천 받기를 눌러주세요.':'To see clothes, enter your conditions and choose Get clothing recommendations.',
 '체형 분석을 참고해 옷 찾기':'Find clothes using my photo references',
 '체형 참고 검색 제안 · 실제 상품 목록 아님':'Body-reference search ideas · not product listings',
 '사진의 어깨·골반 기준점 비율을 참고해 단정한 상의와 여유 있는 하의 조합을 비교해보세요.':'Using the photo landmark proportions as a reference, compare neat tops and more relaxed bottoms.',
 '사진상 비율을 참고해 가벼운 상의 레이어와 일자 하의 조합을 비교해보세요.':'Using the photo proportions as a reference, compare light top layers and straight bottoms.',
 '사진상 비율을 참고해 상의 끝선과 바지 길이가 다른 조합을 비교해보세요.':'Using the photo proportions as a reference, compare different top and trouser lengths.',
 '사진 한 장으로 치수나 맞는 사이즈를 판정하지 않습니다. 실제 상품 실측·소재·반품 조건을 확인하세요.':'One photo cannot establish measurements or the right size. Check actual garment measurements, fabric and returns.',
 '선택하면 표시된 의류 검색어를 적용합니다. 판매처 이동은 공식 검색 버튼을 직접 누를 때만 실행하며 사진·신체 수치는 보내지 않습니다.':'Selecting applies the displayed clothing phrase. Only your click on an official search opens the retailer; photos and body numbers are not sent.',
 '이 조건으로 옷 찾기':'Find clothes with these conditions',
 '해석한 검색 조건':'Interpreted search conditions','의류 종류':'Clothing type','색상':'Color','핏':'Fit','용도':'Purpose','컬렉션':'Collection',
 '예산은 ‘5만원 이하’처럼 상한 금액 하나로 입력해주세요.':'Enter one upper budget, such as “50,000원 이하”.',
 '제외 조건은 아직 해석하지 않습니다. 원하는 색상·핏만 입력해주세요.':'Exclusion conditions are not supported yet. Enter the color and fit you want.',
 '입력하신 색상은 아직 검색 조건으로 지원하지 않습니다. 색상 조건을 빼거나 다른 색으로 검색해 주세요.':'That color is not supported as a search filter yet. Remove the color condition or try another color.',
 '요청한 품목은 현재 검색에서 구분할 수 없습니다. 다른 품목으로 바꾸어 추천하지 않았습니다.':'This clothing type is not supported by the current search. No different type has been recommended instead.',
 '브랜드 조건은 현재 자동으로 구분하지 않습니다. 브랜드가 다른 상품을 대신 추천하지 않았습니다.':'Brand filters are not supported yet. No other brand has been recommended instead.',
 '사이즈는 하나만 지정해주세요. 검색어와 추가 조건의 사이즈가 다르면 하나를 지워주세요.':'Specify one size. If the search text and extra size filter disagree, clear one of them.',
 '요청에 따라 상품을 추천하지 않았습니다.':'No products were recommended, as requested.',
 '비교표를 가로로 밀면 사이즈·확인 시각·구매 조건·출처를 볼 수 있습니다.':'Swipe the comparison table sideways to see sizes, verification times, purchase conditions and sources.',
 'A1 FASHION은 의류 검색·비교·추천 플랫폼입니다. 주문·결제·배송·반품은 해당 판매처에서 진행합니다.':'A1 FASHION helps you search, compare and choose clothing. Orders, payment, delivery and returns are handled by the external seller.',
 '배송지':'Delivery destination','광고 상품':'Sponsored products','배송 국가':'Delivery country','대한민국':'South Korea','미국':'United States','일본':'Japan','영국':'United Kingdom','독일':'Germany','프랑스':'France',
 '일반 검색 결과':'Organic search results','광고 · 일반 검색 결과와 별도':'Ads · separate from organic results',
 '등록 상품 {total}개 · 조건에 맞는 추천 {count}개 · 광고 {sponsored}개':'{total} registered products · {count} recommendations · {sponsored} ads',
 '판매처에서 상품 보기':'View product at the retailer',
 '광고':'Ad','제휴 링크':'Affiliate link','광고·제휴 정보 미확인':'Advertising/affiliate information unknown','광고·제휴 표시 없음 · 등록 자료 기준':'No ad/affiliate label in registered data',
 '제휴 링크를 통한 클릭·구매로 수수료가 발생할 수 있습니다.':'Clicks or purchases through affiliate links may generate commission.',
 '광고는 별도 영역에 표시하며 일반 추천 순위에 섞지 않습니다.':'Ads are shown separately and do not enter organic recommendation rankings.',
 '확인된 가격 옵션':'Price applies to this variant','상태':'Condition','새 상품':'New','중고':'Used','미확인':'Unknown','재고 있음':'In stock','품절':'Out of stock','재고 미확인':'Stock unknown',
 '판매처별 같은 상품 비교':'Compare the same item across sellers','동일 상품 식별 정보 미확인':'Same-item identity is unconfirmed',
 'GTIN 또는 제조사 품번과 브랜드·색상·사이즈·규격·상태가 확인된 동일 옵션만 묶습니다.':'Only matching variants with GTIN or manufacturer part number, brand, color, size, size system and condition are grouped.',
 '선택 후보 비교 · 같은 상품 가격 비교와 다릅니다.':'Selected candidate comparison · different from same-item offer comparison.',
 '같은 상품·같은 옵션의 판매처별 비교':'Seller comparison for the same item and variant','선택한 배송 국가':'Selected delivery country','비교 통화':'Comparison currency',
 '배송비':'Shipping','세금':'Tax','관세':'Duties','예상 합계':'Estimated total','구매 조건':'Purchase conditions','광고·제휴':'Advertising/affiliate','구매 링크':'Purchase link',
 '확인된 비교 대상 내 예상 합계 {amount} · 전체 시장 최저가가 아닙니다.':'Estimated total {amount} among verified comparison offers · not the lowest price across the market.',
 '확인된 비교 대상 내 예상 합계':'Estimated total among verified comparison offers',
 '합계 비교 조건을 충족하는 서로 다른 판매처 2곳 이상이 없어 최저 합계를 표시하지 않습니다.':'No minimum total is shown without at least two distinct sellers meeting all total-cost comparison conditions.',
 '미확인 비용을 0으로 계산하지 않으며 통화 환산을 하지 않습니다. 최종 결제 금액과 반품·배송 조건은 판매처에서 확인하세요.':'Unknown fees are not treated as zero and currencies are not converted. Confirm final checkout totals, returns and delivery conditions at the seller.',
 '추가 구매 조건 없음 · 자료 확인':'No additional purchase conditions · reviewed in source',
 '가격 옵션 정보 미확인':'Price variant information unknown','확인된 추가 조건 없음':'No additional conditions confirmed','구매 조건 미확인':'Purchase conditions unknown','구매 불가 · 재고 또는 확인 시각 점검 필요':'Purchase unavailable · check stock or freshness',
 '비교 대상 없음':'No comparable offers','비교 정보를 확인하지 못했습니다. 조건을 수정하거나 다시 검색해주세요.':'Comparison data could not be verified. Change the conditions or search again.',
 '가격 미확인':'Price unknown','확인 시각 만료':'Verification is stale','다른 통화 · 환산 안 함':'Different currency · no conversion','배송 가능 여부 미확인':'Delivery availability unconfirmed','해당 배송지 비용 미확인':'Costs for this destination unknown','배송비 미확인':'Shipping unknown','세금 미확인':'Tax unknown','관세 미확인':'Duties unknown','조건부 구매 · 조건 확인 필요':'Conditional purchase · check requirements','동시 갱신 정보 충돌':'Conflicting simultaneous updates',
 '판매자 상품 파일 양식':'Seller product file templates','빈 양식입니다. 판매자 허가와 운영자 검토 후 공개하며 브라우저 업로드로 권한을 부여하지 않습니다.':'Empty templates. Publication requires seller permission and operator review; browser upload does not grant permission.','CSV 양식 받기':'Download CSV template','JSON 양식 받기':'Download JSON template',
 '등록 상품 필터·사이즈표 비교':'Product filters & size-chart comparison',
 '등록 상품 필터 · 직접 입력 치수는 기기 안에서만 사용합니다.':'Product filters · entered measurements stay on this device.',
 '통화':'Currency','원하는 사이즈':'Preferred size','내 가슴둘레 cm · 선택':'My chest cm · optional','내 허리둘레 cm · 선택':'My waist cm · optional','내 골반둘레 cm · 선택':'My hips cm · optional','내 안쪽 다리 길이 cm · 선택':'My inseam cm · optional',
 '등록 상품 자료를 확인하고 있습니다.':'Checking registered product data.',
 '상품 자료 다시 확인':'Retry product data',
 '상품 자료를 확인하지 못했습니다. 다시 확인하거나 공식 검색을 이용해주세요.':'Product data could not be verified. Retry or use official searches.',
 '등록 상품 {total}개 · 조건에 맞는 상품 {count}개':'{total} registered products · {count} match these conditions',
 '승인 자료에 일치하는 상품이 없습니다. 아래의 공식 상품 페이지나 판매처 검색에서 더 찾아보세요.':'No matches in the authorized catalog. Explore official product pages or search the retailers below.',
 '추천 이유':'Recommendation reasons','주의·확인 사항':'Warnings & checks','사이즈표 미제공':'Size chart not supplied',
 '상품 금액만 비교하며 배송·세금은 별도 확인이 필요합니다. 착용감·사이즈를 보장하지 않습니다.':'Item prices only; check shipping and taxes separately. Fit and size are not guaranteed.',
 '판매자 사이즈표 · 의류 실측':'Seller size chart · garment measurements','판매자 사이즈표 · 신체 기준':'Seller size chart · body reference',
 '직접 입력 {user} cm / 판매자 표 {seller} cm / 차이 {difference} cm':'Your input {user} cm / seller chart {seller} cm / difference {difference} cm',
 '치수 차이는 참고값이며 여유분·소재·측정 방식이 달라 실제 사이즈를 판정하지 않습니다.':'Differences are references; ease, fabric and measurement methods prevent an exact size determination.',
 '상품 페이지 열기':'Open product page','비교에 추가':'Add to comparison','비교에서 제외':'Remove from comparison',
 '상품':'Product','상품 가격':'Item price','사이즈':'Size',
 '판매자':'Seller','브랜드':'Brand','마지막 확인':'Last checked','자료 출처':'Source','이용 허락':'Permission','공개 표시 허가 확인':'Display permission reviewed',
 '조건 일치 점수':'Condition-match score','사진상 비율 참고 규칙':'Photo-ratio reference rule','스타일 일치':'Style matches','색상 일치':'Color matches','용도 일치':'Occasion matches','사이즈 표기 일치':'Listed size matches','컬렉션 일치':'Collection matches','예산 범위':'Within budget',
 '등록 상품 2개 이상에서 비교에 추가를 눌러주세요.':'Choose Add to comparison on at least two registered products.',
 '규칙 상담이 아래 등록 상품의 검색·추천·비교 결과에 연결됐습니다. 생성형 AI는 호출하지 않습니다.':'Rule-based advice is linked to the registered product search, ranking and comparison below. No generative AI is called.',
 '상품 이미지가 열리지 않습니다. 판매처 상품 페이지에서 확인해주세요.':'The product image did not load. Check the seller product page.',
 '원화 예산은 KRW에서 검색해주세요. 통화를 바꿀 때 임의 환산하지 않습니다.':'Search KRW budgets in KRW. No currency conversion is invented.',
 '사이즈 정보 미확인':'Size data unknown','용도 정보 미확인':'Occasion data unknown','사진 비율은 실제 신체 치수가 아닙니다.':'Photo ratios are not body measurements.',
 '사이즈와 직접 입력 치수를 확인해주세요.':'Check the size and entered measurements.',
 '판매처에 확인된 사이즈 또는 활동 조건이 맞지 않는 상품 {count}개를 제외했습니다.':'Excluded {count} products with a documented size or wearability mismatch.',
 '측정 기준이 확인된 항목만 입력값과 비교합니다.':'Only fields with a compatible measurement basis are compared with your input.',
 '검색·개인정보 안내':'Search & privacy details',
 '앱 안에서 쇼핑몰이 열리지 않나요?':'Retailer blocked in the in-app browser?',
 '어떤 옷을 찾으세요?':'What would you like to wear?',
 '나에게 맞는 의류 추천':'Clothing recommendations',
 '원하는 색상, 핏, 용도와 예산을 입력하면 확인된 상품 중에서 추천합니다.':'Enter a color, fit, occasion and budget to find candidates from checked product pages.',
 '의류 추천 받기':'Get clothing recommendations',
 '추천 조건 예시':'Example recommendation queries',
 '5만원 이하 검정 슬랙스':'Black slacks under ₩50,000',
 '출근용 흰색 셔츠':'White office shirt',
 '여성 네이비 카디건':'Women’s navy cardigan',
 '추천 조건 더 고르기':'More recommendation filters',
 '직접 고른 종류와 용도를 우선합니다':'Selected category and occasion take priority',
 '입력한 조건 사용':'Use my search terms',
 '상의':'Tops','하의':'Bottoms','아우터':'Outerwear','원피스':'Dresses','패션 소품':'Accessories',
 '일상':'Everyday','행사·하객':'Occasions','운동':'Sport',
 '최대 예산(원)':'Maximum budget (KRW)',
 '공식 쇼핑몰에서 더 찾기':'Find more at official retailers',
 '같은 조건으로 추천 상품과 판매처 검색을 확인할 수 있습니다.':'The candidate list and store searches use the same conditions.',
 '예: 남성 검정 와이드 슬랙스 출근용 5만원 이하':'e.g. men black slacks',
 '원하는 옷 조건':'Clothing search conditions','옷 찾기':'Find clothes',
 '의류 종류·색상·핏·용도·컬렉션의 정해진 단어만 검색어로 전달합니다. 예산은 아래에 따로 표시하며 판매처에서 직접 설정하세요. 원문·사진·체형 수치는 전송하지 않습니다.':'Only bounded clothing type, color, fit, purpose and collection terms enter the search phrase. Set the budget at the retailer. Raw text, photos and body ratios are not transmitted.',
 '선택한 검색어':'Selected search phrase','예산':'Budget','예산 미지정':'No budget specified',
 '상품 가격·사이즈·재고·배송비는 판매처에서 확인해야 합니다.':'Check prices, sizes, stock and shipping at the retailer.',
 '신체 비율을 이 기기에서 의류 추천에 반영합니다.':'Use body proportions for clothing recommendations on this device.',
 '조건으로 스타일 조언 받기':'Get style advice for these conditions',
 '규칙 기반 무료 스타일 상담 · 생성형 AI/GPT 호출 없음':'Free rule-based style advice · no generative AI/GPT calls',
 '사진 없이 검색할 수 있습니다. 체형 참고 분석은 선택사항입니다.':'Search without a photo. Body-reference analysis is optional.',
 '짧은 의류 조건만 입력해주세요. 연락처·이메일·사진·링크는 입력하지 마세요.':'Enter short clothing conditions only. Do not include contacts, email, photos or links.',
 '체형을 참고하려면 먼저 사진을 분석해주세요.':'Analyze a photo first to use body references.',
 '출근':'Work','편안한 일상':'Comfortable everyday style',
 '분석 결과에서 검색 조건으로 돌아가기':'Return to clothing search from analysis',
 '선택한 예산이 판매처 검색에 자동 적용되지는 않습니다.':'Your budget is not automatically applied at the retailer.',
 '한 번에 계절 하나를 선택하세요.':'Choose one season at a time.',
 '계절':'Season','계절 미지정':'Any season','봄':'Spring','여름':'Summer','가을':'Autumn','겨울':'Winter',
 '선택한 지역의 공식 쇼핑몰에서 품목을 검색하세요. 배송 가능 여부는 판매처에서 확인해야 합니다.':'Search by garment category on official stores for the selected region. Check delivery with the retailer.',
 '판매처 표기 핏 일치':'Listed fit matches','판매처 표기 계절 일치':'Listed season matches',
 '가격 미확인 상품':'Products with unconfirmed prices',
 '소재 {material}':'Material {material}'
 });
 let conditions=null,metrics=null,bodyOriginalQuery=null,catalog={version:1,generatedAt:null,products:[]},catalogState='idle',matches=[],sponsored=[],comparison=new Set(),offerSelection=null,expiryTimer,disposed=false,controller;
 let invalidQuery=false, submittedQuery='', discoveryUpdate=Promise.resolve(false), catalogUpdate=Promise.resolve(), excludedCatalogUrls=[];
 let requested=false;
 const seenUrls=new Set();
 const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;},tx=(s,t)=>I.setText($(s),t);

 const discoveryTarget=$('#shopping-discovery');
 const discoveryView=window.A1ProductDiscoveryView.create(discoveryTarget,{requireProportionEvidence:true,compareObserved:true,cardOnly:true,pageSize:2});
 const proportionControl=window.A1ProportionControls?.create($('#shopping-proportion-input'),$('#shopping-analysis-consent'),()=>{
  renderCatalog();
 });
 const wardrobeControl=window.A1WardrobePreferences?.create($('#shopping-proportion-input'),()=>{
  $('#shopping-style-advice').replaceChildren();
  renderCatalog();
 },{includeMeasurements:false});
 const defaultConditions=()=>({...Q.parse('의류'),currency:$('#shopping-currency').value});
 const activeConditions=()=>conditions||defaultConditions();
 const hasConditions=filters=>window.A1ProductDiscoveryView.hasRequestedConditions(filters)&&!(filters.type==='clothing'&&filters.category==='all'&&filters.color!=='any'&&filters.fit==='any'&&filters.purpose==='any'&&filters.season==='any'&&filters.style==='all'&&['all','unisex'].includes(filters.gender));
 // Conversation replies fill the controls for visibility. Those generated
 // values must not override a later, explicit new garment request.
 const conversationFilters=new Map();
 function showConversationFilter(id,value){
  const field=$('#'+id),prior=conversationFilters.get(id);
  conversationFilters.set(id,{original:prior?.original??field.value,shown:String(value)});
  field.value=String(value);
 }
 function restoreConversationFilters(){
  for(const [id,{original,shown}] of conversationFilters){const field=$('#'+id);if(field.value===shown)field.value=original;}
  conversationFilters.clear();
 }
 function searchPhrase(filters){
  return [Q.term(filters,'ko'),filters.style!=='all'?filters.style:'',filters.size?'사이즈 '+filters.size:'',filters.budget!==null?filters.budget+'원 이하':''].filter(Boolean).join(' ');
 }
 for(const id of ['shopping-category','shopping-purpose','shopping-season','shopping-budget','shopping-size'])$('#'+id).addEventListener('input',()=>conversationFilters.delete(id));
 const conversation=window.A1ShoppingConversation?.create($('#shopping-conversation'),{
  getConditions:activeConditions,getProfile:()=>proportionControl?.current(),
  onClarification:filters=>{
   if(requested)return;
   conditions=filters?{...filters}:null;
   if(!filters){restoreConversationFilters();submittedQuery='';$('#shopping-query').value='';}
  },
  resultId:result=>result.approved?'shopping-products':'shopping-discovery',
  async search(filters,{more=false}={}){
   if(disposed)return {state:'cleared',count:0};
   if(!more&&Object.entries(Q.parse('의류')).every(([key,value])=>filters[key]===value)){
    // A side-chat reset must clear the same state as the primary reset. Keep
    // its pending reply alive so the chat can acknowledge the reset once.
    resetRecommendations({preserveConversation:true});
    return {state:'cleared',count:0};
   }
   if(more){
    const current=conditions;
    await catalogUpdate;
    await discoveryUpdate;
    if(disposed||current!==conditions)return {state:'cleared',count:0};
    for(const url of discoveryView.summary()?.productUrls||[])seenUrls.add(url);
    for(const link of root.querySelectorAll('[data-catalog-buy]'))seenUrls.add(link.href);
   }else if(!conditions||Object.keys(filters).some(key=>conditions[key]!==filters[key]))seenUrls.clear();
   conditions=filters;requested=hasConditions(filters);invalidQuery=false;bodyOriginalQuery=null;
   showConversationFilter('shopping-category',filters.category==='all'?'':filters.category);
   showConversationFilter('shopping-purpose',filters.purpose==='any'?'':filters.purpose);
   showConversationFilter('shopping-season',filters.season==='any'?'':(filters.season||''));
   showConversationFilter('shopping-budget',filters.budget??'');
   showConversationFilter('shopping-size',filters.size||'');
   submittedQuery=searchPhrase(filters);
   $('#shopping-query').value=submittedQuery;
   tx('#shopping-query-status','');
   $('#shopping-style-advice').replaceChildren();
   render();if(requested&&catalogState==='idle')loadCatalog();else renderCatalog();
   if(!requested)return {state:'awaiting_conditions',count:0};
   await catalogUpdate;
   await discoveryUpdate;
   if(disposed||conditions!==filters)return {state:'cleared',count:0};
   const observed=destination()==='KR'?discoveryView.summary():{state:catalogState,count:0,unconfirmed:0};
   if(!matches.length)return observed;
   const products=matches.slice(0,3).map(window.A1ProductDiscoveryView.summarize);
   return {...observed,state:'ready',approved:true,count:matches.length+(observed.count||0),products:[...products,...(observed.products||[])].slice(0,3)};
  }
 });
 function readConditions(query){
  const parsed=Q.parse(query.trim()||'의류');
  const category=$('#shopping-category').value||parsed.category;
  const purpose=$('#shopping-purpose').value||parsed.purpose;
  const season=$('#shopping-season').value||parsed.season||'any';
  const type=category===parsed.category?parsed.type:'clothing';
  const selectedSize=$('#shopping-size').value.trim();
  if(parsed.size&&selectedSize&&parsed.size.toUpperCase()!==selectedSize.normalize('NFKC').toUpperCase())throw Error('unsupported_size');
  const size=parsed.size||selectedSize;
  const currency=$('#shopping-currency').value,limitInput=$('#shopping-budget');
  if(limitInput.validity.badInput||!limitInput.validity.valid)throw Error('invalid_budget');
  const limit=limitInput.value===''?null:Number(limitInput.value);
  const budget=limit===null?parsed.budget:Math.min(parsed.budget??limit,limit);
  if(budget!==null&&currency!=='KRW')throw Error('currency');
  const occasion={work:'work',event:'event',daily:'casual'}[purpose]||'all';
  return {...parsed,category,type,purpose,season,occasion,size,budget,currency};
 }
 function renderDiscovery(){
  if(disposed||invalidQuery||!requested||!conditions||destination()!=='KR'){discoveryView.clear();discoveryUpdate=Promise.resolve(false);return;}
  const excludeProductUrls=new Set([...matches.map(row=>new URL(row.product.productUrl).href),...excludedCatalogUrls,...seenUrls]);
  discoveryUpdate=discoveryView.search(conditions,{requested:true,profile:proportionControl?.current(),preferences:wearPreferences(),excludeProductUrls});
 }
 const labels={within_budget:'예산 범위',style_match:'스타일 일치',color_match:'색상 일치',occasion_match:'용도 일치',listed_size_match:'사이즈 표기 일치',collection_match:'컬렉션 일치',fit_match:'판매처 표기 핏 일치',season_match:'판매처 표기 계절 일치',photo_ratio_reference:'사진상 비율 참고 규칙'};
 const measurementNames=['chest','waist','hips','inseam'];
 function measurements(){
  const values={};
  for(const key of measurementNames){
   const input=$('#shopping-measure-'+key);
   if(input.validity.valid&&Number.isFinite(input.valueAsNumber))values[key]=input.valueAsNumber;
  }
  return values;
 }
 function wearPreferences(){
  return {...wardrobeControl?.current(),size:$('#shopping-size').value.trim(),measurements:measurements()};
 }
 function clearWearPreferences({preserveSize=false}={}){
  wardrobeControl?.clear();
  if(!preserveSize){
   conversationFilters.delete('shopping-size');
   $('#shopping-size').value='';
   if(conditions)conditions={...conditions,size:''};
  }
  for(const key of measurementNames)$('#shopping-measure-'+key).value='';
 }
 const money=p=>p.price===null?I.t('가격 미확인'):p.price.toLocaleString(I.locale)+' '+p.currency;
 function chart(target,p){
  const size=$('#shopping-size').value,values=measurements(),report=C.chartComparison(p,values,size);
  if(report.status==='unknown'){target.append(node('p',I.t('사이즈표 미제공')));return;}
  const details=node('details'),summary=node('summary',I.t(report.status==='garment'?'판매자 사이즈표 · 의류 실측':'판매자 사이즈표 · 신체 기준'));details.append(summary);details.open=Object.keys(values).length>0;
  for(const row of p.sizeChart.rows){const line=node('p',row.size+' · '+Object.entries(row).filter(([k])=>k!=='size').map(([k,v])=>k+': '+v+' cm').join(' / '));details.append(line);}
  for(const row of report.rows)for(const diff of row.comparisons){const line=node('p',row.size+' · '+diff.field+' · '+I.t('직접 입력 {user} cm / 판매자 표 {seller} cm / 차이 {difference} cm',diff));line.dataset.catalogMeasure='';details.append(line);}
  if(Object.keys(values).length&&!report.rows.some(row=>row.comparisons.length))details.append(node('p',I.t('측정 기준이 확인된 항목만 입력값과 비교합니다.')));
  details.append(node('p',I.t('치수 차이는 참고값이며 여유분·소재·측정 방식이 달라 실제 사이즈를 판정하지 않습니다.')));target.append(details);
 }
 const destination=()=>$('#shopping-destination')?.value||'KR';
 const fresh=(p,now=Date.now())=>p?.sourceVerified===true&&p.checkedAt<=now&&p.expiresAt>now;
 const stockLabel=p=>I.t(p.stock==='in_stock'?'재고 있음':p.stock==='out_of_stock'?'품절':'재고 미확인');
 const amount=(value,currency)=>Number.isFinite(value)?value.toLocaleString(I.locale)+' '+currency:I.t('미확인');
 const commercial=p=>{const c=p.commercial;if(!c)return I.t('광고·제휴 정보 미확인');return [c.sponsored?I.t('광고'):null,c.affiliate?I.t('제휴 링크'):null,c.label||null].filter(Boolean).join(' · ')||I.t('광고·제휴 표시 없음 · 등록 자료 기준');};
 const purchaseConditions=p=>{const value=p.purchaseConditions;return typeof value==='string'&&value.trim()?value:Array.isArray(value)&&value.length?value.filter(v=>typeof v==='string').join(' · ')||I.t('구매 조건 미확인'):I.t(p.purchaseConditionsVerified===true?'추가 구매 조건 없음 · 자료 확인':'구매 조건 미확인');};
 const offerReasons={purchase_conditions_unknown:'구매 조건 미확인',price_unknown:'가격 미확인',stale:'확인 시각 만료',different_currency:'다른 통화 · 환산 안 함',delivery_unconfirmed:'배송 가능 여부 미확인',cost_destination_unknown:'해당 배송지 비용 미확인',shipping_unknown:'배송비 미확인',tax_unknown:'세금 미확인',duties_unknown:'관세 미확인',out_of_stock:'품절',stock_unknown:'재고 미확인',conditional_purchase:'조건부 구매 · 조건 확인 필요',conflicting_updates:'동시 갱신 정보 충돌'};
 function clearProductUI(){const status=$('#shopping-catalog-status');status.textContent='';status.hidden=true;matches=[];sponsored=[];excludedCatalogUrls=[];comparison.clear();offerSelection=null;for(const id of ['shopping-products','shopping-sponsored','shopping-price-unconfirmed','shopping-comparison','shopping-offer-comparison']){const target=$('#'+id);if(target){target.replaceChildren();target.hidden=true;}}}
 function renderComparison(){const target=$('#shopping-comparison');target.replaceChildren();const rows=matches.filter(r=>comparison.has(r.product.id));target.hidden=!rows.length;if(!rows.length)return;
  target.append(node('h3',I.t('선택 후보 비교 · 같은 상품 가격 비교와 다릅니다.')));
  const showLegacyScore=rows.every(row=>!row.suitability);
  const table=node('table'),head=node('tr');for(const label of ['상품','판매자','상품 가격','사이즈','마지막 확인',...(showLegacyScore?['조건 일치 점수']:[])])head.append(node('th',I.t(label)));table.append(head);
  for(const row of rows){const p=row.product,tr=node('tr');for(const v of [p.name+' / '+p.brand,p.retailerName,money(p),(p.offerSize?[p.offerSize,p.sizeSystem].filter(Boolean).join(' / '):p.sizes.join(', '))||I.t('사이즈표 미제공'),new Date(p.checkedAt).toLocaleString(I.locale),...(showLegacyScore?[String(row.score)]:[])])tr.append(node('td',v));table.append(tr);}target.append(table);for(const row of rows){const item=node('div');item.append(node('h4',row.product.name));window.A1ProductDiscoveryView.appendSuitability?.(item,row.suitability);chart(item,row.product);target.append(item);}target.append(node('p',I.t('상품 금액만 비교하며 배송·세금은 별도 확인이 필요합니다. 착용감·사이즈를 보장하지 않습니다.')));
 }
 function renderOfferComparison(){const target=$('#shopping-offer-comparison');if(!target)return;target.replaceChildren();target.hidden=!offerSelection||invalidQuery||!requested;if(target.hidden)return;
  const selected=catalog.products.find(p=>p.id===offerSelection);if(!selected)return;
  let report;try{report=O.compare(catalog.products,selected,{destination:destination(),currency:$('#shopping-currency').value,now:Date.now()});}catch{target.append(node('p',I.t('비교 정보를 확인하지 못했습니다. 조건을 수정하거나 다시 검색해주세요.')));return;}
  target.append(node('h3',I.t('같은 상품·같은 옵션의 판매처별 비교')),node('p',selected.name+' · '+selected.brand),node('p',I.t('선택한 배송 국가')+': '+destination()+' · '+I.t('비교 통화')+': '+$('#shopping-currency').value),node('p',I.t('GTIN 또는 제조사 품번과 브랜드·색상·사이즈·규격·상태가 확인된 동일 옵션만 묶습니다.')));
  if(report.status!=='exact_variant'){target.append(node('p',I.t('동일 상품 식별 정보 미확인')));return;}
  if(report.lowestOfferId&&Number.isFinite(report.minimumAmount))target.append(node('p',I.t('확인된 비교 대상 내 예상 합계 {amount} · 전체 시장 최저가가 아닙니다.',{amount:amount(report.minimumAmount,$('#shopping-currency').value)})));
  else target.append(node('p',I.t('합계 비교 조건을 충족하는 서로 다른 판매처 2곳 이상이 없어 최저 합계를 표시하지 않습니다.')));
  target.append(node('p',I.t('비교표를 가로로 밀면 사이즈·확인 시각·구매 조건·출처를 볼 수 있습니다.')));
  const table=node('table'),head=node('tr');for(const label of ['판매자','상품 가격','배송비','세금','관세','예상 합계','통화','상태','사이즈','마지막 확인','구매 조건','광고·제휴','주의·확인 사항','구매 링크','자료 출처'])head.append(node('th',I.t(label)));table.append(head);
  for(const p of report.rows){const tr=node('tr');tr.dataset.offerId=p.id;tr.dataset.offerEligible=String(p.eligible);if(report.lowestOfferId===p.id)tr.dataset.offerLowest='true';
   const cell=(field,text)=>{const td=node('td',text);td.dataset.offerField=field;tr.append(td);return td;};
   cell('seller',p.retailerName);cell('price',amount(p.price,p.currency));for(const field of ['shipping','tax','duties'])cell(field,amount(p[field],p.currency));
   const total=cell('total',amount(p.total,p.currency));if(report.lowestOfferId===p.id)total.append(node('strong',I.t('확인된 비교 대상 내 예상 합계')));
   cell('currency',p.currency);cell('stock',stockLabel(p));cell('size',[p.offerSize,p.sizeSystem,p.condition==='new'?I.t('새 상품'):p.condition==='used'?I.t('중고'):I.t('미확인')].filter(Boolean).join(' / '));cell('checkedAt',new Date(p.checkedAt).toLocaleString(I.locale));cell('conditions',purchaseConditions(p));cell('commercial',commercial(p));
   cell('reasons',p.reasons.map(reason=>I.t(offerReasons[reason]||'미확인')).join(' · '));const buy=cell('buy','');
   if(p.stock==='in_stock'&&fresh(p)&&!p.reasons.includes('stale')&&C.safeUrl(p.productUrl)){const a=node('a',I.t('상품 페이지 열기'));a.href=p.productUrl;a.dataset.offerBuy=p.id;a.rel=(p.commercial?.sponsored||p.commercial?.affiliate?'sponsored ':'')+'noopener noreferrer';a.referrerPolicy='no-referrer';buy.append(a);if(p.commercial?.sponsored||p.commercial?.affiliate)buy.append(node('small',commercial(p)));}else buy.append(node('span',I.t('구매 불가 · 재고 또는 확인 시각 점검 필요')));
   const source=cell('source','');if(fresh(p)&&C.safeUrl(p.sourceUrl)){const a=node('a',I.t('자료 출처'));a.href=p.sourceUrl;a.dataset.catalogSource=p.id;a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';source.append(a);}else source.append(node('span',I.t('확인 시각 만료')));table.append(tr);
  }
  if(!report.rows.length)target.append(node('p',I.t('비교 대상 없음')));else target.append(table);
  target.append(node('p',I.t('미확인 비용을 0으로 계산하지 않으며 통화 환산을 하지 않습니다. 최종 결제 금액과 반품·배송 조건은 판매처에서 확인하세요.')));
 }
 function card(row,kind='organic'){
  const p=row.product||row,article=node('article');article.dataset.catalogId=p.id;article.className='catalog-card';article.dataset.catalogKind=kind;
  if(kind==='sponsored')article.append(node('p',I.t('광고')+' · '+commercial(p)));
  const image=node('img');image.alt=p.name;image.referrerPolicy='no-referrer';image.loading='lazy';image.decoding='async';
  image.addEventListener('error',()=>{image.hidden=true;const text=node('p',I.t('상품 이미지가 열리지 않습니다. 판매처 상품 페이지에서 확인해주세요.'));text.dataset.imageError='';image.after(text);},{once:true});
  image.src=p.imageUrl;
  article.append(image,node('h3',p.name),node('p',p.brand+' · '+p.retailerName));
  const option=[p.color,p.offerSize,p.offerSize?p.sizeSystem:null].filter(Boolean).join(' · ');
  if(option){const details=node('p',I.t('판매처 표기 옵션 {size}',{size:option}));details.dataset.catalogOption='';article.append(details);}
  if(!p.offerSize)article.append(node('p',I.t('사이즈')+': '+(p.sizes.join(', ')||I.t('사이즈 정보 미확인'))));
  if(p.material)article.append(node('p',I.t('소재 {material}',{material:p.material})));
  if(kind==='organic'||kind==='sponsored'){
   if(row.suitability)window.A1ProductDiscoveryView.appendSuitability?.(article,row.suitability,{compact:document.body.classList.contains('a1-harmonized')});
   else article.append(node('p',I.t('조건 일치 점수')+': '+row.score+'/100'));
   const reasons=node('ul');for(const code of row.reasons||[]){if(code==='within_budget'&&conditions?.budget==null)continue;reasons.append(node('li',I.t(labels[code]||'미확인')));}
   for(const reason of row.proportionReasons||[]){const copy=window.A1ProductDiscoveryView.proportionText(reason,{evidence:true});if(copy)reasons.append(node('li',copy));}
   article.append(node('h4',I.t('추천 이유')),reasons,node('p',I.t('상품 금액만 비교하며 배송·세금은 별도 확인이 필요합니다. 착용감·사이즈를 보장하지 않습니다.')));
   for(const code of row.warnings||[]){const warning={size_unknown:'사이즈 정보 미확인',occasion_unknown:'용도 정보 미확인',photo_ratios_not_measurements:'사진 비율은 실제 신체 치수가 아닙니다.'}[code];if(warning)article.append(node('p',I.t(warning)));}chart(article,p);
  }
  article.append(node('p',money(p)));
  if(p.condition)article.append(node('p',I.t(p.condition==='new'?'새 상품':'중고')));
  article.append(node('p',I.t('마지막 확인')+': '+new Date(p.checkedAt).toLocaleString(I.locale)),node('p',I.t('이용 허락')+': '+I.t('공개 표시 허가 확인')));
  if(p.commercial?.affiliate)article.append(node('p',I.t('제휴 링크')+' · '+I.t('제휴 링크를 통한 클릭·구매로 수수료가 발생할 수 있습니다.')+' '+(p.commercial.label||'')));
  const buy=node('a',I.t('판매처에서 상품 보기'));buy.href=p.productUrl;buy.dataset.catalogBuy=p.id;
  buy.rel=(p.commercial?.sponsored||p.commercial?.affiliate?'sponsored ':'')+'noopener noreferrer';
  buy.referrerPolicy='no-referrer';article.append(buy);
  const expected=C.fittingProduct?.(catalog,p.id);
  if(expected){const fit=node('button',I.t('이 상품 2D 피팅'));fit.type='button';fit.dataset.catalogFit=p.id;fit.addEventListener('click',e=>{if(e.isTrusted)window.A1CatalogFitting?.open(p.id,expected);});article.append(fit);}
  else article.append(node('p',I.t('선택한 상품의 이미지 미리보기 이용 권한이 확인되지 않았습니다.')));
  if(preview&&kind==='organic'){const compare=node('button',I.t(comparison.has(p.id)?'비교에서 제외':'비교에 추가'));compare.type='button';compare.dataset.catalogCompare=p.id;compare.setAttribute('aria-pressed',String(comparison.has(p.id)));compare.addEventListener('click',()=>{if(comparison.has(p.id))comparison.delete(p.id);else if(comparison.size<4)comparison.add(p.id);renderCatalog();});article.append(compare);}
  if(preview){if(O.identity(p)){const compare=node('button',I.t('판매처별 같은 상품 비교'));compare.type='button';compare.dataset.offerCompare=p.id;compare.addEventListener('click',()=>{offerSelection=p.id;renderOfferComparison();const target=$('#shopping-offer-comparison');if(target){const html=document.documentElement,old=html.style.scrollBehavior;html.style.scrollBehavior='auto';const offset=(document.querySelector('body>header')?.getBoundingClientRect().height||0)+16;window.scrollTo(0,Math.max(0,scrollY+target.getBoundingClientRect().top-offset));target.setAttribute('tabindex','-1');target.focus({preventScroll:true});html.style.scrollBehavior=old;}});article.append(compare);}else article.append(node('p',I.t('동일 상품 식별 정보 미확인')));}
  return article;
 }
 function renderCatalog(){
  renderApprovedCatalog();
  renderDiscovery();
 }
 function renderApprovedCatalog(){
  for(const id of ['shopping-products','shopping-sponsored','shopping-price-unconfirmed'])$('#'+id)?.replaceChildren();$('#shopping-catalog-retry').hidden=!requested||catalogState!=='error';
  if(!requested||!conditions||catalogState!=='ready'||invalidQuery){clearProductUI();return;}
  const now=Date.now();let registered;
  try{registered=C.validateSnapshot(catalog,now);}catch{clearProductUI();$('#shopping-catalog-retry').hidden=false;return;}
  if(!registered.length){clearProductUI();return;}
  let priceUnconfirmed=[],risks=new Set();
  try{const {size='',...c}=activeConditions();
   if(measurementNames.some(key=>!$('#shopping-measure-'+key).validity.valid))throw Error('measurements');
   const result=C.search(catalog,c,{size,query:submittedQuery,bodyConsent:$('#shopping-analysis-consent').checked&&Boolean(metrics),metrics,profile:proportionControl?.current(),preferences:wearPreferences(),destination:destination()==='KR'?undefined:destination(),now});matches=result.organic?.matches||result.matches||[];sponsored=result.sponsored?.matches||result.sponsored||[];priceUnconfirmed=result.priceUnconfirmed||[];
   const unseen=row=>!seenUrls.has(row.product.productUrl);
   matches=matches.filter(unseen);sponsored=sponsored.filter(unseen);priceUnconfirmed=priceUnconfirmed.filter(unseen);
   risks=new Set(result.excluded.filter(row=>window.A1ProductDiscoveryView.isSuitabilityExclusion?.(row.reason)).map(row=>row.id));
   excludedCatalogUrls=registered.filter(row=>risks.has(row.id)).map(row=>new URL(row.productUrl).href);
  }catch{clearProductUI();tx('#shopping-query-status','사이즈와 직접 입력 치수를 확인해주세요.');return;}
  $('#shopping-catalog-status').hidden=false;
  I.setText($('#shopping-catalog-status'),'등록 상품 {total}개 · 조건에 맞는 추천 {count}개 · 광고 {sponsored}개',{total:registered.length,count:matches.length,sponsored:sponsored.length});
  comparison=new Set([...comparison].filter(id=>matches.some(r=>r.product.id===id)));
  if(offerSelection&&(risks.has(offerSelection)||!registered.some(p=>p.id===offerSelection)))offerSelection=null;
  const target=$('#shopping-products');target.hidden=false;if(!matches.length)target.append(node('p',I.t('승인 자료에 일치하는 상품이 없습니다. 아래의 공식 상품 페이지나 판매처 검색에서 더 찾아보세요.')));for(const row of matches)target.append(card(row));
  if(risks.size){const note=node('p',I.t('판매처에 확인된 사이즈 또는 활동 조건이 맞지 않는 상품 {count}개를 제외했습니다.',{count:risks.size}));note.dataset.suitabilityExclusions=String(risks.size);target.prepend(note);}
  const paid=$('#shopping-sponsored');if(paid)paid.hidden=!sponsored.length;if(paid&&sponsored.length){paid.append(node('h3',I.t('광고 · 일반 검색 결과와 별도')),node('p',I.t('광고는 별도 영역에 표시하며 일반 추천 순위에 섞지 않습니다.')));for(const row of sponsored)paid.append(card(row,'sponsored'));}
  const priceTarget=$('#shopping-price-unconfirmed');
  if(priceTarget)priceTarget.hidden=!priceUnconfirmed.length;
  if(priceTarget&&priceUnconfirmed.length){
   priceTarget.append(node('h3',I.t('가격 미확인 상품')));
   for(const row of priceUnconfirmed)priceTarget.append(card(row,'price-unconfirmed'));
  }
  renderComparison();renderOfferComparison();
 }
 function scheduleExpiry(){clearTimeout(expiryTimer);const now=Date.now(),next=Math.min(...catalog.products.flatMap(p=>[p.expiresAt,p.checkedAt+86400000]).filter(t=>t>now));if(Number.isFinite(next))expiryTimer=setTimeout(()=>{if(!disposed){$('#shopping-style-advice').replaceChildren();renderCatalog();scheduleExpiry();}},Math.max(1,Math.min(2147483647,next-now+1)));}
 function loadCatalog(){catalogState='loading';renderCatalog();controller?.abort();controller=new AbortController();const active=controller,timer=setTimeout(()=>active.abort(),10000);
  catalogUpdate=(async()=>{
  try{const r=await fetch('/assets/approved-products.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});if(!r.ok||!/application\/json/i.test(r.headers.get('content-type')||''))throw Error('catalog_response');const text=await r.text();if(text.length>1000000)throw Error('catalog_size');const data=JSON.parse(text);C.validateSnapshot(data);if(disposed||controller!==active)return;catalog=data;catalogState='ready';
   scheduleExpiry();
  }catch{if(disposed||controller!==active)return;catalog={version:1,generatedAt:null,products:[]};catalogState='error';clearProductUI();}finally{clearTimeout(timer);if(!disposed&&controller===active)renderCatalog();}
  })();
 }
 $('#shopping-catalog-retry').addEventListener('click',loadCatalog);
 $('#shopping-product-filters').addEventListener('input',()=>{if(requested)search(submittedQuery);});

 const render=()=>{
  const target=$('#shopping-search-results'),interpreted=$('#shopping-interpreted');
  target.replaceChildren();target.hidden=!requested;interpreted.replaceChildren();interpreted.hidden=!requested||!conditions;
  const retailerSection=target.closest('details');if(retailerSection)retailerSection.hidden=true;
  if(invalidQuery)return;
  if(!requested||!conditions){tx('#shopping-query-status','찾는 옷의 종류나 용도를 입력하고 의류 추천 받기를 눌러주세요.');return;}
  const filters=activeConditions();
  if(conditions){
   interpreted.append(node('h2',I.t('해석한 검색 조건')));
   const description=Q.describe(filters,I.language),list=node('dl');
   const entries=[['의류 종류',description.kind],['색상',description.color],['핏',description.fit],
    ['용도',description.purpose],['계절',description.season||I.t('계절 미지정')],['컬렉션',description.collection],
    ['예산',filters.budget===null?I.t('예산 미지정'):filters.budget.toLocaleString(I.locale)+' KRW']];
   if(filters.sleeve&&filters.sleeve!=='any')entries.splice(2,0,['소매',description.sleeve]);
   if(filters.size)entries.push(['원하는 사이즈',filters.size]);
   for(const [label,value] of entries){const group=node('div');group.append(node('dt',I.t(label)),node('dd',value));list.append(group);}
   interpreted.append(list);
  }
 };
 function queryClarification(error){
  const messages={
   unsupported_sleeve:'긴팔 또는 반팔 중 하나를 골라 주세요.',
   unsupported_type:'요청한 품목은 현재 검색에서 구분할 수 없습니다. 다른 품목으로 바꾸어 추천하지 않았습니다.',
   unsupported_brand:'브랜드 조건은 현재 자동으로 구분하지 않습니다. 브랜드가 다른 상품을 대신 추천하지 않았습니다.',
   unsupported_size:'사이즈는 하나만 지정해주세요. 검색어와 추가 조건의 사이즈가 다르면 하나를 지워주세요.',
   recommendation_declined:'요청에 따라 상품을 추천하지 않았습니다.',
   unsupported_color:'입력하신 색상은 아직 검색 조건으로 지원하지 않습니다. 색상 조건을 빼거나 다른 색으로 검색해 주세요.',
   unsupported_season:'한 번에 계절 하나를 선택하세요.',
   unsupported_exclusion:'제외 조건은 아직 해석하지 않습니다. 원하는 색상·핏만 입력해주세요.',
   currency:'원화 예산은 KRW에서 검색해주세요. 통화를 바꿀 때 임의 환산하지 않습니다.'
  };
  return messages[error.message]||(/budget/.test(error.message)?'예산은 ‘5만원 이하’처럼 상한 금액 하나로 입력해주세요.':'짧은 의류 조건만 입력해주세요. 연락처·이메일·사진·링크는 입력하지 마세요.');
 }
 function search(query=$('#shopping-query').value){
  seenUrls.clear();
  submittedQuery=query;
  // Clear the translation binding as well, so a later refresh cannot restore an old error.
  $('#shopping-style-advice').replaceChildren();tx('#shopping-query-status','');
  try{
   conditions=readConditions(query);requested=hasConditions(conditions);invalidQuery=false;
   if(!requested){if(!query.trim())conditions=null;render();renderCatalog();tx('#shopping-query-status','찾는 옷의 종류나 용도를 알려주세요. 예: 검정 슬랙스, 출근용 셔츠');return false;}
   render();if(catalogState==='idle')loadCatalog();else renderCatalog();return true;
  }catch(error){
   conditions=null;requested=false;invalidQuery=true;render();renderCatalog();
   tx('#shopping-query-status',queryClarification(error));
   return false;
  }
 }
 function advice(){
  let adviceConditions;try{adviceConditions=readConditions($('#shopping-query').value);}catch(error){tx('#shopping-query-status',queryClarification(error));return;}
  const consent=$('#shopping-analysis-consent').checked&&Boolean(metrics);
  const message=Q.term(adviceConditions,'ko')+(adviceConditions.budget!==null?' '+adviceConditions.budget+'원 이하':'');
  const answer=P.consult({message,language:I.language,intent:'style',preferences:{destination:destination(),category:adviceConditions.category},consents:{analysis:consent},...(consent?{metrics}:{})});
  const target=$('#shopping-style-advice');target.replaceChildren();const title=node('p');I.setText(title,'규칙 기반 무료 스타일 상담 · 생성형 AI/GPT 호출 없음');target.append(title);for(const a of answer.advice)target.append(node('p',a.text));
  if(consent){const ideas=Q.bodySuggestions(adviceConditions,{metrics,consent:true}),section=node('section');section.id='shopping-body-suggestions';section.append(node('h3',I.t('체형 참고 검색 제안 · 실제 상품 목록 아님')),node('p',I.t('선택하면 표시된 의류 검색어를 적용합니다. 판매처 이동은 공식 검색 버튼을 직접 누를 때만 실행하며 사진·신체 수치는 보내지 않습니다.')));
   const reasons={shoulder_balance:'사진의 어깨·골반 기준점 비율을 참고해 단정한 상의와 여유 있는 하의 조합을 비교해보세요.',light_layers:'사진상 비율을 참고해 가벼운 상의 레이어와 일자 하의 조합을 비교해보세요.',balanced_lengths:'사진상 비율을 참고해 상의 끝선과 바지 길이가 다른 조합을 비교해보세요.'};
   for(const idea of ideas){const item=node('article'),button=node('button',I.t('이 조건으로 옷 찾기'));button.type='button';button.dataset.bodySearch='';item.append(node('h4',Q.term(idea.conditions,I.language)),node('p',I.t(reasons[idea.reason])),node('p',I.t('사진 한 장으로 치수나 맞는 사이즈를 판정하지 않습니다. 실제 상품 실측·소재·반품 조건을 확인하세요.')));button.addEventListener('click',()=>{if(!$('#shopping-analysis-consent').checked||!metrics)return;if(bodyOriginalQuery===null)bodyOriginalQuery=$('#shopping-query').value;$('#shopping-query').value=Q.term(idea.conditions,'ko')+(idea.conditions.budget!==null?' '+idea.conditions.budget+'원 이하':'');search();$('#shopping-interpreted').scrollIntoView({block:'start'});});item.append(button);section.append(item);}target.append(section);
  }
  const note=node('p');I.setText(note,'상품을 보고 싶다면 조건을 입력한 뒤 의류 추천 받기를 눌러주세요.');target.append(note);
 }
 root.addEventListener('click',e=>{
  const productLink=e.target.closest('[data-catalog-buy],[data-catalog-source],[data-offer-buy]');
  if(productLink){
   const {catalogBuy,catalogSource,offerBuy}=productLink.dataset;
   let product;
   try{product=C.validateSnapshot(catalog).find(item=>item.id===(catalogBuy||catalogSource||offerBuy));}catch{}
   const expected=catalogSource?product?.sourceUrl:product?.productUrl;
   if(!e.isTrusted||!product||offerBuy&&product.stock!=='in_stock'||!C.safeUrl(expected)||productLink.href!==new URL(expected).href){e.preventDefault();renderCatalog();}
   return;
  }
  const a=e.target.closest('#shopping-search-results a');
  if(a&&(!e.isTrusted||!P.safeLink(a.href))){e.preventDefault();tx('#shopping-query-status','짧은 의류 조건만 입력해주세요. 연락처·이메일·사진·링크는 입력하지 마세요.');}
 });
 root.querySelectorAll('[data-shopping-preset]').forEach(button=>button.addEventListener('click',()=>{
  conversationFilters.clear();
  bodyOriginalQuery=null;
  for(const id of ['shopping-category','shopping-purpose','shopping-season','shopping-budget','shopping-size'])$('#'+id).value='';
  $('#shopping-currency').value='KRW';
  $('#shopping-query').value=button.dataset.shoppingPreset;
  search();
 }));
 const searchForm=$('#shopping-search-form'),resetSearch=node('button');
 resetSearch.id='shopping-search-reset';resetSearch.type='button';resetSearch.className='text-button';
 I.setText(resetSearch,'추천 초기화');searchForm.append(resetSearch);
 function resetRecommendations({preserveConversation=false,fullReset=false}={}){
  conversationFilters.clear();
  seenUrls.clear();conditions=null;requested=false;invalidQuery=false;submittedQuery='';bodyOriginalQuery=null;
  for(const id of ['shopping-query','shopping-category','shopping-purpose','shopping-season','shopping-budget','shopping-size'])$('#'+id).value='';
  $('#shopping-currency').value='KRW';$('#shopping-destination').value='KR';
  clearWearPreferences();
  // The full reset already notifies the conversation and fitting listeners.
  if(!fullReset){
   if(!preserveConversation)conversation?.clear();
   window.A1CatalogFitting?.clear();
  }
  $('#shopping-style-advice').replaceChildren();render();renderCatalog();
  if(!fullReset)$('#shopping-query').focus();
 }
 resetSearch.addEventListener('click',resetRecommendations);
 const requestConversation=message=>{
  const chat=$('#shopping-conversation');
  const wrapper=chat?.closest('details');
  if(wrapper)wrapper.open=true;
  return conversation?.ask(message);
 };
 const moreSearch=node('button');
 moreSearch.id='shopping-more';moreSearch.type='button';moreSearch.className='text-button';
 I.setText(moreSearch,'다른 상품 보기');searchForm.append(moreSearch);
 moreSearch.addEventListener('click',()=>requestConversation('다른 상품 보기'));
 function refinedSearchPhrase(message){
  const chat=window.A1ShoppingConversation;
  if(!conditions||!chat?.refine)return null;
  try{
   let parsed;
   try{parsed=Q.parse(message);}catch(error){if(!['unsupported_exclusion','unsupported_sleeve','unsupported_season'].includes(error.message))return null;}
   // Once results were requested, a named garment starts a new search. Before
   // that, the clothing answer completes the validated clarification criteria.
   if(requested&&parsed&&(parsed.type!=='clothing'||parsed.category!=='all'))return null;
   const next=chat.refine(message,conditions);
   return searchPhrase(next);
  }catch{return null;}
 }
 searchForm.addEventListener('submit',e=>{
  e.preventDefault();const message=$('#shopping-query').value,intent=window.A1ShoppingConversation?.requestIntent(message);
  if(intent==='reset'){resetRecommendations();return;}
  if(conversation&&['more','explain','compare','advice'].includes(intent)){
   $('#shopping-query').value=submittedQuery;return requestConversation(message);
  }
  const refined=refinedSearchPhrase(message);
  restoreConversationFilters();
  if(refined!==null)$('#shopping-query').value=refined;
  search(refined??message);
 });$('#shopping-style-button').addEventListener('click',advice);
 const restoreBodyQuery=()=>{if(bodyOriginalQuery!==null){const original=bodyOriginalQuery;bodyOriginalQuery=null;if(!disposed){$('#shopping-query').value=original;search();}}};
 $('#shopping-query').addEventListener('input',()=>{bodyOriginalQuery=null;});
 document.addEventListener('a1:analysis-ready',e=>{
  if(!P.validMetrics(e.detail?.metrics))return;
  metrics={...e.detail.metrics};
  const consent=$('#shopping-analysis-consent');
  consent.checked=false;
  if(proportionControl)proportionControl.setPhoto(window.A1PhotoProportions?.proportions()||metrics);else consent.disabled=false;
  restoreBodyQuery();$('#shopping-style-advice').replaceChildren();renderCatalog();
  const result=document.querySelector('#ai-result .ai-result-copy');
  if(result&&!$('#shopping-return')){const link=node('a');link.id='shopping-return';link.href='#shopping-analysis-consent';I.setText(link,'체형 분석을 참고해 옷 찾기');result.append(link);}
 });
 const clear=event=>{
  metrics=null;proportionControl?.clear();$('#shopping-analysis-consent').checked=false;$('#shopping-analysis-consent').disabled=true;
  if(event?.detail?.reason==='all'){
   resetRecommendations({fullReset:true});
   return;
  }
  // A different photo invalidates body data, not the person's explicit clothing size.
  const preserveSize=['photo-replacement','sample-photo'].includes(event?.detail?.reason);
  $('#shopping-style-advice').replaceChildren();comparison.clear();offerSelection=null;clearWearPreferences({preserveSize});restoreBodyQuery();if(!disposed)renderCatalog();
 };
 document.addEventListener('a1:analysis-cleared',clear);
 $('#shopping-analysis-consent').addEventListener('change',()=>{
  $('#shopping-style-advice').replaceChildren();
  if($('#shopping-analysis-consent').checked)proportionControl?.render();
  else{conversation?.clear();proportionControl?.clearManual();clearWearPreferences();restoreBodyQuery();}
  renderCatalog();
 });
 document.addEventListener('a1:language-changed',()=>{render();renderCatalog();if($('#shopping-style-advice').children.length)advice();});
 root.hidden=false;render();renderCatalog();
 window.addEventListener('pagehide',()=>{disposed=true;conversationFilters.clear();discoveryView?.clear();controller?.abort();controller=null;clearTimeout(expiryTimer);clear();conditions=null;requested=false;invalidQuery=false;submittedQuery='';
  for(const id of ['shopping-category','shopping-purpose','shopping-season','shopping-budget'])$('#'+id).value='';
  $('#shopping-currency').value='KRW';$('#shopping-destination').value='KR';catalog={version:1,generatedAt:null,products:[]};catalogState='idle';clearProductUI();$('#shopping-query').value='';$('#shopping-search-results').replaceChildren();$('#shopping-interpreted').replaceChildren();$('#shopping-interpreted').hidden=true;});
 // Safari can restore this document from BFCache. Reopen only public reads;
 // photos, measurements, consent and previous searches stay cleared.
 window.addEventListener('pageshow',event=>{if(event.persisted){disposed=false;render();renderCatalog();}});
 }
 if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',initialize,{once:true});
 document.addEventListener('a1:public-local-ready',initialize);document.addEventListener('a1:public-beta-ready',initialize);initialize();
})();
