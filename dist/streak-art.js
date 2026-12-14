import {drawSprite} from './assets.js';
import {VIEW} from './data.js';
import {puff} from './element-art.js';
import {MILESTONES,CALLS,adrenaline,supportFlight,supportMark,payloadPosition} from './streaks.js';
import {loaded,DISCARD_TIME} from './handling.js';

export function supportArt(r,g){
 const a=g.sortie;
 if(!a)return;
 const c=r.ctx;
 c.save();
 for(let i=a.next;i<5;i++){
  const x=supportMark(a,i),y=g.ground(x,a.lane);
  c.fillStyle='#31d5d429';c.strokeStyle='#9dfdee';c.lineWidth=2;
  c.beginPath();c.ellipse(x,y-4,42,10,0,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.moveTo(x-8,y-23);c.lineTo(x,y-17);c.lineTo(x+8,y-23);c.stroke();
  const b=payloadPosition(g,a,i);
  if(!b)continue;
  c.save();c.translate(b.x,b.y);c.rotate(b.angle);
  puff(c,'mist',-24,0,51,12,0,.48);
  drawSprite(c,'siege-effects',3,0,7,30,14);
  c.restore();
 }
 for(let i=1;i>=0;i--){
  const {x,y}=supportFlight(a,i),scale=i?.7:1;
  c.save();c.translate(x,g.ground(x,a.lane));c.fillStyle='#161c2033';
  c.beginPath();c.ellipse(0,0,76*scale,11,0,0,Math.PI*2);c.fill();c.restore();
  c.save();c.translate(x,y);c.scale(a.dir*scale,scale);
  const flame=r.reducedMotion?0:9*Math.sin(77*a.age);
  for(const [dx,dy] of i?[[-60,25],[-13,56]]:[[-57,13],[-16,48],[47,18]]){
   puff(c,'flame',dx-11,dy,46+flame,18,-1.18,.7);
   puff(c,'mist',dx-25,dy+12,73,27,-.81,.3);
  }
  drawSprite(c,'vehicles',i?6:7,0,56,152,112);
  c.restore();
 }
 c.restore();
}

export function ammoDisplay(r,g){
 const c=r.ctx,ammo=g.ammo[g.weapon.id],n=loaded(g),discard=g.player.discard,action=discard||g.player.reload||g.player.draw;
 const reserve=Number.isFinite(ammo)?ammo-n:'∞';
 if(!Number.isFinite(n)){r.text('∞',587,action?64:79,40,'#f2de92','center');}
 else{
 r.text(String(n),556,action?69:79,39,n===0?'#ff936d':'#f2de92','center',800);
 r.text('/  '+reserve,612,action?67:77,19,'#c7d0be','center');
 }
 if(!action)return;
 r.text(discard?'HOLD G TO DROP':g.player.reload?'RELOADING':'SWITCHING',584,83,12,'#fae5b2','center',800);
 c.fillStyle='#131b16';c.fillRect(520,86,128,4);
 c.fillStyle=discard?'#ff9462':'#efd480';c.fillRect(520,86,128*action.age/(discard?DISCARD_TIME:action.duration),4);
}

export function streakHud(r,g){
 const c=r.ctx,s=g.streak;
 if(!s.count||g.phase!=='playing')return;
 const x=758,y=120,w=252,next=MILESTONES.find(n=>n>s.count);
 const rush=adrenaline(g),transmission=s.call?.until>g.time;
 const active=[];
 if(s.hands>g.time)active.push('HASTE '+Math.ceil(s.hands-g.time)+'s');
 if(s.power>g.time)active.push('+26% '+Math.ceil(s.power-g.time)+'s');
 if(rush)active.push('RUSH '+Math.ceil(s.rush-g.time)+'s');
 c.save();
 if(rush&&g.player.hp>g.player.maxHp*.25){
  const glow=c.createLinearGradient(0,0,1024,0);
  glow.addColorStop(0,'#ffb135');glow.addColorStop(.09,'#ffb13500');
  glow.addColorStop(.91,'#ffb13500');glow.addColorStop(1,'#ffb135');
  c.fillStyle=glow;c.globalAlpha=r.reducedMotion?.24:.24+.1*Math.sin(g.time*8);
  c.fillRect(0,VIEW.top,1024,VIEW.bottom-VIEW.top);c.globalAlpha=1;
 }
 const h=active.length?46:28,color=rush?'#ffb456':'#ffe299';
 c.fillStyle='#111c19e3';c.fillRect(x,y,w,h);
 c.fillStyle=color;c.fillRect(x,y,3,h);
 r.text(s.count+'  STREAK',x+12,y+19,16,color,'left',800);
 const hint=s.support?'[X]   AIR SUPPORT':g.sortie?'AIRBORNE':next?'NEXT   '+next:'BEST   '+g.stats.bestStreak;
 r.text(hint,x+w-11,y+18,14,s.support||g.sortie?'#87fbe6':'#d9dccb','right');
 if(active.length)r.text(active.join('   ·   '),x+12,y+37,13,'#f9d69a');
 c.fillStyle=color;c.fillRect(x,y+h-2,w*(next?s.count/next:1),2);
 if(transmission){
  const call=s.call;
  c.globalAlpha=Math.min(1,(call.until-g.time)*2.5);
  c.fillStyle='#0c211ef5';c.fillRect(x,y+h+3,w,48);
  c.fillStyle='#9de5cb';
  for(let i=0;i<4;i++)c.fillRect(x+11+i*4,y+h+24-3*(i+1),3,3*(i+1));
  r.text(call.reward,x+35,y+h+24,16,'#a4f9d4','left',800);
  const line=CALLS[call.level];
  c.font='700 14px "Barlow Condensed",Arial,sans-serif';
  const size=Math.min(14,14*(w-21)/Math.max(1,c.measureText(line).width));
  r.text(line,x+11,y+h+42,size,'#e3ece1');
 }
 c.restore();
}
