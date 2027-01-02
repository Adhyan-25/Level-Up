import * as T from './three.module.js'
import {catalog,shell,halfW,halfD,height,lighting,groundShadow} from './models.js'

const pi=Math.PI, vec=(...args)=>new T.Vector3(...args)
const defaultAngle=.87, defaultTilt=.487
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const scaleOf=o=>o.size??1
const palettes=new Map(), tints=new Map()
function prototype(type,a,b) {
  const key=a+b
  if(!palettes.has(key)) palettes.set(key,new Map())
  const models=palettes.get(key)
  if(!models.has(type))models.set(type,catalog[type].make(a,b))
  return models.get(type)
}
function trimPalettes() {
  while(palettes.size>5) {
    const key=palettes.keys().next().value, models=palettes.get(key)
    for(const [type,model] of models) if(['desk','chair'].includes(type)) model.traverse(o=>{
      if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
    })
    palettes.delete(key)
  }
}
export function dimensions(o) {
  const {w,d}=catalog[o.type],c=Math.abs(Math.cos(o.r)),s=Math.abs(Math.sin(o.r))
  return [(c*w+s*d)*scaleOf(o),(c*d+s*w)*scaleOf(o)]
}
export function constrain(o,snap=false){
  const [w,d]=dimensions(o), round=n=>snap?Math.round(n*10)/10:n
  o.x=clamp(round(o.x),-halfW+w/2+.04,halfW-w/2-.04)
  o.z=clamp(round(o.z),-halfD+d/2+.04,halfD-d/2-.04)
}
function inside(o,x,z,margin=.15) {
  if(o.type==='rug')return false
  const {w,d}=catalog[o.type],c=Math.cos(o.r),s=Math.sin(o.r),dx=x-o.x,dz=z-o.z
  return Math.abs(dx*c-dz*s)<w*scaleOf(o)/2+margin&&Math.abs(dx*s+dz*c)<d*scaleOf(o)/2+margin
}
export function overlaps(obj,items) {
  const radius=(o,angle)=>{
    const {w,d}=catalog[o.type]
    return (w*Math.abs(Math.cos(o.r-angle))+d*Math.abs(Math.sin(o.r-angle)))*scaleOf(o)/2
  }
  return items.some(o=>{
    if(o===obj || (obj.type==='rug')!==(o.type==='rug'))return false
    for(const angle of [obj.r,obj.r+pi/2,o.r,o.r+pi/2]){
      const gap=(obj.x-o.x)*Math.cos(angle)-(obj.z-o.z)*Math.sin(angle)
      if(Math.abs(gap)>=radius(o,angle)+radius(obj,angle)-.008)return false
    }
    return true
  })
}
export function findSpot(obj,items) {
  let best,dist=Infinity
  const [w,d]=dimensions(obj)
  for(let x=-halfW+w/2+.04;x<=halfW-w/2-.035;x+=.1)
    for(let z=-halfD+d/2+.04;z<=halfD-d/2-.035;z+=.1) {
      const score=Math.hypot(x-obj.x,z-obj.z)
      if(score<dist&&!overlaps({...obj,x,z},items)){best={x,z};dist=score}
    }
  if(best)Object.assign(obj,best)
  return !!best
}
export function buildWorld(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setClearColor('#000000',0)
  const scene=new T.Scene(), stage=new T.Group(),objects=new T.Group()
  scene.add(stage,objects)
  const gridLines=[]
  for(let i=-28;i<=28;i++)gridLines.push(vec(i/10,0,-halfD),vec(i/10,0,halfD))
  for(let i=-24;i<=24;i++)gridLines.push(vec(-halfW,0,i/10),vec(halfW,0,i/10))
  const grid=new T.LineSegments(new T.BufferGeometry().setFromPoints(gridLines),new T.LineBasicMaterial({color:0xbcced5,transparent:true,opacity:.21}))
  grid.position.y=.03
  grid.visible=false;scene.add(grid)
  const frame=new T.Group(),lineMat=new T.MeshBasicMaterial({color:'#c2fa68',depthTest:false,transparent:true,opacity:.99})
  const lineGeo=new T.BoxGeometry(1,.01,1)
  for(const x of [-1,1])for(const z of [-1,1]) {
    for(const vertical of [true,false]){
      const line=new T.Mesh(lineGeo,lineMat)
      line.scale.set(vertical?.012:.17,1,vertical?.17:.012)
      line.position.set(x*(vertical?.5:.42),.047,z*(vertical?.42:.5))
      line.renderOrder=9999
      frame.add(line)
    }
  }
  scene.add(frame)
  const ortho=new T.OrthographicCamera(-5,5,5,-5,.05,80),pov=new T.PerspectiveCamera(73,1,.032,45)
  pov.rotation.order='YXZ'
  const ray=new T.Raycaster(),surface=new T.Plane(vec(0,1,0),0)
  let basis,room,aspect=1,zoom=1,angle=defaultAngle,tilt=defaultTilt,selected=-1,walking=false,needsPaint=false
  let width=0,screenHeight=0
  function request() {
    if(needsPaint)return
    needsPaint=true
    requestAnimationFrame(()=>{needsPaint=false; draw()})
  }
  function resize() {
    width=canvas.clientWidth;screenHeight=canvas.clientHeight
    if(!width||!screenHeight)return
    aspect=width/screenHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(2550000/width/screenHeight)))
    renderer.setSize(width,screenHeight,false)
    pov.aspect=aspect
    pov.fov=aspect<1?82:73
    pov.updateProjectionMatrix();request()
  }
  function updateCamera() {
    const dir=vec(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt))
    ortho.position.copy(dir).multiplyScalar(16)
    ortho.lookAt(0,0,0);ortho.updateMatrixWorld()
    const {walls,ceiling}=basis
    ceiling.visible=walking
    const sides=[dir.x,dir.z,-dir.x,-dir.z]
    walls.forEach((w,i)=>w.visible=walking||sides[i]>.015)
    if(walking)return
    const sx=Math.abs(Math.sin(defaultAngle)),sz=Math.abs(Math.cos(defaultAngle))
    const extentX=(halfW+.18)*sz+(halfD+.18)*sx
    const extentY=((halfW+.18)*sx+(halfD+.18)*sz)*Math.sin(defaultTilt)+(height+.32)/2*Math.cos(defaultTilt)
    const mobile=width<660
    const margin=Math.min(mobile?102:136,screenHeight*(screenHeight<390?.33:.25))
    const unit= Math.max(2*extentX/(width*(mobile?.941:.878)), 2*extentY/(screenHeight-margin))/zoom
    const mid=1.39*Math.cos(tilt)
    const radiusX=width*unit/2,radiusY=screenHeight*unit/2
    ortho.left=-radiusX;ortho.right=radiusX;ortho.top=mid+radiusY;ortho.bottom=mid-radiusY
    ortho.updateProjectionMatrix()
  }
  function draw() {
    if(!basis || !width || !screenHeight)return
    updateCamera()
    frame.visible=!walking && selected>=0 && !!room.objects[selected]
    grid.visible=!walking && api.snap
    if(frame.visible) {
      const o=room.objects[selected],{w,d}=catalog[o.type]
      frame.position.set(o.x,0,o.z)
      frame.rotation.y=o.r
      frame.scale.set(w*scaleOf(o)+.068,1,d*scaleOf(o)+.068)
      lineMat.color.set(overlaps(o,room.objects)?'#ff7456':'#c2fa68')
    }
    renderer.render(scene,walking?pov:ortho)
  }
  function rebuild(next) {
    room=next
    const a=room.primary,b=room.secondary
    const key=[a,b,room.floor,room.wall,room.sign,room.window,room.tiles,room.poster,room.brightness].join(':')
    if(basis?.key!==key){
      stage.clear()
      basis=shell(a,b,room);basis.key=key
      stage.add(basis.g)
    }
    objects.clear()
    trimPalettes()
    room.objects.forEach((item,index)=>{
      const holder=new T.Group()
      holder.userData.index=index
      const model=prototype(item.type,a,b).clone()
      if(item.tint){
        const color=new T.Color(item.tint)
        model.traverse(o=>{
          if(!o.isMesh || (o.material.map&&item.type!=='rug') || o.material.isMeshBasicMaterial)return
          const current=o.material.color
          const tintKey=o.material.uuid+item.tint
          if(!tints.has(tintKey)){
            const mat=o.material.clone()
            const strength=Math.max(.08,(current.r+current.g+current.b)/2)
            mat.color.lerp(color.clone().multiplyScalar(strength),.76)
            if(item.type==='rug')mat.color.copy(color).multiplyScalar(1.65)
            tints.set(tintKey,mat)
          }
          o.material=tints.get(tintKey)
        })
      }
      model.scale.setScalar(scaleOf(item))
      holder.add(model)
      const {w,d}=catalog[item.type]
      if(item.type!=='rug')groundShadow(holder,w*scaleOf(item),d*scaleOf(item),item.type,a,b)
      objects.add(holder);updateItem(index)
    })
    request()
  }
  function updateItem(i) {
    const o=room.objects[i],g=objects.children[i]
    g.position.set(o.x,o.type==='rug'?i*.00008:0,o.z);g.rotation.y=o.r;g.updateMatrixWorld();request()
  }
  function cast(e){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/width-1,y:1-2*(e.clientY-rect.top)/screenHeight},ortho)
  }
  function hit(e) {
    cast(e)
    const found=ray.intersectObjects(objects.children,true).find(hit=>!hit.object.userData.effect)
    if(!found)return -1
    let o=found.object
    while(o.parent!==objects)o=o.parent
    return o.userData.index
  }
  function point(e){cast(e);return ray.ray.intersectPlane(surface,vec())}
  function orbit(dx,dy){angle-=dx*.0065;tilt=clamp(tilt+dy*.005,.09,pi/2-.001);request()}
  function view(v) {
    angle=v==='top'?0:defaultAngle
    tilt=v==='top'?pi/2-.001:v==='low'?.19:defaultTilt
    setZoom(v==='top'?.96:1)
  }
  function setZoom(z){zoom=clamp(z,.55,2.4);request()}
  function canWalk(x,z) {
    return Math.abs(x)<halfW-.19 && Math.abs(z)<halfD-.19 && !room.objects.some(o=>inside(o,x,z))
  }
  function enter() {
    let spawn=null,dist=Infinity
    for(let x=-2.5;x<=2.5;x+=.16)for(let z=-2.1;z<=2.1;z+=.16){
      const score=(x-1.57)**2+(z-1.58)**2
      if(score<dist && canWalk(x,z)) {dist=score;spawn=vec(x,1.54,z)}
    }
    if(!spawn)return false
    pov.position.copy(spawn)
    pov.lookAt(-1.1,1.18,-.27)
    walking=true; request();return true
  }
  function turn(x,y){
    pov.rotation.y-=x
    pov.rotation.x=clamp(pov.rotation.x-y,-1.43,1.35)
    request()
  }
  function move(forward,right) {
    const yaw=pov.rotation.y, dx=Math.cos(yaw)*right-Math.sin(yaw)*forward,dz=-Math.sin(yaw)*right-Math.cos(yaw)*forward
    const p=pov.position
    if(canWalk(p.x+dx,p.z))p.x+=dx
    if(canWalk(p.x,p.z+dz))p.z+=dz
    request()
  }
  const api={
    resize,request,draw,rebuild,updateItem,hit,point,orbit,view,setZoom,enter,turn,move,
    select(index){selected=index;request()},
    exit(){walking=false;request()},
    get zoom(){return zoom},snap:false,
    get walking(){return walking}
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  return api
}
export function previews(a,b) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(344,260,false)
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,.01,100)
  lighting(scene,1.48)
  const rim=new T.DirectionalLight('#dec9ff',1.7)
  rim.position.set(-2,3,-2);scene.add(rim)
  const result={}
  for(const [type,entry] of Object.entries(catalog)){
    const model=prototype(type,a,b).clone()
    const bound=new T.Box3().setFromObject(model)
    const center=bound.getCenter(vec()),size=bound.getSize(vec())
    model.position.sub(center)
    scene.add(model)
    const multiplier=type==='desk'?-.55:type==='arcade'?.64:-.65
    cam.position.set(multiplier, type==='rug'?1.1:.485,1).multiplyScalar(8)
    cam.lookAt(0,0,0)
    cam.updateMatrixWorld()
    const exact=new T.Box3()
    model.traverse(o=>{
      if(!o.isMesh)return
      o.updateWorldMatrix(true,false)
      const matrix=new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld)
      const pos=o.geometry.attributes.position,p=vec()
      for(let i=0;i<pos.count;i++)exact.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(matrix))
    })
    const frame=exact.getSize(vec()),offset=exact.getCenter(vec())
    const extent=Math.max(frame.x/1.323,frame.y)*.617
    cam.top=extent+offset.y;cam.bottom=-extent+offset.y;cam.left=-1.323*extent+offset.x;cam.right=1.323*extent+offset.x
    cam.updateProjectionMatrix()
    renderer.render(scene,cam)
    result[type]=renderer.domElement.toDataURL()
    scene.remove(model)
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return result
}
