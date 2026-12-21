'use strict';
function initializeProductLab(){
 const root=document.querySelector('#lab-root');
 const preview=Boolean(window.A1Preview),experience=window.A1Preview||(window.A1PublicLocal?.mode==='server-public-local'?window.A1PublicLocal:null)||(window.A1PublicBeta?.mode==='server-free-beta-local'?window.A1PublicBeta:null);
 const I=window.A1I18n,M=window.A1ProductMatching,$=s=>document.querySelector(s);
 if(!root||!experience||!I||!M||!window.A1ShoppingQuery||!window.A1ProductCatalog||!window.A1ProductDiscoveryView||root.dataset.initialized)return;
 root.dataset.initialized='true';root.dataset.loadState='initializing';
 if(preview)document.dispatchEvent(new CustomEvent('a1:policy-ready',{detail:{freeBetaMode:true}}));
 const dictionary={
  '옷만 나온 투명 배경 PNG를 권장합니다. 모델이나 배경이 있는 사진은 의류 영역을 선택할 수 있습니다.':'A transparent PNG showing only the garment works best. You can trace the garment if your photo includes a model or background.',
  '내 의류 사진으로 미리보기':'Preview my garment photo',
  '직접 촬영했거나 이용 권한이 있는 의류 사진을 선택하세요. 상품 정보·가격·구매 가능 여부를 검증한 자료가 아닙니다.':'Choose a garment photo you took or have permission to use. This does not verify product information, prices or availability.',
  '이 의류 사진을 기기 내 미리보기에 사용할 권한이 있습니다.':'I have permission to use this garment photo for an on-device preview.',
  '의류 사진 선택 · JPG/PNG/WebP, 12MB 이하':'Choose garment photo · JPG/PNG/WebP, up to 12MB',
  '얼굴을 제외한 분석 결과 사진과 선택한 의류 사진을 이 기기 안에서 겹쳐 보는 데 동의합니다. 외부로 전송하지 않습니다.':'I agree to overlay the cropped analysis photo and selected garment photo on this device. They are not sent outside this device.',
  '실제 의류 사진 로컬 2D 미리보기 · AI 착용 합성 아님':'Local 2D preview of a garment photo · not AI try-on',
  '몸에 가까운 상의를 입고 팔이 보이는 정면 사진에서 자세 맞춤이 잘 적용됩니다. 기존 옷을 지우거나 새 주름을 만들지는 않습니다.':'Pose alignment works best with a front-facing photo in a close-fitting top, with your arms visible. Existing clothes are not removed and new folds are not generated.',
  '의류 사진을 겹쳐 보기':'Overlay garment photo','가로 위치':'Horizontal position','세로 위치':'Vertical position','의류 회전':'Garment rotation','의류 투명도':'Garment opacity',
  '의류 숨기기 · 내 사진과 비교':'Hide garment · compare with my photo',
  '밝은 단색 배경 간단 제거 · 흰색 의류에는 사용하지 마세요.':'Simple light-background removal · do not use for white garments.',
  '의류 사진·미리보기 지우기':'Clear garment photo & preview',
  '기기에서 선택한 의류 사진':'Garment photo selected on this device',
  '의류 사진을 선택하기 전에 이용 권한을 확인해주세요.':'Confirm permission before selecting a garment photo.',
  'JPG·PNG·WebP 의류 사진을 12MB 이하로 선택해주세요.':'Choose a JPG, PNG or WebP garment photo up to 12MB.',
  '의류 사진을 열지 못했습니다. JPG·PNG 또는 사진의 스크린샷으로 다시 선택해주세요.':'The garment photo could not be opened. Try JPG, PNG or a screenshot.',
  '의류 사진이 너무 큽니다. 사진을 줄이거나 스크린샷을 사용해주세요.':'The garment photo is too large. Resize it or use a screenshot.',
  '의류 사진을 기기 안에서 준비하고 있습니다.':'Preparing the garment photo on this device.',
  '의류 사진을 준비했습니다. 내 사진 사용에 별도로 동의한 뒤 겹쳐보기를 누르세요.':'Garment photo ready. Separately consent to use your photo, then choose Overlay.',
  '먼저 이용 권한이 있는 의류 사진을 선택해주세요.':'First select a garment photo you have permission to use.',
  '내 사진 사용 동의를 직접 선택해주세요.':'Select the consent to use your photo yourself.',
  '의류 사진과 미리보기를 기기 메모리에서 지웠습니다.':'The garment photo and preview were cleared from device memory.',
  '의류 사진의 배경 제거에 실패했습니다. 배경 제거를 끄고 다시 시도해주세요.':'Background removal failed. Turn it off and retry.',
  '원본 사진은 기기 안에서 분석합니다. 분석 후 아래 무료 연구실에서 조건을 입력하세요.':'The original photo is analyzed on your device. Enter your preferences in the free lab below after analysis.',
  '사진상 2D 참고 비율이며 실제 치수·건강·의류 사이즈를 판단하지 않습니다. 원본 사진은 외부로 전송하지 않으며 연구실 기능은 무료입니다.':'These are 2D photo references, not measurements, health assessments or clothing sizes. The original photo stays on your device; lab features are free.',
  '기존 무료 베타로 돌아가기':'Back to the existing free beta','상품 추천과 피팅 연구실':'Product recommendation & fitting lab',
  '무료·비로그인 연구 프로토타입입니다. 실제 상품 데이터와 생성형 가상 피팅은 아직 연결하지 않았습니다.':'Free, anonymous research prototype. Real product feeds and generative virtual try-on are not connected.',
  '무료 베타 · 공식 상품 후보와 기기 내 사진 2D 미리보기입니다. 실제 AI 착용 합성·3D 상품 피팅은 제공하지 않습니다.':'Free beta · official product candidates and on-device photo overlays. Natural AI try-on and 3D retail-garment fitting are not provided.',
  '상품 후보와 기기 내 사진 2D 미리보기':'Product candidates and on-device photo overlays',
  '조건 입력 → 공식 상품 후보 → 기기 내 사진 2D 미리보기 → 판매처 확인':'Preferences → official product candidates → on-device photo overlay → check the seller',
  '사진 → 기존 기기 내 분석 → 조건 입력 → 출처·점수 비교 → 로컬 2D 배치 → 판매처 검색':'Photo → existing on-device analysis → preferences → source & score comparison → local 2D placement → retailer search',
  '2. 원하는 옷 조건':'2. Clothing preferences','컬렉션 · 선택사항':'Collection · optional','선택하지 않음':'No selection','상품당 예산':'Per-item budget','통화':'Currency','색상':'Color','선호 없음':'No preference','네이비':'Navy','블랙':'Black','화이트':'White','베이지':'Beige','용도':'Occasion','출근':'Work','일상':'Casual','행사':'Event','내가 확인한 의류 사이즈 · 선택사항':'Clothing size you have checked · optional','예: M':'e.g. M','피하고 싶은 디자인':'Designs to avoid','타이트':'Tight','크롭':'Cropped','로라이즈':'Low-rise','큰 로고':'Large logos',
  '분석된 두 비율을 이번 기기 내 추천 점수에 사용하는 데 동의합니다.':'I agree to use the two analysis ratios for this on-device matching score.',
  '사진 비율로 실제 치수나 정확한 사이즈를 추정하지 않습니다. 조건 일치 점수는 착용 성공 확률이 아닙니다.':'Photo ratios do not establish measurements or an exact clothing size. A condition-match score is not a fit probability.',
  '조건으로 추천 정렬':'Rank by my preferences','3. 상품별 추천과 비교':'3. Product matching & comparison',
  '승인된 실제 상품 자료가 없습니다. 공식 검색을 대안으로 이용하세요.':'No approved real product data is available. Use official searches as a fallback.',
  '격리된 가상 상품 3개로 흐름 시험':'Test the flow with 3 isolated fictional garments','실제 상품 준비 상태로 돌아가기':'Return to real product availability',
  '4. 로컬 2D 배치 실험':'4. Local 2D placement experiment',
  '실제 AI 가상 착용이 아닙니다. 선택한 시험 의류 도식을 분석 결과 이미지에 배치하는 화면 설계입니다. 착용감·사이즈를 보장하지 않습니다.':'This is not AI virtual try-on. It places a test garment diagram over the analysis result image as a UI prototype. Fit and size are not guaranteed.',
  '분석 결과 이미지를 기기 안에서만 2D 배치에 사용하는 데 동의합니다. 외부 전송에는 동의하지 않습니다.':'I agree to use the analysis result image only for on-device 2D placement. I do not consent to external transmission.',
  '로컬 2D 배치 보기':'Show local 2D placement','의류 위치':'Garment position','의류 크기':'Garment scale','가상 상품 도식의 로컬 배치 참고 이미지':'Local reference placement of a fictional garment diagram',
  '5. 판매처 확인':'5. Check the retailer','실제 상품을 확보하면 출처가 확인된 개별 구매 URL을 표시합니다. 현재는 개인정보 없는 공식 검색만 제공합니다.':'Verified individual purchase URLs can be shown once real products are available. For now, only official searches without personal data are provided.',
  '사진·분석·조건·배치 모두 지우기':'Clear photo, analysis, preferences & placement','사진·분석 비율·조건·결과를 서버나 브라우저 저장소에 보관하지 않습니다. 언어 설정만 기존 방식으로 유지합니다.':'Photos, ratios, preferences and results are not saved to a server or browser storage. Only the existing language preference is persisted.',
  '가상 시험 자료 · 실제 판매 상품 아님':'Fictional test data · not a real sale listing','시험 금액':'Fictional test amount','조건 일치 점수':'Condition-match score','목록 사이즈':'Listed sizes','정보 없음':'Unknown','시험 자료 시각':'Fixture timestamp','비교에 추가':'Add to comparison','2D 배치 대상으로 선택':'Select for 2D placement','조건에 맞는 시험 자료가 없습니다.':'No fixture matches these preferences.',
  '실제 상품 자료 준비 중 · 가상 시험 모드가 켜져 있습니다.':'Real product data is being prepared · fictional fixture mode is on.',
  '분석·시험 상품 선택·기기 내 이미지 사용 동의를 먼저 확인해주세요.':'First complete analysis, select a fixture and agree to on-device image use.',
  '분석 비율 사용에 동의하려면 먼저 사진을 분석해주세요.':'Analyze a photo before consenting to use its ratios.',
  '입력 조건을 확인해주세요.':'Check your preferences.','시험 결과를 갱신했습니다. 실제 상품·가격 정보가 아닙니다.':'Fixture results updated. These are not real product or price records.',
  '자료 출처':'Source','로컬 원본 도식 · 시험용':'Original local diagram · fixture only','상품명':'Name','점수':'Score','금액':'Amount','사이즈':'Size',
  '선택된 시험 의류':'Selected fictional garment','2D 참고 배치 · 생성형 피팅 아님':'2D reference placement · not generative try-on','배치 이미지를 준비하지 못했습니다.':'The placement image could not be prepared.',
  '상품 카드에서 비교에 추가를 눌러주세요.':'Choose Add to comparison on a garment card.',
  '시험 의류 3개를 표시했습니다. 실제 판매 상품이 아닙니다.':'Three fictional garments are shown. They are not real sale listings.',
  '현재 조건으로 일부 시험 의류가 제외됐습니다. 3개 모두 보려면 시험 조건으로 보기를 누르세요.':'Some fixtures were excluded by your preferences. Choose Show all 3 with test preferences to see them all.',
  '시험 조건으로 3개 모두 보기':'Show all 3 with test preferences',
  '시험 의류는 KRW 자료입니다. 통화·예산·사이즈·피할 디자인 조건 때문에 표시할 자료가 없습니다. 시험 조건으로 보거나 조건을 수정해주세요.':'Fixtures use KRW. Currency, budget, size or excluded designs leave no matches. Use test preferences or edit your conditions.',
  '조건 입력 오류: 예산은 0 이상의 정수로 입력하고 통화·사이즈를 확인해주세요.':'Invalid preferences: enter a whole-number budget of zero or more and check currency and size.',
  '추천 표시 오류가 발생했습니다. 시험 조건으로 다시 시도하거나 페이지를 새로 열어주세요.':'The recommendations could not be displayed. Retry with test preferences or reopen the page.',
  '의류 도식을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 의류 이미지 다시 불러오기를 눌러주세요.':'The garment diagram could not load. Check your connection and choose Reload garment image.',
  '의류 이미지 다시 불러오기':'Reload garment image',
  '먼저 시험 의류를 선택해주세요. 위 의류 목록에서 2D 배치 대상으로 선택을 누르세요.':'First choose a fictional garment using Select for 2D placement in the list.',
  '먼저 사진 분석을 완료해주세요. 사진은 이 기기 안에서만 사용합니다.':'First complete photo analysis. Your photo stays on this device.',
  '사진 사용 동의가 필요합니다. 아래 동의 항목을 직접 선택해주세요.':'Photo-use consent is required. Select the consent checkbox yourself.',
  '시험 의류를 선택했습니다. 사진 사용에 동의하면 아래에 큰 2D 결과가 표시됩니다.':'Garment selected. Agree to photo use to display a large 2D result below.',
  '2D 이미지 처리에 실패했습니다. 사진 분석과 의류 선택을 확인하고 다시 눌러주세요.':'2D image processing failed. Check photo analysis and garment selection, then retry.',
  '시험 의류 선택하기':'Choose a fictional garment',
  '먼저 의류 선택 → 사진 사용 동의 → 큰 2D 결과 확인':'Choose a garment → consent to photo use → view the large 2D result',
  '결과 이미지 · 기기 내 2D 도식 배치, AI 착용 합성 아님':'Result image · on-device 2D diagram, not AI try-on',
  '2D 결과만 지우기':'Clear only the 2D result',
  '3D 샘플 · 선택한 의류 미적용':'3D sample · selected garment is not applied',
  '디자인 세부 정보 미확인':'Design details unknown',
  '범위 내 예산':'Within budget','선택한 스타일 일치':'Selected style matches','선택한 색상 일치':'Selected color matches','선택한 용도 일치':'Selected occasion matches','상품 목록의 사이즈 표기 일치':'Listed size label matches','선택한 컬렉션 일치':'Selected collection matches','동의한 사진상 비율의 참고 규칙 일치':'Consented photo-ratio reference rule matches',
  '판매처 사이즈표·의류 실측 확인 필요':'Check the retailer size chart and garment measurements','점수는 실제 착용 확률이 아님':'The score is not a fit probability','상품 금액만 비교 · 배송·세금 별도':'Item amount only · shipping and taxes excluded','용도 정보 미확인':'Occasion data unknown','사이즈 정보 미확인':'Size data unknown','사진 비율은 신체 치수가 아님':'Photo ratios are not body measurements'
 };
 I.register(dictionary);
 const t=s=>I.t(s),tx=(el,s)=>I.setText(typeof el==='string'?$(el):el,s);
 const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const reasonLabels={within_budget:'범위 내 예산',style_match:'선택한 스타일 일치',color_match:'선택한 색상 일치',occasion_match:'선택한 용도 일치',listed_size_match:'상품 목록의 사이즈 표기 일치',collection_match:'선택한 컬렉션 일치',photo_ratio_reference:'동의한 사진상 비율의 참고 규칙 일치'};
 const warningLabels={design_unknown:'디자인 세부 정보 미확인',check_size_chart:'판매처 사이즈표·의류 실측 확인 필요',not_fit_probability:'점수는 실제 착용 확률이 아님',shipping_tax_extra:'상품 금액만 비교 · 배송·세금 별도',occasion_unknown:'용도 정보 미확인',size_unknown:'사이즈 정보 미확인',photo_ratios_not_measurements:'사진 비율은 신체 치수가 아님'};
 let metrics=null,fixtures=false,rows=[],ranked=[],selected=null,compare=new Set(),generation=0,recommendationRequested=false,acceptedPreferences=null;
 const fitCanvas=$('#lab-fit-canvas'),form=$('#lab-preferences');
 if(!preview){
  for(const id of ['lab-fixtures','lab-show-all','lab-reload-image']){$('#'+id).hidden=true;$('#'+id).disabled=true;}
  for(const child of $('#lab-fitting').children)if(child.id!=='lab-local-photo-fitting'&&child.tagName!=='H2')child.hidden=true;
  $('#lab-local-photo-fitting').hidden=false;
  $('#lab-comparison').hidden=true;
  // The product card opens a selected-garment tool, not a second catalog or
  // the internal fixture/research walkthrough.
  form.closest('section').hidden=true;
  $('#lab-catalog').hidden=true;
  $('#lab-searches').closest('section').hidden=true;
  const fittingHeading=$('#lab-fitting > h2');
  if(fittingHeading)tx(fittingHeading,'선택한 의류로 2D 미리보기');
  const intro=root.querySelector('.lab-intro'),notes=intro?.querySelectorAll('p');
  if(intro)intro.hidden=true;
 }
 let catalog={version:1,generatedAt:null,products:[]},catalogState='idle',catalogRevision=0,catalogController=null,catalogDisposed=false,catalogExpiryTimer;
 let sponsored=[],registeredCount=0;
 I.register({
  '선택한 의류로 2D 미리보기':'2D preview of your selected garment',
  '스타일·색상·용도·사이즈 중 원하는 조건을 선택해주세요. 기본 예산만으로 의류를 표시하지 않습니다.':'Choose a style, color, purpose or size. The default budget alone does not display clothing.',
  '내 사진 · AI 분석 또는 직접 준비':'My photo · analyzed or manually prepared',
  '얼굴을 제외한 내 사진과 선택한 의류 사진을 이 기기 안에서 겹쳐 보는 데 동의합니다. 외부로 전송하지 않습니다.':'I agree to overlay my face-cropped photo and the selected garment on this device. Neither image is sent outside this device.',
  '등록 상품 자료를 확인하고 있습니다.':'Checking registered product data.',
  '현재 검증된 실제 상품 0개 · 공식 검색을 대안으로 이용하세요.':'Currently 0 verified real products · use official searches as a fallback.',
  '승인된 상품 피드 0개 · 아래 공식페이지 확인 후보를 이용하세요.':'0 approved-feed products · use the official-page candidates below.',
  '체형 참고 조건으로 후보 찾기 · 실제 치수·사이즈 판정 아님':'Find candidates using body-reference conditions · not measurements or sizing',
  '아래 조건을 직접 선택하면 공식페이지 후보의 종류·핏 필터에 적용합니다. 사진·비율 수치는 판매처로 보내지 않습니다.':'Choose a condition below to apply clothing type and fit filters to official-page candidates. Photos and ratio values are not sent to sellers.',
  '상품 자료를 확인하지 못했습니다. 다시 확인하거나 공식 검색을 이용하세요.':'Product data could not be verified. Retry or use official searches.',
  '상품 자료 다시 확인':'Retry product data',
  '삭제된 추천 자료는 다시 확인 버튼으로 불러올 수 있습니다.':'Use Retry product data to load recommendations again after clearing.',
  '등록 상품의 확인 시각이 만료됐습니다. 다시 확인하거나 공식 검색을 이용하세요.':'The registered product verification has expired. Retry or use official searches.',
  '조건에 맞는 실제 상품이 없습니다. 예산·통화·색상·사이즈와 피할 디자인을 확인하세요.':'No real products match these preferences. Check budget, currency, color, size and excluded designs.',
  '등록 상품 {total}개 · 일반 추천 {count}개 · 광고 {sponsored}개':'{total} registered products · {count} organic recommendations · {sponsored} ads',
  '광고 · 일반 추천과 별도':'Ads · separate from organic recommendations',
  '등록 실제 상품 · 승인 자료 기준':'Registered real product · based on approved data',
  '상품 가격':'Item price','판매처':'Retailer','마지막 확인':'Last checked','공개 표시 허가 확인':'Display permission reviewed',
  '판매처에서 상품 보기':'View product at the retailer',
  '가격 미확인':'Price unknown',
  '선택한 상품으로 사진 미리보기':'Preview this product on my photo',
  '이 상품 이미지는 피팅 사용 허가가 확인되지 않았습니다.':'Fitting permission for this product image has not been verified.',
  '상품 이미지가 열리지 않습니다. 판매처에서 확인하세요.':'The product image did not load. Check it at the seller.',
  '상품 자료를 다시 확인한 뒤 선택해주세요.':'Recheck the product data before selecting.',
  '선택 후보 비교 · 동일 상품 최저가 비교가 아닙니다.':'Selected candidate comparison · not a same-item lowest-price comparison.',
  '판매자 사이즈표 · 의류 실측':'Seller size chart · garment measurements',
  '판매자 사이즈표 · 신체 기준':'Seller size chart · body reference',
  '사이즈표 미제공':'Size chart not supplied',
  '실제 착용감·사이즈를 보장하지 않습니다.':'Actual fit and size are not guaranteed.',
  '제휴 링크 · 구매 시 수수료가 발생할 수 있습니다.':'Affiliate link · purchases may generate commission.',
  '광고':'Ad','비교에서 제외':'Remove from comparison','판매처별 같은 상품 비교':'Compare the same product across sellers',
  '동일 상품·옵션의 판매처별 비교':'Seller comparison for the same item and variant',
  '동일 상품으로 확인된 다른 판매처 자료가 없습니다.':'No other seller is confirmed for the same item.',
  '배송비':'Shipping','세금':'Tax','관세':'Duties','예상 합계':'Estimated total','미확인':'Unknown',
  '미확인 비용을 0으로 계산하지 않습니다. 최종 금액·배송·반품 조건은 판매처에서 확인하세요.':'Unknown costs are not treated as zero. Check final totals, shipping and returns at the seller.'
 });
 const catalogRetry=node('button');catalogRetry.type='button';catalogRetry.id='lab-catalog-retry';I.setText(catalogRetry,'상품 자료 다시 확인');catalogRetry.hidden=true;$('#lab-products').before(catalogRetry);
 const sponsoredSection=node('section');sponsoredSection.id='lab-sponsored';sponsoredSection.hidden=true;
 const sponsoredHeading=node('h3');I.setText(sponsoredHeading,'광고 · 일반 추천과 별도');const sponsoredGrid=node('div');sponsoredGrid.className='lab-products';sponsoredSection.append(sponsoredHeading,sponsoredGrid);
 const offerComparison=node('section');offerComparison.id='lab-offer-comparison';offerComparison.hidden=!preview;$('#lab-comparison').after(offerComparison);$('#lab-products').after(sponsoredSection);
 const observedTarget=node('section');observedTarget.id='lab-observed-products';$('#lab-catalog').append(observedTarget);
 const observedIdeas=node('section');observedIdeas.id='lab-body-reference-ideas';observedIdeas.hidden=true;observedTarget.before(observedIdeas);
 const observedView=window.A1ProductDiscoveryView?.create(observedTarget);let observedChoice=null;
 const photoProfile=p=>p.bodyConsent&&M.validMetrics(metrics)
  ? window.A1ProportionProfile?.build(window.A1PhotoProportions?.proportions()||metrics) : undefined;
 function updateObserved(p){
  if(!observedView)return;
  if(!recommendationRequested||fixtures||catalogDisposed||catalogState==='idle'){observedIdeas.hidden=true;observedIdeas.replaceChildren();observedView.clear();return;}
  const base={type:'clothing',category:'all',fit:'any',purpose:{work:'work',event:'event',casual:'daily'}[p.occasion]||'any',color:p.color,gender:['men','women'].includes(p.gender)?p.gender:'all',budget:p.budget,currency:p.currency,style:p.style,occasion:p.occasion,size:p.size};
  const profile=photoProfile(p);
  observedIdeas.replaceChildren();observedIdeas.hidden=true;
  if(p.bodyConsent&&M.validMetrics(metrics)&&window.A1ShoppingQuery){
   observedIdeas.hidden=false;observedIdeas.append(node('h3',t('체형 참고 조건으로 후보 찾기 · 실제 치수·사이즈 판정 아님')),node('p',t('아래 조건을 직접 선택하면 공식페이지 후보의 종류·핏 필터에 적용합니다. 사진·비율 수치는 판매처로 보내지 않습니다.')));
   for(const idea of window.A1ShoppingQuery.bodySuggestions(base,{metrics,consent:true})){
    const choose=node('button',window.A1ShoppingQuery.term(idea.conditions,I.language));choose.type='button';choose.dataset.labBodyIdea=idea.conditions.type;
    choose.addEventListener('click',()=>{if(!$('#lab-body-consent').checked)return;observedChoice={type:idea.conditions.type,category:idea.conditions.category,fit:idea.conditions.fit};observedView.search({...base,...observedChoice},{profile,requested:true});observedTarget.scrollIntoView({block:'start',behavior:'auto'});});observedIdeas.append(choose);
   }
  }else observedChoice=null;
  observedView.search({...base,...(observedChoice||{})},{profile,requested:true});
 }
 const reveal=target=>{const el=typeof target==='string'?$(target):target;if(!el)return;
  el.setAttribute('tabindex','-1');const html=document.documentElement,previous=html.style.scrollBehavior;html.style.scrollBehavior='auto';
  const header=document.querySelector('body>header'),offset=(header?.getBoundingClientRect().height||0)+16;
  window.scrollTo(0,Math.max(0,scrollY+el.getBoundingClientRect().top-offset));el.focus({preventScroll:true});html.style.scrollBehavior=previous;
 };
 const notify=message=>{tx('#lab-status',message);};
 function showAll(){if(!preview)return;const bodyConsent=$('#lab-body-consent').checked;form.reset();$('#lab-body-consent').checked=bodyConsent;fixtures=true;rows=makeFixtures();update();reveal('#lab-products');}
 $('#lab-show-all').addEventListener('click',showAll);
 $('#lab-pick-garment').addEventListener('click',()=>{if(!preview){reveal('#lab-local-photo-fitting');return;}if(!fixtures){fixtures=true;rows=makeFixtures();update();}reveal(ranked.length?'#lab-products':'#lab-catalog');});
 document.addEventListener('a1:lab-navigate',e=>{const target=e.detail?.target;if(!['#lab-preferences','#lab-comparison','#lab-fitting','#lab-local-photo-fitting'].includes(target)||!preview&&!['#lab-preferences','#lab-local-photo-fitting'].includes(target))return;
  if(target==='#lab-preferences')form.closest('section').hidden=false;
  if(target==='#lab-fitting'&&!selected){reveal('#lab-local-photo-fitting');}else reveal(target);
 });
 function eraseFit(){generation++;fitCanvas.width=fitCanvas.height=1;fitCanvas.hidden=true;$('#lab-fit-result').hidden=true;$('#lab-fit-status').textContent='';}
 function makeFixtures(){const now=Date.now();return [
  {id:'LAB-A',name:'LAB SHIRT A',brand:'A1 FICTIONAL',price:59000,styles:['classic','minimal'],occasions:['work'],sizes:['M'],tags:['straight']},
  {id:'LAB-B',name:'LAB SHIRT B',brand:'A1 FICTIONAL',price:89000,styles:['casual'],occasions:['casual'],sizes:[],tags:['relaxed']},
  {id:'LAB-C',name:'LAB SHIRT C',brand:'A1 FICTIONAL',price:29000,styles:['streetwear'],occasions:['casual'],sizes:['M','L'],tags:['cropped','logos']}
 ].map(p=>({...p,fixture:true,designTagsComplete:true,currency:'KRW',color:'navy',gender:'unisex',stock:'in_stock',checkedAt:now,expiresAt:now+1800000,productUrl:null,imageUrl:'assets/lab-garment.svg',source:'original-local-fixture'}));}
 function input(){const v=Object.fromEntries(new FormData(form));return {style:v.style,gender:v.gender,budget:Number(v.budget),currency:v.currency,color:v.color,occasion:v.occasion,size:v.size,avoid:new FormData(form).getAll('avoid'),bodyConsent:$('#lab-body-consent').checked,...($('#lab-body-consent').checked?{metrics}:{})};}
 const catalogApi=()=>window.A1ProductCatalog;
 const money=product=>Number.isFinite(product.price)?product.price.toLocaleString(I.locale)+' '+product.currency:t('가격 미확인');
 function currentProduct(id){try{return catalogApi().validateSnapshot(catalog).find(product=>product.id===id)||null;}catch{return null;}}
 function approvedChart(target,product){
  if(!product.sizeChart?.rows?.length||product.sizeChart.kind==='unknown'){target.append(node('p',t('사이즈표 미제공')));return;}
  const details=node('details'),summary=node('summary',t(product.sizeChart.kind==='garment'?'판매자 사이즈표 · 의류 실측':'판매자 사이즈표 · 신체 기준'));details.append(summary);
  for(const row of product.sizeChart.rows)details.append(node('p',row.size+' · '+Object.entries(row).filter(([key])=>key!=='size').map(([key,value])=>key+': '+value+' cm').join(' / ')));
  details.append(node('p',t('실제 착용감·사이즈를 보장하지 않습니다.')));target.append(details);
 }
 function compareOffers(product){
  if(!preview)return;
  offerComparison.replaceChildren();
  const current=currentProduct(product.id),O=window.A1OfferComparison;if(!current||!O){notify('상품 자료를 다시 확인한 뒤 선택해주세요.');update();return;}
  const result=O.compare(catalog.products.filter(p=>!p.commercial?.sponsored),current,{destination:'KR',currency:current.currency,now:Date.now()});
  offerComparison.append(node('h3',t('동일 상품·옵션의 판매처별 비교')));
  if(result.status!=='exact_variant'||new Set(result.rows.map(row=>row.retailerName)).size<2){offerComparison.append(node('p',t('동일 상품으로 확인된 다른 판매처 자료가 없습니다.')));return;}
  const table=node('table'),head=node('tr');for(const label of ['판매처','상품 가격','배송비','세금','관세','예상 합계'])head.append(node('th',t(label)));table.append(head);
  for(const row of result.rows){const tr=node('tr');for(const value of [row.retailerName,...['price','shipping','tax','duties','total'].map(key=>Number.isFinite(row[key])?row[key].toLocaleString(I.locale)+' '+row.currency:t('미확인'))])tr.append(node('td',value));table.append(tr);}
  offerComparison.append(table,node('p',t('미확인 비용을 0으로 계산하지 않습니다. 최종 금액·배송·반품 조건은 판매처에서 확인하세요.')));reveal(offerComparison);
 }
 function approvedCard(row,kind='organic'){
  const {product}=row,card=node('article');card.className='lab-approved-card';card.dataset.labCatalogProduct=product.id;card.dataset.labCatalogKind=kind;
  card.append(node('p',t(kind==='sponsored'?'광고 · 일반 추천과 별도':'등록 실제 상품 · 승인 자료 기준')));
  const image=node('img');image.src=product.imageUrl;image.alt=product.name;image.referrerPolicy='no-referrer';image.loading='lazy';
  image.addEventListener('error',()=>{image.hidden=true;card.append(node('p',t('상품 이미지가 열리지 않습니다. 판매처에서 확인하세요.')));});
  card.append(image,node('h3',product.name),node('p',product.brand+' · '+product.retailerName),node('p',t('상품 가격')+': '+money(product)),node('p',t('목록 사이즈')+': '+(product.sizes.join(', ')||t('정보 없음'))));
  card.append(node('p',t('조건 일치 점수')+': '+row.score+' / 100'));const reasons=node('ul');for(const code of row.reasons||[])reasons.append(node('li',t(reasonLabels[code]||'정보 없음')));
  for(const reason of row.proportionReasons||[]){const copy=window.A1ProductDiscoveryView?.proportionText(reason,{evidence:true});if(copy)reasons.append(node('li',copy));}
  card.append(reasons);
  const warnings=node('ul');for(const code of row.warnings||[])warnings.append(node('li',t(warningLabels[code]||'정보 없음')));card.append(warnings);approvedChart(card,product);
  card.append(node('p',t('마지막 확인')+': '+new Date(product.checkedAt).toLocaleString(I.locale)),node('p',t('공개 표시 허가 확인')));
  if(product.commercial?.affiliate)card.append(node('p',t('제휴 링크 · 구매 시 수수료가 발생할 수 있습니다.')+' '+product.commercial.label));
  if(product.commercial?.sponsored&&product.commercial.label)card.append(node('p',product.commercial.label));
  for(const [field,label]of [['productUrl','판매처에서 상품 보기'],['sourceUrl','자료 출처']]){
   const detail=field==='productUrl',link=node('a',t(label));link.href=product[field];link.rel=(detail&&(product.commercial?.sponsored||product.commercial?.affiliate)?'sponsored ':'')+'noopener noreferrer';link.referrerPolicy='no-referrer';
   if(detail)link.dataset.labCatalogBuy=product.id;else link.dataset.labCatalogSource=product.id;
   link.addEventListener('click',event=>{const latest=currentProduct(product.id);if(!event.isTrusted||!latest||link.href!==new URL(latest[field]).href){event.preventDefault();update();}});card.append(link);
  }
  const expected=catalogApi().fittingProduct(catalog,product.id);
  if(expected){
   const fit=node('button',t('선택한 상품으로 사진 미리보기'));fit.type='button';fit.dataset.labCatalogFit=product.id;
   fit.addEventListener('click',event=>{if(!event.isTrusted)return;if(!catalogApi().fittingProduct(catalog,product.id)||!window.A1CatalogFitting){notify('상품 자료를 다시 확인한 뒤 선택해주세요.');update();return;}window.A1CatalogFitting.open(product.id,expected);});card.append(fit);
  }else card.append(node('p',t('이 상품 이미지는 피팅 사용 허가가 확인되지 않았습니다.')));
  if(preview&&kind==='organic'){
   const button=node('button',t(compare.has(product.id)?'비교에서 제외':'비교에 추가'));button.type='button';button.dataset.labCatalogCompare=product.id;button.setAttribute('aria-pressed',String(compare.has(product.id)));
   button.addEventListener('click',()=>{if(!currentProduct(product.id)){update();return;}if(compare.has(product.id))compare.delete(product.id);else if(compare.size<3)compare.add(product.id);render();});card.append(button);
   if(window.A1OfferComparison?.identity(product)){const exact=node('button',t('판매처별 같은 상품 비교'));exact.type='button';exact.dataset.labOfferCompare=product.id;exact.addEventListener('click',()=>compareOffers(product));card.append(exact);}
  }
  return card;
 }
 function renderApproved(){
  const target=$('#lab-products');target.replaceChildren();sponsoredGrid.replaceChildren();
  catalogRetry.hidden=!['error','idle'].includes(catalogState);sponsoredSection.hidden=true;
  if(!recommendationRequested){catalogRetry.hidden=true;$('#lab-catalog').hidden=true;$('#lab-catalog-state').textContent='';$('#lab-comparison').replaceChildren();return;}
  $('#lab-catalog').hidden=false;
  if(catalogState!=='ready'){
   tx('#lab-catalog-state',catalogState==='error'?'상품 자료를 확인하지 못했습니다. 다시 확인하거나 공식 검색을 이용하세요.':catalogState==='idle'?'삭제된 추천 자료는 다시 확인 버튼으로 불러올 수 있습니다.':'등록 상품 자료를 확인하고 있습니다.');renderComparison();return;
  }
  if(!registeredCount){tx('#lab-catalog-state',catalog.products.length?'등록 상품의 확인 시각이 만료됐습니다. 다시 확인하거나 공식 검색을 이용하세요.':'승인된 상품 피드 0개 · 아래 공식페이지 확인 후보를 이용하세요.');catalogRetry.hidden=false;renderComparison();return;}
  I.setText($('#lab-catalog-state'),'등록 상품 {total}개 · 일반 추천 {count}개 · 광고 {sponsored}개',{total:registeredCount,count:ranked.length,sponsored:sponsored.length});
  if(!ranked.length)target.append(node('p',t('조건에 맞는 실제 상품이 없습니다. 예산·통화·색상·사이즈와 피할 디자인을 확인하세요.')));
  for(const row of ranked)target.append(approvedCard(row));
  sponsoredSection.hidden=!sponsored.length;for(const row of sponsored)sponsoredGrid.append(approvedCard(row,'sponsored'));
  renderComparison();
 }
 function renderComparison(){const target=$('#lab-comparison');target.replaceChildren();if(!preview)return;const items=ranked.filter(r=>compare.has(r.product.id));if(!items.length){target.append(node('p',t('상품 카드에서 비교에 추가를 눌러주세요.')));return;}
  if(!fixtures){
   target.append(node('h3',t('선택 후보 비교 · 동일 상품 최저가 비교가 아닙니다.')));const table=node('table'),head=node('tr');for(const label of ['상품명','점수','상품 가격','사이즈','판매처','마지막 확인'])head.append(node('th',t(label)));table.append(head);
   for(const {product,score}of items){const tr=node('tr');for(const value of [product.name,String(score),money(product),product.sizes.join(', ')||t('정보 없음'),product.retailerName,new Date(product.checkedAt).toLocaleString(I.locale)])tr.append(node('td',value));table.append(tr);}target.append(table);for(const {product}of items)approvedChart(target,product);return;
  }
  const table=node('table'),head=node('tr');for(const label of ['상품명','점수','금액','사이즈','자료 출처'])head.append(node('th',t(label)));table.append(head);
  for(const {product:p,score}of items){const tr=node('tr');for(const value of [p.name,score+' / 100',t('시험 금액')+' '+p.price.toLocaleString(I.locale)+' '+p.currency,p.sizes.join(', ')||t('정보 없음'),t('로컬 원본 도식 · 시험용')])tr.append(node('td',value));table.append(tr);}target.append(table);
 }
 function render(){
  if(!fixtures){$('#lab-show-all').hidden=true;tx('#lab-fixtures','격리된 가상 상품 3개로 흐름 시험');renderApproved();return;}
  catalogRetry.hidden=true;sponsoredSection.hidden=true;offerComparison.replaceChildren();
  const target=$('#lab-products');target.replaceChildren();
  tx('#lab-catalog-state',fixtures?'실제 상품 자료 준비 중 · 가상 시험 모드가 켜져 있습니다.':'승인된 실제 상품 자료가 없습니다. 공식 검색을 대안으로 이용하세요.');
  tx('#lab-fixtures',fixtures?'실제 상품 준비 상태로 돌아가기':'격리된 가상 상품 3개로 흐름 시험');
  $('#lab-show-all').hidden=!fixtures||ranked.length===3;
  if(fixtures&&!ranked.length)target.append(node('p',t('시험 의류는 KRW 자료입니다. 통화·예산·사이즈·피할 디자인 조건 때문에 표시할 자료가 없습니다. 시험 조건으로 보거나 조건을 수정해주세요.')));
  for(const row of ranked){const p=row.product,card=node('article');card.className='lab-card';card.dataset.labProduct=p.id;
   const badge=node('p',t('가상 시험 자료 · 실제 판매 상품 아님'));badge.className='lab-fixture';card.append(badge,node('h3',p.name));
   const image=node('img');image.src=p.imageUrl;image.alt=t('로컬 원본 도식 · 시험용');image.width=400;image.height=500;
   image.addEventListener('error',()=>{image.hidden=true;const message=node('p',t('의류 도식을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 의류 이미지 다시 불러오기를 눌러주세요.'));message.setAttribute('role','alert');card.append(message);notify('의류 도식을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 의류 이미지 다시 불러오기를 눌러주세요.');$('#lab-reload-image').hidden=false;});card.append(image);
   const score=node('p',t('조건 일치 점수')+': '+row.score+' / 100');score.className='lab-score';card.append(score,node('p',t('시험 금액')+': '+p.price.toLocaleString(I.locale)+' '+p.currency),node('p',t('목록 사이즈')+': '+(p.sizes.join(', ')||t('정보 없음'))));
   const reasons=node('ul');for(const code of row.reasons)reasons.append(node('li',t(reasonLabels[code])));card.append(reasons);
   const warnings=node('ul');warnings.className='lab-warnings';for(const code of row.warnings)warnings.append(node('li',t(warningLabels[code])));card.append(warnings,node('p',t('시험 자료 시각')+': '+new Date(p.checkedAt).toLocaleString(I.locale)));
   const comparison=node('button',t('비교에 추가'));comparison.type='button';comparison.dataset.labCompare=p.id;comparison.setAttribute('aria-pressed',String(compare.has(p.id)));
   comparison.addEventListener('click',()=>{if(compare.has(p.id))compare.delete(p.id);else if(compare.size<3)compare.add(p.id);render();});
   const fit=node('button',t('2D 배치 대상으로 선택'));fit.type='button';fit.dataset.labSelect=p.id;fit.addEventListener('click',()=>{selected=p;$('#lab-fit-consent').checked=false;eraseFit();tx('#lab-selected','선택된 시험 의류');$('#lab-selected').append(document.createTextNode(': '+p.name));tx('#lab-fit-status','시험 의류를 선택했습니다. 사진 사용에 동의하면 아래에 큰 2D 결과가 표시됩니다.');reveal('#lab-fit-flow');});const avatar=node('a',t('3D 샘플 · 선택한 의류 미적용'));avatar.href='/gltf-proof';avatar.dataset.avatarGarment=p.id;card.append(comparison,fit,avatar);target.append(card);
  }
  renderComparison();
 }
 function update(){try{const p=M.preferences(acceptedPreferences||input());sponsored=[];registeredCount=0;offerComparison.replaceChildren();
   if(fixtures)ranked=M.rank(rows,p,{mode:'fixture'}).matches;
   else if(catalogState==='ready'){
    const C=catalogApi(),now=Date.now(),profile=photoProfile(p);registeredCount=C.validateSnapshot(catalog,now).length;
    const conditions={type:'clothing',category:'all',style:p.style,gender:p.gender,budget:p.budget,currency:p.currency,color:p.color,occasion:p.occasion};
    const result=C.search(catalog,conditions,{now,size:p.size,bodyConsent:p.bodyConsent,profile,...(p.bodyConsent?{metrics:p.metrics}:{})});
    // The shared catalog engine keeps advertisements separate. Preserve the
    // lab's existing excluded-design rules when scoring the approved rows.
    ranked=M.rank(result.matches.map(row=>row.product),p,{now,mode:'approved',profile}).matches;
    sponsored=M.rank(result.sponsored.map(row=>row.product),p,{now,mode:'approved',profile}).matches;
   }else ranked=[];
   if(selected&&!ranked.some(r=>r.product.id===selected.id)){selected=null;eraseFit();$('#lab-selected').textContent='';}
   compare=new Set([...compare].filter(id=>ranked.some(r=>r.product.id===id)));render();updateObserved(p);$('#lab-searches').replaceChildren();
   const Q=window.A1ShoppingQuery;
   const publicConditions={type:'clothing',color:p.color,gender:['men','women'].includes(p.gender)?p.gender:'all',fit:'any',purpose:{work:'work',event:'event',casual:'daily'}[p.occasion]||'any'};
   const links=Q?Q.links(publicConditions):experience.retailers({country:'KR',category:'tops'}).retailers;
   for(const row of links)$('#lab-searches').append(experience.retailerActions(row));
   if(fixtures)notify(ranked.length===3?'시험 의류 3개를 표시했습니다. 실제 판매 상품이 아닙니다.':'현재 조건으로 일부 시험 의류가 제외됐습니다. 3개 모두 보려면 시험 조건으로 보기를 누르세요.');else $('#lab-status').textContent='';return true;
  }catch(error){ranked=[];render();observedView?.clear();observedIdeas.hidden=true;notify(error instanceof TypeError?'조건 입력 오류: 예산은 0 이상의 정수로 입력하고 통화·사이즈를 확인해주세요.':'추천 표시 오류가 발생했습니다. 시험 조건으로 다시 시도하거나 페이지를 새로 열어주세요.');return false;}}
 function scheduleCatalogExpiry(){
  clearTimeout(catalogExpiryTimer);const now=Date.now(),next=Math.min(...catalog.products.map(product=>product.expiresAt).filter(at=>at>now));
  if(Number.isFinite(next))catalogExpiryTimer=setTimeout(()=>{if(!catalogDisposed&&catalogState==='ready'){offerComparison.replaceChildren();update();scheduleCatalogExpiry();}},Math.max(1,Math.min(2147483647,next-now+1)));
 }
 async function loadCatalog(){
  if(catalogDisposed||!recommendationRequested)return;const token=++catalogRevision;catalogController?.abort();const active=new AbortController();catalogController=active;
  catalogState='loading';update();const timeout=setTimeout(()=>active.abort(),10000);
  try{
   const response=await fetch('/assets/approved-products.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});
   if(!response.ok||!/application\/json/i.test(response.headers.get('content-type')||''))throw Error('catalog_response');
   const text=await response.text();if(text.length>1000000)throw Error('catalog_size');const snapshot=JSON.parse(text);catalogApi().validateSnapshot(snapshot);
   if(token!==catalogRevision||catalogDisposed||active.signal.aborted)return;
   catalog=snapshot;catalogState='ready';scheduleCatalogExpiry();
  }catch{if(token!==catalogRevision||catalogDisposed)return;catalog={version:1,generatedAt:null,products:[]};catalogState='error';}
  finally{clearTimeout(timeout);if(catalogController===active)catalogController=null;if(token===catalogRevision&&!catalogDisposed)update();}
 }
 function clearCatalog(){catalogRevision++;catalogController?.abort();catalogController=null;clearTimeout(catalogExpiryTimer);catalog={version:1,generatedAt:null,products:[]};catalogState='idle';registeredCount=0;sponsored=[];offerComparison.replaceChildren();}
 catalogRetry.addEventListener('click',loadCatalog);
 let garment=null,garmentReady=null;
 function loadGarment(){
  const next=new Image();garment=next;
  garmentReady=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('image_timeout')),10000);next.onload=()=>{clearTimeout(timer);if(next.naturalWidth&&next.naturalHeight)resolve(next);else reject(Error('empty_image'));};next.onerror=()=>{clearTimeout(timer);reject(Error('image_load'));};next.src='assets/lab-garment.svg';});
  garmentReady.catch(()=>{if(garment!==next)return;notify('의류 도식을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 의류 이미지 다시 불러오기를 눌러주세요.');$('#lab-reload-image').hidden=false;});
 }
 if(preview)loadGarment();
 $('#lab-reload-image').addEventListener('click',()=>{if(!preview)return;loadGarment();$('#lab-reload-image').hidden=true;render();if(selected&&$('#lab-fit-consent').checked)draw(true);});
 async function draw(showResult=false){if(!preview)return;
  if(!metrics||$('#ai-result').hidden){tx('#lab-fit-status','먼저 사진 분석을 완료해주세요. 사진은 이 기기 안에서만 사용합니다.');reveal('#ai-form');return;}
  if(!selected){tx('#lab-fit-status','먼저 시험 의류를 선택해주세요. 위 의류 목록에서 2D 배치 대상으로 선택을 누르세요.');reveal('#lab-catalog');return;}
  if(!$('#lab-fit-consent').checked){tx('#lab-fit-status','사진 사용 동의가 필요합니다. 아래 동의 항목을 직접 선택해주세요.');reveal('#lab-fit-flow');return;}
  const token=++generation;try{const diagram=await garmentReady;if(token!==generation||!$('#lab-fit-consent').checked||!selected||!metrics)return;
   const source=$('#ai-canvas');fitCanvas.width=source.width;fitCanvas.height=source.height;const ctx=fitCanvas.getContext('2d');ctx.drawImage(source,0,0);
   const w=source.width*Number($('#lab-fit-scale').value)/100,h=w*1.25,y=source.height*Number($('#lab-fit-y').value)/100;ctx.drawImage(diagram,(source.width-w)/2,y,w,h);
   ctx.fillStyle='#fff';ctx.fillRect(0,source.height-34,source.width,34);ctx.fillStyle='#253b25';ctx.font=Math.max(12,source.width/40)+'px sans-serif';ctx.fillText('2D FIXTURE ONLY / NOT AI TRY-ON',10,source.height-12);
   fitCanvas.hidden=false;$('#lab-fit-result').hidden=false;tx('#lab-fit-status','2D 참고 배치 · 생성형 피팅 아님');if(showResult)reveal('#lab-fit-result');
  }catch{if(token!==generation)return;eraseFit();tx('#lab-fit-status','2D 이미지 처리에 실패했습니다. 사진 분석과 의류 선택을 확인하고 다시 눌러주세요.');$('#lab-reload-image').hidden=false;reveal('#lab-fit-flow');}
 }
 // User-supplied raster images stay in bounded canvases in this document.
 // Separately reviewed catalog images may be read with anonymous CORS and
 // placed on the local photo or the current personalized studio portrait.
 // Photos stay local. Only the opt-in avatar view runs the fabric decoder.
 const localPhotoCanvas=$('#lab-local-photo-canvas'),garmentPreview=$('#lab-garment-photo-preview');
 // Continue to official search using only a bounded clothing description.
 // Garment pixels, body ratios, filename and photo identity never enter it.
 I.register({
  '피팅한 스타일을 공식 쇼핑몰에서 검색':'Search the fitted style at official retailers',
  '원하는 의류 조건':'Clothing preferences to search',
  '공식 검색 링크 준비':'Prepare official search links',
  '의류 사진에서 상품을 자동 식별하지 않습니다. 원하는 종류·색상·핏·용도를 입력하세요. 사진·체형 수치는 판매처로 보내지 않습니다.':'The garment photo is not automatically identified as a product. Enter the clothing type, color, fit and purpose. Photos and body ratios are not sent to sellers.',
  '검색 링크를 준비했습니다. 아래 판매처 버튼을 직접 눌러주세요. 예산은 판매처에서 다시 확인하세요.':'Search links are ready. Select a retailer below yourself. Check the budget filter at the seller.',
  '짧은 의류 조건만 입력해주세요. 사진·연락처·이메일·링크·신체 수치는 넣지 마세요.':'Enter only brief clothing preferences. Do not include photos, contact details, email, links or body measurements.'
 });
 const searchForm=node('form');searchForm.id='lab-photo-search';searchForm.className='lab-photo-search';
 const searchTitle=node('h3');I.setText(searchTitle,'피팅한 스타일을 공식 쇼핑몰에서 검색');
 const searchNote=node('p');I.setText(searchNote,'의류 사진에서 상품을 자동 식별하지 않습니다. 원하는 종류·색상·핏·용도를 입력하세요. 사진·체형 수치는 판매처로 보내지 않습니다.');
 const searchLabel=node('label');I.setText(searchLabel,'원하는 의류 조건');
 const searchInput=node('input');searchInput.type='text';searchInput.id='lab-photo-search-query';searchInput.maxLength=300;searchInput.placeholder='남성 검정 슬랙스 5만원 이하';searchInput.autocomplete='off';searchLabel.append(searchInput);
 const searchSubmit=node('button');searchSubmit.type='submit';I.setText(searchSubmit,'공식 검색 링크 준비');
 const searchStatus=node('p');searchStatus.id='lab-photo-search-status';searchStatus.setAttribute('role','status');
 const searchResults=node('div');searchResults.id='lab-photo-search-results';
 searchForm.append(searchTitle,searchNote,searchLabel,searchSubmit,searchStatus,searchResults);$('#lab-local-photo-fitting').append(searchForm);
 searchForm.addEventListener('submit',event=>{
  event.preventDefault();searchResults.replaceChildren();
  try{const Q=window.A1ShoppingQuery,conditions=Q.parse(searchInput.value);
   for(const row of Q.links(conditions))searchResults.append(experience.retailerActions(row));
   I.setText(searchStatus,'검색 링크를 준비했습니다. 아래 판매처 버튼을 직접 눌러주세요. 예산은 판매처에서 다시 확인하세요.');
  }catch{I.setText(searchStatus,'짧은 의류 조건만 입력해주세요. 사진·연락처·이메일·링크·신체 수치는 넣지 마세요.');}
 });
 let localGarment=null,preparedGarment=null,localRevision=0,pendingGarment=null,localDisposed=false,localCatalogProduct=null,localOutfit=null,catalogOriginal=null;
 let outline=[],editingOutline=false,outlineOrigin=null,transparentTrim=null,garmentSilhouette=null,poseRequest=null,poseFit=null,poseLayer=null,handPatches=null;
 const poseIds=[11,12,23,24,25,26,27,28,13,14,15,16,17,18,19,20,21,22];
 const photoFitButton=$('#lab-local-photo-fit');
 const photoConsent=$('#lab-local-photo-consent'),before=$('#lab-local-photo-before');
 const singleControls=$('#lab-local-photo-x').closest('fieldset');
 const consentLabel=photoConsent.closest('label'),beforeLabel=before.closest('label');
 const consentCopy=node('span'),beforeCopy=node('span'),fitTargetLabel=node('label');
 const fitTarget=node('select'),targetTitle=node('span'),targetNote=node('p');
 const photoConsentText='얼굴을 제외한 내 사진과 선택한 의류 사진을 이 기기 안에서 겹쳐 보는 데 동의합니다. 외부로 전송하지 않습니다.';
 const withdrawnText='피팅 동의를 해제해 착용 결과를 지웠습니다.';
 const photoResultText='실제 의류 사진 로컬 2D 미리보기 · AI 착용 합성 아님';
 const sampleResultText='공개 예시 사진 · 미리 정한 위치에 겹쳐 본 2D 피팅';
 const portraitResultText='MODEL A/B 가상 인물 · 원본 의류 2D 미리보기';
 const drapedText='실제 상품 사진을 아바타의 어깨·소매·허리에 맞춘 2D 미리보기';
 const drapedNote='아바타의 목선과 팔, 허리에 맞춰 상품 사진을 입힙니다. 기존 옷이 일부 보일 수 있고 실제 사이즈나 착용감은 알 수 없습니다.';
 const standardNote='스튜디오 인물에 원본 의류를 2D로 배치합니다. 기존 옷과 주름은 남아 있고 실제 치수나 착용감은 판단할 수 없습니다.';
 const outfitResultText='승인된 상품 원본 코디 · 레이어형 2D 미리보기';
 const photoReadyText='의류 사진을 준비했습니다. 내 사진 사용에 별도로 동의한 뒤 겹쳐보기를 누르세요.';
 const portraitReadyText='이 상품을 가상 인물에 겹쳐 보려면 사용 동의를 선택하세요.';
 const portraitPendingText='사진 없이 사용할 2D 가상 인물을 준비하고 있습니다.';
 const portraitRefreshText='선택한 가상 인물을 다시 준비하고 있습니다. 새 인물이 표시된 뒤 피팅을 실행하세요.';
 I.register({
  [sampleResultText]:'Public example photo · 2D overlay with a preset position',
  '사진, 분석 결과, 검색 조건과 피팅을 모두 지웠습니다.':'Photo, analysis, search preferences and fitting cleared.',
  '의류를 입혀 볼 대상':'Fitting target',
  '내 분석 사진':'My analysis photo',
  'MODEL A/B 맞춤 가상 인물':'Personalized MODEL A/B character',
  'MODEL A/B 가상 인물 · 얼굴 제외':'MODEL A/B character · face out of frame',
  [outfitResultText]:'Approved product originals · layered outfit in 2D',
  '선택한 코디의 상품':'Selected outfit products',
  '정면의 투명 배경 의류 이미지를 하의, 상의, 아우터 순서로 배치합니다. 승인된 의류의 원본 픽셀을 사용하며, 소재의 움직임이나 실제 착용감은 판단할 수 없습니다.':'Front-facing garments with transparent backgrounds are shown in this order: bottoms, top, outerwear. The preview uses authorized garment pixels and cannot determine fabric movement or physical fit.',
  '코디 피팅에는 각 의류의 투명 배경 이미지가 필요합니다. 개별 상품 상세는 계속 확인할 수 있습니다.':'Outfit fitting requires a transparent-background image for each garment. Individual product pages remain available.',
  '코디를 배치할 신체 기준점이 부족합니다. 정면 전신 사진을 다시 분석하거나 MODEL A/B 맞춤 인물을 선택하세요.':'Some body landmarks are missing. Analyze a new front-facing full-body photo or choose a personalized MODEL A/B character.',
  [standardNote]:'The original garment image is placed on the studio character in 2D. Existing clothes and their folds remain. This preview cannot determine sizing or fit.',
  [drapedNote]:'The product photo follows the avatar’s neckline, arms and waist. Base clothes may remain visible. This preview cannot determine size or physical fit.',
  [drapedText]:'2D product photo fitted to the avatar’s shoulders, sleeves and waist',
  '아바타에 입혀 보기':'Try on the avatar',
  '이 가상 인물과 선택한 의류 사진을 기기 안에서 겹쳐 보는 데 동의합니다.':'I agree to overlay the selected garment on this studio character on my device.',
  '의류 숨기기 · 가상 인물과 비교':'Hide garment · compare with the studio character',
  [portraitResultText]:'MODEL A/B character · original garment 2D preview',
  [portraitReadyText]:'Consent to place this product on the studio character.',
  [portraitPendingText]:'Preparing a 2D studio character for fitting without a photo.',
  [portraitRefreshText]:'Refreshing the selected studio character. Run fitting after the new character appears.',
  '맞춤 가상 인물을 다시 준비하거나 내 분석 사진을 선택하세요.':'Prepare the personalized studio character again or select your analysis photo.',
  '옷의 가장자리를 따라 점을 찍고 의류 영역 적용을 누르세요. 얼굴·손·배경은 영역에서 제외하세요. 키보드는 방향키로 이동하고 Enter로 점을 찍습니다.':'Mark the garment outline, then apply the selection. Leave out faces, hands and background. Use arrow keys to move and Enter to add a point with the keyboard.',
  '의류 영역 적용':'Apply garment selection',
  '검토한 윤곽 적용':'Apply reviewed outline',
  '검토한 윤곽으로 복원':'Restore reviewed outline',
  [withdrawnText]:'Fitting permission was withdrawn and the try-on result was cleared.',
  '표시된 윤곽을 확인하고 적용하세요. 직접 그리려면 옷의 가장자리를 따라 점을 찍으세요.':'Check the outline and apply it, or mark points along the garment edge to draw your own.',
  '상품 사진에서 어깨와 소매 위치를 찾고 있습니다.':'Finding shoulders and sleeves in the product photo.',
  '자세를 반영한 2D 피팅 · 소매와 몸통을 맞췄습니다.':'Pose-aligned 2D fitting · sleeves and torso adjusted.',
  '기준점이 충분하지 않아 기본 2D로 표시합니다. 정면에서 팔과 몸통이 보이는 사진을 사용하면 자세 맞춤이 더 잘 적용됩니다.':'Showing basic 2D placement because some landmarks were unclear. A front-facing photo with visible arms and torso works best.',
  '의류 미리보기를 그리지 못했습니다. 사진을 다시 선택해주세요.':'The garment preview could not be rendered. Choose the photo again.',
  '마지막 점 취소':'Undo last point',
  '의류 영역 다시 선택':'Redraw garment outline',
  '의류 영역 선택':'Trace garment outline',
  '먼저 상품 사진에서 옷의 윤곽을 선택해주세요.':'Trace the garment outline on the product photo first.'
 });
 fitTarget.id='lab-local-fit-target';fitTargetLabel.className='lab-photo-check';fitTargetLabel.hidden=true;
 fitTarget.style.minHeight='44px';fitTarget.style.maxWidth='100%';fitTarget.style.fontSize='16px';
 I.setText(targetTitle,'의류를 입혀 볼 대상');
 for(const [value,label] of [['photo','내 사진 · AI 분석 또는 직접 준비'],['portrait','MODEL A/B 맞춤 가상 인물'],['portrait-headless','MODEL A/B 가상 인물 · 얼굴 제외']]){
  const option=node('option');option.value=value;I.setText(option,label);fitTarget.append(option);
 }
 targetNote.id='lab-portrait-fitting-limit';targetNote.hidden=true;
 fitTarget.setAttribute('aria-describedby',targetNote.id);
 fitTargetLabel.append(targetTitle,node('br'),fitTarget);consentLabel.before(fitTargetLabel,targetNote);
 consentLabel.replaceChildren(photoConsent,consentCopy);beforeLabel.replaceChildren(before,beforeCopy);
 const outlinePanel=node('div');outlinePanel.hidden=true;
 const outlineHint=node('p');outlineHint.id='lab-garment-outline-hint';
 const manualHint='옷의 가장자리를 따라 점을 찍고 의류 영역 적용을 누르세요. 얼굴·손·배경은 영역에서 제외하세요. 키보드는 방향키로 이동하고 Enter로 점을 찍습니다.';
 const suggestionHint='표시된 윤곽을 확인하고 적용하세요. 직접 그리려면 옷의 가장자리를 따라 점을 찍으세요.';
 const applyOutline=node('button'),undoOutline=node('button'),redrawOutline=node('button'),useSuggestion=node('button');
 useSuggestion.type='button';useSuggestion.id='lab-garment-outline-suggested';useSuggestion.hidden=true;
 useSuggestion.className='dark-button';I.setText(useSuggestion,'검토한 윤곽 적용');
 const restoreOutline=node('button');restoreOutline.type='button';restoreOutline.hidden=true;
 restoreOutline.id='lab-garment-outline-restore';I.setText(restoreOutline,'검토한 윤곽으로 복원');
 for(const [button,id,label] of [[applyOutline,'apply','의류 영역 적용'],[undoOutline,'undo','마지막 점 취소'],[redrawOutline,'redraw','의류 영역 다시 선택']]){
  button.type='button';button.id='lab-garment-outline-'+id;I.setText(button,label);
 }
 outlinePanel.append(outlineHint,useSuggestion,applyOutline,undoOutline,restoreOutline,redrawOutline);
 $('#lab-garment-photo-figure').append(outlinePanel);
 // Exterior contour reviewed against the exact Wikimedia reference bytes. Coordinates
 // leave the original RGB values and the interior logo intact.
 const wikimediaContour=[
  [235,6],[288,24],[324,52],[386,83],[394,90],[361,142],[354,159],[336,152],[328,144],[318,140],[308,144],
  [288,248],[274,362],[242,359],[200,345],[196,363],[164,366],[118,377],[111,307],[96,215],[84,163],[80,158],
  [71,173],[64,180],[56,182],[42,170],[5,121],[52,85],[97,37],[141,15],[160,22],[195,24],[217,19]
 ].map(([x,y])=>({x:x/402,y:y/388}));
 const reviewedFlatLay=product=>window.A1ProductImages?.hasReviewedOutline?.(product)===true;
 // Hand-traced separately on GlobeTeeRoyal.jpg, including its folded hem.
 // The guide is drawn on the preview only. Crop the verified original only
 // after the visitor chooses this outline, never from the annotated preview.
 const royalContour=[
  [156,6],[170,16],[183,24],[197,27],[211,27],[225,23],[241,32],[260,42],[275,47],
  [290,58],[302,69],[314,76],[359,99],[351,114],[319,164],[313,163],[289,156],
  [277,155],[270,152],[269,162],[270,185],[265,211],[259,238],[256,254],[256,266],
  [245,314],[245,344],[240,374],[238,392],[226,389],[201,380],[200,362],[177,360],
  [118,357],[69,356],[72,319],[74,238],[76,210],[79,192],[84,173],[91,125],
  [86,124],[65,134],[18,81],[28,72],[41,64],[76,36],[99,22],[116,16],[137,10]
 ].map(([x,y])=>({x:x/366,y:y/402}));
 const suggestedFlatLay=product=>window.A1ProductImages?.hasSuggestedOutline?.(product)===true;
 // Keep the two guides bound to their own verified originals. A visitor's
 // manual points never become the studio's reviewed clothing mesh.
 function reviewedGuide(){
  return reviewedFlatLay(localCatalogProduct)?wikimediaContour:suggestedFlatLay(localCatalogProduct)?royalContour:null;
 }
 let cursor={x:.5,y:.5};
 function paintGarmentPreview(canvas){
  const scale=Math.min(1,360/Math.max(canvas.width,canvas.height));
  garmentPreview.width=Math.max(1,Math.round(canvas.width*scale));garmentPreview.height=Math.max(1,Math.round(canvas.height*scale));
  garmentPreview.getContext('2d').drawImage(canvas,0,0,garmentPreview.width,garmentPreview.height);
  $('#lab-garment-photo-figure').hidden=false;
 }
 function paintOutline(){
  paintGarmentPreview(localGarment);
  const ctx=garmentPreview.getContext('2d'),w=garmentPreview.width,h=garmentPreview.height;
  const guide=reviewedGuide();
  const suggest=!outline.length&&Boolean(guide);
  restoreOutline.hidden=!guide||!outline.length;
  const wasSuggested=!useSuggestion.hidden;
  if(wasSuggested!==suggest)localMessage(suggest?suggestionHint:'먼저 상품 사진에서 옷의 윤곽을 선택해주세요.');
  useSuggestion.hidden=!suggest;applyOutline.hidden=undoOutline.hidden=suggest;
  I.setText(outlineHint,suggest?suggestionHint:manualHint);
  ctx.lineWidth=3;ctx.strokeStyle='#092d25';ctx.fillStyle='#dfff64';
  const points=suggest?guide:outline;
  if(points.length){
   ctx.beginPath();points.forEach(({x,y},index)=>index?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));
   if(points.length>=3)ctx.closePath();ctx.stroke();
   if(suggest){ctx.lineWidth=1.5;ctx.strokeStyle='#dfff64';ctx.stroke();}
   for(const {x,y} of outline){ctx.beginPath();ctx.arc(x*w,y*h,4,0,2*Math.PI);ctx.fill();ctx.stroke();}
  }
  ctx.fillRect(cursor.x*w-5,cursor.y*h-1,10,2);ctx.fillRect(cursor.x*w-1,cursor.y*h-5,2,10);
  applyOutline.disabled=outline.length<3;undoOutline.disabled=!outline.length;
 }
 function startOutline(){
  // A new outline can change the available fitting mode and consent text.
  photoConsent.checked=false;
  outline=[];outlineOrigin=null;garmentSilhouette=null;cursor={x:.5,y:.5};editingOutline=true;discardPoseFit();eraseLocalResult();
  before.checked=false;
  $('#lab-local-photo-remove-bg').closest('label').hidden=true;
  if(preparedGarment)preparedGarment.width=preparedGarment.height=1;
  preparedGarment=null;outlinePanel.hidden=false;outlineHint.hidden=applyOutline.hidden=undoOutline.hidden=false;redrawOutline.hidden=true;
  garmentPreview.tabIndex=0;garmentPreview.setAttribute('aria-describedby',outlineHint.id);
  paintOutline();localMessage(useSuggestion.hidden?'먼저 상품 사진에서 옷의 윤곽을 선택해주세요.':suggestionHint);
 }
 function addOutlinePoint(point){
  if(outline.length>=200)return;
  cursor=point;outline.push(point);paintOutline();
 }
 garmentPreview.addEventListener('click',event=>{
  if(!editingOutline)return;
  const bounds=garmentPreview.getBoundingClientRect();
  addOutlinePoint({x:Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width)),y:Math.max(0,Math.min(1,(event.clientY-bounds.top)/bounds.height))});
 });
 garmentPreview.addEventListener('keydown',event=>{
  if(!editingOutline)return;
  const movement={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(event.key==='Enter'){event.preventDefault();addOutlinePoint(cursor);}
  else if(movement){
   event.preventDefault();const step=event.shiftKey?.05:.01;
   cursor={x:Math.max(0,Math.min(1,cursor.x+movement[0]*step)),y:Math.max(0,Math.min(1,cursor.y+movement[1]*step))};paintOutline();
  }
 });
 undoOutline.addEventListener('click',()=>{outline.pop();paintOutline();});
 restoreOutline.addEventListener('click',()=>{
  if(!editingOutline||!reviewedGuide()||!isCurrentCatalogProduct(localCatalogProduct))return;
  outline=[];paintOutline();useSuggestion.focus();
 });
 redrawOutline.addEventListener('click',()=>{startOutline();garmentPreview.focus();});
 function applyGarmentOutline({reviewed=false}={}){
  if(!editingOutline||outline.length<3)return false;
  const points=outline.map(({x,y})=>({x:x*localGarment.width,y:y*localGarment.height}));
  const area=Math.abs(points.reduce((sum,p,i)=>{const next=points[(i+1)%points.length];return sum+p.x*next.y-next.x*p.y;},0))/2;
  if(area<32)return false;
  const left=Math.floor(Math.min(...points.map(p=>p.x))),top=Math.floor(Math.min(...points.map(p=>p.y)));
  const cut=document.createElement('canvas');cut.width=Math.ceil(Math.max(...points.map(p=>p.x)))-left;cut.height=Math.ceil(Math.max(...points.map(p=>p.y)))-top;
  const ctx=cut.getContext('2d');ctx.beginPath();points.forEach(({x,y},i)=>i?ctx.lineTo(x-left,y-top):ctx.moveTo(x-left,y-top));
  ctx.closePath();ctx.clip();ctx.drawImage(localGarment,-left,-top);
  if(reviewed){
   garmentSilhouette=window.A1GarmentMesh?.outfitSilhouette(
    cut.getContext('2d').getImageData(0,0,cut.width,cut.height),
    {left:0,top:0,width:cut.width,height:cut.height},localCatalogProduct.category
   );
  }
  preparedGarment=cut;outlineOrigin={left,top};editingOutline=false;garmentPreview.removeAttribute('tabindex');garmentPreview.removeAttribute('aria-describedby');
  outlineHint.hidden=useSuggestion.hidden=applyOutline.hidden=undoOutline.hidden=restoreOutline.hidden=true;redrawOutline.hidden=false;
  I.setText(redrawOutline,'의류 영역 다시 선택');
  paintGarmentPreview(cut);if(localCatalogProduct)presetCatalogPlacement(localCatalogProduct);
  renderFitTargetCopy();
  if(!reviewed)redrawOutline.focus();
  localMessage(fitTarget.value!=='photo'?portraitReadyText:photoReadyText);
  preparePoseFit();
  return true;
 }
 applyOutline.addEventListener('click',()=>applyGarmentOutline());
 useSuggestion.addEventListener('click',()=>{
  const guide=reviewedGuide();
  if(!editingOutline||outline.length||!guide||!isCurrentCatalogProduct(localCatalogProduct))return;
  outline=guide.slice();
  if(applyGarmentOutline({reviewed:true})){
   localMessage(liveTarget()?liveReady:'검토한 의류 윤곽을 적용했습니다. 동의 후 2D 디자인 참고를 열 수 있습니다.');
   photoConsent.focus();
  }
 });
 const photoRights=$('#lab-garment-photo-rights'),localFile=$('#lab-garment-photo');
 const catalogPanel=node('section');catalogPanel.id='lab-selected-catalog';catalogPanel.hidden=true;photoRights.closest('label').before(catalogPanel);
 const resultProduct=node('div');resultProduct.id='lab-local-photo-product';resultProduct.hidden=true;localPhotoCanvas.after(resultProduct);
 // Keep the preview in view while adjusting it on a phone. The existing
 // range inputs remain the single source of truth, including for keyboards.
 I.register({
  '옷 이동':'Move garment','이동 끝내기':'Finish moving',
  '상체 확대':'Zoom in on top','전체 보기':'Show full view',
  '처음 위치':'Reset placement','옷 작게':'Smaller','옷 크게':'Larger',
  '사진 위를 끌어 옷을 옮기세요.':'Drag on the photo to move the garment.'
 });
 const placementBar=node('div'),dragHint=node('p');
 placementBar.id='lab-placement';dragHint.id='lab-move-hint';dragHint.hidden=true;
 I.setText(dragHint,'사진 위를 끌어 옷을 옮기세요.');
 const adjustButton=(id,label)=>{
  const button=node('button');button.id='lab-'+id;button.type='button';
  I.setText(button,label);placementBar.append(button);return button;
 };
 const moveButton=adjustButton('move','옷 이동'),shrink=adjustButton('smaller','옷 작게');
 const grow=adjustButton('larger','옷 크게'),restore=adjustButton('restore','처음 위치');
 const sliders=['x','y','scale','rotation','opacity'].map(key=>$('#lab-local-photo-'+key));
 const [horizontal,vertical,scaleInput]=sliders;
 const viewport=node('div'),detailButton=node('button');
 viewport.id='lab-studio-viewport';detailButton.id='lab-avatar-detail';detailButton.type='button';
 detailButton.setAttribute('aria-controls',viewport.id);detailButton.hidden=true;
 localPhotoCanvas.before(viewport);viewport.append(localPhotoCanvas);
 viewport.after(detailButton,placementBar,dragHint,beforeLabel);
 const generatedAction=node('button'),generatedCanvas=node('canvas'),generatedNote=node('p');
 const regenerate=node('button'),directFit=node('button');
 const liveLabel='내 아바타에 실시간 피팅',againLabel='주름 다시 생성',photoOnly='상품 원본으로 2D 피팅';
 const liveReady='체형을 반영한 아바타입니다. 피팅에 동의한 뒤 실시간 피팅이나 상품 원본 2D를 선택하세요.';
 const liveTitle='내 체형을 반영한 AI 피팅 · 2D';
 const liveInfo='미리 만든 착용 이미지에 내 체형 비율과 상품 원본 도안을 적용했습니다. 옷의 주름과 음영은 이 기기에서 AI가 새로 만듭니다. 실제 사이즈와 착용감은 다를 수 있습니다.';
 const liveConsent='내 체형 비율을 적용한 아바타에 이 상품을 입히는 데 동의합니다. 원단 표현은 기기에서 생성하며 사진과 체형 정보는 전송하지 않습니다.';
 const liveBusy='내 아바타에 맞춰 옷의 주름과 음영을 만들고 있습니다.';
 const liveFail='원단을 생성하지 못했습니다. 원본 사진 2D로 돌아왔습니다. 다시 시도해 주세요.';
 const liveUpdated='옷의 주름과 음영을 새로 만들었습니다.';
 const liveHeading='내 아바타 피팅',backToChoice='다른 색상·모델 고르기';
 const foldText='주름 강도';
 const liveSummary='미리 만든 착용 이미지에 내 체형과 상품 도안을 적용하고 주름과 음영을 생성합니다. 실제 핏은 다를 수 있습니다.';
 const generatedLabel='AI 착용 예시 보기',generatedReturn='원본 사진 2D로 돌아가기';
 const generatedBusy='AI 착용 예시를 불러오는 중입니다.';
 const generatedFail='AI 착용 예시를 불러오지 못했습니다. 원본 사진 2D를 계속 보거나 다시 시도하세요.';
 const generatedTitle='미리 생성한 AI 착용 예시';
 const personalizedTitle='내 체형 비율을 적용한 AI 착용 예시';
 const generatedInfo='공개 모델과 상품 사진으로 미리 만든 이미지에 원본 프린트를 적용했습니다. 실제 색감과 핏은 다를 수 있습니다.';
 const generatedCredit='도안 Nohat · 원안 Paullusmagnus · CC BY-SA 3.0';
 I.register({
  [liveHeading]:'Try on my avatar',[backToChoice]:'Choose another color or model',
  [foldText]:'Fold strength',
  [liveSummary]:'Uses a prepared studio view with my proportions, the product print and locally generated folds and shading. Actual fit may vary.',
  [liveLabel]:'Try on my avatar in real time',[againLabel]:'Generate new folds',
  [photoOnly]:'Try the original product photo in 2D',
  [liveReady]:'Your avatar uses your proportions. Allow fitting, then choose real-time fitting or the 2D product photo.',
  [liveTitle]:'AI try-on with my proportions · 2D',
  [liveConsent]:'I agree to try this item on an avatar using my proportions. Fabric is generated on this device. Photos and proportions stay here.',
  [liveInfo]:'A pre-generated studio view uses my proportions and the original product print. AI generates the folds and shading on this device. Size and fit may differ.',
  [liveBusy]:'Generating folds and shading for my avatar.',
  [liveUpdated]:'Generated new folds and shading.',
  [liveFail]:'Fabric could not be generated. The 2D photo preview is still available. Please try again.',
  [generatedLabel]:'See AI try-on example',[generatedReturn]:'Return to the 2D product photo',
  [generatedBusy]:'Loading the AI try-on example.',
  [generatedFail]:'The AI example could not load. Keep using the 2D photo or try again.',
  [generatedTitle]:'Pre-generated AI try-on example',
  [personalizedTitle]:'AI try-on example adjusted to my proportions',
  [generatedInfo]:'Made in advance from a public model and product photo, with the original print applied. Actual color and fit may vary.',
  [generatedCredit]:'Design by Nohat · Original by Paullusmagnus · CC BY-SA 3.0'
 });
 generatedCanvas.id='lab-generated-canvas';generatedCanvas.setAttribute('role','img');
 generatedCanvas.width=generatedCanvas.height=1;
 generatedAction.id='lab-generated-fit';generatedAction.type='button';
 generatedAction.setAttribute('aria-controls',viewport.id);
 generatedAction.setAttribute('aria-pressed','false');I.setText(generatedAction,generatedLabel);
 generatedNote.id='lab-generated-note';generatedNote.setAttribute('role','status');
 regenerate.id='lab-regenerate-fit';directFit.id='lab-direct-fit';
 for(const button of [regenerate,directFit]){
  button.type='button';button.hidden=true;
  button.setAttribute('aria-controls',viewport.id);
 }
 I.setText(regenerate,againLabel);I.setText(directFit,liveLabel);
 photoFitButton.before(directFit);detailButton.after(regenerate);
 const foldLabel=node('label'),foldTitle=node('span'),foldScale=node('input'),foldValue=node('span');
 foldScale.id='lab-fold-strength';foldScale.type='range';
 foldScale.min='25';foldScale.max='150';foldScale.step='5';foldScale.value='100';
 foldLabel.id='lab-fold-control';foldLabel.hidden=true;foldLabel.htmlFor=foldScale.id;
 foldScale.setAttribute('aria-controls',viewport.id);foldValue.setAttribute('aria-hidden','true');
 I.setText(foldTitle,foldText);foldLabel.append(foldTitle,foldScale,foldValue);
 viewport.after(foldLabel);
 let pendingShade=0;
 function displayStrength(){
  foldValue.textContent=foldScale.value+'%';
  foldScale.setAttribute('aria-valuetext',foldValue.textContent);
 }
 foldScale.addEventListener('input',()=>{
  if(!resample?.shade||foldLabel.hidden)return;
  displayStrength();
  if(pendingShade)return;
  pendingShade=requestAnimationFrame(()=>{
   pendingShade=0;
   if(resample?.shade&&!foldLabel.hidden)updateFabric(true);
  });
 });
 const backToStudio=node('button'),garmentFigure=$('#lab-garment-photo-figure');
 const optionSummary=node('div'),optionName=node('strong'),optionVariant=node('span');
 optionSummary.id='lab-avatar-option';optionSummary.hidden=true;
 optionSummary.append(optionName,optionVariant);garmentPreview.after(optionSummary);
 backToStudio.type='button';backToStudio.id='lab-change-style';backToStudio.hidden=true;
 backToStudio.setAttribute('aria-controls','avatar-quick-studio');I.setText(backToStudio,backToChoice);
 regenerate.after(backToStudio);
 backToStudio.addEventListener('click',()=>{
  const picker=$('#avatar-quick-studio');
  if(picker&&!picker.hidden&&liveTarget()){
   const size=$('#avatar-quick-size');
   if(size&&['Medium','X-Large'].includes(localCatalogProduct?.offerSize))size.value=localCatalogProduct.offerSize==='Medium'?'M':'XL';
   reveal(picker);
  }
 });
 generatedAction.hidden=generatedNote.hidden=generatedCanvas.hidden=true;
 viewport.before(generatedAction);viewport.append(generatedCanvas);beforeLabel.after(generatedNote);
 let generatedRequest=null,generatedCaption=null,resample=null;
 const consentedProfile=()=>hasAnalyzedPhoto()&&$('#ai-clean-canvas')?.dataset.referenceMode==='ai'&&
  $('#avatar-reference-consent')?.checked&&$('#avatar-proportion-consent')?.checked;
 function liveTarget(){
  return fitTarget.value==='portrait'&&consentedProfile()&&Boolean(poseFit?.shirt&&studioPortrait());
 }
 // Keep the actual item, target and permission together. The full original,
 // attribution and store links stay on this page below the fitting controls.
 function arrangeStudio(available,live,model){
  const fitting=$('#lab-local-photo-fitting');
  if(available!==fitting.classList.contains('lab-studio-item')){
   fitting.classList.toggle('lab-studio-item',available);
   I.setText($('#lab-local-photo-title'),available?liveHeading:'내 의류 사진으로 미리보기');
   if(available)$('#lab-local-photo-clear').after(catalogPanel);
   else photoRights.closest('label').before(catalogPanel);
  }
  garmentFigure.classList.toggle('lab-compact-item',live);
  fitting.classList.toggle('lab-studio-review',available&&editingOutline);
  optionSummary.hidden=!live;
  backToStudio.hidden=!live||$('#avatar-quick-studio')?.hidden!==false;
  if(live){
   optionName.textContent=localCatalogProduct.name;
   optionVariant.textContent=[model==='female'?'MODEL B':'MODEL A',localCatalogProduct.credit.offerColor,localCatalogProduct.offerSize].join(' · ');
  }else{
   optionName.textContent=optionVariant.textContent='';
  }
 }
 function updateDirect(){
  const model=$('#studio-personal-model-select')?.value;
  const available=Boolean(localCatalogProduct&&localGarment&&fitTarget.value==='portrait'&&consentedProfile()&&
   studioPortrait()&&window.A1ProductImages?.studioExample?.(localCatalogProduct,model));
  const live=available&&liveTarget();
  arrangeStudio(available,live,model);
  directFit.hidden=!live;
  directFit.disabled=!photoConsent.checked||Boolean(generatedRequest);
  if(live){
   I.setText(consentCopy,liveConsent);
   I.setText(photoFitButton,photoOnly);
   I.setText(targetNote,liveSummary);
  }
 }
 function resetGenerated(){
  generatedRequest?.abort();generatedRequest=null;generatedCaption=null;
  if(pendingShade)cancelAnimationFrame(pendingShade);
  pendingShade=0;foldScale.value='100';foldLabel.hidden=true;
  resample=null;regenerate.hidden=true;delete generatedCanvas.dataset.generation;
  generatedCanvas.removeAttribute('aria-label');
  generatedCanvas.width=generatedCanvas.height=1;
  generatedCanvas.hidden=true;localPhotoCanvas.hidden=false;
  generatedAction.hidden=generatedNote.hidden=true;generatedAction.disabled=false;
  generatedAction.setAttribute('aria-pressed','false');I.setText(generatedAction,generatedLabel);
  singleControls.hidden=Boolean(localOutfit);
  updateDirect();
 }
 function selectedFrame(){
  if(!poseFit?.shirt||fitTarget.value==='photo'||!photoConsent.checked||!photoRights.checked||
    !localCatalogProduct||!isCurrentCatalogProduct(localCatalogProduct)||!studioPortrait())return null;
  const model=$('#studio-personal-model-select')?.value;
  const frame=window.A1ProductImages?.studioExample?.(localCatalogProduct,model);
  return frame?{frame,model}:null;
 }
 function syncGenerated(){
  updateDirect();
  const available=selectedFrame();
  if(!available){if(generatedCaption||generatedRequest)resetGenerated();generatedAction.hidden=true;return;}
  const active=Boolean(generatedCaption),visible=active&&!before.checked;
  generatedAction.hidden=false;
  generatedAction.disabled=Boolean(generatedRequest)||before.checked;
  generatedAction.setAttribute('aria-pressed',String(active));
  const live=liveTarget();
  I.setText(generatedAction,generatedRequest?(live?liveBusy:generatedBusy):active?generatedReturn:live?liveLabel:generatedLabel);
  regenerate.hidden=!(visible&&resample&&live);
  foldLabel.hidden=regenerate.hidden||!resample?.shade;
  if(!foldLabel.hidden)displayStrength();
  generatedCanvas.hidden=!visible;
  localPhotoCanvas.hidden=visible;
  singleControls.hidden=active;
  if(active){placementBar.hidden=true;setMoving(false);}
  const caption=visible?generatedCaption:drapedText;
  I.setText($('#lab-local-photo-result figcaption'),caption);
  if(visible)generatedCanvas.setAttribute('aria-label',generatedCaption);
 }
 directFit.addEventListener('click',()=>{
  if(!liveTarget()||!photoConsent.checked||generatedRequest||!selectedFrame())return;
  before.checked=false;
  if(resample){syncGenerated();regenerate.click();reveal('#lab-local-photo-result');return;}
  drawLocalPhoto(true);
  if(!$('#lab-local-photo-result').hidden&&!generatedCaption)generatedAction.click();
 });
 regenerate.addEventListener('click',()=>updateFabric(false));
 function updateFabric(adjustOnly){
  if(before.checked||!resample||generatedRequest||$('#lab-local-photo-result').hidden)return;
  if(!liveTarget()||!selectedFrame()){eraseLocalResult();photoConsent.checked=false;updateDirect();return;}
  try{
   const strength=Number(foldScale.value)/100;
   if(adjustOnly)resample.shade(strength);
   else{resample(strength);localMessage(liveUpdated);}
  }catch{
   resetGenerated();updatePlacement();localMessage(liveFail);
  }
 }
 generatedAction.addEventListener('click',async()=>{
  if(generatedRequest||before.checked||$('#lab-local-photo-result').hidden)return;
  if(generatedCaption){resetGenerated();updatePlacement();localMessage(drapedText);return;}
  const selection=selectedFrame();if(!selection)return;
  const {model,frame}=selection,portrait=studioPortrait(),product=localCatalogProduct;
  const live=liveTarget();
  const controller=new AbortController();generatedRequest=controller;
  const current=()=>generatedRequest===controller&&!controller.signal.aborted&&photoConsent.checked&&
   product===localCatalogProduct&&portrait===studioPortrait()&&selectedFrame()?.frame.sha256===frame.sha256&&
   (!live||liveTarget());
  let url,image;
  try{
   syncGenerated();generatedNote.hidden=true;
   if(live)localMessage(liveBusy);
   // Fetch only after opt-in, in parallel. Own and revoke the blob even if
   // an optional module fails to load while the image is still in flight.
   const [view,cloth,file]=await Promise.allSettled([
    import('./studio-generated-fit.js'),live?import('./fabric-synthesis.js'):null,
    readVerifiedImage(new URL(frame.url,location.origin).href,frame.sha256,controller.signal)
   ]);
   url=file.value;
   if(!current())return;
   if(!url||!view.value||live&&!cloth.value)throw Error('fit_load_failed');
   const renderer=view.value,fabric=cloth.value;
   image=await catalogImage(url,controller.signal);
   if(!current())return;
   const rendered=renderer.renderGeneratedFit(generatedCanvas,portrait,localGarment,product,image,model,portraitCropTop(portrait),fabric?.createFabric);
   if(live&&typeof rendered!=='function')throw Error('fabric_unavailable');
   if(!current())return;
   resample=live?rendered:null;
   generatedCanvas.dataset.generation=live?'local':'example';
   generatedCaption=live?liveTitle:rendered?personalizedTitle:generatedTitle;
   I.setText(generatedNote,live?liveInfo:generatedInfo);generatedNote.hidden=false;
   localMessage(generatedCaption);
  }catch{
   if(current()){
    resetGenerated();updatePlacement();
    I.setText(generatedNote,live?liveFail:generatedFail);generatedNote.hidden=false;
    localMessage(live?liveFail:generatedFail);
   }
  }finally{
   image?.removeAttribute('src');if(url)URL.revokeObjectURL(url);
   if(generatedRequest===controller){
    generatedRequest=null;
    if(!generatedCaption)resetGenerated();
    syncGenerated();
   }
  }
 });
 let initialPlacement=null,drag=null;
 function setDetail(enabled){
  drag=null;
  viewport.classList.toggle('lab-closeup',enabled);
  detailButton.setAttribute('aria-pressed',String(enabled));
  I.setText(detailButton,enabled?'전체 보기':'상체 확대');
 }
 detailButton.addEventListener('click',()=>setDetail(!viewport.classList.contains('lab-closeup')));
 function setMoving(enabled){
  drag=null;dragHint.hidden=!enabled;
  localPhotoCanvas.classList.toggle('lab-moving',enabled);
  moveButton.setAttribute('aria-pressed',String(enabled));
  I.setText(moveButton,enabled?'이동 끝내기':'옷 이동');
 }
 function updatePlacement(){
  detailButton.hidden=!poseFit?.shirt;
  placementBar.hidden=Boolean(localOutfit||before.checked);
  if(placementBar.hidden)setMoving(false);
  if(!initialPlacement&&!localOutfit)initialPlacement=sliders.map(input=>input.value);
  shrink.disabled=Number(scaleInput.value)<=Number(scaleInput.min);
  grow.disabled=Number(scaleInput.value)>=Number(scaleInput.max);
  syncGenerated();
 }
 setMoving(false);
 moveButton.addEventListener('click',()=>setMoving(dragHint.hidden));
 restore.addEventListener('click',()=>{
  if(!initialPlacement)return;
  setMoving(false);sliders.forEach((input,i)=>{input.value=initialPlacement[i];});drawLocalPhoto();
 });
 for(const [button,step] of [[shrink,-3],[grow,3]])button.addEventListener('click',()=>{
  scaleInput.value=String(Number(scaleInput.value)+step);drawLocalPhoto();
 });
 // Enable drag only by explicit choice so the canvas normally scrolls.
 localPhotoCanvas.addEventListener('pointerdown',event=>{
  if(dragHint.hidden||!event.isPrimary||event.button!==0||!photoConsent.checked||before.checked||localOutfit)return;
  const source=fittingSource(),box=localPhotoCanvas.getBoundingClientRect();
  if(!source||!box.width||!box.height)return;
  const ratio=Math.min(box.width/localPhotoCanvas.width,box.height/localPhotoCanvas.height);
  const width=localPhotoCanvas.width*ratio;
  const height=localPhotoCanvas.height*ratio*source.height/(source.height-portraitCropTop(source));
  localPhotoCanvas.setPointerCapture(event.pointerId);
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:+horizontal.value,top:+vertical.value,width,height};
 });
 localPhotoCanvas.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  horizontal.value=String(Math.round(drag.left+100*(event.clientX-drag.x)/drag.width));
  vertical.value=String(Math.round(drag.top+100*(event.clientY-drag.y)/drag.height));
  drawLocalPhoto();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])localPhotoCanvas.addEventListener(type,event=>{
  if(event.pointerId===drag?.id)drag=null;
 });
 const catalogImageMessages={
  loading:'판매처 상품 이미지를 확인하는 중입니다.',
  ready:'상품 이미지 준비 완료',
  'request-error':'판매처 이미지를 열지 못했습니다. 판매처 응답 또는 브라우저의 교차 출처 제한으로 이 상품은 피팅할 수 없습니다.',
  timeout:'상품 이미지 응답 시간이 초과되어 이 상품은 피팅할 수 없습니다.',
  'decode-error':'브라우저가 상품 이미지 형식을 열 수 없어 이 상품은 피팅할 수 없습니다.',
  'source-mismatch':'검토한 원본 의류 이미지와 일치하지 않습니다. 상품 자료를 다시 확인해주세요.',
  dimensions:'상품 이미지 크기가 지원 범위를 벗어나 이 상품은 피팅할 수 없습니다.',
  'access-error':'브라우저가 상품 이미지의 픽셀 처리를 차단해 이 상품은 피팅할 수 없습니다.',
  'render-error':'상품 이미지를 2D 피팅에 사용할 수 없습니다.'
 };
 I.register({
  '선택한 상품':'Selected product',
  '상품 이미지 이용 권한 확인 · 사진 사용 동의는 별도입니다.':'Product-image permission reviewed · using your photo requires separate consent.',
  '판매처의 이미지 이용 범위를 확인했습니다. 내 사진 사용에는 별도 동의가 필요합니다.':'The retailer’s image usage scope has been reviewed. Using your photo requires separate consent.',
  '판매처 상품 이미지를 확인하는 중입니다.':'Checking the seller product image.',
  '상품 이미지 준비 완료':'Product image ready',
  '판매처 이미지를 열지 못했습니다. 판매처 응답 또는 브라우저의 교차 출처 제한으로 이 상품은 피팅할 수 없습니다.':'The product image could not load. Seller delivery or the browser’s cross-origin restrictions prevented fitting.',
  '상품 이미지 응답 시간이 초과되어 이 상품은 피팅할 수 없습니다.':'The product-image request timed out, so fitting is unavailable.',
  '브라우저가 상품 이미지 형식을 열 수 없어 이 상품은 피팅할 수 없습니다.':'The browser could not decode the product image, so fitting is unavailable.',
  '검토한 원본 의류 이미지와 일치하지 않습니다. 상품 자료를 다시 확인해주세요.':'The product image does not match the reviewed source. Refresh the product data and select it again.',
  '상품 이미지 크기가 지원 범위를 벗어나 이 상품은 피팅할 수 없습니다.':'The product image dimensions are outside the supported range, so fitting is unavailable.',
  '브라우저가 상품 이미지의 픽셀 처리를 차단해 이 상품은 피팅할 수 없습니다.':'The browser blocked access to the product-image pixels, so fitting is unavailable.',
  '상품 이미지를 2D 피팅에 사용할 수 없습니다.':'The product image could not be used for 2D fitting.',
  '이 상품의 공식 페이지를 확인하거나 이용 권한이 있는 의류 사진을 직접 선택하세요.':'Visit the official product page or choose a garment image you have permission to use.',
  '상품 원본 이미지':'Original product image',
  '원본 사진 · 변형 없음':'Original photo · unmodified',
  '의류 사진을 잘라 크기와 위치를 조정한 기기 내 2D 합성입니다. 아바타 맞춤 시 형태와 음영도 조정됩니다.':'Local 2D composite with the garment photo cropped, resized and positioned. Avatar alignment also adjusts the shape and shading.',
  '공개 라이선스 상품 사진 · 내 사진 사용에는 별도 동의가 필요합니다.':'Publicly licensed product photograph · using your own photo requires separate consent.',
  '운영자가 상품 이미지 표시·로컬 2D 배치를 승인했습니다. 내 사진 사용 동의는 별도이며 판매처의 별도 계약 확인을 뜻하지 않습니다.':'The operator authorized product-image display and local 2D placement. Personal-photo consent is separate; this is not a separately verified retailer contract.',
  '판매처 원격 상품사진 · 브라우저에서 이미지 처리가 허용되는 경우에만 배치할 수 있습니다.':'Remote seller product photo · placement requires the image to permit processing in this browser.',
  '검토한 의류 윤곽을 적용했습니다. 동의 후 2D 디자인 참고를 열 수 있습니다.':'The reviewed garment outline is applied. Give consent to open the 2D design reference.',
  '자세 맞춤 2D가 준비됐습니다. 동의한 뒤 피팅을 실행하세요.':'Pose-aligned 2D is ready. Give consent before running the preview.',
  '소매나 자세 기준점을 확인할 수 없어 기본 사진 겹치기만 가능합니다.':'Sleeve or pose landmarks could not be verified. Only a basic photo overlay is available.',
  '자세에 맞춰 소매와 몸통을 정렬한 2D 미리보기입니다. 실제 핏이나 원단 움직임은 재현하지 않습니다.':'This 2D preview aligns the sleeves and torso with the pose. It does not simulate fit or fabric movement.',
  '이 상품은 자세 맞춤을 적용할 수 없어 기본 사진 겹치기로 표시합니다.':'Pose alignment is unavailable for this item. Showing a basic photo overlay.',
  '사이즈와 최종 가격은 판매처에서 확인하세요.':'Check available sizes and the final price at the retailer.',
  '판매처 표기 옵션 {size}':'Retailer-listed option {size}',
  '의류 종류와 사진의 자세를 참고해 배치합니다. 위치와 크기를 조절할 수 있으며 실제 치수·핏을 판정하지 않습니다.':'Starting placement uses the garment type and body pose. You can adjust position and scale. It does not determine measurements or fit.'
 });
 const localMessage=source=>tx('#lab-local-photo-status',source);
 const hasAnalyzedPhoto=()=>{
  const canvas=$('#ai-clean-canvas');
  return Boolean(!$('#ai-result').hidden&&canvas&&canvas.width>1&&canvas.height>1);
 };
 function studioPortrait(){
  const canvas=window.A1StudioPortrait?.fittingTarget();
  return canvas instanceof HTMLCanvasElement&&canvas.ownerDocument===document&&canvas.width>1&&canvas.height>1?canvas:null;
 }
 function fittingSource(){
  if(fitTarget.value!=='photo')return (localCatalogProduct||localOutfit)&&studioPortrait();
  return hasAnalyzedPhoto()?$('#ai-clean-canvas')||$('#ai-canvas'):null;
 }
 function portraitCropTop(source){
  return fitTarget.value==='portrait-headless'?Math.ceil(source.height*.19):0;
 }
 function useSamplePlacement(source,product){
  return source?.publicSample&&source.dataset.referenceMode==='manual'&&source.width===850&&source.height===944&&
   garmentSilhouette&&(reviewedFlatLay(product)||suggestedFlatLay(product));
 }
 function renderFitTargetCopy(){
  const portrait=fitTarget.value!=='photo';
  const draped=portrait&&poseFit?.shirt;
  const label=localOutfit?outfitResultText:draped?drapedText:portrait?portraitResultText:
   useSamplePlacement(fittingSource(),localCatalogProduct)?sampleResultText:photoResultText;
  targetNote.hidden=!portrait;
  I.setText(targetNote,draped?drapedNote:standardNote);
  I.setText(photoFitButton,portrait?'아바타에 입혀 보기':'의류 사진을 겹쳐 보기');
  I.setText(consentCopy,portrait?'이 가상 인물과 선택한 의류 사진을 기기 안에서 겹쳐 보는 데 동의합니다.':photoConsentText);
  I.setText(beforeCopy,portrait?'의류 숨기기 · 가상 인물과 비교':'의류 숨기기 · 내 사진과 비교');
  I.setText($('#lab-local-photo-result figcaption'),label);localPhotoCanvas.setAttribute('aria-label',label);
  updateDirect();
 }
 renderFitTargetCopy();
 let userSelectedTarget=false;
 function syncFitTarget(){
  const outfitReady=Boolean(localOutfit&&localOutfit.layers.length===localOutfit.items.length&&isCurrentOutfit(localOutfit));
  const garmentReady=Boolean(outfitReady||localGarment&&localCatalogProduct&&isCurrentCatalogProduct(localCatalogProduct));
  const portraitAvailable=garmentReady&&Boolean(studioPortrait());
  const keepPending=garmentReady&&fitTarget.value!=='photo'&&window.A1StudioPortrait?.fittingTargetPending?.();
  const portraitOnly=(portraitAvailable||keepPending)&&!hasAnalyzedPhoto();
  fitTargetLabel.hidden=!portraitAvailable&&!keepPending;
  for(const option of fitTarget.options)option.disabled=portraitOnly&&option.value!=='portrait-headless';
  if(portraitOnly)fitTarget.value='portrait-headless';
  if(fitTargetLabel.hidden)fitTarget.value='photo';
  if(!userSelectedTarget&&portraitAvailable&&consentedProfile()&&
     (reviewedFlatLay(localCatalogProduct)||suggestedFlatLay(localCatalogProduct)))fitTarget.value='portrait';
  singleControls.hidden=Boolean(localOutfit);
  renderFitTargetCopy();
 }
 function fittingReadyCopy(){
  if(fitTarget.value!=='photo')return studioPortrait()?portraitReadyText:portraitRefreshText;
  return hasAnalyzedPhoto()?photoReadyText:portraitPendingText;
 }
 function resetFitTarget(){
  discardPoseFit();eraseLocalResult();photoConsent.checked=false;before.checked=false;
  renderFitTargetCopy();
  if(fitTarget.value!=='photo'&&!studioPortrait()){photoFitButton.disabled=true;localMessage(portraitRefreshText);return;}
  if(localOutfit){
   photoFitButton.disabled=localOutfit.layers.length!==localOutfit.items.length;
   if(!photoFitButton.disabled)localMessage(fittingReadyCopy());
   return;
  }
  if(!preparedGarment||!localCatalogProduct)return;
  presetCatalogPlacement(localCatalogProduct);
  localMessage(fittingReadyCopy());
  preparePoseFit();
 }
 fitTarget.addEventListener('change',()=>{userSelectedTarget=true;syncFitTarget();resetFitTarget();});
 document.addEventListener('a1:studio-portrait-changed',()=>{
  const lastTarget=fitTarget.value;
  syncFitTarget();
  if(lastTarget!=='photo'||lastTarget!==fitTarget.value)resetFitTarget();
 });
 function eraseLocalResult(){
  resetGenerated();
  initialPlacement=null;setMoving(false);
  setDetail(false);detailButton.hidden=true;
  const result=$('#lab-local-photo-result');delete result.dataset.productId;delete result.dataset.outfitIds;delete result.dataset.fitTarget;delete result.dataset.poseAlignment;
  localPhotoCanvas.width=localPhotoCanvas.height=1;$('#lab-local-photo-result').hidden=true;
  releasePoseLayers();
 }
 function releasePoseLayers(){
  if(poseLayer){poseLayer.width=poseLayer.height=1;poseLayer=null;}
  for(const {canvas} of handPatches||[])canvas.width=canvas.height=1;
  handPatches=null;
 }
 function discardPoseFit(){
  poseRequest?.abort();poseRequest=null;poseFit=null;photoFitButton.disabled=false;
 }
 function fittingControls(){
  const value=id=>Number($('#lab-local-photo-'+id).value);
  return {x:value('x')/100,y:value('y')/100,scale:value('scale')/100,rotation:value('rotation')*Math.PI/180,opacity:value('opacity')/100};
 }
 function fittingPose(source){
  const target=[];
  source?.fittingLandmarks?.forEach((point,index)=>{target[poseIds[index]]=point;});
  return target;
 }
 async function preparePoseFit(){
  const renderer=window.A1GarmentMesh,estimator=window.A1GarmentPose;
  if(!renderer||!preparedGarment||localCatalogProduct&&!['tops','outerwear'].includes(localCatalogProduct.category))return;
  const source=fittingSource();if(!source)return;
  const target=fittingPose(source);
  // Only these two verified originals have reviewed seams. Custom outlines
  // and visitor photos retain the regular manual placement controls.
  if(fitTarget.value!=='photo'&&garmentSilhouette&&source.fittingContour&&outlineOrigin){
   const pattern=reviewedFlatLay(localCatalogProduct)?'black':suggestedFlatLay(localCatalogProduct)?'royal':null;
   const shirt=pattern&&renderer.studioShirt?.(pattern,source.fittingContour,outlineOrigin);
   if(shirt){
    poseFit={shirt,target,baseline:fittingControls()};
    renderFitTargetCopy();
    if(liveTarget())localMessage(liveReady);
    return;
   }
  }
  if(localCatalogProduct?.imageKind==='isolated-garment'){
   if(renderer.usablePose(target)){
    try{
     const {width,height}=preparedGarment;
     const pixels=preparedGarment.getContext('2d').getImageData(0,0,width,height);
     const anchors=renderer.isolatedGarmentPose(pixels,localCatalogProduct.category);
     const mesh=anchors&&renderer.makeMesh(width,height,anchors,target);
     if(mesh)poseFit={mesh,target,baseline:fittingControls(),isolated:true};
    }catch{/* Unknown silhouettes fall back to the labelled basic preview. */}
   }
   localMessage(poseFit?.isolated?'자세 맞춤 2D가 준비됐습니다. 동의한 뒤 피팅을 실행하세요.':
    '소매나 자세 기준점을 확인할 수 없어 기본 사진 겹치기만 가능합니다.');
   return;
  }
  if(!estimator||reviewedFlatLay(localCatalogProduct)||suggestedFlatLay(localCatalogProduct)||!renderer.usablePose(target))return;
  const controller=new AbortController(), image=localGarment, garment=preparedGarment, baseline=fittingControls();
  const deadline=setTimeout(()=>controller.abort(),25000);
  poseRequest=controller;photoFitButton.disabled=true;
  localMessage('상품 사진에서 어깨와 소매 위치를 찾고 있습니다.');
  try{
   const points=await estimator.estimate(image,{signal:controller.signal});
   if(controller.signal.aborted||source!==fittingSource())return;
   const offset=outlineOrigin||transparentTrim||{left:0,top:0};
   const original=points?.map(p=>p&&({...p,x:p.x*image.width-offset.left,y:p.y*image.height-offset.top}));
   // The cutout must include the shoulder line. A masked lower-body item
   // might come from a full-body source with equally confident landmarks.
   const shoulders=original&&[original[11],original[12]];
   if(shoulders?.every(p=>p&&p.x>=0&&p.x<=garment.width&&p.y>=-.12*garment.height&&p.y<=.38*garment.height)){
    const mesh=renderer.makeMesh(garment.width,garment.height,original,target);
    if(mesh)poseFit={mesh,target,baseline};
   }
  }catch{
   // Unavailable source landmarks leave the existing crop and controls usable.
  }finally{
   clearTimeout(deadline);
   if(poseRequest===controller){
    poseRequest=null;photoFitButton.disabled=false;
    localMessage(fitTarget.value!=='photo'?portraitReadyText:poseFit?photoReadyText:'기준점이 충분하지 않아 기본 2D로 표시합니다. 정면에서 팔과 몸통이 보이는 사진을 사용하면 자세 맞춤이 더 잘 적용됩니다.');
   }
  }
 }
 function clearLocalPhoto({keepRights=false,silent=false}={}){
  userSelectedTarget=false;
  useSuggestion.hidden=restoreOutline.hidden=true;
  outline=[];editingOutline=false;outlineOrigin=null;transparentTrim=null;garmentSilhouette=null;outlinePanel.hidden=true;discardPoseFit();
  garmentPreview.removeAttribute('tabindex');garmentPreview.removeAttribute('aria-describedby');
  $('#lab-local-photo-remove-bg').closest('label').hidden=false;
  localRevision++;pendingGarment?.cancel();pendingGarment=null;
  for(const canvas of [localGarment,preparedGarment,garmentPreview])if(canvas)canvas.width=canvas.height=1;
  for(const {raster} of localOutfit?.layers||[])raster.width=raster.height=1;
  localOutfit=null;
  localGarment=preparedGarment=null;$('#lab-garment-photo-figure').hidden=true;eraseLocalResult();
  catalogOriginal?.removeAttribute('src');catalogOriginal=null;
  localCatalogProduct=null;syncFitTarget();catalogPanel.hidden=true;delete catalogPanel.dataset.imageState;catalogPanel.replaceChildren();
  resultProduct.hidden=true;resultProduct.replaceChildren();
  photoRights.closest('label').hidden=false;localFile.closest('label').hidden=false;
  for(const note of $('#lab-local-photo-fitting').querySelectorAll(':scope > p:not([id])'))note.hidden=false;
  searchForm.hidden=false;
  localFile.value='';$('#lab-local-photo-consent').checked=false;if(!keepRights)photoRights.checked=false;
  for(const [id,value]of [['lab-local-photo-x','50'],['lab-local-photo-y','38'],['lab-local-photo-scale','55'],['lab-local-photo-rotation','0'],['lab-local-photo-opacity','100']])$('#'+id).value=value;
  $('#lab-local-photo-before').checked=false;$('#lab-local-photo-remove-bg').checked=false;
  localMessage(silent?'':'의류 사진과 미리보기를 기기 메모리에서 지웠습니다.');
 }
 async function readLocalGarment(file,token){
  const url=URL.createObjectURL(file),image=new Image();let rejectLoad,released=false,timer;
  const release=()=>{if(released)return;released=true;clearTimeout(timer);image.onload=image.onerror=null;image.removeAttribute('src');URL.revokeObjectURL(url);};
  const load={cancel(){release();rejectLoad?.(Error('cancelled'));}};pendingGarment=load;
  try{
   await new Promise((resolve,reject)=>{rejectLoad=reject;image.onload=resolve;image.onerror=()=>reject(Error('decode'));timer=setTimeout(()=>reject(Error('decode')),10000);image.src=url;});
   if(token!==localRevision||localDisposed)throw Error('cancelled');
   if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>30000000)throw Error('dimensions');
   const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);return canvas;
  }finally{release();if(pendingGarment===load)pendingGarment=null;}
 }
 function presetCatalogPlacement(product){
  if(!preparedGarment)return;
  const source=fittingSource();if(!source||source.width<=1||source.height<=1)return;
  // A manually chosen starting position for the public example's default
  // crop only. Never assign guessed landmarks or sizing to a visitor's photo.
  if(useSamplePlacement(source,product)){
   $('#lab-local-photo-x').value='48';$('#lab-local-photo-y').value='19';
   $('#lab-local-photo-scale').value='42';$('#lab-local-photo-rotation').value='0';
   return;
  }
  const anchored=garmentSilhouette&&window.A1GarmentMesh?.outfitPlacement(preparedGarment,source,product.category,{silhouette:garmentSilhouette,fit:product.fit,cropTop:portraitCropTop(source)});
  if(anchored){
   for(const [field,value] of Object.entries({x:anchored.x*100/source.width,y:anchored.y*100/source.height,
    scale:anchored.width*100/source.width,rotation:anchored.angle*180/Math.PI})){
    $('#lab-local-photo-'+field).value=String(Math.round(value));
   }
   return;
  }
  // drawLocalPhoto uses the image CENTRE. Fit the initial image rectangle
  // within a category band, instead of pushing a long trouser image below it.
  const band={bottoms:{y:.66,height:.60,width:.48},tops:{y:.30,height:.42,width:.70},outerwear:{y:.45,height:.70,width:.72},dresses:{y:.50,height:.82,width:.72}}[product.category];
  if(!band)return;const aspect=preparedGarment.width/preparedGarment.height;
  const points=source.fittingLandmarks;
  if(points?.length>=4&&points.slice(0,4).every(p=>p?.visibility>=.5)){
   const [s1,s2,h1,h2,k1,k2,a1,a2]=points;
   const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
   const shoulder=midpoint(s1,s2),hip=midpoint(h1,h2);
   const legs=[k1,k2,a1,a2].every(p=>p?.visibility>=.5);
   const ankle=legs?midpoint(a1,a2):null,knee=legs?midpoint(k1,k2):null;
   const start=product.category==='bottoms'?hip:shoulder;
   const end=product.category==='bottoms'?ankle:product.category==='dresses'?knee:hip;
   const bodyWidth=(product.category==='bottoms'?Math.hypot(h2.x-h1.x,h2.y-h1.y)*1.24:Math.hypot(s2.x-s1.x,s2.y-s1.y)*1.33);
   if(end&&end.y-start.y>8&&bodyWidth>8){
    const dx=end.x-start.x,dy=end.y-start.y;
    // Uniform scaling preserves the cut and texture of the photographed item.
    const width=Math.min(bodyWidth,Math.hypot(dx,dy)*aspect);
    const scale=$('#lab-local-photo-scale'),rotation=$('#lab-local-photo-rotation');
    scale.value=String(Math.round(width*100/source.width));
    rotation.value=String(Math.round(Math.atan2(-dx,dy)*180/Math.PI));
    // Position the crop's actual rotated top edge at the body anchor,
    // accounting for the slider's rounding and allowed rotation range.
    const {scale:scaledWidth,rotation:angle}=fittingControls(),halfHeight=source.width*scaledWidth/aspect/2;
    $('#lab-local-photo-x').value=String(Math.round((start.x-Math.sin(angle)*halfHeight)/source.width*100));
    $('#lab-local-photo-y').value=String(Math.round((start.y+Math.cos(angle)*halfHeight)/source.height*100));
    return;
   }
  }
  const fraction=Math.min(band.width,band.height*source.height*aspect/source.width);
  const range=$('#lab-local-photo-scale'),scale=Math.max(Number(range.min)||1,Math.min(Number(range.max)||110,Math.floor(fraction*100)));
  const imageHeight=source.width*scale/100/aspect/source.height,half=imageHeight/2;
  const centre=imageHeight<.96?Math.max(half+.02,Math.min(1-half-.02,band.y)):.5;
  $('#lab-local-photo-x').value='50';$('#lab-local-photo-y').value=String(Math.round(centre*100));range.value=String(scale);
 }
 function isCurrentCatalogProduct(product){
  const fitting=window.A1CatalogFitting;
  return fitting?.sameListing(fitting.current(),product);
 }
 function isCurrentOutfit(outfit){return outfit.items===window.A1CatalogFitting?.currentOutfit();}
 function catalogImage(url,signal){
  const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
  return new Promise((resolve,reject)=>{
   const finish=error=>{
    clearTimeout(timer);signal.removeEventListener('abort',abort);image.onload=image.onerror=null;
    if(error){image.removeAttribute('src');reject(Error(error));}else resolve(image);
   };
   const abort=()=>finish('cancelled'),timer=setTimeout(()=>finish('timeout'),10000);
   if(signal.aborted){abort();return;}
   signal.addEventListener('abort',abort,{once:true});
   image.onerror=()=>finish('request-error');
   image.onload=()=>Promise.resolve().then(()=>image.decode?.()).then(()=>finish(),()=>finish('decode-error'));
   image.src=url;
  });
 }
 async function readVerifiedImage(url,sha,signal){
  const request=new AbortController();
  const cancel=()=>request.abort();
  if(signal.aborted)throw Error('cancelled');
  signal.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,10000),limit=6000000;
  try{
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:request.signal});
   if(!response.ok||response.url!==url||!response.body)throw Error('request-error');
   const type=(response.headers.get('content-type')||'').split(';')[0].trim();
   if(!/^image\/(?:jpeg|png|webp)$/.test(type))throw Error('decode-error');
   if(Number(response.headers.get('content-length'))>limit)throw Error('dimensions');
   const reader=response.body.getReader(),chunks=[];
   let bytes=0;
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    bytes+=value.length;if(bytes>limit){request.abort();throw Error('dimensions');}
    chunks.push(value);
   }
   const source=new Uint8Array(bytes);let offset=0;
   for(const chunk of chunks){source.set(chunk,offset);offset+=chunk.length;}
   const digest=await crypto.subtle.digest('SHA-256',source);
   const actual=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
   if(sha!==actual)throw Error('source-mismatch');
   return URL.createObjectURL(new Blob([source],{type}));
  }catch(error){
   if(error.name==='AbortError')throw Error(signal.aborted?'cancelled':'timeout');
   if(error instanceof TypeError)throw Error('request-error');
   throw error;
  }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);request.abort();}
 }
 async function fittingImage(product,signal){
  const url=new URL(product.fittingImageUrl,location.origin);
  const sameSource=product.fittingImageUrl===product.imageUrl;
  const sha=product.fittingImageSha256||(sameSource&&(product.imageSha256||product.sha256));
  const width=product.fittingImageWidth||(sameSource&&(product.imageWidth||product.width));
  const height=product.fittingImageHeight||(sameSource&&(product.imageHeight||product.height));
  // Verify local bytes while keeping the existing image-only CSP for sellers.
  const localCopy=sha&&url.origin===location.origin?await readVerifiedImage(url.href,sha,signal):null;
  try{
   const image=await catalogImage(localCopy||url.href,signal);
   if((width&&image.naturalWidth!==width)||(height&&image.naturalHeight!==height)){
    image.removeAttribute('src');throw Error('source-mismatch');
   }
   image.dataset.sourceUrl=url.href;
   return image;
  }finally{if(localCopy)URL.revokeObjectURL(localCopy);}
 }
 function catalogRaster(image,maxSide,maxPixels){
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>maxPixels)throw Error('dimensions');
  const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight)),raster=document.createElement('canvas');
  raster.width=Math.max(1,Math.round(image.naturalWidth*scale));raster.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=raster.getContext('2d',{willReadFrequently:true});
  try{ctx.drawImage(image,0,0,raster.width,raster.height);ctx.getImageData(0,0,1,1);return raster;}
  catch(error){raster.width=raster.height=1;throw error;}
 }
 function trimGarmentRaster(raster,{requireCutout=false,category}={}){
  const {width,height}=raster,pixels=raster.getContext('2d').getImageData(0,0,width,height),{data}=pixels;
  let minX=width,minY=height,maxX=-1,maxY=-1,transparent=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   if(data[(y*width+x)*4+3]===0){transparent++;continue;}
   minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
  }
  const corners=[0,width-1,(height-1)*width,width*height-1];
  const hasCutout=maxX>=0&&transparent>=width*height*.02&&corners.filter(index=>data[index*4+3]===0).length>=2;
  if(requireCutout&&!hasCutout)throw Error('outfit-cutout');
  if(maxX<0)throw Error('empty_garment');
  const crop={left:minX,top:minY,width:maxX-minX+1,height:maxY-minY+1};
  const silhouette=category&&hasCutout?window.A1GarmentMesh?.outfitSilhouette?.(pixels,crop,category):null;
  if(crop.width===width&&crop.height===height)return {raster,left:0,top:0,silhouette};
  const clipped=document.createElement('canvas');clipped.width=crop.width;clipped.height=crop.height;
  clipped.getContext('2d').drawImage(raster,-minX,-minY);raster.width=raster.height=1;
  return {raster:clipped,left:minX,top:minY,silhouette};
 }
 function appendCatalogLink(target,product,allowed,kind){
  const link=node('a');I.setText(link,'판매처에서 상품 보기');link.href=product.productUrl;
  link.rel=(product.commercial?.affiliate?'sponsored ':'')+'noopener noreferrer';link.referrerPolicy='no-referrer';
  if(kind==='result'){link.dataset.resultCatalogBuy=product.id;link.className='text-link';}
  else link.dataset.selectedCatalogBuy=product.id;
  const current=()=>link.isConnected&&!localDisposed&&link.href===product.productUrl&&allowed();
  link.addEventListener('click',event=>{if(!event.isTrusted||!current())event.preventDefault();});

  // In-app browsers can block the shop or clipboard. Copy the reviewed
  // variant URL only, never the fitting page URL or a value from the DOM.
  const copy=node('button'),status=node('div'),address=node('input');
  copy.type='button';copy.dataset.catalogCopy=product.id;I.setText(copy,'상품 링크 복사');
  status.setAttribute('role','status');status.dataset.catalogCopyStatus=product.id;
  address.type='url';address.readOnly=true;address.hidden=true;address.dataset.catalogAddress=product.id;
  address.setAttribute('aria-label','상품 링크 복사');
  address.style.width='100%';address.style.minWidth='0';address.style.boxSizing='border-box';address.style.fontSize='16px';
  const available=()=>copy.isConnected&&!copy.closest('[hidden]')&&current();
  copy.addEventListener('click',async event=>{
   if(!event.isTrusted||copy.disabled||!available())return;
   copy.disabled=true;address.hidden=true;address.value='';I.setText(status,'');
   try{
    await navigator.clipboard.writeText(product.productUrl);
    if(available())I.setText(status,'복사한 상품 주소를 Safari 주소창에 붙여넣으세요.');
   }catch{
    if(!available())return;
    I.setText(status,'자동 복사가 제한됐습니다. 아래 상품 주소를 길게 눌러 복사한 뒤 Safari에서 여세요.');
    address.value=product.productUrl;address.hidden=false;address.focus();address.select();
   }finally{copy.disabled=false;}
  });
  target.append(link,' ',copy,status,address);
 }
 function appendCatalogOption(target,product){
  if(!product.offerSize)return;
  const label=node('p'),size=[product.color,product.offerSize,product.sizeSystem].filter(Boolean).join(' · ');
  I.setText(label,'판매처 표기 옵션 {size}',{size});target.append(label);
 }
 function compactSelectedFlow(){
  recommendationRequested=false;acceptedPreferences=null;clearCatalog();observedView?.clear();
  form.closest('section').hidden=true;$('#lab-catalog').hidden=true;
  const intro=root.querySelector('.lab-intro');if(intro)intro.hidden=true;
  $('#lab-searches').closest('section').hidden=true;
  for(const child of $('#lab-fitting').children)if(child.id!=='lab-local-photo-fitting'&&child.tagName!=='H2')child.hidden=true;
  const heading=$('#lab-fitting > h2');if(heading)tx(heading,'선택한 의류로 2D 미리보기');
  for(const note of $('#lab-local-photo-fitting').querySelectorAll(':scope > p:not([id])'))note.hidden=true;
  searchForm.hidden=true;
 }
 async function importCatalogOutfit(items){
  clearLocalPhoto({silent:true});
  compactSelectedFlow();
  const outfit={items,layers:[]};localOutfit=outfit;
  syncFitTarget();
  const active=new AbortController(),load={cancel(){active.abort();}},token=localRevision;
  pendingGarment=load;photoFitButton.disabled=true;
  photoRights.checked=true;photoRights.closest('label').hidden=true;localFile.closest('label').hidden=true;
  $('#lab-local-photo-remove-bg').closest('label').hidden=true;
  catalogPanel.hidden=false;
  const title=node('h4'),detail=node('p'),imageStatus=node('p');imageStatus.id='lab-retailer-image-state';imageStatus.setAttribute('role','status');
  I.setText(title,'선택한 코디의 상품');I.setText(detail,'정면의 투명 배경 의류 이미지를 하의, 상의, 아우터 순서로 배치합니다. 승인된 의류의 원본 픽셀을 사용하며, 소재의 움직임이나 실제 착용감은 판단할 수 없습니다.');
  const resultLinks=node('ul'),sourceLinks=node('ul');
  for(const product of items){
   const allowed=()=>isCurrentOutfit(outfit);
   const selectedRow=node('li');selectedRow.append(node('span',product.name+' · '+product.retailerName+' '));
   appendCatalogLink(selectedRow,product,allowed,'selected');sourceLinks.append(selectedRow);
   const row=node('li');row.append(node('span',product.name+' '));
   appendCatalogLink(row,product,allowed,'result');resultLinks.append(row);
  }
  catalogPanel.append(title,detail,sourceLinks,imageStatus);
  const state=(name,message)=>{catalogPanel.dataset.imageState=name;I.setText(imageStatus,message);};
  if(!hasAnalyzedPhoto())window.A1StudioPortrait?.prepareDefault();
  state('loading',catalogImageMessages.loading);
  localMessage('의류 사진을 기기 안에서 준비하고 있습니다.');
  const current=()=>token===localRevision&&!localDisposed&&!active.signal.aborted&&isCurrentOutfit(outfit);
  try{
   // Fetch one approved raster at a time so the studio never retains several decoded originals.
   for(const product of items){
    const image=await fittingImage(product,active.signal);let raster;
    try{
     if(!current())return;
     raster=catalogRaster(image,1200,12000000);
     outfit.layers.push({category:product.category,fit:product.fit,...trimGarmentRaster(raster,{requireCutout:true,category:product.category})});
    }catch(error){if(raster)raster.width=raster.height=1;throw error;}
    finally{image.removeAttribute('src');}
   }
   if(!current())return;
   resultProduct.replaceChildren(resultLinks);resultProduct.hidden=false;
   photoFitButton.disabled=false;syncFitTarget();state('ready',catalogImageMessages.ready);localMessage(fittingReadyCopy());
  }catch(error){
   for(const {raster} of outfit.layers)raster.width=raster.height=1;outfit.layers=[];
   if(!current())return;
   const code=error.name==='SecurityError'?'access-error':error.message;
   const message=code==='outfit-cutout'?'코디 피팅에는 각 의류의 투명 배경 이미지가 필요합니다. 개별 상품 상세는 계속 확인할 수 있습니다.':catalogImageMessages[code]||catalogImageMessages['render-error'];
   state(code,message);localMessage(message);
  }finally{if(pendingGarment===load)pendingGarment=null;}
 }
 async function importCatalogProduct(event){
  const outfit=window.A1CatalogFitting?.currentOutfit?.();if(outfit)return importCatalogOutfit(outfit);
  const product=window.A1CatalogFitting?.current();if(!product)return;
  clearLocalPhoto({silent:true});localCatalogProduct=product;const token=localRevision;
  compactSelectedFlow();
  photoRights.checked=true;photoRights.closest('label').hidden=true;localFile.closest('label').hidden=true;
  photoFitButton.disabled=true;
  const observed=product.sourceKind==='operator-authorized-observation';
  const permissionCopy=product.credit?'공개 라이선스 상품 사진 · 내 사진 사용에는 별도 동의가 필요합니다.':product.authorizationBasis==='supplier-reviewed'?'판매처의 이미지 이용 범위를 확인했습니다. 내 사진 사용에는 별도 동의가 필요합니다.':
   observed?'운영자가 상품 이미지 표시·로컬 2D 배치를 승인했습니다. 내 사진 사용 동의는 별도이며 판매처의 별도 계약 확인을 뜻하지 않습니다.':'상품 이미지 이용 권한 확인 · 사진 사용 동의는 별도입니다.';
  catalogPanel.hidden=false;catalogPanel.append(node('h4',t('선택한 상품')+': '+product.name),node('p',product.brand+' · '+product.retailerName),node('p',t(permissionCopy)));
  appendCatalogOption(catalogPanel,product);
  if(observed&&product.delivery==='remote-reference')catalogPanel.append(node('p',t('판매처 원격 상품사진 · 브라우저에서 이미지 처리가 허용되는 경우에만 배치할 수 있습니다.')));
  if(observed)catalogPanel.append(node('p',t('사이즈와 최종 가격은 판매처에서 확인하세요.')),node('p',t('의류 종류와 사진의 자세를 참고해 배치합니다. 위치와 크기를 조절할 수 있으며 실제 치수·핏을 판정하지 않습니다.')));
  const allowed=()=>isCurrentCatalogProduct(product);
  appendCatalogLink(catalogPanel,product,allowed,'selected');
  const imageStatus=node('p');imageStatus.id='lab-retailer-image-state';imageStatus.setAttribute('role','status');catalogPanel.append(imageStatus);
  const updateImageState=state=>{catalogPanel.dataset.imageState=state;I.setText(imageStatus,catalogImageMessages[state]);};
  $('#lab-local-photo-remove-bg').closest('label').hidden=true;
  if(!hasAnalyzedPhoto())window.A1StudioPortrait?.prepareDefault();
  updateImageState('loading');localMessage('의류 사진을 기기 안에서 준비하고 있습니다.');
  const active=new AbortController(),load={cancel(){active.abort();}};pendingGarment=load;
  let image;
  try{
   image=await fittingImage(product,active.signal);
   if(token!==localRevision||localDisposed||!isCurrentCatalogProduct(product))return;
   localGarment=catalogRaster(image,1600,30000000);
   if(product.fittingImageUrl===product.imageUrl){
    // Reuse the loaded source and keep crop and pose operations on the canvas.
    catalogOriginal=image;image.id='lab-retailer-original-image';image.className='product-discovery-photo';image.alt=product.name;
    const figure=node('figure'),caption=node('figcaption');figure.className='product-discovery-media';if(product.credit)window.A1ProductImages.appendCredit(caption,product.credit,I);else I.setText(caption,'상품 원본 이미지');
    figure.append(image,caption);imageStatus.before(figure);
   }
   resultProduct.replaceChildren(node('p',product.name));appendCatalogOption(resultProduct,product);
   appendCatalogLink(resultProduct,product,allowed,'result');
   if(product.credit){
    const credit=node('p'),design=node('span');window.A1ProductImages.appendCredit(credit,product.credit,I,true);
    I.setText(design,generatedCredit);credit.append(node('br'),design);resultProduct.append(credit);
   }
   resultProduct.hidden=false;
   photoFitButton.disabled=false;updateImageState('ready');
   // Prefer the model only after the visitor enabled both proportion steps.
   // Photo fitting remains selectable. Each target requires separate consent.
   if(event?.detail?.preferPortrait&&(reviewedFlatLay(product)||suggestedFlatLay(product))&&hasAnalyzedPhoto()&&
      $('#ai-clean-canvas')?.dataset.referenceMode==='ai'&&$('#avatar-reference-consent')?.checked&&
      $('#avatar-proportion-consent')?.checked)fitTarget.value='portrait';
   syncFitTarget();
   $('#lab-local-photo-remove-bg').closest('label').hidden=true;
   if(observed&&product.imageKind!=='isolated-garment'){
    startOutline();
    if(reviewedFlatLay(product)){
     outline=wikimediaContour.slice();
     if(applyGarmentOutline({reviewed:true}))localMessage(liveTarget()?liveReady:'검토한 의류 윤곽을 적용했습니다. 동의 후 2D 디자인 참고를 열 수 있습니다.');
    }
    return;
   }
   prepareGarmentPhoto();presetCatalogPlacement(product);localMessage(fittingReadyCopy());
   preparePoseFit();
  }catch(error){
   if(token===localRevision&&!localDisposed&&isCurrentCatalogProduct(product)){
    discardPoseFit();eraseLocalResult();outline=[];editingOutline=false;outlinePanel.hidden=true;
    for(const canvas of [localGarment,preparedGarment,garmentPreview])if(canvas)canvas.width=canvas.height=1;
    localGarment=preparedGarment=null;$('#lab-garment-photo-figure').hidden=true;syncFitTarget();
    if(catalogOriginal){catalogOriginal.closest('figure')?.remove();catalogOriginal=null;}
    resultProduct.hidden=true;resultProduct.replaceChildren();
    const code=error.name==='SecurityError'?'access-error':error.message;
    const state=Object.hasOwn(catalogImageMessages,code)?code:'render-error';
    updateImageState(state);localMessage(catalogImageMessages[state]);
    catalogPanel.append(node('p',t('이 상품의 공식 페이지를 확인하거나 이용 권한이 있는 의류 사진을 직접 선택하세요.')));
    photoRights.checked=false;photoRights.closest('label').hidden=false;localFile.closest('label').hidden=false;
    photoFitButton.disabled=true;
   }
  }
  finally{if(image&&image!==catalogOriginal)image.removeAttribute('src');if(pendingGarment===load)pendingGarment=null;}
 }
 document.addEventListener('a1:catalog-fitting-selected',importCatalogProduct);document.addEventListener('a1:catalog-fitting-clear',()=>clearLocalPhoto({silent:true}));
 function prepareGarmentPhoto(){
  if(!localGarment)return;const canvas=document.createElement('canvas');canvas.width=localGarment.width;canvas.height=localGarment.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(localGarment,0,0);
  if(!localCatalogProduct&&$('#lab-local-photo-remove-bg').checked){
   // Only edge-connected near-white pixels. This is not AI segmentation and
   // must not be used to infer folds or erase a white garment's background.
   const image=ctx.getImageData(0,0,canvas.width,canvas.height),data=image.data,w=canvas.width,h=canvas.height,seen=new Uint8Array(w*h),queue=new Uint32Array(w*h);let start=0,end=0;
   const enqueue=index=>{if(seen[index])return;seen[index]=1;const n=index*4,r=data[n],g=data[n+1],b=data[n+2];if(data[n+3]===0||Math.min(r,g,b)>=235&&Math.max(r,g,b)-Math.min(r,g,b)<=20)queue[end++]=index;};
   for(let x=0;x<w;x++){enqueue(x);enqueue((h-1)*w+x);}for(let y=0;y<h;y++){enqueue(y*w);enqueue(y*w+w-1);}
   while(start<end){const index=queue[start++],x=index%w,y=Math.floor(index/w);data[index*4+3]=0;if(x)enqueue(index-1);if(x+1<w)enqueue(index+1);if(y)enqueue(index-w);if(y+1<h)enqueue(index+w);}ctx.putImageData(image,0,0);
  }
  const {raster:prepared,left,top,silhouette}=localCatalogProduct?
   trimGarmentRaster(canvas,{category:localCatalogProduct.category}):{raster:canvas,left:0,top:0};
  transparentTrim=left||top?{left,top}:null;
  garmentSilhouette=silhouette;
  if(preparedGarment)preparedGarment.width=preparedGarment.height=1;
  preparedGarment=prepared;paintGarmentPreview(prepared);
 }
 function drawOutfit(showResult){
  const outfit=localOutfit;
  if(!isCurrentOutfit(outfit)){clearLocalPhoto();return;}
  if(outfit.layers.length!==outfit.items.length)return;
  const portrait=fitTarget.value!=='photo';
  if(!photoConsent.checked){eraseLocalResult();localMessage(portrait?portraitReadyText:'내 사진 사용 동의를 직접 선택해주세요.');return;}
  const source=fittingSource(),renderer=window.A1GarmentMesh;
  const errorCopy='코디를 배치할 신체 기준점이 부족합니다. 정면 전신 사진을 다시 분석하거나 MODEL A/B 맞춤 인물을 선택하세요.';
  if(!source||!renderer?.outfitPlacement){eraseLocalResult();localMessage(errorCopy);return;}
  // Keep the safely cropped neckline visible in the face-free portrait.
  const cropY=portraitCropTop(source);
  const placements=outfit.layers.map(({raster,category,silhouette,fit})=>renderer.outfitPlacement(raster,source,category,{silhouette,fit,cropTop:cropY}));
  if(placements.some(item=>!item)){eraseLocalResult();localMessage(errorCopy);return;}
  try{
   const scale=Math.min(1,1200/Math.max(source.width,source.height)),width=Math.max(1,Math.round(source.width*scale)),height=Math.max(1,Math.round((source.height-cropY)*scale));
   if(localPhotoCanvas.width!==width)localPhotoCanvas.width=width;
   if(localPhotoCanvas.height!==height)localPhotoCanvas.height=height;
   const ctx=localPhotoCanvas.getContext('2d');ctx.clearRect(0,0,width,height);ctx.imageSmoothingQuality='high';
   ctx.save();ctx.scale(scale,scale);ctx.translate(0,-cropY);ctx.drawImage(source,0,0);
   if(!before.checked){
    outfit.layers.forEach(({raster,category},index)=>{
     const placement=placements[index];
     ctx.save();ctx.translate(placement.x,placement.y);ctx.rotate(placement.angle);
     if(category!=='bottoms'){
      // A subtle edge shadow is placed under the layer. Its opaque source
      // pixels are drawn over the shadow without color correction.
      ctx.shadowColor='rgba(30,24,19,.18)';ctx.shadowBlur=Math.min(4,Math.max(1,placement.width*scale*.018));ctx.shadowOffsetY=Math.max(1,scale*1.8);
     }
     ctx.drawImage(raster,-placement.width/2,-placement.height/2,placement.width,placement.height);ctx.restore();
    });
    if(!handPatches)handPatches=renderer.foregroundHands(source,fittingPose(source));
    for(const {canvas,left,top} of handPatches)ctx.drawImage(canvas,left,top);
   }
   ctx.restore();
   const footer=Math.max(24,width/25);ctx.fillStyle='rgba(255,255,255,.9)';ctx.fillRect(0,height-footer,width,footer);
   ctx.fillStyle='#253b25';ctx.font=Math.max(10,width/46)+'px sans-serif';ctx.fillText('APPROVED ORIGINALS / LOCAL 2D OUTFIT',8,height-footer*.3);
   const result=$('#lab-local-photo-result');result.dataset.outfitIds=outfit.items.map(item=>item.id).join(',');result.dataset.fitTarget=fitTarget.value;
   updatePlacement();result.hidden=false;localMessage(outfitResultText);if(showResult)reveal('#lab-local-photo-result');
  }catch{eraseLocalResult();localMessage('의류 미리보기를 그리지 못했습니다. 사진을 다시 선택해주세요.');}
 }
 function drawLocalPhoto(showResult=false){
  if(fitTarget.value==='photo'&&!hasAnalyzedPhoto()){
   if(localCatalogProduct||localOutfit){localMessage(portraitPendingText);return;}
   localMessage('먼저 사진 분석을 완료해주세요. 사진은 이 기기 안에서만 사용합니다.');if(showResult)reveal('#ai-form');return;
  }
  if(localOutfit){drawOutfit(showResult);return;}
  if(localCatalogProduct&&!isCurrentCatalogProduct(localCatalogProduct)){clearLocalPhoto();return;}
  if(!$('#lab-garment-photo-rights').checked||!localGarment){localMessage('먼저 이용 권한이 있는 의류 사진을 선택해주세요.');if(showResult)reveal('#lab-local-photo-fitting');return;}
  if(poseRequest)return;
  if(editingOutline){localMessage(useSuggestion.hidden?'먼저 상품 사진에서 옷의 윤곽을 선택해주세요.':suggestionHint);if(showResult)(useSuggestion.hidden?garmentPreview:useSuggestion).focus();return;}
  const portrait=fitTarget.value!=='photo';
  if(!photoConsent.checked){eraseLocalResult();localMessage(portrait?portraitReadyText:'내 사진 사용 동의를 직접 선택해주세요.');return;}
  const source=fittingSource();if(!source||source.width<=1||source.height<=1){eraseLocalResult();localMessage(portrait?'맞춤 가상 인물을 다시 준비하거나 내 분석 사진을 선택하세요.':'먼저 사진 분석을 완료해주세요. 사진은 이 기기 안에서만 사용합니다.');return;}
  try{
   if(!preparedGarment)prepareGarmentPhoto();const scale=Math.min(1,1600/Math.max(source.width,source.height));
   const width=Math.max(1,Math.round(source.width*scale)),fullHeight=Math.max(1,Math.round(source.height*scale));
   const height=Math.max(1,Math.round((source.height-portraitCropTop(source))*scale));
   if(localPhotoCanvas.width!==width)localPhotoCanvas.width=width;
   if(localPhotoCanvas.height!==height)localPhotoCanvas.height=height;
   const ctx=localPhotoCanvas.getContext('2d');ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   // Keep placement controls and pose meshes in the original coordinate space.
   ctx.save();ctx.translate(0,height-fullHeight);ctx.drawImage(source,0,0,width,fullHeight);
   if(!$('#lab-local-photo-before').checked){
    const controls=fittingControls(),x=width*controls.x,y=fullHeight*controls.y;
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=controls.opacity;
    if(poseFit){
     if(!poseLayer){
      poseLayer=document.createElement('canvas');poseLayer.width=width;poseLayer.height=fullHeight;
      if(poseFit.shirt)window.A1GarmentMesh.paintStudioShirt(poseLayer.getContext('2d'),preparedGarment,poseFit.shirt,source);
      else window.A1GarmentMesh.paintMesh(poseLayer.getContext('2d'),preparedGarment,poseFit.mesh,scale);
     }
     const {baseline}=poseFit,zoom=controls.scale/baseline.scale;
     ctx.rotate(controls.rotation-baseline.rotation);ctx.scale(zoom,zoom);
     if(poseFit.shirt){ctx.shadowColor="rgba(18,12,8,.3)";ctx.shadowOffsetY=1.2;ctx.shadowBlur=2;}
     ctx.drawImage(poseLayer,-baseline.x*width,-baseline.y*fullHeight);
    }else{
     const width=localPhotoCanvas.width*controls.scale,height=width/(preparedGarment.width/preparedGarment.height);
     ctx.rotate(controls.rotation);ctx.drawImage(preparedGarment,-width/2,-height/2,width,height);
    }
    ctx.restore();
    if(!handPatches&&(poseFit||localCatalogProduct)){
     const target=poseFit?.target||fittingPose(source);
     handPatches=window.A1GarmentMesh?.foregroundHands(source,target)||[];
     const hair=poseFit?.shirt&&window.A1GarmentMesh.studioHair(source);
     if(hair)handPatches.push(hair);
    }
    for(const {canvas,left,top} of handPatches||[])ctx.drawImage(canvas,left*scale,top*scale,canvas.width*scale,canvas.height*scale);
   }
   ctx.restore();
   const footer=Math.max(28,localPhotoCanvas.width/25);ctx.fillStyle='rgba(255,255,255,.9)';ctx.fillRect(0,localPhotoCanvas.height-footer,localPhotoCanvas.width,footer);ctx.fillStyle='#253b25';ctx.font=Math.max(11,localPhotoCanvas.width/45)+'px sans-serif';ctx.fillText(poseFit?.isolated?'POSE-ALIGNED 2D / NOT ACTUAL FIT':portrait?'MODEL A/B / ORIGINAL GARMENT 2D PREVIEW':'LOCAL PHOTO OVERLAY / NOT AI TRY-ON',8,localPhotoCanvas.height-footer*.3);
   if(localCatalogProduct)$('#lab-local-photo-result').dataset.productId=localCatalogProduct.id;
   $('#lab-local-photo-result').dataset.fitTarget=fitTarget.value;
   const alignment=poseFit?.shirt?drapedText:poseFit?.isolated?'자세에 맞춰 소매와 몸통을 정렬한 2D 미리보기입니다. 실제 핏이나 원단 움직임은 재현하지 않습니다.':
    localCatalogProduct?.imageKind==='isolated-garment'?'이 상품은 자세 맞춤을 적용할 수 없어 기본 사진 겹치기로 표시합니다.':null;
   $('#lab-local-photo-result').dataset.poseAlignment=poseFit?'mesh':'overlay';
   updatePlacement();
   $('#lab-local-photo-result').hidden=false;localMessage(generatedCaption||alignment||(portrait?portraitResultText:poseFit?'자세를 반영한 2D 피팅 · 소매와 몸통을 맞췄습니다.':photoResultText));if(showResult)reveal('#lab-local-photo-result');
  }catch{eraseLocalResult();localMessage('의류 미리보기를 그리지 못했습니다. 사진을 다시 선택해주세요.');}
 }
 $('#lab-garment-photo').addEventListener('change',async()=>{
  const file=$('#lab-garment-photo').files?.[0];if(!file)return;
  if(!$('#lab-garment-photo-rights').checked){$('#lab-garment-photo').value='';localMessage('의류 사진을 선택하기 전에 이용 권한을 확인해주세요.');return;}
  clearLocalPhoto({keepRights:true,silent:true});
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<=0||file.size>12*1024*1024){localMessage('JPG·PNG·WebP 의류 사진을 12MB 이하로 선택해주세요.');return;}
  const token=localRevision;localMessage('의류 사진을 기기 안에서 준비하고 있습니다.');
  try{
   const header=new Uint8Array(await file.slice(0,16).arrayBuffer()),starts=bytes=>bytes.every((v,i)=>header[i]===v);
   const valid=file.type==='image/png'?starts([137,80,78,71,13,10,26,10]):file.type==='image/jpeg'?starts([255,216,255]):starts([82,73,70,70])&&[87,69,66,80].every((v,i)=>header[i+8]===v);
   if(!valid)throw Error('format');if(token!==localRevision||localDisposed||!$('#lab-garment-photo-rights').checked)return;
   const canvas=await readLocalGarment(file,token);if(token!==localRevision||localDisposed||!$('#lab-garment-photo-rights').checked){canvas.width=canvas.height=1;return;}localGarment=canvas;prepareGarmentPhoto();outlinePanel.hidden=redrawOutline.hidden=false;outlineHint.hidden=applyOutline.hidden=undoOutline.hidden=true;I.setText(redrawOutline,'의류 영역 선택');localMessage('의류 사진을 준비했습니다. 내 사진 사용에 별도로 동의한 뒤 겹쳐보기를 누르세요.');
  }
  catch(error){if(token===localRevision&&!localDisposed)localMessage(error.message==='dimensions'?'의류 사진이 너무 큽니다. 사진을 줄이거나 스크린샷을 사용해주세요.':'의류 사진을 열지 못했습니다. JPG·PNG 또는 사진의 스크린샷으로 다시 선택해주세요.');}
 });
 $('#lab-garment-photo-rights').addEventListener('change',()=>{if(!$('#lab-garment-photo-rights').checked)clearLocalPhoto();});
 photoConsent.addEventListener('change',()=>{
  if(!photoConsent.checked){
   const hadResult=!$('#lab-local-photo-result').hidden;
   eraseLocalResult();
   if(hadResult)localMessage(withdrawnText);
  }else{
   updateDirect();
   if($('#lab-local-photo-status').textContent===t(withdrawnText))localMessage('');
  }
 });
 photoFitButton.addEventListener('click',()=>{
  resetGenerated();before.checked=false;drawLocalPhoto(true);
 });
 $('#lab-local-photo-clear').addEventListener('click',()=>{clearLocalPhoto();window.A1CatalogFitting?.clear();});
 for(const id of ['lab-local-photo-x','lab-local-photo-y','lab-local-photo-scale','lab-local-photo-rotation','lab-local-photo-opacity','lab-local-photo-before'])$('#'+id).addEventListener('input',()=>{if(!$('#lab-local-photo-result').hidden)drawLocalPhoto();});
 $('#lab-local-photo-remove-bg').addEventListener('change',()=>{try{if(localCatalogProduct||outline.length||editingOutline)return;discardPoseFit();releasePoseLayers();prepareGarmentPhoto();if(!$('#lab-local-photo-result').hidden)drawLocalPhoto();}catch{eraseLocalResult();localMessage('의류 사진의 배경 제거에 실패했습니다. 배경 제거를 끄고 다시 시도해주세요.');}});
 form.addEventListener('submit',e=>{
  e.preventDefault();const candidate=input(),budget=form.querySelector('[name="budget"]');
  const chosen=candidate.style!=='all'||candidate.color!=='any'||candidate.occasion!=='all'||['men','women'].includes(candidate.gender)||candidate.size?.trim()||candidate.budget>0&&budget.value!==budget.defaultValue;
  if(!fixtures&&!chosen){recommendationRequested=false;acceptedPreferences=null;clearCatalog();observedView?.clear();render();notify('스타일·색상·용도·사이즈 중 원하는 조건을 선택해주세요. 기본 예산만으로 의류를 표시하지 않습니다.');return;}
  try{M.preferences(candidate);}catch{notify('입력 조건을 확인해주세요.');return;}
  acceptedPreferences=candidate;recommendationRequested=true;$('#lab-catalog').hidden=false;
  if(!fixtures&&catalogState!=='ready'){loadCatalog();reveal('#lab-catalog');return;}if(update())reveal(ranked.length?'#lab-products':'#lab-catalog');
 });
 $('#lab-body-consent').addEventListener('change',()=>{if(acceptedPreferences)acceptedPreferences={...acceptedPreferences,bodyConsent:$('#lab-body-consent').checked,metrics};update();});
 $('#lab-fixtures').addEventListener('click',()=>{if(!preview)return;fixtures=!fixtures;rows=fixtures?makeFixtures():[];selected=null;compare.clear();eraseFit();update();reveal(fixtures&&ranked.length?'#lab-products':'#lab-catalog');});
 $('#lab-fit').addEventListener('click',()=>draw(true));for(const id of ['lab-fit-y','lab-fit-scale'])$('#'+id).addEventListener('input',()=>{if(!fitCanvas.hidden)draw();});
 $('#lab-fit-consent').addEventListener('change',()=>{if(!$('#lab-fit-consent').checked)eraseFit();else if(selected&&metrics)draw(true);});
 $('#lab-fit-clear').addEventListener('click',()=>{$('#lab-fit-consent').checked=false;eraseFit();reveal('#lab-fit-flow');});
 function clear(){generation++;recommendationRequested=false;acceptedPreferences=null;clearCatalog();observedChoice=null;observedIdeas.replaceChildren();observedIdeas.hidden=true;observedView?.clear();metrics=null;fixtures=false;rows=[];ranked=[];selected=null;compare.clear();form.reset();searchForm.reset();searchResults.replaceChildren();searchStatus.textContent='';$('#lab-reload-image').hidden=true;$('#lab-body-consent').checked=false;$('#lab-body-consent').disabled=true;$('#lab-fit-consent').checked=false;eraseFit();clearLocalPhoto({silent:true});$('#lab-selected').textContent='';$('#lab-status').textContent='';$('#lab-searches').replaceChildren();render();}
 document.addEventListener('a1:analysis-cleared',clear);window.addEventListener('pagehide',clear);
 document.addEventListener('a1:lab-enter',e=>{if(!metrics&&M.validMetrics(e.detail?.metrics)){metrics={...e.detail.metrics};$('#lab-body-consent').disabled=false;}});
 document.addEventListener('a1:analysis-ready',e=>{eraseLocalResult();$('#lab-local-photo-consent').checked=false;if(M.validMetrics(e.detail?.metrics)){metrics={...e.detail.metrics};$('#lab-body-consent').checked=false;$('#lab-body-consent').disabled=false;tx('#ai-notes','사진상 2D 참고 비율이며 실제 치수·건강·의류 사이즈를 판단하지 않습니다. 원본 사진은 외부로 전송하지 않으며 연구실 기능은 무료입니다.');}if(window.A1CatalogFitting?.current()||window.A1CatalogFitting?.currentOutfit?.())importCatalogProduct();});
 document.addEventListener('a1:photo-reference-ready',()=>{eraseLocalResult();photoConsent.checked=false;fitTarget.value='photo';if(window.A1CatalogFitting?.current()||window.A1CatalogFitting?.currentOutfit?.())importCatalogProduct();else syncFitTarget();});
 $('#lab-clear').addEventListener('click',()=>{
  // Use the same cleanup signal for the lab, retailer links and both chats.
  // A click on the disabled photo-only button would skip all of them.
  const photoForm=$('#ai-form');
  if(photoForm?.dataset.a1PhotoInitialized==='true')photoForm.dispatchEvent(new CustomEvent('a1:clear-all'));
  else document.dispatchEvent(new CustomEvent('a1:analysis-cleared',{detail:{reason:'all'}}));
  localMessage('사진, 분석 결과, 검색 조건과 피팅을 모두 지웠습니다.');
 });
 document.addEventListener('a1:language-changed',()=>{render();try{if(acceptedPreferences)updateObserved(M.preferences(acceptedPreferences));else observedView?.clear();}catch{observedView?.clear();}if(metrics)tx('#ai-notes','사진상 2D 참고 비율이며 실제 치수·건강·의류 사이즈를 판단하지 않습니다. 원본 사진은 외부로 전송하지 않으며 연구실 기능은 무료입니다.');if(!fitCanvas.hidden)tx('#lab-fit-status','2D 참고 배치 · 생성형 피팅 아님');});
 window.addEventListener('pagehide',()=>{localDisposed=true;catalogDisposed=true;clearLocalPhoto({silent:true});});
 window.addEventListener('pageshow',()=>{localDisposed=false;catalogDisposed=false;});
 render();I.refresh();root.dataset.loadState='ready';root.hidden=false;const unavailable=document.querySelector('#lab-unavailable');if(unavailable)unavailable.hidden=true;
}
initializeProductLab();
if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',initializeProductLab,{once:true});
document.addEventListener('a1:lab-mounted',initializeProductLab);
document.addEventListener('a1:public-beta-ready',initializeProductLab);
document.addEventListener('a1:public-local-ready',initializeProductLab);
