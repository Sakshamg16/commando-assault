import {loadProgress,recordRun,totalStars,objective} from './record.js';
import {stars,orders,trackChallenge,showAwards} from './record-ui.js';
import {openLocker,equipLook,updateTally} from './locker.js';
import {isRare,STYLES} from './weapon-styles.js';
import {directionTap} from './movement.js';
import {canRetryCheckpoint,retryCheckpoint} from './checkpoints.js';
import {ROLES} from './squads.js';
import {loadArt,drawMenu,spriteURL} from './assets.js';
import {Game,clamp} from './simulation.js';
import {Renderer} from './render.js';
import {AudioEngine} from './audio.js';
import {MISSIONS,WEAPONS,WEAPON_MAP,UNITS,VIEW,formatMoney} from './data.js';
const $=s=>document.querySelector(s),canvas=$('#game'),ctx=canvas.getContext('2d');
const renderer=new Renderer(ctx),audio=new AudioEngine();let game=new Game(),screen='main-menu',returnScreen='main-menu',selectedMission=0,character=0,practice=false,lastTime=0,accumulator=0,finished=false,ready=false,held={left:false,right:false,down:false},fire=false,tap=null,jumpQueued=0,lastDown=-1,pointer={x:700,y:360},hudClock=0;
const SAVE='commando-assault-v1';
function readSave(){try{return JSON.parse(localStorage.getItem(SAVE))||{};}catch{return {};}}
const saved=readSave(),progress=loadProgress(saved);
let report=null,lockerFrom='main-menu',challengeMark=0;
character=progress.character;updateTally(progress);
if(saved.audio){
 audio.musicVolume=clamp(Number(saved.audio.music)||0,0,1);
 audio.sfxVolume=clamp(Number(saved.audio.sfx)||0,0,1);
 audio.muted=!!saved.audio.muted;
 audio.frontMusicMuted=!!saved.audio.frontMusicMuted;
}
renderer.reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
renderer.shake=saved.shake!==false&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function save(){try{localStorage.setItem(SAVE,JSON.stringify({...progress,character,audio:{music:audio.musicVolume,sfx:audio.sfxVolume,muted:audio.muted,frontMusicMuted:audio.frontMusicMuted},shake:renderer.shake}));}catch{/* Private browsing may disallow persistence; the campaign remains playable. */}}
function announce(text){$('#announcer').textContent=text;}
// A briefing is still part of the title sequence. Options opened from
// pause must leave the mission clock and its score alone.
function onTitle(){
 return ['main-menu','mission-screen','armory-screen','briefing-screen','locker-screen'].includes(screen)||
  (screen==='settings-screen'||screen==='help-screen')&&returnScreen==='main-menu';
}
function unlockAudio(){
 const first=!audio.ctx;
 audio.unlock();
 if(first&&audio.ctx)audio.ctx.addEventListener('statechange',syncTitle);
 // The browser can decline the initial AudioContext and grant it on
 // a later click. Join the current fight before dispatching that shot.
 if(audio.ctx&&!audio.fxBus&&screen==='game'&&game.phase==='playing'){
  audio.start(game.mission.id);
  audio.follow(game);
 }
}
function syncTitle(){
 if(!ready||!onTitle())return;
 const enabled=!document.hidden&&!audio.muted&&audio.musicVolume>0;
 if(enabled&&!audio.ctx)unlockAudio();
 const playing=enabled&&audio.ctx?.state==='running';
 if(playing)audio.start('title');
 else if(audio.musicBus)audio.stop();
 titleAudio.hidden=!window.AudioContext&&!window.webkitAudioContext;
 titleAudio.textContent=audio.muted?'♪ UNMUTE':!audio.musicVolume?'♪ MUSIC 0%':playing?'♪ MUTE SOUND':'▶ PLAY THEME';
}
// A fresh browser profile may suspend Web Audio until a user gesture.
// Leave the explicit button to its own click so it cannot immediately mute.
const titleAudio=$('#title-audio');
titleAudio.addEventListener('click',()=>{
 if(audio.muted||audio.scene==='title'&&audio.timer!=null)mute();
 else if(!audio.musicVolume)modal('settings-screen');
 else{unlockAudio();syncTitle();}
});
function wakeTitle(e){
 if(!ready||!onTitle()||audio.muted||!audio.musicVolume||audio.ctx?.state==='running')return;
 if(e.target===titleAudio&&(e.type==='pointerdown'||e.key==='Enter'||e.key===' '))return;
 unlockAudio();
 syncTitle();
}
window.addEventListener('pointerdown',wakeTitle);
window.addEventListener('keydown',wakeTitle);
function show(id){lastDirection=null;rollQueued=0;meleeQueued=false;screen=id;syncTitle();$('#swap-prompt').classList.add('hidden');for(const e of document.querySelectorAll('.screen'))e.classList.toggle('hidden',e.id!==id);const playing=id==='game';$('#deployment').classList.toggle('hidden',!playing);$('#hud-controls').classList.toggle('hidden',!playing);$('#unit-tooltip').classList.add('hidden');held={left:false,right:false,down:false};fire=false;tap=null;jumpQueued=0;lastDown=-1;renderer.weaponMenu=false;if(playing){canvas.focus({preventScroll:true});}else{const focus=id==='main-menu'?$('#continue-button'):$('#'+id)?.querySelector('button');focus?.focus({preventScroll:true});}}
function menu(){game.phase='menu';show('main-menu');$('#continue-button').innerHTML=(progress.unlocked>0?'CONTINUE CAMPAIGN':'DEPLOY TO THE FRONT')+' <span>▶</span>';}
function missions(){if(game.phase==='playing')game.setPause();$('#mission-list').replaceChildren();practice=$('#practice').checked;
 for(const m of MISSIONS){const b=document.createElement('button');b.className='mission-card';b.disabled=!practice&&m.id>progress.unlocked;b.innerHTML=`<div class="mission-image" style="background-image:url('assets/mission${m.id+1}.png')"></div><span class="number">0${m.id+1}</span><div><strong>${m.setting}</strong><small>${m.name.toUpperCase()} · ${m.id===4?'3 FRONTS → LAST STAND':m.lanes+(m.lanes===1?' FRONT':' FRONTS')}</small></div><span class="status">${b.disabled?'LOCKED':progress.completed[m.id]?'REPLAY':practice?'PRACTICE':'DEPLOY →'}</span>${stars(progress.stars[m.id])}`;b.addEventListener('click',()=>briefing(m.id));$('#mission-list').append(b);}
 $('#campaign-status').textContent=`${progress.completed.filter(Boolean).length} / 5 complete   ·   ${totalStars(progress)} / 15 ★`;show('mission-screen');}
function weaponCard(w,stats=false,tag=null){const el=document.createElement('div');el.className='weapon-card';const img=document.createElement('img');img.src=spriteURL('weapons',w.sprite,0,progress.look.finish);img.alt='';img.className='weapon-image';const strong=document.createElement('strong');strong.textContent=w.name;const sub=document.createElement('small');sub.textContent=tag|| (stats?`${w.kind.toUpperCase()} · ${Number.isFinite(w.ammo)?w.ammo+' ROUNDS':'UNLIMITED'}`:Number.isFinite(w.ammo)?w.ammo+' rounds':'Unlimited');el.append(img,strong,sub);
 if(stats){
  const style=STYLES[w.id],rare=isRare(w.id);
  const effect=document.createElement('b'),hint=document.createElement('span');
  if(rare)el.classList.add('rare');
  effect.textContent=(rare?'RARE   ·   ':'')+style.label.toUpperCase();
  effect.style.color=style.color;
  hint.textContent=style.hint;
  el.append(effect,hint);
 }
 return el;
}
for(const entry of document.querySelectorAll('.manual-pages details')){
 entry.addEventListener('toggle',()=>{
  if(entry.open)entry.scrollIntoView({block:'nearest'});
 });
}
const armory=$('#armory-grid'),allGear=$('#all-weapons'),rareGear=$('#rare-weapons');
const rareWeapons=WEAPONS.filter(w=>isRare(w.id));
allGear.textContent='ALL  ·  '+WEAPONS.length;
rareGear.textContent='RARE  ·  '+rareWeapons.length;
function showWeapons(rare){
 const list=rare?rareWeapons:WEAPONS;
 allGear.setAttribute('aria-pressed',String(!rare));
 rareGear.setAttribute('aria-pressed',String(rare));
 armory.classList.toggle('rares',rare);
 armory.replaceChildren(...list.map(w=>weaponCard(w,true)));
 armory.scrollTop=0;
}
allGear.addEventListener('click',()=>showWeapons(false));
rareGear.addEventListener('click',()=>showWeapons(true));

function briefing(id){selectedMission=id;orders(id,progress,practice);const m=MISSIONS[id];$('#briefing-number').textContent=m.name.toUpperCase();$('#briefing-name').textContent=m.setting;$('#briefing-text').textContent=m.brief;$('#briefing-art').style.backgroundImage=`url('assets/mission${id+1}.png')`;$('#briefing-stats').innerHTML=`<span>${m.id===4?'3 FRONTS → LAST STAND':m.lanes+(m.lanes===1?' FRONT':' FRONTS')}</span><span>${formatMoney(m.money)} FUNDS</span>`;$('#briefing-loadout').replaceChildren(...m.loadout.map((id,i)=>weaponCard(WEAPON_MAP[id],false,i<2?'STARTING WEAPON':'EARN FROM KILLS')));updateCharacter();show('briefing-screen');}
function updateCharacter(){
 for(const e of document.querySelectorAll('[data-character]')){
  const index=Number(e.dataset.character);
  e.classList.toggle('selected',index===character);
  e.setAttribute('aria-pressed',String(index===character));
  const style=e.querySelector('.character-preview').style;
  style.backgroundImage='url('+spriteURL('infantry',0,index,progress.look.outfit)+')';
  style.backgroundSize='contain';style.backgroundRepeat='no-repeat';style.backgroundPosition='center';
 }
}
function leaveLocker(){
 if(lockerFrom==='briefing-screen')briefing(selectedMission);
 else{
  if(lockerFrom==='result-screen')audio.stop();
  show(lockerFrom);
 }
}
function recordOutcome(){
 if(report)return;
 report=recordRun(game,progress,practice);
 if(report.run&&!practice){save();updateTally(progress);}
}
function start(id=selectedMission){if(!ready)return;unlockAudio();game.start(id,$('#difficulty').value,character);
 game.player.look={...progress.look};report=null;challengeMark=0;selectedMission=id;finished=false;accumulator=0;renderer.weaponMenu=false;audio.start(id);renderer.pointer=pointer;show('game');updateHud();announce(`${MISSIONS[id].name}. ${MISSIONS[id].brief}`);}
function resumeCheckpoint(){
 if(!retryCheckpoint(game))return;
 report=null;challengeMark=objective(game).count;
 finished=false;accumulator=0;audio.start(game.mission.id);show('game');updateHud();
 announce('Resuming from '+game.checkpointNotice.label+'. Three lives. No retries left.');
}
function pause(){if(game.phase==='playing'){
 game.setPause();
 trackChallenge(game,practice);
 const available=canRetryCheckpoint(game);
 $('#pause-screen .eyebrow').textContent=available?'1 RETRY LEFT · '+game.checkpoint.label.toUpperCase():
  game.retries?'NO RETRIES LEFT':'RETRY UNLOCKS AT FIRST CHECKPOINT';
 $('[data-action="checkpoint"]').classList.toggle('hidden',!available);
 audio.stop();show('pause-screen');}}
function resume(){if(game.phase==='paused'){game.setPause(false);audio.start(game.mission.id,true);show('game');}}
function modal(id){if(game.phase==='playing'){pause();returnScreen='pause-screen';}else returnScreen=screen;show(id);}
function syncSoundButtons(){
 const all=$('#mute'),music=$('#mute-music');
 all.setAttribute('aria-pressed',String(audio.muted));
 all.title=audio.muted?'Unmute all sound (M)':'Mute all sound (M)';
 music.setAttribute('aria-pressed',String(audio.frontMusicMuted));
 music.title=(audio.frontMusicMuted?'Unmute':'Mute')+' front music (N)';
 if(audio.muted)music.title+=' · All sound muted (M)';
 else if(!audio.musicVolume)music.title+=' · Music volume is 0% in Options';
}
function applySoundSettings(){
 audio.setVolumes();syncSoundButtons();syncTitle();save();
}
function mute(){
 audio.muted=!audio.muted;
 if(!audio.muted)unlockAudio();
 applySoundSettings();
}
function toggleFrontMusic(){
 audio.frontMusicMuted=!audio.frontMusicMuted;
 if(!audio.frontMusicMuted)unlockAudio();
 applySoundSettings();
}
syncSoundButtons();
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#game-shell').requestFullscreen();}catch{announce('Full screen is unavailable in this browser.');}}
function result(){
 recordOutcome();finished=true;const win=game.phase==='victory';audio.finish(win);
 const summary=showAwards(game,report);
 const available=canRetryCheckpoint(game);
 const allDone=win&&selectedMission===4;$('#result-label').textContent=win?'FRONT SECURED':'MISSION FAILED';$('#result-title').textContent=allDone?'ASSAULT COMPLETE':win?'MISSION COMPLETE':'REGROUP & RETURN';$('#result-message').textContent=allDone?'The Warlord Samurai is down. The last stronghold has fallen.':win?`${MISSIONS[selectedMission].setting} is secured. Your army is ready for the next front.`:game.reason||'Your assault has been repelled.';
 if(!win)$('#result-message').textContent+=available?' One retry left at '+game.checkpoint.label+'.':
  game.retries?' No retries left.':' No checkpoint reached.';
 if(win&&practice)$('#result-label').textContent='PRACTICE  ·  FRONT SECURED';
 const duration=game.completionTime??game.time,mins=Math.floor(duration/60),secs=Math.floor(duration%60);$('#result-stats').innerHTML=`<div><strong>${mins}:${String(secs).padStart(2,'0')}</strong><small>TIME</small></div><div><strong>${game.stats.kills}</strong><small>KILLS + ASSISTS</small></div><div><strong>${game.stats.bestStreak}</strong><small>BEST STREAK</small></div><div><strong>${game.stats.deployments}</strong><small>SQUADS</small></div><div><strong>${game.score.toLocaleString()}</strong><small>SCORE</small></div>`;
 $('#result-primary').textContent=allDone?'RETURN TO OPERATIONS':win?'NEXT MISSION ▶':available?'RETRY CHECKPOINT ▶':'RESTART MISSION ▶';
 const exit=$('#result-exit');
 exit.dataset.action=allDone?'menu':'missions';
 exit.textContent=allDone?'MAIN MENU':'MISSION SELECT';
 $('#result-retry').textContent=win?'REPLAY MISSION':'RESTART MISSION';
 $('#result-retry').classList.toggle('hidden',!win&&!available);
 show('result-screen');announce($('#result-title').textContent+' '+summary);
}
function initArmy(){const bar=$('#unit-bar');for(let i=0;i<UNITS.length;i++){const u=UNITS[i],b=document.createElement('button');b.className='unit-button';b.type='button';b.setAttribute('aria-label',`${u.name}, ${ROLES[i]}, ${formatMoney(u.cost)}`);b.innerHTML=`<img src="${u.sprite<0?spriteURL('infantry',0,2):spriteURL('vehicles',u.sprite)}" alt=""><span>${u.cost.toLocaleString()}</span>`;
  b.addEventListener('click',()=>{game.selectedUnit=i;updateHud();});b.addEventListener('dblclick',()=>{game.dispatch(i);updateHud();});const tip=()=>{
   const wave=game.deploymentPreview(i),members=wave.roster.map(type=>UNITS[type].name).join(' · ');
   $('#unit-tooltip').innerHTML=`<strong>${ROLES[i].toUpperCase()} · ${formatMoney(u.cost)}</strong>${members}<br>${wave.unitsPerFront} per front · ${wave.limited?'Boss squad · 10s regroup':'Double-click or press Space to deploy'}`;
   $('#unit-tooltip').classList.remove('hidden');
  };b.addEventListener('pointerenter',tip);b.addEventListener('focus',tip);b.addEventListener('pointerleave',()=>$('#unit-tooltip').classList.add('hidden'));b.addEventListener('blur',()=>$('#unit-tooltip').classList.add('hidden'));bar.append(b);}
 $('#auto-deploy').addEventListener('click',()=>{game.selectedUnit=-1;updateHud();});$('#deployment-hint').addEventListener('click',()=>{game.dispatch();updateHud();});
}
let displayedSwap=null,displayedSlot=-1,lastDirection=null,rollQueued=0,meleeQueued=false;
function updateSwap(){
 const item=game.stage==='entrance'?null:game.weaponSwapOffer(),button=$('#swap-prompt');
 const slot=game.replacementSlot();
 button.classList.toggle('hidden',!item);
 if(item){
  const style=STYLES[item.weapon],rare=isRare(item.weapon);
  const action=item.discarded&&game.loadout.includes(null)?'Recover':'Swap '+WEAPON_MAP[game.loadout[slot]].name+' for';
  const label='[R] '+action+' '+WEAPON_MAP[item.weapon].name+(rare?'   ·   '+style.label.toUpperCase():'');
  button.classList.toggle('rare',rare);
  button.title=style.hint;
  if(button.textContent!==label){button.textContent=label;announce(label);}
 }
 displayedSwap=item;displayedSlot=slot;
}
function acceptSwap(){
 if(screen==='game' && displayedSlot===game.replacementSlot() && game.acceptWeaponSwap(displayedSwap))canvas.focus();
 updateSwap();
}
$('#swap-prompt').addEventListener('click',acceptSwap);
function updateHud(){
 if(!game.player)return;
 const c=objective(game);
 if(c.count!==challengeMark){
  challengeMark=c.count;
  if(!c.failed){
   const label=c.name.toUpperCase()+'   '+c.count+'/'+c.target;
   if(c.done){game.emit('challenge');announce('Challenge complete. '+c.name+'. Win this mission to earn the star.');}
   game.challengeNotice={label,done:c.done,until:game.time+2.7};
  }
 }
 updateSwap();const wave=game.deploymentPreview();for(const [i,b]of [...$('#unit-bar').children].entries()){const highlighted=wave.affordable&&i===wave.tier;b.classList.toggle('unaffordable',game.money<UNITS[i].cost);b.classList.toggle('selected',highlighted);b.setAttribute('aria-pressed',String(highlighted));}$('#auto-deploy').classList.toggle('active',game.selectedUnit<0);$('#deployment-label').textContent=wave.tier>=0?`${wave.limited?'BOSS SQUAD · ':''}${wave.unitsPerFront} PER FRONT · ${wave.units} TOTAL · ${formatMoney(wave.cost)}`:'REINFORCEMENTS';$('#deployment-hint').textContent=game.stage==='entrance'?'REGROUPING AT THE GATE':game.deployCooldown>0?'REGROUPING… '+Math.ceil(game.deployCooldown)+'s':wave.affordable?'SPACE — DEPLOY SQUAD':'INSUFFICIENT FUNDS';}
for(const e of document.querySelectorAll('[data-action]'))e.addEventListener('click',()=>{unlockAudio();const a=e.dataset.action;
 if(a==='locker'){
  lockerFrom=screen;openLocker(progress,character);show('locker-screen');
 }else if(a==='close-locker')leaveLocker();
 else if(a==='equip'){
  if(equipLook(progress)){save();leaveLocker();}
 }else if(a==='continue'){practice=false;$('#practice').checked=false;briefing(progress.unlocked);}else if(a==='menu')menu();else if(a==='missions')missions();else if(a==='start')start();else if(a==='pause')pause();else if(a==='resume')resume();else if(a==='checkpoint')resumeCheckpoint();else if(a==='retry')start();else if(a==='next'){if(canRetryCheckpoint(game))resumeCheckpoint();else if(game.phase==='defeat')start();else if(selectedMission===4)missions();else briefing(selectedMission+1);}else if(a==='armory'){showWeapons(false);show('armory-screen');}else if(a==='help')modal('help-screen');else if(a==='settings')modal('settings-screen');else if(a==='back')show(returnScreen);else if(a==='mute')mute();else if(a==='mute-music')toggleFrontMusic();else if(a==='fullscreen')fullscreen();});
for(const e of document.querySelectorAll('[data-character]'))e.addEventListener('click',()=>{character=Number(e.dataset.character);updateCharacter();save();});
$('#practice').addEventListener('change',missions);
for(const [key,value]of [['music',audio.musicVolume],['sfx',audio.sfxVolume]]){$('#'+key).value=Math.round(value*100);$('#'+key+'-value').textContent=Math.round(value*100)+'%';$('#'+key).addEventListener('input',()=>{const v=Number($('#'+key).value);if(key==='music')audio.musicVolume=v/100;else audio.sfxVolume=v/100;$('#'+key+'-value').textContent=v+'%';applySoundSettings();});}
$('#shake').checked=renderer.shake;$('#shake').addEventListener('change',()=>{renderer.shake=$('#shake').checked;save();});
const controlCodes=['KeyG','KeyX','KeyV','ShiftLeft','ShiftRight','KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyR','KeyQ','KeyE','KeyP','Escape','ControlLeft','ControlRight','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6'];
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){
  if(screen==='settings-screen'||screen==='help-screen'){show(returnScreen);return;}
  if(screen==='armory-screen'||screen==='mission-screen'){menu();return;}
  if(screen==='briefing-screen'&&e.target.tagName!=='SELECT'){missions();return;}
 }
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 if(e.code==='KeyN'&&screen==='game'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey){toggleFrontMusic();return;}
 if(e.code==='KeyM'&&!e.repeat){mute();return;}
 if(e.code==='KeyF'&&!e.repeat){fullscreen();return;}if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(e.repeat)return;if(screen==='locker-screen')leaveLocker();else if(game.phase==='playing')pause();else if(screen==='pause-screen')resume();else if(screen==='help-screen'||screen==='settings-screen')show(returnScreen);return;}if(game.phase!=='playing'||screen!=='game'||game.stage==='entrance')return;if(controlCodes.includes(e.code))e.preventDefault();if(e.code==='KeyA'||e.code==='ArrowLeft')held.left=true;if(e.code==='KeyD'||e.code==='ArrowRight')held.right=true;if((e.code==='KeyW'||e.code==='ArrowUp')&&!e.repeat)jumpQueued=Math.min(2,jumpQueued+1);
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')held.sprint=true;
 if(!e.repeat&&['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code)){
  const dir=e.code==='KeyA'||e.code==='ArrowLeft'?-1:1;
  const tap=directionTap(lastDirection,dir,performance.now()/1000);
  lastDirection=tap.last;if(tap.queued)rollQueued=tap.queued;
 }
 if(e.code==='KeyS'||e.code==='ArrowDown'){held.down=true;if(!e.repeat){const now=performance.now();if(lastDown>=0&&now-lastDown<280){game.dropDown();lastDown=-1;}else lastDown=now;}}
 if(e.repeat)return;if(e.code==='KeyV')meleeQueued=true;if(e.code==='KeyR'){if(displayedSwap)acceptSwap();else game.reload();}
 if(e.code==='KeyG'&&!e.metaKey&&!e.ctrlKey&&!e.altKey)held.discard=true;
 if(e.code==='KeyX')game.airSupport(pointer.x+game.camera.x);
 if(e.code==='Space'){game.dispatch();updateHud();}if(e.code==='ControlLeft'||e.code==='ControlRight')game.switchWeapon(1);if(e.code==='KeyQ')game.switchWeapon(-1);if(e.code==='KeyE')game.switchWeapon(1);if(/^Digit[1-6]$/.test(e.code))game.selectWeapon(Number(e.code.slice(-1))-1);
});
window.addEventListener('keyup',e=>{if(e.code==='KeyG')held.discard=false;if(e.code==='ShiftLeft'||e.code==='ShiftRight')held.sprint=e.shiftKey;if(e.code==='KeyA'||e.code==='ArrowLeft')held.left=false;if(e.code==='KeyD'||e.code==='ArrowRight')held.right=false;if(e.code==='KeyS'||e.code==='ArrowDown')held.down=false;});
function movePointer(e){const r=canvas.getBoundingClientRect();pointer={x:(e.clientX-r.left)/r.width*1024,y:(e.clientY-r.top)/r.height*768};renderer.pointerMoved(pointer);}
canvas.addEventListener('pointermove',movePointer);
canvas.addEventListener('pointerdown',e=>{
 if(game.phase!=='playing'||screen!=='game'||game.stage==='entrance'||e.button!==0)return;
 movePointer(e);
 if(renderer.weaponClick(pointer,game)||pointer.y<VIEW.top||pointer.y>VIEW.bottom){fire=false;tap=null;return;}
 // Preserve a short press and its aim even if released between two updates.
 fire=true;tap=pointer;canvas.focus();canvas.setPointerCapture(e.pointerId);unlockAudio();
});
canvas.addEventListener('pointercancel',()=>{fire=false;tap=null;});
window.addEventListener('pointerup',e=>{if(e.button===0)fire=false;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{if(game.phase!=='playing'||game.stage==='entrance')return;e.preventDefault();game.switchWeapon(e.deltaY>0?1:-1);},{passive:false});
window.addEventListener('blur',()=>{held={left:false,right:false,down:false};fire=false;if(game.phase==='playing')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.phase==='playing')pause();syncTitle();});
function loop(time){const elapsed=Math.min((time-lastTime)/1000||1/60,.1);lastTime=time;if(game.phase==='playing'&&screen==='game'){accumulator+=elapsed;let steps=0;while(accumulator>=1/60&&steps++<6){
 const aim=tap||pointer;
 const firing=!!tap||fire&&!renderer.weaponMenu&&pointer.y>=VIEW.top&&pointer.y<=VIEW.bottom;
 game.update(1/60,{...held,roll:rollQueued,melee:meleeQueued,jump:jumpQueued>0,fire:firing,aimX:aim.x+game.camera.x,aimY:aim.y-VIEW.top+game.camera.y});
 rollQueued=0;meleeQueued=false;tap=null;if(jumpQueued>0)jumpQueued--;
 accumulator-=1/60;
}hudClock+=elapsed;if(hudClock>.12){hudClock=0;updateHud();audio.follow(game);}}
 if(screen==='game')for(const event of game.events){
  audio.event(event);
  if(event.type==='rare')announce('Rare drop. '+WEAPON_MAP[event.id].name+'. '+event.hint);
  if(event.type==='radio')announce(event.line+' '+event.reward);
  if(event.type==='supplyCut')announce(event.service+' offline across all fronts.');
  if(event.type==='warning'&&event.hqLane!=null)announce('HQ under attack on Front '+(event.hqLane+1)+'.');
  if(event.type==='checkpoint'||event.type==='milestone'){
   const boss=game.missionBoss;
   let message=(event.type==='checkpoint'?'Checkpoint saved · ':'')+event.label;
   if(game.withdrawal&&game.banner?.bossArrival)message+='. '+game.banner.detail;
   else if(boss?.hp>0&&!boss.playerContribution)message+='. Hit the boss on front '+(boss.lane+1)+' to let your allies damage it.';
   announce(message);
  }
  if(event.type==='strongholdFall'){
   announce('All three headquarters destroyed. Regroup at the gate.');
   fire=false;tap=null;jumpQueued=0;lastDown=-1;renderer.weaponMenu=false;
   $('#unit-tooltip').classList.add('hidden');
  }
  if(event.type==='lastStand')announce('The Last Stand. Dodge the Warlord Samurai’s blue crescents. They pass through troops. Hit its glowing core to interrupt the blades.');
 }
 game.events.length=0;
 if(!finished&&(game.phase==='victory'||game.phase==='defeat')){
  recordOutcome();
  const ending=game.phase==='victory'&&!renderer.reducedMotion&&game.finishScene(elapsed);
  if(!ending)result();
 }
 if(screen==='main-menu'||screen==='mission-screen'||screen==='briefing-screen'||screen==='armory-screen'||screen==='locker-screen'||(!game.player&&screen!=='game'))drawMenu(ctx,time/1000,progress.look);else renderer.render(game,elapsed);requestAnimationFrame(loop);
}
async function init(){try{await loadArt(['infantry','vehicles','structures','weapons','mission1','mission2','mission3','mission4','mission5','terrain','enemies','infantry-rig','fortifications','loot','infantry-deaths','enemy-reinforcements','siege-effects','front-specialists','specialist-effects','patrol','helicopter-crew'],(n,max)=>{$('#loading-progress').max=max;$('#loading-progress').value=n;$('#loading-status').textContent=`Preparing the front… ${Math.round(n/max*100)}%`;});ready=true;initArmy();updateCharacter();menu();requestAnimationFrame(loop);registerTools();}catch(error){$('#loading-status').textContent='The game assets could not load. Reload to try again.';console.error(error);}}
function registerTools(){const context=document.modelContext;if(!context?.registerTool)return;const lifecycle=new AbortController();const object=properties=>({type:'object',properties,additionalProperties:false});const add=tool=>{try{Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(console.error);}catch(error){console.error(error);}};
 add({name:'read_battlefield',description:'Read the current mission, player health, funds, armies and objective status.',inputSchema:object({}),annotations:{readOnlyHint:true},execute:()=>game.snapshot()});
 add({name:'start_mission',description:'Start a mission in practice mode, which does not change campaign progress.',inputSchema:{...object({mission:{type:'integer',minimum:1,maximum:5}}),required:['mission']},annotations:{readOnlyHint:false},execute:async({mission})=>{if(!Number.isInteger(mission)||mission<1||mission>5)throw new Error('Mission must be 1 through 5.');practice=true;await start(mission-1);return game.snapshot();}});
 add({name:'pause_battle',description:'Pause or resume the current battle.',inputSchema:{...object({paused:{type:'boolean'}}),required:['paused']},annotations:{readOnlyHint:false},execute:({paused})=>{if(typeof paused!=='boolean')throw new Error('paused must be boolean.');if(!['playing','paused'].includes(game.phase))throw new Error('No active battle.');paused?pause():resume();return game.snapshot();}});
 add({name:'select_weapon',description:'Equip a weapon from the current mission loadout, with slots 1 through 6.',inputSchema:{...object({slot:{type:'integer',minimum:1,maximum:6}}),required:['slot']},annotations:{readOnlyHint:false},execute:({slot})=>{if(!Number.isInteger(slot)||slot<1||slot>game.loadout?.length||!game.loadout?.[slot-1])throw new Error('That slot has no collected weapon.');game.selectWeapon(slot-1);return {weapon:game.weapon.name};}});
 add({name:'deploy_reinforcements',description:'Send the chosen squad to every front for one price. Boss fights limit the size of each squad.',inputSchema:{...object({unit:{type:'string',enum:UNITS.map(u=>u.id)}}),required:['unit']},annotations:{readOnlyHint:false},execute:({unit})=>{const i=UNITS.findIndex(u=>u.id===unit);if(i<0)throw new Error('Unknown unit.');if(!game.dispatch(i))throw new Error('Cannot deploy: check battle state, funds, or cooldown.');updateHud();return game.snapshot();}});
 window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});}
init();
