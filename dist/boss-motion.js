// Local coordinates are measured on the unmirrored, tightly cropped paintings.
// The simulation and the renderer share these joints, including on left turns.
export const tailJoints=[[102,149],[61,93],[96,24]];
export const stingers=[[208,32],[208,52],[197,69]];
export function tailPose(e){
 const s=e.patternFight,field=e.encounter?.action?.kind==='icefield'?e.encounter.action:null;
 const age=field?.age??s.elapsed??0;
 const draw=s.stage==='warn'||field?Math.sin(Math.min(1,age/.56)*Math.PI):0;
 const ready=s.stage==='warn'||s.stage==='fire'||field;
 const spring=Math.max(0,1-(s.sinceLaunch??1)/.28);
 const counter=e.counter;
 const over=counter?.kind==='icicles'?Math.sin(Math.PI*Math.min(1,counter.age/.72)):0;
 const focus=counter?.kind==='frost'?Math.min(1,counter.age*3):0;
 const armed=ready?Math.min(1,age*4):Math.max(0,1-(s.restAge??1)*3);
 const idle=Math.sin((e.frame||0)*.26)*(1-armed);
 // Curl the base back, then unfold the next two joints in sequence.
 const angles=[-.24*draw+.06*armed-.09*spring+.038*idle,
  .18*draw+.06*armed+.04*spring-.14*over,
  -.22*draw-.21*armed-.19*spring-.36*over+.28*focus+.045*idle];
 function tip(index=1){
  let [x,y]=stingers[index];
  for(let i=2;i>=0;i--){
   const [px,py]=tailJoints[i],cos=Math.cos(angles[i]),sin=Math.sin(angles[i]);
   [x,y]=[px+(x-px)*cos-(y-py)*sin,py+(x-px)*sin+(y-py)*cos];
  }
  return {x:e.x+e.facing*e.w*(x/292-.5),y:e.y+e.h*(y/260-1)};
 }
 return {angles,tip};
}
export function dragonMouth(e){
 return {x:e.x+e.facing*e.w*(294/306-.5),y:e.y-e.h*(1-140/278)};
}
// The gap in the flaming armor follows the jaw, including after a turn.
export function heatShield(e){
 const stage=e.patternFight?.stage;
 if(e.patternFight?.kind!=='hell'||(stage!=='warn'&&stage!=='fire'&&e.encounter?.action?.kind!=='breath'))return null;
 return {...dragonMouth(e),radius:e.h*.15};
}
// The mask's two eyes converge on a point just inside its cheek ring.
export function maskFocus(e){
 return {x:e.x+e.facing*e.w*.38,y:e.y-e.h*.55};
}

export function arcPoint(from,to,progress,lift){
 const t=Math.max(0,Math.min(1,progress));
 return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t-4*lift*t*(1-t)};
}

// Ground strikes have a visible delivery phase. Record the actual emitter
// when each charge leaves it so subsequent recoil cannot bend the flight.
export function advanceCasts(g,e,dt){
 const s=e.patternFight;
 s.elapsed=(s.elapsed||0)+dt;
 s.sinceLaunch=(s.sinceLaunch??1)+dt;
 if(s.stage==='recover')s.restAge=(s.restAge||0)+dt;
 for(const shot of s.casts)shot.age+=dt;
 while(s.casts.length&&s.casts[0].age>s.casts[0].duration+.72)s.casts.shift();
 if(s.stage!=='warn'&&s.stage!=='fire')return;
 const ice=s.kind==='sling',gap=ice?.38:.32,duration=ice?.57:.51;
 while(s.sent<s.marks.length&&s.timer+gap*(s.sent-s.shot)<=duration){
  const index=s.sent++,x=s.marks[index],y=g.ground(x,e.lane);
  s.sinceLaunch=0;s.port=index%3;
  const from=ice?tailPose(e).tip(s.port):dragonMouth(e);
  s.casts.push({from,to:{x,y},index,age:0,duration,lift:ice?92:55});
  g.soundAt('bossCast',e,{kind:s.kind},from.x);
 }
}
