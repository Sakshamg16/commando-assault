// Palette changes are baked into cached sprite crops, never applied as a
// filter to the whole scene. Retain painted shading, outlines and skin.
const uniforms={
 frost:[[164,198,221],[170,201,218],[39,185,218]],
 dune:[[173,83,38],[192,148,90],[249,166,61]],
 night:[[18,89,104],[34,56,81],[35,240,199]],
 honor:[[187,36,48],[49,39,64],[255,196,62]]
};
const finishes={
 copper:[[205,114,59],[70,54,51],[255,201,112]],
 glacier:[[122,201,245],[42,77,116],[217,249,255]],
 crimson:[[189,40,53],[58,44,54],[244,192,100]],
 aurora:[[129,82,217],[31,68,118],[86,247,214]]
};
export function paintCrop(c,name,id,index=0,row=0){
 const mary=name==='infantry'?row===1:name==='infantry-rig'?index>=6&&index<=9:
  name==='infantry-deaths'&&index>=5&&index<=9;
 const gun=name==='weapons',colors=gun?finishes[id]:uniforms[id];
 if(!colors)return;
 const {width:w,height:h}=c.canvas;
 const pixels=c.getImageData(0,0,w,h),data=pixels.data;
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<20)continue;
  const r=data[i],g=data[i+1],b=data[i+2],v=.29*r+.58*g+.13*b;
  if(v<20||v>235)continue;
  const x=(i/4)%w,y=Math.floor(i/4/w);
  const blue=b>r*1.08&&b>=g;
  const olive=g>=r*.77&&g>b*1.12&&r<g*1.23;
  const red=r>g*2.25&&r>b*1.85&&r>66;
  let slot;
  if(gun){
   // Keep brass and light sources visible through the finish.
   if(r>g*1.34&&r>130||b>r*1.75&&b>172)continue;
   const stripe=Math.floor((x+y*.43)/w*22)%10;
   slot=stripe===0?2:stripe===1||stripe===9||!olive&&v<56?1:0;
  }else{
   if(!blue&&!olive&&!red)continue;
   if(mary&&(red||olive&&(y<h*.28||r>146&&r>g)))continue;
   if(red&&y>h*.52)continue;
   slot=red?2:blue?1:0;
  }
  const color=colors[slot];
  const grain=Math.sin(Math.floor(x/6)*823+Math.floor(y/5)*19);
  const weave=gun||slot===2?1:grain>.71?1.16:grain<-.67?.83:1;
  const shade=weave*Math.min(1.18,Math.max(0,(v-16)/(gun?101:96)));
  const mix=Math.min(.94,(v-16)/41);
  for(let k=0;k<3;k++){
   const target=color[k]*shade+Math.max(0,v-123)*.67;
   data[i+k]+=mix*(target-data[i+k]);
  }
 }
 c.putImageData(pixels,0,0);
}

function polygon(c,points){
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
 c.closePath();c.stroke();c.fill();
}
export function insignia(c,id='arrow'){
 c.save();c.lineJoin='round';c.strokeStyle='#10190f';c.lineWidth=3;
 c.shadowBlur=5;c.shadowColor='#101410';
 c.fillStyle=({arrow:'#ffe085',falcon:'#9ff5ff',stripes:'#adffab',ace:'#f7a5ff',crest:'#ffdc6f'})[id]||'#ffe085';
 if(id==='crest'||id==='ace'||id==='falcon'){
  for(const d of [-1,1]){
   c.save();c.scale(d,1);
   polygon(c,[[2,-4],[16,-7],[10,-1],[5,1]]);c.restore();
  }
 }
 if(id==='crest'||id==='ace'){
  const n=id==='crest'?5:4;
  polygon(c,Array.from({length:n*2},(_,i)=>{
   const a=i*Math.PI/n-Math.PI*.5,r=i%2?3.7:8;
   return [Math.cos(a)*r,Math.sin(a)*r-2];
  }));
 }else{
  const chevron=[[-8,-6],[0,-3],[8,-6],[0,4]];
  polygon(c,chevron);
  if(id==='stripes'){c.translate(0,-6);polygon(c,chevron);}
 }
 c.restore();
}
