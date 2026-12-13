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
  const flare=c.createRadialGradient(0,-h*.36,1,0,-h*.36,h*.65);
  flare.addColorStop(0,'#ff9d31c7');flare.addColorStop(1,'#ff390000');
  c.fillStyle=flare;c.fillRect(-h,-h,h*2,h*1.35);
  for(let i=-2;i<=2;i++){
   const phase=i*4.1+age*8,dx=i*14;
   const height=h*(1-Math.abs(i)*.24),curl=15*Math.sin(phase);
   const flame=c.createLinearGradient(0,-height,0,0);
   flame.addColorStop(0,'#fe480300');flame.addColorStop(.3,'#fc4917ba');
   flame.addColorStop(.72,'#ff9c24');flame.addColorStop(1,'#fff9b4');
   c.fillStyle=flame;c.beginPath();c.moveTo(dx-14,0);
   c.bezierCurveTo(dx-24,-height*.32,dx+curl,-height*.48,dx-curl,-height);
   c.bezierCurveTo(dx+18,-height*.57,dx+curl+20,-height*.19,dx+14,0);c.fill();
  }
  drawSprite(c,'specialist-effects',5,0,0,91,36);
 }
 c.restore();
}
export function drawBossPattern(c,g,e,reduced=false){
 const s=e.patternFight,color=colors[s.kind],active=s.stage==='warn'||s.stage==='fire';
 c.save();
 let x=e.x+e.facing*e.w*.32,y=e.y-e.h*.46;
 if(s.kind==='hell'){x=e.x+e.facing*e.w*.37;y=e.y-e.h*.54;}
 if(s.kind==='sling'){
  const angle=reduced?0:hingeAngle(g,s),[px,py]=hinges.sling.pivot;
  const dx=179-px,dy=41-py;
  x=e.x+e.facing*e.w*((px+Math.cos(angle)*dx-Math.sin(angle)*dy)/292-.5);
  y=e.y+e.h*((py+Math.sin(angle)*dx+Math.cos(angle)*dy)/260-1);
 }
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

// Hinges and silhouettes in the painted atlas. Both pieces overlap the
// pivot, keeping the joint covered when the wing or tail changes direction.
const hinges={
 hell:{pivot:[169,142],outline:[[0,0],[200,0],[169,92],[178,121],[194,137],[170,154],[133,144],[0,151]]},
 sling:{pivot:[126,151],outline:[[0,0],[231,0],[231,101],[118,102],[124,123],[137,147],[123,164],[0,140]]},
};
const bossPieces=new Map();
function parts(kind,image){
 if(bossPieces.has(kind))return bossPieces.get(kind);
 const {pivot,outline}=hinges[kind];
 function layer(moving){
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const c=canvas.getContext('2d');
  c.beginPath();outline.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(moving)c.clip();
  c.drawImage(image,0,0);
  if(!moving){
   c.globalCompositeOperation='destination-out';c.fill();
   c.globalCompositeOperation='source-over';
   c.beginPath();c.arc(...pivot,16,0,Math.PI*2);c.clip();c.drawImage(image,0,0);
  }
  return canvas;
 }
 const result={pivot,body:layer(false),limb:layer(true)};
 bossPieces.set(kind,result);
 return result;
}

function hingeAngle(g,s){
 if(s.kind==='hell')return .135*Math.sin(g.time*4.2)+.03*Math.sin(g.time*8.4);
 const lift=s.stage==='warn'?1-s.timer/1.05:s.stage==='fire'?1:s.stage==='recover'?Math.max(0,1.0-(1.75-s.timer)*3):0;
 return Math.sin(g.time*2.8)*.032-.115*lift+(s.glow||0)*.36;
}

export function drawBossHinge(c,g,e,image){
 const s=e.patternFight,{body,limb,pivot:[x,y]}=parts(s.kind,image);
 c.save();c.translate(-e.w/2,-e.h);c.scale(e.w/image.width,e.h/image.height);
 c.save();c.translate(x,y);c.rotate(hingeAngle(g,s));c.drawImage(limb,-x,-y);c.restore();
 c.drawImage(body,0,0);c.restore();
}
