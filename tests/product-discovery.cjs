'use strict';
// Synthetic observation records are private test inputs, never public products.
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../assets/product-discovery.js'),Q=require('../assets/shopping-query.js');
const now=Date.parse('2026-11-17T12:00:00Z');
const row=(patch={})=>({id:'PRIVATE-TEST-1',name:'Private observation validation fixture',brand:'PRIVATE TEST',retailerName:'무신사',type:'slacks',category:'bottoms',color:'black',gender:'men',fit:'wide',price:40000,currency:'KRW',priceKind:'page-observation',priceNote:'Synthetic validation price; never a real product quote.',sizes:['M','L'],productUrl:'https://www.musinsa.com/products/123456',sourceUrl:'https://www.musinsa.com/products/123456',checkedAt:now-60000,stock:'unknown',imageUrl:null,imageRights:'unverified',fittingRights:'unverified',sourceNote:'Private fixture representing a retrieved page, possibly cached.',observedFeatures:['와이드'],...patch});
const snapshot=(rows=[row()])=>({version:1,observedAt:now,products:rows});

test('observed facts stay separate from feed approval, image permission, live pricing and fit capabilities',()=>{
 const source=snapshot(),before=structuredClone(source),validated=D.validateSnapshot(source,{now});
 assert.equal(validated.length,1);assert.equal(validated[0].stock,'unknown');assert.equal(validated[0].imageUrl,null);assert.equal(validated[0].fittingRights,'unverified');
 const result=D.search(source,'남성 검정 와이드 슬랙스 5만원 이하',{now});assert.equal(result.candidates.length,1);assert.equal(result.budgetUnconfirmed.length,0);
 const candidate=result.candidates[0];assert.equal(candidate.canFit,false);assert.ok(candidate.reasons.includes('observed_price_within_budget'));assert.ok(candidate.reasons.includes('fit_matches'));
 for(const code of ['price_not_live','image_rights_unverified','fitting_unavailable'])assert.ok(candidate.warnings.includes(code));
 assert.equal(Object.hasOwn(candidate,'score'),false);assert.equal(Object.hasOwn(candidate.product,'sourceVerified'),false);
 assert.deepEqual(source,before);assert.notEqual(validated[0],source.products[0]);assert.ok(Object.isFrozen(validated));assert.ok(Object.isFrozen(validated[0].sizes));assert.throws(()=>{validated[0].sizes.push('XL');});
});

test('only exact official item paths and bounded public variant options can leave the site',()=>{
 for(const value of ['https://www.musinsa.com/products/123456','https://www.29cm.co.kr/products/4567','https://www.uniqlo.com/kr/ko/products/E465185-000/01?colorDisplayCode=42','https://www.uniqlo.com/kr/ko/products/E465185-000/01?colorDisplayCode=42&sizeDisplayCode=004'])assert.equal(D.safeProductUrl(value),true,value);
 for(const value of ['http://www.musinsa.com/products/1','https://www.musinsa.com.evil.test/products/1','https://user:password@www.musinsa.com/products/1','https://www.musinsa.com:8443/products/1','https://www.musinsa.com/products/1#private','https://www.musinsa.com/products/1?email=private@example.test','https://www.musinsa.com/products/1?redirect=https://evil.test','https://www.musinsa.com/search/goods?keyword=slacks','https://www.musinsa.com/products/%31','https://www.29cm.co.kr/','https://www.uniqlo.com/kr/ko/search','https://www.uniqlo.com/kr/ko/products/E1-000/01?token=private','https://www.uniqlo.com/kr/ko/products/E1-000/01?colorDisplayCode=42&colorDisplayCode=2','https://www.uniqlo.com/kr/ko/products/E1-000/01?sizeDisplayCode=private','data:image/png;base64,PRIVATE'])assert.equal(D.safeProductUrl(value),false,value);
 assert.throws(()=>D.validateSnapshot(snapshot([row({sourceUrl:'https://www.musinsa.com/products/654321'})]),{now}),/url_invalid/);
});

test('image grants, photo URLs, provider secrets and extra private fields cannot be smuggled into observations',()=>{
 for(const patch of [{imageUrl:'https://images.example.test/photo.jpg'},{imageRights:'approved'},{fittingRights:'verified'},{fittingImageUrl:'https://images.example.test/cutout.png'},{sourceVerified:true},{permissionChecked:true},{bodyMetrics:{shoulderHipRatio:1.4}},{memberEmail:'private@example.test'},{apiKey:'PRIVATE-NOT-A-REAL-KEY'}])assert.throws(()=>D.validateSnapshot(snapshot([row(patch)]),{now}));
 assert.throws(()=>D.validateSnapshot({...snapshot(),sourceApproval:true},{now}));
});

test('nullable prices remain unconfirmed, never zero or a fabricated within-budget recommendation',()=>{
 const unknown=row({id:'PRIVATE-UNKNOWN',productUrl:'https://www.29cm.co.kr/products/22',sourceUrl:'https://www.29cm.co.kr/products/22',price:null,priceKind:'unconfirmed'});
 const expensive=row({id:'PRIVATE-EXPENSIVE',productUrl:'https://www.musinsa.com/products/33',sourceUrl:'https://www.musinsa.com/products/33',price:75000});
 const result=D.search(snapshot([row(),unknown,expensive]),'남성 검정 슬랙스 5만원 이하',{now});
 assert.equal(result.snapshotCount,3);assert.equal(result.candidates.length,1);assert.equal(result.budgetUnconfirmed.length,1);assert.equal(result.budgetUnconfirmed[0].product.price,null);
 assert.ok(result.budgetUnconfirmed[0].warnings.includes('price_unconfirmed'));assert.ok(!result.budgetUnconfirmed[0].reasons.includes('observed_price_within_budget'));
 assert.equal(result.excluded[0].reason,'over_observed_budget');
 for(const patch of [{price:0},{price:-1},{price:Infinity},{price:NaN},{price:1.5},{price:null,priceKind:'page-observation'},{price:40000,priceKind:'unconfirmed'},{currency:'USD'}])assert.throws(()=>D.validateSnapshot(snapshot([row(patch)]),{now}),/price_invalid|product_invalid/);
});

test('dates and duplicate identities are validated; old quotes stay explicitly stale references',()=>{
 for(const patch of [{checkedAt:now+1},{checkedAt:0},{checkedAt:NaN},{checkedAt:'2026-11-17T11:00:00Z'}])assert.throws(()=>D.validateSnapshot(snapshot([row(patch)]),{now}));
 assert.throws(()=>D.validateSnapshot({...snapshot(),observedAt:now+1},{now}));
 assert.throws(()=>D.validateSnapshot({...snapshot(),observedAt:now-120000},{now}));
 assert.throws(()=>D.validateSnapshot(snapshot(),{now:NaN}));
 assert.throws(()=>D.validateSnapshot(snapshot([row(),row()]),{now}));
 assert.throws(()=>D.validateSnapshot(snapshot([row(),row({id:'PRIVATE-DUPLICATE-URL'})]),{now}));
 assert.throws(()=>D.validateSnapshot(snapshot(Array.from({length:101},()=>row())),{now}));
 assert.ok(D.search(snapshot([row({checkedAt:now-2*86400000})]),'슬랙스',{now}).candidates[0].warnings.includes('observation_stale'));
});

test('only recent, explicit stock evidence confirms current product availability',()=>{
 const available=row({stock:'in_stock',checkedAt:now-24*3600000+1});
 assert.equal(D.currentlyAvailable(available,{now}),true);
 for(const patch of [{stock:'unknown'},{stock:'out_of_stock'},{checkedAt:now-24*3600000},{checkedAt:now+1},{checkedAt:0}]){
  assert.equal(D.currentlyAvailable({...available,...patch},{now}),false);
 }
 assert.equal(D.currentlyAvailable(undefined,{now}),false);
});

test('reviewed beige M keeps its option, base price and size chart without inheriting sold-out S or photo rights',()=>{
 const facts=require('../assets/observed-products.json'),images=require('../assets/product-images.json');
 const M=require('../assets/product-images.js'),now=facts.observedAt;
 const product=D.validateSnapshot(facts,{now}).find(row=>row.id==='29cm-3239399');
 assert.deepEqual(product.sizes,['M']);
 assert.equal(product.price,46800);
 assert.equal(product.currency,'KRW');
 assert.equal(product.stock,'in_stock');
 assert.match(product.sourceNote,/33442088.*품절.*33442089.*판매 가능/);
 assert.match(product.sourceNote,/M을 직접 선택/);
 assert.equal(product.productUrl,'https://www.29cm.co.kr/products/3239399');
 assert.deepEqual(product.sizeChart,{unit:'cm',kind:'garment',rows:[{size:'M',shoulders:43.5,length:61.5}]});
 const conditions={type:'tshirt',color:'beige',sleeve:'short',size:'M',currency:'KRW',budget:46800};
 // Refreshing other sellers advances the catalog timestamp independently of this option.
 const asObserved={...facts,observedAt:product.checkedAt,products:facts.products.filter(row=>row.checkedAt<=product.checkedAt)};
 const matching=D.search(asObserved,conditions,{now:product.checkedAt});
 assert.deepEqual(matching.candidates.map(row=>row.product.id),[product.id]);
 for(const size of ['S','XL'])assert.equal(D.search(asObserved,{...conditions,size},{now:product.checkedAt}).candidates.length,0,size);
 const couponBudget=D.search(asObserved,{...conditions,budget:39780},{now:product.checkedAt});
 assert.equal(couponBudget.candidates.length,0,'a conditional coupon price is not the default base price');
 assert.ok(couponBudget.excluded.some(row=>row.product.id===product.id&&row.reason==='over_observed_budget'));
 const stale=D.search(facts,conditions,{now:Math.max(now,product.checkedAt+86400000)});
 assert.ok(!stale.candidates.some(row=>row.product.id===product.id));
 assert.ok(stale.budgetUnconfirmed.some(row=>row.product.id===product.id&&row.warnings.includes('budget_price_stale')));
 assert.equal(M.displayProduct(images,facts,product.id,{now}),null);
 assert.equal(M.fittingProduct(images,facts,product.id,{now}),null);
 assert.equal(M.fittingProduct(images,facts,'wikimedia-461161968-1321432896',{now}),null);
});

test('recent sellout excludes the exact option; unknown and earlier stock records keep their URLs',()=>{
 const stocks=['unknown','out_of_stock','in_stock',undefined];
 const rows=stocks.map((stock,i)=>{
  const productUrl=`https://www.musinsa.com/products/${100+i}`;
  return row({id:`PRIVATE-STOCK-${i}`,productUrl,sourceUrl:productUrl,stock,...(i===2?{checkedAt:now-86400000}:{})});
 });
 const result=D.search(snapshot(rows),'남성 검정 와이드 슬랙스',{now});
 assert.deepEqual(result.candidates.map(candidate=>candidate.product.productUrl),[rows[0],rows[3],rows[2]].map(product=>product.productUrl));
 assert.deepEqual(result.candidates.map(candidate=>candidate.availability),['unknown','unknown','stale']);
 assert.equal(result.excluded.length,1);
 assert.equal(result.excluded[0].product.productUrl,rows[1].productUrl);
 assert.equal(result.excluded[0].reason,'out_of_stock');
});

test('a previous price cannot confirm or reject a budget, and its exact purchase URL is retained',()=>{
 for(const price of [40000,75000]){
  const product=row({price,checkedAt:now-86400000,stock:'out_of_stock'});
  const result=D.search(snapshot([product]),'남성 검정 슬랙스 5만원 이하',{now});
  assert.equal(result.candidates.length,0);
  assert.equal(result.excluded.length,0);
  const [previous]=result.budgetUnconfirmed;
  assert.equal(previous.product.productUrl,product.productUrl);
  assert.equal(previous.product.price,price);
  assert.ok(previous.warnings.includes('budget_price_stale'));
  assert.ok(!previous.reasons.includes('observed_price_within_budget'));
  assert.equal(previous.availability,'stale');
 }
});

test('known category, collection, color and fit mismatches are not silently relaxed',()=>{
 const rows=[row(),row({id:'PRIVATE-WOMEN',productUrl:'https://www.29cm.co.kr/products/2',sourceUrl:'https://www.29cm.co.kr/products/2',gender:'women'}),row({id:'PRIVATE-NAVY',productUrl:'https://www.musinsa.com/products/3',sourceUrl:'https://www.musinsa.com/products/3',color:'navy'}),row({id:'PRIVATE-SLIM',productUrl:'https://www.musinsa.com/products/4',sourceUrl:'https://www.musinsa.com/products/4',fit:'slim'}),row({id:'PRIVATE-UNKNOWN',productUrl:'https://www.musinsa.com/products/5',sourceUrl:'https://www.musinsa.com/products/5',gender:'unknown',fit:'any'})];
 const result=D.search(snapshot(rows),'남성 검정 와이드 슬랙스 5만원 이하',{now});
 assert.equal(result.candidates.length,2);assert.equal(result.excluded.length,3);
 const conditional=result.candidates.find(r=>r.product.id==='PRIVATE-UNKNOWN');assert.ok(conditional.warnings.includes('collection_unconfirmed'));assert.ok(conditional.warnings.includes('fit_unconfirmed'));assert.ok(!conditional.reasons.includes('collection_matches'));assert.ok(!conditional.reasons.includes('fit_matches'));
 assert.equal(D.search(snapshot(rows),'남성 검정 코트',{now}).candidates.length,0);
 for(const patch of [{stock:'available'},{stock:null},{category:'tops'},{gender:'female'},{color:'purple'},{fit:'custom'}, {id:123}])assert.throws(()=>D.validateSnapshot(snapshot([row(patch)]),{now}));
});

test('matching observed attributes rank ahead of unconfirmed attributes without a public score', () => {
 const unknown = row({
  id: 'PRIVATE-UNCERTAIN', productUrl: 'https://www.29cm.co.kr/products/43', sourceUrl: 'https://www.29cm.co.kr/products/43',
  gender: 'unknown', color: 'any', fit: 'any', sizes: [], price: 15000, checkedAt: now,
 });
 const exact = row();
 const input = { ...Q.parse('남성 검정 와이드 슬랙스 5만원 이하'), size: 'm' };
 const result = D.search(snapshot([unknown, exact]), input, { now });
 assert.deepEqual(result.candidates.map(candidate => candidate.product.id), [exact.id, unknown.id]);
 assert.ok(result.candidates[0].reasons.includes('size_matches'));
 assert.ok(result.candidates[1].warnings.includes('size_unconfirmed'));
 assert.ok(result.candidates.every(candidate => !Object.hasOwn(candidate, 'score')));
});

test('occasion reasons distinguish explicit evidence, styling ideas and unsuitable products', () => {
 const work = row({ id: 'PRIVATE-WORK', type: 'shirt', category: 'tops', name: '오피스 셔츠' });
 const top = row({
  id: 'PRIVATE-PLAINTOP', type: 'shirt', category: 'tops', name: '기본 셔츠',
  productUrl: 'https://www.29cm.co.kr/products/44', sourceUrl: 'https://www.29cm.co.kr/products/44',
 });
 const sleep = row({
  id: 'PRIVATE-SLEEP', type: 'shirt', category: 'tops', name: '파자마 셔츠',
  productUrl: 'https://www.29cm.co.kr/products/45', sourceUrl: 'https://www.29cm.co.kr/products/45',
 });
 const data = snapshot([top, sleep, work]);
 const result = D.search(data, '출근용 셔츠', { now });
 assert.deepEqual(result.candidates.map(candidate => candidate.product.id), [work.id, top.id]);
 assert.ok(result.candidates[0].reasons.includes('purpose_label_matches'));
 assert.ok(result.candidates[1].reasons.includes('purpose_coordination_hint'));
 assert.ok(result.candidates[1].warnings.includes('occasion_unconfirmed'));
 assert.equal(result.excluded.find(candidate => candidate.product.id === sleep.id).reason, 'purpose_not_supported');
 assert.equal(D.search(data, '운동용 셔츠', { now }).candidates.length, 0);
});

test('cardigan queries keep the exact garment type even when old observations group knitwear', () => {
 const knitName = row({ name: '라운드넥 울 가디건', type: 'knit', category: 'tops', color: 'navy', gender: 'women' });
 const sweater = row({
  id: 'PRIVATE-SWEATER', name: '라운드넥 울 스웨터', type: 'knit', category: 'tops', color: 'navy', gender: 'women',
  productUrl: 'https://www.29cm.co.kr/products/48', sourceUrl: 'https://www.29cm.co.kr/products/48',
 });
 const data = snapshot([sweater, knitName]);
 assert.deepEqual(D.search(data, '여성 네이비 가디건', { now }).candidates.map(candidate => candidate.product.id), [knitName.id]);
 assert.equal(D.search(data, '여성 네이비 니트', { now }).candidates.length, 2);
});

test('search never applies body measurements or sends private query text anywhere',()=>{
 const before=snapshot(),serialized=JSON.stringify(before);
 for(const query of ['person@example.test 슬랙스','https://evil.test 셔츠','010-1234-5678 슬랙스'])assert.throws(()=>D.search(before,query,{now}));
 for(const options of [{...Q.parse('슬랙스'),bodyMetrics:{legTorsoRatio:1.7}},{...Q.parse('슬랙스'),imageUrl:'data:PRIVATE'},{...Q.parse('슬랙스'),currency:'EUR'}])assert.throws(()=>D.search(before,options,{now}));
 const result=D.search(before,'슬랙스 신체수치1.428571 PRIVATE_ORDER_987654321',{now});assert.equal(result.candidates.length,1);
 assert.doesNotMatch(JSON.stringify(result),/1\.428571|PRIVATE_ORDER_987654321|legTorsoRatio|shoulderHipRatio/);assert.equal(JSON.stringify(before),serialized);
});

test('reviewed 29CM shirt measurements stay tied to their exact retailer items without fit or stock claims',()=>{
 const data=require('../assets/observed-products.json');
 const expected=[
  ['남성 흰 셔츠','29cm-3423465','3423465',[['44',76.5,52],['46',77.5,53],['48',78.5,54]]],
  ['여성 흰 셔츠','29cm-4358576','4358576',[['34',59,36.75],['36',60,38],['38',61,39.25]]]
 ];
 for(const [query,id,sellerId,rows] of expected){
  const match=D.search(data,query,{now:data.observedAt}).candidates.find(({product})=>product.id===id);
  assert.ok(match,id);
  assert.equal(match.product.productUrl,'https://www.29cm.co.kr/products/'+sellerId);
  assert.equal(match.product.sourceUrl,match.product.productUrl);
  assert.deepEqual(match.product.sizeChart,{unit:'cm',kind:'garment',rows:rows.map(([size,length,shoulders])=>({size,length,shoulders}))});
  assert.equal(match.product.stock,'unknown');
  assert.equal(match.product.imageUrl,null);
  assert.equal(match.canFit,false);
 }
});

test('real catalog cannot recommend or fit a short sleeve for a long sleeve request',()=>{
 const catalog=require('../assets/observed-products.json'),opts={now:catalog.observedAt+1000};
 const search=message=>D.search(catalog,message,opts);
 for(const message of ['검정 긴팔 티셔츠 XL','검정 긴소매 티셔츠 XL','black long-sleeve T-shirt XL']){
  const result=search(message);
  assert.equal(result.candidates.length,0,message);assert.equal(result.budgetUnconfirmed.length,0,message);
  assert.ok(result.excluded.some(({product,reason})=>product.id.startsWith('wikimedia-144573623-')&&reason==='sleeve_mismatch'));
 }
 for(const message of ['검정 반팔 티셔츠 XL','black short-sleeve T-shirt XL']){
  const {candidates}=search(message);assert.equal(candidates.length,3);
  const {product,reasons}=candidates.find(({product})=>product.variantId==='330289201');
  assert.equal(new URL(product.productUrl).searchParams.get('variant'),'330289201');
  assert.ok(reasons.includes('sleeve_matches'));
 }
 assert.deepEqual(search('흰 긴팔 셔츠').candidates.map(({product})=>product.id),['29cm-3423465']);
 assert.equal(search('흰 반팔 셔츠').candidates.length,0);
 assert.equal(search('흰 셔츠').candidates.length,3);
});

test('type, free-text name, and ambiguous sleeve labels do not establish sleeve length',()=>{
 const base={type:'tshirt',category:'tops',name:'Long-sleeve T-shirt title not reviewed as sleeve evidence'};
 for(const observedFeatures of [[],['긴팔과 반팔'],['반팔','긴소매']]){
  const result=D.search(snapshot([row({...base,observedFeatures})]),'black long-sleeve T-shirt',{now});
  assert.equal(result.candidates.length,0);
  assert.equal(result.excluded[0].reason,'sleeve_unconfirmed');
 }
});

test('explicit unisex excludes unlike and unconfirmed observations, other collection behavior is unchanged',()=>{
 const rows=['men','women','unisex','unknown'].map((gender,i)=>{
  const url='https://www.musinsa.com/products/'+(7000+i);
  return row({gender,id:'COLLECTION-'+gender,productUrl:url,sourceUrl:url});
 });
 const ids=query=>D.search(snapshot(rows),query,{now}).candidates.map(r=>r.product.gender).sort();
 assert.deepEqual(ids('공용 검정 슬랙스'),['unisex']);
 assert.deepEqual(ids('unisex black slacks'),['unisex']);
 assert.deepEqual(ids('여성 검정 슬랙스'),['unisex','unknown','women']);
 assert.deepEqual(ids('검정 슬랙스'),['men','unisex','unknown','women']);
 assert.equal(Q.describe(Q.parse('공용 검정 슬랙스'),'en').collection,'Unisex');
 assert.match(Q.term(Q.parse('공용 검정 슬랙스'),'ko'),/^유니섹스/);
});
