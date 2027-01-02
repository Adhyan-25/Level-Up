import * as T from './three.module.js'
import {chair,desk} from './workstation.js'
import {paint,glow,town,wood,textile,arcadeScreen,sign} from './art.js'

const pi=Math.PI, metal='#1c1b2c', edge='#37304c', feet='#171424'
export const halfW=2.8,halfD=2.4,height=2.96
const mats=new Map(), geos=new Map()
const cached=(map,key,build)=>{if(!map.has(key))map.set(key,build());return map.get(key)}
function material(color,lit=false) {
  if(color.isMaterial) return color
  return cached(mats,color+lit,()=>lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.74}))
}
const light=c=>material(c,true)
const shape=(id,make)=>cached(geos,id,make)
function add(parent,o,x,y,z) { parent.add(o);o.position.set(x,y,z);return o }
function group(parent,x=0,y=0,z=0){return add(parent,new T.Group(),x,y,z)}
function mesh(g,geo,mat,x,y,z) {return add(g,new T.Mesh(geo,material(mat)),x,y,z)}
function box(g,c,x,y,z,w,h,d,r=0) {
  const geometry=r ? shape([w,h,d,r].join(','),()=>{
    r=Math.min(r,w*.48,h*.48,d*.48)
    const geom=new T.BoxGeometry(w,h,d,5,5,5), {position,normal}=geom.attributes
    const p=new T.Vector3(),half=new T.Vector3(w/2-r,h/2-r,d/2-r)
    const low=half.clone().negate()
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i)
      const q=p.clone().clamp(low,half)
      const n=p.sub(q).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
      q.addScaledVector(n,r)
      position.setXYZ(i,q.x,q.y,q.z)
    }
    return geom
  }):shape('box',()=>new T.BoxGeometry(1,1,1))
  const obj=mesh(g,geometry,c,x,y,z)
  if(!r)obj.scale.set(w,h,d)
  return obj
}
function orb(g,c,x,y,z,w,h=w,d=w) {
  const obj=mesh(g,shape('orb',()=>new T.SphereGeometry(.5,16,12)),c,x,y,z)
  obj.scale.set(w,h,d)
  return obj
}
function tube(g,c,x,y,z,r,h,r2=r,n=24) {
  return mesh(g,shape('tube'+[r,h,r2,n],()=>new T.CylinderGeometry(r,r2,h,n)),c,x,y,z)
}
function print(g,texture,x,y,z,w,h,lit=false) {
  const mat=cached(mats,texture.uuid+lit,()=>lit?new T.MeshBasicMaterial({map:texture}):new T.MeshStandardMaterial({map:texture}))
  const plane=mesh(g,shape('plane',()=>new T.PlaneGeometry(1,1)),mat,x,y,z)
  plane.scale.set(w,h,1)
  return plane
}
function halo(g,c,x,y,z,w,h,opacity=.6,floor=false) {
  const mat=cached(mats,c+opacity,()=>new T.MeshBasicMaterial({map:glow(),color:c,transparent:true,opacity,depthWrite:false,blending:c==='#000000'?T.NormalBlending:T.AdditiveBlending}))
  const plane=mesh(g,shape('plane',()=>new T.PlaneGeometry(1,1)),mat,x,y,z)
  plane.userData.effect=true
  plane.scale.set(w,h,1)
  if(floor)plane.rotation.x=-pi/2
  return plane
}
export function groundShadow(g,w,d,type,a,b) {
  const round=['chair','plant','lamp','tower','table','bean'].includes(type)
  const map=paint('shadow'+round,256,256,(c,w,h)=>{
    c.fillStyle='#000'
    c.filter='blur(17px)'
    if(round){
      c.beginPath();c.arc(128,128,76,0,Math.PI*2);c.fill()
    }else c.fillRect(40,40,176,176)
  })
  const mat=cached(mats,map.uuid,()=>new T.MeshBasicMaterial({map,transparent:true,opacity:.63,depthWrite:false}))
  const plane=mesh(g,shape('plane',()=>new T.PlaneGeometry(1,1)),mat,0,.028,0)
  plane.userData.effect=true
  plane.scale.set(w*1.55,d*1.61,1)
  plane.rotation.x=-pi/2
  if(type==='desk'||type==='couch') {
    halo(g,type==='desk'?a:b,0,.032,.31,w*1.22,d*.85,.36,true)
  }
}
function couch(a,b) {
  const g=new T.Group()
  for(const i of [-1,1]) {
    for(const j of [-1,1])tube(g,feet,i*1.04,.1,j*.35,.055,.2,.034)
    box(g,'#625474',i*1.08,.435,0,.19,.52,.94,.08)
    box(g,'#746785',i*.48,.375,.079,.949,.22,.8,.095)
    box(g,'#80738e',i*.48,.675,-.28,.949,.55,.24,.093).rotation.x=-.14
    const p=group(g,i*.721,.635,.092)
    p.rotation.set(-.32,i*-.43,i*-.27)
    box(p,i>0?a:b,0,0,0,.437,.417,.195,.088)
    for(const k of [-1,0,1])box(p,i>0?'#ffd6b3':'#d5c5fa',k*.108,0,.099,.013,.31,.004).rotation.z=-.31
  }
  box(g,'#514263',0,.667,-.41,2.28,.591,.162,.065)
  box(g,'#493e5f',0,.224,0,2.31,.185,.91,.08)
  box(g,light(b),0,.147,.415,2.12,.014,.017)
  return g
}
function foliage(a,b) {
  const g=new T.Group()
  tube(g,'#e5cfbd',0,.21,0,.239,.404,.174)
  tube(g,'#ffede5',0,.414,0,.251,.058)
  tube(g,'#382837',0,.446,0,.229,.009)
  tube(g,'#a88b67',0,.05,0,.186,.044)
  for(let i=0;i<27;i++){
    const ang=i*2.4, qty=(i*.38197)%1
    const stem=group(g,Math.sin(ang)*.079,.427,Math.cos(ang)*.079)
    stem.rotation.y=ang
    const len=.56+qty*.65, lean=.23+.75*(1-qty)
    const leaf=group(stem)
    leaf.rotation.x=lean
    tube(leaf,'#174444',0,len*.31,0,.009,len*.62,.008,6)
    const geometry=shape('leaf',()=>{
      const geo=new T.PlaneGeometry(1,1,4,9), p=geo.attributes.position
      for(let idx=0;idx<p.count;idx++){
        const s=p.getY(idx)+.5,t=p.getX(idx)
        p.setXYZ(idx,t*Math.sin(s*pi)**.68,s,.38*s*s-.1*Math.abs(t))
      }
      geo.computeVertexNormals()
      return geo
    })
    const m=material(['#34aa83','#167b62','#2b847c','#529d64'][i%4])
    m.side=T.DoubleSide
    const blade=mesh(leaf,geometry,m,0,len*.33,0)
    blade.scale.set(.13+qty*.097,len*.66,.43)
    blade.rotation.set(-.05,i%2?.52:-.5,0)
  }
  return g
}
function books(g,x,y,z,n,a,b) {
  for(let j=0;j<n;j++){
    const h=.167+Math.cos(j*4)*.033
    box(g,[a,'#d5b38c',metal,b,'#dcd5f0'][j%5],x+j*.042,y+h/2,z,.04,h,.15)
    box(g,light('#ccc0bf'),x+j*.042,y+h*.73,z+.076,.029,.006,.002)
  }
}
function mascot(g,x,y,z,col) {
  const p=group(g,x,y,z)
  orb(p,col,0,.104,0,.206,.22,.178)
  orb(p,col,0,.235,0,.303,.243,.268)
  for(const j of [-1,1]) {
    tube(p,col,j*.078,.35,0,.005,.128,.069,8).rotation.z=j*-.3
    orb(p,feet,j*.056,.236,.12,.032,.05,.025)
    orb(p,'#f4bcaf',j*.091,.207,.099,.04,.021,.02)
    orb(p,col,j*.05,.036,.064,.086,.065,.082)
  }
  orb(p,'#37223e',0,.209,.132,.031,.018,.014)
}
function shelves(a,b) {
  const g=new T.Group()
  for(const j of [-1,1])for(const i of [-1,1])box(g,metal,.492*j,.67,.183*i,.042,1.34,.04,.009)
  for(let i=0;i<=3;i++){
    box(g,'#98685c',0,.122+i*.393,0,1.022,.054,.425,.013)
    box(g,light(i%2?a:b),0,.097+i*.393,.2,1,.012,.015)
  }
  books(g,-.411,.15,.032,9,a,b)
  books(g,.054,.548,.032,9,b,a)
  books(g,-.407,.94,0,11,b,a)
  mascot(g,.283,.94,0,'#f9d4ad')
  for(const j of [0,1]) {
    const x=j?-.214:.231,y=j?.681:.285
    box(g,'#48415a',x,y,.012,.385,.247,.32,.029)
    box(g,'#cec4db',x,y+.035,.173,.133,.03,.01,.004)
  }
  const p=group(g,-.305,1.338,0)
  p.scale.setScalar(.29);p.add(foliage())
  mascot(g,.211,1.337,0,'#e4dded')
  return g
}
function arcade(a,b) {
  const g=new T.Group()
  for(const i of [-1,1]) {
    box(g,metal,i*.387,.911,0,.045,1.821,.728,.02)
    box(g,light(i===1?b:a),i*.391,.916,.364,.027,1.781,.012)
    const emblem=group(g,i*.411,1,0)
    emblem.rotation.y=i*pi/2
    for(let j=0;j<5;j++){
      box(emblem,light(j%2?a:b),0,.31-.109*j,.008,.48,.053,.011).rotation.z=.52
    }
  }
  box(g,edge,0,.43,.012,.782,.838,.702,.036)
  box(g,feet,0,.442,.377,.402,.326,.049,.024)
  for(const i of [-1,1]) {
    box(g,light(a),i*.066,.504,.406,.069,.108,.019)
    box(g,feet,i*.066,.504,.417,.016,.074,.02)
  }
  box(g,feet,0,1.297,-.074,.749,.96,.516)
  box(g,metal,0,1.321,.202,.728,.63,.139,.033)
  print(g,arcadeScreen(a,b),0,1.318,.273,.627,.521,true)
  box(g,metal,0,1.731,.146,.762,.18,.442)
  print(g,sign(a),0,1.73,.37,.729,.139,true)
  box(g,light(b),0,.877,.218,.758,.021,.56)
  box(g,metal,0,.95,.208,.783,.134,.561,.021)
  for(const i of [-1,1]) {
    tube(g,'#aaaabb',i*.162-.096,1.081,.369,.013,.128)
    orb(g,light(i===1?a:b),i*.162-.096,1.145,.369,.078)
    for(let j=0;j<3;j++) tube(g,light([a,b,'#ffad65'][j]),i*.162+.012+j*.059,1.029,.41-j*.024,.024,.032)
  }
  return g
}
function rug(a,b) {
  const g=new T.Group()
  box(g,'#29243a',0,.011,0,2.85,.019,1.94,.007)
  print(g,textile(a,b),0,.022,0,2.849,1.94).rotation.x=-pi/2
  return g
}
function lamp(a,b) {
  const g=new T.Group()
  tube(g,metal,0,.037,0,.218,.072,.231)
  tube(g,edge,0,.765,0,.023,1.46,.035)
  tube(g,'#bd9669',0,1.419,0,.07,.108)
  orb(g,light('#ffe5b2'),0,1.564,0,.346,.329,.346)
  tube(g,metal,0,1.712,0,.079,.241,.304)
  tube(g,light(a),0,1.603,0,.286,.024,.301)
  return g
}
function ottoman(a,b) {
  const g=new T.Group()
  tube(g,metal,0,.154,0,.336,.274,.323,40)
  tube(g,light(b),0,.28,0,.333,.012,.335,40)
  tube(g,'#b68f77',0,.317,0,.393,.056,.397,48)
  tube(g,'#e6dce9',.175,.431,0,.056,.17,.045)
  tube(g,'#3a1626',.175,.518,0,.049,.006)
  mesh(g,shape('handle',()=>new T.TorusGeometry(.041,.01,8,18)), '#ece4eb',.225,.43,0)
  box(g,a,-.085,.366,.017,.208,.039,.282,.012).rotation.y=.21
  box(g,'#d5b6f3',-.092,.398,.021,.18,.026,.268,.009).rotation.y=-.124
  return g
}
function bed(a,b) {
  const g=new T.Group()
  box(g,metal,0,.171,0,1.55,.25,2.09,.044)
  box(g,edge,0,.538,-1.019,1.564,1.049,.118,.043)
  box(g,light(b),0,.951,-.948,1.458,.023,.023)
  box(g,'#e5d6ec',0,.389,0,1.51,.25,2.006,.102)
  box(g,'#524c72',0,.527,.314,1.569,.177,1.471,.085)
  for(const i of [-1,1])box(g,'#efe6ec',.365*i,.622,-.713,.675,.208,.413,.088).rotation.x=.2
  box(g,b,0,.604,.788,1.574,.146,.372,.063)
  return g
}
function tower(a,b) {
  const g=new T.Group()
  tube(g,metal,0,.026,0,.18,.052,.18)
  tube(g,edge,0,.9,0,.05,1.8,.05)
  for(let i=0;i<12;i++) tube(g,light(i>=6?a:b),0,.122+i*.145,0,.056,.142)
  return g
}
function bass(a,b) {
  const g=new T.Group()
  box(g,feet,0,.565,0,.368,1.13,.379,.022)
  box(g,edge,0,.574,.19,.341,1.058,.021,.01)
  for(const [y,r] of [[.267,.141],[.626,.141],[.928,.078]]) {
    tube(g,feet,0,y,.215,r,.038,r,36).rotation.x=pi/2
    mesh(g,shape('ring'+r,()=>new T.TorusGeometry(r*.92,.007,6,32)),light(y>.4?b:a),0,y,.239)
    tube(g,'#3f384a',0,y,.24,r*.48,.018,r*.79,28).rotation.x=pi/2
    orb(g,metal,0,y,.245,r,.072,r).rotation.x=pi/2
  }
  return g
}
function cinema(a,b) {
  const g=new T.Group()
  for(let i of [-1,1])for(let j of [-1,1])box(g,metal,i*.916,.085,j*.188,.072,.17,.067)
  box(g,edge,0,.327,0,2.032,.389,.51,.038)
  for(const i of [-1,1]) {
    box(g,'#95756c',i*.677,.327,.259,.632,.309,.014)
    box(g,'#d4c4b9',i*.677,.408,.275,.119,.019,.019)
    box(g,metal,i*.64,.552,0,.064,.065,.331,.019)
    box(g,metal,i*.64,.61,0,.068,.147,.059)
  }
  box(g,feet,0,.327,.258,.645,.29,.013)
  box(g,'#dfdee6',0,.34,.271,.453,.098,.016)
  box(g,light(b),0,.34,.281,.455,.014,.026)
  box(g,metal,0,1.145,0,1.869,1.067,.067,.026)
  box(g,light(a),0,1.143,-.038,1.735,.958,.018)
  print(g,town(),0,1.145,.035,1.821,1.018,true)
  box(g,light(a),0,.5,.261,1.987,.012,.014)
  return g
}
function bean(a,b) {
  const g=new T.Group()
  const geo=shape('bean',()=>{
    const geometry=new T.SphereGeometry(.5,36,26)
    const p=geometry.attributes.position
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
      const rear=Math.max(0,-z*2+.2)
      const soft=y>0?y*.54*Math.exp(-18*(x*x+z*z)):0
      p.setXYZ(j,x*1.023,Math.max(.006,.28+y*.64+rear*rear*.418-soft),z)
    }
    geometry.computeVertexNormals()
    return geometry
  })
  mesh(g,geo,'#8862ab',0,0,0)
  const cushion=box(g,a,0,.634,-.207,.404,.361,.137,.062)
  cushion.rotation.set(-.614,0,.076)
  for(const i of [-1,1])box(g,b,i*.193,.374,.398,.029,.013,.105,.006).rotation.set(.829,0,0)
  return g
}
export const catalog={
  desk:{name:'Gaming desk',w:2.55,d:.90,make:desk,cat:'Gear'},
  chair:{name:'Racing chair',w:.76,d:.79,make:chair,cat:'Seating'},
  couch:{name:'Lounge sofa',w:2.35,d:.96,make:couch,cat:'Seating'},
  arcade:{name:'Retro arcade',w:.82,d:.98,make:arcade,cat:'Gear'},
  plant:{name:'Paradise palm',w:.83,d:.83,make:foliage,cat:'Decor'},
  shelf:{name:'Display shelf',w:1.04,d:.44,make:shelves,cat:'Decor'},
  rug:{name:'Orbit rug',w:2.85,d:1.94,make:rug,cat:'Decor'},
  lamp:{name:'Floor lamp',w:.58,d:.58,make:lamp,cat:'Lights'},
  table:{name:'Coffee table',w:.79,d:.79,make:ottoman,cat:'Decor'},
  tower:{name:'RGB pillar',w:.36,d:.36,make:tower,cat:'Lights'},
  bed:{name:'Platform bed',w:1.57,d:2.1,make:bed,cat:'Seating'},
  cinema:{name:'TV console',w:2.04,d:.56,make:cinema,cat:'Gear'},
  bean:{name:'Beanbag',w:1.03,d:1,make:bean,cat:'Seating'},
  bass:{name:'Bass tower',w:.38,d:.49,make:bass,cat:'Gear'}
}
export function lighting(g,brightness=1) {
  const lamp=add(g,new T.DirectionalLight('#fff0e5',2*brightness),2,5,3)
  add(g,new T.HemisphereLight('#e1deff','#9e77d5',1.7*brightness),0,4,0)

}

function neon(g,a,b) {
  const mat=paint('controller'+a+b,850,544,(c,w,h)=>{
    c.lineCap='round';c.lineJoin='round'
    function draw(path,col) {
      c.shadowColor=col
      for(const [width,color,blur] of [[26,col,50],[20,col,27],[10,'#fff3f9',9]]){
        c.lineWidth=width;c.shadowBlur=blur;c.strokeStyle=color;c.stroke(path)
      }
    }
    draw(new Path2D('M 260 125 C 160 127 144 227 116 360 C 95 469 177 481 231 425 L 309 346 L 541 346 L 619 425 C 673 481 755 469 734 360 C 706 227 690 127 590 125 C 530 120 509 147 425 147 C 341 147 320 120 260 125 Z'),a)
    draw(new Path2D('M 205 242 H 326 M 265 183 V 301'),b)
    for(const [x,y] of [[551,264],[626,217]]) {
      const p=new Path2D();p.arc(x,y,22,0,pi*2);draw(p,b)
    }
    draw(new Path2D('M 393 285 H 455'),a)
  })
  halo(g,a,0,0,.018,2.1,1.21,.56)
  const panel=print(g,mat,0,0,.036,1.43,.916,true)
  panel.material.transparent=true
  panel.material.depthWrite=false
}
function hex(g,a,b) {
  const filled=[[-2,0],[-1,0],[-1,1],[0,0],[0,1],[1,0],[1,-1],[2,-1],[2,0],[3,-1]]
  for(const [i,j] of filled) {
    const x=(i+j*.5)*.277,y=j*.24
    const col=new T.Color(a).lerp(new T.Color(b),(i+2)/5)
    const shell=mesh(g,shape('hex',()=>new T.CylinderGeometry(.16,.16,.043,6)),edge,x,y,.039)
    shell.rotation.set(pi/2,0,0)
    const face=mesh(g,shape('tile',()=>new T.CylinderGeometry(.148,.148,.025,6)),light('#'+col.lerp(new T.Color('#fffcff'),i%2===0?.41:.08).getHexString()),x,y,.063)
    face.rotation.x=pi/2
  }
  halo(g,b,.16,0,.024,2.1,1.16,.38)
}
function panel(g,w,c,a,b,decor) {
  box(g,c,0,height/2,-.071,w,height,.142)
  box(g,metal,0,.075,.02,w,.15,.04)
  box(g,edge,0,height+.018,-.047,w,.036,.219)
  for(let i=0;i<2;i++) {
    const y=i===0?.154:height-.069
    box(g,light(i===0?a:b),0,y,.036,w,.022,.023)
    const map=paint('lightstrip'+i,4,160,(c,w,h)=>{
      const k=c.createLinearGradient(0,0,0,h)
      k.addColorStop(i,'rgba(255,255,255,0)')
      k.addColorStop(.5,'rgba(255,255,255,0.13)')
      k.addColorStop(1-i,'rgba(255,255,255,0.83)')
      c.fillStyle=k;c.fillRect(0,0,w,h)
    })
    const strip=print(g,map,0,i===0?.424:height-.339,.023,w,.547,true)
    strip.material=cached(mats,'line'+i+a+b,()=>new T.MeshBasicMaterial({map,color:i===0?a:b,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  }
  if(decor) {
    for(const i of [-1,1]) {
      const x=i*(w/2-.035)
      box(g,metal,x,height/2,.027,.071,height,.082)
      box(g,light(i===1?b:a),x,height/2,.07,.022,height,.012)
    }
  }
}
function windowFrame(g,a,b) {
  const width=3.54,h=1.63
  box(g,feet,0,0,.043,width+.172,h+.147,.092)
  print(g,town(),0,0,.091,width,h,true)
  for(const i of [-1,1]) {
    box(g,edge,0,i*(h/2+.034),.116,width+.149,.068,.111)
    box(g,metal,i*(width/2+.034),0,.109,.068,h,.093)
    box(g,feet,i*width/6,0,.116,.041,h,.069)
  }
  box(g,feet,0,.484,.127,width,.039,.067)
  box(g,'#393044',0,-h/2-.061,.148,width+.33,.068,.276)
  box(g,light(b),0,h/2+.015,.17,width,.022,.014)
}
function framedArt(g,a,b) {
  box(g,feet,0,0,.027,1.015,1.27,.05)
  const image=paint('poster'+a+b,544,708,(c,w,h)=>{
    c.fillStyle='#e7cdb4';c.fillRect(0,0,w,h)
    c.fillStyle='#181637';c.fillRect(22,22,w-44,h-44)
    const k=c.createLinearGradient(0,0,0,h);k.addColorStop(0,a);k.addColorStop(.9,b)
    c.fillStyle=k;c.beginPath();c.arc(w/2,284,211,0,Math.PI*2);c.fill()
    c.fillStyle='#181637'
    for(let i=0;i<11;i++)c.fillRect(27,252+i*24,w-54,i+3)
    for(let i=0;i<34;i++) {
      c.beginPath();c.moveTo(26,480+i*7)
      c.lineTo(135,329+i*7);c.lineTo(195,409+i*7);c.lineTo(338,238+i*7)
      c.lineTo(520,426+i*7);c.lineTo(520,675);c.lineTo(26,675);c.closePath()
      c.fill();c.strokeStyle=i%2?'#181637':'#f6c0ac';c.lineWidth=3;c.stroke()
    }
    c.fillStyle='#fff3de';c.font='900 italic 69px Arial';c.fillText('ASCENT',46,647)
  })
  print(g,image,0,0,.054,.963,1.22,true)
}
export function shell(a,b,room) {
  const g=new T.Group(), walls=[]
  const w=halfW*2,d=halfD*2
  const floor=group(g)
  box(floor,metal,0,-.117,0,w+.3,.225,d+.3,.043)
  box(floor,edge,0,-.048,0,w+.242,.09,d+.243,.012)
  print(floor,wood(room.floor),0,.001,0,w+.018,d+.018).rotation.x=-pi/2
  box(floor,light(a),0,-.128,halfD+.151,w+.212,.015,.013)
  box(floor,light(b),halfW+.151,-.128,0,.013,.015,d+.211)
  for(const [x,z,angle,len] of [[-halfW,0,pi/2,d+.284],[0,-halfD,0,w+.284],[halfW,0,-pi/2,d+.284],[0,halfD,pi,w+.284]]) {
    const wall=group(g,x,0,z)
    wall.rotation.y=angle
    const tint=['#403756','#262636','#6c5575','#8c8698'][room.wall]
    const index=walls.length
    panel(wall,len,tint,index%2?a:b,index%2?b:a,true)
    walls.push(wall)
  }
  const [left,rear,right,front]=walls
  // Fluted wall panels carry the controller sign.
  for(let i=0;i<19;i++)box(left,'#282036',.118+i*.092,1.52,.031,.062,2.646,.061,.007)
  if(room.sign)neon(group(left,1.005,2.128,.09),a,'#51dfff')
  if(room.tiles)hex(group(left,-1.22,2.117,.049),a,b)
  if(room.window)windowFrame(group(rear,.632,1.824),a,b)
  if(room.poster)framedArt(group(rear,-1.913,2.048),a,b)
  if(room.poster)framedArt(group(right,-.093,1.64),b,a)
  if(room.tiles)hex(group(front,1.14,1.68,.049),b,a)
  box(front,edge,-1.52,1.12,.023,1.16,2.244,.061)
  box(front,'#302a43',-1.52,1.089,.059,1.051,2.177,.036)
  box(front,light(b),-1.92,1.078,.087,.022,1.831,.026)
  box(front,'#c09f87',-1.148,1.057,.135,.18,.036,.087)
  const ceiling=group(g,0,height+.054,0)
  box(ceiling,edge,0,0,0,w+.14,.094,d+.14)
  for(const i of [-1,1])box(ceiling,light(i<0?a:b),0,-.051,i*1.14,3.94,.022,.032)
  lighting(g,room.brightness*.01)
  for(const [x,y,z,col,power,dist] of [[-2.01,1.87,-.88,a,9,3.65],[-1.8,1.78,1.28,b,8,3.4],[1.9,1.92,-1.68,b,12,4.41],[1.85,.88,1.69,a,5,3.32]])add(g,new T.PointLight(col,power*room.brightness*.01,dist,1.6),x,y,z)
  return {g,walls,ceiling}
}

