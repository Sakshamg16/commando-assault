// Shared by simulation and drawing so bullets leave the visible muzzle and
// both wrists follow the weapon instead of the body animation.
import {firingProfile} from './weapon-effects.js';
export function weaponPose(e,weapon,angle,animate=false){
 const facing=e.facing||1,h=e.h||86,crouch=!!e.crouch;
 const profile=firingProfile(weapon),progress=Math.min(1,(e.shotAge??10)/profile.recovery);
 if(animate&&angle==null){
  const aim=e.aim??(facing>0?0:Math.PI);
  // A quick lift and slower return keeps the first visible frame at the
  // shared projectile origin. Only the drawn follow-through changes angle.
  const lift=progress<.24?Math.sin(progress/.24*Math.PI/2):Math.cos((progress-.24)/.76*Math.PI/2)**2;
  angle=aim-facing*profile.kick*lift;
  if(weapon.kind==='melee'&&progress<1){
   angle=aim+facing*Math.sin(progress*Math.PI*2-Math.PI)*Math.sin(progress*Math.PI)*1.32;
  }
 }
 angle??=(e.aim??(facing>0?0:Math.PI))-facing*profile.kick*Math.sin(progress*Math.PI)*(e.recoil||0);
 const width=weapon.kind==='pistol'?h*.49:weapon.kind==='melee'?h*.56:h*.86;
 const shoulder={x:e.x-facing*h*.1,y:e.y-h*(crouch?.45:.68)};
 const recoil=(e.recoil||0)*h*.06;
 const axis={x:Math.cos(angle),y:Math.sin(angle)};
 const down={x:-Math.sin(angle)*facing,y:Math.cos(angle)*facing};
 const grip={x:shoulder.x+axis.x*(h*.24-recoil)+down.x*h*.15,y:shoulder.y+axis.y*(h*.24-recoil)+down.y*h*.15};
 const fromGrip=(along,vertical=0)=>({x:grip.x+axis.x*along+down.x*vertical,y:grip.y+axis.y*along+down.y*vertical});
 const v=weapon.visual||{gx:.32,gy:.75,sx:.66,sy:.55,mx:1,my:.3,aspect:.4};
 const height=Math.min(h*.38,width*v.aspect);
 return {width,height,shoulder,grip,axis,down,angle,facing,support:fromGrip(width*(v.sx-v.gx),height*(v.sy-v.gy)),muzzle:fromGrip(width*(v.mx-v.gx),height*(v.my-v.gy)),fromGrip};
}

export const WEAPON_PANEL={x:341,y:9,w:323,h:91,top:112,cellW:161,cellH:68};
export function weaponPanelHit(x,y,open=false){
 const p=WEAPON_PANEL;
 if(x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=112)return {header:true};
 if(open&&x>=p.x&&x<p.x+p.w&&y>=p.top&&y<p.top+p.cellH*3)return {slot:Math.floor((y-p.top)/p.cellH)*2+Math.floor((x-p.x)/p.cellW)};
 return null;
}
