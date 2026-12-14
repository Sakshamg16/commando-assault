import {counterBands} from './countermoves.js';
import {arcPoint,tailPose} from './boss-motion.js';
import {light,puff,flight,iceBurst,firePlume,saturate,grain,shard} from './element-art.js';
import {rubble} from './boss-art.js';

const cues={
 gust:['#f8dd92','JUMP  ·  ROTOR WASH'],
 frost:['#a5efff','DUCK  ·  ICE BEAM'],
 icicles:['#a5efff','MOVE  ·  FALLING ICE'],
 pulse:['#77f5ff','DUCK  ·  EMP'],
 quake:['#ffcd6e','JUMP  ·  AFTERSHOCK'],
 fissure:['#ff9157','JUMP  ·  FIRE WAVE'],
 blades:['#f19bff','MOVE OR HIT THE CORE'],
};

function line(c,x,y,xx,yy){
 c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
}
function beam(c,g,boss,a,t,active,reduced){
 const y=g.ground(a.x,boss.lane)-78,start=a.x-a.dir*a.width/2,end=a.x+a.dir*a.width/2;
 const ice=a.kind==='frost',origin=ice?tailPose(boss).tip():g.muzzle(boss);
 const power=active?1:saturate(.16+t*.75),color=ice?'#63dbff':'#48a2ff';
 // The emitter drives the near end of the marked beam. During charge,
 // tendrils converge there before the beam crosses the commando's lane.
 const v=saturate(t*1.6),x0=origin.x+(start-origin.x)*v,y0=origin.y+(y-origin.y)*v;
 c.save();c.globalAlpha=power;
 c.strokeStyle=color;c.lineWidth=active?8:2;
 line(c,origin.x,origin.y,x0,y0);
 light(c,origin.x,origin.y,32,color,power);
 light(c,x0,y0,28+power*14,color,power);
 c.strokeStyle='#f2ffff';c.lineWidth=active?3:1;
 line(c,origin.x,origin.y,x0,y0);
 if(!active){
  c.setLineDash([13,7]);c.lineWidth=2;line(c,start,y,end,y);
 }else{
  const ramp=c.createLinearGradient(0,y-20,0,y+20);
  for(const [stop,value] of [[0,color+'00'],[.35,color+'b0'],[.5,'#ffffff'],[.65,color+'b0'],[1,color+'00']])ramp.addColorStop(stop,value);
  c.fillStyle=ramp;c.fillRect(start,y-20,end-start,40);
  c.lineWidth=3;line(c,start,y,end,y);
 }
 if(ice){
  for(let i=0;i<22;i++){
   const u=((reduced?0:a.age*2.7)+i*.137)%1;
   const x=active?start+(end-start)*u:origin.x+(x0-origin.x)*u;
   const yy=active?y:origin.y+(y0-origin.y)*u;
   puff(c,'mist',x,yy,39,19+grain(i)*20,i,.4);
   if(active)shard(c,x,yy+Math.sin(i*42+u*5)*9,a.dir*Math.PI*.5,5,15,i);
  }
 }else{
  c.setLineDash([]);c.lineWidth=1.6;
  for(const side of [-1,1]){
   c.beginPath();c.moveTo(origin.x,origin.y);
   const n=active?66:17;
   for(let i=1;i<=n;i++){
    const p=i/17,z=(i-17)/49;
    const xx=i<=17?origin.x+(x0-origin.x)*p:start+(end-start)*z;
    const yy=i<=17?origin.y+(y0-origin.y)*p:y;
    c.lineTo(xx,yy+side*(grain(i+(reduced?0:Math.floor(t*17)))*18-4));
   }
   c.stroke();
  }
 }
 c.restore();
}

function blade(c,x,y,scale,turn){
 c.save();c.translate(x,y);c.rotate(turn);c.scale(scale,scale);
 light(c,0,-83,27,'#b25cfc',.57,4);
 const steel=c.createLinearGradient(-16,0,13,0);
 steel.addColorStop(0,'#43148d');steel.addColorStop(.38,'#cb8afc');
 steel.addColorStop(.58,'#ffffff');steel.addColorStop(1,'#9027ad');
 c.fillStyle=steel;c.strokeStyle='#ffe7ff';c.lineWidth=1.6;
 c.beginPath();c.moveTo(14,0);c.quadraticCurveTo(-11,-49,-13,-164);
 c.lineTo(7,-164);c.quadraticCurveTo(3,-51,14,0);c.fill();c.stroke();
 c.fillStyle='#432539';c.fillRect(-9,-224,14,60);c.strokeStyle='#ffc677';
 for(let i=0;i<5;i++)line(c,-9,-176-i*10,5,-184-i*10);
 c.lineWidth=7;line(c,-29,-165,24,-165);light(c,0,-165,15,'#ffc157');c.restore();
}

function falling(c,g,boss,a,t,active,progress,bands,reduced){
 const ice=a.kind==='icicles';
 for(const [i,[x,r,,h]] of bands.entries()){
  const y=g.ground(x,boss.lane);
  const crest={x,y:y-h*.85};
  const u=saturate(t/.64),drop=saturate((t-.72)/.28)**2;
  const p=arcPoint(a.origin,crest,1-(1-u)**2,60+i*16);
  p.y+=(y-p.y)*drop;
  c.save();c.lineWidth=2;
  c.beginPath();c.ellipse(x,y-3,r,7,0,0,Math.PI*2);c.stroke();
  light(c,x,y-3,r*1.4,ice?'#81e6ff':'#d88eff',.6,.22);
  if(!active){
   c.globalAlpha=.38;c.setLineDash([4,10]);line(c,x,y-10,x,crest.y);
   c.globalAlpha=1;c.setLineDash([]);
   if(t<.64)for(let j=1;j<=9;j++){
    const q=arcPoint(a.origin,crest,1-(1-Math.max(0,u-j*.024))**2,60+i*16);
    light(c,q.x,q.y,14,ice?'#93dfff':'#db86ff',.55-j*.05);
   }
  }
  if(ice){
   const rise=active?1-progress:1;
   if(active)iceBurst(c,x,y,progress*.43,.8,reduced);
   for(let j=-1;j<=1;j++){
    const len=(j===0?128:79)*(.25+.75*u);
    const tip=p.y-18*Math.abs(j);
    const turn=(u-1)*a.dir*1.6+j*.08;
    c.save();c.translate(p.x+j*23*u,tip);c.rotate(turn);
    c.globalAlpha*=rise;
    puff(c,'mist',0,-len*.5,64,len*1.65,j*.07,.62);
    shard(c,0,-len,Math.PI,(j===0?42:31)*(.4+.6*u),len,i+j+1);
    light(c,0,0,16,'#8edeff',.65);c.restore();
   }
  }else{
   if(active){
    light(c,x,y-40,52,'#cf65ff',1-progress,2.8);
    c.globalAlpha=1-progress**3;
   }
   blade(c,p.x,p.y,.16+u*.38+.43*drop,(1-u)*a.dir*2.5);
  }
  c.restore();
 }
}

function wash(c,boss,a,x,y,active,reduced){
 const fromX=boss.x-boss.w*.164,fromY=boss.y-boss.h*.96;
 for(let i=0;i<28;i++){
  const u=(i*.274+(reduced?0:a.age*1.56))%1;
  const base=fromX+(grain(i+33)-.5)*boss.w*.88;
  const xx=base+(x-base)*u*u,yy=fromY+(y-fromY-10)*u;
  c.strokeStyle='#fff9d169';c.lineWidth=1.7;
  line(c,xx,yy,xx+(x-base)*.093*u,yy+11);
 }
 if(active)for(let i=0;i<18;i++){
  const u=(i*.23+(reduced?0:a.age*3))%1;
  const xx=x-u*a.dir*97,yy=y-34*Math.sin(u*Math.PI)*grain(i)-7;
  puff(c,'dust',xx,yy,59,44,i+u,.83*(1-u));
  c.save();c.translate(xx,yy);c.rotate(i+u*6);
  c.fillStyle=i%2?'#a9ad48':'#66563b';
  c.beginPath();c.ellipse(0,0,6,2,0,0,Math.PI*2);c.fill();c.restore();
 }
}
function wave(c,g,boss,a,t,active,bands,reduced){
 const split=a.kind==='fissure',reach=split?a.width:a.width*.5;
 const dir=a.kind==='quake'?-a.dir:a.dir;
 const floor=x=>g.ground(x,boss.lane);
 if(!active){
  c.save();c.lineWidth=2;c.globalAlpha=.4+t*.5;
  for(let d=-reach;d<=reach;d+=34){
   const x=a.x+d,y=floor(x)-10,dx=(split?Math.sign(d):dir)*9;
   line(c,x,y-6,x+dx,y);line(c,x+dx,y,x,y+6);
  }
  c.restore();
  if(a.kind!=='gust'){
   const x=split?a.x:bands[0][0];
   flight(c,{from:a.origin,to:{x,y:floor(x)},age:t,duration:1,lift:split?54:117},false,reduced);
  }
 }
 if(a.kind==='gust')wash(c,boss,a,bands[0][0],floor(bands[0][0]),active,reduced);
 for(const [xx,r] of bands){
  const y=floor(xx);
  if(!active){light(c,xx,y,r*1.75,'#ffad41',t,.28);continue;}
  if(a.kind==='quake')rubble(c,xx,y,dir,a.age,reduced);
  if(split){
   for(let i=1;i<=4;i++)puff(c,'flame',xx-i*Math.sign(xx-a.x)*15,y-8,53,26,.1,.8-i*.14);
   firePlume(c,xx,y,a.age,59,76,reduced);
  }
 }
}
// Keep the cue through contact. A knee-high wave is still dangerous after
// its warning ends, even when the boss can already take bonus damage.
export function counterPrompt(g,boss){
 const a=boss.counter,p=g.player;
 if(!a||boss.lane!==p.lane||Math.abs(p.x-a.x)>=a.width+230)return null;
 const [color,label]=cues[a.kind];
 return {color,label,charge:Math.min(1,a.age/a.warning)};
}
export function drawCounter(c,g,boss,reduced,onBar=false){
 const a=boss.counter,{kind,x,age,warning}=a;
 const [color,label]=cues[kind],charge=Math.min(age/warning,1);
 const active=age>=warning,progress=active?(age-warning)/a.travel:0;
 const bands=counterBands(a,progress);
 c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=color;c.fillStyle=color;
 if(kind==='pulse'||kind==='frost')beam(c,g,boss,a,charge,active,reduced);
 else if(kind==='icicles'||kind==='blades')falling(c,g,boss,a,charge,active,progress,bands,reduced);
 else wave(c,g,boss,a,charge,active,bands,reduced);
 // Far-off attackers may lack a boss bar. Keep that warning above a
 // jumping commander and within the visible portion of this lane.
 if(!onBar&&counterPrompt(g,boss)){
  const cx=Math.max(g.camera.x+117,Math.min(g.camera.x+907,x));
  const base=g.ground(x,boss.lane)-(a.marks.length>1?a.height+113:143);
  const y=Math.max(g.camera.y+87,Math.min(base,g.player.y-g.player.h-44));
  c.fillStyle='#14201eef';c.fillRect(cx-107,y-17,214,26);
  c.fillStyle=color;c.font='800 14px "Barlow Condensed",Arial,sans-serif';c.textAlign='center';
  c.fillText(label,cx,y);c.fillRect(cx-107,y+6,214*charge,3);
 }
 c.restore();
}
