import {WORLD_WIDTH} from './data.js';
import {beginCounter} from './countermoves.js';
// The opening is a single sweep. The second attack sweeps out and back with
// a short rest at the turn. Both commit their bearing before the first orb.
const SWEEP = [-.30, -.20, -.10, 0, .10, .20, .30];
const RETURN_SWEEP = [-.32, -.16, 0, .16, .32, .32, .16, 0, -.16, -.32];
export function samuraiPattern(phase) {
 return phase === 2 ? RETURN_SWEEP : SWEEP;
}

export function samuraiPort(boss) {
 return {x:boss.x + boss.facing * boss.w * .216, y:boss.y - boss.h * .26, radius:Math.min(18,boss.h * .073)};
}

// First contact along a shot with a circular bolt or exposed core.
export function portContact(x, y, endX, endY, port) {
 const dx=endX-x, dy=endY-y, ox=x-port.x, oy=y-port.y;
 const a=dx*dx+dy*dy, b=ox*dx+oy*dy, c=ox*ox+oy*oy-port.radius*port.radius;
 if(c<=0)return 0;
 const disc=b*b-a*c;
 if(a===0||disc<0)return false;
 const t=(-b-Math.sqrt(disc))/a;
 return t>=0&&t<=1?t:false;
}

export function updateSamurai(game, boss, target, dt) {
 const state=boss.duel;
 if(!boss.opening && state.phase===1 && boss.hp<=boss.maxHp*.68){
  state.phase=2;
  state.stage='advance';
  state.timer=0;
  game.emit('samuraiShift');
 }
 state.timer-=dt;
 if(state.stage==='advance'){
  if(boss.encounter?.phase===3&&target){
   // The mask gives up its braced sweep for a committed charge.
   const dir=Math.sign(target.x-boss.x)||boss.facing;
   boss.facing=dir;boss.x=Math.min(WORLD_WIDTH-100,Math.max(game.arenaLeft+100,boss.x+dir*dt*37));
   return;
  }
  if(!target){
   const p=game.player;
   boss.facing=p.alive&&p.lane===boss.lane&&p.x>boss.x?1:-1;
   boss.vx=boss.speed*boss.facing;
   boss.x=Math.min(WORLD_WIDTH-100,Math.max(game.arenaLeft+100,boss.x+boss.vx*dt));
   boss.y=game.ground(boss.x,boss.lane)-120;
   return;
  }
  if(state.timer>0)return;
  boss.facing=target.x>=boss.x?1:-1;
  const muzzle=game.muzzle(boss);
  state.bearing=Math.atan2(game.aimHeight(target)-muzzle.y,target.x-muzzle.x);
  state.stage='brace';
  state.timer=state.phase===1?1.35:1.05;
  state.shot=0;
  game.soundAt('bossWindup',boss,{kind:'samurai',duration:state.timer});
  boss.aim=state.bearing;
  return;
 }
 if(state.timer>0)return;
 if(state.stage==='recovery'){
  state.stage='advance';
  return;
 }
 const offsets=samuraiPattern(state.phase);
 const angle=state.bearing+boss.facing*offsets[state.shot];
 const spirit=game.stage==='lastStand'&&offsets[state.shot]===0;
 boss.aim=angle;boss.flash=.1;boss.recoil=1;boss.lastShotKind='orb';
 const muzzle=game.muzzle(boss);
 game.addBullet({...muzzle,angle,speed:state.phase===1?290:335,range:boss.range+boss.w*.25,
  lane:boss.lane,team:boss.team,damage:boss.damage*game.difficulty.damage*(state.phase===2?1.24:1.08),kind:'orb',spirit,structure:.75,shooter:'boss'});
 game.soundAt('bossStrike',boss,{kind:'samurai',shot:state.shot,phase:state.phase});
 state.stage='sweep';
 state.shot++;
 if(state.shot===offsets.length){
  state.completed[state.phase-1]++;
  state.stage='recovery';
  if(state.phase===2)beginCounter(game,boss,'blades',game.canEngage(boss,game.player)?game.player:target);
  game.soundAt('portOpen',boss);
  state.timer=state.phase===1?2.3:1.8;
 }else state.timer=state.phase===2&&state.shot===5?.52:.18;
}
