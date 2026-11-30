/* Local fitting. Public product IDs, never photos/ratios in navigation or storage. */
'use strict';
(()=>{
 function initialize(){
 const experience=window.A1Preview||(window.A1PublicLocal?.mode==='server-public-local'?window.A1PublicLocal:null)||(window.A1PublicBeta?.mode==='server-free-beta-local'?window.A1PublicBeta:null);
 const C=window.A1ProductCatalog,I=window.A1I18n;
 if(!experience||!C||!I||window.A1CatalogFitting)return;
 document.removeEventListener('a1:public-local-ready',initialize);document.removeEventListener('a1:public-beta-ready',initialize);
 let selected=null,selectedOutfit=null,selectedObservation=null,selectedImages=null,revision=0,controller,timer;
 I.register({
  '선택한 상품으로 사진 미리보기':'Preview this product on my photo',
  '선택한 상품의 이미지 미리보기 이용 권한이 확인되지 않았습니다.':'Image-preview permission for this product has not been verified.',
  '현재 확인 가능한 상품 자료에 이 상품이 없습니다.':'This product is missing from the currently verified product data.',
  '선택한 상품의 현재 판매 여부를 확인할 수 없어 피팅할 수 없습니다.':'Fitting is unavailable because current stock for this product could not be confirmed.',
  '상품 또는 이미지의 확인 기간이 만료되었습니다.':'The product or image verification has expired.',
  '이 상품을 스튜디오에서 열기':'Open this product in the studio',
  '선택한 상품을 준비하지 못했습니다. 다시 선택해주세요.':'The selected product could not be prepared. Select it again.',
  '선택한 상품은 유지했습니다. 먼저 사진을 선택하고 분석한 뒤 이미지 사용에 동의해주세요.':'Your product is selected. Choose and analyze a photo, then consent to image use.',
  '판매처에서 이 상품 구매하기':'Buy this product at the seller',
  '상품 이미지 이용 권한 확인 · 사진 사용 동의는 별도입니다.':'Product-image permission reviewed · using your photo requires separate consent.',
  '코디 피팅에는 승인된 상의, 하의와 선택한 아우터 한 벌씩을 사용할 수 있습니다.':'Outfit fitting supports one approved top, one approved bottom and an optional outer layer.',
  '선택한 코디는 유지했습니다. 사진 분석 후 피팅 대상과 동의를 선택해주세요.':'Your outfit is selected. After photo analysis, choose the fitting target and consent to use it.'
 });
 const reasons={rights:'선택한 상품의 이미지 미리보기 이용 권한이 확인되지 않았습니다.',missing:'현재 확인 가능한 상품 자료에 이 상품이 없습니다.',stock:'선택한 상품의 현재 판매 여부를 확인할 수 없어 피팅할 수 없습니다.',expired:'상품 또는 이미지의 확인 기간이 만료되었습니다.',outfit:'코디 피팅에는 승인된 상의, 하의와 선택한 아우터 한 벌씩을 사용할 수 있습니다.'};
 function status(message){let target=document.querySelector('#catalog-fitting-status');if(!target){target=document.createElement('p');target.id='catalog-fitting-status';target.setAttribute('role','status');(document.querySelector('#studio-photo-status')||document.querySelector('#shopping-query-status')||document.querySelector('#stylist-status')||document.querySelector('#ai-status')||document.querySelector('main')).after(target);}I.setText(target,message);return target;}
 const fragmentFor=(kind,id)=>'#'+(kind==='observed'?'fit-observed-product':'fit-product')+'='+encodeURIComponent(id);
 function current(){
  if(!selected||selected.expiresAt<=Date.now())return null;
  if(selected.sourceKind==='operator-authorized-observation'){
   try{return window.A1ProductImages?.fittingProduct(selectedImages,selectedObservation,selected.id)||null;}catch{return null;}
  }
  return selected.stock==='in_stock'?selected:null;
 }
 function currentOutfit(){
  const now=Date.now();
  return selectedOutfit?.every(product=>product.expiresAt>now)?selectedOutfit:null;
 }
 async function publicJson(path,active){
  const response=await fetch(path,{credentials:'omit',cache:'no-store',redirect:'error',signal:active.signal});
  if(!response.ok||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('catalog');
  const url=new URL(response.url||path,location.origin);if(url.origin!==location.origin||url.pathname!==path||url.search)throw Error('catalog');
  const text=await response.text();if(text.length>1000000)throw Error('catalog');return JSON.parse(text);
 }
 function checkExpiry(){
  if(!selected&&!selectedOutfit)return;
  const expiry=selectedOutfit?Math.min(...selectedOutfit.map(product=>product.expiresAt)):selected.expiresAt;
  const remaining=expiry-Date.now();
  if(remaining>0){timer=setTimeout(checkExpiry,Math.min(2147483647,remaining));return;}
  clear();failure(Error('expired'));
 }
 async function showProduct(product,id,token,kind='approved',outfit=null){
  if(token!==revision)return;
  // A public item ID is the only cross-page handoff. No private pixels/ratios.
  if(window.A1StudioPhotoFitting){
   if(window.A1StudioPhotoFitting.snapshot().state!=='ready'&&!await window.A1StudioPhotoFitting.open('analysis'))return;
   if(token!==revision)return;
  }else if(!document.querySelector('#ai-form')){if(outfit)throw Error('outfit');location.assign('/'+fragmentFor(kind,id));return;}
  if(!document.querySelector('#lab-root')){
   if(!window.A1LabTemplates)throw Error('catalog');
   const template=await window.A1LabTemplates.load('product');if(token!==revision)return;
   if(!document.querySelector('#lab-root')){
    const lab=document.importNode(template,true);
    lab.querySelector('#ai-studio')?.remove();
    const mount=document.querySelector('#main-fitting-lab');
    if(mount)mount.append(lab);
    else document.querySelector('#ai-studio').after(lab);
   }
  }
  if(token!==revision)return;window.A1LabTemplates.initialize('product',document.querySelector('#lab-root'));
  const now=Date.now();
  if(outfit?outfit.some(item=>item.expiresAt<=now):product.expiresAt<=now)throw Error('expired');
  if(outfit)selectedOutfit=Object.freeze(outfit.map(item=>Object.freeze({...item})));
  else selected=Object.freeze({...product});
  checkExpiry();
  if(token!==revision)return;
  document.dispatchEvent(new CustomEvent('a1:catalog-fitting-selected',{detail:outfit?{ids:outfit.map(item=>item.id)}:{id}}));
  const ready=Boolean(document.querySelector('#ai-result')&&!document.querySelector('#ai-result').hidden),target=document.querySelector(ready?'#lab-local-photo-fitting':'#ai-form');target?.scrollIntoView({block:'start'});
  if(ready&&window.A1LabNavigation)await window.A1LabNavigation.open('#lab-local-photo-fitting');
  if(token!==revision)return;
  status(ready?'':outfit?'선택한 코디는 유지했습니다. 사진 분석 후 피팅 대상과 동의를 선택해주세요.':'선택한 상품은 유지했습니다. 먼저 사진을 선택하고 분석한 뒤 이미지 사용에 동의해주세요.');
  const studioLink=document.querySelector('#catalog-fitting-studio-link');
  if(studioLink&&!outfit){studioLink.href='fitting-studio.html'+fragmentFor(kind,id);studioLink.hidden=false;}
 }
 function clear(){revision++;controller?.abort();clearTimeout(timer);selected=selectedOutfit=null;selectedObservation=selectedImages=null;const link=document.querySelector('#catalog-fitting-studio-link');if(link){link.hidden=true;link.removeAttribute('href');}const notice=document.querySelector('#catalog-fitting-status');if(notice)I.setText(notice,'');document.dispatchEvent(new CustomEvent('a1:catalog-fitting-clear'));}
 function failure(error){status(reasons[error.message]||'선택한 상품을 준비하지 못했습니다. 다시 선택해주세요.');}
 async function open(id){
  if(typeof id!=='string'||! /^[A-Za-z0-9_.:-]{1,160}$/.test(id))return;
  clear();const token=revision;controller=new AbortController();const active=controller,deadline=setTimeout(()=>active.abort(),10000);
  try{
   const snapshot=await publicJson('/assets/approved-products.json',active),listing=C.validateSnapshot(snapshot).find(p=>p.id===id);
   if(!listing)throw Error('missing');if(listing.stock!=='in_stock')throw Error('stock');
   const product=C.fittingProduct(snapshot,id);if(!product)throw Error('rights');if(token!==revision||active.signal.aborted)return;
   await showProduct(product,id,token);
  }catch(error){if(token===revision)failure(error);}
  finally{clearTimeout(deadline);}
 }
 async function openObserved(id){
  if(typeof id!=='string'||!/^[A-Za-z0-9_.:-]{1,160}$/.test(id))return;
  clear();const token=revision;controller=new AbortController();const active=controller,deadline=setTimeout(()=>active.abort(),10000);
  try{
   const D=window.A1ProductDiscovery,P=window.A1ProductImages;
   if(!D||!P)throw Error('catalog');
   const [observations,images]=await Promise.all([publicJson('/assets/observed-products.json',active),publicJson('/assets/product-images.json',active)]);
   if(token!==revision||active.signal.aborted)return;
   const observation=D.validateSnapshot(observations).find(row=>row.id===id);
   if(!observation)throw Error('missing');
   if(!D.currentlyAvailable(observation))throw Error('stock');
   try{P.validateManifest(images,observations);}catch(error){if(error.message==='product_image_authorization_expired')throw Error('expired');throw error;}
   const product=P.fittingProduct(images,observations,id);if(!product)throw Error('rights');
   selectedObservation=observations;selectedImages=images;
   await showProduct(product,id,token,'observed');
  }catch(error){if(token===revision)failure(error);}
  finally{clearTimeout(deadline);}
 }
 async function openOutfit(ids){
  if(!Array.isArray(ids)||ids.length<2||ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_.:-]{1,160}$/.test(id)))return;
  clear();const token=revision;controller=new AbortController();const active=controller,deadline=setTimeout(()=>active.abort(),10000);
  try{
   const snapshot=await publicJson('/assets/approved-products.json',active),listings=C.validateSnapshot(snapshot);
   const products=ids.map(id=>{
    const listing=listings.find(item=>item.id===id);
    if(!listing)throw Error('missing');
    if(listing.stock!=='in_stock')throw Error('stock');
    const product=C.fittingProduct(snapshot,id);if(!product)throw Error('rights');
    return product;
   });
   const order=['bottoms','tops','outerwear'],categories=new Set(products.map(product=>product.category));
   if(categories.size!==products.length||!categories.has('tops')||!categories.has('bottoms')||products.some(product=>!order.includes(product.category)))throw Error('outfit');
   if(token!==revision||active.signal.aborted)return;
   products.sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category));
   await showProduct(null,null,token,'approved',products);
  }catch(error){if(token===revision)failure(error);}
  finally{clearTimeout(deadline);}
 }
 // A file replacement fires the existing analysis-clear event before its new
 // analysis. Keep only the public item selection; all fitting pixels are erased.
 document.addEventListener('a1:analysis-cleared',event=>{if(event.detail?.reason!=='photo-replacement')clear();});
 window.addEventListener('pagehide',clear);
 window.A1CatalogFitting=Object.freeze({open,openObserved,openOutfit,current,currentOutfit,clear});
 const fragment=new URLSearchParams(location.hash.slice(1)),id=fragment.get('fit-product'),observedId=fragment.get('fit-observed-product');
 if((id||observedId)&&!window.A1StudioPhotoFitting){history.replaceState(null,'',location.pathname+location.search);const resume=()=>observedId?openObserved(observedId):open(id);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',resume,{once:true});else resume();}
 }
 if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',initialize,{once:true});
 document.addEventListener('a1:public-local-ready',initialize);document.addEventListener('a1:public-beta-ready',initialize);initialize();
})();
