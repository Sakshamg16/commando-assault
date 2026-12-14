import {escortRepair} from './specialists.js';

// Military Complex has one repair crew. Each sortie carries parts for one tower.
export function dispatchRepairTruck(game,dt,bases){
 game.repairTimer-=dt;
 if(game.repairTimer>0)return;
 game.repairTimer=1;
 if(game.entities.some(e=>e.role==='repair' && e.hp>0))return;
 const target=game.entities.filter(e=>e.type==='turret' && e.team<0 && e.hp>0 &&
  e.hp<e.maxHp*.92 && !game.front.features.some(s=>s.kind==='generator'&&s.lane===e.lane&&s.hp<=0) &&
  e.lane!==game.player.lane && bases.some(b=>b.lane===e.lane))
  .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
 if(!target)return;
 const base=bases.find(b=>b.lane===target.lane);
 const hp=Math.round(670*game.difficulty.enemy*game.threat.hp);
 const x=base.x-80;
 const truck={id:game.nextId++,name:'Repair truck',type:'unit',role:'repair',team:-1,
  sprite:2,lane:target.lane,x,y:game.ground(x,target.lane),w:104,h:65,hp,maxHp:hp,
  speed:105,facing:-1,vx:0,frame:0,flash:0,cooldown:0,homeX:base.x,targetId:target.id,
  repairStage:'approach',serviceTime:0};
 game.entities.push(truck);escortRepair(game,truck);
 game.repairTimer=45;
 game.stats.repairSorties++;
 game.toast(`REPAIR TRUCK · FRONT ${target.lane+1}`,game.player.x,game.player.y-95,'#ffe29c');
 game.emit('repairDispatch',{lane:target.lane});
}

export function moveRepairTruck(game,truck,dt){
 const tower=game.entities.find(e=>e.id===truck.targetId);
 const offline=game.front.features.some(s=>s.kind==='generator'&&s.lane===truck.lane&&s.hp<=0);
 if(offline || !tower || tower.hp<=0 || tower.hp>=tower.maxHp)truck.repairStage='return';
 const returning=truck.repairStage==='return';
 const destination=returning?truck.homeX:tower.x+tower.w*.5+truck.w*.5;
 const dx=destination-truck.x;
 if(Math.abs(dx)>1){
  truck.facing=Math.sign(dx);truck.vx=truck.facing*truck.speed;
  truck.x+=truck.facing*Math.min(Math.abs(dx),truck.speed*dt);
  truck.y=game.ground(truck.x,truck.lane);
  return;
 }
 if(returning){truck.hp=0;truck.departed=true;return;}
 truck.repairStage='service';
 truck.serviceTime+=dt;
 if(truck.serviceTime>=4){
  tower.hp=Math.min(tower.maxHp,tower.hp+tower.maxHp*.18);
  truck.repairStage='return';game.stats.repairsCompleted++;
  game.toast('TOWER REPAIRED',tower.x,tower.y-tower.h-25,'#ffe29c');
 }
}
