import {LOCKER,REWARDS,totalStars,canWear} from './record.js';
import {drawInfantry} from './actor-renderer.js';
import {insignia} from './livery.js';
import {WEAPON_MAP} from './data.js';

const $=s=>document.querySelector(s);
const titles={outfit:'Outfit',finish:'Weapon finish',badge:'Insignia'};
let draft,model;

export function updateTally(progress){
 for(const b of document.querySelectorAll('.star-total'))b.textContent='★ '+totalStars(progress)+' / 15';
}
function preview(){
 const canvas=$('#locker-art'),c=canvas.getContext('2d');
 c.clearRect(0,0,canvas.width,canvas.height);
 c.save();
 c.fillStyle='#08100da6';c.beginPath();c.ellipse(185,450,135,16,0,0,Math.PI*2);c.fill();
 const e={look:draft,id:0,x:174,y:448,h:330,w:165,aim:-.06,flash:0,
  type:'player',grounded:true,facing:1,shotAge:10,alive:true};
 drawInfantry(c,e,WEAPON_MAP.mk150,model,1.1,null,true);
 c.translate(e.x,71);c.scale(3,3);insignia(c,draft.badge);
 c.restore();
}

function refresh(progress){
 const total=totalStars(progress),selected=Object.entries(LOCKER).map(([group,opts])=>opts.find(o=>draft[group]===o.id));
 const required=Math.max(...selected.map(s=>s.cost)),ok=canWear(draft,total);
 for(const b of document.querySelectorAll('#designs button'))
  b.setAttribute('aria-pressed',String(draft[b.dataset.group]===b.dataset.design));
 for(const b of document.querySelectorAll('[data-model]'))
  b.setAttribute('aria-pressed',String(+b.dataset.model===model));
 $('#locker-message').textContent=ok?'Applies to both commandos. Combat stats stay the same.':
  'Preview only. Earn '+(required-total)+' more '+(required-total===1?'star':'stars')+' to equip this combination.';
 const equip=$('[data-action="equip"]');
 equip.disabled=!ok;
 equip.textContent=ok?'EQUIP & RETURN':'LOCKED   ·   '+required+' ★';
 $('#locker-art').setAttribute('aria-label',(model?'Mary':'Jack')+' wearing '+selected.map(s=>s.name).join(', '));
 preview();
}

export function openLocker(progress,character){
 draft={...progress.look};model=character;
 const total=totalStars(progress),next=REWARDS.find(o=>o.cost>total);
 $('#next-reward').textContent=next?'Next  ·  '+next.name+' at '+next.cost+' ★':'All rewards unlocked';
 $('#star-track').replaceChildren(...Array.from({length:15},(_,i)=>{
  const tick=document.createElement('i');tick.classList.toggle('earned',i<total);return tick;
 }));
 const designs=$('#designs');designs.replaceChildren();
 for(const [group,options] of Object.entries(LOCKER)){
  const field=document.createElement('fieldset'),label=document.createElement('legend');
  label.textContent=titles[group];field.append(label);
  for(const o of options){
   const button=document.createElement('button'),locked=o.cost>total;
   button.dataset.group=group;button.dataset.design=o.id;
   button.classList.toggle('locked',locked);
   button.innerHTML='<i></i><strong>'+o.name+'</strong><small>'+(locked?o.cost+' ★':'OWNED')+'</small>';
   button.style.setProperty('--paint',o.color);
   button.setAttribute('aria-label',o.name+(locked?', preview, unlock with '+o.cost+' stars':', owned'));
   button.addEventListener('click',()=>{draft[group]=o.id;refresh(progress);});
   field.append(button);
  }
  designs.append(field);
 }
 for(const b of document.querySelectorAll('[data-model]'))b.onclick=()=>{model=+b.dataset.model;refresh(progress);};
 refresh(progress);
}
export function equipLook(progress){
 if(!draft||!canWear(draft,totalStars(progress)))return false;
 progress.look={...draft};return true;
}
