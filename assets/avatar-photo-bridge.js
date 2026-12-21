/* Local proportions, recommendations and two independent fittings. No personal data leaves the document. */
'use strict';
(() => {
 function initialize() {
 if (!window.A1Preview && window.A1PublicLocal?.mode !== 'server-public-local') return;
 const button = document.querySelector('#lab-open-avatar'), result = document.querySelector('#ai-result');
 if (!button || !result || button.dataset.naturalBridge) return;
 document.removeEventListener('a1:public-local-ready',initialize);
 button.dataset.naturalBridge = 'true';
 const I = window.A1I18n, T = window.A1LabTemplates;
 const workbench=document.querySelector('#main-fitting-studio');
 const mainMount=workbench?.querySelector('#studio-3d-mount');
 I.register({
  '내 체형으로 3D 피팅하기': 'Try clothes on my 3D avatar',
  '사진상 비율을 이 기기에서 맞춤 모델과 의류 추천에 사용합니다.': 'Use estimated proportions on this device for a personalized model and clothing recommendations.',
  '분석하고 맞춤 모델·옷 추천 보기': 'Analyze and see my model and clothing recommendations',
  '전신 사진을 선택하면 이 기기에서 체형을 분석합니다. 비율 사용에 동의하면 맞춤 모델과 의류 추천을 볼 수 있습니다.': 'Choose a full-body photo to estimate your proportions on this device. Allow their use to see your personalized model and clothing recommendations.',
  '내 체형으로 3D 피팅을 하려면 분석 양식에서 동의해주세요.': 'Consent in the analysis form to use your body proportions for 3D fitting.',
  '기본 체형으로 3D 피팅 보기': 'View 3D fitting on a default body',
  '3D 피팅에 적용한 체형 비율': 'Body proportions used for 3D fitting',
  '사진상 추정 비율과 직접 입력한 치수를 바탕으로 조절한 가상 모델입니다. 얼굴은 기본 가상 인물이며, 의류 사이즈는 판매처 실측표에서 확인하세요.': 'This virtual model is adjusted using photo estimates and entered measurements. It uses a default face. Check the retailer’s measurement chart for sizing.',
  '이 기기에서 입력 치수와 사진상 비율을 아바타에 적용합니다.': 'Use entered measurements and photo proportions on this device to shape the avatar.',
  '체형 맞춤 의류 추천 보기': 'See clothing recommendations for my proportions',
  '의류 추천 보기': 'See clothing recommendations',
  '내 사진으로 피팅하기 · 로컬 2D': 'Fit on my photo · local 2D',
  '사진 선택·분석으로 돌아가기': 'Return to photo selection and analysis',
  '이 스타일을 국내 쇼핑몰에서 검색': 'Search this style at Korean retailers',
  '기존 사진과 권한 있는 의류 이미지를 이 페이지 안에서 사용합니다. 사진 사용 동의는 2D 화면에서 별도로 선택하세요.': 'Use the existing photo and an authorized garment image on this page. Separately consent to photo use in the 2D view.',
  '3D 아바타 착장은 예시 의상입니다. 판매처 상품은 해당 상품 카드에서 원본 사진으로 2D 피팅할 수 있습니다.': 'The 3D avatar wears sample garments. For retailer items, use the original-photo 2D fitting option on the product card when available.',
  '기존 2D 피팅을 열지 못했습니다. 다시 누르거나 사진 분석 화면의 2D 피팅 버튼을 이용하세요.': 'The existing 2D fitting view could not open. Retry or use the 2D fitting button beside the analysis.',
  '기본 3D 아바타를 표시합니다.': 'Displaying the default 3D avatar.',
  '선택한 신체 비율을 반영했습니다. 상의를 바꿔 핏을 비교해보세요.': 'The selected body proportions are applied. Change the top to compare how it fits.',
  '3D 아바타를 준비하고 있습니다.': 'Preparing the 3D avatar.',
  '내 체형으로 의류 추천과 가상 피팅': 'Clothing recommendations and fitting for my proportions',
  '내 체형에 맞춘 아바타에 검정·파랑 티셔츠를 입혀 보세요. 주름과 음영이 바뀌는 2D 미리보기입니다.': 'Try black and blue T-shirts on an avatar adjusted to your proportions. This 2D preview lets you change the folds and shading.',
  '분석 결과로 옷 찾기': 'Find clothes from my analysis',
  '내 체형 추정과 옷 찾기': 'My body-shape estimate and clothing search',
  '참고 모델·추천용 비율': 'Proportions for reference models and recommendations',
  '이 입력은 참고 인물·예시 3D 모델과 추천에 적용합니다. 위 추정 아바타의 모양은 그 안의 키와 부위별 치수 보정에서 조절하세요.': 'These inputs apply to the reference portrait, sample 3D model and recommendations. Use Height and regional corrections inside the estimated avatar above to adjust its shape.',
  '맞춤형 실사 스타일 모델 · 2D': 'Personalized photoreal model · 2D',
  '기본 인물 선택': 'Choose the base model',
  'MODEL A · 기존 스튜디오 인물': 'MODEL A · Studio model',
  'MODEL B · 기존 스튜디오 인물': 'MODEL B · Studio model',
  '기존 스튜디오 정면 이미지의 체형을 사진상 비율과 입력 치수로 보정합니다. 얼굴에는 기준 인물의 원본을 사용합니다.': 'The existing front-facing studio image is reshaped using estimated proportions and entered measurements. The model retains its original face.',
  '맞춤 2D 모델을 만드는 중입니다.': 'Creating your personalized 2D model.',
  '맞춤 2D 모델을 표시했습니다.': 'Your personalized 2D model is ready.',
  '기본 실사 스타일 모델 · 2D': 'Default photoreal model · 2D',
  '기본 2D 모델을 준비하고 있습니다.': 'Preparing the default 2D model.',
  '기본 2D 모델을 표시했습니다.': 'The default 2D model is ready.',
  '2D 모델을 표시하지 못했습니다. 상품 추천과 내 사진 피팅을 이용할 수 있습니다.': 'The 2D model could not load. Clothing recommendations and fitting on your photo are available.',
  'MODEL B의 반팔 기본 이미지를 불러오지 못했습니다. 다시 불러오거나 MODEL A를 선택하세요.': 'Could not load the short-sleeve image for MODEL B. Reload or choose MODEL A.',
  '맞춤 2D 모델 다시 불러오기': 'Reload personalized 2D model',
  '추정 체형 아바타를 열 수 없습니다. 사진 분석과 상품 피팅은 계속 사용할 수 있습니다.': 'Estimated body avatar could not load. Photo analysis and product fitting are still available.',
  '사진상 비율을 사용하려면 사진 분석 화면에서 동의해 주세요. 현재는 상품 조건으로 추천합니다.': 'Allow proportion use in the photo analysis form to get tailored recommendations. These results use clothing preferences.',
  '비율을 적용하지 못해 기본 3D 아바타를 표시합니다.': 'The proportions could not be applied. The default 3D avatar is displayed.',
  '3D 모델을 표시하지 못했습니다. 3D 화면의 안내로 재시도하거나 로컬 2D 피팅을 이용하세요.': 'The 3D model could not be displayed. Follow its recovery instructions or use local 2D fitting.',
  '연구실 실행 코드를 받지 못했습니다. 새로고침해주세요. [A1-LAB-SCRIPT]': 'The lab code did not load. Reload this page. [A1-LAB-SCRIPT]'
 });
 if(workbench){
  I.setText(workbench.querySelector('#main-fitting-title'),'내 체형으로 의류 추천과 가상 피팅');
  I.setText(workbench.querySelector('#main-fitting-intro'),'내 체형에 맞춘 아바타에 검정·파랑 티셔츠를 입혀 보세요. 주름과 음영이 바뀌는 2D 미리보기입니다.');
 }
 I.setText(button, '내 체형으로 3D 피팅하기');
 const label = document.createElement('label'); label.className = 'avatar-reference-consent';
 const consent = document.createElement('input'); consent.type = 'checkbox'; consent.id = 'avatar-reference-consent';
 const copy = document.createElement('span'); copy.id='avatar-consent-description';
 I.setText(copy, '사진상 비율을 이 기기에서 맞춤 모델과 의류 추천에 사용합니다.');
 const analyze = document.querySelector('#ai-analyze');
 I.setText(analyze.closest('#ai-studio').querySelector('.ai-intro'),'전신 사진을 선택하면 이 기기에서 체형을 분석합니다. 비율 사용에 동의하면 맞춤 모델과 의류 추천을 볼 수 있습니다.');
 const combined = document.createElement('button'); combined.id='ai-analyze-fit'; combined.className='dark-button';
 combined.type='button'; combined.disabled=analyze.disabled; combined.setAttribute('aria-describedby',copy.id);
 I.setText(combined,'분석하고 맞춤 모델·옷 추천 보기');
 combined.addEventListener('click',()=>{
  const form = analyze.form;
  if (combined.disabled || analyze.disabled || !form) return;
  consent.checked = true;
  if (typeof form.requestSubmit === 'function') form.requestSubmit(analyze);
  else analyze.click(); // Older Safari: keep native validation and the existing submit event.
 });
 label.append(consent, copy); analyze.before(label,combined);
 button.setAttribute('aria-describedby',copy.id);
 const status = document.createElement('p'); status.id = 'avatar-bridge-status'; status.setAttribute('role', 'status'); button.after(status);
 const fallback = document.createElement('button'); fallback.id = 'avatar-open-default'; fallback.type = 'button'; fallback.className = 'dark-button';
 I.setText(fallback, '기본 체형으로 3D 피팅 보기'); document.querySelector('#ai-form').append(fallback);
 const defaultStatus = document.createElement('p'); defaultStatus.id = 'avatar-default-status'; defaultStatus.setAttribute('role', 'status'); fallback.after(defaultStatus);
 let metrics = null, photoProportions = null, pending = null, revision = 0, navigation = 0, activeRequest = null, viewerObserver = null;
 let resumePersonalizedViewer = false;
 let studioMeasurements, studioConsent, recommendations, recommendedButton, conversation, chatTarget, personal, profileGuidance, wardrobePreferences;
 let portrait, portraitTitle, portraitSelect, portraitOutput, portraitStatus, portraitRetry, portraitModule, portraitAbort, portraitResult, portraitKey;
 let defaultPortraitRequested=false;
 let estimatedMount, estimatedView, estimatedRevision=0;
 let quickStudio;
 const clothingConditions = window.A1ShoppingQuery?.parse('의류');
 const seenAvatarUrls = new Set();
 let avatarConditions = clothingConditions, avatarRequested = false;
 const hasClothingRequest = filters => window.A1ProductDiscoveryView.hasRequestedConditions(filters)
  && !(filters.type==='clothing'&&filters.category==='all'&&filters.color!=='any'&&filters.fit==='any'&&filters.purpose==='any'&&filters.season==='any'&&filters.style==='all'&&['all','unisex'].includes(filters.gender));
 const valid = value => value && Object.keys(value).sort().join(',') === 'legTorsoRatio,shoulderHipRatio'
  && Number.isFinite(value.shoulderHipRatio) && value.shoulderHipRatio >= .45 && value.shoulderHipRatio <= 2.5
  && Number.isFinite(value.legTorsoRatio) && value.legTorsoRatio >= .6 && value.legTorsoRatio <= 3.5;
 const reveal = element => {
  if (!element) return;
  const html = document.documentElement, previous = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto'; element.scrollIntoView({block:'center', behavior:'auto'});
  element.setAttribute('tabindex', '-1'); element.focus({preventScroll:true}); html.style.scrollBehavior = previous;
 };
 const signal = name => window.dispatchEvent(new CustomEvent(name));
 const element = (tag, text) => {
  const item=document.createElement(tag);
  if(text)I.setText(item,text);
  return item;
 };
 const portraitChanged = () => {
  quickStudio?.sync();
  document.dispatchEvent(new CustomEvent('a1:studio-portrait-changed'));
 };
 function resetPortrait({signalChange=true} = {}) {
  portraitAbort?.abort(); portraitAbort=null; portraitKey=null;
  if(portraitResult){portraitModule.releaseStudioModel(portraitResult);portraitResult=null;portraitOutput.replaceChildren();}
  if(signalChange)portraitChanged();
 }
 async function updatePortrait(profile) {
  const personalized=Boolean(profile&&Object.keys(profile).length);
  portrait.hidden=!personalized&&!defaultPortraitRequested;
  if(portrait.hidden){portrait.dataset.state='idle';resetPortrait();return;}
  const title=personalized?'맞춤형 실사 스타일 모델 · 2D':'기본 실사 스타일 모델 · 2D';
  I.setText(portraitTitle,title);
  const model=portraitSelect.value,proportions=personalized?profile:{};
  const useFront=personalized&&consent.checked&&studioConsent?.checked&&valid(metrics)&&
   document.querySelector('#ai-clean-canvas')?.dataset.referenceMode==='ai';
  // On first render the optional estimated-avatar view may still be loading.
  // Read the confirmed outline synchronously, independent of that view.
  const frontOutline=useFront?window.A1PhotoProportions?.silhouette?.():null;
  const frontCorrections=useFront?estimatedView?.enteredFrontRatios?.():null;
  const key=JSON.stringify([model,proportions,frontOutline,frontCorrections??{}]);
  if(key===portraitKey)return;
  resetPortrait({signalChange:false}); portraitKey=key;
  const request=new AbortController();portraitAbort=request;
  portrait.dataset.state='loading';portraitRetry.hidden=true;
  I.setText(portraitStatus,personalized?'맞춤 2D 모델을 만드는 중입니다.':'기본 2D 모델을 준비하고 있습니다.');
  portraitChanged();
  try{
   const renderer=portraitModule??=await import('./studio-personal-model.js');
   if(request.signal.aborted)return;
   const rendered=await renderer.renderStudioModel(model,proportions,{signal:request.signal,frontOutline,frontCorrections});
   if(request.signal.aborted){renderer.releaseStudioModel(rendered);return;}
   rendered.canvas.setAttribute('role','img');
   rendered.canvas.setAttribute('aria-label',I.t(title));
   portraitResult=rendered;portraitOutput.replaceChildren(rendered.canvas);portrait.dataset.state='ready';
   I.setText(portraitStatus,personalized?'맞춤 2D 모델을 표시했습니다.':'기본 2D 모델을 표시했습니다.');portraitChanged();
  }catch(error){
   if(request.signal.aborted)return;
   portraitKey=null;portrait.dataset.state='error';portraitRetry.hidden=false;
   I.setText(portraitStatus,error?.message==='studio_short_sleeve_unavailable'
    ?'MODEL B의 반팔 기본 이미지를 불러오지 못했습니다. 다시 불러오거나 MODEL A를 선택하세요.'
    :'2D 모델을 표시하지 못했습니다. 상품 추천과 내 사진 피팅을 이용할 수 있습니다.');portraitChanged();
  }finally{if(portraitAbort===request)portraitAbort=null;}
 }
 function clearReference() {
  const reference = document.querySelector('#natural-photo-reference');
  if (reference) { reference.replaceChildren(); reference.hidden = true; }
 }
 function reference(use) {
  const reference = document.querySelector('#natural-photo-reference');
  if (!reference) return;
  clearReference(); if (!use) return;
  const title = document.createElement('strong'); I.setText(title, '3D 피팅에 적용한 체형 비율');
  const note = document.createElement('p'); I.setText(note, '사진상 추정 비율과 직접 입력한 치수를 바탕으로 조절한 가상 모델입니다. 얼굴은 기본 가상 인물이며, 의류 사이즈는 판매처 실측표에서 확인하세요.');
  reference.append(title,note); reference.hidden = false;
 }
 async function recommend(filters = avatarConditions, options = {}) {
  const profile=studioMeasurements?.current();
  if(!recommendations||personal.hidden||!filters)return {state:'empty',count:0,unconfirmed:0};
  quickStudio?.hideMatches();
  if(options.more){
   for(const url of recommendations.summary()?.productUrls||[])seenAvatarUrls.add(url);
  }else if(options.requested&&Object.keys(filters).some(key=>avatarConditions[key]!==filters[key]))seenAvatarUrls.clear();
  if(options.requested){avatarConditions=filters;avatarRequested=hasClothingRequest(filters);}
  if(!avatarRequested){recommendations.clear();return {state:options.requested?'awaiting_conditions':'idle',count:0,unconfirmed:0};}
  avatarConditions=filters;
  await recommendations.search(filters,{profile,preferences:wardrobePreferences?.current(),requested:true,excludeProductUrls:[...seenAvatarUrls]});
  return recommendations.summary();
 }
 function setViewerFit(sample) {
  const profile = studioMeasurements?.current() || null;
  const legacy = activeRequest?.useReference && consent.checked && studioConsent?.checked ? metrics : null;
  window.A1GltfProof?.setBodyFit(legacy, {profile:activeRequest?.useReference||!metrics?profile:null, sample});
 }
 async function syncEstimatedAvatar(){
  const request=++estimatedRevision, source=document.querySelector('#ai-clean-canvas');
  if(!consent.checked||!studioConsent?.checked||!valid(metrics)||source?.dataset.referenceMode!=='ai'){
   estimatedView?.clear();
   return;
  }
  try{
   const module=await import('./estimated-body-avatar.js');
   if(request!==estimatedRevision)return;
   if(!estimatedView){
    estimatedMount.replaceChildren();
    estimatedView=module.mountEstimatedAvatar(estimatedMount,I,{
     onCorrections:()=>{if(!personal.hidden)void updatePortrait(studioMeasurements?.current());}
    });
   }
   estimatedView.show(source,window.A1PhotoProportions?.silhouette?.());
  }catch{
   if(request!==estimatedRevision)return;
   estimatedView?.clear();
   if(!estimatedView)I.setText(estimatedMount,'추정 체형 아바타를 열 수 없습니다. 사진 분석과 상품 피팅은 계속 사용할 수 있습니다.');
  }
 }
 function applyStudioFit() {
  const profile=studioMeasurements?.current()||null;
  setViewerFit();
  if(!personal||personal.hidden)return;
  profileGuidance.hidden=Boolean(profile)||!metrics;
  if(portrait)void updatePortrait(profile);
  void syncEstimatedAvatar();
  if(recommendedButton){recommendedButton.hidden=!recommendations;I.setText(recommendedButton,profile?'체형 맞춤 의류 추천 보기':'의류 추천 보기');}
  if(chatTarget)chatTarget.hidden=!conversation;
  void recommend();
 }
 function showPersonal(usePhoto, focus=false) {
  if(!personal)return;
  personal.hidden=false;
  if(usePhoto&&studioMeasurements&&!studioConsent.checked){
   studioMeasurements.setPhoto(photoProportions);
   studioConsent.checked=!studioConsent.disabled;studioMeasurements.render();
  }
  applyStudioFit();
  if(focus)reveal(quickStudio&&!quickStudio.element.hidden?quickStudio.element:personal);
 }
 function clearStudioInputs() {
  defaultPortraitRequested=false;
  quickStudio?.reset();
  estimatedRevision++;estimatedView?.clear();
  if(!estimatedView)estimatedMount?.replaceChildren();
  studioMeasurements?.clear();
  if(portrait){portrait.hidden=true;portrait.dataset.state='idle';}
  if(personal)personal.hidden=true;
  resetPortrait();
  wardrobePreferences?.clear();
  recommendations?.clear();
  conversation?.clear();
  if(chatTarget)chatTarget.hidden=true;
  avatarConditions=clothingConditions;
  avatarRequested=false;
  seenAvatarUrls.clear();
  if (recommendedButton) recommendedButton.hidden = true;
  clearReference();
 }
 async function fitting() {
  try {
   // Close the tall 3D panel before revealing the following photo controls so
   // a layout shift cannot scroll the selected 2D view out of the viewport.
   if (!workbench) {
    viewerObserver?.disconnect();
    if (window.A1FittingStudio3D) await window.A1FittingStudio3D.close();
    else { const panel = document.querySelector('#studio-3d-panel'); if (panel) panel.hidden = true; signal('a1:gltf-suspend'); }
   }
   // Reuse the same document's cropped analysis canvas. No image is copied to
   // an event, URL, storage, new window, iframe or server.
   if (window.A1StudioPhotoFitting) { if (await window.A1StudioPhotoFitting.open() === false) throw Error('missing_fitting'); }
   else if (window.A1LabNavigation) await window.A1LabNavigation.open('#lab-local-photo-fitting');
   else throw Error('missing_fitting');
   if (!document.querySelector('#lab-local-photo-fitting')) throw Error('missing_fitting');
  } catch { I.setText(status, '기존 2D 피팅을 열지 못했습니다. 다시 누르거나 사진 분석 화면의 2D 피팅 버튼을 이용하세요.'); reveal(status); }
 }
 function actions(root) {
  if (!document.querySelector('#natural-photo-reference')) {
   const note = document.createElement('aside'); note.id = 'natural-photo-reference'; note.className = 'notice'; note.hidden = true;
   root.querySelector('.workspace').before(note);
  }
  if (document.querySelector('#natural-open-photo-fitting')) return;
  const flow = document.createElement('section'); flow.className = 'natural-photo-actions';
  const next = document.createElement('button'); next.type = 'button'; next.id = 'natural-open-photo-fitting'; I.setText(next, '내 사진으로 피팅하기 · 로컬 2D'); next.addEventListener('click', fitting);
  const back = document.createElement('button'); back.type = 'button'; I.setText(back, '사진 선택·분석으로 돌아가기'); back.addEventListener('click', () => reveal(document.querySelector('#ai-studio')));
  const search = document.createElement('button'); search.type = 'button'; search.id = 'natural-open-shopping'; I.setText(search, '이 스타일을 국내 쇼핑몰에서 검색'); search.addEventListener('click', async () => {
   await fitting(); reveal(document.querySelector('#lab-photo-search') || document.querySelector('#shopping-search') || document.querySelector('#lab-searches'));
  });
  const note = document.createElement('p'); I.setText(note, '기존 사진과 권한 있는 의류 이미지를 이 페이지 안에서 사용합니다. 사진 사용 동의는 2D 화면에서 별도로 선택하세요.');
  const limits = document.createElement('p'); I.setText(limits, '3D 아바타 착장은 예시 의상입니다. 판매처 상품은 해당 상품 카드에서 원본 사진으로 2D 피팅할 수 있습니다.');
  flow.append(next,back,search,note,limits); root.querySelector('.workspace').after(flow);
  root.querySelector('#gltf-delete').addEventListener('click', () => {
   activeRequest = null; consent.checked=false; clearStudioInputs();
  });
 }
 // Shortcuts start a new, explicit shopping request. The same recommendation
 // engine, listing checks, Royal outline review and fitting consent still apply.
 function mountQuickStudio(target) {
  I.register({
   '내 아바타에 입혀 보기':'Try on my avatar',
   '반팔 티셔츠 찾기':'Find a short-sleeve T-shirt',
   '판매처 옵션':'Listed size',
   '검정 티셔츠':'Black T-shirt','파랑 티셔츠':'Blue T-shirt',
   '판매처의 예시 옵션입니다. 실제 사이즈는 상품 실측표에서 확인하세요.':'Example listing options. Check the retailer’s measurements for your size.',
   '다른 옷 검색하기':'Search for other clothes',
   '상품을 찾고 있습니다.':'Searching for the item.',
   '상품 정보를 불러오지 못했습니다. 원하는 색상을 다시 눌러 주세요.':'Could not load the item. Tap your preferred color again to retry.',
   '모델 다시 불러오기':'Reload model'
  });
  const panel=element('section'),title=element('h3','내 아바타에 입혀 보기');
  panel.id='avatar-quick-studio';title.id='avatar-quick-title';
  panel.setAttribute('aria-labelledby',title.id);panel.hidden=true;
  const preview=element('canvas'),choices=element('div'),models=element('div'),colors=element('div');
  preview.width=preview.height=1;preview.setAttribute('aria-hidden','true');
  const label=element('label'),size=element('select');
  size.id='avatar-quick-size';label.htmlFor=size.id;
  for(const value of ['XL','M']){
   const option=element('option');option.textContent=option.value=value;size.append(option);
  }
  label.append(element('span','판매처 옵션'),size);
  const switches=['male','female'].map((model,i)=>{
   const button=element('button');button.type='button';button.textContent=i?'MODEL B':'MODEL A';
   button.dataset.quickModel=model;
   button.addEventListener('click',()=>{
    if(panel.hidden||portraitSelect.value===model)return;
    portraitSelect.value=model;portraitSelect.dispatchEvent(new Event('change'));
   });
   models.append(button);
   return button;
  });
  const retry=element('button','모델 다시 불러오기');retry.type='button';
  retry.addEventListener('click',()=>portraitRetry.click());
  const feedback=element('p');feedback.setAttribute('role','status');
  const searchNotice=element('p');searchNotice.setAttribute('role','status');searchNotice.hidden=true;
  const matches=element('button','추천 후보 보기');matches.type='button';matches.hidden=true;
  matches.id='avatar-quick-matches';matches.setAttribute('aria-controls',target.id);
  let searchRevision=0,quickSearch=null;
  function hideMatches(){matches.hidden=true;}
  function cancelNotice(){
   searchRevision++;searchNotice.hidden=true;hideMatches();
  }
  function showCard(){
   if(panel.hidden||target.hidden||target.dataset.state!=='ready'||quickSearch?.conditions!==avatarConditions)return;
   const card=target.querySelector('[data-discovery-id],[data-approved-recommendation]')||target;
   card.setAttribute('tabindex','-1');card.focus({preventScroll:true});
   card.scrollIntoView({block:'start',behavior:'instant'});
  }
  matches.addEventListener('click',showCard);
  async function findShirt(color,focusCard){
   // Older exclusions from “more” must not suppress the first match.
   seenAvatarUrls.clear();
   const request=++searchRevision;
   I.setText(searchNotice,'상품을 찾고 있습니다.');searchNotice.hidden=false;
   // ask installs new conditions before awaiting the catalog. Keep their
   // identity so a later typed search (even for the same item) takes over.
   const pending=conversation.ask(color+' 반팔 티셔츠 '+size.value,{fresh:true});
   quickSearch={color,conditions:avatarConditions};
   const found=await pending;
   if(request!==searchRevision)return;
   // On mobile the conversation's error and retry button can be several
   // screens below the color picker. Keep a local recovery path in view.
   searchNotice.hidden=found||target.hidden||target.dataset.state!=='error';
   if(!searchNotice.hidden)I.setText(searchNotice,'상품 정보를 불러오지 못했습니다. 원하는 색상을 다시 눌러 주세요.');
   if(!found||panel.hidden||target.hidden||quickSearch.conditions!==avatarConditions)return;
   if(focusCard)showCard();
   else matches.hidden=!recommendations.summary().count;
  }
  size.addEventListener('change',()=>{
   cancelNotice();
   // Replace both the pending chat reply and the card without moving focus
   // away from the size and color controls.
   if(!panel.hidden&&quickSearch&&quickSearch.conditions===avatarConditions)void findShirt(quickSearch.color,false);
  });
  const searches=['검정','파랑'].map((color,i)=>{
   const item=element('button',color+' 티셔츠');
   item.type='button';item.dataset.quickColor=i?'blue':'black';
   item.setAttribute('aria-controls',target.id);
   item.addEventListener('click',event=>{
    if(!event.isTrusted||panel.hidden||!portraitResult||item.disabled)return;
    void findShirt(color,true);
   });
   colors.append(item);return item;
  });
  models.className='quick-models';colors.className='quick-colors';
  const options=element('div');options.className='quick-options';
  options.append(element('strong','반팔 티셔츠 찾기'),label);
  choices.append(models,options,colors,matches);
  const body=element('div');body.className='quick-body';body.append(preview,choices);
  const note=element('p','판매처의 예시 옵션입니다. 실제 사이즈는 상품 실측표에서 확인하세요.');
  const other=element('button','다른 옷 검색하기');
  other.className='quick-other';other.type='button';other.setAttribute('aria-controls',chatTarget.id);
  other.addEventListener('click',()=>{cancelNotice();reveal(chatTarget);});
  panel.append(title,body,searchNotice,note,feedback,retry,other);
  // The analysis canvas and full-size portrait load asynchronously. Keeping
  // the controls above them avoids a large scroll jump in mobile WebKit.
  estimatedMount.before(panel);
  function sync(){
   panel.hidden=personal.hidden||portrait.hidden||!consent.checked||!studioConsent?.checked||
    !valid(metrics)||document.querySelector('#ai-clean-canvas')?.dataset.referenceMode!=='ai';
   const ready=!panel.hidden&&portrait.dataset.state==='ready'&&portraitResult?.canvas;
   if(!ready)cancelNotice();
   for(const button of switches)button.setAttribute('aria-pressed',String(button.dataset.quickModel===portraitSelect.value));
   for(const button of searches)button.disabled=!ready;
   feedback.hidden=panel.hidden||Boolean(ready);retry.hidden=panel.hidden||portrait.dataset.state!=='error';
   feedback.textContent=feedback.hidden?'':portraitStatus.textContent;
   preview.width=preview.height=1;
   if(ready){
    preview.width=170;preview.height=256;
    preview.getContext('2d')?.drawImage(ready,0,0,170,256);
   }
  }
  return {sync,hideMatches,reset(){cancelNotice();quickSearch=null;size.value='XL';},element:panel};
 }
 function mountPersonal() {
  personal=element('section');personal.id='studio-personal-workbench';personal.hidden=true;
  const heading=element('h3','내 체형 추정과 옷 찾기');heading.id='studio-personal-workbench-title';
  personal.setAttribute('aria-labelledby',heading.id);
  profileGuidance=element('p','사진상 비율을 사용하려면 사진 분석 화면에서 동의해 주세요. 현재는 상품 조건으로 추천합니다.');
  const gallery=element('div');gallery.className='studio-personal-grid';
  portrait=element('section');portrait.id='studio-personal-model';portrait.dataset.state='idle';portrait.hidden=true;
  portraitTitle=element('h4','맞춤형 실사 스타일 모델 · 2D');portraitTitle.id='studio-personal-model-title';
  portrait.setAttribute('aria-labelledby',portraitTitle.id);
  const modelLabel=element('label','기본 인물 선택');modelLabel.htmlFor='studio-personal-model-select';
  portraitSelect=element('select');portraitSelect.id=modelLabel.htmlFor;
  for(const [value,copy] of [['male','MODEL A · 기존 스튜디오 인물'],['female','MODEL B · 기존 스튜디오 인물']]){
   const option=element('option',copy);option.value=value;portraitSelect.append(option);
  }
  portraitOutput=element('div');portraitOutput.id='studio-personal-model-output';
  portraitStatus=element('p');portraitStatus.id='studio-personal-model-status';portraitStatus.setAttribute('role','status');
  portraitRetry=element('button','맞춤 2D 모델 다시 불러오기');portraitRetry.type='button';portraitRetry.hidden=true;
  const renderPortrait=()=>void updatePortrait(studioMeasurements?.current());
  portraitRetry.addEventListener('click',renderPortrait);portraitSelect.addEventListener('change',renderPortrait);
  portrait.append(portraitTitle,modelLabel,portraitSelect,portraitOutput,portraitStatus,portraitRetry,
   element('p','기존 스튜디오 정면 이미지의 체형을 사진상 비율과 입력 치수로 보정합니다. 얼굴에는 기준 인물의 원본을 사용합니다.'));
  const manual = document.createElement('section'); manual.id = 'avatar-proportion-input';
  const manualLabel = document.createElement('label'); manualLabel.className = 'check';
  studioConsent = document.createElement('input'); studioConsent.type = 'checkbox'; studioConsent.id = 'avatar-proportion-consent';
  const manualCopy = document.createElement('span'); I.setText(manualCopy, '이 기기에서 입력 치수와 사진상 비율을 아바타에 적용합니다.');
  manualLabel.append(studioConsent,manualCopy);
  studioMeasurements = window.A1ProportionControls?.create(manual, studioConsent, applyStudioFit, {prefix:'avatar', showGuidance:false});
  if (studioMeasurements) {
   manual.prepend(element('h4','참고 모델·추천용 비율'),
    element('p','이 입력은 참고 인물·예시 3D 모델과 추천에 적용합니다. 위 추정 아바타의 모양은 그 안의 키와 부위별 치수 보정에서 조절하세요.'),manualLabel);
   studioConsent.addEventListener('change', () => {
    if(studioConsent.checked){applyStudioFit();return;}
    if(defaultPortraitRequested){studioMeasurements.clear();applyStudioFit();return;}
    revoke();
   });
  }
  const target = document.createElement('section'); target.id = 'avatar-recommendation-results';
  const wardrobeControls=element('section');
  wardrobePreferences=window.A1WardrobePreferences?.create(wardrobeControls,()=>void recommend(),{prefix:'avatar',includeMeasurements:true});
  recommendations = window.A1ProductDiscoveryView?.create(target, {requireProportionEvidence:true,includeApproved:true,cardOnly:true,pageSize:2});
  if (recommendations) {
   chatTarget=document.createElement('section');chatTarget.id='avatar-conversation';chatTarget.hidden=true;
   conversation=window.A1ShoppingConversation?.create(chatTarget,{
    prefix:'avatar',getConditions:()=>avatarConditions,getProfile:()=>studioMeasurements?.current(),
    onClarification:filters=>{
     quickStudio?.hideMatches();
     if(avatarRequested)return;
     // Keep only parsed clothing preferences while asking for a garment.
     // Clear, rejected input and the existing photo lifecycle discard them.
     avatarConditions=filters?Object.fromEntries(Object.keys(clothingConditions).map(key=>[key,filters[key]??clothingConditions[key]])):clothingConditions;
     seenAvatarUrls.clear();
    },
    search:(filters,{more=false}={})=>recommend(filters,{requested:true,more}),resultId:target.id
   });
   recommendedButton = document.createElement('button'); recommendedButton.type = 'button'; recommendedButton.id = 'avatar-recommended-clothes'; recommendedButton.hidden = true;
   recommendedButton.addEventListener('click',()=>reveal(avatarRequested?target:chatTarget));
  }
  gallery.append(portrait);
  if(studioMeasurements)gallery.append(manual);
  personal.append(heading,profileGuidance);
  if(recommendedButton)personal.append(recommendedButton);
  if(wardrobePreferences)personal.append(wardrobeControls);
  estimatedMount=element('div');estimatedMount.id='studio-estimated-avatar-mount';
  personal.append(estimatedMount,gallery);
  if(chatTarget){
   personal.append(chatTarget,target);
   if(workbench&&conversation)quickStudio=mountQuickStudio(target);
  }
  const lab=workbench?.querySelector('#main-fitting-lab');
  if(lab)lab.before(personal);
  else analyze.closest('#ai-studio').after(personal);
 }
 async function ensureViewer() {
  if (window.A1FittingStudio3D) { await window.A1FittingStudio3D.open({look:'nova'}); return document.querySelector('#gltf-proof-root'); }
  let root = document.querySelector('#gltf-proof-root');
  if (!root) {
   const template = await T.load(mainMount?'studio':'natural');
   if (!activeRequest) throw Object.assign(Error('cancelled'),{code:'CANCELLED'});
   root = document.querySelector('#gltf-proof-root');
   if (!root) {
    const view = document.importNode(template,true);
    if(mainMount){
     root=view.querySelector('#gltf-proof-root');
     if(!root)throw Object.assign(Error('viewer_template'),{code:'TEMPLATE'});
     mainMount.append(view);
    }else{
     const panel = document.createElement('section'); panel.id = 'studio-3d-panel'; panel.className = 'section'; panel.hidden = true;
     root=view; panel.append(root); document.querySelector('#ai-studio').after(panel);
    }
   }
  }
  await import('./gltf-proof.js');
  if (!activeRequest) signal('a1:gltf-suspend');
  if (!window.A1GltfProof) throw Object.assign(Error('script_missing'),{code:'SCRIPT'});
  return root;
 }
 async function open(useReference, focus=true) {
  const token = ++navigation, current = revision, target = useReference ? status : defaultStatus;
  if (!T) { I.setText(target, '연구실 실행 코드를 받지 못했습니다. 새로고침해주세요. [A1-LAB-SCRIPT]'); return; }
  T.hideFailure(target);
  if (useReference && (!consent.checked || !valid(metrics) || result.hidden)) {
   I.setText(status, '내 체형으로 3D 피팅을 하려면 분석 양식에서 동의해주세요.'); reveal(label); return;
  }
  if(personal.hidden||useReference&&!studioConsent?.checked)showPersonal(useReference);
  I.setText(target, '3D 아바타를 준비하고 있습니다.');
  activeRequest = {useReference};
  try {
   if (!pending) pending = ensureViewer().finally(() => { pending = null; });
   const root = await pending;
   if (token !== navigation || current !== revision || useReference && (!consent.checked || result.hidden)) {
    if (!activeRequest || token === navigation) signal('a1:gltf-suspend'); return;
   }
   actions(root);
   const look = root.querySelector('#gltf-look');
   const needsNatural = look.value !== 'nova' || window.A1GltfProof?.snapshot().look !== 'nova';
   // The legacy renderer/assets are preserved in their standalone page. Never
   // silently fall back to them on the primary post-analysis route.
   for (const option of [...look.options]) if (option.value !== 'nova') option.remove();
   look.value = 'nova'; if (needsNatural) look.dispatchEvent(new Event('change'));
   root.hidden = false; document.querySelector('#studio-3d-panel').hidden = false;
   setViewerFit('source');
   signal('a1:gltf-resume');
   const syncStatus = () => {
    if (root.dataset.loadState === 'ready') {
     const requested = Boolean(studioMeasurements?.current()&&(activeRequest?.useReference||!metrics));
     const applied = requested && root.dataset.bodyFit === 'applied';
     reference(applied);
     I.setText(target, applied ? '선택한 신체 비율을 반영했습니다. 상의를 바꿔 핏을 비교해보세요.'
      : requested ? '비율을 적용하지 못해 기본 3D 아바타를 표시합니다.' : '기본 3D 아바타를 표시합니다.');
    }
    else if (root.dataset.loadState === 'error') I.setText(target, '3D 모델을 표시하지 못했습니다. 3D 화면의 안내로 재시도하거나 로컬 2D 피팅을 이용하세요.');
    else if (root.dataset.loadState === 'loading') I.setText(target, '3D 아바타를 준비하고 있습니다.');
   };
   viewerObserver?.disconnect(); viewerObserver = new MutationObserver(syncStatus);
   viewerObserver.observe(root, {attributes:true,attributeFilter:['data-load-state','data-body-fit']}); syncStatus();
   if(focus)reveal(root.querySelector(workbench?'.stage':'.workspace'));
  } catch (error) { if (token === navigation && current === revision) T.failure(mainMount?'studio':'natural',target,error,() => open(useReference,focus)); }
 }
 button.addEventListener('click', () => {
  if (metrics && !result.hidden) consent.checked=true;
  open(true);
 });
 fallback.addEventListener('click', () => open(false));
 // A fictional garment has no mesh for this GLB. Keep its 2D path available,
 // but do not reinterpret it as a compatible 3D garment.
 document.addEventListener('click', event => { const link = event.target.closest('[data-avatar-garment]'); if (!link) return; event.preventDefault(); open(Boolean(consent.checked && metrics)); });
 window.A1AvatarRecommendation = Object.freeze({
  async showRecommendations() {
   if(!valid(metrics)||result.hidden)return;
   consent.checked=true;
   showPersonal(true);
   reveal(quickStudio&&!quickStudio.element.hidden?quickStudio.element:chatTarget||personal);
  }
 });
 function revoke() {
  consent.checked=false;resumePersonalizedViewer=false;revision++;
  clearStudioInputs();window.A1GltfProof?.setBodyFit(null);
  if (pending && activeRequest?.useReference) activeRequest = null;
 }
 consent.addEventListener('change', () => {
  if(consent.checked){if(valid(metrics)&&!result.hidden)showPersonal(true);return;}
  revoke();
 });
 function clear(event) {
  const replacing=event?.detail?.reason==='photo-replacement';
  resumePersonalizedViewer=replacing&&consent.checked&&(resumePersonalizedViewer||Boolean(activeRequest?.useReference));
  revision++; navigation++; activeRequest = null; metrics = photoProportions = null;
  if (!replacing) consent.checked = false;
  clearStudioInputs();
  viewerObserver?.disconnect();
  if (T) { T.hideFailure(status); T.hideFailure(defaultStatus); }
  if (window.A1FittingStudio3D) window.A1FittingStudio3D.close();
  else { const panel = document.querySelector('#studio-3d-panel'); if (panel) panel.hidden = true; }
  signal('a1:gltf-suspend');
 }
 mountPersonal();
 window.A1StudioPortrait=Object.freeze({
  fittingTarget:()=>personal.hidden||portrait.hidden||portrait.dataset.state!=='ready'?null:portraitResult?.canvas||null,
  fittingTargetPending:()=>!personal.hidden&&!portrait.hidden&&portrait.dataset.state==='loading',
  prepareDefault(){
   if(valid(metrics)||defaultPortraitRequested)return;
   defaultPortraitRequested=true;
   showPersonal(false);
  }
 });
 document.addEventListener('a1:analysis-ready', event => {
  const autoFit=consent.checked,reopen=resumePersonalizedViewer||Boolean(activeRequest?.useReference);
  clear();
  if (!valid(event.detail?.metrics)) return;
  metrics = {...event.detail.metrics};
  photoProportions = window.A1PhotoProportions?.proportions() || metrics;
  consent.checked=autoFit;
  showPersonal(autoFit,autoFit&&!reopen);
  if(autoFit&&reopen)void open(true,false);
 });
 document.addEventListener('a1:analysis-cleared', clear); window.addEventListener('pagehide', clear);
 window.addEventListener('a1:gltf-suspend', () => { navigation++; activeRequest = null; clearReference(); });
 }
 document.addEventListener('a1:public-local-ready',initialize);
 initialize();
})();
