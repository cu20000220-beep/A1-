/* Server-confirmed on-device fashion helpers. Never account or API authorization. */
'use strict';
(() => {
  if(location.hostname!=='a1fashion.pages.dev'||location.origin!=='https://a1fashion.pages.dev')return;
  const factory=window.A1LocalFashionCore,I=window.A1I18n;
  if(!factory||!I)return;
  if(Object.hasOwn(window,'A1PublicLocal')||Object.hasOwn(window,'A1PublicBeta')){console.warn('[A1-PUBLIC-BETA] Local fashion name is already reserved.');return;}
  let publishedLocal,publishedBeta,ended=false,pending=true,early=null,generation=0;
  // Reserve both names before awaiting policy. A client flag or event cannot
  // install the local experience while the server response is still pending.
  try{Object.defineProperties(window,{
    A1PublicLocal:{get:()=>publishedLocal,configurable:false},
    A1PublicBeta:{get:()=>publishedBeta,configurable:false}
  });}catch{console.warn('[A1-PUBLIC-BETA] Local fashion names could not be reserved.');return;}
  const policyUrl='https://a1fashion.pages.dev/api/policy';
  const core=factory.create({I,scope:'public-beta'});
  let domReady=document.readyState==='complete';
  const domLoaded=()=>{domReady=true;};
  if(!domReady)document.addEventListener('DOMContentLoaded',domLoaded,{once:true});
  const discard=()=>{early=null;generation++;};
  const remember=event=>{
    if(ended)return;
    discard();
    if(!pending)return;
    if(!core.validMetrics(event.detail?.metrics))return;
    const result=document.querySelector('#ai-result');
    if(!result||result.hidden||!result.isConnected)return;
    early={result,generation,metrics:Object.freeze({shoulderHipRatio:event.detail.metrics.shoulderHipRatio,legTorsoRatio:event.detail.metrics.legTorsoRatio})};
  };
  const stopRemembering=()=>{
    pending=false;
    document.removeEventListener('a1:analysis-ready',remember);
  };
  document.addEventListener('a1:analysis-ready',remember);
  for(const name of ['a1:analysis-cleared','a1:analysis-revoked','a1:auth-changed'])document.addEventListener(name,discard);
  window.addEventListener('storage',event=>{if(event.key==='a1-fashion:auth-event')discard();});
  // Leave the real shopping and fitting controls closed until a valid response.
  // A retry must not reload the page and erase a completed local analysis.
  const shopping=document.querySelector('#shopping-search'),notices=[];
  const studio=document.querySelector('#main-fitting-studio');
  let requestedSearch=false;
  // Search starts hidden above the photo form. Keep the currently visible
  // section still during each synchronous change, even after a manual scroll.
  function preservePosition(){
    if(!shopping?.hidden)return;
    const notice=notices[0]?.box.getBoundingClientRect?.();
    const enteringSearch=location.hash==='#shopping-search'&&!notice&&window.scrollY<2;
    const readingNotice=notice&&notice.bottom>0&&notice.top<window.innerHeight;
    if(enteringSearch||readingNotice&&(location.hash==='#shopping-search'||requestedSearch)){
      return ()=>{(shopping.hidden?notices[0]?.box:shopping)?.scrollIntoView({block:'start',behavior:'instant'});};
    }
    const rect=studio?.getBoundingClientRect();
    if(!rect||!window.scrollY||rect.top>window.innerHeight/2||rect.bottom<=0)return;
    return ()=>{
      // Native scroll anchoring may already have compensated for part of it.
      const delta=studio.getBoundingClientRect().top-rect.top;
      if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
    };
  }
  const checking='상품 검색과 피팅을 준비하고 있습니다.';
  const reconnecting='연결이 지연되어 검색과 피팅을 한 번 더 확인합니다.';
  const unavailable='상품 검색과 피팅을 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.';
  const retryLabel='검색과 피팅 다시 열기';
  I.register({
    [checking]:'Preparing product search and fitting.',
    [reconnecting]:'The connection is slow. Retrying search and fitting once.',
    [unavailable]:'Product search and fitting could not load. Check your connection and try again.',
    [retryLabel]:'Retry search and fitting'
  });
  function showNotice(busy,waiting=false){
    const anchor=shopping||document.querySelector('#studio-photo-flow')||document.querySelector('main');
    if(!anchor)return;
    const restore=preservePosition();
    if(!notices.length){
      const mount=(id,place)=>{
        const box=document.createElement('div'),message=document.createElement('p'),retry=document.createElement('button');
        box.id=id;box.className='ai-guide';message.setAttribute('role','status');
        retry.type='button';retry.className='dark-button';I.setText(retry,retryLabel);
        retry.addEventListener('click',checkPolicy);
        box.append(message,retry);place(box);notices.push({box,message,retry});
      };
      mount('public-local-recovery',box=>anchor.before(box));
      const analysis=document.querySelector('#ai-result .ai-result-copy');
      if(analysis)mount('analysis-local-recovery',box=>analysis.append(box));
    }
    for(const {message,retry} of notices){
      I.setText(message,waiting?reconnecting:busy?checking:unavailable);
      retry.disabled=busy;retry.hidden=busy;
    }
    restore?.();
  }
  function revealNotice(event){
    if(!shopping?.hidden)return;
    if(!event.target.closest?.('a[href="#shopping-search"]')){
      if(event.target.closest?.('a[href]'))requestedSearch=false;
      return;
    }
    event.preventDefault();
    showNotice(Boolean(active),retryTimer!==null);
    requestedSearch=true;
    notices[0].box.scrollIntoView({block:'start',behavior:'instant'});
  }
  if(shopping)document.addEventListener('click',revealNotice);
  function finish(){
    document.removeEventListener('click',revealNotice);
    document.removeEventListener('DOMContentLoaded',domLoaded);
    for(const {box,retry} of notices){
      retry.removeEventListener('click',checkPolicy);
      box.remove();
    }
    notices.length=0;
    discard();stopRemembering();
  }
  let active=null,controller,deadline,loading,retryTimer=null,started=false;
  function stopTimers(){
    clearTimeout(deadline);clearTimeout(loading);clearTimeout(retryTimer);retryTimer=null;
  }
  window.addEventListener('pagehide',()=>{
    ended=true;publishedLocal=publishedBeta=undefined;active=null;
    stopTimers();controller?.abort();finish();
  });
  // A restored document must receive fresh server policy. Photos and ratios
  // have already been cleared by the existing pagehide handlers.
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  async function checkPolicy(){
    if(ended||active||publishedLocal)return;
    // A manual tap during backoff replaces the scheduled request. Neither a
    // user retry nor a retry that times out can start an automatic loop.
    stopTimers();
    const initial=!started;
    started=true;
    const request=new AbortController();
    let restore;
    active=controller=request;
    const current=()=>!ended&&active===request;
    function failed(transient=false){
      if(!current())return;
      stopTimers();active=null;request.abort();
      const recover=initial&&transient&&window.navigator?.onLine!==false;
      if(recover)retryTimer=setTimeout(checkPolicy,750);
      showNotice(false,recover);
    }
    deadline=setTimeout(()=>failed(true),5000);
    if(notices.length)showNotice(true);
    else loading=setTimeout(()=>{if(current())showNotice(true);},1200);
    try{
      let response;
      try{
        response=await fetch('/api/policy',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',mode:'same-origin',priority:'high',headers:{Accept:'application/json'},signal:request.signal});
      }catch{failed(true);return;}
      if(!current()||response.status!==200||!response.ok||response.redirected||response.url!==policyUrl
        ||(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return;
      const policy=await response.json();
      if(!current()||!policy||Array.isArray(policy)
        ||Object.keys(policy).sort().join(',')!=='accountRequiredForSaving,billingEnabled,freeBetaMode,localFashionEnabled'
        ||policy.localFashionEnabled!==true||typeof policy.freeBetaMode!=='boolean'
        ||policy.billingEnabled!==false||policy.accountRequiredForSaving!==true)return;
      // The five-second budget covers the complete policy response. Slow
      // deferred scripts must not invalidate a response that arrived in time.
      clearTimeout(deadline);
      if(!domReady)await new Promise(resolve=>{
        const done=()=>{document.removeEventListener('DOMContentLoaded',done);request.signal.removeEventListener('abort',done);resolve();};
        document.addEventListener('DOMContentLoaded',done,{once:true});
        request.signal.addEventListener('abort',done,{once:true});
        if(request.signal.aborted)done();
      });
      if(!current())return;
      pending=false;
      restore=preservePosition();
      publishedLocal=Object.freeze({...core,mode:'server-public-local'});
      if(policy.freeBetaMode)publishedBeta=Object.freeze({...core,mode:'server-free-beta-local'});
      document.dispatchEvent(new CustomEvent('a1:public-local-ready'));
      if(publishedBeta)document.dispatchEvent(new CustomEvent('a1:public-beta-ready'));
      stopRemembering();
      const value=early;
      early=null;
      if(ended||!value||value.generation!==generation||document.querySelector('#ai-result')!==value.result
        ||!value.result.isConnected||value.result.hidden||value.result.closest('[hidden]')||!value.result.getClientRects().length)return;
      // Readiness listeners have synchronously installed the consumers. Only
      // these two validated numbers are replayed; no photo or stored payload.
      document.dispatchEvent(new CustomEvent('a1:analysis-ready',{detail:Object.freeze({metrics:value.metrics})}));
    }catch{/* Missing, invalid or unavailable policy keeps the local experience closed. */}
    finally{
      // A timed-out response must not affect the new attempt or its metrics.
      if(current()){
        if(publishedLocal){stopTimers();active=null;finish();restore?.();}
        else failed();
      }
    }
  }
  checkPolicy();
})();
