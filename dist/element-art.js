// Small reusable paint layers. Local seeds keep the grain attached to a plume
// or crystal, independently of the display refresh rate and game RNG.
import {arcPoint} from './boss-motion.js';

const tau=Math.PI*2,cache=new Map();
export const saturate=x=>Math.max(0,Math.min(1,x));
export function grain(n){
 const v=Math.sin(n*78.233+1.745)*43758.5453;
 return v-Math.floor(v);
}
function tile(key,w,h,paint){
 if(!cache.has(key)){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'));cache.set(key,canvas);
 }
 return cache.get(key);
}
export function light(c,x,y,r,color,power=1,aspect=1){
 if(r<=0||power<=0)return;
 const stamp=tile(color,96,96,b=>{
  const v=b.createRadialGradient(48,48,0,48,48,48);
  v.addColorStop(0,'#fffffc');v.addColorStop(.15,color);
  v.addColorStop(.52,color+'62');v.addColorStop(1,color+'00');
  b.fillStyle=v;b.fillRect(0,0,96,96);
 });
 c.save();c.globalAlpha*=saturate(power);c.globalCompositeOperation='lighter';
 c.drawImage(stamp,x-r,y-r*aspect,r*2,r*2*aspect);c.restore();
}

function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),k=i+j*149;
 let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
 return (grain(k)*(1-u)+grain(k+1)*u)*(1-v)+(grain(k+149)*(1-u)+grain(k+150)*u)*v;
}
// Five octaves of turbulence in an eroded envelope. A second sample along
// the light direction shades the curls and the dark back of each billow.
function vapor(kind){
 return tile(kind,96,96,c=>{
  const pixels=c.createImageData(96,96),d=pixels.data,field=new Float32Array(96*96);
  for(let j=0;j<96;j++)for(let i=0;i<96;i++){
   let x=i/48-1,y=j/48-1,f=1.8,n=0,w=.52;
   for(let k=0;k<5;k++){
    n+=w*(noise(x*f+8*k,y*f+31)-.5);w*=.57;f*=2.11;
   }
   field[j*96+i]=Math.max(0,1-Math.hypot(x,y))*(1+n*1.85);
  }
  for(let i=0;i<field.length;i++){
   const z=field[i],edge=(field[i+194]||0)-(field[i-194]||0),p=4*i;
   const shade=175+edge*185+z*60;
   if(kind==='flame'){
    d[p]=140+z*280;d[p+1]=10+z*z*280;d[p+2]=z**3*130;
   }else{
    const dust=kind==='dust';
    d[p]=shade*(dust?.91:.84);d[p+1]=shade*(dust?.72:.98);d[p+2]=shade*(dust?.52:1.15);
   }
   d[p+3]=255*saturate((z-.075)*1.7);
  }
  c.putImageData(pixels,0,0);
 });
}
export function puff(c,kind,x,y,w,h,angle,alpha){
 if(alpha<=0||w<=0||h<=0)return;
 c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=saturate(alpha);
 c.drawImage(vapor(kind),-w*.5,-h*.5,w,h);c.restore();
}

function polygon(c,pts,fill,stroke){
 c.beginPath();
 for(const [x,y] of pts)c.lineTo(x,y);
 c.closePath();c.fillStyle=fill;c.fill();
 if(stroke){c.strokeStyle=stroke;c.stroke();}
}
// Each cached prism has a projecting crown, a broken foot, three different
// reflective planes and internal fracture veins, clipped to its silhouette.
function crystal(seed){
 return tile('prism'+seed,96,256,c=>{
  const rand=n=>grain(seed*123+n);
  const peak=[28+36*rand(3),1],l=[6,32+48*rand(4)],r=[88,38+45*rand(5)];
  const ridge=[32+27*rand(6),62+38*rand(7)],base=[51,253];
  const planes=[
   [l,ridge,base,[21,235],[10,180]], [ridge,r,[83,161],[72,238],base],
   [l,peak,ridge],[peak,r,ridge],
  ];
  const palette=[
   ['#f0ffff','#64d1f6','#196fa4','#a8ebfc'],['#368cc4','#153b70','#3b9fd6','#d2faff'],
   ['#ffffff','#a2edff','#4297ca','#bff6ff'],['#d7faff','#3c82bd','#17538e','#8aebff']
  ];
  c.lineWidth=2;
  planes.forEach((pts,i)=>{
   const g=c.createLinearGradient(8,pts[0][1],76,i>=2?104:238);
   palette[i].forEach((color,k)=>g.addColorStop([0,.33,.66,1][k],color));
   polygon(c,pts,g,'#dafcff');
   c.save();c.clip();
   for(let j=0;j<44;j++){
    const k=i*800+j*4,x=rand(k)*96,y=rand(k+1)*256;
    polygon(c,[[x,y],[x+rand(k+2)*32,y-18],[x+3,y+rand(k+3)*68]],j%3?'#ebffff2b':'#0c498128');
   }
   c.restore();
  });
  polygon(c,[l,peak,[peak[0]+5,25],ridge,[ridge[0]-5,ridge[1]-18]],'#ffffff7a');
  c.save();polygon(c,[peak,r,[72,238],base,[21,235],l],'#ffffff06','#eeffff');c.clip();
  for(let i=0;i<12;i++){
   const top=rand(i+152)*226;
   c.lineWidth=.6+rand(i+223)*1.2;c.strokeStyle='#d4feffbd';c.beginPath();c.moveTo(0,top);
   for(let j=1;j<8;j++)c.lineTo(15*j,top+rand(i*8+j+250)*13-6*j);
   c.stroke();
  }
  for(let i=0;i<113;i++){
   c.fillStyle=i%3?'#e7ffffc0':'#133e7655';
   c.fillRect(rand(699+i)*96,rand(i+876)*256,rand(i+304)*3,rand(i+463)*4);
  }
  c.restore();
 });
}
export function shard(c,x,y,angle,w,h,seed=0){
 c.save();c.translate(x,y);c.rotate(angle);
 c.drawImage(crystal(seed%6),-w/2,-h,w,h);c.restore();
}
export function iceBurst(c,x,y,age,scale=1,reduced=false){
 const t=saturate(age/.69),fade=saturate((1-t)*3.3);
 if(!fade)return;
 c.save();c.translate(x,y);c.scale(scale,scale);c.globalAlpha*=fade;
 light(c,0,-6,102,'#69d7ff',.8*(1-t),.36);
 for(let i=0;i<9;i++){
  const side=i%2?1:-1;
  puff(c,'mist',side*(8+80*t)*grain(i+7),-10-t*33,76+t*64,38+t*58,i+t*side,.57*(1-t));
 }
 for(let i=0;i<11;i++){
  const f=grain(i+27),u=saturate((age-.027*(i%4))/.112),growth=1-(1-u)**3;
  const h=(i===10?86:26+f*48)*growth*(1-.42*t*t);
  const dx=i===10?0:(grain(i+49)-.5)*76;
  shard(c,dx,4,dx*.015+(f-.5)*.24,(14+f*17)*growth,h,i);
  if(i%2===0)light(c,dx+Math.sin(dx*.015)*h,4-h*.90,10,'#aeffff',.5+.4*Math.sin(i*9+t*15));
 }
 for(let i=0;i<(reduced?6:28);i++){
  const v=saturate(t*(1.04+grain(i+23)*.7)),h=22+grain(i+61)*84;
  if(v<1)shard(c,(grain(45+i)-.5)*172*v,-4*v*(1-v)*h,9*v+i,2+5*grain(i),6+10*grain(i+9),i);
 }
 puff(c,'mist',0,-8,145,42,0,.72);c.restore();
}
export function firePlume(c,x,y,time,w,h,reduced=false){
 c.save();c.translate(x,y);
 c.beginPath();c.rect(-w*1.5,-h*2,w*3,h*2+3);c.clip();
 light(c,0,-h*.3,w,'#fb6011',.65,h/w*.84);
 for(let i=0;i<19;i++){
  const t=(i*.218+(reduced?.5:time*1.83))%1;
  const dx=(grain(i+4)-.5)*w*.76*(1-t)+Math.sin(8*t+i)*w*t*.12;
  const size=w*(.48+grain(i+11)*.5)*(1-t*.6);
  puff(c,'flame',dx,-h*(.06+t*(.42+grain(i)*.52)),size,size*1.6,
   Math.sin(t*7+i)*.38,1-t*t);
 }
 light(c,0,-h*.13,w*.39,'#ffc031',.95,1.4);
 if(!reduced)for(let i=0;i<26;i++){
  const t=(time*1.6+i*.13)%1;
  c.fillStyle=t<.48?'#fff49f':'#ff7e34';
  c.fillRect((grain(i+20)-.5)*w*(.6+t),-t*h*(.5+grain(i)*.63),1.6,2+4*(1-t));
 }
 c.restore();
}

export function flight(c,shot,ice,reduced){
 const {from,to,lift,age,duration}=shot,t=saturate(age/duration);
 const color=ice?'#62dfff':'#ff6c23';
 for(let i=12;i>=0;i--){
  const u=t-i*.02;if(u<0)continue;
  const p=arcPoint(from,to,u,lift),a=1-i/13;
  const angle=Math.atan2(to.y-from.y-4*lift*(1-2*u),to.x-from.x);
  puff(c,ice?'mist':'flame',p.x,p.y,42,14+i*2,angle,.8*a);
  if(!reduced&&i%2)light(c,p.x,p.y+i*(grain(i)-.5),8,color,.65*a);
  if(i===0){
   light(c,p.x,p.y,29,color,.95);
   if(ice)shard(c,p.x-Math.cos(angle)*23,p.y-Math.sin(angle)*23,angle+Math.PI/2,15,38,shot.index);
   else puff(c,'flame',p.x,p.y,55,34,angle,1);
  }
 }
}
