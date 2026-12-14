import test from 'node:test';
import assert from 'node:assert/strict';
import {bladeLine} from '../dist/boss-actions.js';
import {bladeRig,groundContact} from '../dist/warlord-art.js';

function mask(phase,kind,facing){
 const action=kind==='swords'?{kind,warn:1.12,live:1.72,rest:1.25}:{kind,warn:.91,live:.78,rest:.88};
 return {w:358.5,h:331.5,x:3840,y:730,lane:0,facing,encounter:{action,phase,phaseTime:4}};
}
const equal=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
test('both forearms follow the hilt through both directions of the cut and charge',()=>{
 for(const phase of [2,3])for(const kind of ['swords','charge'])for(const i of [0,1]){
  const e=mask(phase,kind,1),a=e.encounter.action;
  let prior;
  for(a.age=0;a.age<a.warn+a.live+a.rest;a.age+=1/60){
   const s=bladeLine(e,i),pose=bladeRig(e,i),mirror=bladeRig({...e,facing:-1},i);
   for(const k of ['wrist','shoulder','elbow']){
    equal(pose[k].x+mirror[k].x,e.x*2);equal(pose[k].y,mirror[k].y);
    if(prior)assert.ok(Math.hypot(pose[k].x-prior[k].x,pose[k].y-prior[k].y)<36);
   }
   const {wrist}=pose;
   equal(wrist.x+s.length*(14/121)*Math.cos(s.angle),s.x);
   equal(wrist.y+s.length*(14/121)*Math.sin(s.angle),s.y);
   prior=pose;
  }
 }
});
test('changing from drawn swords to the last charge keeps the blade tips continuous',()=>{
 const e=mask(2,'swords',-1);
 for(const i of [0,1]){
  e.encounter={phase:2,phaseTime:3};
  const drawn=bladeLine(e,i);
  e.encounter={phase:3,phaseTime:0};
  const transition=bladeLine(e,i);
  equal(drawn.ex,transition.ex);equal(drawn.ey,transition.ey);
  const charge=mask(3,'charge',-1),a=charge.encounter.action;
  a.age=a.warn+a.live;
  assert.equal(bladeLine(charge,i).reach,1);
  a.age+=a.rest;
  const end=bladeLine(charge,i);
  charge.encounter.action=null;
  equal(end.ex,bladeLine(charge,i).ex);equal(end.ey,bladeLine(charge,i).ey);
 }
});
test('the descending edge strikes the curved floor at the visible cut',()=>{
 const g={ground:x=>800-22*Math.sin(x/420)};
 for(const facing of [-1,1]){
  const e=mask(2,'swords',facing),a=e.encounter.action;
  a.age=0;
  assert.equal(groundContact(g,e,bladeLine(e,0)),null);
  a.age=a.warn+.36;
  const s=bladeLine(e,0),contact=groundContact(g,e,s);
  assert.ok(contact);
  equal(contact.y,g.ground(contact.x));
  const t=(contact.x-s.x)/(s.ex-s.x);
  assert.ok(t>0&&t<1);
  assert.ok(Math.abs(contact.y-(s.y+(s.ey-s.y)*t))<.3);
 }
});
