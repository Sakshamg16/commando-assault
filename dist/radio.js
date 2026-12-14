import {CALLS} from './streaks.js';

// Six mono, narrow-band calls. Loading a missing clip must never prevent
// gameplay, the cue tones or captions. Everything uses the existing FX bus.
export function prepareRadio(a){
 const ctx=a.ctx;
 a.radioClips=new Map();
 return Promise.all(Object.keys(CALLS).map(async id=>{
  try{
   const response=await fetch(new URL('./assets/radio/'+id+'.wav',import.meta.url));
   if(response.ok)a.radioClips.set(Number(id),await ctx.decodeAudioData(await response.arrayBuffer()));
  }catch{/* Captions and the radio squelch still work offline. */}
 }));
}
export function radioCall(a,level){
 const ctx=a.ctx,t=ctx.currentTime;
 if(level!==51)a.accent={level,start:t+.75,until:t+(level===30?20:6.7)};
 if(!a.sfxVolume||!a.fxBus)return;
 // If the player calls immediately, let the pilot acknowledge a near-complete
 // transmission in the gap. Fade interrupted calls without delaying gameplay.
 const gap=Math.max(0,(a.radioUntil||0)-t);
 const finish=a.talk&&gap<=.48;
 const at=finish?t+gap+.05:t;
 if(a.talk&&!finish){
  a.talk.gain.gain.setTargetAtTime(0,t,.012);
  a.talk.voice.stop(t+.05);
 }
 const tone=level===51?665:760+level*8;
 a.hiss(.15,.29,2750,at,a.fxBus,'bandpass',0,800);
 a.tone(tone,.067,'triangle',.19,at,a.fxBus);
 a.tone(tone*1.32,.08,'triangle',.13,at+.059,a.fxBus);
 const buffer=a.radioClips?.get(level);
 if(!buffer)return;
 const voice=ctx.createBufferSource(),gain=ctx.createGain();
 voice.buffer=buffer;
 gain.gain.value=level===51?1.08:1.59;
 voice.connect(gain).connect(a.fxBus);
 a.talk={voice,gain};
 const end=at+.12+buffer.duration;
 a.radioUntil=end;
 voice.onended=()=>{if(a.talk?.voice===voice)a.talk=null;voice.disconnect();gain.disconnect();};
 voice.start(at+.12);
 a.hiss(buffer.duration,.032,2240,at+.12,a.fxBus,'bandpass');
 a.hiss(.105,.24,2270,end,a.fxBus,'lowpass',0,560);
}
