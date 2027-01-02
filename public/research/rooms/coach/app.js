import {catalog} from './models.js'
import {buildWorld, constrain, overlaps, findSpot} from './world.js'
import {pics} from './thumbs.js'
import {icons,icon} from './icons.js'

const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)]
const palettes=[
  ['Afterglow','#ff387f','#685aff'],
  ['Glacier','#43deff','#2763ff'],
  ['Ember','#ff4738','#ffbb51'],
  ['Toxic','#88ff51','#16e6ca'],
  ['Candy','#ff79d2','#53d7f8'],
  ['Soft white','#ffe6bf','#dfebff']
]
const initial={
  title:'Neon Loft',primary:palettes[0][1],secondary:palettes[0][2],
  wall:0,floor:0,brightness:90,sign:true,window:true,tiles:true,poster:true,
  objects:[
    ['rug',.25,.64,0],['desk',-2.243,.048,90],['chair',-1.13,.151,-64],
    ['plant',-2.208,1.862,0],['couch',.451,-1.719,0],
    ['shelf',-1.932,-1.997,0],['arcade',2.203,-1.633,9],
    ['table',.88,-.297,0],['tower',-2.357,-1.413,0]
  ].map(([type,x,z,r])=>({type,x,z,r:r*Math.PI/180}))
}
const clone=value=>JSON.parse(JSON.stringify(value))
const key='rigroom:1:'+location.pathname
let state=clone(initial)
try{
  const data=JSON.parse(localStorage.getItem(key))
  if(data&&typeof data.title==='string'&&['primary','secondary'].every(k=>/^#[a-f0-9]{6}$/i.test(data[k])) &&
    ['wall','floor'].every(k=>Number.isInteger(data[k])&&data[k]>=0&&data[k]<=3)&&Number.isFinite(data.brightness)&&
    Array.isArray(data.objects)&&data.objects.length<=60&&data.objects.every(o=>Object.hasOwn(catalog,o.type)&&[o.x,o.z,o.r].every(Number.isFinite)&&
      (o.size===undefined||Number.isFinite(o.size)&&o.size>=.6&&o.size<=1.3)&&(!o.tint||/^#[a-f0-9]{6}$/i.test(o.tint))))state=data
}catch{}
let filter='All',selected=-1,toastTimer
const undo=[],redo=[]
const canvas=$('scene')
icons()
function toast(str) {
  clearTimeout(toastTimer);$('toast').textContent=str;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,2250)
}
function showCatalog() {
  const q=$('query').value.trim().toLowerCase()
  const matching=Object.entries(catalog).filter(([type,c])=>(filter==='All'||c.cat===filter)&&[type,c.name,c.cat].join(' ').toLowerCase().includes(q))
  $('items').innerHTML=matching.map(([type,c])=>'<button class="tile" data-add="'+type+'" aria-label="Add '+c.name+'"><img draggable="false" alt="" src="'+(pics[type]||'')+'"><span>'+c.name+icon('plus')+'</span></button>').join('')||'<p>No matches. Try another search or filter.</p>'
  all('.tile').forEach(el=>el.draggable=true)
  $('items').scrollTop=0
}
for(const item of ['All','Gear','Seating','Decor','Lights']) {
  const b=document.createElement('button')
  b.textContent=item
  b.setAttribute('aria-pressed',String(item===filter))
  b.onclick=()=>{
    filter=item
    all('#filters button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
    showCatalog()
  }
  $('filters').append(b)
}
$('query').oninput=showCatalog
const compactSearch=matchMedia('(max-width: 465px)')
function placeholder(){ $('query').placeholder=compactSearch.matches?'Search':'Search objects' }
compactSearch.addEventListener('change',placeholder)
placeholder()
let world
try{
  world=buildWorld(canvas)
  world.rebuild(state);world.draw()
  $('loading').hidden=true
}catch(err){
  $('loading').textContent='3D rendering needs WebGL 2. Enable graphics acceleration and reload.'
  throw err
}
showCatalog()
// Controls
const dialog=$('dialog')
function modal(title,body,ok,action){
  dialog.querySelector('h2').textContent=title
  $('details').innerHTML=body
  dialog.querySelector('.lime').textContent=ok
  dialog.returnValue=''
  dialog.onclose=()=>{if(dialog.returnValue==='ok')action?.()}
  dialog.showModal()
}
function select(i){
  if(selected!==i)toggleCustom(false)
  selected=i
  const obj=state.objects[i]
  world.select(i)
  $('selection').hidden=!obj
  document.body.classList.toggle('selected',!!obj)
  if(obj){
    $('selection').querySelector('strong').textContent=catalog[obj.type].name
    showCustom()
  }
}
function showCustom(){
  const obj=state.objects[selected]
  if(!obj)return
  $('scale').value=Math.round((obj.size??1)*100)
  $('scaleLabel').textContent=$('scale').value+'%'
  all('#colors button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.value===(obj.tint||''))))
}
function toggleCustom(on){
  $('customize').hidden=!on
  $('custom').setAttribute('aria-expanded',String(on))
}
$('custom').onclick=()=>toggleCustom($('customize').hidden)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#selection,#customize'))toggleCustom(false)})
const shades=[['Original',''],['Pink','#ff5585'],['Cloud','#f7ebff'],['Blue','#3dcaff'],['Violet','#8d68ff'],['Mint','#7bffaf'],['Charcoal','#292537']]
for(const [title,color] of shades) {
  const btn=document.createElement('button')
  btn.title=title;btn.setAttribute('aria-label',title+' finish')
  btn.dataset.value=color
  if(color)btn.style.backgroundColor=color
  else btn.innerHTML=icon('reset')
  btn.onclick=()=>change(()=>state.objects[selected].tint=color)
  $('colors').append(btn)
}
let scaleStart
$('scale').oninput=e=>{
  scaleStart??=clone(state)
  const obj=state.objects[selected]
  obj.size=+e.target.value/100
  constrain(obj,world.snap)
  world.rebuild(state);showCustom()
}
$('scale').onchange=()=>{if(scaleStart)record(scaleStart);scaleStart=null}
function updateUI(){
  $('name').textContent=state.title
  $('renameSmall').querySelector('span').textContent=state.title
  $('placed').innerHTML=state.objects.map((item,i)=>'<button data-select="'+i+'">'+icon('box')+catalog[item.type].name+'</button>').join('')||'<p>Select Objects to furnish this room.</p>'
  $('undo').disabled=!undo.length
  $('redo').disabled=!redo.length
  for(const key of ['wall','floor'])$(key).selectedIndex=state[key]
  for(const key of ['brightness','primary','secondary'])$(key).value=state[key]
  $('amount').textContent=state.brightness+'%'
  all('[data-feature]').forEach(el=>el.checked=state[el.dataset.feature])
  all('#presets button').forEach((el,i)=>el.setAttribute('aria-pressed',String(palettes[i][1]===state.primary&&palettes[i][2]===state.secondary)))
}
function record(before){
  if(JSON.stringify(before)===JSON.stringify(state))return
  undo.push(before)
  if(undo.length>60)undo.shift()
  redo.length=0
  updateUI()
}
function change(fn,index=selected) {
  const before=clone(state)
  fn()
  record(before)
  world.rebuild(state);select(index)
}
function recall(source,target) {
  if(world.walking||!source.length||drag)return
  target.push(clone(state))
  state=source.pop()
  select(-1);world.rebuild(state);updateUI()
}
$('undo').onclick=()=>recall(undo,redo)
$('redo').onclick=()=>recall(redo,undo)
$('renameSmall').onclick=$('rename').onclick=()=>{
  modal('Rename room','<input id="roomTitle" aria-label="Room name" class="textField" required maxlength="36" autocomplete="off">','Rename',()=>{
    const name=$('roomTitle').value.trim()
    if(name)change(()=>state.title=name)
  })
  $('roomTitle').value=state.title
  $('roomTitle').focus();$('roomTitle').select()
  $('roomTitle').onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();dialog.querySelector('.lime').click()}
  }
}
$('save').onclick=()=>{
  try{localStorage.setItem(key,JSON.stringify(state));toast('Room saved on this device')}
  catch{toast('Couldn’t save. Allow site storage and try again.')}
}
$('camera').onclick=()=>{
  world.select(-1)
  const snap=world.snap
  world.snap=false
  world.draw()
  const out=document.createElement('canvas')
  out.width=canvas.width;out.height=canvas.height
  const ctx=out.getContext('2d')
  ctx.fillStyle='#1b1b26';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(canvas,0,0)
  const a=document.createElement('a')
  a.download=(state.title.replace(/[^a-z0-9 -]/gi,'')||'Room')+'.png'
  a.href=out.toDataURL('image/png')
  a.click()
  world.snap=snap;world.select(selected)
}
$('help').onclick=()=>modal('Controls',world.walking?
  '<p>Use W, A, S and D to walk. Hold Shift to move faster.</p><p>Drag to look around or use the arrow keys. On touchscreens, use the joystick to move and swipe to look.</p><p>Press Esc to release your mouse or leave walk mode.</p>':
  '<p>Click an object in the library to place it. Drag furniture to move it and select an object to rotate, duplicate or remove it.</p><p>Drag the background to orbit. Right-drag over furniture to orbit. Scroll or pinch to zoom.</p><p><b>R</b> rotates the selected object. Use the arrow keys to move it, Delete to remove it, and Esc to deselect.</p><p>Ctrl + Z undoes a change. Save room keeps this design on this device.</p>','Got it')
function closeViews(){
  $('views').hidden=true;$('view').setAttribute('aria-expanded','false')
}
$('view').onclick=()=>{
  $('views').hidden=!$('views').hidden
  $('view').setAttribute('aria-expanded',String(!$('views').hidden))
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.topTools'))closeViews()})
function zoom(v){
  world.setZoom(v)
  $('percent').textContent=Math.round(world.zoom*100)+'%'
  $('out').disabled=world.zoom<=.55;$('in').disabled=world.zoom>=2.4
}
function setView(v){
  const btn=document.querySelector('[data-view="'+v+'"]')
  $('view').querySelector('span').textContent=btn.textContent
  $('view').querySelector('i').innerHTML=btn.firstElementChild.innerHTML
  world.view(v)
  zoom(world.zoom)
  closeViews()
}
all('[data-view]').forEach(btn=>btn.onclick=()=>setView(btn.dataset.view))
$('fit').onclick=()=>setView('3d')
$('grid').onclick=()=>{
  world.snap=!world.snap
  $('grid').setAttribute('aria-pressed',String(world.snap))
  world.request()
  toast(world.snap?'Grid snap on':'Grid snap off')
}
$('in').onclick=()=>zoom(world.zoom+.1)
$('out').onclick=()=>zoom(world.zoom-.1)
$('percent').onclick=()=>zoom(1)
$('full').onclick=()=>{
  const expanded=document.body.classList.toggle('expanded')
  $('full').innerHTML=icon(expanded?'shrink':'full')
  $('full').title=expanded?'Show tools':'Expand workspace'
  $('full').setAttribute('aria-label',$('full').title)
}
$('collapse').onclick=()=>{
  const folded=document.body.classList.toggle('folded')
  $('collapse').setAttribute('aria-label',folded?'Expand tools':'Collapse tools')
}
$('placed').onclick=e=>{
  const selectedButton=e.target.closest('[data-select]')
  if(!selectedButton)return
  select(+selectedButton.dataset.select)
  canvas.focus({preventScroll:true})
}
function add(type,duplicate,target) {
  if(state.objects.length>=60){toast('Remove an object before adding another');return}
  const obj=duplicate?{...duplicate}:{type,x:1.2,z:1.1,r:0}
  if(target) {
    obj.x=target.x;obj.z=target.z
    constrain(obj,world.snap)
    if(overlaps(obj,state.objects))toast('Objects overlap. Drag to adjust.')
  }else if(!findSpot(obj,state.objects)) {
    obj.x=.1;obj.z=.5;constrain(obj)
    toast('Tight fit. Drag the new item into place.')
  }else if(world.snap)constrain(obj,true)
  change(()=>state.objects.push(obj),state.objects.length)
}
let placing=null
$('items').ondragstart=e=>{
  const tile=e.target.closest('[data-add]')
  if(!tile){e.preventDefault();return}
  placing=tile.dataset.add
  e.dataTransfer.effectAllowed='copy'
  e.dataTransfer.setData('text/plain',placing)
  e.dataTransfer.setDragImage(tile.firstElementChild,55,55)
}
$('items').ondragend=()=>placing=null
canvas.ondragover=e=>{if(placing&&!world.walking){e.preventDefault();e.dataTransfer.dropEffect='copy'}}
canvas.ondrop=e=>{
  e.preventDefault()
  if(placing&&!world.walking)add(placing,null,world.point(e))
  placing=null
}
$('items').onclick=e=>{
  const el=e.target.closest('[data-add]')
  if(el)add(el.dataset.add)
}
$('rotate').onclick=()=>{
  const obj=state.objects[selected]
  if(!obj)return
  change(()=>{obj.r=(obj.r+Math.PI/4)%(Math.PI*2);constrain(obj,world.snap)})
}
$('copy').onclick=()=>{
  const obj=state.objects[selected]
  if(obj)add(obj.type,obj)
}
$('delete').onclick=()=>{if(selected>=0)change(()=>state.objects.splice(selected,1),-1)}
$('deselect').onclick=()=>select(-1)
all('[data-tab]').forEach(btn=>btn.onclick=()=>{
  document.body.classList.remove('folded')
  $('collapse').setAttribute('aria-label','Collapse tools')
  all('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)))
  all('.tab').forEach(el=>el.hidden=el.id!==btn.dataset.tab)
})
for(const [name,a,b] of palettes) {
  const el=document.createElement('button')
  el.innerHTML='<i style="background:linear-gradient(120deg,'+a+' 49%,'+b+' 51%)"></i>'+name
  el.onclick=()=>change(()=>Object.assign(state,{primary:a,secondary:b}))
  $('presets').append(el)
}
for(const [key,name] of Object.entries({sign:'Neon controller',tiles:'Hex lights',window:'Skyline window',poster:'Mountain posters'})) {
  const el=document.createElement('label')
  el.className='line'
  el.innerHTML=name+'<input type="checkbox" data-feature="'+key+'">'
  el.querySelector('input').onchange=e=>change(()=>state[key]=e.target.checked)
  $('wallItems').append(el)
}
for(const prop of ['wall','floor'])$(prop).onchange=e=>change(()=>state[prop]=e.target.selectedIndex)
for(const prop of ['primary','secondary'])$(prop).onchange=e=>change(()=>state[prop]=e.target.value)
let startBright
$('brightness').oninput=e=>{
  startBright??=clone(state)
  state.brightness=+e.target.value
  $('amount').textContent=state.brightness+'%'
  world.rebuild(state)
}
$('brightness').onchange=()=>{if(startBright)record(startBright);startBright=null}
$('empty').onclick=()=>change(()=>state.objects=[],-1)
$('reset').onclick=()=>{change(()=>state=clone(initial),-1);setView('3d')}
updateUI()

// Canvas interaction
const held=new Set(),points=new Map()
let drag=null,pinch=0
const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)}
function cancelDrag(){
  if(drag?.moved&&drag.before&&state.objects[drag.index]&&overlaps(state.objects[drag.index],state.objects))toast('Objects overlap. Drag to adjust.')
  if(drag?.before)record(drag.before)
  drag=null
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{
  if(world.walking)return
  e.preventDefault()
  zoom(world.zoom*Math.exp(-e.deltaY*.0011))
}
canvas.onpointerdown=e=>{
  if(document.pointerLockElement)return
  canvas.setPointerCapture(e.pointerId)
  const x=e.clientX,y=e.clientY
  points.set(e.pointerId,{x,y})
  if(points.size>=2){cancelDrag();pinch=distance();return}
  if(world.walking){drag={x,y,walk:true};return}
  const index=e.button===0?world.hit(e):-1
  drag={x,y,index,startX:x,startY:y,moved:false}
  if(index>=0) {
    const p=world.point(e),o=state.objects[index]
    drag.dx=o.x-p.x;drag.dz=o.z-p.z;drag.before=clone(state)
    select(index)
  }
}
canvas.onpointermove=e=>{
  if(!points.has(e.pointerId))return
  const x=e.clientX,y=e.clientY
  points.set(e.pointerId,{x,y})
  if(points.size>1&&!world.walking){
    const d=distance()
    if(pinch>3)zoom(world.zoom*d/pinch)
    pinch=d;return
  }
  if(!drag)return
  const dx=x-drag.x,dy=y-drag.y
  if(drag.walk)world.turn(dx*.005,dy*.005)
  else{
    drag.moved=drag.moved||Math.hypot(x-drag.startX,y-drag.startY)>3
    if(!drag.moved)return
    if(drag.index>=0){
      const p=world.point(e),item=state.objects[drag.index]
      if(item&&p){
        item.x=p.x+drag.dx;item.z=p.z+drag.dz;constrain(item,world.snap)
        world.updateItem(drag.index)
      }
    }else{
      world.orbit(dx,dy)
      $('view').querySelector('span').textContent='3D view'
      $('view').querySelector('i').innerHTML=icon('box')
    }
  }
  drag.x=x;drag.y=y
}
function pointerDone(e) {
  points.delete(e.pointerId)
  if(drag&&!drag.walk&&drag.index<0&&!drag.moved)select(-1)
  cancelDrag()
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=pointerDone
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement===canvas&&world.walking)world.turn(e.movementX*.0025,e.movementY*.0025)
})

// First person controls
let stick={x:0,y:0},last=0,frame=0
function tick(now) {
  if(!world.walking)return
  const dt=Math.min(.08,(now-last)*.001)
  last=now
  const key=k=>held.has(k)?1:0
  const f=key('KeyW')-key('KeyS')-stick.y
  const r=key('KeyD')-key('KeyA')+stick.x
  const turn=key('ArrowRight')-key('ArrowLeft'),pitch=key('ArrowDown')-key('ArrowUp')
  if(turn||pitch)world.turn(turn*dt*1.86,pitch*dt*1.38)
  if(f||r){
    const scale=(key('ShiftLeft')||key('ShiftRight')?3:1.83)*dt/Math.max(1,Math.hypot(f,r))
    world.move(f*scale,r*scale)
  }
  frame=requestAnimationFrame(tick)
}
function clearInput(){
  held.clear();stick.x=stick.y=0
  $('pad').firstElementChild.style.transform=''
  cancelDrag();points.clear()
}
function walk(on) {
  if(on===world.walking)return
  clearInput()
  closeViews();select(-1)
  if(on){
    if(!world.enter()){toast('Clear space on the floor to walk');return}
    last=performance.now();frame=requestAnimationFrame(tick)
  }else{
    if(document.pointerLockElement)document.exitPointerLock()
    cancelAnimationFrame(frame);world.exit()
  }
  document.body.classList.toggle('walking',on)
  $('design').setAttribute('aria-pressed',String(!on))
  $('walk').setAttribute('aria-pressed',String(on))
  canvas.setAttribute('aria-label',on?'Use WASD to move, drag to look and Escape to exit.':'Drag to orbit, scroll to zoom and select an object to edit.')
  world.resize()
}
$('walk').onclick=()=>walk(true)
$('design').onclick=$('exitWalk').onclick=()=>walk(false)
$('lock').onclick=async()=>{
  try{await canvas.requestPointerLock()}
  catch{toast('Mouse lock unavailable. Drag to look around.')}
}
document.addEventListener('pointerlockchange',()=>{
  $('lock').textContent=document.pointerLockElement?'Esc to release':'Lock mouse'
})
function joystick(e) {
  if(!$('pad').hasPointerCapture(e.pointerId))return
  const rect=$('pad').getBoundingClientRect()
  let x=e.clientX-rect.x-rect.width/2,y=e.clientY-rect.y-rect.height/2
  const d=Math.max(33,Math.hypot(x,y))
  stick={x:x/d,y:y/d}
  $('pad').firstElementChild.style.transform='translate('+stick.x*33+'px,'+stick.y*33+'px)'
}
$('pad').onpointerdown=e=>{$('pad').setPointerCapture(e.pointerId);joystick(e)}
$('pad').onpointermove=joystick
$('pad').onpointerup=$('pad').onpointercancel=$('pad').onlostpointercapture=()=>{
  stick.x=stick.y=0;$('pad').firstElementChild.style.transform=''
}
window.addEventListener('blur',clearInput)
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('keydown',e=>{
  if(dialog.open||e.ctrlKey&&e.key==='r')return
  if(['INPUT','SELECT'].includes(e.target.tagName)&&e.key!=='Escape'){
    if(e.target.type==='search'||!(e.ctrlKey||e.metaKey))return
  }
  if(e.key==='Escape'){
    if(world.walking)walk(false)
    else if(!$('customize').hidden)toggleCustom(false)
    else if(!$('views').hidden)closeViews()
    else if(selected>=0)select(-1)
    else if(document.body.classList.contains('expanded'))$('full').click()
    return
  }
  if(world.walking) {
    if(['KeyW','KeyS','KeyA','KeyD','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','ShiftRight','ShiftLeft'].includes(e.code)){
      held.add(e.code);e.preventDefault()
    }
    return
  }
  const cmd=e.ctrlKey||e.metaKey
  if(cmd&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
  if(cmd&&e.code==='KeyY'){e.preventDefault();$('redo').click();return}
  if(cmd&&e.code==='KeyS'){e.preventDefault();$('save').click();return}
  if(selected<0||drag)return
  if(e.code==='Delete'||e.code==='Backspace'){$('delete').click();e.preventDefault()}
  if(e.code==='KeyR'&&!cmd)$('rotate').click()
  if(e.code==='KeyD'&&cmd){e.preventDefault();$('copy').click()}
  const delta={ArrowRight:[.1,0],ArrowLeft:[-.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.code]
  if(delta) {
    e.preventDefault()
    change(()=>{const o=state.objects[selected];o.x+=delta[0];o.z+=delta[1];constrain(o,world.snap)})
  }
})


