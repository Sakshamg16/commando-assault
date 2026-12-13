import {drawSprite} from './assets.js';
import {counterBands} from './countermoves.js';

const cues={
 gust:['#f8dd92','JUMP  ·  ROTOR WASH'],
 frost:['#a5efff','DUCK  ·  ICE BEAM'],
 icicles:['#a5efff','MOVE  ·  FALLING ICE'],
 pulse:['#77f5ff','DUCK  ·  EMP'],
 quake:['#ffcd6e','JUMP  ·  AFTERSHOCK'],
 fissure:['#ff9157','JUMP  ·  FIRE WAVE'],
 blades:['#f19bff','MOVE OR HIT THE CORE'],
};

export function drawCounter(c,g,boss,reduced){
 const a=boss.counter,{kind,x,width,dir,age,warning}=a;
 const [color,label]=cues[kind],charge=Math.min(age/warning,1);
 const active=age>=warning,progress=active?(age-warning)/a.travel:0;
 const floor=xx=>g.ground(xx,boss.lane);
 const bands=counterBands(a,progress);
 c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=color;c.fillStyle=color;
 const line=(x1,y1,x2,y2)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
 if(kind==='pulse'||kind==='frost'){
  const y=floor(x)-78,start=x-width/2,end=x+width/2;
  if(active){
   c.globalAlpha=.55;c.lineWidth=13;line(start,y,end,y);
   c.globalAlpha=.95;c.strokeStyle='#fff';c.lineWidth=3;line(start,y,end,y);
   c.strokeStyle=color;
   if(kind==='pulse'){
    for(const side of [-1,1]){
     c.beginPath();c.moveTo(start,y);c.lineWidth=1.6;
     for(let i=1;i<=54;i++){
      const spark=Math.sin(i*431+(reduced?0:Math.floor(progress*6)))*9;
      c.lineTo(start+width*i/54,y+side*(7+spark));
     }
     c.stroke();
    }
   }else for(let i=0;i<14;i++){
    const xx=start+width*(i+progress)/14;
    c.save();c.translate(xx,y);c.rotate(Math.PI/4);c.fillRect(-5,-5,10,10);c.restore();
   }
  }else{
   c.lineWidth=2;c.setLineDash([14,7]);c.globalAlpha=.46+charge*.5;
   line(start,y,end,y);c.setLineDash([]);
   for(const xx of [start,end]){c.beginPath();c.arc(xx,y,3+charge*7,0,Math.PI*2);c.fill();}
  }
 }else if(kind==='icicles'||kind==='blades'){
  for(const [xx,r,,h] of bands){
   const y=floor(xx),tip=active?y:y-h+charge*38;
   c.globalAlpha=active?.32:.08+.1*charge;c.fillRect(xx-r,y-h,r*2,h);
   c.globalAlpha=.9;c.lineWidth=2;line(xx-r,y-5,xx+r,y-5);
   if(kind==='blades'){
    // A curved blade and crossguard distinguish the interruptible strike.
    c.save();c.translate(xx,tip);c.scale(1,active?1:.3+charge*.09);
    const light=c.createLinearGradient(-19,0,19,0);
    light.addColorStop(0,'#7132ba');light.addColorStop(.4,'#efadff');light.addColorStop(.7,'#fff6fe');light.addColorStop(1,'#8d2794');
    c.fillStyle=light;c.strokeStyle='#ffdaff';
    c.beginPath();c.moveTo(18,0);c.quadraticCurveTo(-11,-50,-13,-164);
    c.lineTo(9,-164);c.quadraticCurveTo(6,-51,18,0);c.fill();c.stroke();
    c.fillStyle='#562b52';c.fillRect(-9,-224,14,60);c.strokeStyle='#ffc677';
    for(let i=0;i<5;i++)line(-9,-176-i*10,5,-184-i*10);
    c.lineWidth=7;line(-29,-165,24,-165);c.restore();
    continue;
   }
   for(let i=-1;i<=1;i++){
    const dx=xx+i*r*.63,yy=tip-Math.abs(i)*15;
    const length=active?h:30+15*charge;
    c.fillStyle=color;c.beginPath();c.moveTo(dx,yy);c.lineTo(dx-11,yy-length);
    c.lineTo(dx+11,yy-length);c.closePath();c.fill();
    c.fillStyle='#548ec3';c.beginPath();c.moveTo(dx,yy);c.lineTo(dx+2,yy-length);
    c.lineTo(dx+11,yy-length);c.closePath();c.fill();
    c.strokeStyle='#ffffffca';line(dx,yy-6,dx+1,yy-length+3);
   }
   c.fillStyle=color;c.strokeStyle=color;
  }
 }else{
  const split=kind==='fissure',reach=split?width:width/2;
  const sign=kind==='quake'?-dir:dir;
  if(!active){
   c.lineWidth=2;c.globalAlpha=.4+charge*.5;
   for(let d=-reach;d<=reach;d+=34){
    const xx=x+d,y=floor(xx)-10,dx=(split?Math.sign(d):sign)*9;
    line(xx,y-6,xx+dx,y);line(xx+dx,y,xx,y+6);
   }
  }
  for(const [xx,r,,height] of bands){
   const y=floor(xx),direction=split?Math.sign(xx-x):sign;
   c.save();c.translate(xx,y);c.scale(direction||1,1);
   c.globalAlpha=active?.7:.32;
   const light=c.createLinearGradient(0,0,0,-height);
   light.addColorStop(0,color);light.addColorStop(1,color+'00');
   c.fillStyle=light;c.fillRect(-r,-height,r*2,height);
   c.lineWidth=active?3:1.6;
   if(split){
    drawSprite(c,'specialist-effects',5,0,1,57,31);
    for(let i=0;i<5;i++){
     const t=reduced?.45:(age*3+i*.23)%1;
     const px=18-i*9,top=-height*(.48+.5*Math.sin(t*Math.PI));
     c.fillStyle=i%2?'#ff7923':'#ffda61';
     c.beginPath();c.moveTo(px+7,-5);c.quadraticCurveTo(px+9,top*.65,px-18,top);
     c.quadraticCurveTo(px,top*.35,px-9,-3);c.fill();
    }
   }else if(kind==='quake'){
    drawSprite(c,'siege-effects',9,0,0,60,height);
    for(let i=0;i<9;i++){
     const t=reduced?.45:(age*3+i*.37)%1;
     c.fillStyle=i%2?'#ffb850':'#ffdc99';
     c.fillRect(17-t*70,-4*t*(1-t)*height,4+i%3,5);
    }
   }else for(let i=0;i<5;i++){
    const phase=reduced?0:Math.sin(age*21+i*3);
    const dy=-height*(.13+.17*i);
    c.beginPath();c.moveTo(-r+phase*6,dy);
    c.quadraticCurveTo(r,dy+phase*6,r*.7,dy-7);c.stroke();
   }
   c.restore();
  }
 }
 if(!active&&g.player.lane===boss.lane&&Math.abs(g.player.x-x)<width+230){
  const cx=Math.max(g.camera.x+117,Math.min(g.camera.x+907,x));
  const y=floor(x)-(a.marks.length>1?a.height+29:143);
  c.globalAlpha=1;c.fillStyle='#14201eef';c.fillRect(cx-107,y-17,214,26);
  c.fillStyle=color;c.font='800 14px "Barlow Condensed",Arial,sans-serif';c.textAlign='center';
  c.fillText(label,cx,y);c.fillRect(cx-107,y+6,214*charge,3);
 }
 c.restore();
}
