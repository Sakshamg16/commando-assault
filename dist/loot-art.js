import {STYLES,isRare,POWER_COLOR} from './weapon-styles.js';
import {WEAPON_MAP,VIEW} from './data.js';
import {light,grain} from './element-art.js';

export function rareBeacon(r,g,item,y){
 const c=r.ctx,style=STYLES[item.weapon],x=item.x;
 const t=r.reducedMotion?0:g.time;
 c.save();c.translate(x,y);
 light(c,0,0,61,POWER_COLOR,.38,.8);
 const beam=c.createLinearGradient(0,-96,0,12);
 beam.addColorStop(0,'#ab6fff00');beam.addColorStop(.7,'#b764ff55');beam.addColorStop(1,'#fbe0fff2');
 c.fillStyle=beam;c.beginPath();c.moveTo(-8,-89);c.lineTo(-15,12);c.lineTo(15,12);c.lineTo(8,-89);c.fill();
 c.strokeStyle='#eddafa';c.lineWidth=1.75;
 c.beginPath();c.ellipse(0,18,35+3*Math.sin(t*6),7,0,0,Math.PI*2);c.stroke();
 for(let i=0;i<8;i++){
  const z=(t*.59+grain(i*24))%1,a=grain(i*18)*Math.PI*2+t;
  const dx=Math.sin(a)*32,dy=-z*80;
  light(c,dx,dy,5,style.color,.8*Math.sin(z*Math.PI));
 }
 c.restore();
}

function powerLevel(g,id){
 const p=g.player;
 if(id==='lester')return p.lastWeapon===id&&g.time-p.firedAt<.21?Math.min(1,p.runLength/8):0;
 if(id==='precision')return p.lens;
 if(id==='driller')return p.lastWeapon===id&&g.time-p.firedAt<.21?(p.drillHits||0)/6:0;
 return ((g.triggers[id]||0)%9)/8;
}

export function rareHud(r,g){
 const c=r.ctx,d=g.discovery,id=g.weapon.id,p=g.player;
 if(isRare(id)){
  const style=STYLES[id],value=powerLevel(g,id);
  c.fillStyle='#111910';c.fillRect(358,100,286,4);
  c.fillStyle=style.color;c.fillRect(358,100,286*(value||0),4);
  if(value>=1&&!p.reload&&!p.draw){
   c.strokeStyle=style.color;c.lineWidth=1.5;c.strokeRect(343,14,319,82);
  }
 }
 if(!d||d.until<=g.time||g.time<3||!p.alive||r.weaponMenu)return;
 const s=STYLES[d.id],x=16,y=VIEW.top+(g.stage||g.checkpointNotice?.until>g.time||g.breachReady||g.breachUntil>g.time?57:9);
 c.save();
 c.globalAlpha=Math.min(1,(d.until-g.time)*3);
 c.fillStyle='#211a2aef';c.fillRect(x,y,248,71);
 c.fillStyle=POWER_COLOR;c.fillRect(x,y,3,71);
 r.text('RARE   /   '+s.label.toUpperCase(),x+11,y+17,13,s.color,'left',800);
 r.text(WEAPON_MAP[d.id].name,x+11,y+37,19,'#faf2ff','left',800);
 const lines=[''];
 c.font='700 12px "Barlow Condensed",Arial,sans-serif';
 for(const word of s.hint.split(' ')){
  const line=lines.at(-1);
  if(c.measureText(line+' '+word).width>222)lines.push(word);
  else lines[lines.length-1]=line?line+' '+word:word;
 }
 for(const [i,line] of lines.entries())r.text(line,x+11,y+52+i*13,12,'#e8deef');
 c.restore();
}
