import {CHALLENGES,STARS,REWARDS,objective,starCount} from './record.js';

const $=s=>document.querySelector(s);
export function stars(mask){
 return '<span class="stars" aria-label="'+starCount(mask)+' of 3 stars">'+
  STARS.map(bit=>'<i class="'+(mask&bit?'on':'')+'" aria-hidden="true">'+(mask&bit?'★':'☆')+'</i>').join('')+'</span>';
}
export function orders(id,progress,practice){
 const c=CHALLENGES[id];
 $('#briefing-challenge').innerHTML='<div><b>'+c.name.toUpperCase()+'</b>'+
  (practice?'<strong>PRACTICE</strong>':stars(progress.stars[id]))+'</div>'+
  '<p>'+c.goal+'</p><small>'+(practice?'Practice will not add stars.':'★ Victory   ·   ★ No deaths or retries   ·   ★ Challenge')+'</small>';
}

export function trackChallenge(g,practice){
 const c=objective(g),clean=!g.stats.deaths&&!g.retries;
 $('#pause-challenge').innerHTML='<b>★ '+c.name.toUpperCase()+'  ·  '+
  (c.failed?'MISSED':c.done?'DONE':c.count+' / '+c.target)+'</b><p>'+c.goal+'</p><small>'+
  (practice?'PRACTICE  ·  NO STARS SAVED':clean?'DEATHLESS RUN IN PROGRESS':'DEATHLESS STAR MISSED')+'</small>';
}

export function survivalDetail(g){
 if(g.retries)return g.retries===1?'1 checkpoint retry':g.retries+' checkpoint retries';
 const deaths=g.stats.deaths;
 return deaths===0?'No deaths or retries':deaths===1?'1 life lost':deaths+' lives lost';
}

export function showAwards(g,record){
 const {practice,run,previous,newStars,total,unlocks}=record,c=objective(g);
 const labels=['Victory','Deathless',c.name];
 const detail=[
  'Complete the mission',
  survivalDetail(g),
  c.failed?'Wrong HQ order':c.count+' / '+c.target+' objectives'
 ];
 const medals=$('#run-stars');
 medals.classList.toggle('hidden',!run);
 medals.replaceChildren(...STARS.map((bit,i)=>{
  const el=document.createElement('div'),won=!!(run&bit);
  el.classList.toggle('on',won);
  const status=!practice&&won&&!(previous&bit)?'NEW STAR':won?'EARNED':i===2&&!c.failed?'PROGRESS   '+c.count+' / '+c.target:detail[i];
  el.title=i===2?c.goal:detail[i];
  el.innerHTML='<i aria-hidden="true">'+(won?'★':'☆')+'</i><strong>'+labels[i]+'</strong><small>'+status+'</small>';
  return el;
 }));
 const next=REWARDS.find(r=>r.cost>total),loot=$('#result-loot');
 loot.classList.toggle('hidden',!run);
 if(run){
  const report=practice?'PRACTICE  ·  STARS NOT SAVED':newStars?newStars+' NEW  ·  '+total+' / 15 ★':total+' / 15 ★';
  const items=unlocks.length?'Unlocked '+unlocks.map(o=>o.name).join(', '):next?'Next  ·  '+next.name+' at '+next.cost+' ★':'All rewards unlocked';
  loot.innerHTML='<b>'+report+'</b><span>'+items+'</span><strong>LOCKER →</strong>';
 }
 const count=starCount(run);
 return run?count+(count===1?' star':' stars')+' earned this run. '+(practice?'Practice, progress unchanged.':total+' of 15 total.'):'';
}
