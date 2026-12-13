// Each step is a sixteenth. Chord roots and melodies are semitones from
// the mission tonic. All arrangements share a pulse, even through a siege.
const missions=[
 {bpm:142,key:40,chords:[0,-4,3,-2, 0,-4,-7,-2],voice:'lead'},
 {bpm:138,key:42,chords:[0,-2,-4,-5, -4,3,-2,0],voice:'glass'},
 {bpm:148,key:38,chords:[0,0,-4,-2, 0,3,-5,-5],voice:'brass'},
 {bpm:152,key:37,chords:[0,-7,-4,-2, 3,-2,-4,-5],voice:'drive'},
 {bpm:156,key:38,chords:[0,-4,-2,-5, 0,-7,-4,-2],voice:'reed'},
];
export const stepSeconds=mission=>15/missions[mission].bpm;
const hz=midi=>440*2**((midi-69)/12);

// Calls and answers for i, III, iv, V, VI and VII. Each entry gives the
// step, pitch above the tonic and length. Rests leave the backbeat exposed.
const calls={
 0: [[0,7,2.5],[3,12,2.5],[6,10,1.6],[8,7,4.2],[13,3,1],[14,5,1.6]],
 3: [[0,7,3],[4,10,2],[7,14,4],[12,12,1.5],[14,10,1.5]],
 '-7':[[0,5,3],[4,8,2],[6,12,5],[12,8,2],[14,7,1.6]],
 '-5':[[0,7,5],[6,11,1.6],[8,14,3],[12,11,2],[14,7,1.6]],
 '-4':[[0,8,4],[5,7,1.6],[7,3,5],[13,5,1],[14,7,1.6]],
 '-2':[[0,5,4],[6,2,2],[8,5,2.5],[11,7,4]],
};
const answers={
 0:[[0,12,6],[8,7,2],[11,3,2],[14,0,1.6]],
 3:[[0,15,5],[6,14,2],[8,10,3],[12,7,3]],
 '-7':[[0,8,5],[6,7,2],[8,5,6]],
 '-5':[[0,11,3],[3,14,3],[6,19,5],[12,14,1.5],[14,11,1.6]],
 '-4':[[0,12,5],[6,15,1.7],[8,12,2],[11,8,4]],
 '-2':[[0,14,5],[6,12,2],[8,10,3],[12,5,1.5],[14,7,1.6]],
};

// Mission-specific two-bar hooks above the changing bass line. Each
// triple is an onset, a chord-relative interval and a sustain in steps.
const arrangements=[
 {kicks:[[0,3,8,10],[0,6,8,11]],snare:[4,12],accents:[0,3,6,10]},
 {kicks:[[0,7,10],[0,6,11]],snare:[8],accents:[0,7],
  hook:[[[0,12,5],[6,19,2],[9,14,2],[12,12,3]],[[2,7,3],[6,14,3],[11,12,5]]]},
 {kicks:[[0,3,6,10,14],[0,3,6,9,11]],snare:[4,12],accents:[0,3,6,9,11,14],
  hook:[[[0,0,2],[3,7,2],[6,12,4],[11,7,1],[14,14,1]],[[0,12,3],[5,7,1],[6,7,1],[9,0,5]]]},
 {kicks:[[0,2,3,8,10,11],[0,3,7,8,10,14]],snare:[4,12],accents:[0,2,3,6,8,10,11,14],
  hook:[[[0,7,4],[5,12,2],[8,13,1.5],[10,12,2],[13,7,3]],[[0,12,3],[4,14,2],[6,19,5],[12,14,3]]]},
 {kicks:[[0,3,6,12],[0,6,10,14]],snare:[8],accents:[0,6,10],
  hook:[[[0,12,5],[6,7,1.5],[8,5,2],[11,7,3]],[[0,0,3],[4,5,2],[7,7,3],[12,12,3]]]},
];

function localRhythm(a,bar,s,t,d,root,note){
 const bus=a.musicBus;
 switch(a.mission){
  case 0: // Cadence rolls at the end of the marching band phrase.
   if(bar%4===3&&[7,13,14,15].includes(s))snare(a,t,.32+(s%4)*.09);
   break;
  case 1: // Echoed chimes over an open half-time pulse.
   if(s%4===2){
    const n=root+[31,36,38,36][s>>2];
    note(n,2.8,'glass',.22,-.6);
    a.tone(hz(n),d*2.5,'glass',.125,t+d*1.5,bus,null,.6);
   }
   break;
  case 2: // Alternating machinery, with a metallic answer on the offbeat.
   if([0,3,6,10,14].includes(s))note(root+12,1,'steel',.26,s%2?.6:-.6);
   if(s===7||s===15)a.hiss(.16,.26,3700,t,bus,'bandpass',.6,940);
   break;
  case 3: // Low rolling toms underneath the gallop.
   if([0,3,6,10,11,14].includes(s))drum(a,t,s%2?.46:.65,s%2?125:87,s%2?-.6:.6);
   break;
  case 4: // The war drums foreshadow the Samurai's five accents.
   if([0,3,6,10,14].includes(s))drum(a,t,.86,s%2?132:86,s%2?-.3:.3);
   if([0,6,8,12].includes(s))note(root+(s===6?19:24),3,'pluck',.42,-.3);
 }
 // The upper fronts add a counter-line without resetting the playhead.
 if(a.front>0&&s%4===2){
  const n=root+[19,24,26,19][s>>2];
  note(n,2.3,['lead','glass','steel','drive','pluck'][a.mission],.19,.6);
  if(a.front===2)note(n-12,2.4,'brass',.2,-.6);
 }
}

function kick(a,t,g){
 a.tone(158,.075,'sine',.65*g,t,a.musicBus,49);
 a.tone(57,.17,'drum',.94*g,t+.004,a.musicBus);
 a.hiss(.055,.29*g,3600,t,a.musicBus,'bandpass');
}
function snare(a,t,g){
 a.tone(183,.125,'drum',.6*g,t,a.musicBus);
 a.hiss(.34,.83*g,2350,t+.005,a.musicBus,'bandpass',.3,1150);
 a.hiss(.21,.26*g,4800,t+.012,a.musicBus,'highpass',-.3);
}
function drum(a,t,g,pitch,pan){
 a.tone(pitch*1.32,.13,'triangle',.63*g,t,a.musicBus,pitch);
 a.tone(pitch,.325,'drum',.75*g,t+.006,a.musicBus,null,pan);
 a.tone(pitch*1.57,.185,'drum',.32*g,t+.012,a.musicBus,null,-pan);
 a.hiss(.19,.38*g,1250,t,a.musicBus,'lowpass',pan);
}
function cymbal(a,t){
 a.hiss(1.25,.32,4700,t,a.musicBus,'highpass',-.6);
 a.hiss(.86,.24,7100,t+.009,a.musicBus,'bandpass',.6,4400);
}
function pair(a,t,midi,duration,type,g){
 // Slightly detuned desks, separated across the stereo field.
 const f=hz(midi);
 a.tone(f*.993,duration,type,g,t,a.musicBus,null,-.6);
 a.tone(f*1.007,duration,type,g,t+.009,a.musicBus,null,.6);
}

export function missionStep(a,step,t,d){
 const {key,chords,voice}=missions[a.mission],s=step%16,bar=Math.floor(step/16)%32;
 const arrangement=arrangements[a.mission];
 const part=Math.floor(bar/8),siege=a.siegeMix,breakdown=part===2&&bar%8<4&&siege<.5;
 const chord=chords[bar%8],root=key+chord,bus=a.musicBus;
 const note=(n,len,type,g,pan=0)=>a.tone(hz(n),d*len,type,g,t,bus,null,pan);
 if(s===0&&bar%8===0)cymbal(a,t);
 const fill=bar%8===7&&s>=10;
 if(fill){
  if(s===10||s>=12)drum(a,t,.78,160-(s-10)*16,s<13?-.6:.6);
 }else{
  const kicks=breakdown?[0,10]:arrangement.kicks[bar%2];
  if(kicks.includes(s))kick(a,t,1);
  if(breakdown?s===8:arrangement.snare.includes(s))snare(a,t,.88);
  if(!breakdown)localRhythm(a,bar,s,t,d,root,note);
  if(siege>0&&[2,7,14].includes(s))kick(a,t,.72*siege);
  if(siege>0&&[4,12].includes(s))drum(a,t,.61*siege,98,-.3);
 }
 if(s%2===0&&!breakdown){
  const open=s===6||s===14;
  a.hiss(open?.29:.092,open?.16:s%4?.1:.07,6800,t,bus,'highpass',.3);
 }
 if(s%2===0&&(!breakdown||s%4===0)){
  const pickup=s===14&&bar%2;
  note(root+(pickup?7:s===6?12:0),breakdown?3.4:1.65,'bass',s%4?.34:.46);
 }
 if(s===0){
  pair(a,t,root+19,d*15,'strings',breakdown?.26:.18);
  note(root+12,15,'strings',.18);
 }
 if(arrangement.accents.includes(s)&&!breakdown){
  pair(a,t,root+12,d*(s===0?2.7:1.7),['drive','reed','steel','drive','pluck'][a.mission],.24+siege*.08);
  note(root+19,1.5,'drive',.21,.3);
 }
 if((part===1||siege>0)&&s%2===0){
  const arp=[0,7,12,7,19,12,7,12][s/2];
  note(root+12+arp,1.4,'glass',part===1?.21:.19*siege,s%4?-.6:.6);
 }
 // Trade the lead with a quieter answer, drop into half time, then
 // double the returning hook in octaves for the last eight bars.
 const phrase=(part===1||bar%8>=4)?answers:calls;
 if((part===1||breakdown)&&bar%2===0)return;
 const hook=arrangement.hook&&part!==1&&bar%8<6?arrangement.hook[bar%2]:null;
 for(const [at,pitch,length] of hook??phrase[chord]){
  if(s!==at)continue;
  const n=(hook?root:key)+24+pitch;
  if(breakdown||voice==='glass')note(n,length,'glass',.47,-.3);
  else pair(a,t,n,d*length,voice,.225);
  if(part===3||siege>.5)note(n-12,length,'brass',.22,.3);
  a.tone(hz(n),d*length*.75,'reed',.08,t+d*3,bus,null,.6);
 }
}

// The low drum accents and answering figure give each opponent a signature.
// The second four bars change the bass under the same rhythmic fingerprint.
const bosses={
 helicopter:{bass:[0,0,-4,-2,0,3,-4,-5],hits:[0,2,6,8,10,14],voice:'drive',call:[[0,7,3],[4,12,1],[6,12,3],[10,10,2],[12,7,3]]},
 sling:{bass:[0,1,0,-4,0,1,-4,-5],hits:[0,6,9,12],voice:'glass',call:[[0,12,4],[5,13,3],[8,7,2],[11,3,4]]},
 doom:{bass:[0,0,-6,1,0,-4,-6,-5],hits:[0,3,8,11,14],voice:'brass',call:[[0,0,5],[6,6,1.6],[8,5,5],[14,1,1.8]]},
 robot:{bass:[0,-2,0,-4,0,-2,3,1],hits:[0,2,4,6,10,14],voice:'drive',call:[[0,7,3],[4,10,3],[8,7,3],[12,3,3]]},
 crab:{bass:[0,-4,1,0,0,1,-4,-5],hits:[0,3,6,9,12],voice:'reed',call:[[0,12,2],[3,7,2],[6,1,5],[12,0,3]]},
 hell:{bass:[0,1,3,1,0,-4,1,-5],hits:[0,4,6,7,10,12,14],voice:'lead',call:[[0,12,2],[3,13,2],[6,16,4],[11,13,1.5],[13,7,3]]},
 samurai:{bass:[0,0,1,-5,0,-4,1,0],hits:[0,3,6,10,14],voice:'reed',call:[[0,12,4],[6,13,1.6],[8,12,2],[11,7,2],[14,5,1.8]]},
};
export function bossStep(a,step,t,d){
 const {hits,call,bass,voice}=bosses[a.scene];
 const s=step%16,bar=Math.floor(step/16)%16,root=missions[a.mission].key+bass[bar%8];
 const bus=a.musicBus,g=a.bossMix,hot=a.intense;
 const note=(n,len,type,level,pan=0)=>a.tone(hz(n),d*len,type,level*g,t,bus,null,pan);
 if(s===0){
  if(bar%4===0)cymbal(a,t);
  pair(a,t,root,d*13,'horn',.45*g);
  pair(a,t,root+12,d*12,'brass',.27*g);
  pair(a,t,root+19,d*15,'strings',.21*g);
  note(root,13,'bass',.45);
 }
 if(hits.includes(s)){
  drum(a,t,g,s%4===0?79:114,s%4===0?-.3:.3);
  pair(a,t,root+12,d*1.65,'drive',.26*g);
  if(s%4===0||hot)kick(a,t,g*.83);
 }
 if(s===8||hot&&(s===4||s===12))snare(a,t,.88*g);
 if(s%2===0&&(hot||bar%4>=2)){
  const p=[12,19,24,19,12,24,19,24][s/2];
  note(root+p,1.55,'drive',hot?.23:.16,s%4?.6:-.6);
  a.hiss(.11,.13*g,6200,t,bus,'highpass',.3);
 }
 if(bar%2===0){
  for(const [at,pitch,len] of call){
   if(s!==at)continue;
   if(voice==='glass')note(root+24+pitch,len,'glass',.52,.3);
   else pair(a,t,root+12+pitch,d*len,bar>=8?'brass':voice,.29*g);
   note(root+12+pitch,len,'horn',.29,-.3);
  }
 }else{
  if(s===0||s===6)pair(a,t,root+(s===0?19:12),d*(s===0?5:8),'brass',.26*g);
  if(hot||bar>=8){
   // Answer the opening figure in reverse over the pounding drums.
   for(let i=0;i<call.length;i++){
    if(s===call[i][0])note(root+12+call[call.length-1-i][1],1.8,voice,.32,.6);
   }
  }else if(s===10||s===14)note(root+31,2,'glass',.25,.6);
 }
 if(bar%4===3&&s>=12)drum(a,t,g*(s-10)*.16,160-(s-12)*27,s<14?-.6:.6);
}
