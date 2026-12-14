import {percussion} from './drumline.js';
// Harmonic levels, sustain fraction, attack and release times in seconds. PeriodicWave keeps
// the upper partials band-limited as the melody climbs.
const voices={
 // Brightness opens with the attack of the bow or the breath, then recedes.
 bugle:{partials:[.46,1,.98,.86,.83,.7,.63,.51,.4,.38,.32,.28,.24,.18,.16,.12,.1,.08,.055,.045],attack:.042,hold:.76,release:.125,cut:[2,8,4.8],bend:26},
 trombone:{partials:[.52,.91,1,.86,.63,.67,.57,.51,.51,.44,.42,.39,.3,.27,.24,.19,.19,.15,.15,.12,.12,.11,.09,.07,.05,.04],attack:.054,hold:.63,release:.21,cut:[2.6,13,6],bend:46},
 cello:{partials:[1,.72,.51,.61,.44,.52,.31,.41,.2,.32,.24,.17,.24,.12,.19,.13,.09,.16,.09,.2,.14,.12,.12,.16,.09,.08,.09,.11,.06,.1,.05,.07],attack:.018,hold:.44,release:.087,cut:[3,15,5.5],bend:7},
 violins:{partials:[.96,.88,.64,.41,.47,.36,.34,.32,.15,.23,.3,.24,.22,.09,.17,.17,.14,.06,.18,.1,.07,.12,.12,.06,.04,.06,.03],attack:.17,hold:.9,release:.31,cut:[3,8,6],bend:8},
 flute:{partials:[1,.26,.14,.09,.033,.015,.01],attack:.084,hold:.66,release:.18,cut:[1.5,5,2.2],bend:86},
 pick:{partials:[.73,1,.67,.29,.06,.38,.33,.23,.08,.15,.18,.11,.14,.09,.15,.04,.11,.06,.13,.09],attack:.003,hold:.09,release:.14,cut:[8,17,3.7],bend:-21},
 bass:   {partials:[1,.48,.35,.14,.13,.05,.08,.04,.03],attack:.003,hold:.58,release:.042},
 drum:   {partials:[1,.36,.145,.075,.05],attack:.002,hold:.055,release:.16},
 horn:   {partials:[.42,.76,1,.86,.61,.71,.51,.39,.42,.31,.22,.18,.23,.11,.08,.071,.06,.04],attack:.067,hold:.65,release:.42},
 drive:  {partials:[1,.84,.89,.44,.71,.39,.61,.33,.41,.36,.35,.24,.21,.19,.15,.12,.1,.08,.07,.04],attack:.004,hold:.62,release:.062},
 brass:  {partials:[.76,1,.86,.59,.47,.27,.21,.13,.08,.05,.03],attack:.045,hold:.7,release:.16},
 strings:{partials:[1,.81,.53,.45,.32,.39,.23,.21,.17,.1,.1,.135,.088,.084,.066,.048,.045,.037,.031,.03,.022],attack:.103,hold:.89,release:.4},
 lead:   {partials:[1,.53,.65,.24,.31,.18,.23,.14,.12,.09,.065,.05],attack:.011,hold:.74,release:.1},
 glass:  {partials:[1,.12,.26,.04,.01,.09],attack:.004,hold:.13,release:.3},
 pluck:  {partials:[1,.77,.13,.09,.29,.12,.022,.18,.06,.12,.06,.09],attack:.003,hold:.055,release:.17},
 steel:  {partials:[.6,.13,.8,.15,.045,.02,.12,.19,.07,.22,.15,.09],attack:.002,hold:.12,release:.08},
 reed:   {partials:[1,.08,.34,.04,.12,.02,.04],attack:.026,hold:.56,release:.12},
};

function noiseBuffer(ctx,channels,seconds,decay=false){
 const buffer=ctx.createBuffer(channels,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
 for(let c=0;c<channels;c++){
  const data=buffer.getChannelData(c);
  for(let i=0;i<data.length;i++){
   const u=i/data.length;
   data[i]=(Math.random()*2-1)*(decay?(u<.013?0:(1-u)**4):1);
  }
 }
 return buffer;
}

// All sources are short one-shots. Only the buses, impulse and wavetables
// persist between notes. The score uses no samples or simulation RNG calls.
export class Synth {
 setup(ctx){
  this.ctx=ctx;
  this.noise=noiseBuffer(ctx,1,3);
  this.room=noiseBuffer(ctx,2,1.88,true);
  this.waves={};
  for(const [name,{partials}] of Object.entries(voices)){
   this.waves[name]=ctx.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
  }
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-12;compressor.knee.value=9;compressor.ratio.value=8;
  compressor.attack.value=.003;compressor.release.value=.16;
  compressor.connect(ctx.destination);
  this.compressor=compressor;
 }

 openMix(){
  this.master=this.ctx.createGain();
  this.master.connect(this.compressor);
  this.channels=new Map();
  this.musicBus=this.channel(.81);
  this.fxBus=this.channel(.42);
 }

 channel(wet){
  const ctx=this.ctx,bus=ctx.createGain(),input=ctx.createGain();
  bus.gain.value=0;
  bus.connect(this.master);
  input.connect(bus);
  // The dry transients stay in front of a short stereo room. Put the volume
  // control after the reflections so mute also silences the tail.
  const room=ctx.createConvolver(),send=ctx.createGain();
  room.buffer=this.room;send.gain.value=wet;
  const highpass=ctx.createBiquadFilter();
  highpass.type='highpass';highpass.frequency.value=240;
  input.connect(highpass).connect(room).connect(send).connect(bus);
  const outputs=new Map([[0,input]]);
  if(ctx.createStereoPanner){
   for(const pan of [-.6,-.3,.3,.6]){
    const panner=ctx.createStereoPanner();
    panner.pan.value=pan;panner.connect(input);outputs.set(pan,panner);
   }
  }
  this.channels.set(bus,outputs);
  return bus;
 }

 closeMix(){
  const master=this.master;
  if(!master)return;
  master.gain.setTargetAtTime(0,this.ctx.currentTime,.009);
  setTimeout(()=>master.disconnect(),80);
  this.master=this.musicBus=this.fxBus=null;
  this.channels.clear();
 }

 output(bus,pan){
  const outputs=this.channels.get(bus);
  return outputs.get(pan)??outputs.get(0);
 }

 tone(freq,duration,type='sine',level=.2,time=this.ctx.currentTime,bus=this.fxBus,endFreq=null,pan=0){
  const ctx=this.ctx,out=this.output(bus,pan);
  if(percussion(ctx,type,freq,level,time,out))return;
  const osc=ctx.createOscillator(),env=ctx.createGain(),voice=voices[type];
  const attack=voice?Math.min(voice.attack,duration*.35):Math.min(.002,duration*.12);
  const end=time+duration+(voice?.release??0);
  if(voice)osc.setPeriodicWave(this.waves[type]);
  else osc.type=type;
  osc.frequency.setValueAtTime(freq,time);
  if(type==='drum'){
   osc.frequency.setValueAtTime(freq*1.5,time);
   osc.frequency.exponentialRampToValueAtTime(freq,time+.021);
   osc.frequency.exponentialRampToValueAtTime(freq*.85,time+duration);
  }else if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,time+duration);
  else if(type==='brass'||type==='lead'){
   osc.frequency.setValueAtTime(freq*.99,time);
   osc.frequency.exponentialRampToValueAtTime(freq,time+attack*1.6);
  }
  env.gain.setValueAtTime(0,time);
  env.gain.linearRampToValueAtTime(level,time+attack);
  if(voice)env.gain.exponentialRampToValueAtTime(level*voice.hold,time+duration);
  env.gain.exponentialRampToValueAtTime(.0001,end);
  if(voice?.cut){
   const filter=ctx.createBiquadFilter(),[dark,peak,tail]=voice.cut;
   filter.type='lowpass';filter.Q.value=-1;
   const brightness=Math.min(1,.73+level);
   filter.frequency.setValueAtTime(freq*dark,time);
   filter.frequency.exponentialRampToValueAtTime(Math.min(9900,freq*peak*brightness),time+attack);
   filter.frequency.exponentialRampToValueAtTime(freq*tail,time+duration);
   osc.detune.setValueAtTime(-voice.bend,time);
   osc.detune.linearRampToValueAtTime(0,time+attack*1.25);
   if(duration>.3){
    const depth=type==='flute'?20:type==='violins'?11:5;
    for(let i=0;i<duration*20-4;i++)
     osc.detune.linearRampToValueAtTime(Math.sin(i*1.64)*depth*Math.min(1,i/6),time+.2+i*.05);
   }
   osc.connect(filter).connect(env);
  }else if(type==='horn'){
   // Open the horn section's upper harmonics as breath pressure builds.
   const filter=ctx.createBiquadFilter();
   filter.type='lowpass';
   filter.frequency.setValueAtTime(290,time);
   filter.frequency.exponentialRampToValueAtTime(1450,time+attack*1.5);
   filter.frequency.exponentialRampToValueAtTime(570,time+duration);
   osc.connect(filter).connect(env);
  }else osc.connect(env);
  env.connect(out);
  osc.start(time);osc.stop(end);
 }

 hiss(duration,level=.3,cutoff=2200,time=this.ctx.currentTime,bus=this.fxBus,type='lowpass',pan=0,endCutoff=null){
  const ctx=this.ctx,noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
  noise.buffer=this.noise;
  filter.type=type;filter.frequency.setValueAtTime(cutoff,time);
  if(endCutoff)filter.frequency.exponentialRampToValueAtTime(endCutoff,time+duration);
  env.gain.setValueAtTime(0,time);
  env.gain.linearRampToValueAtTime(level,time+.001);
  env.gain.exponentialRampToValueAtTime(level*.021,time+duration*.85);
  env.gain.exponentialRampToValueAtTime(.0001,time+duration);
  noise.connect(filter).connect(env).connect(this.output(bus,pan));
  // Rotate through the noise bed so repeated shots don't phase-lock.
  noise.start(time,Math.random()*(this.noise.duration-duration),duration);
 }
}
