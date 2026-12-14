// Measurements are in the 260 x 228 mounted rider cell. The thigh, cannon
// bone and hoof overlap at their pivots. Far legs use the same paint in shade.
const paths={
 body:[[58,119],[61,109],[75,91],[85,80],[95,67],[156,65],[255,90],[252,97],[230,123],[203,134],[192,147],[170,157],[119,157],[99,149],[85,148],[63,138]],
 tail:[[0,84],[55,84],[72,97],[61,111],[41,142],[0,142]],
 neck:[[154,82],[194,52],[249,39],[260,60],[260,119],[219,121],[200,134],[181,121],[164,101]],
 rider:[[88,83],[88,0],[246,0],[246,39],[196,42],[174,62],[148,82],[149,96],[101,96]],
 rear:[[48,152],[65,131],[79,112],[103,124],[91,148],[74,158],[54,166],[46,162]],
 hock:[[45,149],[60,153],[49,190],[39,195],[35,185],[42,165]],
 front:[[160,145],[170,133],[190,147],[198,164],[205,178],[199,186],[181,169],[163,158]],
 shin:[[187,171],[198,171],[218,202],[218,211],[207,211],[198,191]],
 hoof:[[205,205],[216,202],[234,225],[211,228],[208,215]],
};
const splitSheets=new WeakMap();
function split(image){
 const result={};
 for(const [name,points] of Object.entries(paths)){
  const x=Math.min(...points.map(v=>v[0])),y=Math.min(...points.map(v=>v[1]));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(...points.map(v=>v[0]))-x;
  canvas.height=Math.max(...points.map(v=>v[1]))-y;
  const c=canvas.getContext('2d');c.translate(-x,-y);c.beginPath();
  for(const [i,[px,py]] of points.entries())i?c.lineTo(px,py):c.moveTo(px,py);
  c.closePath();c.clip();c.drawImage(image,0,0);
  if(['rear','front','hock','shin','hoof'].includes(name)){
   const shade=document.createElement('canvas');shade.width=canvas.width;shade.height=canvas.height;
   const sc=shade.getContext('2d');sc.drawImage(canvas,0,0);
   sc.globalCompositeOperation='source-atop';sc.fillStyle='#180e0c77';sc.fillRect(0,0,shade.width,shade.height);
   result[name+'Far']={canvas:shade,x,y};
  }
  result[name]={canvas,x,y};
 }
 return result;
}

const stride=134;
function bodyPose(e,time){
 const run=e.motion||0,phase=((e.travel||0)*260/e.w/stride+e.id*.27)%1;
 const beat=phase*Math.PI*2;
 const bounce=run*4.5*Math.cos(beat*2-1.3)+(1-run)*Math.sin(time*2.3+e.id)*1.35;
 const aim=e.aim==null?0:Math.max(-.18,Math.min(.14,Math.sin(e.aim)+.12));
 const lean=aim-.05*(e.recoil||0)+.04*run*Math.sin(beat*2-.65);
 return {run,phase,bounce,beat,lean};
}

// The tip of the painted rider's barrel is (237,30) in the atlas cell.
// Rotate it around the saddle along with the shoulders, in either direction.
export function cavalryMuzzle(e,time){
 const {bounce,lean}=bodyPose(e,time),c=Math.cos(lean),s=Math.sin(lean);
 return {x:e.x+e.facing*e.w*(-3+110*c+57*s)/260,
  y:e.y+e.h*(-141+bounce+110*s-57*c)/228};
}
export function horsePose(e,time){
 const body=bodyPose(e,time),{phase,bounce,run}=body;
 const legs=[];
 for(const far of [true,false])for(const front of [false,true]){
  // Diagonal pairs take the weight together at a trot. Hoof speed during
  // contact cancels body travel, then the knee flexes for the swing.
  const t=(phase+(front===far?0:.5)+2)%1,stance=.44;
  const u=Math.max(0,(t-stance)/(1-stance)),lift=Math.sin(u*Math.PI);
  const slide=t<stance?stance/2-t:-stance*.5*Math.cos(u*Math.PI);
  const hip={x:front?171:83,y:(front?145:132)+bounce};
  const ankle={x:(front?178:73)+(far?-15:15)*(1-run)+run*stride*slide,
   y:210-32*run*lift**1.45-(far?3:0)};
  const dx=ankle.x-hip.x,dy=ankle.y-hip.y;
  const bend=(front?1:-1)*(6+run*lift*18);
  const knee={x:hip.x+dx*.51+bend,y:hip.y+dy*.51-bend*dx/dy};
  legs.push({front,far,hip,knee,ankle,tilt:run*lift*(.9-1.3*u)});
 }
 return {...body,legs};
}

function limb(c,piece,ax,ay,bx,by,a,b){
 c.save();c.translate(a.x,a.y);
 c.rotate(Math.atan2(b.y-a.y,b.x-a.x)-Math.atan2(by-ay,bx-ax));
 c.scale(1,Math.hypot(b.y-a.y,b.x-a.x)/Math.hypot(by-ay,bx-ax));
 c.drawImage(piece.canvas,piece.x-ax,piece.y-ay);c.restore();
}
function leg(c,l,pieces){
 const {front,far,hip,knee,ankle}=l,part=k=>pieces[k+(far?'Far':'')];
 c.fillStyle=far?'#321b12':'#663b23';
 for(const joint of [knee,ankle]){
  c.beginPath();c.arc(joint.x,joint.y,6,0,Math.PI*2);c.fill();
 }
 const hoof=part('hoof');
 c.save();c.translate(ankle.x,ankle.y);c.rotate(l.tilt-.22);
 c.drawImage(hoof.canvas,hoof.x-212,hoof.y-208);c.restore();
 if(front){
  limb(c,part('shin'),194,177,212,208,knee,ankle);
  limb(c,part('front'),172,145,194,177,hip,knee);
 }else{
  limb(c,part('hock'),51,155,44,185,knee,ankle);
  limb(c,part('rear'),84,130,51,155,hip,knee);
 }
}
function hinged(c,pieces,name,x,y,angle){
 const piece=pieces[name];
 c.save();c.translate(x,y);c.rotate(angle);
 c.drawImage(piece.canvas,piece.x-x,piece.y-y);c.restore();
}

export function drawCavalry(c,e,image,time,reduced){
 if(!splitSheets.has(image))splitSheets.set(image,split(image));
 const pieces=splitSheets.get(image);
 const {legs,bounce,beat,run,lean}=horsePose(e,time);
 const age=e.hp<=0?Math.max(0,time-e.deadAt):0;
 const bend=Math.min(1,age*2.8),fold=bend*bend*(3-2*bend);
 const fall=Math.min(1,age*1.8);
 for(const l of legs)if(fold){
  const sign=l.front?1:-1;
  l.hip.y+=fold*57;
  l.knee.y+=(209-l.knee.y)*fold;
  l.knee.x+=(l.hip.x+sign*29-l.knee.x)*fold;
  l.ankle.x+=(l.hip.x-sign*15-l.ankle.x)*fold;
  l.ankle.y+=(218-l.ankle.y)*fold;
  l.tilt+=sign*fold*.85;
 }
 c.save();c.scale(e.w/260,e.h/228);c.translate(-130,-228);
 for(const l of legs)if(l.far)leg(c,l,pieces);
 c.save();c.translate(0,bounce+fold*57);
 const sway=reduced?0:Math.sin(time*3.2+e.id)*.08+Math.sin(beat)*.12*run;
 hinged(c,pieces,'tail',65,103,sway);
 const body=pieces.body;c.drawImage(body.canvas,body.x,body.y);
 hinged(c,pieces,'neck',178,100,fold*.52+(reduced||fold?0:.052*run*Math.sin(beat*2)+.018*Math.sin(time*3)));
 c.save();c.translate(-104*fall,fall*fall*39-66*fall*(1-fall));
 hinged(c,pieces,'rider',127,87,lean-1.36*fall);
 c.restore();
 c.restore();
 for(const l of legs)if(!l.far)leg(c,l,pieces);
 c.restore();
}
