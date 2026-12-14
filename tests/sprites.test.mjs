import test from 'node:test';
import assert from 'node:assert/strict';
import {shade,scorched} from '../dist/assets.js';

// A full battlefield filter for every joint can stall both the canvas
// compositor and the audio scheduler. Cache per source and material instead.
function drawingSurface(t,filters=true){
 const original=globalThis.document,operations=[];
 t.after(()=>{
  if(original===undefined)delete globalThis.document;
  else globalThis.document=original;
 });
 globalThis.document={createElement(name){
  assert.equal(name,'canvas');
  const c={
   drawImage(...args){operations.push(['paint',this.filter,...args]);},
   fillRect(...args){operations.push(['fill',this.globalCompositeOperation,this.globalAlpha,...args]);}
  };
  if(filters)c.filter='none';
  return {getContext:()=>c,width:0,height:0};
 }};
 return operations;
}

test('matching parts reuse their shaded bitmap and preserve dimensions and separate uniforms',t=>{
 const ops=drawingSurface(t),image={width:91,height:36},painted={...image};
 assert.equal(shade(image,1),image);
 const frame=shade(image,.72,.55);
 for(let n=0;n<500;n++)assert.equal(shade(image,.72,.55),frame);
 assert.equal(ops.length,1);
 assert.deepEqual(ops[0],['paint','brightness(0.72) saturate(0.55)',image,0,0]);
 assert.equal(frame.width,91);assert.equal(frame.height,36);
 assert.notEqual(shade(painted,.72,.55),frame);
 assert.notEqual(shade(image,.72,0),frame);
});

test('continuous hit points share four shaded damage stages and the pristine art',t=>{
 const ops=drawingSurface(t),image={width:420,height:380},stages=new Set();
 for(let hp=0;hp<=35000;hp+=7)stages.add(scorched(image,1-hp/35000));
 assert.equal(ops.length,4);assert.equal(stages.size,5);assert.ok(stages.has(image));
});

test('the fallback for browsers without canvas filters shades only the painted pixels',t=>{
 const ops=drawingSurface(t,false);
 shade({width:80,height:35},.5);
 assert.deepEqual(ops.at(-1),['fill','source-atop',.5,0,0,80,35]);
});
