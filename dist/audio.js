import {BOSSES} from './data.js';
import {Synth} from './synth.js';
import {stepSeconds,titleStep,missionStep,entranceStep,bossStep} from './score.js';
import {arrival,blast,surfaceSound,phaseChange,position,shot,strike,windup} from './effects.js';

function featuredBoss(game){
 // Follow the player's front first. Keep the objective audible while
 // crossing fronts, even when a reinforcement is fighting elsewhere.
 const alive=e=>e.type==='boss'&&e.hp>0;
 return game.entities.find(e=>alive(e)&&e.lane===game.player.lane)
  ??(game.missionBoss?.hp>0?game.missionBoss:game.entities.find(alive));
}

export function battleMusic(game,boss=featuredBoss(game)){
 if(game.stage==='entrance')return 'entrance';
 if(boss)return BOSSES[boss.bossIndex].id;
 const player=game.player;
 const underFire=game.entities.some(e=>e.hp>0&&e.team<0&&e.lane===player.lane&&
  (e.type==='turret'||e.type==='base')&&Math.abs(e.x-player.x)<=e.range+player.w*.4);
 return underFire?'siege':'march';
}

export class AudioEngine extends Synth {
 constructor(){
  super();
  this.musicVolume=.35;this.sfxVolume=.65;this.muted=false;this.frontMusicMuted=false;
  this.mission=0;this.front=0;this.scene='march';this.step=0;this.bossStep=0;
  this.arrivalUntil=0;this.duckUntil=0;this.siegeMix=0;this.bossMix=0;
  this.cooldowns=new Map();
 }
 unlock(){
  if(!this.ctx){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   let ctx;
   try{ctx=new Context();}catch{return;}
   this.setup(ctx);
  }
  if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')void this.ctx.resume().catch(()=>{});
 }
 get musicGain(){
  if(this.muted)return 0;
  const level=this.musicVolume*.3525;
  if(this.scene==='title')return level;
  return this.frontMusicMuted?0:level*.85;
 }
 setVolumes(){
  if(!this.musicBus)return;
  const gain=this.musicBus.gain,now=this.ctx.currentTime,level=this.musicGain;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(now<this.duckUntil?level*.25:level,now,.016);
  if(now<this.duckUntil)gain.setTargetAtTime(level,this.duckUntil,.047);
  this.fxBus.gain.setTargetAtTime(this.muted?0:this.sfxVolume*.48,now,.014);
 }
 duckMusic(seconds){
  if(!this.musicBus)return;
  this.duckUntil=Math.max(this.duckUntil,this.ctx.currentTime+seconds);
  this.setVolumes();
 }
 start(mission=0,resume=false){
  if(!this.ctx)return;
  if(mission==='title'&&this.scene==='title'&&this.timer!=null)return;
  this.stop();
  this.openMix();
  this.arrivalUntil=this.duckUntil=this.siegeHoldUntil=0;
  this.cooldowns.clear();
  this.lastPlayerShot=this.lastBlast=-1;
  this.cueUntil=0;
  if(!resume){
   this.mission=mission;this.front=0;this.scene=mission==='title'?'title':'march';this.intense=false;
   this.step=this.bossStep=this.siegeMix=this.bossMix=0;
  }
  this.setVolumes();
  this.nextNote=this.ctx.currentTime+.045;
  this.timer=setInterval(()=>this.schedule(),30);
  this.schedule();
 }
 follow(game){
  if(!this.ctx)return;
  this.front=game.player.lane;
  const boss=featuredBoss(game);
  this.setScene(battleMusic(game,boss),!!boss&&boss.hp<=boss.maxHp*.5);
 }
 setScene(scene,intense=false){
  const now=this.ctx.currentTime;
  if(scene==='siege')this.siegeHoldUntil=now+1.75;
  if(scene==='march'&&this.scene==='siege'&&now<this.siegeHoldUntil)return;
  if(scene!==this.scene){
   this.bossStep=this.bossMix=0;
   this.scene=scene;
  }
  this.intense=intense;
 }
 stop(){
  clearInterval(this.timer);
  this.timer=null;
  this.accent=null;
  this.closeMix();
 }
 schedule(){
  if(!this.musicBus)return;
  const d=stepSeconds(this.mission),now=this.ctx.currentTime;
  // A stalled tab must never replay a backlog of notes all at once.
  if(this.nextNote<now)this.nextNote=now+.01;
  while(this.nextNote<now+.15){
   this.musicStep(this.step++,this.nextNote,d);
   this.nextNote+=d;
  }
 }
 musicStep(step,t,d){
  if(this.scene==='entrance'){
   if(this.musicGain)entranceStep(this,this.bossStep,t,d);
   this.bossStep++;
   return;
  }
  if(this.scene==='title'){
   if(this.musicGain)titleStep(this,step,t,d);
   return;
  }
  // Leave the end of the alarm clear for a clean downbeat in the new key.
  if(t<this.arrivalUntil)return;
  if(this.scene!=='march'&&this.scene!=='siege'){
   this.bossMix=Math.min(1,this.bossMix+.85);
   if(this.musicGain)bossStep(this,this.bossStep,t,d);
   this.bossStep++;
  }else{
   this.siegeMix=Math.max(0,Math.min(1,this.siegeMix+(this.scene==='siege'?.16:-.12)));
   if(this.musicGain)missionStep(this,step,t,d);
  }
 }
 // Coalesce overlapping background events without stealing player or boss cues.
 ready(key,seconds){
  const t=this.ctx.currentTime;
  if(t<(this.cooldowns.get(key)??0))return false;
  this.cooldowns.set(key,t+seconds);
  return true;
 }
 grunt(variant=0){
  if(!this.ctx)return;const t=this.ctx.currentTime,d=.22+variant*.055,voice=this.ctx.createOscillator(),gain=this.ctx.createGain();
  voice.type='sawtooth';voice.frequency.setValueAtTime(170+variant*28,t);voice.frequency.exponentialRampToValueAtTime(57+variant*9,t+d);
  gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.3,t+.022);gain.gain.exponentialRampToValueAtTime(.001,t+d);
  const filters=[420,1050].map(f=>{const b=this.ctx.createBiquadFilter();b.type='bandpass';b.Q.value=3;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(f*.65,t+d);voice.connect(b);b.connect(gain);return b;});
  gain.connect(this.fxBus);voice.start(t);voice.stop(t+d);voice.onended=()=>{voice.disconnect();gain.disconnect();filters.forEach(f=>f.disconnect());};
  this.hiss(.11,.13,660,t);this.tone(73,.13,'triangle',.17,t+.16,this.fxBus,30);
 }

 event(e){
  // A context alone cannot play sounds. Events may arrive just after
  // pause or before the first mix opens on a user gesture.
  if(!this.fxBus)return;
  if(e.type==='strongholdFall'&&this.ctx){
   this.setScene('entrance');
   this.arrivalUntil=this.duckUntil=0;
   this.setVolumes();
   return;
  }
  if(e.type==='lastStand'&&this.ctx){this.setScene('samurai');return;}
  if(e.type==='death')this.accent=null;
  if(!this.ctx||this.muted)return;
  const t=this.ctx.currentTime,pan=position(e.offset);
  if(e.type==='radio'){
   // Air support acknowledges the call without replacing the streak music.
   const inbound=e.level===51;
   if(!inbound)this.accent={level:e.level,start:t+.75,until:t+(e.level===30?20:6.7)};
   if(!this.sfxVolume)return;
   const tone=inbound?665:760+e.level*8;
   this.hiss(.15,.29,2750,t,this.fxBus,'bandpass',0,800);
   this.tone(tone,.067,'triangle',.19,t,this.fxBus);
   this.tone(tone*1.32,.08,'triangle',.13,t+.059,this.fxBus);
   return;
  }
  if(!this.sfxVolume)return;
  // Leave a pocket for each warning, including the quieter notes at the
  // end of a charge. Only accompanying fire recedes during that time.
  if(e.type==='counterCue'||e.type==='bossWindup'){
   this.cueUntil=Math.max(this.cueUntil||0,t+e.duration);
  }
  const warning=t<this.duckUntil||t<this.cueUntil;
  const background=warning?.29:this.bossMix>0?.48:.68;
  if(e.type==='shot'){
   if(e.player){
    // Keep the first transient, then leave room for the score during sustained fire.
    const rapid=(e.kind==='rifle'||e.kind==='hybrid')&&t-this.lastPlayerShot<.16;
    this.burstGain=rapid?Math.max(.39,this.burstGain*.75):1;
    this.lastPlayerShot=t;
    const gain=e.kind==='electric'?.64:1;
    shot(this,e,t,gain*this.burstGain*(warning?.62:1));
   }else if(this.ready('backgroundShot',.085))shot(this,e,t,background);
  }else if(e.type==='bossPhase'){
   this.cueUntil=t+1.2;
   const root=[73,82,55,0,0,65,49][e.boss]||65;
   this.hiss(.82,.52,340,t,this.fxBus,'lowpass',pan,1950);
   for(const [i,n] of (e.phase===2?[1,1.5,2]:[2,1.5,1,.75]).entries()){
    this.tone(root*n,.55,'brass',.36,t+i*.145,this.fxBus,root*n*.94,pan);
    this.tone(root*n*2,.46,'horn',.17,t+i*.145,this.fxBus,root*n*2.01,pan);
   }
  }else if(e.type==='signature'){
   this.cueUntil=t+e.duration;
   const ice=['tunnel','icefield'].includes(e.kind),blade=['swords','charge'].includes(e.kind);
   const dive=['breath','dive','eruption'].includes(e.kind);
   this.hiss(e.duration,.38,ice?4400:blade?2900:dive?425:1030,t,this.fxBus,'bandpass',pan,ice?950:dive?2300:510);
   this.tone(ice?530:blade?720:dive?102:143,e.duration,blade?'steel':ice?'glass':'horn',.21,t,this.fxBus,ice?1520:blade?1410:dive?42:375,pan);
   this.tone(88,.31,'triangle',.42,t+e.duration-.07,this.fxBus,37,pan);
  }else if(e.type==='counterSuccess'){
   const base=e.kind==='reflect'?780:e.kind==='freeze'?1030:510;
   this.tone(base,.093,'triangle',.17,t,this.fxBus,base*1.51,pan);
   this.tone(base*1.5,.19,'sine',.15,t+.08,this.fxBus,base*2,pan);
   this.hiss(.14,.21,2450,t,this.fxBus,'bandpass',pan,6200);
  }else if(e.type==='energyGather'){
   this.tone(105,e.duration*.82,'sine',.31,t,this.fxBus,430,pan);
   this.tone(172,e.duration*.63,'triangle',.14,t+.16,this.fxBus,830,pan);
   this.hiss(e.duration*.9,.28,480,t,this.fxBus,'bandpass',pan,3900);
  }else if(e.type==='energyLaunch'){
   this.tone(670,.29,'triangle',.23,t,this.fxBus,122,pan);
   this.tone(143,.39,'sine',.66,t,this.fxBus,49,pan);
   this.hiss(.37,.6,5100,t,this.fxBus,'lowpass',pan,520);
  }else if(e.type==='energyBreak'){
   this.tone(190,.26,'sine',.45,t,this.fxBus,38,pan);
   this.hiss(.18,.44,3800,t,this.fxBus,'lowpass',pan,730);
   this.tone(865,.1,'glass',.18,t,this.fxBus,420,pan);
  }else if(e.type==='fighterStrike'){
   const cut=e.kind==='lunge'||e.kind==='crosscut';
   this.hiss(cut?.17:.09,.34,cut?3800:1300,t,this.fxBus,'bandpass',pan,420);
   if(cut)this.tone(1130,.07,'steel',.08,t,this.fxBus,550,pan);
   else this.tone(125,.13,'sine',e.finish?.48:.25,t,this.fxBus,46,pan);
  }else if(e.type==='explosion'||e.type==='vehicleDeath'||e.type==='bossDeath'){
   if(e.type==='bossDeath')blast(this,e,t);
   else if(this.ready(e.large?'largeBlast':e.type,.12)){
    // Multiple impacts can arrive in the same frame. Keep the first
    // transient and let the low tail clear before another full blast.
    const space=Math.min(1,(t-(this.lastBlast??-1))/.56);
    blast(this,e,t,background*(.33+.67*space));
    this.lastBlast=t;
   }
  }else if(e.type==='enemyDeath'){
   if(this.ready('grunt',.18))this.grunt(e.variant);
  }else if(e.type==='death'){
   this.grunt(2);this.tone(92,.64,'sine',.49,t,this.fxBus,27);
  }else if(e.type==='supplyCut'||e.type==='gridOff'){
   for(const [i,n] of [523,392,261].entries())this.tone(n,.18,'steel',.14,t+i*.095,this.fxBus,n*.96,pan);
   this.hiss(.52,.17,1800,t,this.fxBus,'lowpass',pan,150);
  }else if(e.type==='iceCrack'||e.type==='iceShatter'){
   const broken=e.type==='iceShatter';
   this.hiss(broken?.48:.25,.31,broken?5300:2180,t,this.fxBus,'highpass',pan,970);
   for(let i=0;i<(broken?9:4);i++)this.tone(910+i*210,.12,'steel',.07,t+i*.034,this.fxBus,550+i*115,pan);
  }else if(e.type==='gridWarn'||e.type==='gridPulse'){
   const warn=e.type==='gridWarn';
   this.tone(warn?485:1480,warn?.56:.15,'triangle',warn?.16:.21,t,this.fxBus,warn?975:331,pan);
  }else if(e.type==='ventWarn'||e.type==='ventBurst'){
   const warn=e.type==='ventWarn';
   if(this.ready(e.type,.32)){
    this.hiss(warn?1.34:.73,.27,warn?286:1850,t,this.fxBus,'lowpass',pan,warn?1730:197);
    this.tone(warn?42:148,warn?.97:.52,'sine',.25,t,this.fxBus,warn?116:37,pan);
   }
  }else if(e.type==='guardArrival'){
   this.tone(147,.32,'horn',.16,t,this.fxBus,196,pan);this.tone(221,.37,'horn',.16,t+.21,this.fxBus,196,pan);
  }else if(e.type==='crash'||e.type==='collapse'){
   if(!this.ready('wreck',.26))return;
   const steel=e.type==='crash';
   this.tone(steel?258:107,.44,steel?'steel':'sine',.29,t,this.fxBus,42,pan);
   this.hiss(.7,.26,1230,t,this.fxBus,'lowpass',pan,144);
   for(let i=0;i<5;i++){
    const at=t+i*.071+i*i*.014;
    this.hiss(.114,.22-i*.032,steel?3150:790,at,this.fxBus,'bandpass',pan,412);
    this.tone(steel?410-i*29:138-i*11,.132,steel?'steel':'sine',.089,at,this.fxBus,68,pan);
   }
  }else if(e.type==='bodyImpact'){
   if(!this.ready('bodyImpact',.09))return;
   const g=e.distant?.22:1;
   this.hiss(e.heavy?.26:.13,(e.heavy?.41:.23)*g,e.heavy?1100:680,t,this.fxBus,'lowpass',pan);
   this.tone(e.heavy?85:110,e.heavy?.32:.19,'sine',(e.heavy?.4:.24)*g,t,this.fxBus,35,pan);
  }else if(e.type==='bossRetreat'){
   this.hiss(.72,.24,920,t,this.fxBus,'lowpass',pan,210);
   this.tone(220,.27,'horn',.2,t,this.fxBus,196,pan);
   this.tone(147,.64,'horn',.23,t+.23,this.fxBus,110,pan);
  }else if(e.type==='bossArrival'){
   if(e.entrance){
    this.hiss(1.8,.52,480,t,this.fxBus,'lowpass',.3,2800);
    this.tone(142,1.25,'horn',.32,t,this.fxBus,59,.3);
    return;
   }
   this.arrivalUntil=t+1.55;
   this.duckMusic(1.55);
   arrival(this,BOSSES[e.boss]?.id,t);
  }else if(e.type==='breakthrough'){
   for(const [i,n] of [0,7,12].entries()){
    this.tone(147*2**(n/12),i===2?.45:.16,'bugle',.23,t+i*.116);
   }
   this.tone(94,.66,'concert',.64,t+.232);
  }else if(e.type==='bossCast'){
   if(e.kind==='sling'){
    this.hiss(.33,.43,5400,t,this.fxBus,'bandpass',pan,1350);
    this.tone(1420,.14,'glass',.076,t,this.fxBus,null,pan);
    this.tone(2167,.18,'sine',.063,t+.018,this.fxBus,null,pan);
   }else{
    this.hiss(.51,.79,780,t,this.fxBus,'lowpass',pan,2680);
    this.tone(101,.2,'triangle',.24,t,this.fxBus,58,pan);
   }
  }else if(e.type==='counterCue'){
   const pitch=e.kind==='frost'||e.kind==='pulse'?740:e.kind==='blades'?440:330;
   for(let i=0;i<3;i++)this.tone(pitch*(1+i*.25),.1,'glass',.18,t+i*e.duration*.32,this.fxBus,null,pan);
  }else if(e.type==='counterStrike'){
   const bus=this.fxBus;
   if(e.kind==='pulse'){
    this.tone(273,.31,'drive',.21,t,bus,47,pan);
    for(let i=0;i<6;i++)this.hiss(.064,.44,6100,t+i*.032,bus,'bandpass',pan,1300);
   }else if(e.kind==='frost'||e.kind==='icicles'){
    this.hiss(.49,.78,5700,t,bus,'highpass',pan,900);
    this.tone(146,.19,'triangle',.27,t,bus,62,pan);
    for(const [i,f] of [2052,3180,1343,2907,1855].entries()){
     this.tone(f,.14,'sine',.106,t+i*i*.009,bus,null,pan);
     this.hiss(.09,.45,3900,t+i*i*.009,bus,'bandpass',pan);
    }
   }else if(e.kind==='blades'){
    this.hiss(.51,.88,6100,t,bus,'bandpass',pan,730);
    this.tone(367,.78,'metal',.56,t,bus,null,pan);
    this.tone(82,.65,'taiko',.45,t,bus,null,pan);
   }else{
    this.hiss(.77,.82,e.kind==='gust'?1800:1050,t,bus,'lowpass',pan,300);
    this.tone(e.kind==='quake'?55:84,.63,'concert',.57,t,bus,null,pan);
   }
  }else if(e.type==='bossWindup'){
   windup(this,e.kind,t,e.duration,pan);
  }else if(e.type==='bossStrike'){
   strike(this,e,t);
  }else if(e.type==='samuraiShift'){
   phaseChange(this,t);
  }else if(e.type==='portOpen'){
   this.hiss(.27,.37,2400,t+.11,this.fxBus,'bandpass',pan);
   this.tone(554,.18,'glass',.2,t+.14,this.fxBus,null,pan);
   this.tone(831,.29,'glass',.2,t+.26,this.fxBus,null,pan);
  }else if(e.type==='coreHit'){
   if(!this.ready('core',.115))return;
   this.tone(1380,.2,'sine',.21,t,this.fxBus,910,pan);
   this.hiss(.12,.36,3300,t,this.fxBus,'bandpass',pan);
  }
  else if(e.type==='heartbeat'){this.tone(57,.13,'sine',.32);this.tone(49,.17,'sine',.24,t+.19);}
  else if(e.type==='surface'&&this.ready('surface',.086))surfaceSound(this,e,t,warning?.4:.92);
  else if(e.type==='cache'&&this.ready('cache',1.4)){
   this.tone(335,.35,'glass',.18,t,this.fxBus,640,pan);
   this.tone(875,.25,'steel',.19,t+.1,this.fxBus,930,pan);
  }else if(e.type==='rare'&&this.ready('rare',.6)){
   for(const [i,hz] of [330,494,660,990].entries())
    this.tone(hz,i===3?.6:.21,i===3?'glass':'pick',warning?.11:.22,t+i*.072);
  }else if(e.type==='aftershock'){
   this.hiss(.37,.53,758,t,this.fxBus,'lowpass',0,146);
   this.tone(155,.51,'drive',.29,t,this.fxBus,41);
  }else if(e.type==='focusReady')this.tone(710,.11,'glass',.11,t,this.fxBus,1090);
  else if(e.type==='discard')this.hiss(.16,.31,370,t,this.fxBus,'bandpass',-.3);
  else if(e.type==='fortHit'){
   if(!this.ready('fort:'+e.feedback,.16))return;
   if(e.feedback==='deflect'){this.tone(1890,.06,'triangle',.22,t,this.fxBus,980);this.tone(2650,.035,'sine',.09,t,this.fxBus,1540);}
   else{this.hiss(.12,.30,1050,t);this.tone(140,.16,'triangle',.32,t,this.fxBus,47);}
  }
  else if(e.type==='launcherJam'){this.hiss(.11,.22,1800,t);this.tone(560,.14,'triangle',.24,t,this.fxBus,110);}
  else if(e.type==='repairDispatch'){this.tone(495,.08,'sine',.2,t);this.tone(660,.12,'sine',.18,t+.12);}
  else if(e.type==='outriderRev'){this.tone(64,.52,'sawtooth',.16,t,this.fxBus,145);}
  else if(e.type==='outriderCharge'){this.tone(150,.3,'sawtooth',.13,t,this.fxBus,85);}
  else if(e.type==='outriderSkid'){this.hiss(.22,.19,1800,t);}
  else if(e.type==='frostPrime'){this.tone(640,.5,'sine',.19,t,this.fxBus,1090);}
  else if(e.type==='frostSpray'){this.hiss(.68,.25,2400,t);}
  else if(e.type==='frostBreak'){this.hiss(.21,.24,3500,t);this.tone(1320,.12,'triangle',.15,t,this.fxBus,450);}
  else if(e.type==='shieldUp'||e.type==='shieldDown'){const up=e.type==='shieldUp';this.tone(up?180:510,.24,'triangle',.24,t,this.fxBus,up?510:130);}
  else if(e.type==='slagLoad'){this.tone(83,.37,'triangle',.21,t,this.fxBus,146);}
  else if(e.type==='slagLaunch'){this.hiss(.23,.25,670,t);this.tone(160,.27,'sawtooth',.16,t,this.fxBus,44);}
  else if(e.type==='slagCrack'){this.hiss(.13,.25,1700,t);this.tone(220,.16,'triangle',.17,t,this.fxBus,80);}
  else if(e.type==='mortarLock'){
   this.duckMusic(.22);
   this.tone(770,.07,'square',.13,t,this.fxBus,510);
   this.tone(365,.13,'triangle',.29,t+.085,this.fxBus,245);
  }
  else if(e.type==='missileWarning'){
   if(!this.ready('missileWarning',1.3))return;
   this.duckMusic(.42);
   this.tone(940,.08,'triangle',.35,t);this.tone(1240,.10,'triangle',.35,t+.14);
  }
  else if(e.type==='ricochet'){if(!this.ready('ricochet',.1))return;this.tone(1600,.09,'triangle',.11,t,this.fxBus,430);}
  else if(e.type==='mineTrigger'){this.tone(1150,.06,'square',.12);this.tone(1450,.05,'square',.1,t+.15);}
  else if(e.type==='jetBoost'){this.hiss(.38,.23,1450);this.tone(80,.28,'sawtooth',.06,t,this.fxBus,170);}

  else if(e.type==='deploy'){
   this.hiss(.14,.39,2400,t);this.tone(127,.36,'triangle',.44,t,this.fxBus,48);
   for(const [i,f] of [330,494,659].entries())this.tone(f,.16,'brass',.19,t+i*.09);
  }
  else if(e.type==='warning'){for(let i=0;i<3;i++)this.tone(420,.19,'sawtooth',.17,t+i*.32,this.fxBus,670);}
  else if(e.type==='pickup'&&this.ready('pickup',.26)){
   [660,880,1320].forEach((f,i)=>this.tone(f,.12,'triangle',.17,t+i*.06));
  }
  else if(e.type==='hurt'){this.hiss(.075,.24,550);this.tone(85,.08,'triangle',.2);}

  else if(e.type==='challenge'){
   for(const [i,hz] of [494,660,988].entries())this.tone(hz,.22,'glass',warning?.068:.132,t+i*.09);
  }
  else if(e.type==='wing'){
   this.hiss(1.45,.4,315,t,this.fxBus,'bandpass',-.6,1450);
   this.hiss(1.31,.47,1800,t+.58,this.fxBus,'lowpass',.6,181);
   this.tone(88,1.8,'sine',.24,t,this.fxBus,43);
  }else if(e.type==='reload'){
   this.hiss(.105,.14,3800,t,this.fxBus,'bandpass');
   this.tone(362,.081,'steel',.06,t+.055,this.fxBus,181);
  }else if(e.type==='loaded'){
   this.hiss(.056,.2,1720);this.tone(630,.075,'steel',.11,t,this.fxBus,360);
  }
  else if(e.type==='switch'){
   this.hiss(.068,.32,5200);this.hiss(.091,.27,2400,t+.078);
   this.tone(770,.081,'triangle',.16,t+.074,this.fxBus,355);
  }
  else if(e.type==='empty'||e.type==='deny')this.tone(190,.04,'square',.1);
  else if(e.type==='roll'){
   this.hiss(.18,.19,840);this.hiss(.09,.12,2050,t+.18);
   this.tone(130,.13,'triangle',.21,t+.25,this.fxBus,46);
  }
  else if(e.type==='perfectDodge'){
   this.tone(185,.28,'sine',.21,t,this.fxBus,54);this.hiss(.32,.12,780,t);
   this.tone(650,.36,'triangle',.15,t+.06,this.fxBus,1320);
   this.tone(990,.26,'triangle',.1,t+.18,this.fxBus,1980);
  }
  else if(e.type==='jump')this.hiss(.07,.07,1200);
  else if(e.type==='drill'){
   this.tone(67,.093,'drive',.19,t,this.fxBus,128);
   if(this.ready('drill',.14))this.hiss(.14,.14,1750,t,this.fxBus,'bandpass',0,3100);
  }
  else if(e.type==='melee'){
   this.hiss(.155,.32,1280,t,this.fxBus,'bandpass',0,4750);
   this.tone(750,.112,'steel',.1,t+.05,this.fxBus,267);
  }
 }
 finish(win){
  clearInterval(this.timer);
  this.timer=null;
  if(!this.musicBus||!this.musicGain)return;
  const t=this.ctx.currentTime+.88;
  this.duckUntil=t-.1;this.setVolumes();
  const melody=win?[330,392,494,659]:[220,175,147,110];
  melody.forEach((f,i)=>{
   const at=t+i*.19,duration=i===3?.92:.17;
   this.tone(f,duration,'brass',.38,at,this.musicBus,null,-.3);
   this.tone(f/2,duration,'lead',.46,at,this.musicBus,null,.3);
   if(i===3){
    this.tone(f*.75,duration,'strings',.42,at,this.musicBus);
    this.tone(win?82.4:55,.91,'horn',.43,at,this.musicBus);
    this.tone(75,.65,'drum',.72,at,this.musicBus);
   }
  });
 }
}
