import * as T from './three.module.js';

const PI = Math.PI, V = T.Vector3;
const black = '#101020', rubber = '#171626', gunmetal = '#363448', alloy = '#696780', fabric = '#27253a';

// Pull the corners of a subdivided block onto a round-over, retaining flat faces.
function roundedBox(w, h, d, r) {
  if (!r) return new T.BoxGeometry(w,h,d);
  r = Math.min(r, Math.min(w,h,d) * .49);
  const geometry = new T.BoxGeometry(w,h,d,3,3,3);
  const { position, normal } = geometry.attributes;
  const corner = new V(w/2-r,h/2-r,d/2-r), high = new V(w/2,h/2,d/2);
  const center = new V(), offset = new V();
  for (let i = 0; i < position.count; i++) {
    offset.fromBufferAttribute(position,i);
    center.set(Math.sign(offset.x)*corner.x, Math.sign(offset.y)*corner.y, Math.sign(offset.z)*corner.z);
    for (const axis of ['x','y','z']) {
      offset[axis] = Math.abs(offset[axis]) > high[axis] * .9 ? Math.sign(offset[axis]) : 0;
    }
    offset.normalize();
    normal.setXYZ(i,offset.x,offset.y,offset.z);
    center.addScaledVector(offset,r);
    position.setXYZ(i,center.x,center.y,center.z);
  }
  return geometry;
}

// Parts are fixed to their object. Batch their transformed vertices by finish,
// so a row of LEDs, for instance, can draw in a single pass.
function builder() {
  const surfaces = new Map(), batches = new Map();
  const lit = color => {
    const key = 'lit'+color;
    if (!surfaces.has(key)) surfaces.set(key,new T.MeshBasicMaterial({color,toneMapped:false}));
    return surfaces.get(key);
  };
  function add(geo, finish, x=0,y=0,z=0, rx=0,ry=0,rz=0) {
    if (!finish.isMaterial) {
      if (!surfaces.has(finish)) surfaces.set(finish,new T.MeshStandardMaterial({color:finish,roughness:.6, metalness:.13}));
      finish = surfaces.get(finish);
    }
    if (!batches.has(finish)) batches.set(finish,[]);
    if (rx || ry || rz) geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')));
    geo.translate(x,y,z);
    batches.get(finish).push(geo);
  }
  const box = (c,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0) => add(roundedBox(w,h,d,r),c,x,y,z,rx,ry,rz);
  const cylinder = (c,x,y,z,r,h,rx=0,rz=0) => add(new T.CylinderGeometry(r,r,h,r<.038 ? 12 : 20),c,x,y,z,rx,0,rz);
  const ring = (c,x,y,z,r,thickness,yaw=0) => add(new T.TorusGeometry(r,thickness,5,r<.038 ? 16 : 28),c,x,y,z,0,yaw);
  function cord(c,r,points) {
    const path = new T.CatmullRomCurve3(points.map(p => new V(...p)));
    add(new T.TubeGeometry(path,points.length===2?1:points.length*3,r,6,false),c);
  }
  function finish(name) {
    const group = new T.Group();
    group.name = name;
    for (const [mat,parts] of batches) {
      const meshGeo = new T.BufferGeometry(), indices = [];
      let base = 0;
      for (const part of parts) {
        const count = part.attributes.position.count;
        if (part.index) {
          for (const index of part.index.array) indices.push(base+index);
        } else for (let i=0; i<count; i++) indices.push(base+i);
        base += count;
      }
      for (const key of ['position','normal','uv']) {
        if (!parts[0].attributes[key]) continue;
        const size = parts[0].attributes[key].itemSize;
        const data = new Float32Array(base*size);
        let offset = 0;
        for (const part of parts) {
          const attribute = part.attributes[key];
          if (attribute) data.set(attribute.array,offset);
          offset += part.attributes.position.count*size;
        }
        meshGeo.setAttribute(key,new T.BufferAttribute(data,size));
      }
      meshGeo.setIndex(indices);
      const mesh = new T.Mesh(meshGeo,mat);
      mesh.castShadow = mesh.receiveShadow = !mat.isMeshBasicMaterial && !mat.transparent;
      group.add(mesh);
    }
    return group;
  }
  return {add,box,cylinder,ring,cord,lit,finish};
}

function graphic(width,height,paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({map,toneMapped:false});
}

// One continuous vista across both tilted displays.
function sunset(ctx) {
  let seed = 31;
  const rand = () => ((seed = seed*16807 % 2147483647) / 2147483647);
  const paint = (top,bottom,colors) => {
    const gradient = ctx.createLinearGradient(0,top,0,bottom);
    colors.forEach((c,i) => gradient.addColorStop(i/(colors.length-1),c));
    return gradient;
  };
  ctx.fillStyle = paint(0,352,['#1a1359','#6237db','#ed3cae','#ff8092','#ffd88e']);
  ctx.fillRect(0,0,1920,540);
  for (let i=0;i<385;i++) {
    ctx.fillStyle = rand()<.6 ? '#ffcdef88' : '#fefbff';
    ctx.fillRect(rand()*1920,rand()*200,rand()*2.8,2);
  }
  for (const [x,y] of [[240,44],[308,21],[963,54],[1737,30]]) {
    const streak = ctx.createLinearGradient(x,y,x-125,y+54);
    streak.addColorStop(0,'#ffffff00');
    streak.addColorStop(1,'#fff4fc');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 2.7;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-125,y+54); ctx.stroke();
  }
  const sx = 1360;
  const halo = ctx.createRadialGradient(sx,191,135,sx,191,460);
  halo.addColorStop(0,'#ff726ccc'); halo.addColorStop(1,'#ff64b800');
  ctx.fillStyle = halo;
  ctx.fillRect(750,0,1170,380);
  ctx.save();
  ctx.beginPath(); ctx.arc(sx,198,144,0,2*PI); ctx.clip();
  ctx.fillStyle = paint(53,333,['#fffdde','#ffe282','#ff8e74']);
  ctx.fillRect(1216,48,288,131);
  for (let i=0;i<8;i++) ctx.fillRect(1216,181+i*23,288,19-i*1.7);
  ctx.restore();
  for(let i=0;i<61;i++){
    ctx.fillStyle = i%3 ? '#ffc8a750' : '#d66bff45';
    ctx.fillRect(rand()*1920,85+rand()*174,20+rand()*148,1+rand()*6);
  }
  function ridge(points,fill,rough=9) {
    ctx.beginPath(); ctx.moveTo(0,540);
    for(let i=1;i<points.length;i++){
      const [x,y] = points[i-1], [u,v] = points[i];
      for(let t=x;t<u;t+=8) ctx.lineTo(t,y+(t-x)/(u-x)*(v-y)+rand()*rough);
    }
    ctx.lineTo(1920,540); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  ridge([[0,174],[190,267],[435,129],[507,190],[554,158],[787,292],[912,217],[1104,293],[1185,266],[1370,331],[1615,226],[1690,259],[1920,136]],paint(140,345,['#7529ae','#ff6d9c']));
  ridge([[0,292],[196,186],[255,233],[340,198],[577,320],[730,236],[909,317],[1040,281],[1150,325],[1280,304],[1390,333],[1627,264],[1742,230],[1920,268]],paint(200,360,['#422291','#ce3eb5']));
  ridge([[0,217],[257,332],[319,311],[577,392],[804,309],[962,365],[1117,334],[1306,381],[1422,383],[1755,278],[1920,307]],paint(240,399,['#271767','#692aae']));
  ctx.fillStyle = paint(380,540,['#f76caf','#9f42ed','#362788']);
  ctx.fillRect(0,380,1920,160);
  for (let i=0; i<250; i++) {
    const y = rand()*159;
    ctx.fillStyle = i%2 ? '#ffb1a7bb' : '#ffa6df77';
    ctx.fillRect(i%3 ? rand()*1920 : sx-150+rand()*280,381+y,rand()*96,1+rand()*3);
  }
  const shore = x => 514 - Math.min(1,Math.abs(x-1300)/860)*188 + Math.sin(x/119)*27;
  ctx.fillStyle = '#151237';
  for(let x=0; x<1930; x+=4){
    const y = shore(x);
    ctx.fillRect(x,y,5,540-y);
    if (rand()<.7 || Math.abs(x-1300)<250) continue;
    const size = 10+rand()**3*141*(Math.abs(x-1300)/1040);
    for(let j=0;j<4;j++) {
      const w = size*(.06+.027*j), base = y-size*(.49-.17*j);
      ctx.beginPath(); ctx.moveTo(x-w,base); ctx.lineTo(x,base-size*.5);
      ctx.lineTo(x+w,base); ctx.closePath(); ctx.fill();
    }
  }
}


// Contact shadows and reflected light are baked into a single thin decal.
function deskLight(ctx,accent,secondary) {
  ctx.scale(400,400);
  ctx.translate(1.275,.45);
  function falloff(x,z,rx,rz,color,alpha) {
    ctx.save();
    ctx.translate(x,z);
    ctx.scale(rx,rz);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  falloff(.257,-.154,.64,.431,'#ff678c',.37);
  falloff(-.542,-.173,.56,.456,secondary,.44);
  falloff(.886,.03,.416,.479,secondary,.35);
  falloff(1.008,.175,.22,.28,accent,.35);
  falloff(-1.12,.155,.178,.175,accent,.28);
  for(const [x,z,r,d] of [
    [-.564,-.214,.303,.207],[.297,-.214,.303,.207],[-1.112,.117,.181,.188],
    [-.93,.047,.162,.163],[.638,.047,.162,.163],[1.018,-.068,.316,.481]
  ]) {
    falloff(x,z,r,d,'#06051a',1);
    falloff(x,z,.93*r,.92*d,'#06051a',.85);
  }
}

// A colored falloff brings out the edge of the light pipe around each fan.
function fanGlow(ctx,color) {
  const g = ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'transparent');
  g.addColorStop(.54,color);
  g.addColorStop(.86,'transparent');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,128,128);
}

function tower(build, accent, secondary) {
  const {box,ring,cylinder,cord,add,lit} = build;
  const ice = lit('#88f6ff'), pink = lit(accent), violet = lit(secondary);
  const glass = new T.MeshStandardMaterial({
    color:'#9386ea', opacity:.19, transparent:true, roughness:.1, depthWrite:false, side:T.DoubleSide
  });
  const x = 1.018, z = -.068;
  const front = z+.263, left=x-.168, rear = z-.263;
  for (const a of [-1,1]) for (const b of [-1,1]) {
    box(rubber,x+a*.119,.775,z+b*.216,.052,.031,.065,.006);
  }
  box(black,x,.834,z,.336,.095,.526,.01);
  box(fabric,x,1.357,z,.336,.037,.526,.007);
  box(gunmetal,x+.155,1.103,z,.026,.491,.519);
  box(fabric,x,1.103,rear+.01,.322,.494,.022);
  box(black,left+.018,1.104,rear+.013,.036,.518,.025);
  box(black,left+.017,1.104,front-.011,.034,.518,.025);
  box(black,x,1.108,front-.026,.31,.468,.047);
  box(violet,left-.001,.85,z,.003,.009,.489);
  box(pink,x,.85,front+.001,.307,.009,.003);
  box(glass,left-.003,1.115,z,.006,.45,.523);
  box(glass,x,1.115,front+.023,.329,.45,.005);

  const glows = new Map();
  for(const light of [pink,violet]) {
    const halo = graphic(128,128,c=>fanGlow(c,light===pink ? accent : secondary));
    Object.assign(halo,{transparent:true,opacity:.48,blending:T.AdditiveBlending,depthWrite:false});
    glows.set(light,halo);
  }
  // The intake and radiator fans have separate impellers and two light rings.
  function fan(px,py,pz,r,yaw,color,inner) {
    const side = yaw === 0 ? 0 : -1;
    const offset = (d,h=0) => [px+side*d,py+h,pz+(side?0:d)];
    cylinder(rubber,...offset(-.008),r,.016,side?0:PI/2,side?PI/2:0);
    cylinder(inner,...offset(.001),r*.78,.002,side?0:PI/2,side?PI/2:0);
    for(let j=0; j<8; j++) {
      const a = j*PI/4;
      const fanBlade = new T.CircleGeometry(1,9);
      fanBlade.scale(.17*r,.33*r,1).rotateZ(.59).translate(0,.49*r,0).rotateZ(a).rotateY(yaw);
      add(fanBlade,fabric,...offset(.003));
    }
    ring(color,...offset(.005),r*.92,r*.101,yaw);
    ring(ice,...offset(.009),r*.965,r*.031,yaw);
    cylinder(black,...offset(.005),r*.31,.009,side?0:PI/2,side?PI/2:0);
    ring(inner,...offset(.009),r*.29,r*.05,yaw);
    add(new T.PlaneGeometry(r*3.5,r*3.5),glows.get(color),...offset(.019),0,yaw);
  }
  for(let i=0; i<3; i++) {
    fan(x,.961+i*.152,front+.003,.072,0,[violet,pink,violet][i],[pink,violet,pink][i]);
  }
  for (const a of [-1,1]){
    for(const b of [-1,1]) {
      cylinder(alloy,x+a*.144,1.11+b*.201,front+.028,.005,.004,PI/2);
    }
  }
  // Visible internals, graphics card, power leads and the liquid cooling loop.
  box(rubber,x+.113,1.14,z-.043,.052,.364,.338);
  box(gunmetal,x+.04,.992,z-.061,.211,.046,.34,.005);
  box(violet,x-.068,.998,z-.061,.008,.01,.302);
  for (const a of [-1,1]){
    box(pink,x+.063,1.18,z+.03+a*.017,.034,.181,.013);
    cord(black,.011,[[x+.005,1.2,z-.11+a*.024],[x-.041,1.24,z-.08+a*.024],[x-.051,1.28,z+.038+a*.024],[x-.019,1.33,z+.082+a*.024]]);
    cord(gunmetal,.009,[[x-.037,.989,z+.054+a*.013],[x-.075,.94,z+.04+a*.013],[x-.067,.912,z+.083+a*.013],[x,.868,z+.093+a*.013]]);
  }
  fan(x+.039,1.18,z-.109,.084,-PI/2,pink,violet);
  fan(x-.087,1.186,z+.153,.078,-PI/2,violet,pink);
  fan(x-.087,1.014,z+.153,.078,-PI/2,pink,violet);
  for (let i=0; i<12; i++) box(black,x,1.376,rear+.045+i*.032,.242,.002,.012);
  for (const a of [-1,1]) box(black,x+.074+a*.03,1.376,front-.052,.03,.002,.011);
  cylinder(pink,x-.123,1.376,front-.052,.014,.003);
}

function keys(ctx,accent,secondary,keyPositions) {
  const g = ctx.createLinearGradient(0,0,960,295);
  g.addColorStop(0,accent);
  g.addColorStop(.55,secondary);
  g.addColorStop(1,'#51efff');
  ctx.fillStyle = g;
  ctx.fillRect(0,0,960,300);
  const layout = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,2],
    [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
    [1.8,1,1,1,1,1,1,1,1,1,1,1,2.2],
    [2.3,1,1,1,1,1,1,1,1,1,1,2.7],
    [1.2,1.2,1.2,6.6,1.2,1.2,1.2,1.2]
  ];
  const legends = ['~1234567890-=',' QWERTYUIOP[]',' ASDFGHJKL',' ZXCVBNM', ''];
  ctx.font = 'bold 23px sans-serif';
  for(let row=0;row<layout.length;row++) {
    let x=2;
    for(const [i,units] of layout[row].entries()) {
      const w = 63.7*units, y = row*60;
      ctx.fillStyle = '#11101d';
      ctx.beginPath();
      ctx.roundRect(x+2,y+2,w-4,56,10);
      ctx.fill();
      ctx.fillStyle = row===0 && i===0 ? accent : units>1 ? '#565075' : '#3a354d';
      ctx.beginPath();
      ctx.roundRect(x+5,y+5,w-10,43,8);
      ctx.fill();
      ctx.fillStyle = '#f6edff';
      ctx.fillText(legends[row][i] || '',x+11,y+30);
      keyPositions.push([x+2,y+2,w-4,56]);
      x += w;
    }
  }
}

function headphones(build, accent, secondary) {
  const {box,cord,lit,ring,cylinder} = build;
  const x = -1.112, z = .117;
  // Desk stand.
  cylinder(black,x,.772,z,.112,.023);
  cylinder(gunmetal,x,.924,z-.047,.017,.283);
  box(gunmetal,x,1.069,z,.069,.02,.131,.008);
  const arc = [[x-.101,.953,z],[x-.102,1.028,z],[x-.059,1.078,z],[x,1.091,z],[x+.059,1.078,z],[x+.102,1.028,z],[x+.101,.953,z]];
  cord(black,.017,arc);
  cord(lit(secondary),.004,arc.map(([x,y,z])=>[x,y,z+.016]));
  for(const side of [-1,1]) {
    cylinder(rubber,x+side*.076,.943,z,.065,.048,0,PI/2);
    cylinder(gunmetal,x+side*.111,.943,z,.061,.03,0,PI/2);
    ring(lit(accent),x+side*.128,.943,z,.043,.006,PI/2);
    cylinder(black,x+side*.129,.943,z,.03,.004,0,PI/2);
  }
  cord(gunmetal,.004,[[x-.118,.923,z+.018],[x-.108,.904,z+.11],[x-.034,.904,z+.15]]);
  box(black,x-.036,.904,z+.15,.043,.022,.024,.011);
}

export function desk(accent='#ff468f', secondary='#6e72ff') {
  const build = builder();
  const {add,box,cylinder,ring,cord,lit} = build;
  const pink=lit(accent), blue=lit(secondary);
  // Deep cantilever feet, angular braces and thin continuous edge lighting.
  for (const s of [-1,1]) {
    const x = s*1.066;
    box(black,x,.045,0,.147,.069,.794,.022);
    box(gunmetal,x,.091,-.046,.112,.052,.596,.015);
    for (const z of [-.31,.31]) box(rubber,x,.009,z,.113,.018,.11,.007);
    box(fabric,x,.387,-.053,.129,.623,.147,.016,-.39);
    box(black,x,.247,-.112,.088,.345,.079,.012,.813);
    box(blue,x,.39,.026,.052,.535,.011,.003,-.39);
    box(gunmetal,x,.672,0,.166,.069,.715,.013);
    box(pink,x,.047,.397,.095,.012,.006);
  }
  box(black,0,.626,-.29,2.186,.113,.085,.012);
  box(rubber,0,.708,0,2.519,.04,.872,.012);
  box(pink,0,.729,0,2.542,.014,.896,.007);
  box('#302b43',0,.747,0,2.55,.026,.9,.012);
  box(blue,0,.759,-.422,2.459,.005,.018);
  const reflections = graphic(1020,360,c=>deskLight(c,accent,secondary));
  Object.assign(reflections,{transparent:true,depthWrite:false});
  add(new T.PlaneGeometry(2.518,.87),reflections,0,.7608,0,-PI/2);

  const panorama = graphic(1920,540,sunset);
  for (let i=0;i<2;i++) {
    const sign = i*2-1, x = -.133 + sign*.432, z = -.185, yaw = -.21*sign;
    const point = (u,y,v) => [x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw)];
    box(black,...point(0,.777,-.03),.325,.035,.237,.013,0,yaw);
    box(gunmetal,...point(0,.942,-.064),.072,.342,.062,.011,0,yaw);
    box(black,...point(0,1.189,-.035),.311,.221,.065,.014,0,yaw);
    box(fabric,x,1.189,z,.866,.5,.048,.014,0,yaw);
    box(black,...point(0,1.189,.022),.862,.497,.009,.004,0,yaw);
    const screen = new T.PlaneGeometry(.84,.4725);
    const uv = screen.attributes.uv;
    for(let t=0;t<uv.count;t++) uv.setX(t,(uv.getX(t)+i)*.5);
    add(screen,panorama,...point(0,1.193,.027),0,yaw);
    box(blue,...point(.385,.95,.028),.03,.004,.003,0,0,yaw);
    box(pink,...point(0,1.422,-.025),.789,.009,.003,0,0,yaw);
    cord(black,.006,[point(0,1.139,-.078),point(.07,.87,-.105),point(.023,.768,-.161),[-.128,.766,-.385]]);
    // Near-field speakers
    const sx = i ? .638 : -.93, sz = .047;
    box(rubber,sx,.886,sz,.143,.251,.143,.016);
    for(const [y,r] of [[.852,.051],[.957,.025]]){
      cylinder(gunmetal,sx,y,sz+.073,r,.008,PI/2);
      ring(black,sx,y,sz+.079,r*.75,r*.16);
      ring(i?blue:pink,sx,y,sz+.082,r*.96,.003);
      cylinder(black,sx,y,sz+.08,r*.355,.011,PI/2);
    }
  }
  // Large soft mat, mechanical keyboard and split shell mouse.
  box(blue,-.136,.764,.238,1.345,.006,.367,.003);
  box('#15132b',-.136,.768,.238,1.336,.005,.356,.002);
  box(black,-.231,.784,.243,.551,.027,.186,.008);
  box(blue,-.231,.796,.243,.538,.005,.17,.002);
  const keyPositions = [];
  const caps = graphic(960,300,c=>keys(c,accent,secondary,keyPositions));
  for(const [px,py,w,h] of keyPositions) {
    const x=-.231+.53*((px+w/2)/960-.5), z=.243+.165*((py+h/2)/300-.5);
    const width=.53*w/960, depth=.165*h/300;
    box(black,x,.801,z,width,.009,depth);
    const face = new T.PlaneGeometry(width,depth);
    const uv = face.attributes.uv;
    for(let i=0;i<uv.count;i++) {
      uv.setXY(i,(px+uv.getX(i)*w)/960,1-(py+(1-uv.getY(i))*h)/300);
    }
    add(face,caps,x,.806,z,-PI/2);
  }
  box(fabric,-.231,.785,.376,.501,.032,.068,.013);
  box(pink,.296,.782,.225,.096,.013,.157,.005);
  box(gunmetal,.296,.802,.225,.098,.041,.163,.019);
  box(black,.296,.824,.181,.006,.004,.063);
  box(pink,.296,.825,.194,.012,.008,.024,.003);
  for (const s of [-1,1]) box(blue,.296+s*.012,.824,.256,.007,.002,.035,0,0,-s*.6);
  tower(build,accent,secondary);
  headphones(build,accent,secondary);
  return build.finish('Panorama desk');
}


// Cross sections describe an upholstered cushion in horizontal slices.
// Each row holds height, center X, center Z, width and depth in metres.
function cushion(rows) {
  const positions=[], indices=[], n=24;
  const softSquare = a => Math.sign(a)*Math.abs(a)**.56;
  rows.forEach(([y,x,z,w,d],row)=>{
    for(let j=0;j<n;j++){
      const a = 2*PI*j/n;
      positions.push(x+w*.5*softSquare(Math.cos(a)),y,z+d*.5*softSquare(Math.sin(a)));
      if (row>0) {
        const k = row*n+j, next = row*n+(j+1)%n;
        indices.push(k-n,k,next,next,next-n,k-n);
      }
    }
  });
  const end = (rows.length-1)*n;
  for(let j=1;j<n-1;j++) indices.push(0,j,j+1,end,end+j+1,end+j);
  const shape = new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function racingBack(build,accent,secondary) {
  const {add,box,cylinder,cord,lit} = build;
  const angle = -.154, base = -.179;
  const rearAt = y => base+(y-.445)*Math.tan(angle)-.044;
  const half = [[.218,0],[.24,.079],[.214,.266],[.273,.432],[.307,.54],[.303,.581],
    [.228,.665],[.183,.788],[.168,.853],[.132,.872]];
  const outline = [...half,...half.slice().reverse().map(([x,y])=>[-x,y])];
  const profile = new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
  for (const s of [-1,1]) {
    const cut = [[.052,.581],[.161,.588],[.134,.666],[.051,.65]];
    const hole = new T.Path(cut.map(([x,y])=>new T.Vector2(x*s,y)));
    hole.closePath();
    profile.holes.push(hole);
  }
  const shell = new T.ExtrudeGeometry(profile,{
    depth:.065,bevelEnabled:true,bevelThickness:.011,bevelSize:.011,bevelSegments:3
  });
  shell.translate(0,0,-.0325);
  add(shell,black,0,.445,base,angle);
  for (const side of [-1,1]) {
    const mirrored = rows => rows.map(([y,x,z,w,d])=>[y,x*side,z,w,d]);
    // Curved shoulder pads wrap around the bolsters and stop at the belt slots.
    add(cushion(mirrored([
      [.49,.205,-.153,.061,.081],[.54,.212,-.13,.092,.161],[.638,.198,-.119,.103,.202],
      [.772,.19,-.138,.117,.201],[.882,.212,-.168,.135,.186],[.974,.25,-.171,.126,.182],
      [1.005,.249,-.183,.131,.169],[1.062,.217,-.197,.089,.136],[1.104,.196,-.226,.052,.058]
    ])),fabric);
    add(cushion(mirrored([
      [.581,.249,-.118,.016,.04],[.63,.249,-.117,.038,.112],[.757,.237,-.136,.043,.123],
      [.897,.275,-.156,.044,.107],[.969,.302,-.166,.046,.115],[1.003,.301,-.17,.045,.103],
      [1.044,.278,-.184,.036,.085],[1.074,.238,-.208,.024,.039]
    ])),accent);
    cord(lit(accent),.008,mirrored([
      [.565,.172,-.058],[.643,.166,-.029],[.718,.163,-.029],[.764,.163,-.035],[.826,.17,-.055],[.926,.189,-.075],[.990,.198,-.111],[1.034,.19,-.131]
    ]).map(([y,x,z])=>[x,y,z]));
    // Rear shell trim is visible from the upper room view.
    const rail = [[.15,.507],[.174,.59],[.166,.728],[.209,.869],[.265,.99],[.252,1.029],[.187,1.106],[.138,1.237]];
    cord(accent,.011,rail.map(([x,y])=>[x*side,y,rearAt(y)]));
    cord(lit(accent),.006,rail.slice(1,-1).map(([x,y])=>[x*side,y,rearAt(y)-.009]));
    const frame = [[.047,1.014],[.172,1.02],[.143,1.117],[.042,1.097],[.047,1.014]];
    for(let i=1;i<frame.length;i++) {
      const [x0,y0]=frame[i-1], [x1,y1]=frame[i];
      cord(gunmetal,.009,[[x0*side,y0,rearAt(y0)],[x1*side,y1,rearAt(y1)]]);
      cord(gunmetal,.008,[[x0*side,y0,rearAt(y0)+.088],[x1*side,y1,rearAt(y1)+.088]]);
    }
    for(const y of [.536,.913]) cylinder(gunmetal,.13*side,y,rearAt(y)-.003,.012,.009,PI/2);
    // Head support accent running from the front around to the side
    cord(accent,.009,[[side*.226,1.085,-.244],[side*.197,1.138,-.258],[side*.159,1.277,-.275],[side*.127,1.301,-.286]]);
  }
  add(cushion([
    [.51,0,-.124,.298,.088],[.57,0,-.106,.322,.157],[.653,0,-.113,.301,.157],
    [.785,0,-.157,.32,.132],[.914,0,-.185,.371,.135],[.975,0,-.211,.381,.1],[1.002,0,-.226,.341,.075]
  ]),fabric);
  // Supple horizontal seams and low lumbar pillow.
  for(let i=0;i<4;i++) {
    const y = .76+i*.056, z = -.078-i*.013;
    cord(gunmetal,.0027,[[-.149,y+.027,z-.036],[0,y,z],[.149,y+.027,z-.036]]);
  }
  add(cushion([
    [.524,0,-.063,.269,.101],[.551,0,-.045,.339,.137],[.609,0,-.042,.35,.15],
    [.658,0,-.055,.31,.13],[.673,0,-.057,.257,.088]
  ]),rubber);
  add(cushion([
    [1.108,0,-.233,.248,.066],[1.14,0,-.222,.326,.124],[1.205,0,-.223,.35,.167],
    [1.259,0,-.25,.325,.125],[1.285,0,-.271,.273,.073]
  ]),fabric);
  for(const s of [-1,1]) {
    box(gunmetal,s*.091,.598,.025,.015,.113,.008,.004,.125,0,-.14*s);
    box(lit(secondary),s*.032,1.198,-.14,.078,.015,.012,.005,-.16,0,s*.52);
    box(lit(accent),s*.052,1.199,rearAt(1.199)-.003,.12,.026,.009,.004,angle,0,s*.52);
    box(secondary,s*.032,1.153,rearAt(1.153)-.002,.071,.014,.008,.003,angle,0,s*.52);
  }
  // Sculpted central spine on the back.
  add(cushion([
    [.475,0,-.221,.157,.058],[.554,0,-.231,.207,.086],[.733,0,-.269,.134,.088],
    [.88,0,-.294,.191,.079],[.954,0,-.295,.22,.058],[.981,0,-.298,.18,.034]
  ]),fabric);
  for(let i=0;i<3;i++) box(gunmetal,0,.889+i*.023,-.334+i*.002,.099+i*.013,.008,.012,.003);
  box(lit(secondary),0,.692,-.304,.012,.188,.006,.003,angle);
}

export function chair(accent='#ff468f', secondary='#6e72ff') {
  const build = builder();
  const {add,box,cylinder,ring,lit,cord} = build;
  // Twin-wheel casters, swept spider base, telescoping gas lift.
  for (let i=0; i<5; i++) {
    const a=i*PI*.4, x=Math.sin(a), z=Math.cos(a);
    const at = (r,y,off=0) => [x*r+z*off,y,z*r-x*off];
    box(fabric,...at(.17,.133),.064,.039,.311,.013,.207,a);
    box(gunmetal,...at(.278,.103),.064,.044,.097,.014,.193,a);
    box(accent,...at(.224,.143),.019,.005,.103,.002,.207,a);
    cylinder(black,...at(.301,.082),.02,.047);
    for(const s of [-1,1]){
      const wheel = new T.CylinderGeometry(.037,.037,.026,16);
      add(wheel,black,...at(.314,.037,.021*s),0,a,PI/2);
      ring(gunmetal,...at(.314,.037,.034*s),.022,.004,a+PI/2);
    }
  }
  cylinder(rubber,0,.155,0,.083,.061);
  cylinder(fabric,0,.223,0,.051,.101);
  cylinder(lit(secondary),0,.269,0,.052,.012);
  cylinder(alloy,0,.318,0,.034,.091);
  cylinder(black,0,.376,0,.096,.057);
  box(black,0,.401,.008,.398,.054,.379,.017);
  // Seat and lateral leg supports.
  add(cushion([
    [.4,0,.024,.454,.433],[.428,0,.027,.541,.501],[.454,0,.031,.564,.541],
    [.49,0,.032,.562,.55],[.516,0,.026,.498,.534],[.527,0,.019,.378,.458]
  ]),fabric);
  for(const s of [-1,1]) {
    add(cushion([
      [.443,.234*s,.02,.091,.454],[.477,.238*s,.028,.114,.512],[.516,.236*s,.031,.113,.488],
      [.554,.239*s,-.015,.113,.395],[.577,.234*s,-.051,.077,.297],[.581,.227*s,-.083,.03,.162]
    ]),rubber);
    cord(accent,.011,[[.191*s,.524,-.116],[.206*s,.578,-.051],[.226*s,.584,.087],[.236*s,.569,.164],[.239*s,.534,.25],[.239*s,.483,.289]]);
    // Arm rests, mounting hinges and adjustment buttons.
    box(black,.263*s,.421,.021,.17,.048,.082,.013);
    box(fabric,.322*s,.504,.014,.051,.174,.069,.009,.099);
    box(alloy,.322*s,.604,.026,.028,.073,.044,.006,.099);
    box(gunmetal,.322*s,.647,.038,.077,.041,.208,.016);
    box(rubber,.322*s,.671,.044,.093,.039,.247,.018);
    box(lit(secondary),.322*s,.651,.144,.045,.009,.009,.004);
    box(black,.261*s,.504,-.178,.038,.132,.126,.017,.193);
    cylinder(gunmetal,.284*s,.513,-.17,.047,.018,0,PI/2);
    ring(lit(accent),.295*s,.513,-.17,.031,.004,PI/2);
  }
  racingBack(build,accent,secondary);
  return build.finish('Apex racing chair');
}





