'use strict';
(() => {
  const preview=window.A1Preview, publicShopping=window.A1GlobalPublicShopping;
  const publicCore=()=>window.A1PublicLocal||preview;
  let publicSnapshot=null;
  const $=s=>document.querySelector(s), I=window.A1I18n, t=(s,p)=>I.t(s,p), tx=(el,s,p)=>I.setText(typeof el==='string'?$(el):el,s,p);
  let busy=false, generation=0, currentTab='shopping';
  const data={account:null,retailers:null,products:null,comparison:null,watchlist:[],history:[],preview:null,simulation:null,consentHistory:null};
  const activeRequests=new Set();
  const consentNoticeVersion='a1-marketing-v2';
  const consentNotices={"email": "A1 FASHION의 관심 상품 가격·프로모션 이메일 수신에 별도로 동의합니다. 선택 사항이며 회원가입·구독과 별개입니다. 언제든 무료로 철회할 수 있습니다. 현재는 실제 발송 없는 모의 운영입니다.", "sms": "A1 FASHION의 관심 상품 가격·프로모션 SMS 수신에 별도로 동의합니다. 선택 사항이며 회원가입·구독과 별개입니다. 언제든 무료로 철회할 수 있습니다. 현재는 실제 발송 없는 모의 운영입니다."};
  const hosts=new Set(['www.coupang.com','search.shopping.naver.com','www.ebay.com','www.ebay.co.uk','www.ebay.de','www.amazon.com','www.amazon.co.jp','www.amazon.co.uk','www.amazon.de','search.rakuten.co.jp','www.zalando.de']);
  const warn={ 'unverified-source':'출처 미확인', 'stale-or-unknown-price':'가격이 오래되었거나 확인되지 않았습니다.', 'destination-not-supported':'선택한 국가로 배송되지 않습니다.', 'shipping-availability-unknown':'배송 가능 여부 미확인', 'sold-out':'품절', 'stock-unknown':'재고 미확인', 'promotion-not-current':'현재 적용되지 않는 프로모션', 'invalid-price':'가격 미확인', 'shipping-cost-unknown':'배송비 미확인', 'tax-unknown':'세금 미확인', 'duties-unknown':'관세 미확인', 'fx-unavailable-or-stale':'환율이 없거나 오래되었습니다.', 'invalid-product-url':'상품 URL 미확인', 'not-a-worldwide-lowest-price-guarantee':'전 세계 절대 최저가를 보장하지 않습니다.', 'fictional-demo-data-not-live-prices':'모든 가격·배송비·세금·환율은 가상의 DEMO입니다.', 'some-sellers-cannot-be-ranked':'미확인 비용이 있는 판매처는 순위에서 제외됩니다.', 'lowest-price-unavailable':'최저가 확인 불가' };
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const money=(value,currency)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&['KRW','USD','EUR','GBP','JPY'].includes(currency)?new Intl.NumberFormat(I.locale,{style:'currency',currency,currencyDisplay:'code',maximumFractionDigits:['KRW','JPY'].includes(currency)?0:2}).format(value):t('미확인');
  const date=value=>Number.isSafeInteger(value)&&value>=0&&value<=8640000000000000?new Intl.DateTimeFormat(I.locale,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):t('미확인');
  function status(source,error=false,params){tx('#global-status',source,params);$('#global-status').classList.toggle('is-error',error);}
  function safeLink(url,label){try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port||!(hosts.has(u.hostname)||hosts.has('www.'+u.hostname)))return null;const a=node('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
  function setBusy(value){busy=value;document.querySelectorAll('.global-shell button:not([data-tab])').forEach(e=>{if(!e.hasAttribute('data-permanent-disabled'))e.disabled=value;});}
  function err(response,body){
    if(body.error==='consent_required')return '해당 채널의 별도 수신 동의가 필요합니다.';
    if(response.status===401)return '회원가입·로그인 후 이용해주세요.';
    if(response.status===403)return '이 기능에 필요한 유효한 구독 권한을 확인하지 못했습니다.';
    if(response.status===429)return '요청이 많습니다. 잠시 후 다시 시도해주세요.';
    if(response.status===400)return '입력값과 별도 동의 여부를 확인해주세요.';
    return '서비스 연결 또는 DB 설정을 준비 중입니다. 실제 상품 연동·발송은 활성화되지 않았습니다.';
  }
  async function publicRead(path,value){
    const core=publicCore(),token=generation;
    if(path==='retailers')return publicShopping.retailers(core,value,I.language);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);activeRequests.add(controller);
    try{
      if(!publicSnapshot){
        const url=new URL('assets/observed-products.json',location.href).href;
        const response=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',mode:'same-origin',signal:controller.signal,headers:{Accept:'application/json'}});
        if(response.status!==200||response.redirected||response.url!==url||(response.headers.get('Content-Type')||'').split(';')[0].trim()!=='application/json')throw Error('public_catalog_unavailable');
        const raw=await response.text();if(raw.length>1000000)throw Error('public_catalog_unavailable');
        const snapshot=JSON.parse(raw);window.A1ProductDiscovery.validateSnapshot(snapshot);
        if(token!==generation||controller.signal.aborted)throw Error('session_changed');
        publicSnapshot=snapshot;
      }
      if(token!==generation||controller.signal.aborted)throw Error('session_changed');
      return path==='products'?publicShopping.browse(publicSnapshot,value):publicShopping.comparison(publicSnapshot,value);
    }finally{clearTimeout(timer);activeRequests.delete(controller);}
  }
  async function api(path,method='GET',body){
    if(publicShopping?.supports(path,method)){
      const startedGeneration=generation;
      if(!publicCore()&&location.hostname==='a1fashion.pages.dev')await new Promise(resolve=>{
        const done=()=>{clearTimeout(timer);document.removeEventListener('a1:public-local-ready',done);resolve();};
        const timer=setTimeout(done,5500);document.addEventListener('a1:public-local-ready',done,{once:true});
        if(publicCore())done();
      });
      if(startedGeneration!==generation)throw Error('session_changed');
      if(publicCore()){
        try{return await publicRead(path,body);}catch(error){
          const unsupported=['unsupported_type','unsupported_brand','unsupported_color','unsupported_size','unsupported_exclusion','unsupported_season','unsupported_budget'];
          error.publicMessage=error.message==='recommendation_declined'?'요청에 따라 상품을 추천하지 않았습니다.':unsupported.includes(error.message)?'입력한 조건을 현재 공개 상품 자료에서 처리할 수 없습니다. 다른 상품으로 대신 바꾸지 않았습니다.':error.message==='private_query'?'의류 조건만 입력해주세요. 연락처나 사진 정보는 검색하지 않습니다.':error.message==='conflicting_filters'?'검색어와 선택 조건이 서로 다릅니다. 같은 조건으로 맞춰주세요.':error.message==='invalid_filters'?'국가·통화·가격 범위 등 입력 조건을 확인해주세요.':'공개 상품 자료를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.';
          throw error;
        }
      }
    }
    if (preview) {
      try {
        if (path==='retailers' && method==='POST') return preview.retailers(body,I.language);
        if (path==='products') return {status:'disabled',products:[],previewLocal:true};
        if (path==='comparison') return {previewLocal:true,results:[],warnings:['lowest-price-unavailable'],lowestOfferId:null,minimumAmount:null};
      } catch { const e=new Error('invalid');e.publicMessage=preview.source('invalid');throw e; }
      const e=new Error('preview-isolated');e.publicMessage=preview.source('account');throw e;
    }
    const token=generation,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);activeRequests.add(controller);
    try{const response=await fetch('api/global/'+path,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json','Accept-Language':I.language,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
      let result;try{result=await response.json();}catch{result={};}
      if(token!==generation)throw new Error('session_changed');
      if(!response.ok){const e=new Error('request_failed');e.publicMessage=err(response,result);e.status=response.status;throw e;}return result;
    }finally{clearTimeout(timer);activeRequests.delete(controller);}
  }
  function clearPrivate(){generation++;publicSnapshot=null;for(const controller of activeRequests)controller.abort();activeRequests.clear();setBusy(false);Object.assign(data,{account:null,retailers:null,products:null,comparison:null,watchlist:[],history:[],preview:null,simulation:null,consentHistory:null});for(const id of ['retailer-results','product-results','comparison-results','watchlist-results','notification-history','notification-preview','simulation-results','consent-history','global-account'])$('#'+id).replaceChildren();$('#preferences-form').reset();$('#watchlist-form').reset();$('#comparison-form').reset();$('#comparison-form [name=productId]').querySelectorAll('[data-official-product]').forEach(n=>n.remove());$('#preferences-form').elements.phone.value='';$('#preferences-form').elements.phone.placeholder='+821012345678';for(const channel of ['email','sms'])tx('#'+channel+'-consent-status','미동의');}
  async function run(action,success='요청을 완료했습니다.'){
    if(busy)return;const token=generation;setBusy(true);status(publicCore()?'요청한 조건의 공개 자료를 확인하고 있습니다.':'서버에서 권한과 요청을 확인하고 있습니다.');
    try{await action();if(token===generation)status(typeof success==='function'?success():success);}catch(e){if(token===generation){if(e.status===401||e.status===403)clearPrivate();status(e.publicMessage||'요청 결과를 확인하지 못했습니다. 다시 시도해주세요.',true);}}
    finally{if(token===generation)setBusy(false);}
  }
  function warnings(container,list){const ul=node('ul',undefined,'offer-warnings');for(const code of list||[])ul.append(node('li',t(warn[code]||'확인되지 않은 정보가 있습니다.')));container.append(ul);}
  function renderRetailers(){const target=$('#retailer-results');target.replaceChildren();if(!data.retailers)return;for(const r of data.retailers.retailers||[]){const card=node('article',undefined,'retailer-card');card.append(node('p',r.country+' / '+r.currency),node('h3',r.name),node('p',t('검색 연결만 제공 · 실제 상품 피드 미연결')),node('p',t('선택한 목적지로 배송 가능한지는 판매처에서 확인해야 합니다.')));if(publicCore())card.append(publicCore().retailerActions(r));else{const a=safeLink(r.searchUrl,t('판매처 검색 열기 →'));if(a)card.append(a);}target.append(card);}if(!target.children.length)target.append(node('p',t('조건에 맞는 판매처가 없습니다.')));}
  function observationCard(product){
    if(!window.A1ProductDiscovery?.safeProductUrl(product.productUrl))return null;
    const card=node('article',undefined,'retailer-card');
    card.append(node('p',t('공식 상품 페이지에서 확인한 공개 자료'),'global-pill'),node('h3',product.name),node('p',[product.brand,product.retailerName].filter(Boolean).join(' · ')));
    card.append(node('p',product.price===null?t('가격 미확인'):t('확인 당시 표시 가격: {price}',{price:money(product.price,product.currency)}),'official-price'));
    card.append(node('p',t('페이지 확인 시각: {time}',{time:date(product.checkedAt)})),node('p',t('현재 가격·재고·배송비는 판매처에서 확인하세요.')));
    if(product.sizes?.length)card.append(node('p',t('판매처 표시 사이즈: {sizes}',{sizes:product.sizes.join(', ')})));else card.append(node('p',t('사이즈 정보 미확인')));
    if(product.budgetConfirmed===false)card.append(node('p',t('가격 또는 통화가 달라 예산 충족 여부를 확인하지 못했습니다.'),'global-note'));
    if(product.requestedSize&&!product.sizeConfirmed)card.append(node('p',t('요청한 사이즈의 판매 여부 미확인'),'global-note'));
    if(product.priceStale)card.append(node('p',t('이 가격은 이전에 확인한 자료입니다. 실시간 가격으로 사용하지 않습니다.'),'global-note'));
    const link=node('a',t('판매처에서 같은 상품 보기'));link.href=product.productUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.dataset.discoveryBuy='';card.append(link);
    return card;
  }
  function renderPublicProducts(catalog,target){
    const list=node('div',undefined,'retailer-grid');list.id='global-observed-products';target.append(list);
    if(catalog.status==='query-required'){list.append(node('p',t('의류 검색어나 카테고리를 먼저 선택해주세요. 요청 전에는 상품을 나열하지 않습니다.')));return;}
    if(!catalog.products.length){list.append(node('p',t('선택한 국가와 조건에 맞는 공개 상품 자료가 없습니다. 판매처 검색이나 다른 조건을 이용해주세요.')));return;}
    for(const product of catalog.products){const card=observationCard(product);if(!card)continue;
      const button=node('button',t('이 상품 가격 자료 확인'));button.type='button';button.dataset.productAction='compare';button.dataset.productId=product.id;card.append(button);list.append(card);
    }
  }
  function renderProducts(){
    const target=$('#product-results');target.replaceChildren();const catalog=data.products;if(!catalog)return;if(catalog.publicLocal)return renderPublicProducts(catalog,target);
    if(catalog.status!=='ready'||!Array.isArray(catalog.products)||!catalog.products.length){
      const text=catalog.status==='disabled'?'공식 상품 피드 승인과 연결을 준비 중입니다. 현재는 판매처 검색 링크를 이용할 수 있습니다.':catalog.status==='unavailable'?'검증 상품 자료 연결을 준비 중입니다. 상품이나 가격을 대신 생성하지 않습니다.':'조건에 맞는 검증 상품이 없습니다. 필터를 바꾸거나 판매처 검색을 이용해주세요.';
      target.append(node('p',t(text),'global-note'));return;
    }
    for(const product of catalog.products.slice(0,24)){
      if(typeof product?.id!=='string'||typeof product.name!=='string'||!Number.isFinite(product.price)||product.price<0||!['KRW','USD','EUR','GBP','JPY'].includes(product.currency))continue;
      const link=safeLink(product.productUrl,t('확인된 상품 보기 →'));if(!link)continue;
      const card=node('article',undefined,'retailer-card');card.append(node('p',t('승인된 공식 상품 자료'),'global-pill'),node('h3',product.name),node('p',[product.brand,product.color,product.size,product.condition].filter(Boolean).join(' / ')),node('p',money(product.price,product.currency),'official-price'),node('p',product.retailerName||t('미확인')),
        node('p',t('가격 확인 시각: {time}',{time:date(product.checkedAt)})),node('p',t('자료 유효 기한: {time}',{time:date(product.expiresAt)})),node('p',t('가격 출처: {source}',{source:product.source||t('미확인')})));
      card.append(link);const controls=node('div',undefined,'product-controls');
      for(const [action,label]of [['save','관심 상품에 저장'],['compare','이 상품 가격 비교']]){const button=node('button',t(label));button.type='button';button.dataset.productAction=action;button.dataset.productId=product.id;controls.append(button);}card.append(controls);target.append(card);
    }
    if(!target.children.length)target.append(node('p',t('안전하게 표시할 수 있는 검증 상품이 없습니다.'),'global-note'));
  }
  function renderComparison(){
    const target=$('#comparison-results');target.replaceChildren();const c=data.comparison;if(!c)return;
    if(c.publicLocal){
      target.append(node('p',t('같은 상품·옵션의 여러 판매처 가격과 배송비가 확인되어야 최저가를 비교할 수 있습니다.'),'global-disclosure'));
      if(c.product){const list=node('div');list.id='global-observed-comparison';const card=observationCard(c.product);if(card)list.append(card);target.append(list);}
      target.append(node('p',t(c.product?'선택한 상품의 공개 자료만 확인했습니다. 비교 가능한 판매처 자료가 부족해 최저가를 계산하지 않았습니다.':'먼저 공개 상품을 조회한 뒤 비교할 상품을 선택해주세요.'),'global-note'));return;
    }
    const demo=c.demo===true||c.mode==='DEMO';
    target.append(node('p',t(c.freeBetaMode ? '검증된 상품·가격·할인 정보는 준비 중입니다.' : demo?'DEMO · 실제 판매 상품이나 최저가가 아닙니다.':'확인된 상품 자료의 비교 결과 · 실제 결제 비용은 판매처에서 확인하세요.'),'global-disclosure'));
    if(c.product)target.append(node('h3',[c.product.name,c.product.color,c.product.size].filter(Boolean).join(' / ')));
    const summary=c.lowestOfferId?t(demo?'DEMO 비교 가능 판매처 중 최저 예상 비용: {price}':'확인된 비교 가능 판매처 중 최저 예상 비용: {price}',{price:money(c.minimumAmount,c.currency)}):t('최저가 확인 불가');
    target.append(node('p',summary,'offer-price'));warnings(target,c.warnings);
    if(!demo&&(!Array.isArray(c.results)||!c.results.length))target.append(node('p',t('현재 비교할 수 있는 검증 자료가 없습니다. 상품이나 가격을 대신 만들지 않습니다.'),'global-note'));
    if(c.fx)target.append(node('p',t('환율 출처: {source} · 적용 시각: {time}',{source:c.fx.source||t('미확인'),time:date(c.fx.asOf)}),'global-note'));
    const list=node('div',undefined,'offer-list');for(const row of c.results||[]){const card=node('article',undefined,'offer-card'+(row.id===c.lowestOfferId?' is-lowest':''));card.append(node('h3',row.retailerName),node('p',row.sellerCountry+' · SKU '+(row.sku||'—')),node('p',money(row.estimatedTotal,row.currency),'offer-price'));
      const dl=node('dl',undefined,'offer-meta');for(const [label,value] of [['상품 가격',money(row.price,row.originalCurrency)],['배송비',money(row.shipping,row.originalCurrency)],['세금',money(row.tax,row.originalCurrency)],['관세',money(row.duties,row.originalCurrency)],['배송 가능 여부',row.shippingAvailable===true?t('확인됨'):row.shippingAvailable===false?t('불가'):t('미확인')],['가격 확인 시각',date(row.checkedAt)],['재고',row.stock==='in_stock'?t('재고 있음'):row.stock==='sold_out'?t('품절'):t('미확인')]])dl.append(node('dt',t(label)),node('dd',value));card.append(dl);if(row.source)card.append(node('p',t('가격 출처: {source}',{source:row.source})));if(row.promotion)card.append(node('p',t('프로모션 기간: {start} ~ {end}',{start:date(row.promotion.startsAt),end:date(row.promotion.endsAt)})));warnings(card,row.warnings);
      const link=safeLink(row.demo?row.retailerSearchUrl:row.productUrl,t(row.demo?'판매처 검색 열기 →':'확인된 상품 보기 →'));if(link)card.append(link);if(row.id===c.lowestOfferId)card.append(node('p',t(demo?'DEMO 비교 대상 중 최저 예상 비용':'확인된 비교 대상 중 최저 예상 비용')));list.append(card);}
    target.append(list);if(c.similarOffers?.length){target.append(node('h3',t('유사 상품 · 동일 상품 비교에서 제외')));for(const row of c.similarOffers)target.append(node('p',row.retailerName+' / '+row.color+' / '+row.size+' / '+row.condition,'global-note'));}
  }
  function renderSimulation(){
    const target=$('#simulation-results');target.replaceChildren();const simulation=data.simulation;if(!simulation)return;
    target.append(node('h3',t('내 관심 조건의 DEMO 알림 결과')),node('p',t('신규 모의 기록 {created}개 · 중복 {duplicates}개 · 제외 {suppressed}개',{created:simulation.created||0,duplicates:simulation.duplicates||0,suppressed:simulation.suppressed||0})),node('p',t('조건을 시험한 결과이며 이메일·SMS를 실제로 보내거나 연락처 소유 확인을 완료한 것이 아닙니다.'),'global-note'));
    if(!simulation.previews?.length)target.append(node('p',t('새 모의 알림이 없습니다. 관심 상품·브랜드, 목표 가격의 통화, 채널별 동의와 알림 켜기를 확인해주세요.'),'global-note'));
    for(const item of simulation.previews||[]){const template=item.template;if(!template)continue;target.append(node('p',item.channel==='sms'?'SMS':'Email','global-pill'));const content=node('div',undefined,'notification-template');content.dataset.i18nIgnore='';content.textContent=[template.subject,template.text].filter(v=>typeof v==='string').join('\n\n');target.append(content);}
  }
  function renderConsentHistory(){
    const target=$('#consent-history');target.replaceChildren();if(!data.consentHistory)return;target.append(node('h3',t('내 채널별 동의·철회 기록')));
    if(!data.consentHistory.length)target.append(node('p',t('저장된 동의·철회 이력이 없습니다.')));
    for(const item of data.consentHistory){const row=node('article',undefined,'list-row');row.append(node('strong',(item.channel==='sms'?'SMS':'Email')+' · '+t(item.granted?'동의함':'동의 철회')),node('p',date(item.occurredAt)),node('p',[item.country,item.language,item.policyVersion].filter(v=>typeof v==='string').join(' / ')));
      if(item.contextCaptured===true&&typeof item.noticeText==='string'&&item.noticeText){const copy=node('p',item.noticeText);copy.dataset.i18nIgnore='';row.append(copy);}else row.append(node('p',t('이전 기록에는 동의 당시 문안·국가·언어가 없을 수 있습니다. 현재 설정으로 채워 넣지 않습니다.')));target.append(row);}
  }
  function renderWatchlist(){const target=$('#watchlist-results');target.replaceChildren();if(!data.watchlist.length){target.append(node('p',t('저장된 관심 상품이 없습니다.')));return;}for(const item of data.watchlist){const row=node('article',undefined,'list-row');row.append(node('strong',item.productId),node('p',item.brand+' · '+(item.targetPrice===null?t('목표 가격 없음'):money(item.targetPrice,item.currency))));const b=node('button',t('삭제'));b.dataset.deleteWatch=item.id;row.append(b);target.append(row);}}
  function renderHistory(){const target=$('#notification-history');target.replaceChildren();for(const delivery of data.history){const row=node('article',undefined,'list-row');row.append(node('strong',delivery.channel+' / '+delivery.status),node('p',date(delivery.createdAt)),node('p',t('모의 기록 · 실제 발송 없음')));target.append(row);}if(!data.history.length)target.append(node('p',t('알림 기록이 없습니다.')));}
  function renderPreview(){const target=$('#notification-preview');target.replaceChildren();if(!data.preview)return;target.append(node('p',t('미리보기 · 실제 발송 없음'),'global-pill'));const template=data.preview.template||data.preview;const content=node('div',undefined,'notification-template');content.dataset.i18nIgnore='';content.textContent=[template.subject,template.body,template.text,template.unsubscribeText].filter(Boolean).join('\n\n');target.append(content);}
  function renderAccount(){const target=$('#global-account');target.replaceChildren();if(!data.account){target.append(node('p',t('로그인 후 내 계정의 권한을 확인할 수 있습니다.')));return;}target.append(node('p',data.account.freeBetaMode ? t('무료 베타 이용 중') : t('서버 확인 등급: {plan}',{plan:data.account.plan})),node('p',t('현재 알림 모드: DRY RUN · 실제 발송 없음')));if(data.account.subscription?.accessUntil)target.append(node('p',t('이용 기간 종료: {time}',{time:date(data.account.subscription.accessUntil)})));}
  async function loadWatch(){data.watchlist=(await api('watchlist')).items||[];renderWatchlist();}
  async function loadPrefs(){const result=await api('preferences');const p=result.preferences||{},f=$('#preferences-form');for(const name of ['country','timeZone','language','frequency'])if(p[name])f.elements[name].value=p[name];f.elements.brands.value=(p.brands||[]).join(', ');f.elements.categories.value=(p.categories||[]).join(', ');f.elements.emailEnabled.checked=p.emailEnabled===true;f.elements.smsEnabled.checked=p.smsEnabled===true;f.elements.phone.value='';f.elements.phone.placeholder=p.phoneMasked||'+821012345678';for(const channel of ['email','sms'])tx('#'+channel+'-consent-status',result.consents?.[channel]?'동의함':'미동의');}
  document.querySelectorAll('.global-plans button[disabled]').forEach(b=>b.dataset.permanentDisabled='');
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{currentTab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));document.querySelectorAll('[data-panel]').forEach(n=>n.hidden=n.dataset.panel!==currentTab);location.hash=currentTab;}));
  $('#global-search').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const v=Object.fromEntries(new FormData(e.target));data.retailers=null;renderRetailers();data.retailers=await api('retailers','POST',v);renderRetailers();},'판매처 검색 결과를 확인했습니다. 배송·가격은 판매처에서 확인해주세요.');});
  $('#products-load').addEventListener('click',()=>run(async()=>{data.products=null;renderProducts();data.products=await api('products','POST',Object.fromEntries(new FormData($('#global-search'))));renderProducts();},()=>data.products?.publicLocal?'공개 상품 조회 결과입니다. 현재 가격과 재고는 판매처에서 확인하세요.':'검증 상품 조회 결과를 확인했습니다. 실제 상품이 없는 경우 생성하지 않습니다.'));
  $('#product-results').addEventListener('click',event=>{
    const button=event.target.closest('[data-product-action]');if(!button)return;const product=data.products?.products?.find(row=>row.id===button.dataset.productId);if(!product)return;
    if(button.dataset.productAction==='save')run(async()=>{await api('watchlist','POST',{productId:product.id,currency:product.currency,targetPrice:null,brand:product.brand||'',category:product.category||''});await loadWatch();},'내 관심 상품을 저장했습니다.');
    else if(button.dataset.productAction==='compare'){const select=$('#comparison-form [name=productId]');let option=[...select.options].find(row=>row.value===product.id);if(!option){option=node('option',[product.name,product.color,product.offerSize||product.size||product.sizes?.join(', ')||t('사이즈 정보 미확인')].filter(Boolean).join(' / '));option.value=product.id;option.dataset.officialProduct='';select.append(option);}select.value=product.id;$('#comparison-form [name=currency]').value=product.currency;$('#comparison-form [name=destination]').value=$('#global-search [name=destination]').value;document.querySelector('[data-tab="comparison"]').click();status(product.publicObservation?'선택한 상품의 출처와 확인 당시 가격을 비교 화면에서 확인할 수 있습니다.':'검증 상품을 선택했습니다. 가격 비교는 프리미엄 권한을 다시 확인한 뒤 진행합니다.');}
  });
  $('#comparison-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{data.comparison=null;renderComparison();data.comparison=await api('comparison','POST',Object.fromEntries(new FormData(e.target)));renderComparison();},()=>data.comparison?.publicLocal?'선택한 상품의 가격 자료를 확인했습니다. 최저가가 확인된 결과는 아닙니다.':data.comparison?.freeBetaMode?'검증된 상품·가격·할인 정보는 준비 중입니다.':'가격 비교를 확인했습니다. 출처·비용·자료 시각을 함께 확인해주세요.');});
  $('#watchlist-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const v=Object.fromEntries(new FormData(e.target));v.targetPrice=v.targetPrice===''?null:Number(v.targetPrice);await api('watchlist','POST',v);await loadWatch();},'내 관심 상품을 저장했습니다.');});
  $('#watchlist-load').addEventListener('click',()=>run(loadWatch));
  $('#watchlist-results').addEventListener('click',e=>{const b=e.target.closest('[data-delete-watch]');if(b)run(async()=>{await api('watchlist','DELETE',{id:b.dataset.deleteWatch});await loadWatch();},'관심 기록을 삭제했습니다.');});
  $('#preferences-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const f=e.target;const v=Object.fromEntries(new FormData(f));v.emailEnabled=f.elements.emailEnabled.checked;v.smsEnabled=f.elements.smsEnabled.checked;v.brands=v.brands.split(',').map(s=>s.trim()).filter(Boolean);v.categories=v.categories.split(',').map(s=>s.trim()).filter(Boolean);if(!v.phone)delete v.phone;await api('preferences','PUT',v);await loadPrefs();},'알림 설정을 저장했습니다. 실제 발송은 비활성입니다.');});
  $('#preferences-load').addEventListener('click',()=>run(loadPrefs));
  $('#preferences-delete').addEventListener('click',()=>run(async()=>{await api('preferences','DELETE',{});await loadPrefs();data.history=[];data.preview=null;data.simulation=null;data.consentHistory=null;renderHistory();renderPreview();renderSimulation();renderConsentHistory();},'내 알림 설정과 연락처를 삭제하고 수신 동의를 철회했습니다.'));
  document.querySelectorAll('[data-consent]').forEach(b=>b.addEventListener('click',()=>run(async()=>{const channel=b.dataset.consent,granted=b.dataset.granted==='true';const matchingNotice=$('#'+channel+'-consent-notice').textContent.trim()===t(consentNotices[channel]);if(granted&&!matchingNotice){const error=new Error('notice_not_ready');error.publicMessage='동의 문구를 확인하지 못했습니다. 페이지를 새로 열어 확인해주세요.';throw error;}const result=await api('consents','POST',{channel,granted,...(matchingNotice?{noticeVersion:consentNoticeVersion}:{})});const consents=result.consents||result;for(const ch of ['email','sms'])if(typeof consents[ch]==='boolean')tx('#'+ch+'-consent-status',consents[ch]?'동의함':'미동의');if(!granted){$('#preferences-form').elements[channel==='email'?'emailEnabled':'smsEnabled'].checked=false;data.simulation=null;data.preview=null;renderSimulation();renderPreview();}},b.dataset.granted==='true'?'해당 채널에 별도로 동의했습니다. 실제 발송은 비활성입니다.':'동의를 철회했습니다. 이후 모의 알림도 중단합니다.')));
  document.querySelectorAll('[data-preview]').forEach(b=>b.addEventListener('click',()=>run(async()=>{data.preview=await api('preview','POST',{channel:b.dataset.preview});renderPreview();},'모의 미리보기와 기록만 생성했습니다. 실제 발송은 없습니다.')));
  $('#simulation-run').addEventListener('click',()=>run(async()=>{data.simulation=await api('simulate','POST',{});renderSimulation();data.history=(await api('history')).deliveries||[];renderHistory();},'관심 조건의 DEMO 확인을 완료했습니다. 실제 발송은 없습니다.'));
  $('#consent-history-load').addEventListener('click',()=>run(async()=>{const result=await api('consents');data.consentHistory=result.history||[];for(const channel of ['email','sms'])tx('#'+channel+'-consent-status',result.consents?.[channel]?'동의함':'미동의');renderConsentHistory();},'내 동의·철회 이력을 확인했습니다.'));
  $('#history-load').addEventListener('click',()=>run(async()=>{data.history=(await api('history')).deliveries||[];renderHistory();}));
  $('#history-delete').addEventListener('click',()=>run(async()=>{await api('history','DELETE',{});data.history=[];data.preview=null;data.simulation=null;renderHistory();renderPreview();renderSimulation();},'내 알림 기록을 삭제했습니다.'));
  $('#account-refresh').addEventListener('click',()=>run(async()=>{data.account=await api('account');renderAccount();}));
  function activatePublicShopping(){
    if(!publicCore()||!publicShopping)return;
    for(const name of ['brand','size','query','minPrice','maxPrice'])$('#global-search').elements[name].disabled=false;
    tx('#global-public-heading','무료 공개 상품 탐색');
    tx('#global-public-note','공개 상품 자료와 판매처 검색은 로그인 없이 이용할 수 있습니다. 계정 저장·알림은 별도의 서버 확인이 필요합니다.');
    tx('#global-product-heading','공식 페이지에서 확인한 상품 자료');
    tx('#global-product-note','확인 당시의 상품 정보입니다. 현재 가격·옵션·재고·배송 조건을 보장하지 않습니다.');
    tx('#global-search-note','브랜드·사이즈·가격은 공개 상품 조회에 적용합니다. 판매처 검색에는 품목·색상·핏 등 고정 의류 검색어만 전달합니다.');
    tx('#products-load','공개 상품 확인');
    const select=$('#comparison-form [name=productId]');
    if(!data.comparison&&!data.products){const option=node('option',t('먼저 공개 상품에서 선택해주세요.'));option.value='';select.replaceChildren(option);select.required=true;}
    tx('#global-status','원하는 옷의 조건을 입력해 공개 상품이나 판매처를 찾아보세요.');
  }
  I.setText($('#global-status'),'회원 권한과 연결 상태를 확인해주세요.');
  document.addEventListener('a1:public-local-ready',activatePublicShopping);
  document.addEventListener('DOMContentLoaded',activatePublicShopping,{once:true});
  if(document.readyState!=='loading')activatePublicShopping();
  $('#preferences-form').elements.language.value=I.language;
  document.addEventListener('a1:language-changed',()=>{renderRetailers();renderProducts();renderComparison();renderWatchlist();renderHistory();renderPreview();renderSimulation();renderConsentHistory();renderAccount();});
  window.addEventListener('storage',e=>{if(e.key==='a1-fashion:auth-event'){clearPrivate();status('로그인 상태가 바뀌었습니다. 권한을 다시 확인해주세요.');}});
  window.addEventListener('pagehide',clearPrivate);
  const tab=location.hash.slice(1);if(['shopping','membership','comparison','watchlist','alerts','account'].includes(tab))document.querySelector('[data-tab="'+tab+'"]').click();
})();
