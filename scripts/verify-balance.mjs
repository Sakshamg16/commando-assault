import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {MISSIONS} from '../dist/data.js';
import {playMission, playPassiveArmy} from './balance.mjs';

// Identical enemy RNG seeds across difficulties. Each driver uses ordinary
// movement, weapon, pickup and deployment rules at the browser's fixed 60 Hz.
const seeds = [42, 91];
const results = [];
function record(seed, result) {
  results.push({seed, ...result});
  const style = result.passive ? 'unattended' : result.army ? 'supported' : 'solo';
  console.log(`Mission ${result.mission} | ${result.difficulty} | ${style} | seed ${seed} | ${result.phase} in ${result.time}s`);
}

for (const {id} of MISSIONS) {
  for (const seed of seeds) {
    for (const difficulty of ['recruit', 'regular', 'veteran']) {
      record(seed, playMission(id, {seed, difficulty}));
    }
  }
  const seed = [91, 42, 42, 91, 91][id];
  record(seed, playMission(id, {seed, difficulty: 'regular', army: false}));
  record(seed, playPassiveArmy(id, {seed, difficulty: 'regular'}));
}
await fs.mkdir('artifacts', {recursive: true});
await fs.writeFile('artifacts/balance-report.json', JSON.stringify(results, null, 2) + '\n');

for (const r of results) {
  const label = `Mission ${r.mission}, ${r.difficulty}, seed ${r.seed}`;
  assert.ok(['victory', 'defeat'].includes(r.phase), label + ' timed out');
  assert.ok([r.money, r.damage, r.player.hp, r.player.x, r.player.y].every(Number.isFinite), label + ' has invalid state');
  if (r.passive) {
    assert.equal(r.phase, 'defeat', label + ' unattended army won');
    assert.ok(r.enemyHQ > 0);
    assert.equal(r.earned, 0);
    assert.equal(r.kills, 0);
    assert.equal(r.money, r.remainingFunds);
  } else if (!r.army) {
    assert.equal(r.phase, 'defeat', label + ' did not need reinforcements');
  } else if (r.phase === 'victory') {
    assert.equal(r.enemyHQ, 0);
    assert.equal(r.bossCount,2,label+' must encounter the boss twice');
    assert.ok(r.firstClash?.playerShare>0 && r.firstClash.active>0 &&
      r.firstClash.name===r.bossFight?.name,label+' skipped its opening clash');
    assert.ok(r.bossFight?.defeated && r.bossFight.seconds>0, label + " skipped its signature boss");
    assert.ok(r.platesBroken>0&&r.hqShares.some(share=>share>0),label+' never breached an objective');
    assert.ok(r.bossFight.playerShare>.4,label+' left its boss to the army');
    if(r.mission===5){
      assert.equal(r.hqShares.length,3,label+' skipped a stronghold HQ');
      assert.equal(r.stage,'lastStand',label+' skipped the Last Stand');
      assert.equal(r.fronts,1,label+' did not regroup in the courtyard');
      assert.ok(r.duel?.secondsToDefeat>0 && r.duel.completedSweeps.every(count=>count>0),
        label + ' must encounter both Samurai patterns before victory');
    }
    assert.equal(r.alliedHQ,r.fronts,label+' cleared with a lost allied HQ');
    // A smaller escort must help without doing most of the fighting.
    const damageWithCommando = r.damage - r.offFrontAlliedDamage;
    assert.ok(r.playerDamage > damageWithCommando * .45 && r.armyDamage > 0,
      label + ' cleared without participation from both commando and army');
    assert.ok(r.deployments > 1 && r.earned > r.money,
      label + ' cleared without spending combat rewards on reinforcements');
  }
}
const wins = difficulty => results.filter(r => r.difficulty === difficulty && r.army && !r.passive && r.phase === 'victory');
for (const difficulty of ['recruit', 'regular']) {
  assert.equal(new Set(wins(difficulty).map(r => r.mission)).size, MISSIONS.length,
    'Each ' + difficulty + ' mission should have a demonstrated clear');
}
assert.ok(wins('veteran').length < wins('regular').length && wins('regular').length <= wins('recruit').length,
  'The same player policy should find Veteran harder than Regular and Recruit');
console.log('Balance checks passed. Full results in artifacts/balance-report.json');
