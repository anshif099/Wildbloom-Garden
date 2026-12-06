"use strict";

window.createGardenWildlife = function createGardenWildlife(T, world) {
  const TAU = Math.PI * 2;
  const sphere = new T.SphereGeometry(1,12,9);
  const mat = (color, extra={}) => new T.MeshStandardMaterial({color,roughness:.75,...extra});
  const joint = (parent,x=0,y=0,z=0) => {
    const group=new T.Group();
    group.position.set(x,y,z);
    parent.add(group);
    return group;
  };
  function oval(parent,material,x,y,z,sx,sy,sz) {
    const object=new T.Mesh(sphere,material);
    object.position.set(x,y,z);
    object.scale.set(sx,sy,sz);
    parent.add(object);
    return object;
  }

  const feather=mat("#5a4940");
  const breast=mat("#ba693d");
  const wing=mat("#756255");
  const dark=mat("#191711");
  const bill=mat("#ca9f66");
  const birds=[];
  for(let i=0;i<9;i++) {
    const bird=joint(world);
    const size=.7+(i%4)*.14;
    bird.scale.setScalar(size);
    oval(bird,breast,0,0,.015,.108,.103,.232);
    oval(bird,feather,0,.049,.055,.108,.075,.211);
    oval(bird,feather,0,.084,-.153,.082,.082,.092);
    oval(bird,bill,0,.076,-.247,.023,.019,.045);
    const tail=oval(bird,wing,0,.026,.245,.09,.025,.16);
    tail.rotation.x=-.17;
    for(const side of [-1,1]) oval(bird,dark,side*.068,.104,-.192,.013,.012,.014);
    const wings=[-1,1].map(side=>{
      const root=joint(bird,side*.071,.042,.02);
      const panel=oval(root,wing,side*.19,0,.030,.235,.019,.106);
      panel.rotation.y=-side*.27;
      for(let j=0;j<4;j++) {
        const pinion=oval(root,feather,side*(.29+j*.027),0,.077+j*.018,.131,.011,.027);
        pinion.rotation.y=-side*(.26+j*.10);
      }
      return root;
    });
    birds.push({bird,wings,i});
  }

  const butterflyColors=["#f9a641","#7a8deb","#f4e6ac","#dc718e"].map(color=>mat(color,{side:T.DoubleSide}));
  const antenna=mat("#302827");
  const spot=mat("#fff0b9");
  const butterflyZones=[[-3.6,-14.6],[3.5,-14.7],[-6.6,-2.9],[7.4,13.4],[-5.9,2.5]];
  const butterflies=[];
  for(let i=0;i<17;i++) {
    const insect=joint(world);
    const color=butterflyColors[i%butterflyColors.length];
    oval(insect,antenna,0,0,0,.013,.015,.075);
    for(const side of [-1,1]) {
      oval(insect,antenna,side*.013,.009,-.071,.006,.006,.043).rotation.y=side*-.45;
    }
    const wings=[-1,1].map(side=>{
      const root=joint(insect);
      oval(root,antenna,side*.077,0,-.028,.099,.009,.064).rotation.y=side*.42;
      oval(root,color,side*.078,.006,-.035,.083,.007,.051).rotation.y=side*.42;
      oval(root,antenna,side*.058,0,.042,.069,.009,.054).rotation.y=side*-.38;
      oval(root,color,side*.057,.006,.041,.055,.009,.042).rotation.y=side*-.38;
      oval(root,spot,side*.107,.013,-.038,.016,.004,.013);
      return root;
    });
    butterflies.push({insect,wings,i,zone:butterflyZones[i%butterflyZones.length]});
  }

  const frogSkin=mat("#647e36");
  const throat=mat("#a1a666");
  const frogEye=mat("#e2b65e");
  const lilyPad=new T.CircleGeometry(1,22,.18,TAU-.36);
  const padMaterial=mat("#718448",{side:T.DoubleSide});
  const frogs=[];
  for(let i=0;i<5;i++) {
    const frog=joint(world);
    const pad=new T.Mesh(lilyPad,padMaterial);
    pad.rotation.x=-Math.PI/2;
    pad.rotation.z=i*1.7;
    pad.scale.set(.29,.23,1);
    world.add(pad);
    const size=.86+(i%3)*.15;
    frog.scale.setScalar(size);
    oval(frog,frogSkin,0,.093,.029,.132,.09,.17);
    oval(frog,throat,0,.080,-.099,.123,.060,.062);
    oval(frog,frogSkin,0,.124,-.084,.133,.067,.086);
    const legs=[-1,1].map(side=>{
      oval(frog,frogSkin,side*.086,.174,-.110,.047,.048,.045);
      oval(frog,frogEye,side*.087,.184,-.146,.026,.025,.015);
      oval(frog,dark,side*.087,.184,-.159,.018,.008,.005);
      oval(frog,throat,side*.081,.026,-.120,.022,.028,.083);
      const leg=joint(frog,side*.109,.058,.064);
      oval(leg,frogSkin,side*.022,-.006,.025,.061,.060,.102).rotation.y=side*.28;
      oval(leg,throat,side*.041,-.035,-.049,.045,.019,.084);
      return leg;
    });
    frogs.push({frog,legs,pad,i});
  }

  const beeMat=mat("#b78b28");
  const beeWing=mat("#c7def0",{transparent:true,opacity:.38,depthWrite:false});
  const spark=new T.MeshBasicMaterial({color:"#e2ff9d",toneMapped:false});
  const bugs=[];
  for(let i=0;i<27;i++) {
    const bug=joint(world);
    const bee=joint(bug), firefly=joint(bug);
    oval(bee,beeMat,0,0,.005,.026,.024,.058);
    oval(bee,dark,0,0,.014,.028,.025,.011);
    oval(bee,dark,0,0,-.045,.024,.020,.019);
    const wings=[-1,1].map(side=>{
      const root=joint(bee,side*.011,.016,-.018);
      oval(root,beeWing,side*.031,0,.021,.040,.005,.018).rotation.y=side*.38;
      return root;
    });
    oval(firefly,spark,0,0,0,.022,.022,.032);
    bugs.push({bug,bee,firefly,wings,i,zone:butterflyZones[i%butterflyZones.length]});
  }

  return function updateWildlife(seconds,daylight) {
    for(const {bird,wings,i} of birds) {
      const rate=.29+(i%3)*.035, a=seconds*rate+i*TAU/9;
      const rx=5.8+(i%4)*1.6, rz=5.4+(i%3)*2.5;
      const x=1.5+Math.cos(a)*rx, z=-.8+Math.sin(a)*rz;
      bird.position.set(x,5.1+(i%4)*.7+Math.sin(a*2+i)*.78,z);
      bird.rotation.set(-Math.cos(a*2+i)*.13,Math.atan2(rx*Math.sin(a),-rz*Math.cos(a)),.19*Math.sin(a),"YXZ");
      const flap=Math.sin(seconds*16+i*1.5)*.78*(.56+.44*Math.sin(a*2)**2);
      wings[0].rotation.z=-flap;
      wings[1].rotation.z=flap;
      bird.visible=daylight>.12 || i<2;
    }
    for(const {insect,wings,i,zone} of butterflies) {
      const a=seconds*(.8+i%3*.12)+i*2.39;
      const spread=.55+(i%4)*.37;
      insect.position.set(zone[0]+Math.cos(a)*spread,
        .68+(i%3)*.19+Math.sin(a*2+i)*.26,-zone[1]+Math.sin(a*1.25)*spread);
      insect.rotation.set(.12,Math.atan2(Math.sin(a),-Math.cos(a*1.25)),Math.cos(a)*.12,"YXZ");
      const flap=Math.sin(seconds*44+i)*1.02;
      wings[0].rotation.z=-flap;
      wings[1].rotation.z=flap;
      insect.visible=daylight>.18;
    }
    for(const {frog,legs,pad,i} of frogs) {
      const cycle=((seconds+i*2.17)%10.3)/10.3;
      const a=i*TAU/5;
      const jump=Math.max(0,Math.min(1,(cycle-.70)*14));
      const arc=Math.sin(jump*Math.PI);
      const side=Math.sin(seconds*.35+i)*.20;
      frog.position.set(7+Math.cos(a+side)*2.92,
        -.105+arc*.36+Math.sin(seconds*3+i)*.008,-2.4+Math.sin(a+side)*2.21);
      pad.position.set(frog.position.x,-.084+Math.sin(seconds*3+i)*.004,frog.position.z);
      frog.rotation.y=-a+.7+side;
      legs[0].rotation.x=legs[1].rotation.x=arc*.63;
      frog.scale.y=.88+(i%3)*.13+Math.sin(seconds*4+i)*.035+arc*.04;
    }
    for(const {bug,bee,firefly,wings,i,zone} of bugs) {
      const a=seconds*(1.27+(i%3)*.34)+i*2.399, radius=.41+(i%6)*.21;
      bug.position.set(zone[0]+Math.cos(a)*radius,
        .47+(i%6)*.17+Math.sin(a*1.7+i)*.20,-zone[1]+Math.sin(a)*radius);
      bug.rotation.y=a-Math.PI/2;
      const flap=Math.sin(seconds*93+i)*.74;
      wings[0].rotation.z=-flap;
      wings[1].rotation.z=flap;
      bee.visible=daylight>.23;
      firefly.visible=daylight<=.23;
      firefly.scale.setScalar(.35+Math.pow(.5+.5*Math.sin(seconds*2.8+i*3),3)*1.15);
    }
  };
};
