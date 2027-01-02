import * as T from './vendor/three.module.min.js'
import {items,initial,W,D,H,makeLights,object,shell,wallpapers} from './model.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const world=$('world'),stage=$('stage'),panel=$('panel'),aside=document.querySelector('aside')
const V=T.Vector3,deg=Math.PI/180,clamp=T.MathUtils.clamp
const key='rigroom.midnight.v1'
let config=initial(),before=[],after=[],storage=true
try{
 let previous=JSON.parse(localStorage.getItem(key))
 if(previous&&Array.isArray(previous.scene)&&previous.scene.every(x=>items[x.type]))config=previous
} catch{storage=false}
let renderer,thumb
try{
 renderer=new T.WebGLRenderer({canvas:world,alpha:true,antialias:true,powerPreference:'high-performance'})
 thumb=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
}catch(error){$('fallback').hidden=false;throw error}
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const scene=new T.Scene(),ortho=new T.OrthographicCamera(-4,4,4,-4,.02,100),eye=new T.PerspectiveCamera(72,1,.025,60)
const ambient=makeLights(),pink=new T.PointLight(0xfd4777,4.1,4),cool=new T.PointLight(0x676cff,5.1,4.6)
pink.position.set(-2.44,1.558,-.61);cool.position.set(.4,2.43,-1.861)
scene.add(ambient,pink,cool)
let env,structure='',models=new Map(),selected=null,mode='',snap=false,walking=false,redraw=false,hover=null
let view='3d',angle=.742,pitch=.504,zoom=1,pan=new V()
const wallItem=o=>items[o.type][6]==='wall',matItem=o=>items[o.type][6]==='mat'
const active=()=>config.scene.find(o=>o.id===selected)
const data=()=>JSON.stringify(config)
let toastTimer
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2200)}
function persist(){
 $('roomTitle').textContent=config.name
 $('undo').disabled=!before.length;$('redo').disabled=!after.length
 try{localStorage.setItem(key,data());storage=true}catch{storage=false}
 $('status').lastElementChild.textContent=storage?'Saved':'Session only'
 $('status').title=storage?'Saved on this device':'Storage unavailable'
}
function commit(prior){
 if(prior!==data()){
 before.push(prior);if(before.length>80)before.shift()
 after=[];persist()
 }
}
function update(fn,refresh=true){
 const prev=data()
 fn()
 build()
 commit(prev)
 if(refresh)showPanel()
}
function undo(redo=false){
 const src=redo?after:before,dst=redo?before:after
 if(!src.length)return
 dst.push(data());config=JSON.parse(src.pop())
 if(selected!==null&&!active()){selected=null;mode=''}
 persist();build();showPanel()
}
function mark(){
 if(redraw)return
 redraw=true
 requestAnimationFrame(()=>{
 redraw=false
 draw()
 })
}
function position(o,model=models.get(o.id)){
 let {x,z,r,s}=o
 if(wallItem(o)){
 model.rotation.y=r*Math.PI/2
 model.position.set([x,-W/2,-x,W/2][r],z,[-D/2,-x,D/2,x][r])
 model.visible=walking||env.walls[r].visible
 }else{
 model.position.set(x,0,z);model.rotation.y=r*deg
 }
 model.scale.setScalar(s)
}
function build(){
 const sig=[config.floor,config.accent,config.wall].join()
 if(sig!==structure){
 if(env){
 scene.remove(env.base,...env.walls,env.top)
 for(let ob of [env.base,...env.walls])ob.traverse(child=>{if(child.geometry?.attributes?.color)child.geometry.dispose()})
 }
 env=shell(config);structure=sig
 scene.add(env.base,...env.walls,env.top)
 }
 $('tint').style.background=config.accent
 let intensity=config.power/100
 pink.color.set(config.accent)
 cool.intensity=5.2*intensity;pink.intensity=4.4*intensity
 ambient.children.forEach((l,i)=>l.intensity=[1.266,1.904,1.512][i]*(.27+intensity*.796))
 env.grid.visible=snap&&!walking
 for(let [id,obj] of models)if(!config.scene.some(o=>o.id===id)){scene.remove(obj);models.delete(id)}
 for(let o of config.scene){
 let obj=models.get(o.id)
 const accent=['station','smallDesk','cabinet','shelf','tower','speakers','arcade','hex','floating'].includes(o.type)?config.accent:'#ac62ff'
 let hash=[o.type,o.c,accent,o.display].join()
 if(!obj||obj.userData.hash!==hash){
 if(obj)scene.remove(obj)
 obj=object(o.type,o.c,accent,false,o.display)
 obj.userData={id:o.id,hash}
 models.set(o.id,obj);scene.add(obj)
 }
 position(o,obj)
 }
 highlight();mark()
}
const outline=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xc5fd69,transparent:true,opacity:.94,depthTest:false}))
outline.renderOrder=200
scene.add(outline)
function highlight(){
 let o=active()
 renderer.shadowMap.needsUpdate=true
 outline.visible=!!o&&!walking
 if(!outline.visible)return
 let root=models.get(o.id),spec=items[o.type],wall=wallItem(o)
 let w=spec[2]*.5+.07,d=spec[3]*.5+.07,l=Math.min(w,d)*.41
 let pts=[]
 for(let x of [-1,1])for(let z of [-1,1]){
 let point=(u,v)=>wall?new V(x*u,z*v,.09):new V(x*u,.043,z*v)
 pts.push(point(w,d-l),point(w,d),point(w,d),point(w-l,d))
 }
 outline.geometry.dispose();outline.geometry=new T.BufferGeometry().setFromPoints(pts)
 outline.position.copy(root.position);outline.scale.copy(root.scale);outline.rotation.copy(root.rotation)
}
function camera(){
 const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h
 if(walking){eye.aspect=aspect;eye.updateProjectionMatrix();return}
 const compact=w<590
 const span=W*Math.abs(Math.cos(angle))+D*Math.abs(Math.sin(angle))+.5
 const high=(D*Math.abs(Math.cos(angle))+W*Math.abs(Math.sin(angle))+.412)*Math.sin(pitch)+(H+.48)*Math.cos(pitch)
 let scale=Math.min((w-(compact?22:70))/span,(h-(compact?106:121))/high)*zoom
 scale=Math.max(1,scale)
 ortho.right=w/2/scale;ortho.left=-ortho.right;ortho.top=h/2/scale;ortho.bottom=-ortho.top
 ortho.updateProjectionMatrix()
 const target=new V(0,1.361,0).add(pan)
 ortho.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(20).add(target)
 ortho.lookAt(target);ortho.updateMatrixWorld()
 $('percent').textContent=Math.round(zoom*100)+'%'
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3200000/Math.max(1,stage.clientWidth*stage.clientHeight))))
 renderer.setSize(stage.clientWidth,stage.clientHeight,false)
 camera();mark()
}
new ResizeObserver(resize).observe(stage)
function draw(){
 env.walls.forEach((ob,i)=>{
 const visible=walking||pitch<1.542&&Math.cos(angle-i*Math.PI/2)>-.035
 if(ob.visible!==visible)renderer.shadowMap.needsUpdate=true
 ob.visible=visible
 })
 env.top.visible=walking
 for(let o of config.scene)if(wallItem(o))models.get(o.id).visible=env.walls[o.r].visible
 if(!walking&&active()&&wallItem(active()))outline.visible=env.walls[active().r].visible
 renderer.render(scene,walking?eye:ortho)
}
function setView(name){
 view=name
 const a={plan:[0,1.5707],left:[Math.PI/2,.285],front:[0,.292],'3d':[.742,.504]}[name]
 angle=a[0];pitch=a[1];pan.set(0,0,0);zoom=1
 let label=document.querySelector('[data-view="'+name+'"]')
 $('view').innerHTML=label.children[0].outerHTML+'<span>'+label.textContent+'</span><i>'+icon('down')+'</i>'
 $('views').hidden=true;camera();mark()
}
function orbit(dx,dy){
 if(view!=='3d'){
 $('view').innerHTML=icon('cube')+'<span>3D View</span>'+icon('down');view='3d'
 }
 angle-=dx*.009;pitch=clamp(pitch+dy*.007,.067,1.56)
 camera();mark()
}
function setZoom(z){zoom=clamp(z,.55,2.95);camera();mark()}
$('view').onclick=()=>$('views').hidden=!$('views').hidden
$('views').onclick=e=>{let b=e.target.closest('[data-view]');if(b)setView(b.dataset.view)}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#tools'))$('views').hidden=true})
$('in').onclick=()=>setZoom(Math.round(zoom*10+1)/10)
$('out').onclick=()=>setZoom(Math.round(zoom*10-1)/10)
$('percent').onclick=()=>{pan.set(0,0,0);setZoom(1)}
$('fit').onclick=()=>setView('3d')
$('grid').onclick=()=>{
 snap=!snap;$('grid').setAttribute('aria-pressed',snap)
 env.grid.visible=snap
 toast(snap?'Grid snap on · 25 cm':'Grid snap off');mark()
}
$('undo').onclick=()=>undo()
$('redo').onclick=()=>undo(true)
function extent(o){
 let a=o.r*deg,w=items[o.type][2]*o.s/2,d=items[o.type][3]*o.s/2
 let c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
 return wallItem(o)?[w,d]:[w*c+d*s,d*c+w*s]
}
function bounds(o,grid=false){
 const [u,v]=extent(o)
 let w=wallItem(o)?(o.r%2?D:W):W
 if(grid&&snap){o.x=Math.round(o.x*4)/4;o.z=Math.round(o.z*4)/4}
 o.x=clamp(o.x,u-w/2+.021,w/2-u-.021)
 o.z=wallItem(o)?clamp(o.z,v+.188,H-v-.132):clamp(o.z,v-D/2+.021,D/2-v-.021)
}
function overlap(o,other){
 if(o.id===other.id||!!wallItem(o)!==!!wallItem(other)||!!matItem(o)!==!!matItem(other))return false
 if(wallItem(o)&&o.r!==other.r)return false
 let [a,b]=extent(o),[c,d]=extent(other)
 return Math.abs(o.x-other.x)<a+c+.028&&Math.abs(o.z-other.z)<b+d+.028
}
function findSpace(o){
 let goalX=o.x,goalZ=o.z
 let min=Infinity,x=goalX,z=goalZ,wall=wallItem(o)
 for(let i=-12;i<=12;i++)for(let j=wall?2:-10;j<=(wall?11:10);j++){
 o.x=i*.25;o.z=j*.25;bounds(o)
 let score=Math.hypot(goalX-o.x,goalZ-o.z)+config.scene.filter(other=>overlap(o,other)).length*14
 if(score<min){min=score;x=o.x;z=o.z}
 }
 o.x=x;o.z=z
}
const ray=new T.Raycaster()
function point(x,y){
 const r=world.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),ortho)
}
function getHit(x,y){
 point(x,y)
 let result=ray.intersectObjects([...models.values()],true)
 for(let p of result){
 if(p.object.userData.ignore)continue
 let obj=p.object
 while(obj.parent&&obj.parent!==scene)obj=obj.parent
 if(obj.visible&&obj.userData.id!==undefined)return obj.userData.id
 }
 return null
}
function projected(o,x,y){
 point(x,y)
 const wall=wallItem(o),m=wall?env.walls[o.r]:null
 let n=wall?new V(0,0,1).applyQuaternion(m.quaternion):new V(0,1,0)
 let plane=new T.Plane().setFromNormalAndCoplanarPoint(n,wall?m.position:new V())
 let p=ray.ray.intersectPlane(plane,new V())
 if(!p)return null
 if(wall)m.worldToLocal(p)
 return {x:p.x,z:wall?p.y:p.z}
}
function add(type,coords,copy){
 if(config.scene.length>=100){toast('100 objects in this room');return}
 let o={type,c:items[type][4],x:0,z:.772,r:0,s:1,...copy,id:Math.max(0,...config.scene.map(x=>x.id))+1}
 if(wallItem(o)){
 if(pitch>1.54)setView('3d')
 if(!copy){o.r=(Math.round(angle/(Math.PI/2))%4+4)%4;o.z=1.554}
 if(coords){
 for(let i=0;i<4;i++)if(env.walls[i].visible){
 const p=projected({...o,r:i},...coords)
 if(p&&Math.abs(p.x)<(i%2?D:W)/2&&p.z>=0&&p.z<=H)o.r=i
 }
 }
 }
 if(coords){
 Object.assign(o,projected(o,...coords));bounds(o,true)
 }else findSpace(o)
 update(()=>{config.scene.push(o);selected=o.id;mode='edit';aside.hidden=false;$('open').hidden=true})
 if(wallItem(o))toast('Wall piece added · Drag along the wall')
}
function rotate(direction){
 let o=active();if(!o)return
 update(()=>{
 if(wallItem(o)){
 o.r=(o.r+direction+4)%4
 angle=o.r*Math.PI/2+.39;pitch=.418;pan.set(0,0,0);zoom=1;view='3d';camera()
 $('view').innerHTML=icon('cube')+'<span>3D View</span>'+icon('down')
 }else o.r=(o.r+direction*15+360)%360
 bounds(o)
 })
}
function remove(){
 let o=active();if(!o)return
 update(()=>{config.scene=config.scene.filter(z=>z!==o);selected=null;mode=''})
}
function select(id=null){
 selected=id;mode=id!==null?'edit':''
 if(id!==null){aside.hidden=false;$('open').hidden=true}
 showPanel();highlight();mark()
}
function showLibrary(show){
 aside.hidden=!show;$('open').hidden=show;select()
}
$('close').onclick=()=>showLibrary(false)
$('open').onclick=()=>showLibrary(true)
for(let id of ['room','light'])$(id).onclick=()=>{
 if(mode===id)return showLibrary(true)
 selected=null;mode=id
 aside.hidden=false;$('open').hidden=true
 showPanel();highlight();mark()
}
let tab='Gear',previewCache=new Map(),queue=[],generating=false
thumb.setSize(328,258,false)
const photoScene=new T.Scene(),photoCam=new T.OrthographicCamera(-1,1,1,-1,.01,40)
photoScene.add(makeLights(true))
function thumbnail(type,c,display){
 const id=type+c+display
 if(previewCache.has(id))return previewCache.get(id)
 let o=object(type,c,'#a451ff',true,display);o.updateMatrixWorld(true)
 const b=new T.Box3()
 o.traverse(m=>{
 if(m.isMesh&&!m.userData.ignore){
 m.geometry.computeBoundingBox()
 b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld))
 }
 })
 let t=b.getCenter(new V())
 let chair=type==='chair',flat=items[type][6]==='mat',wall=items[type][6]==='wall'
 photoCam.position.set(wall?-.38:chair?1.04:-.729,wall?.21:flat?1.1:.639,1.135).normalize().multiplyScalar(10).add(t)
 photoCam.lookAt(t);photoCam.updateMatrixWorld()
 b.applyMatrix4(photoCam.matrixWorldInverse)
 let dims=b.getSize(new V()),span=Math.max(dims.x/1.27,dims.y)*.55
 photoCam.left=-span*1.27;photoCam.right=span*1.27;photoCam.top=span;photoCam.bottom=-span;photoCam.updateProjectionMatrix()
 photoScene.add(o);thumb.render(photoScene,photoCam);photoScene.remove(o)
 const src=thumb.domElement.toDataURL()
 previewCache.set(id,src)
 if(previewCache.size>90)previewCache.delete(previewCache.keys().next().value)
 return src
}
function paintQueue(){
 if(!queue.length){generating=false;return}
 let [el,type]=queue.shift()
 if(el.isConnected)el.src=thumbnail(type,items[type][4])
 requestAnimationFrame(paintQueue)
}
const tags={
 greenPot:'plant foliage tree flower',station:'gaming pc computer desk monitor keyboard setup rgb',
 chair:'office seat gaming',smallDesk:'desk computer gaming monitor ultrawide pc',cabinet:'TV screen media console',
 hex:'led rgb nanolight wall',couch:'couch seat lounge',frame:'poster wall art',tower:'led light',
 windowView:'window night skyline wall',rug:'carpet mat floor',roundRug:'carpet mat floor',speakers:'audio speaker music',floating:'books plant wall'
}
function library(){
 let search=$('search').value.trim().toLowerCase()
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',!search&&b.dataset.tab===tab);b.setAttribute('aria-pressed',!search&&b.dataset.tab===tab)})
 let catalog=$('catalog')
 catalog.replaceChildren();catalog.scrollTop=0;catalog.scrollLeft=0;queue=[]
 for(let [type,[label,cat]] of Object.entries(items)){
 if(search?![type,label,cat,tags[type]].join(' ').toLowerCase().includes(search):cat!==tab)continue
 let el=document.createElement('button')
 el.className='tile'
 el.title='Add '+label.toLowerCase()
 el.innerHTML='<span><img alt="" draggable="false"></span><i class="add">'+icon('plus')+'</i><strong>'+label+'</strong>'
 let img=el.querySelector('img');queue.push([img,type])
 let drag=null,skip=false,ghost
 el.onpointerdown=e=>{
 skip=false
 if(e.button!==0)return
 drag=[e.clientX,e.clientY]
 el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
 if(!drag)return
 if(!ghost&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>10){
 skip=true
 ghost=img.cloneNode();ghost.id='drag';document.body.append(ghost)
 }
 if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'}
 }
 el.onpointerup=e=>{
 drag=null
 if(ghost){
 ghost.remove();ghost=null
 if(document.elementFromPoint(e.clientX,e.clientY)===world)add(type,[e.clientX,e.clientY])
 }
 }
 el.onpointercancel=()=>{drag=null;ghost?.remove();ghost=null}
 el.onclick=e=>{if(!skip||e.detail===0)add(type)}
 catalog.append(el)
 }
 if(!queue.length)catalog.innerHTML='<div class="empty">No matching objects</div>'
 if(!generating){generating=true;requestAnimationFrame(paintQueue)}
}
$('tabs').onclick=e=>{let b=e.target.closest('[data-tab]');if(b){tab=b.dataset.tab;$('search').value='';library()}}
$('search').oninput=library
const btn=(name,id,action,cls='frameBtn')=>'<button class="'+cls+'" id="'+action+'">'+icon(id)+name+'</button>'
const colors=['#312e43','#605576','#e0dee9','#8754d6','#e86898','#cf693d','#ca8c64','#eebf53','#5ad79f','#398888','#7dcfea','#3e60af']
function showPanel(){
 $('room').setAttribute('aria-pressed',mode==='room')
 $('light').setAttribute('aria-pressed',mode==='light')
 $('library').hidden=!!mode;panel.hidden=!mode
 if(!mode)return
 let old=panel.dataset.mode===mode?panel.scrollTop:0
 panel.dataset.mode=mode
 let o=active()
 const name=mode==='room'?'Room finishes':mode==='light'?'Lighting':items[o.type][0]
 panel.innerHTML='<div class="row head">'+btn('','back','toLib','ico')+'<h2>'+name+'</h2>'+btn('','x','collapsePanel','ico')+'</div>'
 $('toLib').title='Back to library';$('toLib').onclick=()=>showLibrary(true)
 $('collapsePanel').title='Hide panel';$('collapsePanel').onclick=()=>showLibrary(false)
 const append=(html,cls='block')=>{
 const el=document.createElement('div');el.className=cls;el.innerHTML=html;panel.append(el)
 }
 function swatches(label,ref,field,list){
 let c=ref[field]
 const values=[...new Set(list)]
 append('<label>'+label+'</label><div class="swatches">'+values.map(v=>'<button title="'+v+'" aria-label="Choose '+v+'" style="background:'+v+'" data-color="'+v+'" class="'+(v===c?'chosen':'')+'"></button>').join('')+'<label class="custom '+(!values.includes(c)?'chosen':'')+'" title="Custom color"><input aria-label="Custom '+label.toLowerCase()+'" type="color" value="'+c+'"></label></div>')
 const block=panel.lastElementChild
 block.onclick=e=>{if(e.target.dataset.color)update(()=>ref[field]=e.target.dataset.color)}
 block.querySelector('input').onchange=e=>update(()=>ref[field]=e.target.value)
 }
 function range(label,ref,field,min,max,factor){
 append('<div class="row"><label for="range">'+label+'</label><small id="value">'+Math.round(ref[field]*factor)+'%</small></div><input id="range" class="range" type="range" min="'+min+'" max="'+max+'" step="1" value="'+Math.round(ref[field]*factor)+'">')
 let prior
 $('range').oninput=e=>{
 prior??=data();ref[field]=Number(e.target.value)/factor
 if(o)bounds(o)
 $('value').textContent=e.target.value+'%'
 build()
 }
 $('range').onchange=()=>{if(prior)commit(prior);prior=null}
 }
 if(mode==='edit'){
 let wall=wallItem(o)
 append('<img alt="">','preview')
 panel.querySelector('img').src=thumbnail(o.type,o.c,o.display)
 append('<div class="row"><label>'+(wall?'Move to wall':'Rotation')+'</label><small>'+(wall?['North','West','South','East'][o.r]:((o.r+360)%360)+'°')+'</small></div><div class="actions">'+btn(wall?'Previous':'Left 15°','left','turnL')+btn(wall?'Next':'Right 15°','right','turnR')+'</div>')
 $('turnL').onclick=()=>rotate(-1);$('turnR').onclick=()=>rotate(1)
 range('Size',o,'s',50,145,100)
 swatches(['bolt','led'].includes(o.type)?'Glow color':'Finish',o,'c',[...new Set([items[o.type][4],...colors])].slice(0,13))
 if(['station','smallDesk','cabinet','arcade'].includes(o.type)){
 const pick=o.display||(o.type==='cabinet'?'Metro':'Dusk')
 append('<label>Wallpaper</label><div class="papers">'+Object.keys(wallpapers).map(key=>'<button title="'+key+'" aria-label="'+key+' wallpaper" aria-pressed="'+(key===pick)+'" data-display="'+key+'"><img alt="" src="'+wallpapers[key].image.toDataURL()+'"></button>').join('')+'</div>')
 panel.lastElementChild.onclick=e=>{
 const b=e.target.closest('[data-display]')
 if(b)update(()=>o.display=b.dataset.display)
 }
 }
 append('<p>'+(wall?'Drag the selected piece along its wall.':'Drag the selected object to move it.')+'</p><div class="actions">'+btn('Duplicate','copy','copy')+btn('Remove','remove','delete','frameBtn danger')+'</div>','end')
 $('copy').onclick=()=>add(o.type,null,o)
 $('delete').onclick=remove
 } else if(mode==='room'){
 append('<p>6.0 × 4.8 m &nbsp; · &nbsp; Ceiling height 3.03 m</p>','')
 append('<button id="mobileName">'+icon('pencil')+'Rename room</button>','mobileOnly')
 $('mobileName').onclick=()=>$('name').click()
 swatches('Walls',config,'wall',['#484565','#232638','#363b4a','#485b64','#674053','#7e5d8d','#687f88','#888397','#98abad','#ac9985','#e7dbd0','#d1dade','#faf9ff'])
 swatches('Wood floor',config,'floor',['#aa8891','#765545','#964d31','#c67a4f','#dbaf84','#e8ca9c','#876066','#2c2c37','#443b52','#5a5061','#7b7d8c','#c6bdaf','#ede9eb'])
 append('<div class="actions">'+btn('Empty room','remove','clear')+btn('Reset','left','reset','frameBtn danger')+'</div>','end')
 $('clear').onclick=()=>dialog('Empty room?','<p>Remove every object and keep the current room finishes. You can undo this change.</p>','Remove all',()=>update(()=>config.scene=[]))
 $('reset').onclick=()=>dialog('Restore Midnight Loft?','<p>Reset the layout, name and lighting to their original settings. You can undo this change.</p>','Reset room',()=>{update(()=>config=initial());setView('3d')})
 }else{
 swatches('LED color',config,'accent',['#b14dff','#6447ff','#3d89ff','#23deff','#26f5b1','#cdff51','#ffd55f','#ff9866','#fa423e','#ff307b','#fd85e1','#d091ff','#ffffff'])
 range('Brightness',config,'power',5,165,1)
 const scenes=[['After dark','#b14dff',92],['Lagoon','#23deff',76],['Sunrise','#ff9951',137],['Cherry','#fc357b',54]]
 append('<label>Presets</label><div class="presets">'+scenes.map(([name,c],i)=>'<button data-preset="'+i+'" class="frameBtn"><i style="background:'+c+'"></i>'+name+'</button>').join('')+'</div>')
 panel.lastElementChild.onclick=e=>{
 const b=e.target.closest('[data-preset]')
 if(b)update(()=>{const [_,c,power]=scenes[Number(b.dataset.preset)];config.accent=c;config.power=power})
 }
 append('<p>The LED color applies to the room trim and RGB gear. Adjust brightness to set the mood.</p>','')
 append(btn('Restore lighting','left','relight'),'end')
 $('relight').onclick=()=>update(()=>{config.power=92;config.accent='#b14dff'})
 }
 panel.scrollTop=old
}
function dialog(title,body,ok,onOK){
 $('caption').textContent=title;$('body').innerHTML=body;$('ok').textContent=ok
 $('modal').returnValue=''
 $('modal').onclose=()=>{if($('modal').returnValue==='ok')onOK?.()}
 $('modal').showModal()
}
$('cancel').onclick=()=>$('modal').close()
$('name').onclick=()=>{
 dialog('Rename room','<input id="rename" aria-label="Room name" maxlength="38" required>','Save name',()=>update(()=>config.name=$('rename').value.trim()||config.name))
 $('rename').value=config.name;$('rename').select()
}
$('help').onclick=()=>dialog('Controls','<p>Click an object in the library to add it. Select a piece in the room to change its size, color or direction.</p>'+[
 ['Orbit','Drag background'],['Move object','Drag object'],['Pan view','Right drag'],['Zoom','Scroll / Pinch'],['Rotate selected','Q / E'],['Duplicate','Ctrl + D'],['Delete','Delete'],['Grid snap','G'],['Reset camera','F'],['Undo / Redo','Ctrl + Z / Shift + Z'],['Walk mode','WASD / arrows'],['Deselect / Exit walk','Esc']
 ].map(([a,b])=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>').join(''),'Got it')
function snapshot(){
 let was=outline.visible,grid=env.grid.visible
 outline.visible=false;env.grid.visible=false
 const id=selected;selected=null
 draw()
 let a=document.createElement('a')
 a.download=(config.name.replace(/[^\w -]+/g,'')||'Rigroom')+'.png'
 a.href=world.toDataURL('image/png')
 selected=id;outline.visible=was;env.grid.visible=grid
 mark();a.click();toast('Snapshot captured')
}
$('snapshot').onclick=snapshot;$('photo').onclick=snapshot
const points=new Map()
let drag=null,startDist=0,startZoom=1
world.oncontextmenu=e=>e.preventDefault()
world.onwheel=e=>{
 e.preventDefault()
 if(!walking)setZoom(zoom*Math.exp(-e.deltaY*.0011))
}
world.onpointerdown=e=>{
 if(e.button!==0&&e.button!==1&&e.button!==2)return
 world.focus({preventScroll:true})
 world.setPointerCapture(e.pointerId)
 points.set(e.pointerId,[e.clientX,e.clientY])
 if(points.size>1){
 if(drag?.prev)commit(drag.prev)
 drag=null
 let [a,b]=points.values();startDist=Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));startZoom=zoom
 return
 }
 let id=e.button===0&&!walking?getHit(e.clientX,e.clientY):null
 let o=config.scene.find(z=>z.id===id)
 drag={id,o,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,pan:e.button!==0||e.shiftKey,moved:false}
 if(o){
 drag.prev=data();drag.initial=projected(o,e.clientX,e.clientY);drag.ox=o.x;drag.oz=o.z
 }
}
world.onpointermove=e=>{
 const x=e.clientX,y=e.clientY
 if(points.has(e.pointerId))points.set(e.pointerId,[x,y])
 if(points.size>1&&!walking){
 let [a,b]=points.values();setZoom(startZoom*Math.hypot(a[0]-b[0],a[1]-b[1])/startDist);return
 }
 if(!drag||!points.has(e.pointerId)){
 if(!walking&&e.pointerType==='mouse')world.style.cursor=getHit(x,y)!==null?'pointer':'grab'
 return
 }
 const dx=x-drag.lastX,dy=y-drag.lastY
 if(!drag.moved&&Math.hypot(x-drag.x,y-drag.y)<4)return
 drag.moved=true;drag.lastX=x;drag.lastY=y
 if(walking){
 yaw-=dx*.0049;look=clamp(look-dy*.0049,-1.43,1.43);aim();mark();return
 }
 if(drag.pan){
 const factor=2*ortho.top/stage.clientHeight
 pan.add(new V(-dx*factor,dy*factor,0).applyQuaternion(ortho.quaternion)).clampLength(0,4.5)
 camera();mark();return
 }
 if(!drag.o){orbit(dx,dy);return}
 const p=projected(drag.o,x,y)
 if(p&&drag.initial){
 if(selected!==drag.id)select(drag.id)
 drag.o.x=drag.ox+p.x-drag.initial.x
 drag.o.z=drag.oz+p.z-drag.initial.z
 bounds(drag.o,true);position(drag.o);highlight();mark()
 }
}
function release(e){
 points.delete(e.pointerId)
 if(!drag)return
 if(drag.prev)commit(drag.prev)
 if(!walking&&!drag.moved&&!drag.pan&&e.type==='pointerup'){
 if(drag.o||selected!==null)select(drag.id)
 }
 drag=null
}
world.onpointerup=release;world.onpointercancel=release
let yaw=0,look=-.169,keys=new Set(),joyX=0,joyY=0,last=0,frame=0
function aim(){
 eye.rotation.set(look,yaw,0,'YXZ')
}
function clearPoint(x,z,pad=.162){
 if(Math.abs(x)>W/2-pad||Math.abs(z)>D/2-pad)return false
 for(let o of config.scene){
 if(wallItem(o)||matItem(o))continue
 let dx=x-o.x,dz=z-o.z,c=Math.cos(o.r*deg),s=Math.sin(o.r*deg)
 if(Math.abs(dx*c-dz*s)<items[o.type][2]*o.s/2+pad&&Math.abs(dx*s+dz*c)<items[o.type][3]*o.s/2+pad)return false
 }
 return true
}
function tick(t){
 if(!walking)return
 const dt=Math.min(.077,(t-last)/1000);last=t
 const key=(...names)=>names.some(n=>keys.has(n))?1:0
 let x=key('d','arrowright')-key('a','arrowleft')+joyX,z=key('s','arrowdown')-key('w','arrowup')+joyY
 const turn=key('q')-key('e')
 if(turn){yaw+=turn*dt*1.989;aim()}
 if(x||z){
 const m=(key('shift')?3.27:1.689)*dt/Math.max(Math.hypot(x,z),1),v=eye.position
 const dx=m*(x*Math.cos(yaw)+z*Math.sin(yaw)),dz=m*(-x*Math.sin(yaw)+z*Math.cos(yaw))
 if(clearPoint(v.x+dx,v.z))v.x+=dx
 if(clearPoint(v.x,v.z+dz))v.z+=dz
 }
 if(x||z||turn)draw()
 frame=requestAnimationFrame(tick)
}
function toggleWalk(value){
 walking=value
 document.body.classList.toggle('walk',walking)
 $('hud').hidden=!walking
 world.style.cursor=walking?'move':'grab'
 env.grid.visible=snap&&!walking
 points.clear();drag=null
 keys.clear();resetJoy()
 if(walking){
 let best=1e7
 for(let i=-13;i<=13;i++)for(let j=-11;j<=11;j++){
 let x=i*.2,z=j*.2,dist=Math.hypot(x-1.53,z-1.827)
 if(dist<best&&clearPoint(x,z,.201)){best=dist;eye.position.set(x,1.531,z)}
 }
 if(best===1e7){
 toast('Leave some floor space to walk around');toggleWalk(false);return
 }
 yaw=Math.atan2(eye.position.x+1.652,eye.position.z+.052);look=-.189;aim()
 last=performance.now();frame=requestAnimationFrame(tick)
 }else cancelAnimationFrame(frame)
 resize();highlight();world.focus({preventScroll:true})
}
$('walk').onclick=()=>toggleWalk(true)
$('exit').onclick=()=>toggleWalk(false)
const stick=$('stick')
function resetJoy(){joyX=joyY=0;stick.firstElementChild.style.transform=''}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 const r=stick.getBoundingClientRect()
 let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.max(34,Math.hypot(x,y))
 joyX=x/l;joyY=y/l;stick.firstElementChild.style.transform='translate('+34*joyX+'px,'+34*joyY+'px)'
}
stick.onpointerup=resetJoy;stick.onpointercancel=resetJoy
window.addEventListener('blur',()=>{keys.clear();resetJoy()})
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onkeydown=e=>{
 if($('modal').open||e.target.matches('input'))return
 let k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 if(walking){
 if(k==='escape')toggleWalk(false)
 else keys.add(k)
 if(k.startsWith('arrow'))e.preventDefault()
 return
 }
 if(mod&&['y','z','d'].includes(k)){
 if(k==='d'&&!active())return
 e.preventDefault()
 if(k==='d')add(active().type,null,active())
 else undo(k==='y'||e.shiftKey)
 return
 }
 if(mod||e.altKey)return
 if(k==='escape'){$('views').hidden=true;select()}
 if(k==='g')$('grid').click()
 if(k==='f')setView('3d')
 if(k==='delete'||k==='backspace')remove()
 if(k==='e'||k==='q')rotate(k==='e'?1:-1)
 if(k==='-'||k==='=')setZoom(zoom+(k==='-'?-.1:.1))
}
build();resize();persist();library()
