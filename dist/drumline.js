// Tuned drum heads and metal percussion. Render one mono hit per instrument
// per audio context, then vary velocity, tuning and timing on each stroke.
// Modes are [frequency ratio, relative level, decay constant in seconds].
const kit={
 field:{root:193,length:.51,drop:.26,click:.36,wire:1.23,
  modes:[[1,.28,.038],[1.64,.18,.037],[2.17,.12,.037],[2.71,.11,.039],[3.24,.11,.021],[4.46,.09,.047]]},
 concert:{root:55,length:1.52,drop:.79,click:.32,
  modes:[[1,1,.285],[1.45,.37,.19],[2.12,.4,.15],[2.81,.29,.102],[3.2,.22,.068],[4.83,.23,.053]]},
 taiko:{root:83,length:1.24,drop:.38,click:.51,
  modes:[[1,.86,.204],[1.53,.63,.171],[1.98,.35,.119],[2.47,.22,.082],[3.21,.33,.094],[4.35,.14,.055],[6.8,.15,.037]]},
 timpani:{root:98,length:1.87,drop:.12,click:.17,
  modes:[[.73,.25,.21],[1,.71,.31],[1.5,.62,.25],[1.995,.32,.155],[2.48,.21,.18],[2.95,.11,.112]]},
 metal:{root:337,length:.84,drop:0,click:.64,
  modes:[[1,.28,.06],[1.62,.36,.089],[2.62,.31,.103],[3.76,.24,.134],[5.39,.12,.086],[8.15,.22,.07]]},
 tamtam:{root:91,length:3.6,drop:-.048,click:.18,
  modes:[[1,.38,.66],[1.05,.28,.6],[1.46,.18,.4],[2.68,.25,.73],[3.78,.14,.51],[4.16,.17,.39],[6.72,.09,.4],[8.48,.08,.32],[11.4,.06,.33]]},
};
const bank=new WeakMap();
function render(ctx,spec){
 const {root,length,drop,modes,click,wire}=spec;
 const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.floor(rate*length),rate);
 const data=buffer.getChannelData(0);
 let state=12971,lo=0,prev=0;
 for(let i=0;i<data.length;i++){
  const t=i/rate,phase=Math.PI*2*root*(t+drop*.022*(1-Math.exp(-t/.022)));
  let sample=0;
  for(const [ratio,g,decay] of modes)sample+=g*Math.sin(phase*ratio)*Math.exp(-t/decay);
  state=(Math.imul(1664525,state)+1013904223)>>>0;
  const noise=state/2147483648-1;
  lo+=.17*(noise-lo);
  sample+=(lo*2.4+noise*.29)*click*Math.exp(-t/.023);
  if(wire){
   // Buzz builds just after the stick impact, modulated by the head.
   sample+=(noise-.42*prev-lo)*wire*(1-Math.exp(-t/.003))*
    (.87+.65*Math.abs(sample))*Math.exp(-t/.086);
  }
  prev=noise;
  data[i]=Math.tanh(sample*1.25)*Math.min(1,t*2500,(length-t)*65);
 }
 return buffer;
}
export function percussion(ctx,type,hz,level,time,output){
 const spec=kit[type];
 if(!spec)return false;
 if(!bank.has(ctx))bank.set(ctx,new Map());
 const buffers=bank.get(ctx);
 if(!buffers.has(type))buffers.set(type,render(ctx,spec));
 const strike=ctx.createBufferSource(),env=ctx.createGain();
 strike.buffer=buffers.get(type);strike.playbackRate.value=hz/spec.root;
 env.gain.value=level;
 strike.connect(env).connect(output);
 strike.start(time);
 return true;
}
