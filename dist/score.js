// A quarter note is four ticks. All layers advance on the mission clock,
// including during front changes and the transition into a siege.
const missions=[
 // Grassland. D minor, dotted calls answered by the low brass.
 {bpm:132,key:38,solo:'bugle',roots:[0,0,-4,-2,0,3,-7,-5],
  down:[[0,6,8],[0,4,8,14]],snare:[0,4,7,8,10,12,14,15],
  tune:[
   [[0,7,3],[4,7,1.4],[6,12,5],[12,15,2.8]],
   [[0,14,2.8],[3,12,1],[4,7,5],[10,5,1.8],[12,3,3]],
   [[0,3,4],[6,8,4],[12,12,2],[14,15,1.5]],
   [[0,14,5],[6,10,3],[10,7,1.6],[12,5,3]],
   [[0,12,6],[7,14,1],[8,15,3],[12,19,3]],
   [[0,17,3],[4,15,2],[7,14,1],[8,12,5]],
   [[0,5,3],[4,8,3],[8,12,7]],
   [[0,11,7],[8,7,3],[12,11,1.5],[14,14,1.5]]
  ]},
 // Frozen Front. A descending lament against a relentlessly climbing bow.
 {bpm:116,key:40,solo:'violins',roots:[0,-4,-7,-5,0,-2,-4,-5],
  down:[[0,10],[0,6,12]],snare:[4,8,11,14,15],
  tune:[
   [[0,19,9],[10,17,2],[12,15,3.7]],[[0,14,6],[6,12,9]],
   [[0,12,8],[8,10,4],[12,8,3.8]],[[0,7,10],[11,11,2],[14,14,1.9]],
   [[0,15,11],[12,14,4]],[[0,10,8],[8,12,4],[12,14,4]],
   [[0,15,6],[6,12,2],[8,8,7]],[[0,11,8],[8,14,7]]
  ]},
 // Military Complex. The stamping press cuts across the beat in threes.
 {bpm:144,key:36,solo:'trombone',roots:[0,0,1,0,-4,-2,1,-5],
  down:[[0,3,6,10,14],[0,3,6,8,11]],snare:[4,12,13],
  tune:[
   [[0,0,2],[3,0,2],[6,7,1.4],[8,12,5]],[[0,10,2],[3,7,2],[6,3,4],[12,0,2.5]],
   [[0,1,2],[3,1,2],[6,8,1.4],[8,13,6]],[[0,12,2],[3,7,2],[6,3,3],[11,0,4]],
   [[0,8,5],[6,12,1.5],[8,15,4],[14,12,1.5]],[[0,10,5],[6,5,1.5],[8,14,5]],
   [[0,13,3],[4,8,3],[8,5,3],[12,1,3]],[[0,7,5],[6,11,3],[10,7,2],[13,2,2]]
  ]},
 // Volcanic Siege. Phrygian semitones over a galloping low string section.
 {bpm:152,key:37,solo:'trombone',roots:[0,1,0,-2,-4,1,-2,0],
  down:[[0,2,3,8,10,11],[0,3,6,8,14,15]],snare:[4,6,12],
  tune:[
   [[0,12,4],[5,13,1],[6,12,2],[8,7,3],[12,4,3]],
   [[0,5,5],[6,8,2],[8,13,5],[14,8,2]],
   [[0,7,4],[4,4,4],[8,0,5]],[[0,10,5],[6,5,3],[10,1,5]],
   [[0,8,5],[6,12,2],[8,15,6]],[[0,17,6],[6,13,2],[8,8,6]],
   [[0,10,4],[4,5,3],[8,1,3],[12,5,3]],[[0,4,4],[4,7,3],[8,12,7]]
  ]},
 // Stronghold. Five drum strokes and a breath between the flute calls.
 {bpm:126,key:38,solo:'flute',roots:[0,0,-7,0,-4,-7,1,0],
  down:[[0,3,6,10,14],[0,6,8,12]],snare:[8],
  tune:[
   [[0,12,5],[6,13,1.5],[8,12,3],[12,7,3]],[[0,5,7],[8,7,3]],
   [[0,5,2],[3,8,3],[6,12,7]],[[0,7,6],[8,5,3],[12,0,3]],
   [[0,8,6],[6,12,2],[8,13,4],[12,12,3]],[[0,17,6],[6,13,2],[8,12,6]],
   [[0,13,3],[4,8,3],[8,5,4],[12,1,3]],[[0,0,9],[10,5,2],[12,7,3]]
  ]},
];
// The title marches in 6/8. A dotted quarter takes six ticks.
export const stepSeconds=id=>id==='title'?60/(96*6):15/missions[id].bpm;
const hz=midi=>440*2**((midi-69)/12);

function bassDrum(a,t,g){
 a.tone(158,.064,'sine',g*.54,t,a.musicBus,47);
 a.tone(55,.8,'concert',g*.95,t+.003,a.musicBus);
 a.hiss(.14,.49*g,1800,t,a.musicBus,'lowpass');
}
function snare(a,t,g,left,flam=false){
 const bus=a.musicBus;
 if(flam)a.tone(189,.35,'field',g*.48,t,bus,null,-.6);
 const at=flam?t+.028:t;
 a.tone(left?218:210,.48,'field',g*.92,at,bus,null,left?-.3:.3);
 a.hiss(.23,.38*g,4300,at+.003,bus,'highpass',.3);
}
function cymbal(a,t,g){
 a.hiss(1.5,.51*g,5300,t,a.musicBus,'highpass',-.6);
 a.hiss(1.1,.46*g,7100,t+.012,a.musicBus,'bandpass',.6,3800);
}
function drum(a,t,hz,g,pan=0,type='taiko'){
 a.tone(hz,1,type,g,t,a.musicBus,null,pan);
}
// Several players enter a few milliseconds apart. A bow change or breath
// falls in the gaps between written notes, including the faster tempi.
function section(a,t,midi,dur,type,g){
 const f=hz(midi),bow=type==='violins'||type==='cello',side=bow?-.6:-.3;
 a.tone(f*.995,dur,type,g,t,a.musicBus,null,side);
 a.tone(f*1.005,dur*.96,type,g*.89,t+.011,a.musicBus,null,-side);
 if(!bow&&dur>.22)a.tone(f*.5,dur*.94,'horn',g*.67,t+.014,a.musicBus);
 if(bow&&dur>.33)a.tone(f*1.001,dur*.92,type,g*.74,t+.021,a.musicBus);
}

// Colours at Dawn. The horn call climbs from E to A, then opens out
// into C major. Each line is one bar: bass MIDI note, major/minor third
// and melody entries [tick, MIDI note, length in sixteenths].
const call=[
 [33,3,[[0,64,3],[4,69,1.8],[6,72,4],[10,71,1.8]]],
 [29,4,[[0,69,8],[8,65,2],[10,69,2]]],
 [36,4,[[0,67,4],[4,64,2],[6,67,4],[10,72,2]]],
 [31,4,[[0,71,6],[6,67,4]]],
 [38,3,[[0,65,3],[4,69,2],[6,74,5]]],
 [29,4,[[0,72,4],[4,69,2],[6,65,3],[10,67,2]]],
 [40,4,[[0,69,5],[6,68,4],[10,66,1.7]]],
 [40,4,[[0,68,8],[10,64,1.6]]],
];
const answer=[
 [29,4,[[0,69,6],[6,72,5]]],
 [36,4,[[0,76,8],[8,74,2],[10,72,2]]],
 [31,4,[[0,71,4],[4,67,2],[6,71,3],[10,74,2]]],
 [33,3,[[0,72,9],[10,69,2]]],
 [38,3,[[0,74,9],[10,72,2]]],
 [31,4,[[0,71,5],[6,67,5]]],
 [36,4,[[0,64,4],[4,67,2],[6,72,5]]],
 [40,4,[[0,71,6],[6,68,4]]],
];
const close=[
 [29,4,[[0,69,4],[4,72,2],[6,77,5]]],
 [31,4,[[0,74,6],[6,71,5]]],
 [33,3,[[0,72,4],[4,71,2],[6,69,6]]],
 [33,3,[[0,64,8]]],
 [38,3,[[0,65,4],[4,64,2],[6,62,5]]],
 [29,4,[[0,60,5],[6,65,4]]],
 [40,4,[[0,64,10]]],
 [40,4,[[0,59,6]]],
];
const title=[call,answer,call,answer,call,close];
export function titleStep(a,step,t,d){
 const tick=step%12,bar=Math.floor(step/12)%8,part=Math.floor(step/96)%title.length;
 const [root,third,melody]=title[part][bar];
 const solo=part===3,full=part===4||part===5&&bar<3;
 const quiet=solo||part===5&&bar>=3;
 const note=(n,len,voice,g,pan=0)=>a.tone(hz(n),len*d,voice,g,t,a.musicBus,null,pan);
 const group=(n,len,voice,g)=>section(a,t,n,len*d,voice,g);
 // Broad downbeats under a lighter second step. Drop the drum line
 // for the solo, then build a roll back into the full brass reprise.
 if(tick===0){
  note(root,quiet?10:5.3,'bass',quiet?.18:.32);
  group(root+19,11,'violins',quiet?.09:.125);
  note(root+24+third,11,'strings',quiet?.065:.103,.3);
  if(!quiet){
   bassDrum(a,t,full?.92:.75);
   if(bar===0)cymbal(a,t,full?.9:.5);
   if(full||part===2)group(root+12,4,'trombone',.21);
  }
 }
 if(!quiet&&tick===6){
  note(root,4.8,'bass',.23);
  drum(a,t,hz(root+12),full?.7:.45,.3,'timpani');
 }
 if(!quiet&&tick%2===0){
  const n=root+[12,19,24,12,19,12+third][tick/2];
  group(n,1.55,'cello',tick%6?.105:.173);
 }
 if(bar===7&&tick>=6){
  const g=.19+.088*(tick-6);
  snare(a,t,g,tick%2===0);
  snare(a,t+d*.5,g*.78,tick%2!==0);
 }else if(!quiet){
  if(tick===6)snare(a,t,.61,true,true);
  if(tick===10||tick===4&&bar%2)snare(a,t,.32,false);
  if(full&&(tick===0||tick===9||tick===11))snare(a,t,tick===0?.51:.27,true);
 }
 for(const [at,n,len] of melody){
  if(tick!==at)continue;
  if(solo){
   note(n,len*.96,'flute',.21,-.3);
   group(n-12,len,'violins',.135);
  }else{
   group(n,len*.92,part===1?'violins':'brass',quiet?.13:.195);
   note(n-12,len,'horn',full?.37:.29,.3);
   if(full)group(n,len*.88,'bugle',.112);
   if(part===2||full)group(n-12,len*.94,'trombone',.17);
  }
 }
}

// Write front-specific parts against the same harmony. They enter on a
// phrase subdivision without restarting the melody or changing its tempo.
function frontParts(a,s,bar,t,d,root){
 if(!a.front)return;
 const top=a.front===2;
 if(a.mission===1){
  if([2,6,10,14].includes(s)){
   const n=root+[24,31,36,31][s>>2];
   a.tone(hz(n),d*2.4,'glass',.19,t,a.musicBus,null,-.6);
   a.tone(hz(n),d*2,'glass',.085,t+3*d,a.musicBus,null,.6);
  }
 }else if(a.mission===2){
  if([0,3,6,10,12].includes(s))drum(a,t,s%4?425:314,.28,s%4?-.6:.6,'metal');
  if(top&&[2,7,11,14].includes(s))section(a,t,root+19,1.35*d,'trombone',.21);
 }else if(a.mission===3){
  if(s%2===0)section(a,t,root+[24,19,24,26,31,26,24,19][s/2],d*1.6,'cello',.145);
  if(top&&[0,6,8,14].includes(s))drum(a,t,bar%2?116:85,.63,s%4?-.3:.3);
 }else if(a.mission===4){
  if([2,6,10,14].includes(s))section(a,t,root+(s%8===2?19:12),d*2,'cello',.14);
  if(top&&[0,3,8,11].includes(s))drum(a,t,s%4?132:91,.43,s%4?-.6:.6);
 }
}

// A single 36-tick bridge, from the last HQ's collapse to the Samurai
// downbeat. Let the low gong ring alone before the answering horns.
export function entranceStep(a,s,t,d){
 if(s===0){
  drum(a,t,72,.92,0,'tamtam');
  bassDrum(a,t,.9);
  section(a,t,50,10*d,'violins',.18);
 }
 if(s===10||s===16||s===22){
  const n=s===10?57:s===16?51:50;
  section(a,t,n,(s===22?12:5)*d,'trombone',.34);
  section(a,t,n+12,6*d,'violins',.16);
  drum(a,t,73,.94,-.3);
 }
 if(s>=24&&s<36){
  const level=.21+(s-24)*.055;
  drum(a,t,s%2?109:86,level,s%2?-.3:.3);
  if(s>=30)snare(a,t+.5*d,level*.68,s%2===0);
 }
}

// Streak replies follow the current chord, including while the boss takes
// over the melody. A short, different rhythm answers each transmission.
function commendation(a,root,s,t,d){
 const accent=a.accent;
 if(!accent||t<accent.start||t>=accent.until)return;
 const rank=accent.level,bus=a.musicBus;
 const strength=Math.min(1,(accent.until-t)/1.3);
 const slots={5:[0,3,6],10:[0,2,6,7],20:[0,3,4,7],30:[0,1,3,4,6,7],50:[0,2,4,6,7]}[rank];
 const n=slots.indexOf(s%8);
 if(n<0)return;
 const pitch=[0,7,12,7,15,19][n]+12;
 a.tone(hz(root+pitch),d*(rank===30?1:1.48),rank===50?'bugle':rank===20?'horn':'pick',
  .13*strength,t,bus,null,s<8?-.3:.3);
 if(rank>=10&&s%2===0)snare(a,t,.14*strength,s<8);
 if(rank===30&&s%4===0)drum(a,t,102,.26*strength,.3);
}
export function missionStep(a,step,t,d){
 const id=a.mission,m=missions[id],s=step%16,bar=Math.floor(step/16)%64;
 const phrase=bar%8,part=Math.floor(bar/8)%4,second=bar>=32;
 const root=m.key+m.roots[phrase],bus=a.musicBus,siege=a.siegeMix;
 commendation(a,root,s,t,d);
 const quiet=part===2&&phrase<4&&siege<.5,climax=part===3;
 const hit=m.down[bar%2].includes(s),fill=phrase===7&&s>=10;
 const note=(n,len,voice,g,pan=0)=>a.tone(hz(n),d*len,voice,g,t,bus,null,pan);
 const group=(n,len,type,g)=>section(a,t,n,d*len,type,g);
 const stroke=(at,g)=>snare(a,at,g,(bar+s)%2===0);
 if(s===0&&phrase===0){
  if(id===4||id===2)drum(a,t,id===4?91:123,.72,.3,'tamtam');
  else cymbal(a,t,quiet?.37:.92);
 }
 if((quiet?s===0:hit)&&!fill)bassDrum(a,t,s===0?1:.76);
 if(fill){
  // The last two beats pass from left to right down the line.
  if(id===0||id===1){
   stroke(t,.44+.07*(s-10));stroke(t+d*.5,.35+.07*(s-10));
  }else drum(a,t,146-(s-10)*14,.59+(s-10)*.071,s<13?-.6:.6);
 }else if(!quiet&&m.snare.includes(s)){
  const heavy=s%4===0;
  snare(a,t,heavy?(id===4?.44:.88):.44,!!(s%2),heavy&&(id===0||id===2));
 }
 if(siege>0){
  if([4,12].includes(s)){
   drum(a,t,94,siege*.82,-.3);
   a.hiss(.26,.45*siege,1300,t,bus,'lowpass');
  }
  if([2,7,11,14].includes(s))group(root+12,1.5,'trombone',.17*siege);
 }
 if(s===0){
  note(root,quiet?12:6.7,'bass',.39);
  if(!quiet)group(root+12,id===2?2.8:5.5,'trombone',.245);
  if(id===1||quiet||climax){
   group(root+19,15,'violins',id===1?.2:.12);
   group(root+12,14,'violins',.115);
  }
 }
 if(s===8&&!quiet)note(root,5.3,'bass',.34);
 switch(id){
  case 0:
   // Field drums, brass accents and alternating bowed fifths.
   if(s%2===0&&(!quiet||s%4===0))group(root+[12,19,12,12,19,12,24,19][s/2],1.54,'cello',s%4?.14:.21);
   if(!quiet&&[0,6,10].includes(s))group(root+19,s?1.45:3.4,'trombone',.2);
   if(!quiet&&[2,3,6,11].includes(s)){
    stroke(t,.31);stroke(t+d*.492,s===3||s===11?.51:.24);
   }
   if(!quiet&&s===0)group(root+7,12,'violins',.155);
   if(!quiet&&s===12&&bar%2===0)group(root+12,3,'trombone',.27);
   if(!quiet&&s===15&&bar%2)stroke(t+.51*d,.38);
   break;
  case 1:
   if(s%2===0||(!quiet&&[3,11,15].includes(s))){
    const interval=[12,0,19,24,26,0,19,0,12,0,19,24,31,0,26,19][s];
    group(root+interval,1.38,'cello',s%4?.142:.25);
   }
   if(s===0||s===10)drum(a,t,hz(root+12),.68,.3,'timpani');
   if(!quiet&&s===7){stroke(t,.27);stroke(t+d*.5,.38);}
   if([0,6,10].includes(s))group(root+7,2.8,'trombone',.19);
   if(s===6||s===14)note(root+31,4,'glass',.16,.6);
   break;
  case 2:
   if(hit||s===12){
    group(root+12,1.48,'cello',.24);
    note(root+7,1.45,'drive',.31);
    if(s%4===0)group(root+7,2.96,'trombone',.21);
    drum(a,t,s===0?267:376,.57,s%2?-.3:.3,'metal');
   }
   if(!quiet&&[2,5,10,15].includes(s)){
    a.hiss(.153,.46,6100,t,bus,'highpass',-.3);
    if(s===5||s===15)drum(a,t,505,.31,.6,'metal');
   }
   if(phrase%2&&s===14)group(root+19,1.52,'trombone',.26);
   break;
  case 3:
   if([0,2,3,4,6,7,8,10,11,12,14,15].includes(s)&&(!quiet||s%4===0)){
    group(root+(s%4===2?19:s%4===3?24:12),s%4?.86:1.5,'cello',s%4?.166:.29);
    if(s%4===0)drum(a,t,hz(root+12),.54,.3,'timpani');
   }
   if(hit&&!quiet)drum(a,t,s%4?123:81,s%4?.46:.66,s%4?-.6:.6);
   if(!quiet&&s%4===0)group(root+[24,31,26,31][s/4],3.36,'violins',.164);
   break;
  case 4:
   if([0,3,6,10,14].includes(s)&&(!quiet||s%2===0)){
    drum(a,t,s%4?104:68,.86,s%4?-.3:.3);
    drum(a,t+.026,s%4?123:81,.43,s%4?.6:-.6);
    if(phrase%2===0)note(root+12,1.4,'pick',.37,-.3);
   }
   if(s===7||s===13||s===15)note(root+19,1.24,'pick',.29,.6);
   if(phrase%2&&[2,5,9,11,13,15].includes(s)){
    const n=[24,19,17,19,24,25][[2,5,9,11,13,15].indexOf(s)];
    note(root+n,1.61,'pick',.43,-.3);
   }
   if(s===0||s===8)group(root+7,6,'violins',.16);
 }
 if((part===1||climax||second)&&!quiet&&s%2===0){
  const seq=second?[12,24,19,26,24,31,26,19]:[12,19,24,19,26,24,19,12];
  note(root+seq[s/2],1.55,id===4?'pick':'cello',.175,s%4?-.6:.6);
 }
 frontParts(a,s,bar,t,d,root);
 // The middle eight is an answer in the lower register. The reprise puts
 // the main call over sustained lower octaves and a second snare desk.
 for(const [at,pitch,len] of m.tune[phrase]){
  if(s!==at)continue;
  const n=m.key+24+pitch;
  if(quiet){
   if(len>=3)group(n-12,len*1.1,'violins',.19);
  }else if(part===1){
   if(len>=2)group(n-12,len,'trombone',.27);
   if(phrase%2)note(n,len,'violins',.22,.3);
  }else{
   if(id===4){
    note(n,len,'flute',.285,.3);
    a.hiss(.31,.16,2150,t,bus,'bandpass',.3,950);
   }else group(n,len*.96,m.solo,id===1?.194:.244);
   if(climax||siege>.45||second)group(n-12,len,'trombone',.17);
   if(climax&&len>=3)group(n+7,len*.84,'violins',.1);
  }
 }
}
const bosses={
 helicopter:{bass:[0,0,-4,-2,0,3,-4,-5],hits:[0,2,6,8,10,14],voice:'bugle',call:[[0,7,3],[4,12,1],[6,12,3],[10,10,2],[12,7,3]]},
 sling:{bass:[0,1,0,-4,0,1,-4,-5],hits:[0,6,9,12],voice:'violins',call:[[0,12,4],[5,13,3],[8,7,2],[11,3,4]]},
 doom:{bass:[0,0,-6,1,0,-4,-6,-5],hits:[0,3,8,11,14],voice:'trombone',call:[[0,0,5],[6,6,1.6],[8,5,5],[14,1,1.8]]},
 robot:{bass:[0,-2,0,-4,0,-2,3,1],hits:[0,2,4,6,10,14],voice:'trombone',call:[[0,7,3],[4,10,3],[8,7,3],[12,3,3]]},
 crab:{bass:[0,-4,1,0,0,1,-4,-5],hits:[0,3,6,9,12],voice:'pick',call:[[0,12,2],[3,7,2],[6,1,5],[12,0,3]]},
 hell:{bass:[0,1,3,1,0,-4,1,-5],hits:[0,4,6,7,10,12,14],voice:'trombone',call:[[0,12,2],[3,13,2],[6,16,4],[11,13,1.5],[13,7,3]]},
 samurai:{bass:[0,0,1,-5,0,-4,1,0],hits:[0,3,6,10,14],voice:'flute',call:[[0,12,4],[6,13,1.6],[8,12,2],[11,7,2],[14,5,1.8]]},
};

export function bossStep(a,step,t,d){
 const {hits,call,bass,voice}=bosses[a.scene];
 const s=step%16,bar=Math.floor(step/16)%16,root=missions[a.mission].key+bass[bar%8];
 commendation(a,root,s,t,d);
 const g=a.bossMix,hot=a.intense;
 const note=(n,len,type,level,pan=0)=>a.tone(hz(n),d*len,type,level*g,t,a.musicBus,null,pan);
 const group=(n,len,voice,v)=>section(a,t,n,d*len,voice,v*g);
 if(s===0){
  if(bar%4===0){
   cymbal(a,t,g*.86);
   drum(a,t,a.scene==='samurai'?84:113,.62*g,.3,'tamtam');
  }
  group(root,11,'trombone',.39);group(root+19,14,'violins',.19);
  note(root,13,'bass',.39);
 }
 if(hits.includes(s)){
  drum(a,t,s%4===0?73:108,.91*g,s%4?-.3:.3);
  group(root+12,s%4===0?2.6:1.5,'trombone',.3);
  if(s%4===0||hot)bassDrum(a,t,g*.84);
  if(a.scene==='doom')drum(a,t,272,.48*g,.6,'metal');
  if(a.scene==='samurai')note(root+19,1.6,'pick',.4,-.3);
 }
 if(s===8||hot&&(s===4||s===12))snare(a,t,.86*g,true,true);
 if(a.scene==='helicopter'&&(s%4===3||s===4))snare(a,t,.45*g,false);
 if(s%2===0&&(hot||bar%4>=2)){
  const p=[12,19,24,19,12,24,19,24][s/2];
  group(root+p,1.5,'cello',hot?.22:.15);
 }
 if(bar%2===0){
  for(const [at,pitch,len] of call){
   if(s!==at)continue;
   group(root+12+pitch,len,'trombone',.25);
   if(voice==='flute'||voice==='pick')note(root+24+pitch,len,voice,.27,.3);
   else group(root+24+pitch,len,voice,.185);
   if(a.scene==='sling')note(root+24+pitch,len,'glass',.23,-.6);
  }
 }else{
  if(s===0||s===6)group(root+(s===0?19:12),s===0?5:8,'trombone',.29);
  if(hot||bar>=8)for(let i=0;i<call.length;i++){
   if(s===call[i][0])note(root+12+call[call.length-1-i][1],1.8,voice,.31,.6);
  }
 }
 if(bar%4===3&&s>=12)drum(a,t,157-(s-12)*25,g*(s-10)*.16,s<14?-.6:.6);
}
