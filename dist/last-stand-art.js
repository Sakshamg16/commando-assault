import {VIEW} from './data.js';
import {REVEAL,ENTRANCE} from './finale.js';

const unit=n=>Math.max(0,Math.min(1,n));

// The gate and standards sit behind the combat plane. Both sides carry the
// same crescent as the three elite guards.
function crescent(c,x,y,r){
 c.fillStyle='#ffda87';
 c.beginPath();c.arc(x,y,r,0,Math.PI);
 c.quadraticCurveTo(x,y+r*.86,x+r,y);c.fill();
}
function standard(c,x,y,t){
 c.save();c.translate(x,y);
 c.fillStyle='#221823';c.fillRect(-4,-22,8,292);c.fillRect(-13,-9,84,6);
 c.fillStyle='#ce9455';c.fillRect(-14,-10,86,2);c.fillRect(-5,-24,10,7);
 const silk=c.createLinearGradient(0,0,62,0);
 for(const [offset,color] of [[0,'#520f23'],[.4,'#9e2430'],[.62,'#671026'],[1,'#44102a']])silk.addColorStop(offset,color);
 c.fillStyle=silk;c.strokeStyle='#e4aa5f88';
 const sway=Math.sin(t*2+x)*4;
 c.beginPath();c.moveTo(7,-3);c.lineTo(63,-3);
 c.bezierCurveTo(55,37,76,80,64+sway,156);
 c.lineTo(44+sway,132);c.lineTo(31+sway,163);c.lineTo(26+sway,145);c.lineTo(9+sway,174);
 c.bezierCurveTo(16,95,4,44,7,-3);c.fill();c.stroke();
 crescent(c,36,49,21);
 c.translate(36,83);c.rotate(Math.PI/4);c.fillStyle='#efc36e';c.fillRect(-4,-4,8,8);
 c.restore();
}

export function courtyardArt(c,g,reduced){
 const t=reduced?0:g.time;
 c.save();
 c.fillStyle='#1d112b61';c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);
 const x=475-(g.camera.x-3995)*.13,y=298;
 const sky=c.createRadialGradient(x,y,25,x,y,382);
 sky.addColorStop(0,'#ffb14598');sky.addColorStop(.43,'#ed4a3044');sky.addColorStop(1,'#58183300');
 c.fillStyle=sky;c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);
 const sun=c.createRadialGradient(x,y,74,x,y,132);
 sun.addColorStop(0,'#ffcf78');sun.addColorStop(.25,'#fa7843af');sun.addColorStop(1,'#e2442f00');
 c.fillStyle=sun;c.fillRect(x-132,y-132,264,264);
 c.fillStyle='#ffe7a1';c.beginPath();c.arc(x,y,82,0,Math.PI*2);c.fill();
 const moon=c.createRadialGradient(x+14,y-39,27,x+4,y-8,81);
 moon.addColorStop(0,'#27142c');moon.addColorStop(.87,'#531c35');moon.addColorStop(1,'#9b3a3a');
 c.fillStyle=moon;c.beginPath();c.arc(x+4,y-8,81,0,Math.PI*2);c.fill();
 // Thin strands of wind-blown cloud soften the rim.
 for(let i=0;i<18;i++){
  const dx=x+Math.cos(i*2.1+t*.05)*88,dy=y+Math.sin(i*3.8)*72;
  const cloud=c.createLinearGradient(dx-125,dy,dx+125,dy);
  cloud.addColorStop(0,'#f7866100');cloud.addColorStop(.43,'#f689635c');cloud.addColorStop(1,'#f7866100');
  c.fillStyle=cloud;c.beginPath();c.ellipse(dx,dy,125,1+i%4,-.025,0,Math.PI*2);c.fill();
 }
 // Heavy, slightly upswept lintel with a brass ridge above the courtyard.
 c.translate(495-(g.camera.x-3995)*.5,202);
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  const wood=c.createLinearGradient(346,0,385,0);
  for(const [u,col] of [[0,'#46172a'],[.13,'#ab4538'],[.31,'#742733'],[.83,'#381426'],[1,'#201524']])wood.addColorStop(u,col);
  c.fillStyle=wood;c.fillRect(346,-34,39,435);
  c.fillStyle='#281a28';c.fillRect(339,278,53,125);
  for(const y of [-7,18,71,278,292]){
   c.fillStyle='#180f1c';c.fillRect(340,y,51,12);
   c.fillStyle='#ad7242';c.fillRect(341,y,49,2);
   c.fillStyle='#f8cd8d';for(const x of [349,364,379])c.fillRect(x,y+5,3,3);
  }
  c.fillStyle='#321526';c.fillRect(275,45,158,20);
  c.fillStyle='#742733';c.fillRect(275,46,158,11);
  c.fillStyle='#dd9964';c.fillRect(275,45,158,2);
  c.fillStyle='#c7c2dd';c.fillRect(382,42,50,3);c.fillRect(280,43,40,2);
  standard(c,403,68,t);
  c.restore();
 }
 c.beginPath();c.moveTo(-478,-48);
 c.quadraticCurveTo(0,3,478,-48);c.lineTo(463,-12);c.quadraticCurveTo(0,34,-463,-12);c.closePath();
 const beam=c.createLinearGradient(0,-40,0,11);
 beam.addColorStop(0,'#1a101d');beam.addColorStop(.6,'#482135');beam.addColorStop(1,'#230f21');
 c.fillStyle=beam;c.fill();
 c.beginPath();c.moveTo(-470,-22);c.quadraticCurveTo(0,30,470,-22);c.strokeStyle='#873c35';c.lineWidth=7;c.stroke();
 c.beginPath();c.moveTo(-449,-49);c.quadraticCurveTo(0,-2,449,-49);c.strokeStyle='#c2b6c7';c.lineWidth=6;c.stroke();
 c.beginPath();c.moveTo(-478,-48);c.quadraticCurveTo(0,3,478,-48);c.lineWidth=3;c.strokeStyle='#c08a57';c.stroke();
 c.restore();
}

export function guardCrest(c,e){
 const x=e.x,y=e.y-e.h-29;
 c.save();
 c.fillStyle='#4b1221';c.strokeStyle='#efba64';c.lineWidth=1;
 c.beginPath();c.moveTo(x-12,y-7);c.lineTo(x+12,y-7);c.lineTo(x+10,y+6);c.lineTo(x,y+12);c.lineTo(x-10,y+6);c.closePath();c.fill();c.stroke();
 crescent(c,x,y-2,8);c.restore();
}

export function finaleOverlay(r,g){
 const c=r.ctx;
 c.save();
 if(g.stage==='entrance'){
  const t=g.stageTime,fade=unit((ENTRANCE-t)/.45);
  c.globalAlpha=unit(1-Math.abs(t-REVEAL)/.52);
  c.fillStyle='#0c0912';c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);
  c.globalAlpha=fade;c.fillStyle='#100e17ed';
  c.fillRect(0,VIEW.top,1024,40);c.fillRect(0,VIEW.bottom-53,1024,53);
  c.fillStyle='#dfad62';c.fillRect(0,VIEW.bottom-54,1024,1);
  r.text(t<REVEAL?'ALL THREE HEADQUARTERS DESTROYED':'II    /    THE LAST STAND',512,VIEW.top+27,20,'#f5cf83','center',800);
  r.text(t<REVEAL?'THE STRONGHOLD HAS FALLEN':'WARLORD SAMURAI     •     ELITE GUARD',512,VIEW.bottom-18,29,'#fff3d8','center',800);
 }else if(!g.banner&&!(g.checkpointNotice?.until>g.time)){
  const siege=g.stage==='stronghold';
  const remaining=g.entities.filter(e=>e.type==='base'&&e.team<0&&e.hp>0).length;
  const label=siege?'I    /    HQs DESTROYED   '+(3-remaining)+' / 3':'II    /    DEFEAT THE SAMURAI';
  c.font='800 14px "Barlow Condensed",Arial,sans-serif';
  const width=Math.ceil(c.measureText(label).width)+30;
  c.fillStyle='#100e17df';c.fillRect(12,VIEW.top+9,width,27);
  c.fillStyle='#efbc68';c.fillRect(12,VIEW.top+9,3,27);
  r.text(label,12+width/2,VIEW.top+28,14,'#ffdfa1','center',800);
 }
 c.restore();
}
