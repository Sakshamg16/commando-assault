// Use the surface under the cursor, even when the shot also splashes
// several foes. One shower of fragments per contact, not one per pellet.
export function surface(g,e,shot){
 if(!e)return ['soil','ice','stone','basalt','ice'][g.mission.id];
 if(e.guard&&(shot.vx||0)*e.facing<0||e.kind==='field'||e.kind==='projector')return 'shield';
 if(e.kind==='ice'||e.kind==='coolant'||e.role==='cryo'||e.cryoLock>g.time)return 'ice';
 if(e.kind==='cover')return 'soil';
 if(e.kind==='slag'||e.role==='cinder')return 'basalt';
 if(e.type==='turret'||e.type==='base')return 'stone';
 if(e.type==='unit'&&e.sprite<0&&!e.droneOf||e.bossIndex===6&&!e.plating?.hp)return 'cloth';
 return 'steel';
}
export function contact(g,e,shot,x,y){
 if(shot.shooter!=='player'||!Number.isFinite(x)||!Number.isFinite(y))return;
 const material=surface(g,e,shot);
 const now=g.time;
 if((g.lastImpact[material]??-1)+.054>now)return;
 g.lastImpact[material]=now;
 g.impacts.push({material,x,y,age:0,life:material==='cloth'?.21:.35,
  dir:-Math.sign(shot.vx||g.player.facing),seed:g.cosmeticRandom()*100,perk:shot.perk});
 g.soundAt('surface',e??{x},{material},x);
}
