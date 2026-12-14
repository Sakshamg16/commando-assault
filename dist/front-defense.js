import {frontLimit} from './campaign.js';
import {DIFFICULTY,WORLD_WIDTH} from './data.js';
import {spawnSpecialist} from './specialists.js';

// A reserve belongs to one fort. Once it has marched out, retaking the same
// ground cannot summon a second section. Outer forts are encountered first.
const reserveTiers=[[3],[0,2],[0,2,3],[0,1,2,3],[0,1,2,3,4]];
const sections=[
 ['shield','outrider'],
 ['shield','cryo','grenadier'],
 ['engineer','marksman','grenadier','medium'],
 ['sapper','cinder','heavy','raider','artillery'],
 ['engineer','cryo','heavy','cinder','marksman','artillery','medium','grenadier'],
];
const variants={shield:8,grenadier:9,marksman:12,raider:13,sapper:14};
const vehicles={medium:6,heavy:7,artillery:8,fighter:9};

export function updateReserves(g,dt,bases){
 if(g.difficulty===DIFFICULTY.recruit)return;
 g.reserveTimer-=dt;
 if(g.reserveTimer>0)return;
 g.reserveTimer=.5;
 const mission=g.mission.id;
 for(const base of bases){
  const local=g.entities.filter(e=>e.hp>0&&e.lane===base.lane);
  const fort=local.filter(e=>e.team<0&&(e.type==='turret'||e.type==='base'))
   .reduce((outer,e)=>e.x<outer.x?e:outer,base);
  if(fort.reserveSpent||!reserveTiers[mission].includes(fort.tier??4))continue;
  const attackers=local.filter(e=>e.team>0&&e.type==='unit');
  if(g.player.alive&&g.player.lane===base.lane)attackers.push(g.player);
  if(!attackers.some(e=>Math.abs(e.x-fort.x)<fort.range+120))continue;
  const defenders=local.filter(e=>e.team<0&&e.type==='unit');
  const start=Math.min(WORLD_WIDTH-40,fort.x+190);
  // Bring replacements up behind the line of contact, even if the commando
  // has slipped past the fort. A cut-off HQ cannot deploy on top of a player.
  if(attackers.some(e=>e.x>start-130))continue;
  const cap=Math.min(base.backup?3:4,frontLimit(g)-defenders.length);
  if(cap<2)continue;
  fort.reserveSpent=true;g.stats.reserveSections++;
  const roster=sections[mission];
  // Later fronts rotate the reserve roster by battery type. No
  // position gets more than four responders, even in the Stronghold.
  const offset=mission===4&&fort.tier===2?4:0;
  const roles=roster.slice(offset,offset+cap);
  if(mission===3&&roles.length===4&&fort.tier===3)roles[3]=roster[4];
  if(mission>=2&&attackers.filter(e=>e.air&&Math.abs(e.x-fort.x)<fort.range+150).length>=2){
   const escort=roles.indexOf(mission===3?'raider':'grenadier');
   if(escort>=0)roles[escort]='fighter';
  }
  for(const [i,role] of roles.entries()){
   const x=Math.min(WORLD_WIDTH-32,start+i*85);
   if(role in variants)g.spawnEnemyVariant(variants[role],base.lane,x);
   else if(role in vehicles)g.spawnUnit(vehicles[role],-1,base.lane,x);
   else if(!defenders.some(e=>e.role===role&&Math.abs(e.x-fort.x)<620))spawnSpecialist(g,role,base.lane,x);
  }
 }
}

// These batteries spend an existing volley on two marked strips. The centre
// stays open. Later suppressors fire the two halves in quicker succession.
export function rocketBrackets(g,tower,target){
 if(g.difficulty===DIFFICULTY.recruit||tower.team>=0||target.air)return null;
 const mission=g.mission.id,cycle=tower.attackCycle||0;
 const siege=mission>=2&&tower.pattern==='siege',suppressor=mission>=3&&tower.pattern==='sweep';
 if(!(siege||suppressor)||cycle%2!==0)return null;
 const span=tower.splash+55;
 const minCenter=Math.max(25,tower.x-tower.range)+span;
 const maxCenter=Math.min(WORLD_WIDTH-25,tower.x+tower.range)-span;
 // Move the whole pattern inside its range rather than collapsing both marks
 // onto the same boundary and losing the escape route.
 const center=Math.max(minCenter,Math.min(maxCenter,target.x+span*tower.team));
 const forward=center+span*tower.team,rear=center-span*tower.team;
 return cycle%4===0?[forward,rear]:[rear,forward];
}

export function bracketX(tower,shot){
 return tower.attack.marks[shot<Math.ceil(tower.burstCount/2)?0:1];
}

// On the final front a mortar can reach the commando or artillery sheltering
// behind a ground screen. It still tracks, signals and commits on the usual beat.
export function rearContact(tower,contacts){
 const side=tower.team;
 let lead=-Infinity;
 for(const t of contacts){
  if(t.type==='unit'&&!t.air)lead=Math.max(lead,(tower.x-t.x)*side);
 }
 let best=null,distance=Infinity;
 for(const t of contacts){
  if(t.type!=='player'&&t.unitIndex!==8)continue;
  const depth=(tower.x-t.x)*side;
  if(lead-depth<90)continue;
  const d=Math.abs(t.x-tower.x);
  if(d<distance){best=t;distance=d;}
 }
 return best;
}

// A surviving forward barbette can call the final mortar onto its own front.
// The gun needs a fresh sighting for each volley and cannot continue spotting
// through a destroyed outpost. The launched rounds still follow fixed arcs.
export function spottedContact(g,mortar,targets){
 if(mortar.pattern!=='mortar'||mortar.team>=0||g.mission.id!==4||g.difficulty===DIFFICULTY.recruit)return null;
 const spotter=targets.find(t=>t.type==='turret'&&t.team===mortar.team&&t.hp>0&&
  t.lane===mortar.lane&&t.x<mortar.x&&targets.some(e=>!e.air&&g.canEngage(t,e)));
 if(!spotter)return null;
 const contacts=targets.filter(t=>!t.air&&t.type!=='hazard'&&g.canEngage(spotter,t));
 const target=rearContact(spotter,contacts)??contacts.reduce((best,e)=>
  !best||Math.abs(e.x-spotter.x)<Math.abs(best.x-spotter.x)?e:best,null);
 return target?{target,spotter}:null;
}
