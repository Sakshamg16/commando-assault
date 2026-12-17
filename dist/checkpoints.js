import {DIFFICULTY} from './data.js';

// Checkpoints belong to the current attempt. Clone the whole combat graph in
// one operation so the mission boss, attack targets, IDs, Sets, RNG, timers,
// gun reserves and rewards survive a rewind without references to the future.
export function markCheckpoint(g,label){
 g.pendingCheckpoint=label;
}
export function saveCheckpoint(g){
 if(!g.pendingCheckpoint||g.phase!=='playing'||!g.player.alive||g.stage==='entrance')return;
 const label=g.pendingCheckpoint;
 g.pendingCheckpoint=null;
 // Keep announcing boss encounters after the mission's only retry is spent.
 if(g.retries){g.emit('milestone',{label});return;}
 const {checkpoint,retries,events,difficulty,particles,impacts,texts,discharges,banner,...state}=g;
 const clean=Object.fromEntries(Object.entries(state).filter(([,v])=>typeof v!=='function'));
 g.checkpoint={label,difficulty:Object.keys(DIFFICULTY).find(k=>DIFFICULTY[k]===difficulty),state:structuredClone(clean)};
 g.checkpointNotice={label,until:g.time+2.8};
 g.emit('checkpoint',{label});
}

export function canRetryCheckpoint(g){
 return g.retries===0&&!!g.checkpoint&&(g.phase==='paused'||g.phase==='defeat');
}

export function retryCheckpoint(g){
 if(!canRetryCheckpoint(g))return false;
 const checkpoint=g.checkpoint;
 Object.assign(g,structuredClone(checkpoint.state),{
  checkpoint:null,retries:1,difficulty:DIFFICULTY[checkpoint.difficulty],events:[],texts:[],
  particles:[],impacts:[],discharges:[],banner:null,screenShake:0,reason:null,
  lives:3,phase:'playing',checkpointNotice:{label:checkpoint.label,until:checkpoint.state.time+2.5}
 });
 const p=g.player;
 p.hp=p.maxHp;p.invulnerable=3;p.hurt=0;p.hitReaction=null;p.frozenUntil=0;p.push=0;
 // Avoid returning to an unwinnable last-frame HQ loss.
 for(const e of g.entities)if(e.type==='base'&&e.team>0&&e.hp>0)e.hp=Math.max(e.hp,e.maxHp*.4);
 g.emit('respawn');
 return true;
}
