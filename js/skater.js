// GPU-skinned player from art/player.py. Supports the self-contained, uncompressed
// Blender GLB used here, with one skin, indexed triangles and sampled TRS clips.
import { crestURL, ink } from './logos.js';
import { STICK_MODELS } from './data.js';

let asset;
const rigs = new WeakMap();
const types = {5121:Uint8Array, 5123:Uint16Array, 5125:Uint32Array, 5126:Float32Array};
const sizes = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4, MAT4:16};

function readKit(bytes) {
  const dv = new DataView(bytes);
  if (dv.getUint32(0,true)!==0x46546c67 || dv.getUint32(4,true)!==2) throw Error('Invalid skater GLB');
  const length = dv.getUint32(12,true), start = 28+length;
  const gl = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
  function data(index) {
    const a=gl.accessors[index], view=gl.bufferViews[a.bufferView];
    if (view.byteStride || a.sparse) throw Error('Expected packed Blender accessors');
    return new types[a.componentType](bytes,start+(view.byteOffset||0)+(a.byteOffset||0),a.count*sizes[a.type]);
  }
  const skin=gl.skins[0], bind=data(skin.inverseBindMatrices);
  const inverses=skin.joints.map((_,i)=>new THREE.Matrix4().fromArray(bind,i*16));
  const attrs={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
  const parts=gl.meshes[0].primitives.map(p=>{
    const geo=new THREE.BufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(data(p.indices),1));
    for(const [id,key] of Object.entries(attrs)){
      const i=p.attributes[id];
      geo.setAttribute(key,new THREE.BufferAttribute(data(i),sizes[gl.accessors[i].type]));
    }
    return {geo,name:gl.materials[p.material].name};
  });
  // Resample once. Every player shares geometry and clip data but has an
  // independent skeleton, playhead and uniform.
  const clips={};
  for (const a of gl.animations) {
    const length=Math.max(...a.samplers.map(s=>gl.accessors[s.input].max[0]));
    const frames=Math.round(30*length);
    const tracks=[];
    for (const ch of a.channels) {
      if(ch.target.path==='scale') continue;
      const sampler=a.samplers[ch.sampler], times=data(sampler.input), values=data(sampler.output);
      const rot=ch.target.path==='rotation', n=rot?4:3;
      const curve=rot?new THREE.QuaternionLinearInterpolant(times,values,n):new THREE.LinearInterpolant(times,values,n);
      const samples=new Float32Array((frames+1)*n);
      for(let i=0;i<=frames;i++) samples.set(curve.evaluate(i/30),i*n);
      tracks.push({index:ch.target.node,rot,samples});
    }
    clips[a.name]={frames,length,tracks};
  }
  for(const key of ['Idle','Ready','Stride','CrossLeft','CrossRight','Brake','Reverse','Handle','Guard','Check','Release','Windup','Reach','Salute'])
    if(!clips[key]) throw Error('Missing clip '+key);
  return {nodes:gl.nodes,skin,inverses,parts,clips};
}

export async function loadSkater() {
  try {
    const response=await fetch(new URL('../assets/skater.glb',import.meta.url));
    if(!response.ok) throw Error('Skater HTTP '+response.status);
    asset=readKit(await response.arrayBuffer());
  } catch(err) {
    console.warn('Using procedural skater fallback',err);
  }
}

function printTexture(name,team,info,shirt,flip) {
  const c=document.createElement('canvas');
  c.width=c.height=name==='digits'?128:384;
  const x=c.getContext('2d'), size=c.width;
  if(flip){ x.translate(size,0); x.scale(-1,1); }
  const tex=new THREE.CanvasTexture(c);
  tex.flipY=false; tex.anisotropy=4;
  const color=ink(shirt);
  x.textAlign='center'; x.textBaseline='middle';
  x.fillStyle=color;
  if(name==='crest'){
    const logo=new Image();
    logo.onload=()=>{ x.clearRect(0,0,size,size); x.drawImage(logo,0,0,size,size); tex.needsUpdate=true; };
    x.font='italic 900 115px "Saira Condensed",sans-serif';
    x.fillText(team.a,size/2,size/2);
    logo.src=crestURL({...team,full:team.a},{size});
  }else{
    const num=String(info.num??'');
    if(name==='number'){
      x.font='800 54px "Saira Condensed",sans-serif';
      x.fillText(String(info.name||'').trim().split(/\s+/).pop().toUpperCase(),192,44,338);
      x.font='900 350px "Saira Condensed",sans-serif';
      x.lineWidth=16; x.strokeStyle=color;
      x.strokeText(num,192,231,328);
      x.lineWidth=8; x.strokeStyle=shirt;
      x.strokeText(num,192,231,328);
      x.fillText(num,192,231,328);
    }else{
      x.font='900 118px "Saira Condensed",sans-serif';
      x.fillText(num,64,69,121);
    }
  }
  return tex;
}

let weave;
function knit(){
  if(!weave){
    const c=document.createElement('canvas'); c.width=c.height=32;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#777';ctx.fillRect(0,0,32,32);
    ctx.fillStyle='#aaa';
    for(let y=0;y<32;y+=4) for(let x=0;x<32;x+=4)ctx.fillRect(x+y%8/2,y,2,2);
    weave=new THREE.CanvasTexture(c);
    weave.wrapS=weave.wrapT=THREE.RepeatWrapping; weave.repeat.set(22,27);
  }
  return weave;
}

export function fitSkater(player,team,info,custom,away) {
  if(!asset) return false;
  const opt=custom||{}, flip=opt.hand==='L', shirt=opt.jersey||(away?team.awayJersey||'#f2f5f8':team.c);
  const trim=away?team.c:team.d, hair=opt.hairColor||'#372319', style=opt.hair||'short';
  const stick=STICK_MODELS[opt.stick]||{};
  const accent=ink(shirt)==='#ffffff'?'#d8e2ed':team.d;
  const colors={
    jersey:shirt,trim,accent,pants:opt.pants||'#10192b',seam:'#0a101b',rubber:'#202633',
    laces:'#edf2f7',steel:'#8397a9',helmet:opt.helm||(away?'#eff3f6':team.c),
    visor:opt.visor||'#9edcf4',glove:opt.gear==='black'?'#131822':opt.gear==='white'?'#e9eef4':team.c,
    boot:opt.gear==='white'?'#eff1f7':opt.skates||'#10141e',hair,brow:hair,flow:hair,long:hair,curls:hair,
    skin:opt.skin||info.skin||'#c78c69',lip:'#8e5043',shadow:'#66362c',iris:'#385565',eye:'#d9d3c9',
    pupil:'#0c1015',shaft:stick.shaft||'#202631',blade:stick.blade||'#151924',tape:opt.tape||'#171820',
    beard:hair,chin:hair,full:hair
  };
  const enabled={hair:style!=='none',flow:style==='flow',long:style==='long',curls:style==='curly',
    beard:['short','full','stubble'].includes(opt.beard),chin:opt.beard==='goatee',full:opt.beard==='full'};
  const {nodes,skin,inverses,parts}=asset;
  const bones=[];
  for(const id of skin.joints){
    const n=nodes[id], b=new THREE.Bone();
    b.name=n.name;
    if(n.translation)b.position.fromArray(n.translation);
    if(n.rotation)b.quaternion.fromArray(n.rotation);
    bones[id]=b;
  }
  for(const id of skin.joints) for(const kid of nodes[id].children||[]) bones[id].add(bones[kid]);
  player.add(bones[skin.joints[0]]);
  const skeleton=new THREE.Skeleton(skin.joints.map(i=>bones[i]),inverses);
  const equipment=new THREE.Group();
  player.add(equipment);
  for(const {name,geo} of parts) {
    if(enabled[name]===false)continue;
    const spec={color:colors[name]||'#ffffff',roughness:.68,metalness:.02,skinning:true};
    if(['skin','lip','eye','shadow','hair','brow','iris'].includes(name)){
      spec.color=new THREE.Color(spec.color).convertSRGBToLinear();
      if(name==='skin') spec.color.multiplyScalar(.87);
    }
    if(['shaft','steel','helmet','boot'].includes(name)){
      spec.roughness=name==='helmet' ? .23 : .36;
      spec.metalness=name==='steel' ? .48 : .13;
    }
    if(team.a==='DAL' && shirt==='#080d10' && trim==='#71ff28'){
      if(name==='trim'||name==='accent') Object.assign(spec,{color:trim,emissive:trim,emissiveIntensity:.74});
      if(name==='digits'||name==='number') Object.assign(spec,{emissive:'#49ff12',emissiveIntensity:.48});
    }
    if(name==='jersey'){spec.bumpMap=knit();spec.bumpScale=.0035;}
    if(name==='visor')Object.assign(spec,{roughness:.14,transparent:true,opacity:.125,depthWrite:false,side:THREE.DoubleSide});
    if(name==='beard' && opt.beard==='stubble')Object.assign(spec,{transparent:true,opacity:.38});
    if(['crest','digits','number'].includes(name)){
      spec.map=printTexture(name,team,info,shirt,flip);spec.alphaTest=.42;
    }
    const mesh=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial(spec));
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.castShadow=!spec.transparent;
    mesh.receiveShadow=true;
    mesh.bind(skeleton,new THREE.Matrix4());
    (['shaft','tape','blade'].includes(name)?equipment:player).add(mesh);
  }
  const width=opt.build==='enforcer'?1.12:opt.build==='slim' ? .91 : 1;
  player.scale.set(flip?-width:width,opt.height||1,width);
  player.userData.rigged=true;
  player.userData.stick=equipment;
  const joints=skeleton.bones.map(b=>({b,pos:b.position.clone(),rot:b.quaternion.clone()}));
  const grips=['glove.R','glove.L','stick'].map(n=>player.getObjectByName(n));
  rigs.set(player,{bones,skeleton,flip,joints,grips,phase:((Number(info.num)||0)*.137)%1,mode:null,time:0});
  posePlayer(player,0,'Ready');
  return true;
}

// Three r128's clone shares the original skeleton. Bind the mirrored kit to
// its own reflected bones, or the mirror would draw over the real player.
export function bindReflection(copy) {
  if(!copy.userData.rigged)return;
  const {skin,nodes,inverses}=asset;
  const skeleton=new THREE.Skeleton(skin.joints.map(i=>copy.getObjectByName(nodes[i].name)),inverses);
  copy.traverse(o=>{if(o.isSkinnedMesh)o.bind(skeleton,new THREE.Matrix4());});
}

export function releasePlayer(player,mirror=false){
  if(!player.userData.rigged)return;
  let skeleton;
  player.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    if(!mirror)o.material.map?.dispose();
    o.material.dispose();
    skeleton=o.skeleton;
  });
  skeleton?.dispose();
  rigs.delete(player);
}

const v=new THREE.Vector3(),q=new THREE.Quaternion(),q2=new THREE.Quaternion();
function sample(rig,mode,phase,blend,upper=false){
  const clip=asset.clips[mode], frame=phase*clip.frames, i=Math.floor(frame), k=frame-i;
  for(const {index,rot,samples} of clip.tracks){
    const b=rig.bones[index];
    if(upper && /^(root|hips|thigh|shin|skate)/.test(b.name))continue;
    if(rot){
      q.fromArray(samples,i*4);
      if(k) q.slerp(q2.fromArray(samples,(i+1)*4),k);
      b.quaternion.slerp(q,blend);
    }else{
      const j=i*3;
      v.fromArray(samples,j);
      if(k){
        v.x+=(samples[j+3]-v.x)*k; v.y+=(samples[j+4]-v.y)*k; v.z+=(samples[j+5]-v.z)*k;
      }
      b.position.lerp(v,blend);
    }
  }
}

export function posePlayer(p,dt,mode,speed=0,action=null,actionPhase=0){
  const rig=rigs.get(p);
  if(!rig)return;
  rig.time+=dt;
  const moving=['Stride','Reverse','CrossLeft','CrossRight'].includes(mode);
  if(moving)rig.phase=(rig.phase+dt*Math.min(1.66,.62+speed*.13)*(mode==='Reverse' ? .84 : 1))%1;
  const phase=moving?rig.phase:(rig.time/asset.clips[mode].length)%1;
  const transition=mode!==rig.mode || action!==rig.action;
  rig.action=action;
  if(transition){rig.fade=dt>0 ? .125 : 0;rig.mode=mode;}
  const blend=dt>0 && rig.fade>0?1-Math.exp(-dt*25):1;
  rig.fade=Math.max(0,rig.fade-dt);
  if(blend<1) for(const j of rig.joints){j.pos.copy(j.b.position);j.rot.copy(j.b.quaternion);}
  sample(rig,mode,phase,1);
  if(action) sample(rig,action,actionPhase,1,true);
  if(blend<1) for(const j of rig.joints){
    j.b.position.lerp(j.pos,1-blend);
    j.b.quaternion.slerp(j.rot,1-blend);
  }
  if((action||blend<1) && mode!=='Guard') fitGrip(rig);
  p.userData.motion=mode;
  p.userData.overlay=action;
  p.userData.phase=phase;
  p.userData.actionPhase=actionPhase;
}

// After mixing upper-body actions with a moving pelvis, solve the shaft
// from both hands in armature space. This also works on mirrored shooters.
const top=new THREE.Vector3(), direction=new THREE.Vector3(), axis=new THREE.Vector3();
function inRig(b,out){
  out.copy(b.position);
  for(let a=b.parent;a.parent.isBone;a=a.parent) out.applyQuaternion(a.quaternion).add(a.position);
}
function fitGrip(rig){
  const [high,low,stick]=rig.grips;
  inRig(high,top); inRig(low,direction);
  direction.subVectors(top,direction).normalize();
  axis.set(0,1,0).applyQuaternion(stick.quaternion);
  stick.quaternion.premultiply(q.setFromUnitVectors(axis,direction));
  stick.position.copy(top).addScaledVector(direction,-1.425);
}

export function skate(p,dt,speed,flags={}) {
  const rig=rigs.get(p);
  if(!rig)return;
  const turn=-(flags.lean||0)*(rig.flip?-1:1);
  const mode=flags.stop?'Brake':speed<.45?'Ready':flags.back?'Reverse':
    Math.abs(turn)>.12&&speed>3?(turn>0?'CrossLeft':'CrossRight'):'Stride';
  const action=flags.charge?'Windup':flags.shot?'Release':flags.poke?'Reach':(flags.deke>0||flags.backhand)?'Handle':flags.check?'Check':null;
  const phase=flags.deke>0 ? Math.min(1,Math.max(0,1-flags.deke/.35)) : flags.backhand ? .75 : 0;
  posePlayer(p,dt,mode,speed,action,action==='Handle'?phase:0);
}

export function replayPose(p,mode,phase,action,actionPhase=0){
  const rig=rigs.get(p);
  if(!rig||!asset.clips[mode])return;
  sample(rig,mode,phase,1);
  if(action && asset.clips[action]){
    sample(rig,action,actionPhase,1,true);
    fitGrip(rig);
  }
}



