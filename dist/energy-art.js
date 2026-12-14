import {grain,light,saturate} from './element-art.js';
import {moves,energyFocus,ease} from './fighters.js';

const tau=Math.PI*2;

// Deep blue edge against the snow, hot white core, and a few filaments
// rotating at different depths. The white core is the projectile's hit area.
function sphere(c,x,y,r,time,reduced){
 if(r<.4)return;
 c.save();c.translate(x,y);
 const t=reduced?0:time;
 light(c,0,0,r*3.6,'#2073ff',.84);
 const core=c.createRadialGradient(-r*.13,-r*.12,0,0,0,r);
 for(const [at,color] of [[0,'#ffffff'],[.44,'#efffff'],[.65,'#89faff'],[.85,'#1196ff'],[1,'#122eae']])core.addColorStop(at,color);
 c.fillStyle=core;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
 c.lineCap='round';
 for(let i=0;i<6;i++){
  const theta=t*(i%2?-6:7)+i*2.4,rad=r*(.86+.055*i+.025*Math.sin(17*t+i));
  c.strokeStyle=i%2?'#aefeff':'#ffffff';c.lineWidth=r*(.04+.017*(i%3));
  c.beginPath();c.ellipse(0,0,rad,rad*(i%2?.79:.97),i*1.18,theta,theta+1.8);c.stroke();
 }
 light(c,-r*.14,-r*.1,r*1.2,'#95faff',.47);
 c.restore();
}

export function drawGather(c,e,reduced){
 const age=e.attack.age,release=moves.energy.beats[0],time=reduced?0:age;
 const charge=ease(age/.89),r=charge*17+Math.sin(time*22)*charge;
 const {x,y}=energyFocus(e);
 if(age>=release){
  const fade=1-ease((age-release)/.24);
  if(!fade)return;
  c.save();c.translate(x,y);c.rotate(e.attack.angle);c.globalAlpha=fade;
  light(c,-4,0,39,'#54cbff',.9);
  c.strokeStyle='#abf9ff';c.lineWidth=1+2*fade;
  c.beginPath();c.ellipse(-3,0,15-9*fade,46-24*fade,0,0,tau);c.stroke();c.restore();
  return;
 }
 c.save();c.translate(x,y);
 // The particles spiral inward while the hands draw back.
 if(!reduced)for(let i=0;i<21;i++){
  const u=(time*1.8+grain(i+1))%1,theta=i*2.4+u*1.26+time;
  const dist=r+(1-u)**2*(32+grain(i+17)*33);
  c.save();c.rotate(theta);c.globalAlpha=Math.sin(u*Math.PI)*ease(age/.2);
  c.strokeStyle=i%2?'#39ceff':'#f4ffff';c.lineWidth=1+i%3*.55;c.lineCap='round';
  c.beginPath();c.moveTo(dist,0);c.quadraticCurveTo(dist+3,-3,dist+6,-6);c.stroke();c.restore();
 }
 c.restore();
 sphere(c,x,y,r,time,reduced);
 if(age>=moves.energy.lock)light(c,x,y,70,'#6beaff',.48,.13);
}

export function drawEnergyBall(c,b,reduced){
 const t=reduced?0:b.age;
 const length=Math.min(120,b.travel),r=b.r*1.5;
 c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));
 if(length>1){
  const wake=c.createLinearGradient(-length,0,0,0);
  wake.addColorStop(0,'#1424ba00');wake.addColorStop(.36,'#073aed85');
  wake.addColorStop(.86,'#22ceffed');wake.addColorStop(1,'#eeffff');
  c.fillStyle=wake;c.beginPath();c.moveTo(-length,0);
  c.bezierCurveTo(-length*.58,5,-26,-20,0,-r);
  c.lineTo(0,r);c.bezierCurveTo(-36,17,-length*.63,-3,-length,0);c.fill();
  c.lineCap='round';
  for(let i=0;i<9;i++){
   const a=t*17+i*2.4,far=-length*(.53+grain(i)*.47),s=Math.sin(a);
   c.strokeStyle=i%3?'#6defff97':'#eeffffc7';c.lineWidth=i%3?1.2:2.6;
   c.beginPath();c.moveTo(0,s*14);c.bezierCurveTo(far*.27,s*24,far*.6,Math.cos(a)*9,far,s*3);c.stroke();
  }
  if(!reduced)for(let i=1;i<=14;i++){
   const u=(grain(i)+t*1.5)%1,d=-length*u;
   c.globalAlpha=1-u;c.fillStyle=i%2?'#1b9eff':'#bcffff';
   c.fillRect(d,Math.sin(i*2.6)*(14+u*13),3+i%5,1.6);
  }
  c.globalAlpha=1;
 }
 sphere(c,0,0,r,t,reduced);
 if(b.reflected){
  light(c,0,0,r*2.5,'#32ffff',.76);c.lineWidth=2;c.strokeStyle='#afffee';
  for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,r+5,t*9+i*2.094,t*9+i*2.094+1.5);c.stroke();}
 }
 c.restore();
}

export function drawEnergyBreak(c,hit,reduced){
 const u=saturate(hit.age/.18),r=13+Math.sqrt(u)*(reduced?12:32);
 c.save();c.translate(hit.x,hit.y);c.globalAlpha=1-u;
 light(c,0,0,r*2.4,'#127bff',.92);
 c.strokeStyle='#70eaff';c.lineWidth=4*(1-u)+.5;
 c.beginPath();c.ellipse(0,0,r*.7,r,0,0,tau);c.stroke();
 if(!reduced)for(let i=0;i<13;i++){
  c.rotate(2.4);
  const d=r*(.72+grain(i)*.72);
  c.fillStyle=i%2?'#bcffff':'#2bbcff';
  c.beginPath();c.moveTo(d,0);c.lineTo(d*.35,-2);c.lineTo(d*.39,2);c.fill();
 }
 sphere(c,0,0,18*(1-u),hit.age,reduced);
 c.restore();
}
