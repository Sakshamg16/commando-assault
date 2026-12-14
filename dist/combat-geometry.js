// Shared by simulation and drawing so bullets leave the visible muzzle and
// both wrists follow the weapon instead of the body animation.
import {PANELS} from './weapon-styles.js';
import {firingProfile} from './weapon-effects.js';
const unit=x=>Math.min(1,Math.max(0,x));
const ease=x=>unit(x)**2*(3-2*unit(x));
const lerp=(a,b,f)=>a+(b-a)*f;
const blend=(a,b,f)=>({x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f)});
function handPath(e,w,pose,t){
 const {grip,fromGrip,support,facing}=pose,h=e.h;
 const belt={x:e.x+facing*h*.176,y:e.y-h*(e.crouch?.1:.2)};
 const heavy=['rocket','shell','grenade','hybrid'].includes(w.kind);
 const patch=PANELS[w.id],v=w.visual;
 const seat=patch?fromGrip(pose.width*(patch[0]+patch[2]/2-v.gx),pose.height*(patch[1]+patch[3]/2-v.gy)):
  fromGrip(h*(heavy?.265:w.kind==='pistol'?.008:.145),h*(heavy?.08:.105));
 const wrist=t<.2?blend(support,seat,ease(t/.2)):
  t<.48?blend(seat,belt,ease((t-.2)/.28)):
  t<.74?blend(belt,seat,ease((t-.48)/.26)):
  blend(seat,support,ease((t-.78)/.22));
 wrist.x+=facing*h*(heavy?.12:.079)*Math.sin(Math.PI*unit((t-.47)/.27));
 pose.support=wrist;
 pose.transfer={t,seat,wrist,grip,heavy};
}

export function weaponPose(e,weapon,angle,animate=false){
 const facing=e.facing||1,h=e.h||86,crouch=!!e.crouch;
 const profile=firingProfile(weapon),progress=unit((e.shotAge??10)/profile.recovery);
 const reload=animate&&!e.roll&&e.reload?.id===weapon.id?e.reload:null;
 const draw=animate&&!e.roll&&e.draw?.id===weapon.id?e.draw:null;
 const t=reload?unit(reload.age/reload.duration):0;
 const cradle=reload?ease(t/.24)*ease((1-t)/.21):0;
 const raise=draw?ease(1-draw.age/draw.duration):0;
 // Recoil builds from the firing pose. The unanimated point is always
 // the true origin of a fresh projectile, including with automatic fire.
 const lift=animate&&angle==null&&!draw&&!reload?
  (progress<.21?Math.sin(progress/.21*Math.PI/2):Math.cos((progress-.21)/.79*Math.PI/2)**2):0;
 const focus=e.perk==='focus'?1.65:e.perk==='emp'?1.38:1;
 const aim=e.aim??(facing>0?0:Math.PI);
 if(animate&&angle==null){
  angle=aim-facing*profile.kick*lift*focus;
  if(weapon.kind==='melee'&&progress<1)
   angle=aim+facing*Math.sin(progress*Math.PI*2-Math.PI)*Math.sin(progress*Math.PI)*1.32;
  // Interpolate in the facing-relative arc to avoid a full rotation when
  // tracking past the negative X axis.
  if(draw||reload){
   const local=Math.atan2(Math.sin(aim),Math.cos(aim)*facing);
   const tilt=lerp(local,draw?1.17:weapon.kind==='pistol'?-.72:-.45,cradle+raise);
   angle=facing===1?tilt:Math.PI-tilt;
  }
 }
 angle??=aim;
 const width=weapon.kind==='pistol'?h*.49:weapon.kind==='melee'?h*.56:h*.86;
 const shoulder={x:e.x-facing*h*.1,y:e.y-h*(crouch?.45:.68)};
 const recoil=lift*h*(profile.push??.06)*focus;
 const axis={x:Math.cos(angle),y:Math.sin(angle)};
 const down={x:-Math.sin(angle)*facing,y:Math.cos(angle)*facing};
 const grip={x:shoulder.x+axis.x*(h*.24-recoil)+down.x*h*.15,y:shoulder.y+axis.y*(h*.24-recoil)+down.y*h*.15};
 grip.x+=facing*h*(.055*cradle-.029*raise);
 grip.y+=h*(.186*cradle+.057*raise);
 const fromGrip=(along,vertical=0)=>({x:grip.x+axis.x*along+down.x*vertical,y:grip.y+axis.y*along+down.y*vertical});
 const v=weapon.visual||{gx:.32,gy:.75,sx:.66,sy:.55,mx:1,my:.3,aspect:.4};
 const height=Math.min(h*.38,width*v.aspect);
 const pose={width,height,shoulder,grip,axis,down,angle,facing,lift,cradle,support:fromGrip(width*(v.sx-v.gx),height*(v.sy-v.gy)),muzzle:fromGrip(width*(v.mx-v.gx),height*(v.my-v.gy)),fromGrip};
 if(reload)handPath(e,weapon,pose,t);
 return pose;
}

export const WEAPON_PANEL={x:341,y:9,w:323,h:91,top:112,cellW:161,cellH:68};
export function weaponPanelHit(x,y,open=false){
 const p=WEAPON_PANEL;
 if(x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=112)return {header:true};
 if(open&&x>=p.x&&x<p.x+p.w&&y>=p.top&&y<p.top+p.cellH*3)return {slot:Math.floor((y-p.top)/p.cellH)*2+Math.floor((x-p.x)/p.cellW)};
 return null;
}
