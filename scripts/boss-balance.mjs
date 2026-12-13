import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {WEAPON_MAP} from '../dist/data.js';
import {samuraiPort} from '../dist/samurai.js';

const dt=1/60;
// An isolated encounter uses the real mission ground, boss, rifle, collision
// and movement. Every opponent gets the same commando, rifle and supply.
function trial(mission,seed,react){
 const g=new Game(seed).start(mission,'regular'),p=g.player;
 g.entities=[];g.pickups=[];g.devices=[];
 const boss=g.spawnBoss(g.mission.bosses[0]);
 boss.x=2700+g.random()*420;boss.y=g.ground(boss.x)-(boss.air?140:0);
 p.maxHp=p.hp=500;p.invulnerable=0;p.x=boss.x-275-g.random()*100;p.y=g.ground(p.x);
 g.loadout[2]='avenger';g.weaponSlot=2;g.ammo.avenger=WEAPON_MAP.avenger.ammo;
 const spacing=255+g.random()*80,wander=g.random()*6.28,reaction=9+Math.floor(g.random()*9);
 let damage=0,shots=0,move=0,down=false,jump=false,lastHop=-2;
 for(let frame=0;frame<60*150;frame++){
  g.time+=dt;
  if(frame%reaction===0){
   down=false;
   const ideal=boss.x-spacing+Math.sin(g.time*.9+wander)*44;
   move=Math.abs(ideal-p.x)>14?Math.sign(ideal-p.x):0;
   const imminent=g.bullets.find(b=>b.team<0&&Math.abs(b.x-p.x)<160&&(p.x-b.x)*b.vx>=0);
   const s=boss.patternFight,marks=s?.marks?.slice(s.shot);
   if(react&&s?.kind==='hell'&&['warn','fire'].includes(s.stage)){
    if(boss.hp>=boss.maxHp*.5)move=Math.abs(p.x-s.mark)>4?Math.sign(s.mark-p.x):0;
    else move=Math.sign(p.x-s.mark)||-boss.facing;
   }
   if(react&&s?.kind==='sling'&&s.stage==='warn'&&marks.some(x=>Math.abs(x-p.x)<80)&&s.timer<.4)jump=true;
   if(react&&s?.kind==='doom'&&s.stage==='fire'&&Math.abs(s.waveX-p.x)<150)jump=true;
   if(react&&imminent){jump=true;if(imminent.impactX!=null)move=Math.sign(p.x-imminent.impactX)||1;}
   const grenade=g.bullets.find(b=>b.doorGrenade&&Math.abs(b.impactX-p.x)<b.splash+35);
   if(react&&grenade)move=Math.sign(p.x-grenade.impactX)||1;
   const a=boss.counter;
   if(react&&a){
    // Same visible warning and reaction cadence as the primary attack.
    if(a.kind==='frost'||a.kind==='pulse'){down=true;jump=false;}
    if(a.kind==='gust'||a.kind==='quake'){
     const sign=a.kind==='gust'?a.dir:-a.dir;
     const eta=a.warning-a.age+a.travel*(.5+sign*(p.x-a.x)/a.width);
     if(eta>0&&eta<.47)jump=true;
    }
    if(a.kind==='icicles'){
     const gap=a.x+Math.sign(p.x-a.x||1)*74;
     move=Math.abs(gap-p.x)>8?Math.sign(gap-p.x):0;
    }
    if(a.kind==='fissure'&&a.warning-a.age<.33)jump=true;
   }
  }
  const aim=react&&boss.duel?.stage==='recovery'?samuraiPort(boss):{x:boss.x,y:boss.y-boss.h*.52};
  const hop=jump&&p.grounded&&g.time-lastHop>.95;
  if(hop)lastHop=g.time;
  const hp=p.hp,ammo=g.ammo.avenger;
  g.updatePlayer(dt,{right:move>0,left:move<0,down,jump:hop,fire:p.alive,aimX:aim.x,aimY:aim.y});
  jump=false;
  if(g.ammo.avenger<ammo)shots++;
  if(g.ammo.avenger===0)g.ammo.avenger=WEAPON_MAP.avenger.ammo;
  if(boss.hp>0)g.updateEntity(boss,p.alive?[p]:[],dt);
  g.updateBullets(dt);g.updateEffects(dt);
  damage+=Math.max(0,hp-Math.max(0,p.hp));
  if(!p.alive||boss.hp<=0)return {won:boss.hp<=0,seconds:g.time,damage,shots};
 }
 throw new Error('Encounter timed out: '+boss.name);
}

const seeds=Array.from({length:24},(_,i)=>42+i*7919);
let previous;
for(let mission=0;mission<5;mission++){
 const rows=[];
 for(const react of [false,true]){
  const results=seeds.map(seed=>trial(mission,seed,react));
  const mean=key=>results.reduce((n,r)=>n+r[key],0)/results.length;
  rows.push({react,wins:results.filter(r=>r.won).length,seconds:+mean('seconds').toFixed(1),
   healthLost:+mean('damage').toFixed(1),rounds:+mean('shots').toFixed(1)});
 }
 console.log(JSON.stringify({mission:mission+1,trials:seeds.length*2,rows}));
 for(const [i,row] of rows.entries()){
  if(previous)assert.ok(row.healthLost>previous[i].healthLost,
   `Mission ${mission+1} should cost more health with reactive dodging ${row.react?'on':'off'}`);
 }
 assert.ok(rows[1].healthLost<rows[0].healthLost,'Responding to warnings should reduce damage in every encounter');
 assert.ok(rows[1].wins===seeds.length,'The pattern-reading commando should be able to clear every fixture');
 if(previous)assert.ok(rows[1].seconds>previous[1].seconds,'Later bosses should take longer for the pattern-reading commando');
 previous=rows;
}
