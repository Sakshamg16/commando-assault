import {drawSprite} from './assets.js';
import {supportArmor} from './boss-patterns.js';

const colors={sling:'#b7f5ff',doom:'#ffe69b',hell:'#ff974e'};
function mark(c,x,y,r,color,next){
 c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=next?3:2;
 if(!next)c.setLineDash([6,5]);
 c.beginPath();c.ellipse(0,-3,r,8,0,0,Math.PI*2);c.stroke();
 c.globalAlpha=next?.24:.09;c.fill();c.restore();
}
function eruption(c,x,y,ice,glow){
 c.save();c.translate(x,y);c.globalAlpha=Math.min(1,glow*5);
 const age=Math.max(0,1-glow/.35);
 const size=.32+.68*Math.sin(age*Math.PI)**.55;
 // Small fragments follow separate arcs and settle as the vent subsides.
 for(let i=0;i<13;i++){
  const t=age*(1+(i%4)*.07);
  const lift=(ice?75:165)*(.45+(i%5)*.15);
  c.save();c.translate((i-6)*(3+t*9),-4*t*(1-t)*lift);
  c.rotate(i+t*7);c.fillStyle=ice?i%2?'#a2e4fa':'#ecffff':i%2?'#ffbc4c':'#fff2a4';
  c.beginPath();c.moveTo(-2,2);c.lineTo(0,ice?-9:-5);c.lineTo(2,2);c.fill();c.restore();
 }
 if(ice){
  for(const [dx,h,lean] of [[-26,42,-12],[0,71,8],[27,51,9]]){
   const top=-h*size;c.fillStyle='#70bccb';c.strokeStyle='#b7f7ff';c.lineWidth=2;
   c.beginPath();c.moveTo(dx-12,0);c.lineTo(dx+lean,top);c.lineTo(dx+12,0);c.closePath();c.fill();c.stroke();
   c.fillStyle='#e0fcff';c.beginPath();c.moveTo(dx+lean,top+2);c.lineTo(dx+3,-3);c.lineTo(dx+10,0);c.fill();
  }
 }else{
  const h=195*size;
  const flame=c.createLinearGradient(0,-h,0,0);flame.addColorStop(0,'#fb481300');flame.addColorStop(.65,'#ff8134dc');flame.addColorStop(1,'#fff4a8');
  c.fillStyle=flame;c.beginPath();c.moveTo(-40,0);c.bezierCurveTo(-32,-h*.5,-5,-h*.65,-17,-h);c.bezierCurveTo(33,-h*.69,4,-h*.4,39,0);c.fill();
  drawSprite(c,'specialist-effects',5,0,0,91,36);
 }
 c.restore();
}
export function drawBossPattern(c,g,e){
 const s=e.patternFight,color=colors[s.kind],active=s.stage==='warn'||s.stage==='fire';
 c.save();
 const x=e.x+e.facing*e.w*(s.kind==='sling'?-.29:.32),y=e.y-e.h*(s.kind==='sling'?.76:.46);
 if(supportArmor(e)<1){
  c.save();c.translate(e.x,e.y);c.scale(e.facing,1);c.strokeStyle=color;c.lineWidth=2;
  c.globalAlpha=.45+e.hurt*3;
  for(let i=0;i<3;i++){
   const xx=e.w*(.04+i*.08),yy=-e.h*(s.kind==='doom'?.28:.49)+i*2;
   c.beginPath();c.moveTo(xx-11,yy-7);c.lineTo(xx,yy);c.lineTo(xx+10,yy-9);c.stroke();
  }
  c.restore();
 }
 // Light reflected on the tail battery, tread housing or furnace jaw.
 if(active){
  const radius=10+7*Math.cos(g.time*7)**2,light=c.createRadialGradient(x,y,1,x,y,radius);
  light.addColorStop(0,color);light.addColorStop(1,color+'00');c.fillStyle=light;
  c.fillRect(x-radius,y-radius,2*radius,2*radius);
 }
 if(s.kind==='doom'&&active){
  if(s.stage==='warn'){
   c.strokeStyle=color;c.lineWidth=2;c.setLineDash([12,11]);c.lineDashOffset=-g.time*90;c.beginPath();
   for(let i=0;i<=20;i++){const xx=s.marks[0]+(s.marks[1]-s.marks[0])*i/20;
    if(i===0)c.moveTo(xx,g.ground(xx,e.lane)-6);else c.lineTo(xx,g.ground(xx,e.lane)-6);}
   c.stroke();
  }else{
   const floor=g.ground(s.waveX,e.lane);c.strokeStyle='#fff0bd';c.lineWidth=3;
   for(let i=0;i<3;i++){const xx=s.waveX-e.facing*i*13;c.beginPath();c.ellipse(xx,floor,11,39-i*8,0,Math.PI,2*Math.PI);c.stroke();}
   for(let i=0;i<12;i++){
    const t=(g.time*3+i*.23)%1;
    c.fillStyle=i%2?'#bc8d52':'#ffdf8e';
    c.fillRect(s.waveX-e.facing*t*102,floor-4*t*(1-t)*(26+7*(i%5)),3+i%4,3);
   }
   drawSprite(c,'siege-effects',9,s.waveX,floor+1,42,38);
  }
 }else if(s.kind!=='doom'){
  if(active)for(let i=s.shot;i<s.marks.length;i++){
   const xx=s.marks[i];mark(c,xx,g.ground(xx,e.lane),s.kind==='sling'?52:45,color,i===s.shot);
  }
  if(s.glow>0)eruption(c,s.lastX,g.ground(s.lastX,e.lane),s.kind==='sling',s.glow);
 }
 c.restore();
}
