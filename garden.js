"use strict";

function startGarden() {
const T = window.WildbloomThree;
const canvas = document.querySelector("#garden");
const intro = document.querySelector("#intro");
const heading = document.querySelector("#heading");
const needle = document.querySelector("#needle");
const time = document.querySelector("#time");
const clock = document.querySelector("#clock");
const soundscape = window.createGardenAudio(document.querySelector("#sound"),document.querySelector("#volume"),document.querySelector("#volume-value"));
const TAU = Math.PI * 2;
const start = { x: 0, z: -17, yaw: .10, pitch: -.11 };
const player = { ...start, vx: 0, vz: 0, vy: 0, feet: 0 };
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
const touchLayout=window.matchMedia("(any-pointer:coarse), (max-width:640px)");
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const world = new T.Scene();
const updateWildlife=window.createGardenWildlife(T,world);
let wildlifeDaylight=.8;
const view = new T.PerspectiveCamera(61, 1, .05, 150);
view.rotation.order = "YXZ";
const obstacles = [];
const benches = [];
let seated = null;
let thirdPerson = false;
let orbitYaw = 0;
let orbitTilt = .25;
const pond = { x:7, z:2.4, rx:4.46, rz:3.41, level:-.10 };
const pondRadius=(x,z)=>Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
const bedHeight=(x,z)=>-.98*(1-T.MathUtils.smoothstep(pondRadius(x,z),.32,1));
const flowers = [];
let seed = 9193;
const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296);
const range = (a,b) => a+(b-a)*random();
const pick = items => items[Math.floor(random()*items.length)];
const material = (color, extra={}) => new T.MeshStandardMaterial({ color, ...extra });


function mesh(geometry, mat, parent=world) {
  const object = new T.Mesh(geometry, mat);
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function texture(colors, repeat, size=256) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  const ctx = image.getContext("2d");
  ctx.fillStyle = colors[0];
  ctx.fillRect(0,0,size,size);
  for (let i=0;i<12500;i++) {
    ctx.fillStyle = pick(colors);
    ctx.globalAlpha = range(.15,.76);
    ctx.beginPath();
    ctx.ellipse(range(0,size),range(0,size),range(.3,3.5),range(.3,1.9),range(0,TAU),0,TAU);
    ctx.fill();
  }
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeat,repeat);
  map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}

const lawn = texture(["#566a38","#87934a","#384b27","#6e7739","#a3a35a"],36);
const gravel = texture(["#a69475","#d0bd99","#81725d","#bb9f80","#ded1ae"],16);
const soil = texture(["#4c3828","#765238","#372b20","#8d6947"],5);
const ground = mesh(new T.PlaneGeometry(155,155),material("#fff",{map:lawn,bumpMap:lawn,bumpScale:.09}));
ground.rotation.x = -Math.PI/2;
ground.material.onBeforeCompile=shader=>{
  shader.vertexShader="varying vec2 gardenXZ;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\ngardenXZ=(modelMatrix*vec4(position,1.)).xz;");
  shader.fragmentShader="varying vec2 gardenXZ;\n"+shader.fragmentShader.replace("#include <clipping_planes_fragment>",
    "#include <clipping_planes_fragment>\nif(length((gardenXZ-vec2(7.,-2.4))/vec2(4.46,3.41))<1.) discard;");
};
const pathMaterial = material("#fff",{map:gravel,bumpMap:gravel,bumpScale:.075});

function area(x,z,rx,rz,y,mat) {
  const object = mesh(new T.CircleGeometry(1,72),mat);
  object.rotation.x = -Math.PI/2;
  object.scale.set(rx,rz,1);
  object.position.set(x,y,-z);
  return object;
}

function trail(points, width) {
  const curve = new T.CatmullRomCurve3(points.map(([x,z]) => new T.Vector3(x,.014,-z)));
  const vertices=[], uv=[], indices=[];
  const length=curve.getLength();
  for(let i=0;i<=100;i++) {
    const t=i/100, point=curve.getPointAt(t), tangent=curve.getTangentAt(t);
    const w=width*(1+.05*Math.sin(t*26));
    for(const side of [-1,1]) {
      vertices.push(point.x+tangent.z*w*side,point.y,point.z-tangent.x*w*side);
      uv.push((side+1)*.10,t*length*.055);
    }
    if(i) {
      const k=i*2;
      indices.push(k-2,k,k-1,k-1,k,k+1);
    }
  }
  const strip=new T.BufferGeometry();
  strip.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  strip.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  strip.setIndex(indices);
  strip.computeVertexNormals();
  pathMaterial.side=T.DoubleSide;
  mesh(strip,pathMaterial);
}
trail([[0,-25],[0,-16],[.18,-7],[-.6,1],[0,9],[.6,17]],1.42);
trail([[-16,-4],[-10,-5.5],[0,-5],[8,-5.5],[13,-3],[13,4],[11.5,10],[0,10],[-10,10.8],[-13,5],[-16,-4]],1.14);

function surface(across, along, sample) {
  const p=[], c=[], indices=[];
  for(let i=0;i<=along;i++) for(let j=0;j<=across;j++) {
    const [x,y,z,color]=sample(i/along,j/across*2-1);
    p.push(x,y,z); c.push(color.r,color.g,color.b);
    if(i && j) {
      const k=i*(across+1)+j;
      indices.push(k-across-2,k-1,k,k-across-2,k,k-across-1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(c,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function branch(parent, points, radius, mat) {
  const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const object=mesh(new T.TubeGeometry(curve,10,radius,6),mat,parent);
  return object;
}

const stalk = material("#46632c");
const petalMaterial=material("#fff",{vertexColors:true,side:T.DoubleSide,roughness:.62,emissive:"#51201d",emissiveIntensity:.13});
const leafMaterial=material("#fff",{vertexColors:true,side:T.DoubleSide,roughness:.53});
const antherMat=material("#d58b29");
const pollenGeometry=new T.SphereGeometry(.025,7,5);
const palette=[
  ["#fbe39c","#b8174d","#ff9eb0"],
  ["#ffdc99","#e85071","#ffe3de"],
  ["#eac569","#dc8b20","#fff0b0"],
  ["#e5ab96","#803f99","#e6b8e7"]
];
const petals=palette.map(([base,body,edge])=>{
  const throat=new T.Color(base), mid=new T.Color(body), rim=new T.Color(edge);
  return surface(10,17,(t,s)=>{
    const width=.215*Math.pow(Math.sin(Math.PI*t),.78);
    const vein=Math.pow(1-Math.abs(s),7)*Math.sin(t*15)*.10;
    const color=throat.clone().lerp(mid,Math.min(1,t*3.5)).lerp(rim,Math.pow(Math.abs(s),4)*.72+Math.max(0,t-.72));
    color.multiplyScalar(1+vein+(random()-.5)*.06);
    if(t>.16 && t<.65 && random()<.09) color.multiplyScalar(.55);
    return [s*width,.32*Math.sin(t*Math.PI*.95)-.24*t*t+Math.abs(s)**2*.105*Math.sin(t*Math.PI),.69*t,color];
  });
});
const leaf = surface(5,10,(t,s)=>{
  const color=new T.Color("#476e2e").lerp(new T.Color("#8fae50"),(1-Math.abs(s))*.36);
  return [s*.066*Math.sin(t*Math.PI),.22*Math.sin(t*2.0)-Math.abs(s)*.029,.49*t,color];
});
function lily(x,z,size,type) {
  const group=new T.Group();
  world.add(group);
  group.position.set(x,.025,-z);
  group.scale.setScalar(size);
  const bearing=range(0,TAU);
  group.rotation.y=bearing;
  branch(group,[[0,0,0],[.013,.42,.047],[.069,.78,.055],[.105,1,.035]],.014,stalk);
  for(let i=0;i<4;i++) {
    const blade=mesh(leaf,leafMaterial,group);
    blade.position.set(i*.017,.18+i*.17,.038);
    blade.rotation.y=i*2.38;
    blade.scale.setScalar(range(.65,1.02));
  }
  const bloom=new T.Group();
  group.add(bloom);
  bloom.position.set(.105,1,.035);
  bloom.rotation.x=range(.25,1.02);
  for(let i=0;i<6;i++) {
    const radial=new T.Group();
    radial.rotation.y=i*TAU/6;
    bloom.add(radial);
    const petal=mesh(petals[type],petalMaterial,radial);
    petal.scale.setScalar(i%2?.90:1.02);
    petal.rotation.x=range(-.09,.11);
    const tip=[0,.31,range(.17,.27)];
    branch(radial,[[0,0,0],[.009,.19,.083],tip],.008,antherMat);
    const pollen=mesh(pollenGeometry,antherMat,radial);
    pollen.position.set(...tip);
    pollen.scale.set(.63,.53,1.35);
  }
  flowers.push({group,bearing,phase:range(0,TAU)});
}

const dirt=material("#fff",{map:soil,bumpMap:soil,bumpScale:.08});
function bed(x,z,rx,rz,type,count) {
  area(x,z,rx,rz,.018,dirt);
  for(let i=0;i<count;i++) {
    const a=range(0,TAU), r=Math.sqrt(random())*.92;
    lily(x+Math.cos(a)*rx*r,z+Math.sin(a)*rz*r,range(.53,1.02),random()<.87?type:Math.floor(random()*4));
  }
}
bed(3.65,-12,1.92,4,0,27);
bed(-3.7,-12.4,1.82,3.93,1,23);
bed(7.7,-10.8,1.75,3.3,2,21);
bed(-7.6,-10.2,1.56,2.92,3,18);
bed(-6,2.6,3.45,2.85,3,30);
bed(7.1,14.4,3.7,2,0,24);
bed(-7.3,14.3,3.6,2.2,2,22);

const barkMap=texture(["#554334","#332c22","#7c644b","#7d7055"],4);
const bark=material("#a18e72",{map:barkMap,bumpMap:barkMap,bumpScale:.16});
const blossomCards=[];
function tree(x,z,size,lean=0) {
  obstacles.push({x,z,r:size*.32});
  const group=new T.Group();
  world.add(group);
  group.position.set(x,0,-z);
  group.scale.setScalar(size);
  const barkPositions=[], barkUVs=[], barkIndices=[];
  function limb(points,base,tip) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo=new T.TubeGeometry(curve,12,1,9);
    const positions=geo.attributes.position;
    const center=new T.Vector3();
    for(let i=0;i<=12;i++) {
      const t=i/12;
      curve.getPointAt(t,center);
      const radius=T.MathUtils.lerp(base,tip,t);
      for(let j=0;j<=9;j++) {
        const k=i*10+j;
        positions.setXYZ(k,center.x+(positions.getX(k)-center.x)*radius,
          center.y+(positions.getY(k)-center.y)*radius,center.z+(positions.getZ(k)-center.z)*radius);
      }
    }
    const offset=barkPositions.length/3;
    for(const component of positions.array) barkPositions.push(component);
    for(const component of geo.attributes.uv.array) barkUVs.push(component);
    for(const index of geo.index.array) barkIndices.push(index+offset);
    geo.dispose();
  }
  limb([[0,-.08,0],[lean*.31,1.23,.15],[lean*.8,2.41,.18],[lean,3.92,.35]],.40,.048);
  for(let i=0;i<9;i++) {
    const angle=i*2.399+range(-.24,.24), dx=Math.cos(angle), dz=Math.sin(angle);
    const h=1.75+i*.22, spread=range(1.55,2.75)-(i>6?.42:0);
    const from=[lean*h/4,h,.13], mid=[from[0]+dx*spread*.49,h+.28,dz*spread*.49];
    const end=[from[0]+dx*spread,h+range(.46,1.18),dz*spread];
    limb([from,mid,end],range(.095,.18),.017);
    for(let j=0;j<4;j++) {
      const t=.43+j*.17;
      const root=mid.map((v,k)=>T.MathUtils.lerp(v,end[k],t));
      const twig=angle+range(-1.6,1.6), reach=range(.38,.92);
      const tip=[root[0]+Math.cos(twig)*reach,root[1]+range(.28,.80),root[2]+Math.sin(twig)*reach];
      limb([root,root.map((v,k)=>T.MathUtils.lerp(v,tip[k],.58)),tip],.035,.004);
      for(let k=0;k<3;k++) {
        const a=k*Math.PI/3+range(-.22,.22);
        blossomCards.push({x:x+(tip[0]+range(-.26,.26))*size,y:(tip[1]+range(-.16,.22))*size,
          z:-z+(tip[2]+range(-.26,.26))*size,w:range(.88,1.8)*size,a,roll:range(-.56,.56)});
      }
    }
  }
  const trunkGeometry=new T.BufferGeometry();
  trunkGeometry.setAttribute("position",new T.Float32BufferAttribute(barkPositions,3));
  trunkGeometry.setAttribute("uv",new T.Float32BufferAttribute(barkUVs,2));
  trunkGeometry.setIndex(barkIndices);
  trunkGeometry.computeVertexNormals();
  mesh(trunkGeometry,bark,group).castShadow=true;
}
for(let i=0;i<22;i++) {
  const angle=i*TAU/22;
  tree(Math.cos(angle)*range(17,23),Math.sin(angle)*range(23,28),range(.87,1.27),range(-.72,.72));
}
tree(5.8,-9.0,1.46,-1.32);
tree(-6.1,-4.1,1.31,.95);
tree(11.1,4.0,1.32,-.93);
tree(-10,5.2,1.24,.70);
const dummy=new T.Object3D();
const blossomMap=new T.TextureLoader().load(window.WildbloomBlossomTexture);
blossomMap.colorSpace=T.SRGBColorSpace;
blossomMap.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
const bloomCards=new T.InstancedMesh(new T.PlaneGeometry(1,1),
  material("#fff3f2",{map:blossomMap,emissiveMap:blossomMap,emissive:"#ab5873",emissiveIntensity:0,alphaTest:.38,side:T.DoubleSide,roughness:.84}),blossomCards.length);
const blossomTint=new T.Color();
blossomCards.forEach((b,i)=>{
  dummy.position.set(b.x,b.y,b.z);
  dummy.rotation.set(b.roll,b.a,b.roll*.7);
  dummy.scale.set(b.w,b.w*.84,1);
  dummy.updateMatrix();
  bloomCards.setMatrixAt(i,dummy.matrix);
  blossomTint.setHSL(range(.965,1.025)%1,range(.20,.52),range(.68,.92));
  bloomCards.setColorAt(i,blossomTint);
});
bloomCards.receiveShadow=true;
bloomCards.castShadow=true;
world.add(bloomCards);

const tulipPlants=[];
const tulipLeaves=[];
const tulipStems=[];
const tulipFlowers=[[],[],[]];
const tulipCup=surface(6,8,(t,s)=>{
  const color=new T.Color("#b62932").lerp(new T.Color("#fff0bc"),.09+.33*t+.11*Math.abs(s));
  const theta=s*.59;
  const r=.032+.104*Math.sin(t*1.92);
  const top=t*.235+(1-s*s)*.038*t**4;
  return [Math.sin(theta)*r,top,Math.cos(theta)*r,color];
});
const tulipTints=["#f84b35","#ff82b0","#f3c247"].map(c=>new T.Color(c));
const tulipPetalMat=material("#ffffff",{side:T.DoubleSide,roughness:.62,emissive:"#420f10",emissiveIntensity:.12});
const stemCylinder=new T.CylinderGeometry(.010,.013,1,5);
function tulips(type,count,cx,cz,rx,rz) {
  for(let i=0;i<count;i++) {
    const theta=range(0,TAU),radius=Math.sqrt(random())*.95;
    const x=cx+Math.cos(theta)*radius*rx,z=-cz+Math.sin(theta)*radius*rz;
    const h=range(.29,.64),a=range(0,TAU),size=range(.56,1.02);
    tulipPlants.push({x,z:-z,type,stem:tulipStems.length,leaf:tulipLeaves.length,petal:tulipFlowers[type].length});
    tulipStems.push({x,y:h*.5,z,a:0,sx:1,sy:h,sz:1,tilt:0});
    for(let leafIndex=0;leafIndex<2;leafIndex++) {
      tulipLeaves.push({x,y:h*(.22+leafIndex*.23),z,a:a+leafIndex*2.5,sx:.83,sy:1.04,sz:.78,tilt:0});
    }
    for(let petal=0;petal<6;petal++) {
      tulipFlowers[type].push({x,y:h+(petal%2)*.015,z,a:a+petal*TAU/6,sx:size,sy:size,sz:size,tilt:0});
    }
  }
}
const tulipSoil=material("#6b523b",{map:soil,bumpMap:soil,bumpScale:.06});
for(const [type,count,x,z,rx,rz] of [
  [0,175,3.45,-14.95,1.26,2.15],
  [1,180,-3.68,-14.72,1.27,2.32],
  [2,110,6.7,-7.52,2.12,.67],
  [0,180,-6.8,-2.85,2.65,.98],
  [1,190,7.21,13.5,2.65,1.2],
  [2,110,-6.3,13.03,2.40,.88]
]) {
  area(x,z,rx,rz,.022,tulipSoil);
  tulips(type,count,x,z,rx,rz);
}
function setPlantMatrix(set,index,part,x,z,visible) {
  dummy.position.set(x,part.y,-z);
  dummy.rotation.set(0,part.a,part.tilt);
  dummy.scale.set(part.sx,part.sy,part.sz).multiplyScalar(Number(visible));
  dummy.updateMatrix();
  set.setMatrixAt(index,dummy.matrix);
}
function plantInstances(parts,geo,mat,tint) {
  const set=new T.InstancedMesh(geo,mat,parts.length);
  parts.forEach((p,i)=>{
    setPlantMatrix(set,i,p,p.x,-p.z,true);
    if(tint) set.setColorAt(i,tint.clone().multiplyScalar(range(.60,1.20)));
  });
  set.receiveShadow=true;
  world.add(set);
  return set;
}
const stemsMesh=plantInstances(tulipStems,stemCylinder,stalk);
const leavesMesh=plantInstances(tulipLeaves,leaf,leafMaterial);
const petalsMeshes=tulipFlowers.map((parts,i)=>plantInstances(parts,tulipCup,tulipPetalMat,tulipTints[i]));

function moveTulip(plant,x,z,visible) {
  const sets=[
    [stemsMesh,tulipStems,plant.stem,1],
    [leavesMesh,tulipLeaves,plant.leaf,2],
    [petalsMeshes[plant.type],tulipFlowers[plant.type],plant.petal,6]
  ];
  for(const [set,parts,start,count] of sets) {
    for(let index=start;index<start+count;index++) setPlantMatrix(set,index,parts[index],x,z,visible);
    set.instanceMatrix.needsUpdate=true;
    if(visible) set.computeBoundingSphere();
  }
  Object.assign(plant,{x,z});
}

const grassMat=material("#fff",{vertexColors:true,side:T.DoubleSide});
const wind={value:0};
grassMat.onBeforeCompile=shader=>{
  shader.uniforms.windTime=wind;
  shader.vertexShader="uniform float windTime;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
    #include <begin_vertex>
    vec3 field=instanceMatrix[3].xyz;
    transformed.x+=position.y*position.y*sin(windTime*2.0+field.x*.7+field.z*.4)*1.8;
  `);
};
const bladeG=surface(2,5,(t,s)=>[
  s*.027*(1-t)+t*t*.069,.31*t,t*t*.042,
  new T.Color("#344b20").lerp(new T.Color("#b3bd63"),t*.84)
]);
const grass=new T.InstancedMesh(bladeG,grassMat,13500);
const grassTint=new T.Color();
let blades=0;
while(blades<grass.count) {
  const x=range(-24,24),z=range(-28,28);
  if ((x/22)**2+(z/26)**2>1 || Math.abs(x)<2.03 ||
      Math.abs(z+5.1)<1.9 || Math.abs(z-10.4)<1.85 ||
      (Math.abs(x-13)<2.05 && z>-5 && z<11) ||
      (Math.abs(x+13)<2.8 && z>-5 && z<11) ||
      ((x-7)/4.92)**2+((z-2.4)/3.95)**2<1) continue;
  dummy.position.set(x,.009,-z);
  dummy.rotation.set(0,range(0,TAU),range(-.34,.34));
  dummy.scale.set(range(.65,1.19),range(.36,1.26),1);
  dummy.updateMatrix();
  grass.setMatrixAt(blades,dummy.matrix);
  grassTint.setRGB(range(.64,.97),range(.72,.98),range(.57,.93));
  grass.setColorAt(blades++,grassTint);
}
grass.receiveShadow=true;
world.add(grass);
const bottomGeometry=new T.PlaneGeometry(pond.rx*2,pond.rz*2,80,64);
bottomGeometry.rotateX(-Math.PI/2);
const bottomPoints=bottomGeometry.attributes.position;
for(let i=0;i<bottomPoints.count;i++) {
  const x=bottomPoints.getX(i),z=bottomPoints.getZ(i);
  bottomPoints.setY(i,bedHeight(pond.x+x,pond.z-z)-.015);
}
bottomGeometry.computeVertexNormals();
const pondBottom=mesh(bottomGeometry,material("#74644b",{map:gravel,bumpMap:gravel,bumpScale:.06}));
pondBottom.position.set(pond.x,0,-pond.z);
const reflection=new T.WebGLRenderTarget(touchLayout.matches?280:400,touchLayout.matches?182:260);
const mirrorView=new T.PerspectiveCamera();
const reflectedVP=new T.Matrix4();
const mirrorClip=new T.Plane(new T.Vector3(0,1,0),-pond.level+.005);
const waterUniforms={
  flow:{value:0},daylight:{value:.8},eye:{value:new T.Vector3()},
  reflectionMap:{value:reflection.texture},reflectionVP:{value:reflectedVP},
  ripple:{value:new T.Vector4(0,0,-50,0)},sunDir:{value:new T.Vector3()}
};
const waterMaterial=new T.ShaderMaterial({
  transparent:true,
  uniforms:waterUniforms,
  vertexShader:`
    uniform mat4 reflectionVP;
    varying vec3 point;
    varying vec4 reflectedPoint;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      point=p.xyz;
      reflectedPoint=reflectionVP*p;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:`
    uniform float flow, daylight;
    uniform vec3 eye,sunDir;
    uniform vec4 ripple;
    uniform sampler2D reflectionMap;
    varying vec3 point;
    varying vec4 reflectedPoint;
    void main(){
      vec2 p=point.xz;
      float a=sin(dot(p,vec2(7.1,4.2))+flow*1.7);
      float b=cos(dot(p,vec2(3.5,-11.2))-flow*2.1);
      float c=sin(dot(p,vec2(21.,17.))+flow*1.8);
      vec2 offset=p-ripple.xy;
      float d=length(offset),age=flow-ripple.z;
      float wave=sin(d*19.-age*13.)*exp(-9.*abs(d-age*1.05))*exp(-age*1.6)*ripple.w;
      vec2 slope=vec2(a*.037+b*.026,b*.042+c*.015)+offset/max(d,.01)*wave*.19;
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      vec3 v=normalize(eye-point);
      float fresnel=.075+.925*pow(1.-max(0.,dot(n,v)),4.1);
      vec2 uv=reflectedPoint.xy/reflectedPoint.w*.5+.5+slope*.37;
      vec3 mirror=texture2D(reflectionMap,clamp(uv,.004,.996)).rgb;
      float edge=length((p-vec2(7.,-2.4))/vec2(4.46,3.41));
      float depth=1.-smoothstep(.20,1.,edge);
      float glint=pow(max(0.,dot(reflect(-sunDir,n),v)),130.)*.65*daylight;
      float caustic=pow(max(0.,sin(p.x*13.+a*1.8)*cos(p.y*18.+b*1.8)),5.)*.09*daylight;
      vec3 pool=mix(vec3(.12,.215,.11),vec3(.025,.145,.123),depth)*(.22+.78*daylight);
      gl_FragColor=vec4(mix(pool,mirror,fresnel)+glint+caustic,clamp(.27+depth*.43+fresnel*.58,0.,.98));
      #include <colorspace_fragment>
    }`
});
const water=area(pond.x,pond.z,pond.rx*.951,pond.rz*.951,pond.level,waterMaterial);
let lastReflection=-Infinity;
function updateReflection(now) {
  if(now-lastReflection<(touchLayout.matches?160:83)) return;
  lastReflection=now;
  mirrorView.projectionMatrix.copy(view.projectionMatrix);
  mirrorView.position.set(view.position.x,2*pond.level-view.position.y,view.position.z);
  mirrorView.rotation.set(-view.rotation.x,view.rotation.y,0,"YXZ");
  mirrorView.updateMatrixWorld();
  reflectedVP.multiplyMatrices(mirrorView.projectionMatrix,mirrorView.matrixWorldInverse);
  water.visible=false;
  pondBottom.visible=false;
  renderer.clippingPlanes=[mirrorClip];
  renderer.shadowMap.autoUpdate=false;
  renderer.setRenderTarget(reflection);
  renderer.render(world,mirrorView);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate=true;
  renderer.clippingPlanes=[];
  pondBottom.visible=true;
  water.visible=true;
}
const rockG=new T.IcosahedronGeometry(1,1);
const rockMats=["#777366","#958c74","#615d53"].map(c=>material(c,{roughness:.96}));
for(let i=0;i<56;i++) {
  const a=(i+range(-.32,.32))*TAU/56;
  const rock=mesh(rockG,pick(rockMats));
  rock.position.set(7+4.53*Math.cos(a),range(.015,.074),-2.4+3.47*Math.sin(a));
  rock.rotation.y=range(0,TAU);
  rock.scale.set(range(.16,.36),range(.10,.23),range(.15,.32));
  rock.castShadow=true;
}

const padMat=material("#587b38",{roughness:.58,side:T.DoubleSide});
for(let i=0;i<21;i++) {
  const a=range(0,TAU),r=Math.sqrt(random())*.86;
  const x=7+Math.cos(a)*4.22*r,z=2.4+Math.sin(a)*3.15*r;
  if(pondRadius(x,z)>.83) continue;
  const pad=mesh(new T.CircleGeometry(range(.09,.24),16,.2,TAU-.39),padMat);
  pad.rotation.set(-Math.PI/2,0,range(0,TAU));
  pad.position.set(x,pond.level+.013,-z);
}

const skyTop=new T.Color(), skyHorizon=new T.Color();
const sky=new T.Mesh(new T.SphereGeometry(96,32,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{top:{value:skyTop},horizon:{value:skyHorizon}},
  vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 top,horizon; varying vec3 v; void main(){gl_FragColor=vec4(mix(horizon,top,pow(max(0.,normalize(v).y),.43)),1.); 
  #include <colorspace_fragment>
  }`
}));
world.add(sky);
world.fog=new T.FogExp2("#bec7aa",.026);
const hemisphere=new T.HemisphereLight("#d9ebff","#655544",1.45);
world.add(hemisphere);
const sun=new T.DirectionalLight("#ffdeb2",2);
sun.castShadow=true;
const shadowSize=touchLayout.matches?1024:1536;
sun.shadow.mapSize.set(shadowSize,shadowSize);
Object.assign(sun.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:1,far:108});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.045;
sun.shadow.bias=-.00015;
world.add(sun);

const timber=material("#ab7951",{map:barkMap,roughness:.76});
const iron=material("#324139",{metalness:.45,roughness:.64});
function bench(x,z,bearing) {
  obstacles.push({x,z,r:.86,bench:true});
  benches.push({ x,z,bearing });
  const seat=new T.Group();
  world.add(seat);
  seat.position.set(x,0,-z);
  seat.rotation.y=bearing;
  function part(w,h,d,px,py,pz,mat) {
    const block=mesh(new T.BoxGeometry(w,h,d),mat,seat);
    block.position.set(px,py,pz);
    block.castShadow=true;
    return block;
  }
  for(const side of [-.74,.74]) {
    part(.066,.51,.066,side,.255,.20,iron);
    part(.066,.93,.066,side,.465,-.21,iron).rotation.x=-.09;
    part(.073,.07,.52,side,.45,0,iron);
  }
  for(let i=0;i<5;i++) part(1.8,.043,.086,0,.49,(i-2)*.099,timber);
  for(let i=0;i<3;i++) part(1.8,.082,.053,0,.65+i*.105,-.25,timber);
}
bench(6.9,-2.42,.02);
bench(-5.7,7.72,Math.PI);
bench(8.1,7.48,Math.PI);
const character=new T.Group();
world.add(character);
character.visible=false;
const skin=material("#b67b59",{roughness:.83});
const hair=material("#30251f",{roughness:.94});
const jacket=material("#526d58",{roughness:.92});
const seams=material("#a09374",{roughness:.84});
const denim=material("#34465d",{roughness:.98});
const shoe=material("#694636",{roughness:.86});
const sole=material("#d3c0a1",{roughness:.93});
const bag=material("#a77644",{roughness:.87});
const eyeMat=material("#2b211e",{roughness:.58});
const shape=new T.SphereGeometry(1,20,14);
function body(parent,mat,x,y,z,sx,sy,sz) {
  const part=mesh(shape,mat,parent);
  part.position.set(x,y,z);
  part.scale.set(sx,sy,sz);
  part.castShadow=true;
  return part;
}
function joint(parent,x,y,z) {
  const part=new T.Group();
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}
const torso=joint(character,0,.86,0);
body(torso,denim,0,-.015,0,.209,.13,.122);
body(torso,jacket,0,.245,0,.237,.31,.142);
body(torso,seams,0,.248,-.137,.013,.24,.009);
body(torso,jacket,0,.46,.02,.132,.103,.127);
body(torso,skin,0,.501,0,.066,.095,.064);
body(torso,skin,0,.657,-.012,.118,.15,.106);
body(torso,hair,0,.735,.006,.126,.093,.112);
body(torso,hair,0,.66,.071,.12,.117,.053);
body(torso,skin,0,.655,-.116,.023,.027,.026);
for(const side of [-1,1]) {
  body(torso,skin,side*.113,.651,-.002,.024,.033,.021);
  body(torso,eyeMat,side*.042,.678,-.109,.012,.009,.006);
  body(torso,bag,side*.123,.30,-.107,.025,.16,.024);
}
body(torso,bag,0,.258,.164,.167,.196,.081);
body(torso,seams,0,.32,.219,.145,.085,.041);
body(torso,bag,0,.109,.182,.133,.072,.062);
const limbs=[];
let flowerGrip;
for(const side of [-1,1]) {
  const hip=joint(character,side*.108,.855,0);
  body(hip,denim,0,-.18,0,.098,.233,.094);
  const knee=joint(hip,0,-.40,0);
  body(knee,denim,0,-.168,0,.077,.207,.075);
  body(knee,shoe,0,-.354,-.040,.078,.06,.138);
  body(knee,sole,0,-.391,-.04,.081,.024,.138);
  const arm=joint(torso,side*.207,.399,0);
  arm.rotation.z=side*.14;
  body(arm,jacket,0,-.103,0,.075,.157,.073);
  const elbow=joint(arm,0,-.231,0);
  body(elbow,jacket,0,-.086,0,.054,.128,.056);
  body(elbow,skin,0,-.19,0,.046,.066,.040);
  if(side===1) flowerGrip=joint(elbow,0,-.193,-.012);
  limbs.push({side,hip,knee,arm,elbow});
}
const downAxis=new T.Vector3(0,-1,0);
const gripWorld=new T.Vector3();
let stride=0;
function reachForFlower(arm,elbow,amount,action) {
  if(amount<=0) return;
  const aim=torso.worldToLocal(new T.Vector3(action.x,action.gripY,-action.z)).sub(arm.position);
  const length=Math.min(.425,Math.max(.08,aim.length()));
  aim.normalize();
  const upperLength=.231, lowerLength=.193;
  const along=(upperLength**2-lowerLength**2+length**2)/(2*length);
  const bend=new T.Vector3(.85,.06,.39).addScaledVector(aim,-aim.dot(new T.Vector3(.85,.06,.39))).normalize();
  const upper=aim.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,upperLength**2-along**2)));
  const forearm=aim.multiplyScalar(length).sub(upper);
  const shoulderTurn=arm.quaternion.clone().setFromUnitVectors(downAxis,upper.normalize());
  const elbowTurn=elbow.quaternion.clone().setFromUnitVectors(downAxis,forearm.normalize().applyQuaternion(shoulderTurn.clone().invert()));
  arm.quaternion.slerp(shoulderTurn,amount);
  elbow.quaternion.slerp(elbowTurn,amount);
}
function poseCharacter(distance,walk,action) {
  stride+=distance*8;
  const gait=Math.min(1,distance*31);
  const airborne=!seated && player.feet>bedHeight(player.x,player.z)+.12;
  const reach=action ? T.MathUtils.smoothstep(action.progress,.12,.49)*(1-T.MathUtils.smoothstep(action.progress,.60,1)) : 0;
  const crouch=reach*(action?.gripY<.43?1:.78);
  character.position.set(player.x,seated?-.305:player.feet,-player.z);
  character.rotation.y=seated?seated.bearing+Math.PI:-player.yaw;
  character.visible=thirdPerson;
  torso.position.y=.86-crouch*.53;
  torso.position.z=crouch*.095;
  torso.rotation.x=seated?.06:-gait*.06-reach*.94;
  for(const {side,hip,knee,arm,elbow} of limbs) {
    const swing=Math.sin(stride)*side*gait*(walk<0?-1:1);
    hip.rotation.x=seated?1.44:airborne?.30*side:swing*.54;
    knee.rotation.x=seated?-1.44:airborne?-.56:-Math.max(0,-swing)*.62;
    arm.rotation.x=seated?.35:-swing*.48;
    elbow.rotation.set(seated?.78:.20+Math.max(0,swing)*.32,0,0);
    arm.rotation.set(arm.rotation.x,0,side*.14);
    hip.position.y=.855-crouch*.53;
    hip.position.z=crouch*.095;
    if(reach>0) {
      hip.rotation.x+=crouch*1.34;
      knee.rotation.x-=crouch*2.24;
      if(side===1) reachForFlower(arm,elbow,reach,action);
      else arm.rotation.x+=reach*.35;
    } else if(side===1 && heldFlower) {
      arm.rotation.x=.48-swing*.16;
      arm.rotation.z=.13;
      elbow.rotation.x=.86;
    }
  }
  if(handFlower) {
    flowerGrip.getWorldPosition(gripWorld);
    handFlower.visible=thirdPerson;
    const tilt=reach*.14;
    handFlower.rotation.set(tilt,-player.yaw,-.10*(1-reach));
    handFlower.position.set(0,-flowerGripHeight,0).applyEuler(handFlower.rotation).add(gripWorld);
  }
}

const starPositions=[];
for(let i=0;i<1300;i++) {
  const a=range(0,TAU),y=range(.08,1),r=Math.sqrt(1-y*y)*85;
  starPositions.push(Math.cos(a)*r,y*85,Math.sin(a)*r);
}
const starGeometry=new T.BufferGeometry();
starGeometry.setAttribute("position",new T.Float32BufferAttribute(starPositions,3));
const stars=new T.Points(starGeometry,new T.PointsMaterial({color:"#eaf0ff",size:.18,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
world.add(stars);
const moonMaterial=new T.ShaderMaterial({
  transparent:true,
  depthWrite:false,
  uniforms:{brightness:{value:0}},
  vertexShader:`
    varying vec3 lunarPoint;
    varying vec3 facing;
    void main(){
      lunarPoint=normalize(position);
      facing=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,
  fragmentShader:`
    uniform float brightness;
    varying vec3 lunarPoint, facing;
    float basin(vec3 p,vec3 at,float r){
      return 1.-smoothstep(r*.46,r,length(p-normalize(at)));
    }
    void main(){
      vec3 p=normalize(lunarPoint);
      float seas=basin(p,vec3(-.47,.29,.82),.48)+.65*basin(p,vec3(.25,.12,.94),.37)
        +.49*basin(p,vec3(.09,-.52,.88),.44)+.32*basin(p,vec3(.56,.50,.73),.27);
      float grain=sin(p.x*87.+sin(p.z*72.)*2.)*sin(p.y*73.+sin(p.x*64.))*.028;
      float limb=.76+.24*max(0.,normalize(facing).z);
      gl_FragColor=vec4(vec3(.98,.93,.81)*(1.-seas*.27+grain)*limb,brightness);
      #include <colorspace_fragment>
    }
  `
});
const moon=mesh(new T.SphereGeometry(1.62,40,28),moonMaterial);
moon.position.set(-15,18,-69);

const nightTop=new T.Color("#071122"),dayTop=new T.Color("#5098cf");
const nightHorizon=new T.Color("#283950"),dayHorizon=new T.Color("#e2ecda"),twilight=new T.Color("#e3a078");
function lightGarden() {
  const minute=Number(time.value);
  const a=(minute/1440-.25)*TAU;
  const altitude=Math.sin(a);
  const daylight=T.MathUtils.smoothstep(altitude,-.16,.40);
  const dusk=Math.max(0,1-Math.abs(altitude)*4.5)*.77;
  skyTop.copy(nightTop).lerp(dayTop,daylight);
  skyHorizon.copy(nightHorizon).lerp(dayHorizon,daylight).lerp(twilight,dusk);
  world.fog.color.copy(skyHorizon);
  hemisphere.intensity=.48+daylight*1.16;
  hemisphere.color.set(daylight>.35?"#daedff":"#8aaef4");
  sun.position.set(Math.cos(a)*40,Math.max(.13,Math.abs(altitude))*46,-20);
  sun.intensity=.30+daylight*2.05;
  sun.color.set(daylight>.25?"#fff0d0":"#9bb9fd").lerp(twilight,dusk*.68);
  const night=(1-daylight)**3;
  stars.material.opacity=night*.91;
  moonMaterial.uniforms.brightness.value=night;
  moon.visible=night>.02;
  petalMaterial.emissive.set("#a24a66");
  petalMaterial.emissiveIntensity=.025+night*.19;
  tulipPetalMat.emissive.set("#9f4161");
  tulipPetalMat.emissiveIntensity=.015+night*.15;
  bloomCards.material.emissiveIntensity=night*.10;
  waterUniforms.daylight.value=daylight;
  soundscape.setDaylight(daylight);
  wildlifeDaylight=daylight;
  waterUniforms.sunDir.value.copy(sun.position).normalize();
  lastReflection=-Infinity;
  clock.value=String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
}
time.addEventListener("input",lightGarden);
for(const button of document.querySelectorAll("[data-time]")) button.addEventListener("click",()=>{
  time.value=button.dataset.time;
  lightGarden();
});
lightGarden();
function resize() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,touchLayout.matches?1.2:1.65));
  renderer.setSize(w,h,false);
  view.aspect=w/Math.max(1,h);
  view.updateProjectionMatrix();
}
window.addEventListener("resize",resize);
resize();
const keys = new Set();
const touchInputs=new Map();
function pressed(code) {
  if(keys.has(code)) return true;
  for(const button of touchInputs.values()) if(button.dataset.key===code) return true;
  return false;
}
let jumpRequested=false;
const moveKeys = new Set(["KeyV","KeyE","KeyF","Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyW","KeyA","KeyS","KeyD"]);
const explore = () => {
  soundscape.start();
  intro.hidden = true;
  canvas.parentElement.classList.add("exploring");
};
const viewMode=document.querySelector("#view-mode");
const seatAction=document.querySelector("#bench-action");
const flowerAction=document.querySelector("#flower-action");
const pickableFlowers=[...flowers,...tulipPlants];
const flowerStatus=document.querySelector("#flower-status");
let heldFlower=null;
let flowerAnimation=null;
let handFlower=null;
let flowerGripHeight=0;
function nearestFlower() {
  let best=null;
  let closest=1.62;
  const fx=Math.sin(player.yaw),fz=Math.cos(player.yaw);
  for(const plant of pickableFlowers) {
    const dx=(plant.group?.position.x ?? plant.x)-player.x;
    const dz=(plant.group ? -plant.group.position.z : plant.z)-player.z;
    if(dx*fx+dz*fz<-.15) continue;
    const distance=Math.hypot(dx,dz);
    if(distance<closest) {
      best=plant;
      closest=distance;
    }
  }
  return best;
}
function plantingSpot() {
  const x=player.x+Math.sin(player.yaw)*.90,z=player.z+Math.cos(player.yaw)*.90;
  return walkable(x,z) && pondRadius(x,z)>1.04 ? {x,z} : null;
}
function updateFlowerAction() {
  const available=!seated && !flowerAnimation && player.feet<=bedHeight(player.x,player.z)+.12;
  const plant=available && !heldFlower ? nearestFlower() : null;
  const label=heldFlower ? "Plant "+(heldFlower.group?"lily":"tulip") : plant ? "Pick "+(plant.group?"lily":"tulip") : "";
  flowerAction.hidden=!available || !label;
  if(label && flowerAction.dataset.label!==label) {
    flowerAction.dataset.label=label;
    flowerAction.innerHTML="<kbd>F</kbd> "+label;
  }
}
function gripHeight(plant) {
  if(plant.group) return plant.group.scale.y*.53;
  return tulipStems[plant.stem].sy*.68;
}
function makeHeldFlower(plant) {
  if(plant.group) {
    const model=plant.group.clone(true);
    model.visible=true;
    return model;
  }
  const model=new T.Group();
  function addPart(set,part,index) {
    const piece=mesh(set.geometry,set.material,model);
    piece.position.y=part.y;
    piece.rotation.set(0,part.a,part.tilt);
    piece.scale.set(part.sx,part.sy,part.sz);
    if(set.instanceColor) {
      piece.material=piece.material.clone();
      set.getColorAt(index,piece.material.color);
    }
  }
  addPart(stemsMesh,tulipStems[plant.stem],plant.stem);
  for(let i=plant.leaf;i<plant.leaf+2;i++) addPart(leavesMesh,tulipLeaves[i],i);
  for(let i=plant.petal;i<plant.petal+6;i++) addPart(petalsMeshes[plant.type],tulipFlowers[plant.type][i],i);
  return model;
}
function transferFlower(action) {
  const {plant,picking,x,z}=action;
  const species=plant.group?"lily":"tulip";
  if(picking) {
    handFlower=makeHeldFlower(plant);
    flowerGripHeight=gripHeight(plant);
    world.add(handFlower);
    heldFlower=plant;
    if(plant.group) plant.group.visible=false;
    else moveTulip(plant,x,z,false);
    flowerStatus.textContent="Holding a "+species+".";
  } else {
    if(plant.group) {
      plant.group.position.set(x,.025,-z);
      plant.group.visible=true;
    } else moveTulip(plant,x,z,true);
    handFlower.removeFromParent();
    if(!plant.group) handFlower.traverse(part=>{
      if(part.isMesh && part.geometry===tulipCup) part.material.dispose();
    });
    handFlower=null;
    heldFlower=null;
    flowerStatus.textContent="Planted a "+species+".";
  }
}
function advanceFlowerAnimation(dt) {
  const action=flowerAnimation;
  if(!action) return null;
  const previous=action.progress;
  action.progress=Math.min(1,previous+dt/1.12);
  const approach=T.MathUtils.smoothstep(action.progress,0,.32);
  const x=T.MathUtils.lerp(action.fromX,action.standX,approach);
  const z=T.MathUtils.lerp(action.fromZ,action.standZ,approach);
  if(walkable(x,z)) Object.assign(player,{x,z});
  player.yaw=action.yaw;
  if(previous<.54 && action.progress>=.54) transferFlower(action);
  if(action.progress===1) flowerAnimation=null;
  return action;
}
function useFlower() {
  if(seated || flowerAnimation || player.feet>bedHeight(player.x,player.z)+.12) return;
  const plant=heldFlower || nearestFlower();
  if(!plant) return;
  const picking=!heldFlower;
  const spot=picking ? {x:plant.group?.position.x ?? plant.x,z:plant.group ? -plant.group.position.z : plant.z} : plantingSpot();
  if(!spot) {
    flowerStatus.textContent="Find a clear spot on dry ground.";
    return;
  }
  const dx=spot.x-player.x,dz=spot.z-player.z;
  const yaw=Math.hypot(dx,dz)>.06?Math.atan2(dx,dz):player.yaw;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const standX=spot.x-sin*.43-cos*.19;
  const standZ=spot.z-cos*.43+sin*.19;
  flowerAnimation={
    plant,picking,x:spot.x,z:spot.z,gripY:gripHeight(plant)+.025,
    fromX:player.x,fromZ:player.z,standX,standZ,yaw,progress:0
  };
  if(!thirdPerson) toggleView();
  orbitYaw=yaw-1.17;
  orbitTilt=.19;
  Object.assign(player,{vx:0,vz:0,vy:0});
  jumpRequested=false;
  updateFlowerAction();
  canvas.focus();
}
flowerAction.addEventListener("click",useFlower);
function toggleView() {
  thirdPerson=!thirdPerson;
  orbitYaw=player.yaw;
  orbitTilt=.25;
  viewMode.ariaPressed=String(thirdPerson);
  viewMode.textContent=thirdPerson?"First person":"Third person";
  explore();
  canvas.focus();
}
function nearbyBench() {
  if(player.feet>bedHeight(player.x,player.z)+.12) return null;
  let nearest=null;
  let best=1.95;
  for(const bench of benches) {
    const distance=Math.hypot(bench.x-player.x,bench.z-player.z);
    if(distance<best) {
      best=distance;
      nearest=bench;
    }
  }
  return nearest;
}
function updateBenchAction() {
  if(seated || nearbyBench()) {
    seatAction.hidden=false;
    const label=seated?"Stand up":"Sit on bench";
    if(seatAction.dataset.label!==label) {
      seatAction.dataset.label=label;
      seatAction.innerHTML='<kbd>E</kbd> '+label;
    }
  } else seatAction.hidden=true;
}
function useBench() {
  if(flowerAnimation) return;
  if(seated) {
    const dx=Math.sin(seated.bearing), dz=-Math.cos(seated.bearing);
    const x=seated.x+dx*1.14, z=seated.z+dz*1.14;
    if(walkable(x,z)) Object.assign(player,{x,z,yaw:Math.PI-seated.bearing});
    else Object.assign(player,seated.returnPosition);
    orbitYaw=player.yaw;
    seated=null;
  } else {
    const bench=nearbyBench();
    if(!bench) return;
    seated={...bench,returnPosition:{x:player.x,z:player.z,yaw:player.yaw}};
    Object.assign(player,{x:bench.x,z:bench.z,yaw:Math.PI-bench.bearing,pitch:-.06});
    orbitYaw=player.yaw;
    orbitTilt=.32;
  }
  Object.assign(player,{vx:0,vz:0,vy:0,feet:bedHeight(player.x,player.z)});
  jumpRequested=false;
  updateBenchAction();
  canvas.focus();
}
viewMode.addEventListener("click",toggleView);
seatAction.addEventListener("click",useBench);

document.querySelector("#enter").addEventListener("click", () => {
  explore();
  canvas.focus();
});
document.querySelector("#reset").addEventListener("click", () => {
  seated=null;
  flowerAnimation=null;
  Object.assign(player,start,{vx:0,vz:0,vy:0,feet:0});
  orbitYaw=player.yaw;
  orbitTilt=.25;
  jumpRequested=false;
  updateBenchAction();
  canvas.focus();

});
window.addEventListener("keydown", event => {
  if (event.target?.matches?.("input[type=range]") || !moveKeys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
  if(event.code==="Space" && event.target?.closest?.("button")) return;
  event.preventDefault();
  if(event.code==="KeyE" || event.code==="KeyV" || event.code==="KeyF") {
    if(!event.repeat) {
      if(event.code==="KeyE") useBench();
      else if(event.code==="KeyF") useFlower();
      else toggleView();
    }
    return;
  }
  if(event.code==="Space" && !event.repeat) jumpRequested=true;
  keys.add(event.code);
  explore();
});
window.addEventListener("keyup", event => keys.delete(event.code));
function releaseTouch(pointerId) {
  const button=touchInputs.get(pointerId);
  if(!button) return;
  touchInputs.delete(pointerId);
  if(!Array.from(touchInputs.values()).includes(button)) delete button.dataset.held;
}
function clearInputs() {
  keys.clear();
  for(const pointerId of touchInputs.keys()) releaseTouch(pointerId);
}
window.addEventListener("blur",clearInputs);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden) clearInputs();
});

for(const button of document.querySelectorAll("[data-key]")) {
  button.addEventListener("pointerdown",event=>{
    if(event.button!==0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchInputs.set(event.pointerId,button);
    button.dataset.held="";
    if(button.dataset.key==="Space") jumpRequested=true;
    explore();
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) {
    button.addEventListener(type,event=>releaseTouch(event.pointerId));
  }
}

const settingsToggle=document.querySelector("#settings-toggle");
const gardenSettings=document.querySelector("#garden-settings");
settingsToggle.addEventListener("click",()=>{
  const open=gardenSettings.toggleAttribute("data-open");
  settingsToggle.setAttribute("aria-expanded",String(open));
});

let drag = null;
canvas.addEventListener("pointerdown", event => {
  if (drag || event.button !== 0) return;
  explore();
  canvas.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
canvas.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  const dx=(drag.x-event.clientX)*.005;
  const dy=(event.clientY-drag.y)*.004;
  if(thirdPerson) {
    orbitYaw+=dx;
    orbitTilt=T.MathUtils.clamp(orbitTilt+dy,-.19,1.14);
  } else {
    player.yaw+=dx;
    player.pitch=T.MathUtils.clamp(player.pitch+dy,-1.2,1.2);
  }

  drag.x = event.clientX;
  drag.y = event.clientY;
});
for(const type of ["pointerup","pointercancel","lostpointercapture"]) {
  canvas.addEventListener(type,event=>{
    if(drag?.id===event.pointerId) drag=null;
  });
}

function walkable(x,z) {
  return (x/18)**2+(z/24)**2 < 1 &&
    obstacles.every(obstacle => Math.hypot(x-obstacle.x,z-obstacle.z) > obstacle.r+.15);
}

let previous=performance.now();
let step=0;
let nextRipple=0;
function frame(now) {
  const dt=Math.min(.05,(now-previous)/1000);
  previous=now;
  const seconds=now/1000;
  const turn=Number(pressed("ArrowRight")||pressed("KeyD"))-Number(pressed("ArrowLeft")||pressed("KeyA"));
  const walk=seated || flowerAnimation ? 0 :Number(pressed("ArrowUp")||pressed("KeyW"))-Number(pressed("ArrowDown")||pressed("KeyS"));
  if(!flowerAnimation) player.yaw+=turn*1.9*dt;
  orbitYaw+=turn*1.9*dt;
  const wet=player.feet<pond.level-.08 && pondRadius(player.x,player.z)<.95;
  const speed=wet?1.46:3.45;
  const blend=1-Math.exp(-dt*(walk?6:11));
  player.vx+=(Math.sin(player.yaw)*walk*speed-player.vx)*blend;
  player.vz+=(Math.cos(player.yaw)*walk*speed-player.vz)*blend;
  const x=player.x+player.vx*dt,z=player.z+player.vz*dt;
  const oldX=player.x,oldZ=player.z;
  if(walkable(x,player.z)) player.x=x;
  else player.vx=0;
  if(walkable(player.x,z)) player.z=z;
  else player.vz=0;
  const distance=Math.hypot(player.x-oldX,player.z-oldZ);
  const floor=bedHeight(player.x,player.z);
  if(!seated && !flowerAnimation && jumpRequested && player.feet<=floor+.10) player.vy=wet?2.30:4.65;
  jumpRequested=false;
  player.vy-=9.81*dt;
  player.feet+=player.vy*dt;
  if(player.feet<floor) {
    player.feet=floor;
    player.vy=0;
  }
  if(wet && distance>.005 && seconds>nextRipple) {
    waterUniforms.ripple.value.set(player.x,-player.z,seconds,1);
    nextRipple=seconds+.48;
  }
  step+=distance*9;
  const action=advanceFlowerAnimation(dt);
  const approachDistance=action ? Math.hypot(player.x-oldX,player.z-oldZ) : distance;
  poseCharacter(approachDistance,walk,action);
  updateBenchAction();
  updateFlowerAction();
  if(thirdPerson) {
    const focusY=seated?1.05:player.feet+1.12;
    const horizontal=Math.cos(orbitTilt);
    const dx=-Math.sin(orbitYaw)*horizontal, dz=Math.cos(orbitYaw)*horizontal;
    let radius=3.9;
    for(let test=.95;test<radius;test+=.22) {
      const x=player.x+dx*test,z=player.z-dz*test;
      if(obstacles.some(obstacle=>!obstacle.bench && Math.hypot(x-obstacle.x,z-obstacle.z)<obstacle.r+.19)) {
        radius=Math.max(1.10,test-.20);
        break;
      }
    }
    view.position.set(player.x+dx*radius,Math.max(.38,focusY+Math.sin(orbitTilt)*radius),-player.z+dz*radius);
    view.lookAt(player.x,focusY,-player.z);
  } else {
    const eyeY=seated?1.29:player.feet+1.63+Math.sin(step)*Math.min(.035,distance*1.35);
    view.position.set(player.x,eyeY,-player.z);
    view.rotation.set(player.pitch,-player.yaw,0,"YXZ");
  }
  const bearing=thirdPerson?orbitYaw:player.yaw;
  soundscape.move(player.x,player.z,bearing);
  soundscape.walk(!seated && player.feet<=floor+.045 ? distance : 0,wet);
  const angle=(bearing%TAU+TAU)%TAU;
  heading.textContent=["N","NE","E","SE","S","SW","W","NW"][Math.round(angle/TAU*8)%8];
  needle.style.transform="rotate("+(-angle)+"rad)";
  for(const {group,bearing,phase} of flowers) {
    const gust=.044*Math.sin(seconds*1.65+group.position.x*.44+group.position.z*.22);
    const motion=gust+.022*Math.sin(seconds*2.6+phase);
    group.rotation.x=motion*Math.cos(bearing);
    group.rotation.z=motion*Math.sin(bearing);
  }
  updateWildlife(seconds,wildlifeDaylight);
  wind.value=seconds;
  waterUniforms.flow.value=seconds;
  waterUniforms.eye.value.copy(view.position);
  updateReflection(now);
  renderer.render(world,view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
try {
  startGarden();
} catch (error) {
  const status=document.querySelector("#error");
  status.textContent="The 3D garden could not start. Check that this browser supports WebGL and keep three.js beside index.html.";
  status.hidden=false;
  console.error(error);
}

