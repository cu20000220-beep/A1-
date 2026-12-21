'use strict';

const regions = {
 shoulders:['어깨 너비','Shoulder width',.23,.12,.36,15,90],
 chest:['가슴 너비','Chest width',.19,.10,.34,12,85],
 waist:['허리 너비','Waist width',.16,.08,.34,10,85],
 hips:['골반 너비','Hip width',.20,.10,.36,12,92],
 arm:['위팔 너비','Upper arm width',.04,.02,.085,3,22],
 thigh:['한쪽 허벅지 너비','One thigh width',.095,.045,.16,6,42],
 calf:['한쪽 종아리 너비','One calf width',.065,.025,.12,4,32],
 torso:['어깨부터 골반까지 길이','Shoulder-to-hip length',.28,.17,.43,20,110],
 legs:['골반부터 발목까지 길이','Hip-to-ankle length',.47,.32,.62,35,155],
 arms:['어깨부터 손목까지 길이','Shoulder-to-wrist length',.33,.22,.47,25,110]
};
const sideRegions=['shoulders','chest','waist','hips','thigh','calf'];
const depthDefaults={shoulders:.115,chest:.135,waist:.107,hips:.129,thigh:.095,calf:.065};
const sideBounds={shoulders:[.04,.27],chest:[.055,.30],waist:[.045,.30],hips:[.055,.32],thigh:[.035,.20],calf:[.025,.15]};
const finite=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

function observedLengths(points) {
 const p=points||[];
 const visible=(index,minimum=.5)=>{
  const point=p[index];
  return point&&[point.x,point.y,point.visibility].every(Number.isFinite)&&point.visibility>=minimum;
 };
 if(![0,1,2,3,6,7].every(i=>visible(i)))return {};
 const shoulder=midpoint(p[0],p[1]), hip=midpoint(p[2],p[3]), ankle=midpoint(p[6],p[7]);
 // Match silhouetteWidths in ai-studio.js. This is a common approximate
 // normalization basis, not a measurement of the person's height.
 const standingHeight=(ankle.y-shoulder.y)*1.18;
 if(standingHeight<=1)return {};
 const lengths={
  torso:(hip.y-shoulder.y)/standingHeight,
  legs:(ankle.y-hip.y)/standingHeight,
  shoulders:Math.abs(p[0].x-p[1].x)/standingHeight
 };
 if([8,9,10,11].every(i=>visible(i,.65))){
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const armLengths=[0,1].map(i=>dist(p[i],p[i+8])+dist(p[i+8],p[i+10]));
  if(Math.min(...armLengths)>=Math.max(...armLengths)*.82)lengths.arms=(armLengths[0]+armLengths[1])/2/standingHeight;
 }
 return lengths;
}

export function shapeFrom({height, corrections={}, outline={}, points, depth}={}) {
 const hasHeight=finite(height,80,260);
 const joints=observedLengths(points);
 const front={};
 for(const [key,[,,fallback,lo,hi,minimum,maximum]] of Object.entries(regions)){
  const direct=hasHeight&&finite(corrections?.[key],minimum,maximum)?corrections[key]/height:NaN;
  const observed=outline?.[key];
  front[key]=finite(direct,lo,hi)?{value:direct,source:'entered'}:
   finite(observed,lo,hi)?{value:observed,source:'front'}:
   finite(joints[key],lo,hi)?{value:joints[key],source:'joints'}:
   {value:fallback,source:'estimate'};
 }
 const side={};
 if(depth){
  for(const key of sideRegions){
   const [lo,hi]=sideBounds[key];
   side[key]=finite(depth[key],lo,hi)?{value:depth[key],source:'side'}:{value:depthDefaults[key],source:'estimate'};
  }
 }
 return {height:hasHeight?height:null,front,side};
}

const erase=canvas=>{if(canvas)canvas.width=canvas.height=1;};
const canvasFor=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function copyPhoto(source){
 const scale=Math.min(1,320/Math.max(source.width,source.height));
 const canvas=canvasFor(Math.max(1,Math.round(source.width*scale)),Math.max(1,Math.round(source.height*scale)));
 canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
 return canvas;
}

function sideOutline(canvas) {
 const {width:w,height:h}=canvas;
 if(w<24||h<60)return null;
 const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
 const color=(x,y)=>4*(y*w+x);
 const distance=(a,b)=>Math.max(Math.abs(pixels[a]-pixels[b]),Math.abs(pixels[a+1]-pixels[b+1]),Math.abs(pixels[a+2]-pixels[b+2]));
 const background=color(2,2);
 for(let i=0;i<=12;i++){
  const x=Math.round(2+i*(w-5)/12),y=Math.round(2+i*(h-5)/12);
  if([color(x,2),color(x,h-3),color(2,y),color(w-3,y)].some(k=>pixels[k+3]<245||distance(k,background)>27))return null;
 }
 // A single connected, contrasting subject on a plain background. This is
 // a garment/body boundary approximation, not side-pose or skin segmentation.
 const mask=new Uint8Array(w*h), queue=new Int32Array(w*h);
 for(let i=0;i<mask.length;i++)mask[i]=pixels[i*4+3]>=245&&distance(i*4,background)>36?1:0;
 let largest=[];
 for(let i=0;i<mask.length;i++){
  if(!mask[i])continue;
  let end=1;
  queue[0]=i;mask[i]=0;
  for(let j=0;j<end;j++){
   const k=queue[j],x=k%w;
   for(const next of [x>0?k-1:-1,x+1<w?k+1:-1,k-w,k+w]){
    if(mask[next]){mask[next]=0;queue[end++]=next;}
   }
  }
  if(end>largest.length)largest=queue.slice(0,end);
 }
 if(largest.length<w*h*.045||largest.length>w*h*.48)return null;
 const left=new Int32Array(h).fill(w),right=new Int32Array(h).fill(-1),counts=new Int32Array(h);
 let top=h,bottom=0;
 for(const i of largest){
  const x=i%w,y=Math.floor(i/w);
  left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);counts[y]++;
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 const span=bottom-top+1;
 if(top<4||bottom>h-5||span<h*.66)return null;
 const depth={};
 for(const [key,band] of Object.entries({shoulders:.23,chest:.31,waist:.43,hips:.53,thigh:.65,calf:.81})){
  const samples=[];
  for(let offset=-3;offset<=3;offset++){
   const y=Math.round(top+span*band)+offset, width=right[y]-left[y]+1;
   if(left[y]>=3&&right[y]<w-3&&width>2&&counts[y]>=width*.86)samples.push(width/span);
  }
  if(samples.length<5)continue;
  samples.sort((a,b)=>a-b);
  const median=samples[Math.floor(samples.length/2)];
  if(samples.at(-1)-samples[0]<=median*.30&&finite(median,...sideBounds[key]))depth[key]=median;
 }
 if(!['chest','waist','hips'].every(key=>depth[key]))return null;
 // Crop at the chest: this view never retains the decoded side face.
 const crop=Math.ceil(top+span*.30);
 const preview=canvasFor(w,h-crop);
 preview.getContext('2d').drawImage(canvas,0,crop,w,h-crop,0,0,w,h-crop);
 return {depth,preview};
}

async function readSide(file,signal){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('side_file');
 const url=URL.createObjectURL(file), image=new Image();
 let timer, raster, cancel;
 try{
  await new Promise((resolve,reject)=>{
   cancel=()=>reject(Error('side_cancelled'));
   if(signal.aborted){cancel();return;}
   signal.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>reject(Error('side_decode')),10000);
   image.onload=resolve;image.onerror=()=>reject(Error('side_decode'));image.src=url;
  });
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>30000000)throw Error('side_size');
  raster=copyPhoto(image);
  return sideOutline(raster);
 }finally{
  signal.removeEventListener('abort',cancel);clearTimeout(timer);image.onload=image.onerror=null;image.removeAttribute('src');URL.revokeObjectURL(url);
  erase(raster);
 }
}

function bodyContours(shape,view){
 const v=key=>(view==='side'?shape.side[key]:shape.front[key])?.value;
 const torso=shape.front.torso.value,legs=shape.front.legs.value;
 const hip=torso, knee=hip+legs*.53, ankle=hip+legs, wrist=shape.front.arms.value;
 const w=key=>v(key)/2, paths=[];
 const figure=(points,dark=false)=>paths.push({points,dark});
 function limb(cx,upperY,lowerY,a,b,d,offset=0){
  const middle=(upperY+lowerY)/2;
  figure([[cx-a,upperY],[cx+a,upperY],[cx+offset*.55+b,middle],[cx+offset+d,lowerY],
   [cx+offset-d,lowerY],[cx+offset*.55-b,middle]],true);
 }
 if(view==='front'){
  for(const side of [-1,1]){
   const arm=side*(w('shoulders')*.94+w('arm')*.48);
   limb(arm,.012,wrist,w('arm'),w('arm')*.82,w('arm')*.40,side*.012);
   limb(side*w('hips')*.47,hip-.022,ankle,w('thigh'),w('calf')*.93,w('calf')*.55,side*.007);
  }
 }else{
  limb(-.015,hip-.02,ankle-.002,w('thigh')*.94,w('calf'),w('calf')*.53,-.01);
  limb(.007,hip-.02,ankle,w('thigh'),w('calf'),w('calf')*.53,.012);
 }
 const bands=[['shoulders',0],['chest',torso*.28],['waist',torso*.66],['hips',hip-.012]];
 const origin=key=>view==='side'?({shoulders:-.01,chest:0,waist:-.01,hips:-.012}[key]):0;
 figure([[-.022,-.03],[.022,-.03],
  ...bands.map(([key,at])=>[origin(key)+w(key),at]),[w('hips')*.6,hip+.03],
  [-w('hips')*.6,hip+.03],...bands.slice().reverse().map(([key,at])=>[origin(key)-w(key),at])]);
 if(view==='side'){
  const arm=shape.front.arm.value/2;
  limb(-.012,.027,wrist,arm*.76,arm*.65,arm*.39,.02);
 }
 return {paths,guides:[0,hip,knee,ankle]};
}

// Both silhouettes share one scale and shoulder origin. Bounds include all
// limbs and both sets of curves, including accepted extreme manual widths.
export function avatarDrawing(shape,view='front',before=null){
 if(!['front','side'].includes(view))throw new RangeError('avatar_view_invalid');
 if(view==='side'&&[shape,...(before?[before]:[])].some(item=>
  !sideRegions.every(key=>finite(item.side?.[key]?.value,...sideBounds[key]))))throw new RangeError('avatar_side_unavailable');
 const current=bodyContours(shape,view), original=before?bodyContours(before,view):null;
 const points=[...current.paths,...(original?.paths||[])].flatMap(path=>path.points);
 const left=Math.min(...points.map(p=>p[0])),right=Math.max(...points.map(p=>p[0]));
 const top=Math.min(...points.map(p=>p[1])),bottom=Math.max(...points.map(p=>p[1]));
 const scale=Math.min(240/(right-left),340/(bottom-top));
 const x=140-(left+right)*scale/2,y=190-(top+bottom)*scale/2;
 const mapped=paths=>paths.map(path=>({...path,points:path.points.map(([a,b])=>[x+a*scale,y+b*scale])}));
 return {width:280,height:380,scale,current:mapped(current.paths),before:mapped(original?.paths||[]),guides:current.guides.map(at=>y+at*scale)};
}

function drawBody(shape,view,before=null){
 const drawing=avatarDrawing(shape,view,before);
 const canvas=canvasFor(drawing.width,drawing.height),c=canvas.getContext('2d');
 const colors={shadow:'#6b848c',neutral:'#a6b9bc',light:'#c4d0cd',outline:'#4d6771'};
 c.fillStyle='#f3f6f5';c.fillRect(0,0,drawing.width,drawing.height);
 c.strokeStyle='#d7e2e0';c.lineWidth=1;
 for(const line of drawing.guides){
  c.beginPath();c.moveTo(16,line);c.lineTo(drawing.width-16,line);c.stroke();
 }
 function figure({points,dark},comparison=false){
  if(comparison){c.strokeStyle='#8d512d';c.lineWidth=1.7;c.setLineDash([5,4]);}
  else{
   const gradient=c.createLinearGradient(80,0,200,0);
   gradient.addColorStop(0,colors.shadow);gradient.addColorStop(.46,dark?colors.neutral:colors.light);gradient.addColorStop(1,colors.shadow);
   c.fillStyle=gradient;c.strokeStyle=colors.outline;c.lineWidth=1.2;c.setLineDash([]);
  }
  c.beginPath();c.moveTo((points[0][0]+points.at(-1)[0])/2,(points[0][1]+points.at(-1)[1])/2);
  for(let i=0;i<points.length;i++){
   const [a,b]=points[i],[d,e]=points[(i+1)%points.length];
   c.quadraticCurveTo(a,b,(a+d)/2,(b+e)/2);
  }
  c.closePath();if(!comparison)c.fill();c.stroke();
 }
 for(const path of drawing.current)figure(path);
 for(const path of drawing.before)figure(path,true);
 c.setLineDash([]);
 return canvas;
}

export function mountEstimatedAvatar(target,I,{onWaistChange=()=>{},onCorrections=onWaistChange}={}){
 const strings={
  '추정 체형 아바타 · 2D':'Estimated body avatar · 2D',
  '정면 사진의 관절 위치와 확인 가능한 옷 윤곽에서 추정합니다. 피부 경계나 실측을 알 수 없으며 체형 스캔 결과가 아닙니다.':'Uses front-photo joint positions and visible clothing outlines where available. This is a body-shape estimate, not a scan or measurement of the body under clothing.',
  '사진과 치수는 이 페이지 메모리에서만 사용합니다. 사진 교체·삭제 시 아바타와 측면 사진을 함께 지웁니다.':'Photos and measurements stay in memory on this page. Replacing or removing the front photo clears the avatar and side photo.',
  '정면 사진 · 얼굴 제외':'Front photo · face excluded',
  '정면 추정 아바타':'Estimated avatar · front',
  '정면 기준: 사진 관찰 {observed}곳 · 직접 입력 {entered}곳 · 기본 추정 {estimated}곳':'Front: {observed} photo observations · {entered} entered values · {estimated} default estimates',
  '입력 전 윤곽과 겹쳐 보기':'Compare with the outline before corrections',
  '채워진 윤곽: 현재 보정':'Filled outline: current corrections',
  '점선 윤곽: 입력 전':'Dashed outline: before corrections',
  '두 윤곽은 같은 축척입니다. 사진에서 확인되지 않은 부위에는 기본 비율이 포함됩니다.':'Both outlines use the same scale. Unobserved regions include default proportions.',
  '비율(%)은 사진에서 환산한 키 대비 값입니다. 키를 입력해도 사진의 추정값이 실측값으로 바뀌지는 않습니다.':'Percentages are relative to the photo-derived height estimate. Entering height does not turn photo estimates into measured dimensions.',
  '측면 사진 · 가슴 아래':'Side photo · below the chest',
  '측면 추정 아바타':'Estimated avatar · side',
  '측면 사진 없음 · 깊이는 추정하지 않았습니다.':'No side photo · depth has not been estimated.',
  '측면 사진 · 선택':'Side photo · optional',
  '단색 배경에서 몸 전체가 보이는 옆모습을 선택하세요. 사진의 실제 촬영 방향은 자동으로 판단하지 않습니다.':'Choose a full-body side photo against a plain, contrasting background. The camera angle is not detected automatically.',
  '측면 옷 윤곽을 적용했습니다. 실제 몸의 깊이나 둘레를 측정하지 않습니다.':'Applied a side clothing-outline estimate. This does not measure body depth or circumference.',
  '측면 윤곽을 확인할 수 없습니다. 배경과 옷 색이 대비되는 전신 옆모습을 사용하세요.':'The side outline could not be verified. Use a full-body side photo with clothing that contrasts with the background.',
  '측면 사진을 확인하는 중입니다.':'Checking the side photo.',
  '측면 사진 지우기':'Remove side photo',
  '키와 부위별 치수 보정':'Height and regional corrections',
  '정면의 너비와 길이를 보정하면 MODEL A/B에도 반영됩니다. 직접 입력한 부위는 사진 추정값보다 우선하며, 자연스러운 형태를 위해 변화 폭을 제한합니다.':'Front width and length corrections also adjust MODEL A/B. Entered values take priority over photo estimates. Adjustments are limited to preserve a natural shape.',
  '키를 입력하면 알고 있는 부위의 가로 너비와 길이를 cm로 직접 입력할 수 있습니다.':'Enter height to use any known straight widths or lengths in cm.',
  '키 (cm)':'Height (cm)',
  '치수 적용':'Apply corrections',
  '치수 지우기':'Clear corrections',
  '입력값이 키와 부위별 지원 범위에 맞는지 확인하세요.':'Check the entered height and the supported range for each region.',
  '부위별 치수를 적용하려면 키를 먼저 입력하세요.':'Enter height before applying regional measurements.',
  '적용한 관찰·치수·추정 기준':'Sources of applied observations, measurements and estimates',
  '정면 관절 위치 기반 추정':'Estimated from front joint positions',
  '정면 옷 윤곽 기반 추정':'Estimated from front clothing outline',
  '측면 옷 윤곽 기반 추정':'Estimated from side clothing outline',
  '직접 입력':'Entered',
  '기본 비율 추정':'Estimated using default proportions',
  '키 미입력 · cm 기준 없음':'Height not entered · no cm scale',
  '측면 깊이':'Side depth',
  ...Object.fromEntries(Object.values(regions).map(([ko,en])=>[ko,en]))
 };
 I.register(strings);
 const text=(tag,copy)=>{const el=document.createElement(tag);if(copy)I.setText(el,copy);return el;};
 const panel=text('section');panel.id='studio-estimated-avatar';panel.hidden=true;
 const heading=text('h4','추정 체형 아바타 · 2D');heading.id='studio-estimated-avatar-title';
 panel.setAttribute('aria-labelledby',heading.id);
 const coverage=text('p');coverage.id='studio-estimated-avatar-sources';coverage.className='studio-avatar-source-summary';
 const compareLabel=text('label');compareLabel.className='studio-avatar-compare';compareLabel.hidden=true;
 const compare=text('input');compare.type='checkbox';compare.id='avatar-compare-corrections';
 compareLabel.append(compare,text('span','입력 전 윤곽과 겹쳐 보기'));
 const legend=text('div');legend.className='studio-avatar-legend';legend.hidden=true;
 const currentKey=text('span','채워진 윤곽: 현재 보정');currentKey.className='studio-avatar-current-key';
 const beforeKey=text('span','점선 윤곽: 입력 전');beforeKey.className='studio-avatar-before-key';
 legend.append(currentKey,beforeKey,text('p','두 윤곽은 같은 축척입니다. 사진에서 확인되지 않은 부위에는 기본 비율이 포함됩니다.'));
 const grids=text('div');grids.className='studio-estimated-avatar-views';
 const absent=text('p','측면 사진 없음 · 깊이는 추정하지 않았습니다.');
 const sideLabel=text('label','측면 사진 · 선택');
 const sideInput=text('input');sideInput.type='file';sideInput.accept='image/jpeg,image/png,image/webp';sideInput.id='avatar-side-photo';
 sideLabel.htmlFor=sideInput.id;
 const sideClear=text('button','측면 사진 지우기');sideClear.type='button';sideClear.disabled=true;
 const sideStatus=text('p');sideStatus.setAttribute('role','status');
 const correctionDetails=text('details');
 const fieldset=text('fieldset');fieldset.className='shopping-proportion-fields';
 const controls=new Map();
 function addField(key,label,min,max){
  const wrap=text('label'), labelText=text('span',label), input=text('input');
  input.type='number';input.inputMode='decimal';input.min=String(min);input.max=String(max);input.step='0.1';input.autocomplete='off';
  input.dataset.avatarCorrection=key;input.id='avatar-correction-'+key;
  input.setAttribute('aria-describedby','avatar-correction-status');
  controls.set(key,input);wrap.append(labelText,input);fieldset.append(wrap);
 }
 addField('height','키 (cm)',80,260);
 for(const [key,[ko,en,,,,min,max]] of Object.entries(regions)){
  I.register({[ko+' (cm)']:en+' (cm)'});
  addField(key,ko+' (cm)',min,max);
 }
 const apply=text('button','치수 적용');apply.type='button';
 const reset=text('button','치수 지우기');reset.type='button';
 const status=text('p');status.id='avatar-correction-status';status.setAttribute('role','status');
 correctionDetails.append(text('summary','키와 부위별 치수 보정'),
  text('p','키를 입력하면 알고 있는 부위의 가로 너비와 길이를 cm로 직접 입력할 수 있습니다.'),
  text('p','정면의 너비와 길이를 보정하면 MODEL A/B에도 반영됩니다. 직접 입력한 부위는 사진 추정값보다 우선하며, 자연스러운 형태를 위해 변화 폭을 제한합니다.'),
  fieldset,apply,reset,status);
 const evidence=text('details'),facts=text('dl');
 evidence.append(text('summary','적용한 관찰·치수·추정 기준'),
  text('p','비율(%)은 사진에서 환산한 키 대비 값입니다. 키를 입력해도 사진의 추정값이 실측값으로 바뀌지는 않습니다.'),facts);
 panel.append(heading,text('p','정면 사진의 관절 위치와 확인 가능한 옷 윤곽에서 추정합니다. 피부 경계나 실측을 알 수 없으며 체형 스캔 결과가 아닙니다.'),
  coverage,compareLabel,legend,grids,absent,sideLabel,sideInput,sideClear,sideStatus,
  text('p','단색 배경에서 몸 전체가 보이는 옆모습을 선택하세요. 사진의 실제 촬영 방향은 자동으로 판단하지 않습니다.'),
  correctionDetails,evidence,text('p','사진과 치수는 이 페이지 메모리에서만 사용합니다. 사진 교체·삭제 시 아바타와 측면 사진을 함께 지웁니다.'));
 target.append(panel);

 let frontSource,sourcePoints,sourceOutline,sourceStamp,front,side,points,outline,height,sideRequest,corrections={};
 const usedCanvas=[];
 const provenance={joints:'정면 관절 위치 기반 추정',front:'정면 옷 윤곽 기반 추정',side:'측면 옷 윤곽 기반 추정',entered:'직접 입력',estimate:'기본 비율 추정'};
 function removeViews(){
  for(const canvas of usedCanvas.splice(0))erase(canvas);
  grids.replaceChildren();facts.replaceChildren();
 }
 function draw(){
  removeViews();
  if(!front)return;
  const shape=shapeFrom({height,corrections,outline,points,depth:side?.depth});
  const before=shapeFrom({height,outline,points,depth:side?.depth});
  const changed=Object.keys(shape.front).some(key=>Math.abs(shape.front[key].value-before.front[key].value)>1e-8);
  compareLabel.hidden=!changed;
  if(!changed)compare.checked=false;
  legend.hidden=!compare.checked;
  const counts={observed:0,entered:0,estimated:0};
  for(const {source} of Object.values(shape.front))counts[source==='entered'?'entered':source==='estimate'?'estimated':'observed']++;
  I.setText(coverage,'정면 기준: 사진 관찰 {observed}곳 · 직접 입력 {entered}곳 · 기본 추정 {estimated}곳',counts);
  const display=(canvas,label)=>{
   const figure=text('figure'), caption=text('figcaption',label);
   const id='avatar-view-'+grids.children.length;
   caption.id=id;canvas.setAttribute('role','img');canvas.setAttribute('aria-labelledby',id);
   figure.append(caption,canvas);grids.append(figure);
  };
  display(front,'정면 사진 · 얼굴 제외');
  const rendered=drawBody(shape,'front',compare.checked?before:null);usedCanvas.push(rendered);display(rendered,'정면 추정 아바타');
  absent.hidden=Boolean(side);
  if(side){
   display(side.preview,'측면 사진 · 가슴 아래');
   const renderedSide=drawBody(shape,'side',compare.checked?before:null);usedCanvas.push(renderedSide);display(renderedSide,'측면 추정 아바타');
  }
  const number=(value,options={})=>new Intl.NumberFormat(I.locale,options).format(value);
  function fact(name,info,key){
   const dt=text('dt',name),dd=text('dd');
   if(key)dt.dataset.avatarRegion=key;
   const source=text('span',provenance[info.source]);
   const measurement=info.source==='entered'?number(corrections[key],{maximumFractionDigits:1})+' cm':
    number(info.value,{style:'percent',maximumFractionDigits:1});
   dd.append(measurement+' · ',source);facts.append(dt,dd);
  }
  if(shape.height){
   const dd=text('dd'); dd.append(number(shape.height,{maximumFractionDigits:1})+' cm · ',text('span','직접 입력'));
   facts.append(text('dt','키 (cm)'),dd);
  }else facts.append(text('dt','키 (cm)'),text('dd','키 미입력 · cm 기준 없음'));
  for(const [key,info] of Object.entries(shape.front))fact(regions[key][0],info,key);
  for(const [key,info] of Object.entries(shape.side)){
   const dt=text('dt');dt.append(text('span','측면 깊이'),' · ',text('span',regions[key][0]));
   const dd=text('dd');dd.append(number(info.value,{style:'percent',maximumFractionDigits:1})+' · ',text('span',provenance[info.source]));
   facts.append(dt,dd);
  }
 }
 function removeSide(){
  sideRequest?.abort();sideRequest=null;erase(side?.preview);side=null;sideInput.value='';sideClear.disabled=true;
  I.setText(sideStatus,'');
 }
 function clear(){
  removeSide();erase(front);front=frontSource=sourcePoints=sourceOutline=sourceStamp=points=outline=null;height=null;corrections={};
  for(const input of controls.values()){input.value='';input.removeAttribute('aria-invalid');}
  compare.checked=false;compareLabel.hidden=legend.hidden=true;I.setText(coverage,'');
  I.setText(status,'');panel.hidden=true;removeViews();
 }
 compare.addEventListener('change',draw);
 sideClear.addEventListener('click',()=>{removeSide();draw();});
 sideInput.addEventListener('change',async()=>{
  const file=sideInput.files?.[0];
  if(!file||!front)return;
  removeSide();draw();
  const request=new AbortController();sideRequest=request;sideClear.disabled=false;
  I.setText(sideStatus,'측면 사진을 확인하는 중입니다.');
  let result;
  try{result=await readSide(file,request.signal);}catch{}
  if(sideRequest!==request||!front){erase(result?.preview);return;}
  sideRequest=null;side=result;
  sideClear.disabled=!side;
  I.setText(sideStatus,side?'측면 옷 윤곽을 적용했습니다. 실제 몸의 깊이나 둘레를 측정하지 않습니다.':
   '측면 윤곽을 확인할 수 없습니다. 배경과 옷 색이 대비되는 전신 옆모습을 사용하세요.');
  draw();
 });
 apply.addEventListener('click',()=>{
  const values={};
  for(const input of controls.values())input.removeAttribute('aria-invalid');
  const invalid=(input,message='입력값이 키와 부위별 지원 범위에 맞는지 확인하세요.')=>{
   input.setAttribute('aria-invalid','true');I.setText(status,message);input.focus();
  };
  for(const [key,input] of controls){
   if(!input.validity.valid){invalid(input);return;}
   if(input.value!=='')values[key]=input.valueAsNumber;
  }
  const {height:nextHeight,...next}=values;
  if(Object.keys(next).length&&!finite(nextHeight,80,260)){
   invalid(controls.get('height'),'부위별 치수를 적용하려면 키를 먼저 입력하세요.');return;
  }
  for(const [key,value] of Object.entries(next)){
   if(!finite(value/nextHeight,regions[key][3],regions[key][4])){invalid(controls.get(key));return;}
  }
  height=nextHeight;corrections=next;I.setText(status,'');draw();onCorrections();
 });
 reset.addEventListener('click',()=>{
  for(const input of controls.values()){input.value='';input.removeAttribute('aria-invalid');}
  height=null;corrections={};compare.checked=false;I.setText(status,'');draw();onCorrections();
 });
 document.addEventListener('a1:language-changed',draw);
 return Object.freeze({
  // Only confirmed corrections, normalized by the entered height. No photo,
  // centimeter inputs, side depths or default body values cross this boundary.
  enteredFrontRatios(){
   const result={};
   if(front&&height)for(const [key,value] of Object.entries(corrections))result[key]=value/height;
   return Object.freeze(result);
  },
  frontWaistRatio(){
   const ratio=corrections.waist/height;
   return front&&finite(ratio,regions.waist[3],regions.waist[4])?ratio:null;
  },
  show(source,widths){
   if(!source||!Number.isFinite(source.width)||!Number.isFinite(source.height)||source.width<=1||source.height<=1||source.dataset?.referenceMode!=='ai'){clear();return;}
   const incomingPoints=Array.isArray(source.fittingLandmarks)?source.fittingLandmarks:null;
   const nextPoints=incomingPoints?.map(point=>point?{x:point.x,y:point.y,visibility:point.visibility}:null);
   const nextOutline=Object.fromEntries(Object.keys(regions).map(key=>[key,widths?.[key]]));
   const stamp=JSON.stringify([source.width,source.height,nextPoints,nextOutline]);
   // ai-clean-canvas is reused by reanalysis. A new analysis must replace the
   // copied pixels, observations and previous manual/side-photo corrections.
   if(frontSource===source&&sourcePoints===incomingPoints&&sourceOutline===widths&&sourceStamp===stamp)return;
   clear();frontSource=source;sourcePoints=incomingPoints;sourceOutline=widths;sourceStamp=stamp;
   front=copyPhoto(source);points=nextPoints;outline=nextOutline;
   panel.hidden=false;draw();
  },
  clear,
  destroy(){clear();document.removeEventListener('a1:language-changed',draw);panel.remove();}
 });
}
