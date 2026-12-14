import {fortificationWidth,fortificationIndex} from './fortification-rig.js';
const limit=(x,l,h)=>Math.max(l,Math.min(h,x));
const snow=g=>g.mission.id===1||g.mission.id===4;

// World space records only. Nothing in this layer is collidable, and no
// canvas or actor reference needs to survive a checkpoint rewind.
export const newBattlefield=()=>({marks:[],bursts:[],wrecks:[]});
function surface(g,x,y,lane){
 if(lane!=null)return lane;
 let best=0;
 for(let i=1;i<g.mission.lanes;i++)
  if(Math.abs(g.ground(x,i)-y)<Math.abs(g.ground(x,best)-y))best=i;
 return best;
}
export function flinch(g,e,dir,strength,blast=false){
 if(e.hp<=0||!(e.type==='player'||e.type==='unit'&&e.sprite<0&&e.role!=='mine'))return;
 const old=e.flinch;
 if(old&&g.time-old.start<.13&&old.strength>=strength)return;
 e.flinch={start:g.time,dir:Math.sign(dir)||-e.facing,strength,blast,duration:blast?.45:.24};
}
export function reaction(e,time){
 const a=e.flinch;
 if(!a||time<=a.start)return 0;
 const t=(time-a.start)/a.duration;
 if(t>=1)return 0;
 // Snap away from the blast, bend through the knees and settle more slowly.
 return Math.sin(Math.PI*t**.63)*(1-t*.52)*a.strength;
}
export function blastField(g,x,y,r,lane){
 if(r<25||!Number.isFinite(x+y+r))return;
 const front=surface(g,x,y,lane),floor=g.ground(x,front);
 for(const e of [...g.entities,g.player]){
  if(e.lane!==front||e.hp<=0||e.sprite>=0)continue;
  const d=Math.hypot(e.x-x,e.y-e.h*.52-y);
  if(d<r+117)flinch(g,e,e.x-x,limit((r+140-d)/145,.15,1),true);
 }
 if(Math.abs(floor-y)>r*1.25+34)return;
 const state=g.battlefield;
 const size=limit(r*(.73-.28*Math.abs(floor-y)/r),18,102);
 const mark=state.marks.find(m=>m.lane===front&&Math.abs(m.x-x)<Math.max(30,m.r*.68));
 if(mark){
  mark.r=Math.max(size,mark.r);mark.at=g.time;
 }else{
  state.marks.push({lane:front,x,r:size,at:g.time,seed:g.cosmeticRandom()*365});
  if(state.marks.length>150)state.marks.shift();
 }
 if(!state.bursts.some(b=>b.lane===front&&Math.abs(b.x-x)<42&&g.time-b.at<.15)){
  state.bursts.push({x,y:floor,lane:front,r:size,at:g.time,snow:snow(g),seed:g.cosmeticRandom()*47});
  if(state.bursts.length>24)state.bursts.shift();
 }
}

export function storeWreck(g,e){
 const d=e.death;
 if(!d||d.recorded||e.role==='mine'||e.unitIndex===3||d.family==='infantry')return;
 const fort=d.family==='structure';
 const w=fort?fortificationWidth(e):e.w,h=e.h;
 const atlas=fort?'fortifications':e.specialist?'front-specialists':e.patrol?'patrol':e.flight?'helicopter-crew':'vehicles';
 const index=fort?fortificationIndex(e):e.specialist?e.row*3:e.patrol?g.mission.id:e.flight?0:e.sprite;
 const {wrecks}=g.battlefield;
 // A newer pile can replace loose vehicles in the same space. Keep the
 // silhouette of every fallen fort for the entire mission.
 if(!fort){
  const old=wrecks.findIndex(o=>!o.fort&&o.lane===e.lane&&Math.abs(o.x-d.x)<49&&g.time-o.at>2);
  if(old>=0)wrecks.splice(old,1);
  if(wrecks.length>=64)wrecks.splice(wrecks.findIndex(o=>!o.fort),1);
 }
 d.recorded=true;
 const facing=e.flight?1:e.facing;
 const rallied=e.type==='turret'&&e.team<0&&e.playerContribution>0;
 const item={rallied,fort,atlas,index,w,h,at:g.time,lane:e.lane,x:d.x,y:g.ground(d.x,e.lane),
  facing,aim:e.aim,team:e.team,dir:d.dir,id:e.id,air:!!e.air,seed:g.cosmeticRandom()*27};
 wrecks.push(item);
 if(fort)return;
 blastField(g,item.x,item.y,w*.57,e.lane);
 if(e.air){
  g.particles.push({x:item.x,y:item.y-h*.32,vx:0,vy:0,life:.58,max:.58,r:w*.48,blast:true,paintedBlast:true});
  g.soundAt('crash',e,{large:w>160},item.x);
 }
}

export function updateBattlefield(g){
 const state=g.battlefield;
 state.bursts=state.bursts.filter(b=>g.time-b.at<1.05);
 for(const w of state.wrecks){
  if(!w.fort||w.landed||g.time-w.at<.78)continue;
  w.landed=true;
  blastField(g,w.x+w.dir*w.w*.28,w.y-4,w.w*.72,w.lane);
  g.soundAt('collapse',w);
  if(w.lane===g.player.lane&&Math.abs(g.player.x-w.x)<640)g.screenShake=Math.max(g.screenShake,4);
 }
}
