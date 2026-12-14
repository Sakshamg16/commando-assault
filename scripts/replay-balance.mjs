import assert from 'node:assert/strict';
import {playMission} from './balance.mjs';
import {objective,loadProgress,recordRun,totalStars,REWARDS} from '../dist/record.js';

// Demonstrate attainability using the real simulation. These are known
// clears on Recruit, not a representative sample of campaign difficulty.
const seeds=[42,616,42,42,42];
let progress=loadProgress();
const rewards=[];
for(const [id,seed] of seeds.entries()){
 assert.equal(progress.unlocked,id);
 let state;
 const run=playMission(id,{seed,difficulty:'recruit',upperFirst:true,onStep:g=>{state=g;}});
 const goal=objective(state);
 const label='Mission '+run.mission+' · '+goal.name;
 assert.equal(run.phase,'victory',label);
 assert.equal(run.deaths,0,label);
 assert.equal(state.retries,0,label);
 assert.ok(goal.done,label);
 if(id===4)assert.deepEqual(state.front.order,[2,1,0]);
 const result=recordRun(state,progress,false);
 assert.equal(result.run,7,label);
 rewards.push(...result.unlocks.map(item=>item.id));
 progress=loadProgress(JSON.parse(JSON.stringify(progress)));
 console.log(label+' · '+run.time+'s · '+result.total+' / 15 stars');
}
assert.equal(totalStars(progress),15);
assert.deepEqual(rewards,REWARDS.map(item=>item.id));
console.log('All challenge and deathless stars earned. '+rewards.length+' cosmetics unlocked.');
