import {drawSprite} from './assets.js';
import {light,shard,iceBurst} from './element-art.js';
import {COUNTERS,sapperPack,counterHint} from './counters.js';

export function vulnerability(r,g,e){
 const c=r.ctx;
 if(e.cryoLock>g.time){
  c.save();c.globalAlpha=Math.min(1,(e.cryoLock-g.time)*3);
  drawSprite(c,'specialist-effects',4,e.x,e.y,Math.max(45,e.w*.83),e.h*.55);
  light(c,e.x,e.y-e.h*.28,e.h*.82,'#6fdfff',.4);
  for(let i=0;i<4;i++)shard(c,e.x+(i-1.5)*e.w*.18,e.y-15,(i-1.5)*.3,8,23+i*2,i);
  c.restore();
 }
 const pack=sapperPack(e);
 if(pack){
  const {x,y}=pack;
  if(!e.planting)drawSprite(c,'enemy-reinforcements',22,x,y+10,26,20,e.facing<0);
  light(c,x,y,18,'#ff4615',.69);
  c.save();c.strokeStyle='#fff09b';c.lineWidth=1.8;
  for(const d of [0,Math.PI]){c.beginPath();c.arc(x,y,13,d-.77,d+.77);c.stroke();}
  c.restore();
 }
 if(e.exposedUntil>g.time){
  const x=e.x,y=e.y-e.h-21;
  c.save();c.translate(x,y);
  for(let i=0;i<3;i++){
   const phase=i*2.094+(r.reducedMotion?0:g.time*7);
   const dx=Math.cos(phase)*14,dy=Math.sin(phase)*4;
   light(c,dx,dy,10,'#ffb34e',.6);
   c.fillStyle='#ffe598';c.fillRect(dx-3,dy-1,6,2);c.fillRect(dx-1,dy-3,2,6);
  }
  c.restore();
 }
 if(e.lane!==g.player.lane||!g.player.alive||Math.abs(e.x-g.player.x)>530)return;
 const hint=counterHint(e);
 if(hint){
  const y=e.y-e.h-28,w=Math.max(48,8+hint.length*7);
  c.save();c.fillStyle='#181d25e5';c.fillRect(e.x-w/2,y-10,w,18);
  r.text(hint,e.x,y+3,12,'#ffdc94','center',800);c.restore();
 }
}
export function counterEffects(r,g){
 const c=r.ctx;
 for(const e of g.counterFlashes){
  const t=(g.time-e.time)/.48;
  c.save();c.globalAlpha=1-t;
  if(e.kind==='freeze'){
   iceBurst(c,e.x,e.y,t*.4,1.25,r.reducedMotion);
   c.strokeStyle='#acffff';c.lineWidth=3*(1-t);
   c.beginPath();c.ellipse(e.x,e.y+40,20+202*Math.sqrt(t),12,0,0,Math.PI*2);c.stroke();
  }else{
   const color=e.kind==='reflect'?'#65fff0':'#ffe190';
   light(c,e.x,e.y,48,color,.75);
   c.translate(e.x,e.y);c.strokeStyle=color;c.lineWidth=2*(1-t);
   for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);const v=r.reducedMotion?1:Math.sqrt(t);
    c.beginPath();c.moveTo(14+17*v,0);c.lineTo(24+38*v,0);c.stroke();
   }
  }
  c.restore();
 }
}
export function counterNotice(r,g){
 const cue=g.counterCue;
 if(!cue||cue.until<g.time)return;
 const c=r.ctx,t=cue.until-g.time;
 c.save();c.globalAlpha=Math.min(1,t*4);
 const y=g.player.focusUntil>g.time?567:598;
 c.fillStyle='#191b16ea';c.fillRect(409,y,206,26);
 c.fillStyle='#ffce7c';c.fillRect(409,y,3,26);
 r.text(COUNTERS[cue.kind],512,y+18,14,'#ffe7a3','center',800);c.restore();
}
