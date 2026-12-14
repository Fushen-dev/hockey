// The machine faces local +X. Use a separate camera to preserve the match view.
function machine(){
  const root=new THREE.Group();
  root.name='Ice crew';
  const dark=0x101929, blue=0x0652ad, white=0xeaf4ff, rubber=0x131820, gold=0xffa52c;
  const parts=[];
  function mesh(geo,color,x,y,z,glow=false){
    const mat=glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.38,metalness:.21});
    const o=new THREE.Mesh(geo,mat);
    o.position.set(x,y,z);o.castShadow=true;root.add(o);return o;
  }
  const box=(c,w,h,d,...args)=>mesh(new THREE.BoxGeometry(w,h,d),c,...args);
  const drum=(c,r,d,x,y,z)=>mesh(new THREE.CylinderGeometry(r,r,d,32),c,x,y,z);
  box(dark,3.15,.46,1.48,0,.49,0);
  box(white,2.42,1.04,1.58,.39,1.18,0);
  box(blue,2.46,.1,1.62,.39,1.72,0);
  box(blue,3.1,.19,1.57,.04,.68,0);
  box(rubber,.15,.19,1.62,1.61,.47,0);
  box(dark,.06,.46,.88,1.61,1,0);
  for(let i=0;i<5;i++)box(white,.04,.022,.79,1.65,.85+.075*i,0);
  const cv=document.createElement('canvas');cv.width=768;cv.height=256;
  const c=cv.getContext('2d');c.fillStyle='#064480';c.fillRect(0,0,768,256);
  c.fillStyle='#74efff';c.fillRect(0,234,768,22);
  c.fillStyle='white';c.font='italic 1000 140px Arial';c.textAlign='center';c.fillText('CHEL 27',384,165);
  const texture=new THREE.CanvasTexture(cv);
  for(const side of [-1,1]){
    const panel=mesh(new THREE.PlaneGeometry(2.29,.76),0xffffff,.39,1.26,side*.797);
    panel.rotation.y=side<0?Math.PI:0;panel.material.map=texture;
    box(0xe0feff,.08,.18,.25,1.6,1.34,.59*side,true);
    box(gold,.1,.11,.16,-1.54,.66,.63*side,true);
    for(const x of [-1.03,1.02]){
      const tire=drum(rubber,.364,.27,x,.37,.728*side);
      tire.rotation.x=Math.PI/2;
      const hub=drum(white,.205,.29,x,.37,.73*side);hub.rotation.x=Math.PI/2;
      const cap=drum(blue,.115,.3,x,.37,.73*side);cap.rotation.x=Math.PI/2;
      parts.push(cap);
      const lug=box(dark,.15,.036,.026,0,0,0);
      cap.add(lug);lug.position.set(0,side*.158,0);
    }
    box(dark,.08,.09,.09,-1.6,.38,side*.47).scale.x=10;
  }
  box(blue,.57,.24,1.91,-1.98,.166,0);
  box(rubber,.16,.07,1.95,-2.22,.05,0);
  box(dark,.45,.19,.53,-1.19,.91,0);
  box(dark,.13,.55,.56,-1.46,1.17,0);
  // Seated driver, controls, roof and warning beacon.
  box(blue,.39,.6,.49,-1.18,1.31,0);
  mesh(new THREE.SphereGeometry(.177,20,14),0xbb825b,-1.13,1.78,0);
  drum(dark,.191,.12,-1.13,1.89,0);
  box(dark,.24,.035,.29,-.985,1.84,0);
  for(const s of [-1,1]){
    box(blue,.5,.15,.14,-.985,1.39,s*.244).rotation.z=-.29;
    box(dark,.58,.19,.18,-1,1.03,s*.14);
    box(dark,.055,1.45,.055,-1.52,1.45,s*.61);
    box(dark,.05,.56,.05,-.6,1.97,s*.61);
  }
  box(white,1.27,.085,1.46,-1.05,2.22,0);
  const beacon=drum(gold,.108,.136,-1.14,2.33,0);
  const shadow=mesh(new THREE.CircleGeometry(1,40),0x0c2451,-.2,.026,0,true);
  shadow.scale.set(2.2,1.04,1);shadow.rotation.x=-Math.PI/2;
  Object.assign(shadow.material,{transparent:true,opacity:.18,depthWrite:false});
  return {root,parts,beacon,texture};
}

export function iceCrew(engine,g,steady){
  const {root,parts,beacon,texture}=machine();
  const cam=engine.camera.clone();
  const hidden=engine.scene.children.filter(o=>o.visible && (o===engine.contacts||o.userData.gameObject||g.players.includes(o)||g.refs.includes(o)||o===g.puck));
  hidden.forEach(o=>o.visible=false);
  engine.scene.add(root);
  const path=new THREE.CatmullRomCurve3([[-13,6],[10,6],[14,5],[15,0],[14,-5],[9,-6],[-11,-6],[-14,-5],[-15,0],[-14,5]].map(([x,z])=>new THREE.Vector3(x,0,z)),true);
  let time=0;
  return {
    camera(dt){
      time+=dt;
      const f=(.105+time/31)%1, p=path.getPointAt(f), v=path.getTangentAt(f);
      root.position.copy(p);root.rotation.y=-Math.atan2(v.z,v.x);
      for(const wheel of parts)wheel.rotation.y=-time*7;
      beacon.material.emissive.setHex(0xff7800);beacon.material.emissiveIntensity=steady ? .6:.65+.35*Math.sin(time*5);
      const shot=steady?0:Math.floor(time/6)%3;
      const offset=[6.9,8.8,7.6][shot],lead=[1.6,-2.6,.3][shot];
      cam.position.set(p.x+v.z*offset+v.x*lead,[1.8,5.8,2.55][shot],p.z-v.x*offset+v.z*lead);
      cam.lookAt(p.x,1,p.z);
      if(engine.camera.aspect>1.25)cam.translateX(offset*.305);
      cam.aspect=engine.camera.aspect;cam.fov=cam.aspect<1?77:cam.aspect<1.6?53:44;cam.updateProjectionMatrix();
      return cam;
    },
    end(){
      hidden.forEach(o=>o.visible=true);engine.scene.remove(root);
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
      texture.dispose();
    }
  };
}
