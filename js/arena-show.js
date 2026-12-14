// One set of fixtures per rink. Only uniforms and transforms move during play.
const canvas = (w,h) => {
  const el = document.createElement('canvas');
  el.width=w; el.height=h;
  return el.getContext('2d');
};

// Each row of lights projects a soft reflection across the painted ice. Slide
// the reflection with the eye point, leaving the lines and skate wear below it.
export function lightIce(material) {
  const strength = { value:1 };
  material.onBeforeCompile = shader => {
    shader.uniforms.house = strength;
    shader.fragmentShader = 'uniform float house;\n' + shader.fragmentShader.replace(
      '#include <tonemapping_fragment>', `
        vec2 rink = (vUv - .5) * vec2(39.6,-19.8);
        vec2 edge = vec2(19.8,9.9) - abs(rink);
        float bounce = smoothstep(.0,1.8,min(edge.x,edge.y));
        vec2 lamp = rink - cameraPosition.xz * vec2(.11,.054);
        lamp.x = mod(lamp.x+3.4,6.8)-3.4;
        lamp.y = abs(lamp.y)-7.4;
        vec2 d = lamp * vec2(1.04,.82);
        float bloom = exp(-.46*dot(d,d));
        vec2 lens = vec2(abs(lamp.x)-.25,abs(lamp.y)-.27);
        float core = exp(-16.*dot(lens,lens));
        float grain = fract(52.982 * fract(dot(rink,vec2(3.741,5.931))));
        gl_FragColor.rgb *= (.68+.32*bounce) * (.969+.047*grain);
        gl_FragColor.rgb += house * vec3(.87,.94,1.) * (bloom*.48 + core*.78);
        #include <tonemapping_fragment>
      `);
  };
  return strength;
}

// Draw a small atlas once. Red stores shirt coverage and green stores the
// grayscale highlights, so changing teams doesn't regenerate the artwork.
export function audienceMaterial() {
  const c=canvas(8*96,96);
  for(let i=0;i<8;i++) {
    c.save(); c.translate(48+96*i,0);
    const oval=(x,y,w,h,color)=>{
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,2*Math.PI); c.fill();
    };
    const jersey=c.createLinearGradient(0,33,0,94);
    jersey.addColorStop(0,'#ff2900'); jersey.addColorStop(.48,'#c20a00'); jersey.addColorStop(1,'#270400');
    oval(0,89,22,54,jersey);
    for(const sign of [-1,1]){
      c.save(); c.translate(sign*18,44); c.rotate(-sign*(i===4||i===7?2.72:.18));
      oval(0,18,8,26,'#bb1000'); c.fillStyle='#004400'; c.fillRect(-7,16,14,4);
      oval(0,43,6,7,'#004866'); c.restore();
    }
    oval(0,35,9,7,'#001423');
    oval(0,22,11,14,'#003443');
    oval(i%2?2:-2,24,9,11,i%3?'#006c91':'#004454');
    oval(0,15,12,7,i%2?'#971000':'#001720');
    if(i%2) oval(3,18,12,2,'#560900');
    if(i%3) { oval(0,59,8,9,'#005300'); oval(0,58,6,6,'#ad0700'); }
    c.restore();
  }
  return new THREE.ShaderMaterial({
    vertexColors:true,
    uniforms:{fans:{value:new THREE.CanvasTexture(c.canvas)},house:{value:1},heightPx:{value:720},accent:{value:new THREE.Color()}},
    vertexShader:`
      uniform float heightPx;
      varying vec3 shirt;
      varying float cell;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float seed=fract(sin(dot(position.xz,vec2(19.76,55.3)))*1087.21);
        gl_PointSize=clamp(heightPx*projectionMatrix[1][1]*(.53+.13*seed)/max(.1,-p.z),1.,160.);
        cell=floor(seed*8.);
        shirt=color*(.61+seed*.39);
      }`,
    fragmentShader:`
      uniform sampler2D fans;
      uniform float house;
      uniform vec3 accent;
      varying vec3 shirt;
      varying float cell;
      void main(){
        vec4 person=texture2D(fans,vec2((cell+gl_PointCoord.x)/8.,1.-gl_PointCoord.y));
        if(person.a < .48) discard;
        vec3 ink=shirt*person.r+person.g*vec3(1.,.98,.94)+person.b*vec3(.36,.05,-.14);
        gl_FragColor=vec4(ink*mix(.21+.58*accent,vec3(.87),house),1.);
      }`
  });
}

export function buildBowl(e) {
  // Fade the shaft at its edges and where it meets the ice.
  for(const {cone} of e.beams) {
    cone.material.onBeforeCompile=shader=>{
      const vary='varying float beamFade;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        float facing = abs(dot(normalize(normalMatrix*normal),normalize(mvPosition.xyz)));
        beamFade = smoothstep(.0,.54,uv.y) * smoothstep(.05,.79,facing);
      `);
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <tonemapping_fragment>', `
        gl_FragColor.a *= beamFade;
        #include <tonemapping_fragment>
      `);
    };
  }
  const ribbon=canvas(2048,96);
  const display=new THREE.CanvasTexture(ribbon.canvas);
  const panel=new THREE.MeshBasicMaterial({map:display,toneMapped:false});
  const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.032,1.25,.032),
    new THREE.MeshStandardMaterial({color:0x758696,roughness:.38,metalness:.35}),60);
  let n=0;
  for(const s of [-1,1]) {
    for(let i=-10;i<=10;i++) posts.setMatrixAt(n++,new THREE.Matrix4().makeTranslation(i*1.975,1.55,s*9.88));
    for(let i=-4;i<=4;i++) posts.setMatrixAt(n++,new THREE.Matrix4().makeTranslation(s*19.78,1.55,i*1.975));
    // Faces point into the rink, so the near side never covers play.
    for(const [length,x,z,yaw] of [[60,0,s*21.45,s<0?0:Math.PI],[42,s*31.4,0,-s*Math.PI/2]]) {
      for(const y of [8.23,10.87]){
        const board=new THREE.Mesh(new THREE.PlaneGeometry(length,1.06),panel);
        board.rotation.y=yaw; board.position.set(x,y,z); e.scene.add(board);
      }
    }
  }
  e.scene.add(posts);
  e.drawRibbon=(home,goal=false)=>{
    const c=ribbon;
    c.fillStyle=goal?'#c91230':home.c; c.fillRect(0,0,2048,96);
    c.fillStyle='#fff'; c.fillRect(0,0,2048,3); c.fillRect(0,93,2048,3);
    c.textAlign='center'; c.textBaseline='middle'; c.font='italic 900 66px "Saira Condensed",Arial,sans-serif';
    c.fillStyle=new THREE.Color(goal?'#c91230':home.c).getHSL({}).l>.65?'#091426':'#f6fbff';
    for(let i=0;i<5;i++) {
      const x=i*410;
      c.fillText(goal?'GOAL!':home.name.toUpperCase(),x+204,51,306);
      for(let j=0;j<3;j++) {
        const x0=x+12*j;
        c.beginPath(); c.moveTo(x0,18); c.lineTo(x0+15,48); c.lineTo(x0,78);
        c.lineTo(x0+7,78); c.lineTo(x0+22,48); c.lineTo(x0+7,18); c.fill();
      }
    }
    display.needsUpdate=true;
    e.goalRibbon=goal;
  };
  const c=canvas(96,96), grad=c.createRadialGradient(48,48,1,48,48,47);
  grad.addColorStop(0,'rgba(6,18,34,.55)'); grad.addColorStop(.4,'rgba(12,23,34,.26)'); grad.addColorStop(1,'rgba(7,24,38,0)');
  c.fillStyle=grad; c.fillRect(0,0,96,96);
  e.contacts=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.95,1.23).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c.canvas),transparent:true,depthWrite:false,toneMapped:false}),32);
  e.contacts.count=0; e.contacts.frustumCulled=false; e.scene.add(e.contacts);
}

const transform=new THREE.Matrix4();
export function updateBowl(e,g,home,quiet=false) {
  const goal=g.goalTimer>0 && !g.replayMode;
  if(e.goalRibbon!==goal) e.drawRibbon(home,goal);
  if(!g.pregame) {
    // A steady goal wash leaves the puck and the replay readable.
    e.iceWash.intensity=goal && !quiet ? 1.3 : 0;
    if(goal) e.iceWash.color.set(0xff2035);
  }
  e.jumbo.visible=!!g.pregame && g.pregame.t<11;
  e.crowdPoints.material.uniforms.heightPx.value=e.renderer.domElement.height;
  let count=0;
  for(const group of [g.players,g.refs]) for(const player of group) {
    if(!player.visible || count>=32) continue;
    const p=player.position;
    e.contacts.setMatrixAt(count++,transform.makeTranslation(p.x,.013,p.z));
  }
  e.contacts.count=count;
  e.contacts.instanceMatrix.needsUpdate=true;
}

const down=new THREE.Vector3(0,-1,0), delta=new THREE.Vector3(), white=new THREE.Color(0xffffff);
export function houseLights(e,pg,state,H,A) {
  if(!e) return;
  const t=pg?.t||0, quiet=state.reduceFlash || state.quality==='low';
  const up=pg ? THREE.MathUtils.smoothstep(t,9.5,12.9) : 1;
  const show=(1-up)*(quiet ? .28 : 1);
  e.house.value=1-show;
  e.hemi.intensity=1.03-.81*show;
  e.mainLight.intensity=1.04-.85*show;
  e.rimLight.intensity=.63-.15*show;
  const fans=e.crowdPoints.material.uniforms;
  fans.house.value=1-show;
  fans.accent.value.set(t>=3 && t<6?A.c:H.c);
  e.iceWash.color.copy(fans.accent.value);
  e.iceWash.intensity=show*1.6;
  e.entranceLights.forEach((light,i)=>{
    const {cone}=e.beams[i];
    light.intensity=0; cone.visible=false;
    if(!show || quiet) return;
    const side=i%2?1:-1, phase=t*.85+i*1.4;
    const focus=t<3?Math.sin(phase)*12:t<6?3.3:t<9?-3.3:-16;
    light.target.position.set(focus+side*3*Math.sin(phase),0,Math.cos(phase)*5.1);
    light.angle=.22; light.penumbra=.76;
    light.color.set(i>=4?0xffffff:i%2?A.c:H.c).lerp(white,.09);
    light.intensity=show*(i>=4?4.1:7.7);
    delta.subVectors(light.target.position,light.position);
    cone.visible=true; cone.position.copy(light.position);
    cone.scale.y=delta.length()/14;
    cone.quaternion.setFromUnitVectors(down,delta.normalize());
    cone.material.color.copy(light.color);
    cone.material.opacity=show*(i>=4 ? .078 : .17);
  });
}
