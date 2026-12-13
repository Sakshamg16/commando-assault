// Follow-ups start on the last beat of a primary attack. Targets and
// terrain-relative paths lock when the cue appears, including on slopes.
const moves={
 gust:{warning:.8,travel:.94,width:450,height:46,force:390,scale:1.32},
 frost:{warning:.94,travel:.22,width:540,height:78,scale:1.15},
 icicles:{warning:.9,travel:.3,width:46,height:210,scale:1.08},
 pulse:{warning:.82,travel:.23,width:540,height:78,scale:1.12},
 quake:{warning:.75,travel:.84,width:480,height:50,scale:1.03},
 fissure:{warning:.86,travel:.88,width:310,height:59,scale:1.84},
 blades:{warning:1.05,travel:.24,width:54,height:255,scale:1.75},
};

export function beginCounter(g,boss,kind,target){
 if(!target||target.hp<=0||target.lane!==boss.lane)return;
 const spec=moves[kind],dir=target.x>=boss.x?1:-1;
 const drift=Math.max(-72,Math.min(72,(target.vx||0)*.32));
 const x=target.x+drift;
 const marks=kind==='icicles'?[x-148,x,x+148]:kind==='blades'?[x-162,x,x+162]:[x];
 boss.counter={...spec,kind,x,dir,marks,age:0,hit:new Set()};
 // Freeze the release point of thrown attacks. A moving boss never drags a
 // projectile across the field after committing to a target.
 boss.counter.origin=g.muzzle(boss);
 g.soundAt('counterCue',boss,{kind,duration:spec.warning},x);
}

// The same intervals drive the art and damage. A beam is thin enough to
// duck under, a ground wave can be jumped, and columns leave exit lanes.
export function counterBands(a,progress){
 const {x,dir,width,kind}=a;
 if(kind==='frost'||kind==='pulse')return [[x,width*.5,72,84]];
 if(kind==='gust'||kind==='quake'){
  const sign=kind==='gust'?dir:-dir;
  return [[x+sign*width*(progress-.5),28,0,a.height]];
 }
 if(kind==='fissure')return [-1,1].map(side=>[x+side*width*progress,25,0,a.height]);
 return a.marks.map(mark=>[mark,width,0,a.height]);
}

export function updateCounter(g,boss,targets,dt){
 const a=boss.counter;
 if(!a)return;
 a.age+=dt;
 if(a.age<a.warning)return;
 const t=Math.min(1,(a.age-a.warning)/a.travel);
 const bands=counterBands(a,t);
 if(!a.fired){
  a.fired=true;
  g.soundAt('counterStrike',boss,{kind:a.kind},a.x);
 }
 for(const e of targets){
  if(e.hp<=0||e.team===boss.team||e.lane!==boss.lane||a.hit.has(e.id)||
   (e.type!=='player'&&e.type!=='unit'))continue;
  const feet=g.ground(e.x,e.lane)-e.y,top=feet+e.h*(e.crouch?.74:1);
  if(!bands.some(([x,r,lo,hi])=>Math.abs(x-e.x)<r+e.w*.35&&feet<=hi&&top>=lo))continue;
  a.hit.add(e.id);
  const dealt=g.hit(e,boss.damage*g.difficulty.damage*a.scale,{
   team:boss.team,shooter:'boss',lane:e.lane,kind:a.kind,x:e.x,y:e.y-40,knockX:a.dir
  });
  if(!dealt)continue;
  if(a.kind==='gust'&&e.type==='player')e.push=a.dir*a.force;
  if(a.kind==='frost'&&!(e.thawUntil>g.time)){e.frozenUntil=g.time+.62;e.thawUntil=g.time+2;}
  if(a.kind==='pulse'&&e.type==='unit'&&e.sprite>=2)e.stalledUntil=g.time+1.35;
  g.spark(e.x,e.y-e.h*.45,a.kind==='frost'?'#b4ffff':'#ffcd83',7);
 }
 if(t>=1)boss.counter=null;
}
