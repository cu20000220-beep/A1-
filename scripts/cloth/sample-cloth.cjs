// Offline training input. Only small, hand-reviewed pieces of unprinted fabric
// inside the four licensed studio illustrations. No upload or file arguments.
'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const sharp=require('sharp');
const images=require('../../assets/product-images.json'), products=require('../../assets/observed-products.json');
const policy=require('../../assets/product-images.js');
const regions={
  male:[[157,349,305,478],[123,230,166,304],[299,232,339,305],[177,205,279,227]],
  female:[[165,351,296,455],[294,212,327,283],[221,219,287,242]]
};
(async()=>{
  const samples=[];
  const now=Date.now();
  for(const id of ['wikimedia-144573623-330289201','wikimedia-93069306-217722766']){
    const item=policy.fittingProduct(images,products,id,{now});
    for(const model of ['male','female']){
      const frame=policy.studioExample(item,model,{now});
      if(!frame)throw Error('No reviewed studio example');
      const input=fs.readFileSync(path.join(__dirname,'../..',frame.url));
      if(crypto.createHash('sha256').update(input).digest('hex')!==frame.sha256)throw Error('Unexpected studio example');
      const {data,info}=await sharp(input).removeAlpha().raw().toBuffer({resolveWithObject:true});
      if(info.width!==464||info.height!==1024||info.channels!==3)throw Error('Bad dimensions');
      for(const [x0,y0,x1,y1] of regions[model]){
        for(const step of [1,2,3,4]){
          for(let y=y0;y+15*step<y1;y+=3)for(let x=x0;x+15*step<x1;x+=3){
            const patch=Buffer.alloc(256);
            for(let j=0;j<16;j++)for(let i=0;i<16;i++){
              const p=((y+j*step)*464+x+i*step)*3;
              patch[16*j+i]=Math.round(.21*data[p]+.72*data[p+1]+.07*data[p+2]);
            }
            samples.push(patch);
          }
        }
      }
    }
  }
  process.stdout.write(Buffer.concat(samples));
})().catch(err=>{console.error(err);process.exitCode=1;});
