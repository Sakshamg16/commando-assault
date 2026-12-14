// Front 1 is the bottom road, front 3 is the upper pass. Losing an HQ
// cuts its service on every road, including reserve and interception calls.
export const SERVICES=['Artillery','Armor','Air'];
export const supportOnline=(g,lane)=>g.front?.links?.[lane]!==false;

export function troopAllowed(g,index){
 if(!g.front?.links)return true;
 if(index===9||index===10)return supportOnline(g,2);
 if(index===8)return supportOnline(g,0);
 if(index>=5&&index<=7)return supportOnline(g,1);
 return true;
}
export function variantAllowed(g,index){
 return index===13?supportOnline(g,2):index!==9||supportOnline(g,0);
}
export function specialistAllowed(g,role){
 return role==='cryo'?supportOnline(g,1):role!=='cinder'||supportOnline(g,0);
}
export function disableLink(g,base){
 const state=g.front;
 if(!state?.links||base.team>=0||base.type!=='base'||!state.links[base.lane])return;
 const lane=base.lane;
 state.links[lane]=false;
 state.order.push(lane);
 if(lane===0)for(const e of g.entities){
  if(e.hp<=0||e.team>=0)continue;
  if(e.pattern==='mortar'||e.unitIndex===8||e.role==='cinder'){
   e.offline=true;e.attack=null;e.flash=0;
  }
 }
 g.emit('supplyCut',{lane,service:SERVICES[lane]});
}
export function updateOffline(g,e,dt){
 // Surviving mobile artillery withdraws when its support line falls.
 // Fixed mortars stay visible and can still be destroyed for supplies.
 if(e.type!=='unit')return;
 e.vx=68;e.facing=1;e.x+=dt*e.vx;e.y=g.ground(e.x,e.lane);
 if(e.x>g.front.exit){e.hp=0;e.departed=true;}
}

// A shield leads each close formation. Its supporting fighters keep a
// measured interval behind it until the formation reaches contact.
export function callGuard(g,lane,room){
 const f=g.front;
 if(!f.links||f.guards[lane]||room<3||g.stage!=='stronghold')return;
 const p=g.player;
 if(!p.alive||p.lane!==lane||p.x<2020)return;
 const fort=g.entities.filter(e=>e.team<0&&e.hp>0&&e.lane===lane&&(e.type==='turret'||e.type==='base'))
  .sort((a,b)=>a.x-b.x)[0];
 if(!fort||p.x>fort.x-200)return;
 const x=Math.min(fort.x-125,Math.max(fort.x-490,p.x+555));
 const group=[[8,2,10],[8,3,12],[8,4,10]][lane];
 let leader=null;
 for(const [i,index] of group.entries()){
  const e=g.spawnEnemyVariant(index,lane,x+i*75);
  if(i===0)leader=e;
  e.elite=true;e.formation={leader:leader.id,offset:i*75,pace:e.speed};
  e.name=['Gate Guard','Vanguard','Honor Guard'][i];
  e.hp=e.maxHp=Math.round(e.maxHp*1.17);
 }
 f.guards[lane]=true;
 g.stats.guardFormations++;
 g.emit('guardArrival',{lane});
}
export function keepFormation(g,e,targets){
 const group=e.formation;
 if(!group)return;
 const lead=targets.find(t=>t.id===group.leader&&t.hp>0);
 if(!lead||targets.some(t=>t.team>0&&t.hp>0&&Math.abs(t.x-lead.x)<360)){
  e.speed=group.pace;e.formation=null;return;
 }
 const dx=e.x-lead.x-group.offset;
 e.speed=Math.max(0,Math.min(group.pace*1.1,41+dx*2));
}
