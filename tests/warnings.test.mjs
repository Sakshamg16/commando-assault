import test from 'node:test';
import assert from 'node:assert/strict';
import {encounterPrompt,showEncounter} from '../dist/encounter-art.js';
import {counterPrompt} from '../dist/counter-art.js';
import {newEncounter,actionCue,isRecovering} from '../dist/boss-actions.js';

function fixture(bossIndex=0){
 const e={bossIndex,lane:1,x:620,flight:true,cooldown:.7};
 e.encounter=newEncounter(e);
 const g={player:{lane:1,x:200},missionBoss:e,bullets:[]};
 return {g,e};
}
test('a follow-up warns through contact, without hiding a real damage window from the simulation',()=>{
 const {g,e}=fixture();
 assert.ok(showEncounter(g,e));
 for(const [kind,word] of Object.entries({gust:'JUMP',frost:'DUCK',icicles:'MOVE',pulse:'DUCK',quake:'JUMP',fissure:'JUMP',blades:'CORE'})){
  e.counter={kind,x:210,width:54,age:.4,warning:.8};
  assert.ok(isRecovering(e));
  const cue=encounterPrompt(g,e);
  assert.ok(cue.label.includes(word));
  assert.equal(cue.charge,.5);
  e.counter.age=.99;
  assert.equal(encounterPrompt(g,e).charge,1);
 }
 e.counter=null;
 assert.match(encounterPrompt(g,e).label,/OPENING.*CORE/);
 e.plating={hp:5};
 assert.match(encounterPrompt(g,e).label,/BREAK THE BOLT/);
});
test('arrival yields to Hell Bearer’s first breath immediately and throughout the blast',()=>{
 const {g,e}=fixture(5);
 g.banner={bossArrival:true};
 assert.equal(encounterPrompt(g,e),null);
 const a=e.encounter.action={kind:'breath',warn:.94,live:1.36,age:.1};
 assert.equal(encounterPrompt(g,e).label,actionCue.breath);
 a.age=1.32;
 assert.equal(encounterPrompt(g,e).label,actionCue.breath);
 a.age=2.5;
 assert.match(encounterPrompt(g,e).label,/OPENING/);
});
test('a volley takes precedence over openings until the last shot leaves this lane',()=>{
 const {g,e}=fixture();
 e.formationStrike={age:.2};
 assert.match(encounterPrompt(g,e).label,/VOLLEY/);
 e.formationStrike=null;
 g.bullets.push({formationStrike:true,lane:1});
 assert.match(encounterPrompt(g,e).label,/VOLLEY/);
 g.bullets[0].lane=0;
 assert.match(encounterPrompt(g,e).label,/OPENING/);
});
test('unrelated lanes and far-away follow-ups never instruct the commander to dodge',()=>{
 const {g,e}=fixture(1);
 e.counter={kind:'frost',x:900,width:430,age:.1,warning:.8};
 assert.equal(counterPrompt(g,e),null);
 assert.equal(encounterPrompt(g,e).label,'STINGER VOLLEY');
 g.player.x=700;g.player.lane=0;
 assert.equal(counterPrompt(g,e),null);
 assert.ok(!showEncounter(g,e));
});
