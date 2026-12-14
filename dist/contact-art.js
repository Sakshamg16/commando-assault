import {light,grain,puff,shard} from './element-art.js';

function pulse(c,hit,t){
 const r=18+153*(1-(1-t)**2);
 c.lineWidth=3.4-2*t;c.strokeStyle='#dcff99';
 c.beginPath();c.ellipse(0,0,r,r*.19,0,0,Math.PI*2);c.stroke();
 light(c,0,0,r,'#befd57',1-t,.24);
 for(const side of [-1,1])puff(c,'dust',side*r,-13,118,58,-side*.4,.86);
}
export function blackout(c,e,g,reduced){
 if(!(e.blackoutUntil>g.time)||e.hp<=0)return;
 const step=reduced?0:Math.floor(g.time*24),w=e.w*.42,y=e.y-e.h*.64;
 c.save();c.translate(e.x,y);
 const age=Math.min(1,(e.blackoutUntil-g.time)*4);
 light(c,0,0,w*1.4,'#be6bfa',age*.55,.66);
 c.strokeStyle='#ead9ff';c.lineWidth=1.9;c.globalAlpha*=age;
 for(let j=0;j<2;j++){
  c.beginPath();c.moveTo(-w,0);
  for(let i=1;i<=13;i++)c.lineTo(w*(i/6.5-1),(grain(step+i*23+j)-.5)*w*.65-5*j);
  c.stroke();
 }
 c.restore();
}
export function drawContact(c,h,reduced){
 const m=h.material,t=h.age/h.life,a=1-t;
 if(t>=1)return;
 c.save();c.translate(h.x,h.y);c.scale(h.dir||1,1);c.globalAlpha*=a;
 if(h.kind==='pulse'){pulse(c,h,t);c.restore();return;}
 if(m==='shield'){
  light(c,0,0,41,'#54cfff',a,.72);
  for(let i=0;i<3;i++){
   c.strokeStyle=i%2?'#ddfaff':'#62cedb';c.lineWidth=1.8;c.beginPath();
   const r=6+18*t+i*5;
   c.ellipse(0,0,r*.54,r,0,1.95,4.5);c.stroke();
  }
 }else if(m==='cloth'){
  puff(c,'dust',-12*t,-10*t,26+t*32,15+t*22,.3,.59);
  for(let i=0;i<(reduced?2:5);i++){
   const x=-t*grain(h.seed+i)*34,y=t*(grain(h.seed+21+i)-.5)*34;
   c.fillStyle=i%2?'#eddebb':'#6f655a';c.fillRect(x,y,3,1.6);
  }
 }else{
  const hard=m==='steel',ice=m==='ice',hot=m==='basalt';
  if(hard||hot||ice)light(c,0,0,21+11*t,ice?'#85d6ff':hard?'#ffb952':'#ff700d',a*a,.87);
  puff(c,ice?'mist':hot?'flame':'dust',9*t,-14*t,34+t*39,28+t*19,-.82,hard?.28:.69);
  for(let i=0;i<(reduced?3:hard?10:7);i++){
   const n=grain(h.seed+i*2),k=grain(h.seed+i*2+1);
   const dx=(n-.2)*(hard?89:61),dy=-k*(hard?76:58);
   const x=dx*t,y=dy*t+46*t*t;
   if(ice)shard(c,x,y,i+t*7,3+n*3,7+k*9,i%5);
   else if(hard||hot){
    const len=a*(.08+n*.16);
    c.strokeStyle=i%3?'#ffaa4d':'#fff8c8';c.lineWidth=1+n;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-dx*len,y-(dy+75*t)*len);c.stroke();
    if(hot)puff(c,'flame',x,y,21*a,11*a,t+i,.74);
   }else{
    c.save();c.translate(x,y);c.rotate(t*9+i);
    c.fillStyle=m==='stone'?'#594d44':'#68452b';c.fillRect(-3,-2,3+n*5,2+k*3);
    c.fillStyle=m==='stone'?'#d2c6ac':'#ce9869';c.fillRect(-3,-2,3+n*4,1.4);c.restore();
   }
  }
 }
 c.restore();
}
