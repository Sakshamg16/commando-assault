import {WORLD_WIDTH} from './data.js';

export const MILESTONES=[5,10,20,30,50];
export const CALLS={
 5:'Command here. Extra funds approved.',
 10:'Ten down. Quick reloads.',
 20:'Twenty down. Firepower boosted.',
 30:'Adrenaline! Go, go, go!',
 50:'Fifty down. Air support standing by.',
 51:"Copy, commander. We're inbound!"
};
export const newStreak=()=>({count:0,hands:0,power:0,rush:0,support:false,call:null});
export function adrenaline(g){return g.streak.rush>g.time;}
export function handlingSpeed(g){
 return g.streak.hands>g.time?1.7:adrenaline(g)?1.42:1;
}
export function streakPower(g){
 return g.streak.power>g.time?1.26:1;
}
function radio(g,level,reward){
 g.streak.call={level,reward,until:g.time+3};
 g.emit('radio',{level,reward,line:CALLS[level]});
}
export function creditStreak(g,e){
 const p=g.player;
 // Assists count on the life that made contact. A lethal round landing
 // after respawn cannot restart a broken streak from the previous life.
 if(!p.alive||e.team>=0||e.creditLife!==g.stats.deaths||e.counted||
   !(e.playerContribution>0)||!['boss','unit','turret','base'].includes(e.type))return;
 e.counted=true;
 const s=g.streak,k=++s.count;
 g.stats.bestStreak=Math.max(g.stats.bestStreak,k);
 if(!MILESTONES.includes(k))return;
 if(k===5){
  const bonus=5000+g.mission.id*1250;
  g.money+=bonus;g.stats.earned+=bonus;
  radio(g,k,'+$'+bonus.toLocaleString('en-US')+' FUNDS');
 }else if(k===10){
  s.hands=g.time+42;radio(g,k,'FAST SWAP + RELOAD');
 }else if(k===20){
  s.power=g.time+38;radio(g,k,'+26% DAMAGE');
 }else if(k===30){
  s.rush=g.time+21;radio(g,k,'ADRENALINE');
 }else{
  s.support=true;radio(g,k,'X  ·  CALL AIR SUPPORT');
 }
}

// A single wing crosses the marked strip. The planes, descending payloads
// and impacts use the same coordinates, including on sloped roads.
export function callSupport(g,aim){
 if(!g.streak.support||g.sortie||g.phase!=='playing'||!g.player.alive||g.stage==='entrance')return false;
 const x=Math.max(g.arenaLeft+230,Math.min(WORLD_WIDTH-230,
  Number.isFinite(aim)?aim:g.player.x+320*g.player.facing));
 const lane=g.player.lane;
 g.sortie={x,lane,age:0,next:0,floor:g.ground(x,lane),dir:x<g.player.x?-1:1};
 g.streak.support=false;g.stats.airCalls++;
 radio(g,51,'AIR SUPPORT INBOUND');
 return true;
}
export function supportMark(a,i){return a.x+(i-2)*92*a.dir;}
export function supportFlight(a,i,age=a.age){
 return {x:a.x+a.dir*((age-1.23)*575-i*134-64),y:a.floor-250-i*43-19*Math.sin((age-.45)*1.9)};
}
export function supportDrop(a,i){
 const time=1.23+(i-2)*.16;
 return {time,...supportFlight(a,0,time)};
}
export const descent=.52;
export function payloadPosition(g,a,i,age=a.age){
 const start=supportDrop(a,i),u=(age-start.time)/descent;
 if(u<0||u>1)return null;
 const dx=supportMark(a,i)-start.x;
 const y0=start.y+43,dy=g.ground(supportMark(a,i),a.lane)-35-y0;
 return {x:start.x+dx*u,y:y0+dy*(.14*u+.86*u*u),angle:Math.atan2(dy*(.14+1.72*u),dx)};
}
export function updateSupport(g,dt){
 const a=g.sortie;
 if(!a)return;
 a.age+=dt;
 if(a.age>=.6&&!a.entered){a.entered=true;g.soundAt('wing',a);}
 while(a.next<5&&a.age>=supportDrop(a,a.next).time+descent){
  const x=supportMark(a,a.next++),y=g.ground(x,a.lane)-35;
  // Support cannot start a streak on its own. Existing assists still pay.
  g.explode(x,y,156,1460,1,false,{team:1,lane:a.lane,shooter:'unit',kind:'bomb',structure:.79});
 }
 if(a.age>=2.93)g.sortie=null;
}
