import {paintCrop} from './livery.js';
export const art={};
const cropped=new Map();
export async function loadArt(names,onProgress=()=>{}){
 let completed=0;await Promise.all(names.map(async name=>{
  const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Unable to load '+name));image.src=`assets/${name}.png`;});art[name]=image;
  if(['infantry','vehicles','structures','weapons','terrain','enemies','infantry-rig','fortifications','loot','infantry-deaths','enemy-reinforcements','siege-effects','front-specialists','specialist-effects','patrol','helicopter-crew'].includes(name)){const r=await fetch(`assets/${name}.bounds.json`);if(!r.ok)throw new Error('Missing sprite map: '+name);art[name+'Bounds']=await r.json();}
  onProgress(++completed,names.length);
 }));return art;
}
export function frameFor(name,index=0,row=0){const meta=art[name+'Bounds'];if(!meta)return null;const columns=meta.columns||4;return meta.frames?.[name==='infantry'?row:Math.floor(index/columns)]?.[name==='infantry'?index:index%columns];}
export function rectFor(name,index=0,row=0){const im=art[name];if(!im)return null;const frame=frameFor(name,index,row);if(frame)return frame.bounds;const columns=name==='infantry'?8:name==='weapons'?6:4,rows=name==='structures'?2:4,col=name==='infantry'?index:index%columns,r=name==='infantry'?row:Math.floor(index/columns);return[col*im.width/columns,r*im.height/rows,(col+1)*im.width/columns,(r+1)*im.height/rows];}
export function cropSprite(name,index=0,row=0,paint=''){
 if(paint==='field'||paint==='issue')paint='';
 const key=`${name}/${index}/${row}/${paint}`;if(cropped.has(key))return cropped.get(key);const im=art[name],r=rectFor(name,index,row);if(!im||!r)return null;
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(r[2]-r[0]);canvas.height=Math.ceil(r[3]-r[1]);const c=canvas.getContext('2d'),f=frameFor(name,index,row);
 if(f?.needsMask&&f.maskRuns?.length){c.beginPath();for(const [y,x0,x1]of f.maskRuns)c.rect(x0,y,x1-x0,1);c.clip();}
 c.drawImage(im,r[0],r[1],r[2]-r[0],r[3]-r[1],0,0,canvas.width,canvas.height);
 if(paint)paintCrop(c,name,paint,index,row);
 cropped.set(key,canvas);return canvas;
}
// Filtering an articulated actor on the main canvas creates a temporary
// layer for every arm, leg and joint. Shade each *source* once and reuse
// the small transparent bitmap across actors, animations and checkpoints.
const tones=new WeakMap();
export function shade(image,brightness,saturation=1){
 if(!image||brightness===1&&saturation===1)return image;
 let list=tones.get(image);
 if(!list){list=new Map();tones.set(image,list);}
 const key=brightness+'/'+saturation;
 if(list.has(key))return list.get(key);
 const layer=document.createElement('canvas');
 layer.width=image.width;layer.height=image.height;
 const c=layer.getContext('2d');
 if('filter' in c){
  c.filter='brightness('+brightness+') saturate('+saturation+')';
  c.drawImage(image,0,0);
 }else{
  c.drawImage(image,0,0);c.globalCompositeOperation='source-atop';
  c.globalAlpha=1-brightness;c.fillStyle='#121516';c.fillRect(0,0,layer.width,layer.height);
 }
 list.set(key,layer);return layer;
}

// Match the four damage decals. Never cache a separate image per hit.
export function scorched(image,damage){
 const step=Math.min(4,Math.max(0,Math.round(damage*4)));
 return shade(image,1-.105*step,1-.125*step);
}
export function drawCell(ctx,sprite,x,y,w,h,flip=false,alpha=1){
 if(!sprite)return;
 ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;
 ctx.drawImage(sprite,-w/2,-h,w,h);ctx.restore();
}
export function drawSprite(ctx,name,index,x,y,w,h,flip=false,row=0,alpha=1,paint=''){
 drawCell(ctx,cropSprite(name,index,row,paint),x,y,w,h,flip,alpha);
}
export function spriteURL(name,index,row=0,paint=''){return cropSprite(name,index,row,paint)?.toDataURL()||'';}
export function drawMenu(ctx,t=0,look={}){
 if(!art.mission1)return;ctx.drawImage(art.mission1,0,0,1024,768);ctx.save();const shade=ctx.createLinearGradient(0,0,1024,0);shade.addColorStop(0,'#101c15cc');shade.addColorStop(1,'#101c1510');ctx.fillStyle=shade;ctx.fillRect(0,0,1024,768);
 drawSprite(ctx,'infantry',0,818,770,281,466,true,0,1,look.outfit);drawSprite(ctx,'infantry',0,992,755,216,348,true,1,1,look.outfit);if(art.weapons){drawSprite(ctx,'weapons',15,710,555,220,90,true,0,1,look.finish);drawSprite(ctx,'weapons',7,920,593,153,52,true,0,1,look.finish);}
 for(let i=0;i<24;i++){ctx.fillStyle=`rgba(255,217,115,${.12+Math.sin(t+i)*.08})`;ctx.beginPath();ctx.arc((i*137+t*9)%1100,768-((i*87+t*20)%800),i%3+1,0,Math.PI*2);ctx.fill();}ctx.restore();
}
