// Harmonic levels, sustain fraction, attack and release times in seconds. PeriodicWave keeps
// the upper partials band-limited as the melody climbs.
const voices={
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
// persist between notes. No audio asset downloads or simulation RNG calls.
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
  const ctx=this.ctx,osc=ctx.createOscillator(),env=ctx.createGain(),voice=voices[type];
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
  if(type==='horn'){
   // Open the horn section's upper harmonics as breath pressure builds.
   const filter=ctx.createBiquadFilter();
   filter.type='lowpass';
   filter.frequency.setValueAtTime(290,time);
   filter.frequency.exponentialRampToValueAtTime(1450,time+attack*1.5);
   filter.frequency.exponentialRampToValueAtTime(570,time+duration);
   osc.connect(filter).connect(env);
  }else osc.connect(env);
  env.connect(this.output(bus,pan));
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
