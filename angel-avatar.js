"use strict";

window.createAngelAvatar = function(T) {
  const root = new T.Group();
  root.name = "Angel avatar";
  const standard = (color, options) => new T.MeshStandardMaterial({color, roughness:.77, ...options});
  const skin = standard("#eac0ad");
  const lip = standard("#aa6668");
  const lash = standard("#30201d");
  const iris = standard("#190f12",{roughness:.32});
  const sclera = standard("#eee2db");
  const fabric = standard("#fffaf4",{side:T.DoubleSide,roughness:.88});
  const silk = standard("#fffcfa",{side:T.DoubleSide,roughness:.61});
  const leather = standard("#fffbf4",{roughness:.63});
  const hairColors = ["#2b1c1d","#342220","#402b26","#50352e"].map(color=>standard(color,{roughness:.51}));
  const feathers = standard("#ffffff",{
    side:T.DoubleSide,vertexColors:true,roughness:.7,emissive:"#ffe4b4",emissiveIntensity:.055
  });

  function bone(parent,x,y,z) {
    const node = new T.Bone();
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  }

  function mesh(parent,geometry,material,shadow=true) {
    const object = new T.Mesh(geometry,material);
    object.castShadow = shadow;
    parent.add(object);
    return object;
  }

  // Interpolate hand-sculpted elliptical cross-sections into a continuous surface.
  function sculpt(parent,material,sections,segments=24) {
    const position = [], index = [];
    const curves = [1,3].map(i=>new T.SplineCurve(sections.map(s=>new T.Vector2(s[i],s[i+1]))));
    const rows = (sections.length-1)*4;
    for(let row=0;row<=rows;row++) {
      const t = row/rows, span = t*(sections.length-1);
      const i = Math.min(sections.length-2,Math.floor(span));
      const y = T.MathUtils.lerp(sections[i][0],sections[i+1][0],span-i);
      const widths = curves[0].getPoint(t), centers = curves[1].getPoint(t);
      for(let j=0;j<segments;j++) {
        const angle = j/segments*Math.PI*2;
        position.push(Math.sin(angle)*Math.max(.0005,widths.x),y,
          centers.x+Math.cos(angle)*Math.max(.0005,widths.y));
        if(row<rows) {
          const a=row*segments+j,b=row*segments+(j+1)%segments;
          index.push(a,b,a+segments,b,b+segments,a+segments);
        }
      }
    }
    return mesh(parent,surface(position,index),material);
  }

  function surface(position,index) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  const orb = new T.SphereGeometry(1,20,14);
  function oval(parent,material,x,y,z,sx,sy,sz,shadow=false) {
    const object = mesh(parent,orb,material,shadow);
    object.position.set(x,y,z);
    object.scale.set(sx,sy,sz);
    return object;
  }

  function line(parent,material,points,radius) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(parent,new T.TubeGeometry(path,12,radius,5,false),material,false);
  }

  const torso = bone(root,0,.86,0);
  sculpt(torso,fabric,[
    [-.12,.142,.101,.006],[-.052,.151,.110,.002],[.041,.108,.080,.002],
    [.128,.112,.086,-.002],[.232,.147,.105,-.010],[.32,.154,.093,-.007],
    [.379,.135,.072,.001],[.402,.075,.052,.001]
  ]);
  sculpt(torso,skin,[[.363,.071,.055,0],[.402,.055,.049,0],[.459,.042,.043,-.003],[.523,.047,.048,-.008]]);
  sculpt(torso,silk,[[.058,.113,.086,0],[.074,.114,.089,0],[.096,.113,.087,0],[.104,.110,.086,0]]);

  const head = bone(torso,0,.508,-.006);
  sculpt(head,skin,[
    [0,.020,.027,-.030],[.014,.044,.052,-.021],[.040,.068,.069,-.012],
    [.077,.083,.079,-.003],[.116,.089,.083,0],[.155,.087,.083,.005],
    [.193,.073,.073,.012],[.215,.043,.046,.015],[.225,.001,.001,.016]
  ],36);
  oval(head,skin,0,.087,-.082,.015,.033,.015);
  oval(head,skin,0,.072,-.092,.015,.011,.014);
  line(head,lip,[[-.024,.045,-.071],[-.010,.043,-.080],[0,.045,-.082],[.010,.043,-.080],[.024,.045,-.071]],.0021);
  const eyes = [];
  for(const side of [-1,1]) {
    oval(head,skin,side*.086,.087,.004,.012,.025,.015);
    const eye = bone(head,side*.040,.112,-.073);
    eye.rotation.y = -side*.26;
    oval(eye,lash,0,0,0,.022,.0097,.008);
    oval(eye,sclera,0,-.001,-.004,.0205,.0077,.006);
    oval(eye,iris,0,0,-.008,.0083,.008,.0045);
    oval(eye,sclera,-.002,.003,-.012,.0019,.0019,.0013);
    eyes.push(eye);
    line(head,hairColors[1],[[side*.019,.133,-.080],[side*.038,.138,-.079],[side*.056,.137,-.072],[side*.066,.133,-.064]],.0028);
  }

  // Hair locks are tapered elliptical sweeps with narrow strands along their ridges.
  function lock(parent,points,width,depth,color,detail=true) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const position = [], index = [], length = 20, sides = 9;
    for(let i=0;i<=length;i++) {
      const t=i/length, p=curve.getPoint(t);
      const tangent=curve.getTangent(t);
      const across=new T.Vector3(tangent.y,-tangent.x,0).normalize();
      const normal=new T.Vector3().crossVectors(tangent,across);
      const taper=(.56+.65*Math.sin(Math.PI*t))*Math.pow(1-t,.55)+.025;
      for(let j=0;j<sides;j++) {
        const angle=j/sides*Math.PI*2;
        const v=p.clone().addScaledVector(across,Math.cos(angle)*width*taper)
          .addScaledVector(normal,Math.sin(angle)*depth*taper);
        position.push(v.x,v.y,v.z);
        if(i<length) {
          const a=i*sides+j,b=i*sides+(j+1)%sides;
          index.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
    mesh(parent,surface(position,index),hairColors[color]);
    if(detail) {
      for(const side of [-1,1]) {
        line(parent,hairColors[Math.min(3,color+1)],
          points.map(([x,y,z],i)=>[x+side*width*.29,y,z+depth*.56*(1-i/points.length)]),.0016);
      }
    }
  }

  sculpt(head,hairColors[0],[
    [.111,.080,.043,.047],[.145,.092,.062,.032],[.184,.087,.080,.013],
    [.214,.063,.065,.012],[.233,.022,.029,.009],[.236,.001,.001,.009]
  ]);
  const hairTail = bone(head,0,.124,.077);
  for(const side of [-1,1]) {
    for(let i=0;i<5;i++) {
      lock(head,[[.022,.223-i*.004,-.014-i*.012],[side*.052,.203-i*.006,-.051-i*.003],
        [side*(.081+i*.003),.164-i*.006,-.032-i*.004],[side*.093,.114-i*.009,.010-i*.003],
        [side*(.049+i*.008),.127-i*.009,.087]],.013,.011,i%3,false);
    }
    for(let i=0;i<6;i++) {
      const offset=i*.012;
      lock(hairTail,[[side*(.022+offset),.04,-.020],[side*(.060+offset),-.095,.020+i*.005],
        [side*(.048+offset),-.220,.075-i*.007],[side*(.083+offset),-.355,.032+i*.009],
        [side*(.057+offset),-.44-i*.017,.064+i*.004]],.023,.019,i%3);
    }
    lock(hairTail,[[side*.014,.033,.024],[side*.037,-.071,.077],[side*.021,-.190,.096],
      [side*.057,-.294,.109],[side*.031,-.390,.097]],.036,.023,side===1?2:1);
    const ribbon = oval(hairTail,silk,side*.029,.027,.061,.033,.018,.009);
    ribbon.rotation.z=side*.31;
    lock(hairTail,[[side*.023,.031,.055],[side*.035,-.021,.076],[side*.050,-.046,.083]],.012,.007,1,false);
  }
  oval(hairTail,silk,0,.023,.070,.014,.013,.010);

  const skirts = [];
  for(let layer=0;layer<5;layer++) {
    const position=[],index=[];
    const segments=64,rows=13;
    for(let row=0;row<=rows;row++) {
      const t=row/rows;
      for(let j=0;j<segments;j++) {
        const angle=j/segments*Math.PI*2;
        const front=-Math.cos(angle);
        const fold=Math.sin(angle*11+layer*.73)+.40*Math.sin(angle*19-layer);
        const length=.34+layer*.080-.108*front;
        const radius=.115+(.155+layer*.013)*t**.84+.015*fold*t;
        position.push(Math.sin(angle)*radius,-length*t+.030*t**3*Math.sin(angle*7+layer),
          Math.cos(angle)*(radius*.74+.035*t));
        if(row<rows) {
          const a=row*segments+j,b=row*segments+(j+1)%segments;
          index.push(a,a+segments,b,b,a+segments,b+segments);
        }
      }
    }
    const layerPivot=bone(torso,0,.076-layer*.024,.001);
    const cloth=mesh(layerPivot,surface(position,index),layer%2?silk:fabric);
    const hem=position.slice(-segments*3);
    const trim=[];
    for(let j=0;j<segments;j++) {
      const i=j*3;
      trim.push(hem[i]*1.004,hem[i+1]+.005,hem[i+2]*1.004);
    }
    const hemIndices=[];
    for(let j=0;j<segments;j++) {
      const next=(j+1)%segments;
      hemIndices.push(j,next,j+segments,next,next+segments,j+segments);
    }
    mesh(cloth,surface(hem.concat(trim),hemIndices),silk,false);
    skirts.push(layerPivot);
  }

  const limbs=[];
  let flowerGrip;
  for(const side of [-1,1]) {
    const hip=bone(root,side*.087,.855,0);
    sculpt(hip,skin,[[-.411,.040,.052,-.005],[-.344,.051,.058,-.004],[-.215,.065,.071,.002],
      [-.091,.076,.077,.008],[.001,.073,.076,.009]]);
    const knee=bone(hip,0,-.40,0);
    sculpt(knee,skin,[[-.376,.026,.032,.008],[-.308,.031,.035,.012],[-.222,.043,.048,.018],
      [-.126,.052,.054,.017],[-.057,.045,.049,.006],[.007,.041,.051,-.005]]);
    const ankle=bone(knee,0,-.371,0);
    oval(ankle,leather,0,-.053,-.047,.041,.030,.091,true);
    oval(ankle,skin,0,-.022,-.020,.035,.030,.060);
    oval(ankle,silk,0,-.015,.009,.034,.010,.038);
    oval(ankle,leather,0,-.065,.026,.026,.019,.026);
    const arm=bone(torso,side*.157,.399,0);
    sculpt(arm,skin,[[-.243,.029,.032,0],[-.172,.032,.035,0],[-.081,.040,.041,0],[0,.042,.044,0]]);
    sculpt(arm,silk,[[-.104,.041,.042,0],[-.079,.055,.053,0],[-.026,.059,.056,0],
      [.016,.053,.051,0],[.031,.033,.033,0]]);
    const elbow=bone(arm,0,-.231,0);
    sculpt(elbow,skin,[[-.166,.021,.025,0],[-.098,.025,.029,0],[-.045,.032,.033,0],[.008,.030,.032,0]]);
    oval(elbow,skin,0,-.182,-.003,.025,.036,.018,true);
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*.010;
      const finger=oval(elbow,skin,x,-.214+Math.abs(i-1)*.003,-.006,.006,.024,.008);
      finger.rotation.z=x*7;
      finger.rotation.x=.22;
    }
    oval(elbow,skin,-side*.022,-.183,-.012,.009,.020,.010).rotation.z=-side*.53;
    if(side===1) flowerGrip=bone(elbow,0,-.193,-.012);
    limbs.push({side,hip,knee,ankle,arm,elbow});
  }

  function featherWing(parent) {
    const position=[],index=[],colors=[];
    const warm=new T.Color("#ddccb8");
    const pearl=new T.Color("#fbf7ff");
    const color=new T.Color();
    function feather(x,y,z,dx,dy,length,width,tone) {
      const first=position.length/3;
      const rows=12,columns=8;
      for(let i=0;i<=rows;i++) {
        const t=i/rows;
        const envelope=Math.max(.008,Math.sin(Math.PI*t**.75)**.78);
        for(let j=0;j<=columns;j++) {
          const u=(j/columns)*2-1;
          const barb=Math.sin(t*86-Math.abs(u)*3)*.13;
          const vane=u*width*envelope*(1+barb*Math.abs(u));
          position.push(x+dx*length*t-dy*vane+.027*t*t,y+dy*length*t+dx*vane,
            z+.092*t*t+.022*envelope*(1-u*u)+.002*barb);
          color.copy(warm).lerp(pearl,Math.min(1,.37+.40*t+.22*tone+.20*(1-Math.abs(u))));
          colors.push(color.r,color.g,color.b);
          if(i<rows && j<columns) {
            const a=first+i*(columns+1)+j,b=a+columns+1;
            index.push(a,b,a+1,a+1,b,b+1);
          }
        }
      }
    }
    for(let row=0;row<4;row++) {
      const count=[11,10,8,6][row];
      for(let i=0;i<count;i++) {
        const u=i/(count-1);
        const angle=1.59-u*.99;
        feather(.035+u*.33-row*.024,.005+Math.sin(u*2.45)*.224+row*.010,.010+row*.025,
          Math.cos(angle),-Math.sin(angle),.37+u*.21-row*.084,.054-row*.007,i%3*.42);
      }
    }
    const geometry=surface(position,index);
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    return mesh(parent,geometry,feathers);
  }

  const wings=[-1,1].map(side=>{
    const hinge=bone(torso,side*.074,.306,.085);
    const mirror=new T.Group();
    mirror.scale.x=side;
    hinge.add(mirror);
    featherWing(mirror);
    return {side,hinge};
  });
  return {root,torso,head,hairTail,skirts,limbs,flowerGrip,eyes,wings};
};
