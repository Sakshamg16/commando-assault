import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/simulation.js';
import {blastField,reaction} from '../dist/battlefield.js';
import {markCheckpoint,retryCheckpoint,saveCheckpoint} from '../dist/checkpoints.js';

function animate(g,frames){
 for(let i=0;i<frames;i++){
  g.time+=1/60;g.updateDeaths(1/60);g.updateEffects(1/60);
 }
}

test('snow sprays from the correct floor, nearby soldiers brace without a damage or movement penalty',()=>{
 const g=new Game().start(1),allies=g.spawnUnit(0,1,0,1030),above=g.spawnUnit(0,1,1,1030);
 const other=g.spawnUnit(0,-1,0,880),hp=other.hp;
 g.explode(960,797,57,0,1);
 assert.ok(g.battlefield.bursts[0].snow);
 assert.equal(g.battlefield.marks[0].lane,0);
 assert.equal(above.flinch,undefined);assert.equal(other.hp,hp);
 assert.ok(allies.flinch.dir>0&&other.flinch.dir<0);
 assert.ok(reaction(other,.13)>0);assert.equal(other.stunUntil,undefined);
 animate(g,121);
 assert.equal(reaction(other,g.time),0);assert.equal(g.battlefield.bursts.length,0);
 assert.equal(g.battlefield.marks.length,1);
});

test('separated tower sections settle once and a destroyed aircraft leaves a wreck at impact',()=>{
 const g=new Game().start(3);
 const tower=g.entities.find(e=>e.type==='turret'&&e.team<0&&e.lane===0);
 const plane=g.spawnUnit(9,-1,0,tower.x+230);
 g.player.x=tower.x-160;g.player.y=g.ground(g.player.x);g.events=[];
 plane.vx=90;
 for(const e of [tower,plane])g.damage(e,e.hp,1,'unit',{kind:'rocket',vx:260});
 const state=g.battlefield;
 assert.equal(state.wrecks.length,1);assert.ok(!state.wrecks[0].landed);
 animate(g,10);
 assert.ok(plane.death.angle!==0&&plane.death.landedAt===null);
 animate(g,500);
 assert.ok(state.wrecks[0].landed);assert.equal(state.wrecks.length,2);
 assert.equal(state.wrecks[1].x,plane.death.x);assert.equal(state.wrecks[1].y,g.ground(plane.death.x));
 assert.ok(state.wrecks[1].x>plane.x);
 for(const type of ['crash','collapse'])assert.equal(g.events.filter(e=>e.type===type).length,1);
 g.entities=g.entities.filter(e=>e.hp>0);
 markCheckpoint(g,'Return to the ruins');saveCheckpoint(g);
 const expected=structuredClone(state);state.wrecks=[];
 g.phase='paused';assert.ok(retryCheckpoint(g));
 assert.deepEqual(g.battlefield,expected);
});

test('old terrain details are bounded, cosmetic and reset between attempts',()=>{
 const g=new Game(1).start(2),control=new Game(1).start(2);
 for(let i=0;i<325;i++){
  blastField(g,10+(i%100)*50,800-440*(i%3),52,i%3);
  const e=g.spawnUnit(6,1,i%3,75+i*13);
  control.spawnUnit(6,1,i%3,75+i*13);
  g.damage(e,e.hp,-1,'unit');
 }
 animate(g,30);
 assert.ok(g.battlefield.marks.length<=150);assert.ok(g.battlefield.bursts.length<=24);
 assert.equal(g.battlefield.wrecks.length,64);assert.equal(g.seed,control.seed);
 g.start(2);assert.equal(g.battlefield.wrecks.length,0);
 assert.equal(g.battlefield.marks.length,0);
});

test('victory runs the final crash without further combat, score or elapsed time',()=>{
 const g=new Game().start(0);
 g.entities=g.entities.filter(e=>e.type==='base'&&e.team>0);
 g.updateSpawns(0);g.damage(g.missionBoss,1e7,1);
 g.time+=2;g.updateSpawns(0);
 const heli=g.missionBoss;
 g.damage(heli,heli.hp,1,'player',{kind:'rocket'});
 g.delayed.push({x:g.player.x,y:g.player.y,at:.31,lane:0,r:200,team:-1,damage:500});
 g.update(1/60);
 assert.equal(g.phase,'victory');
 const snap=g.snapshot();
 for(let i=0;i<90;i++)g.finishScene(1/60);
 assert.equal(g.finishScene(1/60),false);
 assert.equal(g.battlefield.wrecks.length,1);
 assert.deepEqual(g.snapshot(),snap);
});

test('rapid cash awards merge while item information stays visible',()=>{
 const g=new Game().start(2);
 g.toast('+35',800,752);g.toast('HEALTH +30%',810,756);g.toast('+150',840,785);
 assert.equal(g.texts.length,2);assert.equal(g.texts[0].amount,185);
 for(let i=0;i<50;i++)g.toast('x');
 assert.ok(g.texts.length<=18);
});

test('a nearby medic cannot increase or recolor a cash reward',()=>{
 const g=new Game().start(2);
 const patient=g.spawnUnit(0,-1,0,764);
 patient.hp=patient.maxHp*.35;
 const healer={lane:0,x:775,healing:{targetId:patient.id,timer:.01}};
 g.toast('+3000',750,785);
 g.updateMedic(healer,[patient],.05);
 g.toast('+45',724,784);
 assert.equal(g.texts.length,2);
 assert.equal(g.texts[0].text,'+$3,045');
 assert.equal(g.texts[0].amount,3045);
 assert.match(g.texts[1].text,/^\+\d+ HP$/);
 assert.equal(g.texts[1].amount,0);
});

test('touching a pouch and a spare copy at once announces a single refill',()=>{
 const g=new Game().start(0),p=g.player,id=g.weapon.id,total=g.ammo[id];
 const item={lane:p.lane,x:p.x,y:p.y-22,life:10};
 g.ammo[id]-=2;
 g.pickups=[{...item,type:'ammo'},{...item,type:'weapon',weapon:id}];
 g.updatePickups(1/60);
 assert.equal(g.ammo[id],total);
 assert.equal(g.texts.length,1);assert.ok(g.texts[0].text.endsWith(' AMMO'));
 assert.equal(g.events.filter(e=>e.type==='pickup').length,1);
});
