/* Official-page candidates and operator-authorized local garment images. No private payloads. */
'use strict';
(() => {
 function initialize(){
 const experience=window.A1Preview||(window.A1PublicLocal?.mode==='server-public-local'?window.A1PublicLocal:null)||(window.A1PublicBeta?.mode==='server-free-beta-local'?window.A1PublicBeta:null),D=window.A1ProductDiscovery,C=window.A1ProductCatalog,I=window.A1I18n;
 if(!experience||!D||!I||window.A1ProductDiscoveryView)return;
 document.removeEventListener('a1:public-local-ready',initialize);document.removeEventListener('a1:public-beta-ready',initialize);
 I.register({
  '찾는 옷의 종류나 용도를 알려주세요. 예: 검정 슬랙스, 출근용 셔츠':'Tell us the clothing type or occasion. For example: black slacks or office shirts.',
  '의류 추천 후보':'Clothing recommendations',
  '선택한 의류 비교':'Compare selected garments',
  '선택 1개 · 후보를 하나 더 추가하면 비교할 수 있어요.':'One selected. Add another garment to compare.',
  '상품 두 벌의 정보 비교입니다. 같은 상품의 가격 비교가 아닙니다.':'Compare the details of two garments, not prices for the same item.',
  '비교에 추가':'Add to comparison',
  '비교에서 제외':'Remove from comparison',
  '공식 상품 페이지를 바탕으로 추천합니다. 현재 가격과 옵션은 판매처에서 확인하세요.':'Recommendations are based on official product pages. Check current prices and options at the retailer.',
  '실제 상품사진 · 운영자 이용 승인':'Actual product photo · operator-authorized use',
  '상품 사진 · 판매처 이용 범위 확인':'Product image · retailer usage scope reviewed',
  '이 상품 2D 피팅':'Try this product in 2D',
  '아바타 피팅 열기':'Open avatar fitting',
  '상품 정보를 불러오지 못했습니다. 피팅 버튼을 다시 눌러주세요.':'Could not load the item. Tap the fitting button to retry.',
  '피팅 다시 시도':'Retry fitting',
  '추천 상품 {count}개':'Recommended products ({count})',
  '이용 승인 상품':'Authorized product listings',
  '이용 승인 상품 · 체형 맞춤 추천':'Authorized listings for your proportions',
  '공식 상품 페이지 기반 추천':'Recommendations from official product pages',
  '일부 상품 정보를 불러오지 못했습니다. 다시 불러오거나 판매처 검색을 이용하세요.':'Some listings could not load. Reload them or use retailer search.',
  '공개된 상품 정보로는 입력한 신체 비율과의 적합성을 확인할 수 없습니다.':'The published product details do not establish a match for these proportions.',
  '표시 가격 · 배송과 최종 결제 금액은 판매처에서 확인하세요.':'Listed price. Check delivery and the final amount with the seller.',
  '상품 정보 또는 이미지 이용 조건이 변경되었습니다. 상품 정보를 다시 불러오세요.':'Product data or image terms have changed. Reload the listing.',
  '판매처에서 상품 보기':'View product at the retailer',
  '상품 원본 이미지의 2D 피팅 이용 권한을 확인하지 못했습니다.':'Permission to use the original product image for 2D fitting could not be verified.',
  '2D 피팅 이용 권한이 확인된 상품 이미지가 없습니다.':'No product images have verified permission for 2D fitting.',
  '상품 원본 이미지 확인 중입니다.':'Checking the original product image.',
  '2D 미리보기 전 옷의 가장자리를 직접 선택해야 합니다.':'Select the garment outline before opening the 2D preview.',
  '윤곽 직접 선택':'Outline selection required',
  '윤곽 선택 가능':'Outline options',
  '검토한 윤곽을 적용하거나 직접 그려서 2D로 입어 볼 수 있습니다.':'Use the reviewed outline or trace your own for a 2D preview.',
  '상품 원본으로 2D 피팅을 이용할 수 있습니다.':'You can try this item in 2D using the original product image.',
  '상품사진을 불러오지 못했습니다. 판매처 링크는 계속 사용할 수 있습니다.':'The product photo could not load. The seller link remains available.',
  '상품 이미지 자료를 준비하지 못했습니다. 상품 정보와 판매처 링크는 계속 사용할 수 있습니다.':'Product-image information could not load. Product facts and seller links remain available.',
  '사진을 선택하고 분석한 뒤 내 사진 사용에 별도로 동의해주세요.':'Choose and analyze a photo, then separately consent to use your photo.',
  '추천 근거 자세히 보기':'Explore recommendation evidence',
  '사이즈와 착용감은 판매처 자료로 확인하세요.':'Check the seller’s information for size and comfort.',
  '피팅 준비됨':'Ready for 2D fitting',
  '이미지 확인 중':'Checking image',
  '피팅 이용 불가':'Fitting unavailable',
  '이미지를 불러오지 못함':'Image unavailable',
  '상품 특징':'Product details',
  '슬랙스':'Slacks','데님':'Denim','셔츠':'Shirt','티셔츠':'T-shirt','니트·카디건':'Knitwear · cardigan','재킷':'Jacket','코트':'Coat','원피스':'Dress',

  '같은 조건에서 아직 보지 않은 상품이 없습니다. 색상·핏이나 품목을 바꿔 다시 검색해 보세요.':'You have seen all available matches. Try changing the color, fit, or clothing type.',
  '소매 표기 일치':'Listed sleeve length matches',
  '조건에 맞는 상품이 없습니다. 색상이나 핏, 품목을 바꿔보세요.':'No matches. Try changing the color, fit, or clothing type.',
  '상품 정보를 불러오지 못했습니다. 다시 시도해 주세요.':'Product information could not be loaded. Please try again.',
  '상품 정보를 불러오는 중입니다.':'Loading product information.',
  '현재 조건에 맞는 상품이 없습니다. 조건을 바꾸거나 판매처 검색을 이용하세요.':'No products match these conditions. Adjust your filters or use the retailer searches.',
  '추천 상품 정보가 없습니다. 판매처 검색에서 옷을 찾을 수 있습니다.':'Recommendation data is unavailable. Try the retailer searches.',
  '공식 쇼핑몰 검색 보기':'Browse official retailer searches',
  '판매처에서 검색하고 현재 가격과 배송을 확인하세요.':'Search the retailer’s site and check current prices and delivery there.',
  '가슴':'Chest','허리':'Waist','엉덩이':'Hips','안쪽 다리':'Inseam','어깨':'Shoulders','총장':'Length',
  '예산 충족 여부 미확정':'Budget match unconfirmed',
  '통화가 달라 예산과 비교하지 않았습니다.':'This price uses a different currency from your budget.',
  '원본 사진 · 변형 없음':'Original photo · unmodified',
  '가격 미확인 · 예산 충족 여부 미확정':'Price unknown · budget match unconfirmed',
  '이전 확인 가격 · 예산 충족 여부 미확정':'Previously observed price · budget match unconfirmed',
  '확인 시점에 재고 있음 · 현재는 판매처 확인':'In stock when checked · verify current stock with the seller',
  '이전 재고 기록 · 현재 재고 미확인':'Earlier stock record · current stock unconfirmed',
  '재고 미확인':'Stock unconfirmed',
  '선택 조건에 맞는 옵션이 확인 당시 품절이었습니다. 조건을 조정하거나 나중에 다시 검색해 보세요.':'The matching option was out of stock when checked. Adjust the filters or try again later.',
  '상품 정보를 불러오지 못했습니다. 다시 시도하거나 판매처 검색을 이용하세요.':'Product information could not load. Try again or use the retailer searches.',
  '상품 정보 다시 불러오기':'Reload product information',
  '추천 상품은 KRW 또는 USD를 선택하거나 판매처 검색을 이용하세요.':'Select KRW or USD for recommendations, or use retailer search.',
  '판매처에서 상품 확인':'Check the product at the seller',
  '앱에서 접속이 제한되면 Safari에서 열기':'If the in-app browser is restricted, open in Safari',
  '상품 링크 복사':'Copy product link',
  '복사한 상품 주소를 Safari 주소창에 붙여넣으세요.':'Paste the copied product address into the Safari address bar.',
  '자동 복사가 제한됐습니다. 아래 상품 주소를 길게 눌러 복사한 뒤 Safari에서 여세요.':'Automatic copying was restricted. Press and hold the product address below to copy it, then open it in Safari.',
  '페이지 표시 가격':'Observed page price','가격 미확인':'Price unknown','사이즈 정보 미확인':'Size information unknown','표시 사이즈 {sizes}':'Listed sizes {sizes}',
  '확인 당시 가격':'Price at last observation',
  '소재 미확인':'Material unconfirmed','실측 미확인':'Measurements unconfirmed','소재 {material}':'Material {material}',
  '판매처 표시 핏 {fit}':'Listed fit {fit}','출처 상품 페이지':'Source product page',
  '판매처의 {season} 표기':'Seller lists {season}',
  '{season}에 비교할 특성 · 판매처의 {feature} 표기':'Compare for {season} using the listed feature {feature}',
  '봄':'Spring','여름':'Summer','가을':'Autumn','겨울':'Winter',
  '플리스':'Fleece','보온 안감':'Thermal lining','판매처 실측표 (cm)':'Seller measurements (cm)',
  '세미와이드':'Semi-wide','오버사이즈':'Oversized','슬림핏':'Slim fit','레귤러핏':'Regular fit',
  '페이지 확인 {date}':'Page checked {date}',
  '상품 정보 및 출처':'Product details and source','추천 이유':'Why it matches','상품 종류 일치':'Clothing type matches','카테고리 일치':'Category matches','색상 일치':'Color matches','컬렉션 일치':'Collection matches','핏 표기 일치':'Listed fit matches','사이즈 표기 일치':'Listed size matches','페이지 표시 가격 기준 예산 범위':'Observed price within budget',
  '선택한 용도에 참고할 상품 특징':'Listed details related to your occasion',
  '선택한 용도에 참고할 수 있는 코디':'Outfit idea for the selected occasion','선택한 스타일에 맞는 상품 표기':'Listed details match your style preference',
  '색상 미확인':'Color unconfirmed','컬렉션 미확인':'Collection unconfirmed','핏 정보 미확인':'Fit unconfirmed','사이즈 미확인':'Size unconfirmed','스타일 세부 정보 미확인':'Style details unconfirmed','용도 정보 미확인':'Occasion details unconfirmed','확인 후 24시간 경과 · 판매처 재확인 필요':'Over 24 hours since checking · recheck at the seller',
  '체형을 참고한 이유':'Why it matches your proportions',
  '사진상 비율':'Proportion estimated from the photo','직접 입력 치수로 계산':'Calculated from measurements you entered',
  '어깨와 골반 너비 비율':'Shoulder-to-hip width ratio','다리와 몸통 길이 비율':'Leg-to-torso length ratio',
  '허리와 엉덩이 둘레 비율':'Waist-to-hip circumference ratio','팔과 다리 길이 비율':'Arm-to-leg length ratio',
  '몸통 길이와 키의 비율':'Torso-to-height ratio','다리 길이와 키의 비율':'Leg-to-height ratio','팔 길이와 키의 비율':'Arm-to-height ratio',
  '기장':'Length','핏':'Fit','허리선':'Waistline','소매 길이':'Sleeve length','어깨선':'Shoulder line','실루엣':'Silhouette',
  '짧은 기장 상의':'Cropped top','긴 기장 상의':'Longline top','발목 기장':'Ankle length','긴 바지 기장':'Full-length trousers',
  '와이드핏':'Wide fit','여유핏':'Relaxed fit','허리 밴딩':'Elastic waist','높은 허리선':'High rise',
  '반소매':'Short sleeves','긴소매':'Long sleeves','셋인 숄더':'Set-in shoulder','드롭 숄더':'Drop shoulder',
  '카디건':'Cardigan','일자 실루엣':'Straight silhouette',
  '판매처 의류 실측표 (cm)':'Seller garment measurements (cm)',
  'Anvil 980 (2019) 참고 치수표 (cm)':'Anvil 980 (2019) reference measurements (cm)',
  '판매처가 연결한 참고표입니다. 현재 판매분의 치수는 판매처에서 확인하세요.':'Reference chart linked by the seller. Check current garment dimensions with the seller.',
  '판매처 신체 치수표 (cm)':'Seller body measurements (cm)',
  '판매처 의류 정보':'Seller garment details',
  '{ratio} ({basis}) · {attribute} 비교에 참고할 상품 표기 {feature}':'{ratio} ({basis}) · Listed {feature} for comparing {attribute}',
  '{ratio} ({basis}) · {attribute} 비교 제안 {feature}':'{ratio} ({basis}) · Consider {feature} when comparing {attribute}'
 });
 const factorLabels={comfort:'편안함과 활동성',harmony:'체형과 디자인',size:'사이즈와 여유',preference:'선호 스타일',season:'계절과 용도'};
 const factorReasons={
  roomy_fit:'판매처에 여유 있는 핏으로 표시됨',elastic_waist:'판매처에 허리 밴딩으로 표시됨',seller_stretch:'판매처의 신축성 표기',
  seller_breathability:'판매처의 통기성 표기',seller_free_movement:'판매처의 자유로운 움직임 표기',documented_room:'직접 입력한 치수보다 큰 의류 둘레 표기',
  proportion_feature_match:'판매처 표기 특성과 비교할 신체 비율이 있음',body_chart_exact_reference:'직접 입력 치수가 판매처 기준표와 일치함',
  garment_circumference_room:'판매처의 의류 둘레가 입력한 신체 둘레보다 큼',preferred_fit:'선호 핏의 판매처 표기',preferred_style:'선호 스타일의 판매처 표기',
  preferred_color:'선호 색상의 판매처 표기',seller_season_match:'판매처 계절 표기 일치',listed_season_feature:'계절에 참고할 판매처 표기 특성',
  seller_purpose_match:'판매처 용도 표기 일치',restricted_movement:'판매처에 움직임 제한 표시',low_breathability:'판매처에 낮은 통기성 표시',
  no_stretch:'판매처에 신축성 없음 표시',slim_fit_check:'슬림핏의 실제 여유는 실측표에서 확인',size_unavailable:'선택 사이즈가 확인된 판매 옵션에 없음',
  rigid_chart_too_small:'신축성이 없고 의류 둘레가 직접 입력한 신체 둘레보다 작음',listed_size_check:'선택 사이즈의 재고와 실측표를 판매처에서 확인',
  size_unconfirmed:'사이즈 적합성 미확인',body_chart_range_unconfirmed:'신체 치수표의 허용 범위 미확인',garment_smaller_check:'일부 의류 둘레가 입력한 치수보다 작음',
  chart_circumference_unconfirmed:'실측이 둘레 기준인지 미확인',stretch_unconfirmed:'신축성 미확인',breathability_unconfirmed:'통기성 미확인',mobility_unconfirmed:'활동성 미확인'
 };
 I.register({
  '편안함과 활동성':'Comfort and movement','체형과 디자인':'Proportions and design','사이즈와 여유':'Size and ease','선호 스타일':'Style preferences','계절과 용도':'Season and occasion',
  '판매처에 여유 있는 핏으로 표시됨':'The seller lists a roomy fit','판매처에 허리 밴딩으로 표시됨':'The seller lists an elastic waistband',
  '판매처의 신축성 표기':'The seller lists stretch','판매처의 통기성 표기':'The seller lists breathability','판매처의 자유로운 움직임 표기':'The seller lists freedom of movement',
  '직접 입력한 치수보다 큰 의류 둘레 표기':'Listed garment circumference exceeds the entered measurement',
  '판매처 표기 특성과 비교할 신체 비율이 있음':'A listed feature can be compared against your proportions',
  '직접 입력 치수가 판매처 기준표와 일치함':'Entered measurements match the seller’s chart reference',
  '판매처의 의류 둘레가 입력한 신체 둘레보다 큼':'Listed garment circumference exceeds entered body circumference',
  '선호 핏의 판매처 표기':'Listed fit matches your preference','선호 스타일의 판매처 표기':'Listed style matches your preference','선호 색상의 판매처 표기':'Listed color matches your preference',
  '판매처 계절 표기 일치':'Seller’s season label matches','계절에 참고할 판매처 표기 특성':'Listed feature relevant to the season','판매처 용도 표기 일치':'Seller’s occasion label matches',
  '판매처에 움직임 제한 표시':'Seller lists restricted movement','판매처에 낮은 통기성 표시':'Seller lists low breathability','판매처에 신축성 없음 표시':'Seller lists no stretch',
  '슬림핏의 실제 여유는 실측표에서 확인':'Check the size chart for ease in this slim fit','선택 사이즈가 확인된 판매 옵션에 없음':'The verified listing does not offer the requested size',
  '신축성이 없고 의류 둘레가 직접 입력한 신체 둘레보다 작음':'Non-stretch garment circumference is smaller than your entered measurement',
  '선택 사이즈의 재고와 실측표를 판매처에서 확인':'Check the selected size, stock and measurements with the seller',
  '사이즈 적합성 미확인':'Size fit unconfirmed','신체 치수표의 허용 범위 미확인':'The body chart does not give a fit range',
  '일부 의류 둘레가 입력한 치수보다 작음':'Some garment circumferences are smaller than the entered measurements','실측이 둘레 기준인지 미확인':'The chart does not confirm circumference measurements',
  '신축성 미확인':'Stretch unconfirmed','통기성 미확인':'Breathability unconfirmed','활동성 미확인':'Freedom of movement unconfirmed',
  '공개 자료로 확인할 수 없음':'Unconfirmed by the published listing','추천 근거와 확인 사항':'Recommendation evidence and checks',
  '확인할 항목 {items}':'Items to check · {items}',
  '사이즈 불일치 또는 확인된 착용 조건 때문에 {count}개를 제외했습니다.':'Excluded {count} listings with a verified size or wearing-condition conflict.',
  '상품 검색에 참고할 스타일 조건':'Style criteria for finding clothing','아래 조건은 스타일 제안입니다. 개별 상품의 특성은 판매처 자료를 확인합니다.':'These are styling ideas. Product facts come from the seller listings.',
  '전체 코디를 만들기 위한 상품 정보가 부족합니다.':'There are too few product listings to build a complete outfit.',
  '전체 코디 추천':'Complete outfit recommendations','코디 표시 가격 합계 {amount}':'Listed outfit total · {amount}',
  '이 가격의 사이즈 옵션 {size}':'Size option at this price · {size}',
  '판매처 표기 옵션 {size}':'Retailer-listed option {size}',
  '통화가 다르거나 가격이 미확인이라 합계를 계산할 수 없습니다.':'A total requires known prices in one currency.',
  '상품 교체':'Replace item','선택한 상품을 현재 조건의 코디에 넣을 수 없습니다.':'This item cannot be combined under the current outfit filters.',
  '코디 의류 함께 피팅하기 · 로컬 2D':'Try these outfit garments together · local 2D',
  '중립색끼리 조합':'Neutral color pairing','같은 계열 색상 조합':'Tonal color pairing','상하의 실루엣 대비':'Contrasting top and bottom silhouettes',
  '여유 있는 상하의 실루엣':'Coordinated relaxed silhouettes','판매처에 표시된 소재가 서로 같음':'The items list the same material',
  '상의와 아우터 레이어링':'Layering the top and outerwear','계절 표기 확인':'Season label confirmed','일치하는 용도 표기 확인':'Matching occasion label confirmed',
  '코디 아이디어 · 스타일 제안':'Outfit idea · styling guidance',
  '미니멀 코디는 중립색 두 가지를 고르고, 상의와 하의의 질감이나 폭에 차이를 줘 보세요.':'For a minimal outfit, use two neutral colors and contrast the top and bottom in texture or volume.',
  '출근·격식 코디는 구조적인 상의에 일자 하의를 맞추고 신발의 색을 하의나 벨트와 이어 보세요.':'For office or formal outfits, pair a structured top with straight bottoms and coordinate the shoes with the bottoms or belt.',
  '데이트·외출 코디는 차분한 바탕색에 한 가지 강조색을 더하고, 이너와 아우터 기장 차이를 확인하세요.':'For a date or outing, add a single accent color to a quiet base and check how inner and outer layers differ in length.',
  '스트릿 코디는 넓은 실루엣 한 곳을 중심으로 잡고, 상하의 색과 기장에 대비를 주세요.':'For streetwear, anchor the outfit with one statement silhouette and contrast top and bottom lengths or colors.',
  '활동할 때는 팔과 무릎이 움직일 여유를 확인하고 신축성·통기성 표기가 있는 상품을 비교하세요.':'For activity, check ease through the arms and knees and compare seller-stated stretch and breathability.',
  '일상 코디는 상의와 하의 중 한쪽에 여유를 두고, 신발과 가방은 상하의 중 한 색을 이어 보세요.':'For everyday wear, contrast top and bottom volume and repeat one clothing color in shoes or a bag.'
 });
 const outfitReasons={neutral_color_pair:'중립색끼리 조합',tonal_color_pair:'같은 계열 색상 조합',balanced_volume:'상하의 실루엣 대비',
  coordinated_relaxed_silhouette:'여유 있는 상하의 실루엣',same_listed_material:'판매처에 표시된 소재가 서로 같음',compatible_layering:'상의와 아우터 레이어링',
  seller_season_match:'계절 표기 확인',seller_occasion_match:'일치하는 용도 표기 확인'};
 let loading=null,snapshot=null,requestController=null,loadGeneration=0,imageLoading=null,imageManifest=null,imageController=null;
 let approvedLoading=null,approvedSnapshot=null,approvedController=null;
 const reasonLabels={
  sleeve_matches:'소매 표기 일치',type_matches:'상품 종류 일치',category_matches:'카테고리 일치',color_matches:'색상 일치',
  collection_matches:'컬렉션 일치',fit_matches:'핏 표기 일치',size_matches:'사이즈 표기 일치',
  observed_price_within_budget:'페이지 표시 가격 기준 예산 범위',
  purpose_label_matches:'선택한 용도에 참고할 상품 특징',purpose_coordination_hint:'선택한 용도에 참고할 수 있는 코디',
  style_label_matches:'선택한 스타일에 맞는 상품 표기'
 };
 const warningLabels={color_unconfirmed:'색상 미확인',collection_unconfirmed:'컬렉션 미확인',fit_unconfirmed:'핏 정보 미확인',size_unconfirmed:'사이즈 미확인',style_unconfirmed:'스타일 세부 정보 미확인',occasion_unconfirmed:'용도 정보 미확인',observation_stale:'확인 후 24시간 경과 · 판매처 재확인 필요'};
 const visibleWarnings=new Set(['color_unconfirmed','collection_unconfirmed','fit_unconfirmed','size_unconfirmed']);
 const fitLabels={semiwide:'세미와이드',oversized:'오버사이즈',relaxed:'여유핏',wide:'와이드핏',straight:'일자 실루엣',slim:'슬림핏',regular:'레귤러핏'};
 // Only reasons based on logged conditions or seller evidence. Advice and
 // profile numbers are deliberately not copied into a later chat answer.
 function explanation(row,conditions){
  const mapped={color_match:'color_matches',listed_size_match:'size_matches',fit_match:'fit_matches',
   collection_match:'collection_matches',occasion_match:'purpose_label_matches',style_match:'style_label_matches'};
  const allowed=new Set(['type_matches','category_matches','color_matches','size_matches','sleeve_matches','fit_matches','collection_matches','purpose_label_matches','style_label_matches']);
  const list=new Set((row.reasons||[]).map(code=>mapped[code]||code).filter(code=>allowed.has(code)));
  const out=[];
  const labels=window.A1ShoppingQuery?.describe(conditions,I.language);
  for(const code of list){
   const value={color_matches:labels?.color,sleeve_matches:labels?.sleeve,size_matches:conditions.size,fit_matches:labels?.fit,collection_matches:labels?.collection}[code];
   out.push(value?I.t(reasonLabels[code])+': '+value:I.t(reasonLabels[code]));
  }
  // Do not imply that every matching card satisfies the size when its
  // seller omitted it; the observed matcher can show such candidates.
  if(conditions.size&&!list.has('size_matches'))out.push(I.t(warningLabels.size_unconfirmed));
  return Object.freeze({name:row.product.name,reasons:Object.freeze(out),expiresAt:row.product.expiresAt||null});
 }
 function summarize(row){
  const {name,retailerName,currency,fit,material,checkedAt}=row.product;
  return Object.freeze({name,retailerName,price:D.priceAmount(row.product),currency,fit:fitLabels[fit],material,checkedAt,proportionReasons:row.proportionReasons||[]});
 }
 const proportionLabels={
  ratio:{
   shoulderHip:'어깨와 골반 너비 비율',legTorso:'다리와 몸통 길이 비율',waistHip:'허리와 엉덩이 둘레 비율',
   armLeg:'팔과 다리 길이 비율',torsoHeight:'몸통 길이와 키의 비율',legHeight:'다리 길이와 키의 비율',armHeight:'팔 길이와 키의 비율'
  },
  basis:{photo:'사진상 비율',manual:'직접 입력 치수로 계산'},
  attribute:{length:'기장',fit:'핏',waistline:'허리선',sleeves:'소매 길이',shoulderLine:'어깨선',silhouette:'실루엣'},
  feature:{
   cropped_top:'짧은 기장 상의',longline_top:'긴 기장 상의',ankle_length:'발목 기장',full_length:'긴 바지 기장',
   wide_fit:'와이드핏',relaxed_fit:'여유핏',elastic_waist:'허리 밴딩',high_rise:'높은 허리선',
   short_sleeves:'반소매',long_sleeves:'긴소매',set_in_shoulder:'셋인 숄더',drop_shoulder:'드롭 숄더',
   cardigan_layer:'카디건',straight_line:'일자 실루엣'
  }
 };
 function proportionText(reason,{evidence=false}={}){
  if(!reason)return '';
  const labels={};
  for(const [field,vocabulary] of Object.entries(proportionLabels)){
   const code=reason[field];
   if(typeof code!=='string'||!Object.hasOwn(vocabulary,code))return '';
   labels[field]=I.t(vocabulary[code]);
  }
  return I.t(evidence?'{ratio} ({basis}) · {attribute} 비교에 참고할 상품 표기 {feature}':'{ratio} ({basis}) · {attribute} 비교 제안 {feature}',labels);
 }
 function validProfile(profile){
  if(!profile)return null;
  try{
   const validated=window.A1ProportionProfile?.validate(profile);
   return validated&&typeof validated==='object'?validated:null;
  }catch{return null;}
 }
 const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const isSuitabilityExclusion=reason=>['size_unavailable','size_mismatch','rigid_chart_too_small','comfort_risk'].includes(reason);
 function appendSuitability(target,assessment,{compact=false}={}){
  if(!assessment?.factors)return;
  const details=node('section');details.className='product-discovery-suitability';details.dataset.suitability='';
  const list=node('dl');details.append(node('strong',I.t('추천 근거와 확인 사항')),list);
  const used=new Set();
  for(const [factor, data] of Object.entries(assessment.factors)){
   if(!factorLabels[factor]||data.state==='not_requested')continue;
   const group=node('div');group.dataset.suitabilityFactor=factor;group.dataset.evidenceState=data.state;
   const evidence=data.reasons.filter(code=>factorReasons[code]);evidence.forEach(code=>used.add(code));
   group.append(node('dt',I.t(factorLabels[factor])),node('dd',evidence.length?evidence.map(code=>I.t(factorReasons[code])).join(' · '):I.t('공개 자료로 확인할 수 없음')));list.append(group);
  }
  const checks=assessment.checks.filter(code=>factorReasons[code]&&!used.has(code));
  if(checks.length)details.append(node('p',I.t('확인할 항목 {items}',{items:checks.map(code=>I.t(factorReasons[code])).join(' · ')})));
  if(compact){
   const supported=[...new Set(Object.values(assessment.factors)
    .filter(factor=>factor.state==='supported')
    .flatMap(factor=>factor.reasons.filter(code=>factorReasons[code])))].slice(0,2);
   const lead=node('p',supported.length?supported.map(code=>I.t(factorReasons[code])).join(' · '):I.t('사이즈와 착용감은 판매처 자료로 확인하세요.'));
   lead.className='product-discovery-evidence-lead';
   const disclosure=node('details');disclosure.className='product-discovery-evidence-details';
   disclosure.append(node('summary',I.t('추천 근거 자세히 보기')),details);
   target.append(lead,disclosure);
  }else target.append(details);
 }
 async function load(refresh=false){
  if(refresh&&!loading)snapshot=null;
  if(snapshot)return snapshot;
  if(loading)return loading;
  requestController=new AbortController();const active=requestController,generation=loadGeneration,timer=setTimeout(()=>active.abort(),12000);
  const pending=(async()=>{
   const response=await fetch('/assets/observed-products.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});
   if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('discovery_response');
   const url=new URL(response.url||'/assets/observed-products.json',location.origin);
   if(url.origin!==location.origin||url.pathname!=='/assets/observed-products.json'||url.search)throw Error('discovery_response');
   const text=await response.text();if(text.length>1_000_000)throw Error('discovery_size');
   const value=JSON.parse(text);D.validateSnapshot(value);
   if(active.signal.aborted||generation!==loadGeneration||requestController!==active)throw new DOMException('Discovery read was cleared.','AbortError');
   snapshot=value;return value;
  })();
  loading=pending;
  try{return await pending;}finally{clearTimeout(timer);if(requestController===active)requestController=null;if(loading===pending)loading=null;}
 }
 async function loadImages(refresh=false){
  if(!window.A1ProductImages)return null;
  if(refresh&&!imageLoading)imageManifest=null;
  if(imageManifest)return imageManifest;if(imageLoading)return imageLoading;
  imageController=new AbortController();const active=imageController,generation=loadGeneration,timer=setTimeout(()=>active.abort(),10000);
  const pending=(async()=>{
   const response=await fetch('/assets/product-images.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});
   if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('discovery_images');
   const url=new URL(response.url||'/assets/product-images.json',location.origin);if(url.origin!==location.origin||url.pathname!=='/assets/product-images.json'||url.search)throw Error('discovery_images');
   const text=await response.text();if(text.length>1000000)throw Error('discovery_images');const value=JSON.parse(text);
   if(active.signal.aborted||generation!==loadGeneration||imageController!==active)throw new DOMException('Image read was cleared.','AbortError');
   imageManifest=value;return value;
  })();imageLoading=pending;
  try{return await pending;}finally{clearTimeout(timer);if(imageController===active)imageController=null;if(imageLoading===pending)imageLoading=null;}
 }
 async function loadApproved(refresh){
  if(!C)return null;
  if(refresh&&!approvedLoading)approvedSnapshot=null;
  if(approvedSnapshot)return approvedSnapshot;
  if(approvedLoading)return approvedLoading;
  const path='/assets/approved-products.json',active=new AbortController();
  approvedController=active;
  const timer=setTimeout(()=>active.abort(),10000);
  const pending=(async()=>{
   const response=await fetch(path,{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});
   const url=new URL(response.url||path,location.origin);
   if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'')||url.origin!==location.origin||url.pathname!==path||url.search)throw Error('catalog_response');
   const text=await response.text();if(text.length>1_000_000)throw Error('catalog_size');
   const value=JSON.parse(text);C.validateSnapshot(value);
   if(active.signal.aborted||approvedController!==active)throw new DOMException('Catalog read was cleared.','AbortError');
   approvedSnapshot=value;return value;
  })();approvedLoading=pending;
  try{return await pending;}finally{clearTimeout(timer);if(approvedController===active)approvedController=null;if(approvedLoading===pending)approvedLoading=null;}
 }
 const compareSuitability=(a,b)=>window.A1WardrobeSuitability?.compare(a.suitability,b.suitability)||0;
 function approvedRecommendations(data,conditions,profile,preferences,now){
  if(!data)return {rows:[],excluded:[],blockedUrls:[]};
  const products=C.validateSnapshot(data,now);
  const currencies=conditions.budget!==null||conditions.currency!=='KRW'?[conditions.currency]:[...new Set(products.map(product=>product.currency))];
  const results=currencies.map(currency=>C.search(data,{...conditions,currency},{now,size:conditions.size||'',profile,preferences}));
  const matches=results.flatMap(result=>result.matches);
  const weight=window.A1ProportionRecommendations?.weight;
  const rows=matches.sort((a,b)=>compareSuitability(a,b)||b.score-a.score
   ||(weight?.(b.proportionReasons||[],{ignoreFit:conditions.fit!=='any'})||0)-(weight?.(a.proportionReasons||[],{ignoreFit:conditions.fit!=='any'})||0)
   ||b.product.checkedAt-a.product.checkedAt||a.product.id.localeCompare(b.product.id));
  const excluded=results.flatMap(result=>result.excluded).filter(row=>isSuitabilityExclusion(row.reason));
  const excludedIds=new Set(excluded.map(row=>row.id));
  return {rows,excluded,blockedUrls:products.filter(product=>excludedIds.has(product.id)).map(product=>new URL(product.productUrl).href)};
 }
 // Loading a view, changing language, or applying a body profile is not a request
 // to browse the catalogue. A caller must explicitly submit useful conditions.
 function hasRequestedConditions(conditions){
  if(!conditions||typeof conditions!=='object'||Array.isArray(conditions))return false;
  const defaults={type:'clothing',category:'all',color:'any',fit:'any',purpose:'any',season:'any',sleeve:'any',style:'all',gender:'all',occasion:'all'};
  // Size and budget refine clothing requests without identifying what to show.
  // A unisex label alone is not enough to list every unisex garment.
  return Object.entries(defaults).some(([key,value])=>typeof conditions[key]==='string'&&conditions[key].trim()!==''&&conditions[key]!==value&&!(key==='gender'&&conditions[key]==='unisex'));
 }
 function create(target,{showImages=true,requireProportionEvidence=false,includeApproved=false,compareObserved=false,cardOnly=false,pageSize=Infinity,onSettled=null}={}){
  if(!target||target.dataset.discoveryView)return null;
  target.dataset.discoveryView='true';target.classList.add('product-discovery-view');
  const harmonized=target.id==='shopping-discovery'&&document.body.classList.contains('a1-harmonized');
  let revision=0,disposed=false,last=null,lastProfile=null,lastPreferences={},lastExcluded=[],lastIncludeOutfit=false,reported=null;
  const heading=node('h3'),notice=node('p'),status=node('p'),sourceStatus=node('p'),imageStatus=node('p'),approvedGroup=node('section'),officialGroup=node('section'),unknown=node('section'),retry=node('button');
  const comparison=node('section'),selected=new Set(),comparisonCards=new Map();
  comparison.className='product-discovery-unknown';comparison.dataset.observedComparison='';comparison.hidden=true;
  const guide=node('section'),outfitGroup=node('section'),excludedStatus=node('p');
  guide.hidden=outfitGroup.hidden=excludedStatus.hidden=true;
  guide.className='product-discovery-guide';outfitGroup.className='product-discovery-outfit';excludedStatus.dataset.suitabilityExclusions='';
  const fallback=node('details'),fallbackLabel=node('summary'),fallbackNotice=node('p'),fallbackRetailers=node('div');
  fallback.hidden=true;fallback.dataset.discoverySearchFallback='';fallback.className='product-discovery-retailers';
  I.setText(fallbackLabel,'공식 쇼핑몰 검색 보기');
  I.setText(fallbackNotice,'판매처에서 검색하고 현재 가격과 배송을 확인하세요.');
  fallback.append(fallbackLabel,fallbackNotice,fallbackRetailers);
  fallback.addEventListener('toggle',()=>{
   const query=window.A1ShoppingQuery;
   if(!fallback.open||fallback.hidden||!last||!query?.retailerDestinations||fallbackRetailers.childElementCount)return;
   for(const row of query.retailerDestinations(last))fallbackRetailers.append(experience.retailerActions(row,{showSafariHelp:false}));
  });
  function resetFallback(){fallback.hidden=true;fallback.open=false;fallbackRetailers.replaceChildren();}
  function clearFeedback(){
   // These nodes retain translation bindings. Clear the binding as well as the
   // rendered text so a later DOM refresh cannot restore an earlier error.
   for(const element of [status,sourceStatus,imageStatus,excludedStatus])I.setText(element,'');
   sourceStatus.hidden=excludedStatus.hidden=true;
  }
  I.setText(heading,'의류 추천 후보');
  I.setText(notice,'공식 상품 페이지를 바탕으로 추천합니다. 현재 가격과 옵션은 판매처에서 확인하세요.');
  notice.className='product-discovery-intro';
  status.setAttribute('role','status');status.className='product-discovery-status';unknown.className='product-discovery-unknown';
  unknown.dataset.discoveryPriceUnconfirmed='';
  sourceStatus.setAttribute('role','status');sourceStatus.hidden=true;
  retry.type='button';retry.hidden=true;I.setText(retry,'상품 정보 다시 불러오기');
  imageStatus.setAttribute('role','status');imageStatus.className='product-discovery-image-status';
  officialGroup.className='product-discovery-unknown';officialGroup.hidden=true;officialGroup.dataset.discoveryOfficial='';
  approvedGroup.hidden=true;
  target.replaceChildren(heading,notice,guide,status,sourceStatus,fallback,imageStatus,retry,excludedStatus,approvedGroup,comparison,officialGroup,outfitGroup,unknown);target.hidden=true;target.dataset.state='idle';
  const fitStatusText={
   waiting:'상품 원본 이미지 확인 중입니다.',
   retry:'상품 정보를 불러오지 못했습니다. 피팅 버튼을 다시 눌러주세요.',
   available:'상품 원본으로 2D 피팅을 이용할 수 있습니다.',
   'manual-outline':'2D 미리보기 전 옷의 가장자리를 직접 선택해야 합니다.',
   'suggested-outline':'검토한 윤곽을 적용하거나 직접 그려서 2D로 입어 볼 수 있습니다.',
   'rights-unconfirmed':'상품 원본 이미지의 2D 피팅 이용 권한을 확인하지 못했습니다.',
   'image-unavailable':'상품사진을 불러오지 못했습니다. 판매처 링크는 계속 사용할 수 있습니다.'
  };
  function setFitState(note,state,message=fitStatusText[state]){
   note.dataset.discoveryFitState=state;
   if(compareObserved){
    const entry=[...comparisonCards.values()].find(record=>record.fitNote===note);
    if(entry?.comparedNote)entry.comparedNote.textContent=I.t(fitStatusText[state]);
   }
   if(!harmonized){note.textContent=I.t(message);return;}
   note.classList.add('product-discovery-readiness');
   const labels={waiting:'이미지 확인 중',retry:'피팅 다시 시도',available:'피팅 준비됨','manual-outline':'윤곽 직접 선택','suggested-outline':'윤곽 선택 가능','rights-unconfirmed':'피팅 이용 불가','image-unavailable':'이미지를 불러오지 못함'};
   note.replaceChildren(node('strong',I.t(labels[state])),node('span',I.t(message)));
  }
  function appendProductTags(content,product){
   if(!harmonized)return;
   const types={slacks:'슬랙스',jeans:'데님',shirt:'셔츠',tshirt:'티셔츠',knit:'니트·카디건',jacket:'재킷',coat:'코트',dress:'원피스'};
   const labels=[types[product.type],fitLabels[product.fit]].filter(Boolean);
   if(!labels.length)return;
   const tags=node('ul');tags.className='product-discovery-tags';tags.setAttribute('aria-label',I.t('상품 특징'));
   for(const label of labels)tags.append(node('li',I.t(label)));
   content.append(tags);
  }
  const hasProportionEvidence=row=>Boolean(row.proportionReasons?.length);
  const useProportions=()=>Boolean(requireProportionEvidence&&lastProfile&&Object.keys(lastProfile).length);
  function showGuide(){
   const hints=(window.A1ProportionRecommendations?.guidance(lastProfile)||[]).map(reason=>proportionText(reason)).filter(Boolean).slice(0,4);
   guide.replaceChildren();guide.hidden=!hints.length;
   if(hints.length){
    const list=node('ul');for(const hint of hints)list.append(node('li',hint));
    guide.append(node('h4',I.t('상품 검색에 참고할 스타일 조건')),node('p',I.t('아래 조건은 스타일 제안입니다. 개별 상품의 특성은 판매처 자료를 확인합니다.')),list);
   }
  }
  function appendProportionEvidence(row,article,content){
   const evidence=(row.proportionReasons||[]).map(reason=>proportionText(reason,{evidence:true})).filter(Boolean);
   if(evidence.length){
    article.dataset.proportionEvidence='matched';
    const group=node('div'),list=node('ul');group.className='product-discovery-proportion';group.dataset.proportionReasons='';
    for(const text of evidence)list.append(node('li',text));
    group.append(node('strong',I.t('체형을 참고한 이유')),list);content.append(group);
   }else if(useProportions()){
    article.dataset.proportionEvidence='unconfirmed';
    const note=node('p',I.t('공개된 상품 정보로는 입력한 신체 비율과의 적합성을 확인할 수 없습니다.'));
    note.className='product-discovery-stock';content.append(note);
   }
  }
  function appendSizeChart(details,chart){
   if(!chart?.rows?.length)return;
   const names={chest:'가슴',waist:'허리',hips:'엉덩이',inseam:'안쪽 다리',shoulders:'어깨',length:'총장'};
   const measurements=node('ul');
   for(const row of chart.rows){
    const values=Object.entries(row).filter(([key])=>key!=='size').map(([key,value])=>I.t(names[key])+' '+value.toLocaleString(I.locale));
    measurements.append(node('li',[row.size,...values].join(' · ')));
   }
   const label=chart.reference==='anvil-980-2019'?'Anvil 980 (2019) 참고 치수표 (cm)':chart.kind==='garment'?'판매처 의류 실측표 (cm)':chart.kind==='body'?'판매처 신체 치수표 (cm)':'판매처 실측표 (cm)';
   details.append(node('p',I.t(label)),measurements);
   if(chart.reference==='anvil-980-2019')details.append(node('p',I.t('판매처가 연결한 참고표입니다. 현재 판매분의 치수는 판매처에서 확인하세요.')));
  }
  function approvedLink(product,data,token,field,label,attribute){
   const url=product[field],link=node('a',I.t(label));link.href=url;link.referrerPolicy='no-referrer';
   link.rel=(field==='productUrl'&&product.commercial?.affiliate?'sponsored ':'')+'noopener noreferrer';link.dataset[attribute]=product.id;
   link.addEventListener('click',event=>{
    if(event.isTrusted&&!disposed&&token===revision&&target.isConnected){
     try{const latest=C.validateSnapshot(data).find(row=>row.id===product.id);if(latest?.[field]===url&&link.href===new URL(url).href)return;}catch{}
    }
    event.preventDefault();
   });return link;
  }
  function outfitIdea(){
   const style=last.style&&last.style!=='all'?last.style:lastPreferences.style;
   if(last.purpose==='sport')return '활동할 때는 팔과 무릎이 움직일 여유를 확인하고 신축성·통기성 표기가 있는 상품을 비교하세요.';
   if(last.purpose==='work'||style==='classic')return '출근·격식 코디는 구조적인 상의에 일자 하의를 맞추고 신발의 색을 하의나 벨트와 이어 보세요.';
   if(last.purpose==='event')return '데이트·외출 코디는 차분한 바탕색에 한 가지 강조색을 더하고, 이너와 아우터 기장 차이를 확인하세요.';
   if(style==='minimal')return '미니멀 코디는 중립색 두 가지를 고르고, 상의와 하의의 질감이나 폭에 차이를 줘 보세요.';
   if(style==='streetwear')return '스트릿 코디는 넓은 실루엣 한 곳을 중심으로 잡고, 상하의 색과 기장에 대비를 주세요.';
   return '일상 코디는 상의와 하의 중 한쪽에 여유를 두고, 신발과 가방은 상하의 중 한 색을 이어 보세요.';
  }
  function renderOutfit(catalog,token,now){
   const engine=window.A1WardrobeOutfits;
   if(!includeApproved||!engine||!lastIncludeOutfit||last.category!=='all'||last.type!=='clothing')return;
   const conditions={...last};
   const rows=catalog?approvedRecommendations(catalog,conditions,lastProfile,lastPreferences,now).rows:[];
   const compose=selection=>engine.compose(rows,{conditions,locked:selection});
   const paint=outfit=>{
    outfitGroup.replaceChildren();outfitGroup.hidden=false;outfitGroup.dataset.wardrobeOutfit=outfit.state;
    if(outfit.state!=='ready'){
     outfitGroup.append(node('h4',I.t('코디 아이디어 · 스타일 제안')),node('p',I.t(outfitIdea())),node('p',I.t('전체 코디를 만들기 위한 상품 정보가 부족합니다.')));return;
    }
    const list=node('div');list.className='product-discovery-grid';
    const feedback=node('p');feedback.setAttribute('role','status');
    for(const {slot,product} of outfit.items){
     const item=node('article');item.className='product-discovery-card';item.dataset.outfitItem=product.id;
     const price=product.price===null?I.t('가격 미확인'):product.price.toLocaleString(I.locale)+' '+product.currency;
     item.append(node('h4',product.name),node('p',product.retailerName+' · '+price),approvedLink(product,catalog,token,'productUrl','판매처에서 상품 보기','outfitBuy'));
     if(product.offerSize)item.append(node('p',I.t('이 가격의 사이즈 옵션 {size}',{size:product.offerSize})));
     const alternatives=outfit.alternatives[slot]?.filter(candidate=>candidate.product.id!==product.id)||[];
     if(alternatives.length){
      const label=node('label',I.t('상품 교체')),select=node('select');select.dataset.outfitReplace=slot;
      for(const entry of [product,...alternatives.map(candidate=>candidate.product)]){const option=node('option',entry.name);option.value=entry.id;select.append(option);}
      select.addEventListener('change',event=>{
       if(!event.isTrusted||disposed||token!==revision)return;
       const next={...Object.fromEntries(outfit.items.map(item=>[item.slot,item.product.id])),[slot]:select.value},updated=compose(next);
       if(updated.state!=='ready'){select.value=product.id;I.setText(feedback,'선택한 상품을 현재 조건의 코디에 넣을 수 없습니다.');return;}
       paint(updated);outfitGroup.querySelector('[data-outfit-replace="'+slot+'"]')?.focus({preventScroll:true});
      });label.append(select);item.append(label);
     }
     list.append(item);
    }
    const total=outfit.total===null?I.t('통화가 다르거나 가격이 미확인이라 합계를 계산할 수 없습니다.'):
     I.t('코디 표시 가격 합계 {amount}',{amount:outfit.total.toLocaleString(I.locale)+' '+outfit.currency});
    const reasons=(outfit.reasons||[]).filter(code=>outfitReasons[code]).map(code=>I.t(outfitReasons[code]));
    outfitGroup.append(node('h4',I.t('전체 코디 추천')),list,node('p',total));
    if(reasons.length)outfitGroup.append(node('p',reasons.join(' · ')));
    const layers=outfit.items.filter(({slot})=>['tops','bottoms','outerwear'].includes(slot));
    const expectedLayers=layers.map(({product})=>C.fittingProduct(catalog,product.id));
    if(layers.some(item=>item.slot==='tops')&&layers.some(item=>item.slot==='bottoms')&&document.querySelector('#ai-form')&&window.A1CatalogFitting?.openOutfit
     &&expectedLayers.every(Boolean)){
     const fit=node('button',I.t('코디 의류 함께 피팅하기 · 로컬 2D'));fit.type='button';fit.dataset.outfitFit='';
     fit.addEventListener('click',async event=>{
      if(!event.isTrusted||disposed||token!==revision)return;
      fit.disabled=true;try{await window.A1CatalogFitting.openOutfit(expectedLayers.map(product=>product.id),expectedLayers);}finally{if(fit.isConnected)fit.disabled=false;}
     });outfitGroup.append(fit);
    }
    outfitGroup.append(feedback);
   };
   paint(compose({}));
  }
  function approvedCard(row,token,data){
   const product=row.product,article=node('article');article.className='product-discovery-card';article.dataset.approvedRecommendation=product.id;article.dataset.i18nIgnore='';
   const content=node('div');content.className='product-discovery-content';
   const image=node('img');image.className='product-discovery-photo';image.alt=product.name;image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';
   image.addEventListener('error',()=>{image.hidden=true;article.prepend(node('p',I.t('상품사진을 불러오지 못했습니다. 판매처 링크는 계속 사용할 수 있습니다.')));},{once:true});
   image.src=product.imageUrl;
   const seller=node('p',product.brand+' · '+product.retailerName);seller.className='product-discovery-brand';
   const price=node('p',product.price===null?I.t('가격 미확인'):product.price.toLocaleString(I.locale)+' '+product.currency);price.className='product-discovery-price';
   const checked=new Date(product.checkedAt),date=node('time',I.t('페이지 확인 {date}',{date:checked.toLocaleDateString(I.locale)}));date.dateTime=checked.toISOString();
   content.append(seller,node('h4',product.name));appendProductTags(content,product);
   if(!harmonized)content.append(price,date,node('p',I.t('표시 가격 · 배송과 최종 결제 금액은 판매처에서 확인하세요.')));
   const option=[product.color,product.offerSize,product.offerSize?product.sizeSystem:null].filter(Boolean).join(' · ');
   if(option)content.append(node('p',I.t('판매처 표기 옵션 {size}',{size:option})));
   if(product.material)content.append(node('p',I.t('소재 {material}',{material:product.material})));
   appendProportionEvidence(row,article,content);
   appendSuitability(content,row.suitability,{compact:harmonized});
   if(harmonized){
    const metadata=node('div');metadata.className='product-discovery-metadata';
    metadata.append(price,date,node('p',I.t('표시 가격 · 배송과 최종 결제 금액은 판매처에서 확인하세요.')));content.append(metadata);
   }
   const fitName=fitLabels[product.fit];
   if(fitName||product.sizes.length||product.sizeChart?.rows?.length){
    const details=node('details');details.className='product-discovery-details';
    details.append(node('summary',I.t('판매처 의류 정보')));
    if(fitName)details.append(node('p',I.t('판매처 표시 핏 {fit}',{fit:I.t(fitName)})));
    if(product.sizes.length)details.append(node('p',I.t('표시 사이즈 {sizes}',{sizes:product.sizes.join(', ')})));
    appendSizeChart(details,product.sizeChart);
    content.append(details);
   }
   const actions=node('div');actions.className='product-discovery-actions';
   const current=()=>!disposed&&token===revision&&article.isConnected;
   actions.append(approvedLink(product,data,token,'productUrl','판매처에서 상품 보기','discoveryApprovedBuy'));
   if(!cardOnly)actions.append(approvedLink(product,data,token,'sourceUrl','출처 상품 페이지','discoveryApprovedSource'));
   const feedback=node('p');feedback.setAttribute('role','status');
   const expected=C.fittingProduct(data,product.id);
   if(expected){
    const fit=node('button',I.t('이 상품 2D 피팅'));fit.type='button';fit.dataset.discoveryApprovedFit=product.id;
    fit.addEventListener('click',async event=>{
     if(!event.isTrusted||!current()||fit.disabled)return;
     const fitting=window.A1CatalogFitting;
     if(!C.fittingProduct(data,product.id)||!fitting){fit.disabled=true;I.setText(feedback,'상품 정보 또는 이미지 이용 조건이 변경되었습니다. 상품 정보를 다시 불러오세요.');return;}
     fit.disabled=true;I.setText(feedback,'');
     const failure=await fitting.open(product.id,expected,undefined,{isCurrent:current});
     if(!current())return;
     fit.disabled=failure?.retryable===false||!C.fittingProduct(data,product.id);
     if(failure){
      I.setText(feedback,failure.retryable?fitStatusText.retry:failure.message);
      if(!failure.retryable&&approvedSnapshot===data)approvedSnapshot=null;
     }
    });actions.append(fit);
   }else I.setText(feedback,'상품 원본 이미지의 2D 피팅 이용 권한을 확인하지 못했습니다.');
   content.append(actions,feedback);article.append(image,content);return article;
  }
  function card(row,token){
   const p=row.product,article=node('article');article.className='product-discovery-card';article.dataset.discoveryId=p.id;article.dataset.i18nIgnore='';
   const content=node('div');content.className='product-discovery-content';article.append(content);
   const brand=node('p',p.brand+' · '+p.retailerName);brand.className='product-discovery-brand';
   content.append(brand,node('h4',p.name));appendProductTags(content,p);
   const price=node('p');price.className='product-discovery-price';
   if(p.price===null){price.dataset.unknown='true';price.textContent=I.t('가격 미확인');}
   else price.append(node('strong',(p.currency==='USD'?D.priceAmount(p).toLocaleString(I.locale,{minimumFractionDigits:2,maximumFractionDigits:2}):p.price.toLocaleString(I.locale))+' '+p.currency),node('span',I.t('확인 당시 가격')));
   const checked=new Date(p.checkedAt),date=node('time',I.t('페이지 확인 {date}',{date:checked.toLocaleDateString(I.locale)}));date.dateTime=checked.toISOString();
   const sizes=node('p',p.sizes.length?I.t('표시 사이즈 {sizes}',{sizes:p.sizes.join(', ')}):I.t('사이즈 정보 미확인'));sizes.className='product-discovery-sizes';
   if(!harmonized)content.append(price,sizes,date);
   const budgetMessage=p.price===null?'가격 미확인 · 예산 충족 여부 미확정':row.warnings.includes('budget_currency_unconfirmed')?
    '통화가 달라 예산과 비교하지 않았습니다.':row.warnings.includes('budget_price_stale')?'이전 확인 가격 · 예산 충족 여부 미확정':null;
   if(last.budget!=null&&budgetMessage){
    const note=node('p',I.t(budgetMessage));note.dataset.discoveryBudgetUnconfirmed='';content.append(note);
   }
   const reasons=node('ul');reasons.className='product-discovery-reasons';reasons.setAttribute('aria-label',I.t('추천 이유'));
   for(const code of row.reasons)if(reasonLabels[code])reasons.append(node('li',I.t(reasonLabels[code])));
   if(row.seasonEvidence){
    const {season,basis,feature}=row.seasonEvidence;
    const seasonName={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}[season];
    const featureName={short_sleeves:'반소매',cardigan_layer:'카디건',fleece:'플리스',thermal_lining:'보온 안감'}[feature];
    if(seasonName&&basis==='source-label')reasons.append(node('li',I.t('판매처의 {season} 표기',{season:I.t(seasonName)})));
    else if(seasonName&&featureName)reasons.append(node('li',I.t('{season}에 비교할 특성 · 판매처의 {feature} 표기',{season:I.t(seasonName),feature:I.t(featureName)})));
   }
   if(reasons.children.length)content.append(reasons);
   appendProportionEvidence(row,article,content);
   appendSuitability(content,row.suitability,{compact:harmonized});
   if(harmonized){
    const metadata=node('div');metadata.className='product-discovery-metadata';metadata.append(price,sizes,date);content.append(metadata);
   }
   const stockLabels={in_stock:'확인 시점에 재고 있음 · 현재는 판매처 확인',stale:'이전 재고 기록 · 현재 재고 미확인',unknown:'재고 미확인'};
   const stockNote=node('p',I.t(stockLabels[row.availability]));stockNote.className='product-discovery-stock';stockNote.dataset.discoveryStock=row.availability;content.append(stockNote);
   const uncertainties=row.warnings.filter(code=>visibleWarnings.has(code));
   if(uncertainties.length){
    const caution=node('p',uncertainties.map(code=>I.t(warningLabels[code])).join(' · '));
    caution.className='product-discovery-stock';content.append(caution);
   }
   const actions=node('div');actions.className='product-discovery-actions';
   const link=node('a',I.t('판매처에서 상품 보기'));link.href=p.productUrl;link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.dataset.discoveryBuy=p.id;
   link.addEventListener('click',event=>{if(!event.isTrusted||disposed||token!==revision||!D.safeProductUrl(p.productUrl)||link.href!==p.productUrl)event.preventDefault();});
   actions.append(link);content.append(actions);
   const fittingNote=node('p');fittingNote.className='product-discovery-stock';
   setFitState(fittingNote,showImages?'waiting':'rights-unconfirmed');content.append(fittingNote);
   const details=node('details');details.className='product-discovery-details';
   details.append(node('summary',I.t('상품 정보 및 출처')));
   const warnings=node('ul');warnings.className='product-discovery-warnings';
   for(const code of row.warnings)if(warningLabels[code]&&!visibleWarnings.has(code))warnings.append(node('li',I.t(warningLabels[code])));
   if(warnings.children.length)details.append(warnings);
   details.append(node('p',p.priceNote),node('p',p.sourceNote));
   details.append(node('p',p.material?I.t('소재 {material}',{material:p.material}):I.t('소재 미확인')));
   const fitName=fitLabels[p.fit];
   if(fitName)details.append(node('p',I.t('판매처 표시 핏 {fit}',{fit:I.t(fitName)})));
   if(p.sizeChart?.rows?.length)appendSizeChart(details,p.sizeChart);
   else details.append(node('p',I.t('실측 미확인')));
   const source=node('a',I.t('출처 상품 페이지'));
   source.href=p.sourceUrl;source.rel='noopener noreferrer';source.referrerPolicy='no-referrer';source.dataset.discoverySource=p.id;
   source.addEventListener('click',event=>{if(!event.isTrusted||disposed||token!==revision||!D.safeProductUrl(p.sourceUrl)||source.href!==p.sourceUrl)event.preventDefault();});
   if(!cardOnly)details.append(source);
   if(p.observedFeatures.length)details.append(node('p',p.observedFeatures.join(' · ')));
   const copy=node('button',I.t('상품 링크 복사'));copy.type='button';copy.dataset.discoveryCopy=p.id;
   const address=node('input');address.type='url';address.readOnly=true;address.value=p.productUrl;address.setAttribute('aria-label',I.t('상품 링크 복사'));address.className='product-discovery-address';
   const copyStatus=node('p');copyStatus.setAttribute('role','status');
   copy.addEventListener('click',async event=>{
    if(!event.isTrusted||disposed||token!==revision||!D.safeProductUrl(p.productUrl))return;
    try{await navigator.clipboard.writeText(p.productUrl);if(disposed||token!==revision)return;copyStatus.textContent=I.t('복사한 상품 주소를 Safari 주소창에 붙여넣으세요.');}
    catch{if(disposed||token!==revision)return;address.focus();address.select();copyStatus.textContent=I.t('자동 복사가 제한됐습니다. 아래 상품 주소를 길게 눌러 복사한 뒤 Safari에서 여세요.');}
   });
   details.append(node('p',I.t('앱에서 접속이 제한되면 Safari에서 열기')),address,copy,copyStatus);
   content.append(details);
   if(compareObserved){
    const button=node('button');button.type='button';button.dataset.observedCompare=p.id;
    comparisonCards.set(p.id,{product:p,button,reasons,fitNote:fittingNote});
    button.addEventListener('click',()=>toggleComparison(p.id,token));
    actions.append(button);
   }
   return article;
  }
  function toggleComparison(id,token){
   if(disposed||token!==revision||!comparisonCards.has(id))return;
   if(selected.has(id))selected.delete(id);else if(selected.size<2)selected.add(id);
   renderComparison(token);
  }
  function renderComparison(token){
   if(!compareObserved)return;
   for(const id of selected)if(!comparisonCards.has(id))selected.delete(id);
   for(const [id,card] of comparisonCards){
    const chosen=selected.has(id);
    card.button.textContent=I.t(chosen?'비교에서 제외':'비교에 추가');
    card.button.setAttribute('aria-pressed',String(chosen));
    card.button.disabled=!chosen&&selected.size>=2;
    card.comparedNote=null;
   }
   comparison.replaceChildren();comparison.hidden=!selected.size;
   if(!selected.size)return;
   const title=node('h4',I.t('선택한 의류 비교')),summary=node('p',I.t(selected.size===1?'선택 1개 · 후보를 하나 더 추가하면 비교할 수 있어요.':'상품 두 벌의 정보 비교입니다. 같은 상품의 가격 비교가 아닙니다.'));
   summary.setAttribute('role','status');comparison.append(title,summary);
   const grid=node('div');grid.className='product-discovery-grid';
   for(const id of selected){
    const record=comparisonCards.get(id),{product:p,fitNote,button}=record;
    const article=node('article');article.className='product-discovery-card';article.dataset.observedComparisonItem=id;
    const content=node('div');content.className='product-discovery-content';article.append(content);
    content.append(node('h5',p.name),node('p',p.brand+' · '+p.retailerName));
    if(p.fit&&p.fit!=='any'&&fitLabels[p.fit])content.append(node('p',I.t('판매처 표시 핏 {fit}',{fit:I.t(fitLabels[p.fit])})));
    if(record.reasons.children.length)content.append(record.reasons.cloneNode(true));
    if(p.sizeChart?.rows?.length)appendSizeChart(content,p.sizeChart);
    else content.append(node('p',I.t('실측 미확인')));
    const state=fitNote.dataset.discoveryFitState;
    record.comparedNote=node('p',I.t(fitStatusText[state]));content.append(record.comparedNote);
    const link=node('a',I.t('판매처에서 상품 보기'));link.href=p.productUrl;link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
    link.addEventListener('click',event=>{if(!event.isTrusted||disposed||token!==revision||!selected.has(id)||!D.safeProductUrl(p.productUrl)||link.href!==p.productUrl)event.preventDefault();});
    const remove=node('button',I.t('비교에서 제외'));remove.type='button';
    remove.addEventListener('click',()=>{toggleComparison(id,token);button.focus();});
    const actions=node('div');actions.className='product-discovery-actions';actions.append(link,remove);content.append(actions);grid.append(article);
   }
   comparison.append(grid);
  }
  async function decorateImages(data,token,refresh,showSummary){
   target.dataset.imageState='loading';
   const markUnavailable=()=>{for(const note of target.querySelectorAll('[data-discovery-fit-state="waiting"]'))setFitState(note,'rights-unconfirmed');};
   try{
    const manifest=await loadImages(refresh);if(disposed||token!==revision||!target.isConnected)return;
    const P=window.A1ProductImages;
    if(!manifest||!P){target.dataset.imageState='unavailable';markUnavailable();return;}
    P.validateManifest(manifest,data);let count=0;
    for(const article of target.querySelectorAll('[data-discovery-id]')){
     const id=article.dataset.discoveryId,note=article.querySelector('[data-discovery-fit-state]');
     const product=P.displayProduct(manifest,data,id),fitting=P.fittingProduct(manifest,data,id);
     if(!fitting)setFitState(note,'rights-unconfirmed');
     if(!product)continue;
     const media=node('div');media.className='product-discovery-media';
     const image=node('img');image.className='product-discovery-photo';image.alt=product.name;image.referrerPolicy='no-referrer';image.loading='lazy';image.decoding='async';
     const caption=node('p',product.credit?undefined:I.t(product.authorizationBasis==='supplier-reviewed'?'상품 사진 · 판매처 이용 범위 확인':'실제 상품사진 · 운영자 이용 승인'));caption.className='product-discovery-image-caption';
     if(product.credit)P.appendCredit(caption,product.credit,I);
     const action=node('button',I.t('이 상품 2D 피팅'));action.type='button';action.dataset.discoveryFit=id;action.disabled=true;
     const current=()=>!disposed&&token===revision&&article.isConnected;
     const availability=valid=>P.hasSuggestedOutline?.(valid)?'suggested-outline':P.requiresManualOutline(valid)?'manual-outline':'available';
     function rejectCard(message){
      action.disabled=true;
      image.hidden=caption.hidden=true;
      setFitState(note,'rights-unconfirmed',message);
      // Do not let the next search resurrect the stale listing from cache.
      if(snapshot===data)snapshot=null;
      if(imageManifest===manifest)imageManifest=null;
     }
     image.addEventListener('load',()=>{
      if(!current()||!fitting||image.hidden||!image.naturalWidth)return;
      const valid=P.fittingProduct(manifest,data,id);
      if(!valid){rejectCard();return;}
      setFitState(note,availability(valid));action.disabled=false;
     });
     image.addEventListener('error',()=>{
      if(disposed||token!==revision)return;
      image.hidden=true;action.disabled=true;
      caption.textContent=I.t('상품사진을 불러오지 못했습니다. 판매처 링크는 계속 사용할 수 있습니다.');
      if(fitting)setFitState(note,'image-unavailable');
     });
     action.addEventListener('click',async event=>{
      if(!event.isTrusted||!current()||action.disabled)return;
      // Place errors next to the pressed button, including the avatar action
      // above the image attribution. Keep one note per card and comparison.
      note.setAttribute('role','status');
      if(action.parentElement.classList.contains('avatar-fit-action'))action.parentElement.after(note);
      if(!P.fittingProduct(manifest,data,id)){rejectCard();return;}
      if(!window.A1CatalogFitting?.openObserved){setFitState(note,'image-unavailable');return;}
      action.disabled=true;setFitState(note,'waiting');
      const failure=await window.A1CatalogFitting.openObserved(id,fitting,undefined,{preferPortrait:target.id==='avatar-recommendation-results',isCurrent:current});
      if(!current()||image.hidden)return;
      if(failure?.retryable===false){rejectCard(failure.message);return;}
      const valid=P.fittingProduct(manifest,data,id);
      if(!valid){rejectCard();return;}
      action.disabled=false;setFitState(note,failure?'retry':availability(valid));
     });
     media.append(image,caption);image.src=product.imageUrl;article.prepend(media);
     if(fitting){
      const avatar=target.id==='avatar-recommendation-results'&&
       P.studioExample?.(fitting,document.querySelector('#studio-personal-model-select')?.value);
      if(avatar){
       I.setText(action,'아바타 피팅 열기');
       const shortcut=node('div');shortcut.className='product-discovery-actions avatar-fit-action';
       shortcut.append(action);image.after(shortcut);
      }else article.querySelector('.product-discovery-actions').append(action);
     }
     count++;
    }
    target.dataset.imageState='ready';target.dataset.imageCount=String(count);
    I.setText(imageStatus,!count&&showSummary?'2D 피팅 이용 권한이 확인된 상품 이미지가 없습니다.':'');
   }catch(error){
    if(disposed||token!==revision)return;
    target.dataset.imageState='error';markUnavailable();
    if(showSummary)I.setText(imageStatus,error.message==='product_image_authorization_expired'?'2D 피팅 이용 권한이 확인된 상품 이미지가 없습니다.':'상품 이미지 자료를 준비하지 못했습니다. 상품 정보와 판매처 링크는 계속 사용할 수 있습니다.');
   }
  }
  function notifySettled(){
   if(disposed||!target.isConnected||typeof onSettled!=='function')return;
   const summary=reported||Object.freeze({state:target.dataset.state,count:0,unconfirmed:0,productUrls:Object.freeze([])});
   // A consumer cannot turn a completed catalog result into a load failure.
   try{onSettled(summary);}catch{}
  }
  async function search(conditions,{requested=false,profile=null,preferences={},refresh=false,excludeProductUrls=[],includeOutfit=false}={}){
   if(disposed)return false;
   if(requested!==true){clear();return false;}
   if(!hasRequestedConditions(conditions)){
    clear();target.hidden=false;target.dataset.state='awaiting_conditions';heading.hidden=notice.hidden=true;
    I.setText(status,'찾는 옷의 종류나 용도를 알려주세요. 예: 검정 슬랙스, 출근용 셔츠');
    return false;
   }
   const token=++revision;last={...conditions};lastIncludeOutfit=includeOutfit===true&&(!last.sleeve||last.sleeve==='any');
   heading.hidden=notice.hidden=false;
   lastProfile=validProfile(profile);lastPreferences={...preferences,measurements:{...preferences?.measurements}};lastExcluded=[...excludeProductUrls];
   reported=null;
   comparisonCards.clear();comparison.replaceChildren();comparison.hidden=true;
   target.hidden=false;target.dataset.state='loading';target.dataset.imageState='idle';
   delete target.dataset.count;delete target.dataset.snapshotCount;delete target.dataset.imageCount;
   clearFeedback();outfitGroup.replaceChildren();outfitGroup.hidden=true;approvedGroup.replaceChildren();approvedGroup.hidden=true;officialGroup.replaceChildren();officialGroup.hidden=true;unknown.replaceChildren();unknown.hidden=true;retry.hidden=true;resetFallback();I.setText(status,'상품 정보를 불러오는 중입니다.');
   showGuide();
   const usesObservations=!last.currency||['KRW','USD'].includes(last.currency);
   if(!usesObservations&&!includeApproved){target.dataset.state='unsupported';fallback.hidden=cardOnly;I.setText(status,'추천 상품은 KRW 또는 USD를 선택하거나 판매처 검색을 이용하세요.');return false;}
   try{
    const [observed,registered]=await Promise.allSettled([usesObservations?load(refresh):null,includeApproved?loadApproved(refresh):null]);
    if(disposed||token!==revision||!target.isConnected)return false;
    const data=observed.value,catalog=registered.value;
    if(!data&&!catalog)throw Error('discovery_unavailable');
    const result=data?D.search(data,last,{profile:lastProfile,preferences:lastPreferences}):{candidates:[],budgetUnconfirmed:[],excluded:[],snapshotCount:0};
    const now=Date.now();
    const {rows:approvedRows,excluded:approvedExcluded,blockedUrls}=approvedRecommendations(catalog,last,lastProfile,lastPreferences,now);
    const approved=approvedRows.filter(row=>!lastExcluded.includes(row.product.productUrl));
    const risks=new Set([...approvedExcluded.map(row=>row.id),...result.excluded.filter(row=>isSuitabilityExclusion(row.reason)).map(row=>row.product.id)]);
    if(risks.size){I.setText(excludedStatus,'사이즈 불일치 또는 확인된 착용 조건 때문에 {count}개를 제외했습니다.',{count:risks.size});excludedStatus.hidden=false;}
    const excluded=new Set([...lastExcluded,...blockedUrls,...approvedRows.map(row=>new URL(row.product.productUrl).href)]);
    const unique=rows=>rows.filter(row=>!excluded.has(new URL(row.product.productUrl).href));
    const eligible=rows=>cardOnly?unique(rows).filter(row=>!(
     last.size&&row.warnings.includes('size_unconfirmed')||last.color&&last.color!=='any'&&row.warnings.includes('color_unconfirmed')
    )):unique(rows);
    const observedRows=eligible(result.candidates);
    const ranked=[...approved,...observedRows].sort(compareSuitability).slice(0,pageSize);
    const displayedApproved=ranked.filter(row=>approved.includes(row));
    const candidates=ranked.filter(row=>observedRows.includes(row));
    const budgetUnconfirmed=eligible(result.budgetUnconfirmed).slice(0,pageSize);
    // A missing source can contain the only matching option. For a card-only
    // search, offer a retry instead of reporting that no clothing matched.
    const partial=observed.status==='rejected'||registered.status==='rejected';
    if(cardOnly&&partial&&!ranked.length&&!budgetUnconfirmed.length)throw Error('discovery_unavailable');
    reported=Object.freeze({
     state:'ready',count:ranked.length,unconfirmed:budgetUnconfirmed.length,
     productUrls:Object.freeze([...ranked,...budgetUnconfirmed].map(row=>row.product.productUrl)),
     products:Object.freeze(ranked.slice(0,3).map(summarize)),
     ...(cardOnly?{explanations:Object.freeze(ranked.slice(0,2).map(row=>explanation(row,last)))}:{})
    });
    target.dataset.state='ready';target.dataset.count=String(candidates.length);target.dataset.snapshotCount=String(result.snapshotCount);
    fallback.hidden=cardOnly||!partial&&Boolean(approved.length);
    if(partial){I.setText(sourceStatus,'일부 상품 정보를 불러오지 못했습니다. 다시 불러오거나 판매처 검색을 이용하세요.');sourceStatus.hidden=false;retry.hidden=false;}
    if(!result.snapshotCount&&!catalog?.products.length)I.setText(status,cardOnly?'조건에 맞는 상품이 없습니다. 색상이나 핏, 품목을 바꿔보세요.':'추천 상품 정보가 없습니다. 판매처 검색에서 옷을 찾을 수 있습니다.');
    else if(!ranked.length&&!budgetUnconfirmed.length){
     if(!lastExcluded.length&&result.excluded.some(row=>row.reason==='out_of_stock'))I.setText(status,'선택 조건에 맞는 옵션이 확인 당시 품절이었습니다. 조건을 조정하거나 나중에 다시 검색해 보세요.');
     else I.setText(status,cardOnly?(lastExcluded.length?'같은 조건에서 아직 보지 않은 상품이 없습니다. 색상·핏이나 품목을 바꿔 다시 검색해 보세요.':'조건에 맞는 상품이 없습니다. 색상이나 핏, 품목을 바꿔보세요.'):'현재 조건에 맞는 상품이 없습니다. 조건을 바꾸거나 판매처 검색을 이용하세요.');
    }
    else I.setText(status,'추천 상품 {count}개',{count:ranked.length+budgetUnconfirmed.length});
    if(displayedApproved.length){
     const list=node('div');list.className='product-discovery-grid';
     for(const row of displayedApproved)list.append(approvedCard(row,token,catalog));
     approvedGroup.append(node('h4',I.t(approved.some(hasProportionEvidence)?'이용 승인 상품 · 체형 맞춤 추천':'이용 승인 상품')),list);approvedGroup.hidden=false;
    }
    function renderGroup(section,title,rows){
     section.hidden=!rows.length;if(!rows.length)return;
     const list=node('div');list.className='product-discovery-grid';
     for(const row of rows)list.append(card(row,token));
     section.append(node('h4',I.t(title)),list);
    }
    renderGroup(officialGroup,'공식 상품 페이지 기반 추천',candidates);
    renderGroup(unknown,'예산 충족 여부 미확정',budgetUnconfirmed);
    renderComparison(token);
    try{renderOutfit(catalog,token,now);}catch{renderOutfit(null,token,now);}
    if(showImages&&(candidates.length||budgetUnconfirmed.length))decorateImages(data,token,refresh,!approved.length);
    notifySettled();
    return true;
   }catch{if(disposed||token!==revision)return false;reported=null;target.dataset.state='error';officialGroup.replaceChildren();unknown.replaceChildren();I.setText(status,cardOnly?'상품 정보를 불러오지 못했습니다. 다시 시도해 주세요.':'상품 정보를 불러오지 못했습니다. 다시 시도하거나 판매처 검색을 이용하세요.');retry.hidden=false;fallback.hidden=cardOnly;notifySettled();return false;}
  }
  function clear(){selected.clear();comparisonCards.clear();comparison.replaceChildren();comparison.hidden=true;revision++;last=lastProfile=reported=null;lastPreferences={};lastExcluded=[];lastIncludeOutfit=false;target.hidden=true;target.dataset.state='cleared';delete target.dataset.count;delete target.dataset.snapshotCount;guide.replaceChildren();guide.hidden=true;outfitGroup.replaceChildren();outfitGroup.hidden=true;approvedGroup.replaceChildren();approvedGroup.hidden=true;officialGroup.replaceChildren();officialGroup.hidden=true;unknown.replaceChildren();unknown.hidden=true;clearFeedback();delete target.dataset.imageState;delete target.dataset.imageCount;retry.hidden=true;resetFallback();}
  function dispose(){clear();disposed=true;document.removeEventListener('a1:language-changed',language);window.removeEventListener('pagehide',clear);}
  function language(){if(last&&!disposed)search(last,{requested:true,profile:lastProfile,preferences:lastPreferences,excludeProductUrls:lastExcluded,includeOutfit:lastIncludeOutfit});}
  retry.addEventListener('click',()=>{if(last)search(last,{requested:true,refresh:true,profile:lastProfile,preferences:lastPreferences,excludeProductUrls:lastExcluded,includeOutfit:lastIncludeOutfit});});document.addEventListener('a1:language-changed',language);
  window.addEventListener('pagehide',clear);
  return Object.freeze({target,search,clear,dispose,summary(){return reported||{state:target.dataset.state,count:0,unconfirmed:0};}});
 }
 window.addEventListener('pagehide',()=>{loadGeneration++;requestController?.abort();requestController=null;loading=null;snapshot=null;imageController?.abort();imageController=null;imageLoading=null;imageManifest=null;approvedController?.abort();approvedController=null;approvedLoading=null;approvedSnapshot=null;});
 window.A1ProductDiscoveryView=Object.freeze({create,hasRequestedConditions,proportionText,summarize,appendSuitability,isSuitabilityExclusion});
 }
 if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',initialize,{once:true});
 document.addEventListener('a1:public-local-ready',initialize);document.addEventListener('a1:public-beta-ready',initialize);initialize();
})();
