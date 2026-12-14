// Each goal owns a bit, so a deathless run and a challenge run can both
// contribute to the same permanent record regardless of the order played.
export const STARS=[1,2,4];
export const CHALLENGES=[
 {name:'Close call',goal:'Make 2 perfect dodges.',target:2,count:g=>g.stats.perfectDodges},
 {name:'Return to sender',goal:'Reflect a Karato Master’s blue orb with melee.',target:1,count:g=>g.stats.counters.reflect||0},
 {name:'Lights out',goal:'Disable all 3 generators.',target:3,count:g=>g.stats.generators},
 {name:'Hot footing',goal:'Escape 3 glowing vents as they erupt.',target:3,count:g=>g.stats.ventDodges},
 {name:'Top down',goal:'Take the upper HQ, then middle, then lower.',target:3,count:g=>g.front.order.length}
];

export function objective(g){
 const id=g.mission.id,c=CHALLENGES[id];
 const failed=id===4&&g.front.order.some((lane,i)=>lane!==2-i);
 const count=Math.min(c.target,c.count(g));
 return {...c,count,failed,done:!failed&&count===c.target};
}
export function earned(g){
 if(g.phase!=='victory')return 0;
 return 1|(!g.stats.deaths&&!g.retries?2:0)|(objective(g).done?4:0);
}
export function starCount(mask){
 return STARS.filter(bit=>mask&bit).length;
}
export function totalStars(progress){
 return progress.stars.reduce((total,n)=>total+starCount(n),0);
}

function option(id,name,cost,color){return {id,name,cost,color};}
export const LOCKER={
 outfit:[
  option('field','Field kit',0,'#84965b'),option('frost','Snow patrol',1,'#c1e6f2'),
  option('dune','Red dunes',5,'#daa466'),option('night','Night watch',9,'#489aa3'),
  option('honor','Honor guard',13,'#ef6450')],
 finish:[
  option('issue','Issue',0,'#898f7d'),option('copper','Copper',2,'#e9a476'),
  option('glacier','Glacier',4,'#86c6ef'),option('crimson','Crimson',8,'#e14650'),
  option('aurora','Aurora',12,'#b19afa')],
 badge:[
  option('arrow','Chevron',0,'#ffe085'),option('falcon','Falcon',3,'#9ff5ff'),
  option('stripes','Sergeant',6,'#adffab'),option('ace','Wing ace',10,'#f7a5ff'),
  option('crest','Gold crest',15,'#ffdc6f')]
};
export const REWARDS=Object.values(LOCKER).flat().filter(o=>o.cost>0).sort((a,b)=>a.cost-b.cost);
export function canWear(look,stars){
 return Object.entries(LOCKER).every(([group,list])=>list.some(o=>o.id===look[group]&&o.cost<=stars));
}
export function loadProgress(saved={}){
 // Older versions recorded just mission clears. Never infer a flawless or
 // challenge star from a high score or a later mission being unlocked.
 const entries=Array.from({length:5},(_,i)=>i);
 const stars=entries.map(i=>{
  const bits=saved.stars?.[i];
  return Number.isInteger(bits)&&bits>0&&bits<=7&&(bits&1)?bits:saved.completed?.[i]===true?1:0;
 });
 const completed=stars.map(Boolean);
 const scores=entries.map(i=>Number.isFinite(saved.scores?.[i])?Math.max(0,saved.scores[i]):0);
 const unlocked=Math.min(4,Math.max(completed.lastIndexOf(true)+1,Math.trunc(Number(saved.unlocked)||0),0));
 const progress={unlocked,stars,completed,scores,character:saved.character===1?1:0,look:{}};
 const total=totalStars(progress);
 for(const [group,list] of Object.entries(LOCKER))
  progress.look[group]=(list.find(o=>o.id===saved.look?.[group]&&o.cost<=total)||list[0]).id;
 return progress;
}

export function recordRun(g,progress,practice){
 const run=earned(g),id=g.mission.id,before=totalStars(progress);
 const previous=progress.stars[id];
 if(!practice&&run){
  progress.stars[id]=previous|run;
  progress.completed[id]=true;
  progress.scores[id]=Math.max(progress.scores[id],g.score);
  progress.unlocked=Math.max(progress.unlocked,Math.min(4,id+1));
 }
 const total=totalStars(progress);
 return {run,practice,previous,newStars:total-before,total,
  unlocks:REWARDS.filter(r=>r.cost>before&&r.cost<=total)};
}
