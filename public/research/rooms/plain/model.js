import * as T from './vendor/three.module.min.js'
import {canvas,soft,shade,screen,horizon,rings,carpet,city,print,grain,gridTex} from './art.js'
export const W=6, D=4.8, H=3.03
const night=city(),planks=grain()
const modelCache=new Map(),materials=new Map(),geo=new Map(),textureMaterials=new Map()
const V=T.Vector3
function geometry(id,make){
 if(!geo.has(id))geo.set(id,make())
 return geo.get(id)
}
function cuboid(w,h,d,r=0){
 if(!r)return geometry('box',()=>new T.BoxGeometry())
 r=Math.min(w/2,h/2,d/2,r)
 return geometry([w,h,d,r].join(),()=>{
  const g=new T.BoxGeometry(w,h,d,5,5,5),p=g.attributes.position,n=g.attributes.normal
  const v=new V(),u=new V()
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i)
   v.x=Math.sign(v.x)*(w/2-r+r*Math.max(0,(Math.abs(v.x/w)-.1)*2.5))
   v.y=Math.sign(v.y)*(h/2-r+r*Math.max(0,(Math.abs(v.y/h)-.1)*2.5))
   v.z=Math.sign(v.z)*(d/2-r+r*Math.max(0,(Math.abs(v.z/d)-.1)*2.5))
   u.copy(v).clamp(new V(-w/2+r,-h/2+r,-d/2+r),new V(w/2-r,h/2-r,d/2-r))
   v.sub(u).normalize()
   n.setXYZ(i,v.x,v.y,v.z)
   u.addScaledVector(v,r)
   p.setXYZ(i,u.x,u.y,u.z)
  }
  return g
 })
}
function mat(color,lit=true){
 const id=color+':'+lit
 if(!materials.has(id))materials.set(id,lit?new T.MeshLambertMaterial({color}):new T.MeshBasicMaterial({color}))
 return materials.get(id)
}
let target
export function group(x=0,y=0,z=0){
 let g=new T.Group()
 g.position.set(x,y,z)
 if(target)target.add(g)
 return g
}
function sub(x,y,z,angle,fn){
 const before=target
 const g=target=group(x,y,z)
 g.rotation.y=angle
 fn()
 target=before
 return g
}
function part(g,m,x,y,z,w=1,h=1,d=1){
 let o=new T.Mesh(g,m)
 o.position.set(x,y,z);o.scale.set(w,h,d)
 target.add(o);return o
}
function b(x,y,z,w,h,d,c,r=0,light=true){
 const g=cuboid(w,h,d,r)
 return r?part(g,mat(c,light),x,y,z):part(g,mat(c,light),x,y,z,w,h,d)
}
function emit(x,y,z,w,h,d,c,r){
 return b(x,y,z,w,h,d,c,r,false)
}
function ball(x,y,z,w,h,d,c,lit=true){
 return part(geometry('s',()=>new T.SphereGeometry(1,14,10)),mat(c,lit),x,y,z,w,h,d)
}
function tube(x,y,z,r,h,c,k=1,steps=20,lit=true){
 return part(geometry('t'+steps+','+k,()=>new T.CylinderGeometry(k,1,1,steps)),mat(c,lit),x,y,z,r,h,r)
}
function ring(x,y,z,r,th,c,lit=false){
 return part(geometry('r'+th/r,()=>new T.TorusGeometry(1,th/r,7,28)),mat(c,lit),x,y,z,r,r,r)
}
function rod(a,d,r,c,lit=true,k=1){
 let p=new V(...a),q=new V(...d),ctr=p.clone().lerp(q,.5)
 let o=tube(...ctr.toArray(),r,p.distanceTo(q),c,k,9,lit)
 o.quaternion.setFromUnitVectors(new V(0,1,0),q.sub(p).normalize())
 return o
}
function plane(x,y,z,w,h,map,color='#ffffff',lit=false,opacity=1,add=false){
 const id=[map.uuid,color,lit,opacity,add].join()
 if(!textureMaterials.has(id)){
 const settings={map,color,transparent:opacity<1||add,opacity,depthWrite:opacity===1&&!add,blending:add?T.AdditiveBlending:T.NormalBlending}
 textureMaterials.set(id,lit?new T.MeshLambertMaterial(settings):new T.MeshBasicMaterial(settings))
 }
 let o=part(geometry('pl',()=>new T.PlaneGeometry()),textureMaterials.get(id),x,y,z,w,h)
 if(o.material.transparent)o.userData.ignore=true
 return o
}
function glow(x,y,z,w,h,c,o=.75){
 return plane(x,y,z,w,h,soft,c,false,o,true)
}
function horizontal(o){o.rotation.x=-Math.PI/2;return o}
function contact(x,z,w,d,y=.009,opacity=.54){
 return horizontal(plane(x,y,z,w*1.6,d*1.6,shade,'white',false,opacity))
}
// Combine small solid parts into a single draw for each surface type.
function batch(root){
 root.updateMatrixWorld(true)
 const inverse=root.matrixWorld.clone().invert()
 for(let lit of [true,false]){
 let parts=[],size=0
 root.traverse(o=>{if(o.isMesh&&!o.material.map&&!!o.material.isMeshLambertMaterial===lit){parts.push(o);size+=o.geometry.attributes.position.count}})
 if(!size)continue
 let pos=new Float32Array(size*3),normal=new Float32Array(size*3),rgb=new Float32Array(size*3),index=[],v=new V(),i=0
 for(let o of parts){
 let m=inverse.clone().multiply(o.matrixWorld),n=new T.Matrix3().getNormalMatrix(m),g=o.geometry
 for(let j=0;j<g.index.count;j++)index.push(g.index.array[j]+i)
 for(let j=0;j<g.attributes.position.count;j++,i++){
 v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m).toArray(pos,i*3)
 v.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(n).toArray(normal,i*3)
 o.material.color.toArray(rgb,i*3)
 }
 o.removeFromParent()
 }
 const g=new T.BufferGeometry()
 for(let [name,arr] of [['position',pos],['color',rgb],['normal',normal]])g.setAttribute(name,new T.BufferAttribute(arr,3))
 g.setIndex(index)
 const m=mat('white',lit);m.vertexColors=true
 root.add(new T.Mesh(g,m))
 }
}
const black='#181827',ink='#272638',pale='#e0e1eb',silver='#9194aa',oak='#cc8762',green='#46c29a'
function darken(c,p=.4){return '#'+new T.Color(c).multiplyScalar(p).getHexString()}
function tint(c,p=.5){return '#'+new T.Color(c).lerp(new T.Color(1,1,1),p).getHexString()}
function pot(x,y,z,s,c=pale){
 tube(x,y+.14*s,z,.137*s,.28*s,c,1.22)
 tube(x,y+.27*s,z,.175*s,.05*s,c)
 tube(x,y+.297*s,z,.153*s,.012*s,black)
 tube(x,y+.066*s,z,.143*s,.011*s,darken(c,.537),1.008)
 for(let i=0;i<14;i++){
 let a=2.4*i,f=.11+i%5*.038,h=.73-i%5*.092
 let start=[x,y+.28*s,z],end=[x+s*f*Math.cos(a),y+s*h+s*.28,z+s*f*Math.sin(a)]
 rod(start,end,.009*s,'#23544d')
 let v=new V(...end).sub(new V(...start)).normalize()
 let leaf=ball(...end,s*.075,s*(.192+.025*(i%3)),s*.022,['#2cb281','#218466','#68d991','#4dbc82'][i%4])
 leaf.rotation.set(0,-a,0)
 leaf.rotateZ(-.46-i%5*.218)
 leaf.rotateY(.17*i)
 leaf.rotateX(.35)
 }
}
function chair(c){
 contact(0,0,.83,.83,.034,.626)
 tube(0,.27,0,.052,.34,black)
 tube(0,.235,0,.041,.21,silver)
 for(let i=0;i<5;i++)sub(0,0,0,i*1.25664,()=>{
 rod([0,.16,0],[0,.11,.335],.034,ink)
 tube(0,.064,.33,.05,.083,black).rotation.z=1.57
 })
 b(0,.49,0,.53,.146,.55,black,.05)
 b(0,.555,.04,.48,.085,.456,ink,.042)
 for(let t of [-1,1]){
 b(.235*t,.563,.01,.087,.14,.524,c,.039)
 b(.293*t,.594,.02,.044,.207,.057,black,.018)
 b(.323*t,.714,.025,.084,.052,.31,black,.024)
 }
 let back=sub(0,.528,-.206,0,()=>{
 b(0,.416,0,.474,.83,.14,black,.066)
 for(let i of [-1,1]){
 b(i*.223,.43,.006,.095,.531,.166,c,.046).rotation.z=-i*.128
 b(i*.193,.717,0,.118,.22,.141,c,.05).rotation.z=i*.62
 b(.092*i,.595,-.065,.095,.053,.05,silver,.02)
 b(.092*i,.595,-.076,.075,.037,.05,black,.012)
 }
 b(0,.722,.069,.34,.14,.122,ink,.055)
 b(0,.236,.065,.37,.178,.145,ink,.056)
 for(let i of [-1,1])b(i*.027,.44,-.074,.024,.083,.008,c).rotation.z=.57
 b(0,.246,-.079,.149,.052,.023,darken(c,.483),.01)
 for(let i=-1;i<=1;i++)b(i*.032,.246,-.094,.013,.027,.006,pale).rotation.z=.57
 })
 back.rotation.x=-.143
}
function pc(x,y,z,c,a){
 sub(x,y,z,-.17,()=>{
 b(0,.298,0,.282,.55,.482,c,.018)
 b(0,.301,.243,.244,.514,.016,black,.008)
 for(let i=0;i<3;i++){
 let yy=.137+.161*i
 tube(0,yy,.258,.073,.014,'#533676').rotation.x=1.57
 ring(0,yy,.268,.065,.009,[a,'#72efff','#fc63cf'][i])
 for(let j=0;j<6;j++){
 let t=j*1.047
 ball(Math.cos(t)*.034,yy+Math.sin(t)*.034,.266,.012,.024,.005,silver).rotation.z=t+.54
 }
 ball(0,yy,.267,.018,.018,.007,pale)
 }
 b(-.143,.3,0,.012,.497,.433,'#16142f')
 b(-.152,.21,0,.012,.041,.381,black)
 emit(-.16,.219,0,.01,.01,.326,a)
 for(let i=0;i<2;i++)emit(-.159,.35,.05+i*.045,.01,.162,.018,a)
 ring(-.16,.357,-.089,.072,.012,'#fb8ecc').rotation.y=-1.57
 glow(0,.283,.281,.52,.76,a,.33)
 })
}
function station(c,a,wallpaper){
 contact(0,.01,2.62,.82)
 for(let t of [-1,1]){
 b(t*1.06,.387,0,.411,.743,.635,c,.023)
 for(let i=0;i<4;i++){
 b(t*1.06,.118+.174*i,.324,.381,.159,.036,darken(c,.81),.011)
 b(t*1.06,.167+.174*i,.347,.12,.012,.017,black,.005)
 }
 b(t*1.06,.034,0,.351,.067,.56,black)
 }
 b(0,.776,0,2.75,.084,.877,c,.015)
 b(0,.598,-.282,1.764,.051,.038,black)
 // Headphone stand
 sub(-.727,.822,-.013,.387,()=>{
 b(0,.012,0,.176,.025,.109,ink,.009)
 b(0,.113,-.025,.024,.193,.024,black)
 b(0,.216,0,.017,.016,.081,black)
 ring(0,.151,.031,.081,.01,black,true)
 for(let i of [-1,1]){
 ball(i*.078,.121,.031,.024,.058,.044,ink)
 ring(i*.096,.121,.031,.026,.005,a).rotation.y=1.571
 }
 })
 emit(0,.739,.422,2.664,.015,.012,a)
 b(0,.835,.203,1.29,.02,.399,black,.009)
 b(0,.92,-.168,1.75,.041,.253,ink,.013)
 for(let i of [-1,1]){
 b(i*.715,.86,-.168,.026,.117,.201,ink)
 sub(-.078+.44*i,1.293,-.164,-i*.159,()=>{
 b(0,-.2,-.014,.048,.312,.044,black)
 b(0,0,0,.873,.51,.064,black,.018)
 plane(0,.007,.034,.839,.463,wallpaper||screen)
 emit(0,-.237,.035,.05,.006,.005,pale)
 })
 }
 sub(-.107,.852,.218,-.04,()=>{
 b(0,.012,0,.479,.024,.164,ink,.009)
 for(let i=0;i<15;i++)for(let j=0;j<5;j++)b(-.215+i*.031,.032,-.063+j*.03,.022,.015,.021,[a,'#dd99ff',pale,'#85f4fc'][Math.floor(i/4)],0,false)
 })
 ball(.318,.869,.22,.046,.028,.068,pale)
 emit(.318,.896,.212,.006,.006,.031,a)
 pc(1.118,.821,-.034,ink,a)
 pot(-1.128,.821,-.081,.548)
 tube(-.892,.89,.26,.058,.143,pale)
 ring(-.953,.89,.26,.037,.009,pale,true)
 tube(-.892,.964,.26,.046,.003,ink)
 horizontal(glow(0,.013,.132,2.666,1.307,a,.741))
}
function couch(c){
 contact(0,0,2.09,.914,.032,.658)
 for(let i of [-1,1])for(let j of [-1,1])tube(i*.786,.08,j*.307,.052,.145,black,1.3)
 b(0,.211,0,2.09,.213,.872,darken(c,.7),.075)
 b(0,.54,-.335,2.024,.632,.24,darken(c,.75),.08)
 for(let i of [-1,1]){
 b(.948*i,.414,0,.227,.47,.923,c,.089)
 b(.419*i,.36,.104,.83,.192,.716,c,.067)
 b(.419*i,.673,-.17,.824,.518,.228,c,.094).rotation.x=-.18
 let p=b(.591*i,.624,.058,.404,.397,.178,i<0?'#ff9275':'#fbd6ba',.086)
 p.rotation.set(-.245,.31*-i,-.24*i)
 }
}
function shelf(c,a){
 contact(0,0,1.4,.38)
 for(let i=0;i<4;i++)b(0,.116+.421*i,0,1.398,.056,.397,c,.012)
 for(let i of [-1,0,1])b(i*.679,.752,0,.039,1.303,.387,c)
 for(let i=0;i<7;i++)b(-.587+i*.062,.25+i*.009,0,.053,.215+i*.018,.242,[ink,pale,'#ff6236',a][i%4])
 for(let i of [-1,1])b(i*.349,.71,0,.542,.265,.344,darken(c,.45),.028)
 for(let i of [-1,1])b(i*.349,.72,.174,.12,.027,.018,black,.009)
 pot(-.41,.986,0,.299)
 for(let i=0;i<4;i++)b(.273,1.021+i*.062,0,.298,.05,.193,[ink,pale,'#ff6e55',a][i])
 b(.341,.25,0,.537,.185,.342,black,.015)
 emit(.342,.255,.175,.232,.012,.014,a)
 pot(.32,1.414,0,.52)
}
function coffee(c){
 contact(0,0,1.08,.609,.037)
 contact(-.386,0,.153,.529,.038)
 contact(.386,0,.153,.529,.038)
 for(let i of [-1,1])b(i*.386,.185,0,.061,.343,.419,ink,.018)
 b(0,.372,0,1.1,.077,.6,c,.037)
 b(-.206,.432,0,.296,.045,.21,ink,.013)
 b(-.197,.47,.031,.256,.036,.18,pale,.004).rotation.y=.17
 pot(.292,.412,-.06,.258)
}
function bed(c){
 contact(0,0,1.55,2.15)
 b(0,.15,0,1.536,.23,2.084,ink,.048)
 b(0,.435,-1,1.54,.8,.142,c,.057)
 b(0,.31,0,1.492,.188,2,pale,.063)
 b(0,.437,.339,1.528,.23,1.411,c,.093)
 b(0,.531,-.249,1.547,.109,.223,tint(c,.2),.047)
 for(let j of [-1,1])b(j*.352,.49,-.664,.638,.181,.38,pale,.088)
}
function lamp(c,a){
 contact(0,0,.48,.48)
 tube(0,.044,0,.217,.062,c)
 tube(0,.809,0,.023,1.549,c)
 tube(0,1.486,0,.262,.388,'#ffd6ae',.772,24,false)
 glow(0,1.475,.153,1.26,1.26,'#ffaa6a',.56)
 horizontal(glow(0,.016,0,1.338,1.338,'#ffbc93',.34))
}
function tower(c,a){
 contact(0,0,.35,.35)
 tube(0,.047,0,.152,.07,c)
 b(0,.813,0,.069,1.613,.069,c,.033)
 emit(0,.804,.035,.044,1.471,.02,tint(a,.45))
 glow(0,.812,.053,.61,2.32,a)
 horizontal(glow(0,.016,0,1.12,1.12,a,.74))
}
function cabinet(c,a,wallpaper){
 contact(0,0,1.78,.49)
 b(0,.279,0,1.78,.485,.461,c,.026)
 for(let i of [-1,1])b(.432*i,.271,.231,.852,.407,.021,darken(c,.725),.009)
 for(let i of [-1,1])b(.123*i,.276,.253,.113,.016,.026,ink)
 tube(0,.576,0,.178,.12,black)
 b(0,1.063,0,1.576,.903,.081,black,.021)
 plane(0,1.069,.044,1.53,.838,wallpaper||night)
}
function speakers(c,a){
 contact(0,0,.381,.391)
 b(0,.521,0,.344,1.031,.343,c,.02)
 for(let y of [.196,.489,.814]){
 tube(0,y,.183,.118,.034,black).rotation.x=1.57
 ring(0,y,.203,.107,.005,a)
 ball(0,y,.197,.057,.057,.022,silver)
 }
}
function stool(c){
 contact(0,0,.58,.58,.031,.726)
 tube(0,.244,0,.282,.431,c,1.055)
 tube(0,.428,0,.301,.016,tint(c,.25))
 ball(0,.461,0,.303,.102,.303,c)
}
function smallDesk(c,a,wallpaper){
 contact(0,0,1.461,.68)
 for(let i of [-1,1])for(let j of [-1,1])b(.626*i,.371,.228*j,.055,.741,.055,ink)
 b(0,.746,0,1.472,.075,.666,c,.026)
 b(0,.984,-.081,.059,.369,.069,ink)
 b(0,1.211,-.101,1.206,.456,.065,ink,.019)
 plane(0,1.211,-.066,1.168,.415,wallpaper||screen)
 b(0,.797,.168,.543,.03,.156,ink,.009)
 emit(0,.812,.174,.502,.012,.131,a)
 ball(.394,.801,.151,.043,.023,.071,ink)
}
function arcade(c,a,wallpaper){
 contact(0,0,.87,.635)
 b(0,.916,0,.783,1.817,.547,c,.033)
 b(0,1.298,.274,.684,.583,.046,black)
 plane(0,1.298,.304,.637,.462,wallpaper||screen)
 b(0,.926,.303,.768,.14,.37,ink,.024)
 for(let i of [-1,1]){
 emit(i*.368,1.304,.301,.023,.652,.018,a)
 rod([i*.207,.978,.393],[i*.207,1.091,.393],.014,silver)
 ball(i*.207,1.105,.393,.04,.04,.04,'#ff5544')
 }
 for(let i=0;i<3;i++)tube(-.084+.084*i,1.008,.352,.03,.03,a)
 emit(0,1.692,.293,.667,.11,.076,tint(a,.27))
 b(0,.541,.282,.143,.198,.033,black,.006)
 emit(0,.556,.302,.078,.021,.02,a)
}


function frame(c){
 b(0,0,.039,.735,1,.069,c,.012)
 plane(0,0,.077,.668,.926,print,'#ffffff',true)
}
function windowView(c){
 b(0,0,.046,2.136,1.489,.087,c,.018)
 plane(0,0,.092,2.041,1.386,night)
 b(0,-.742,.096,2.249,.081,.228,c,.009)
 for(let x of [-.479,.584])b(x,0,.104,.043,1.395,.034,c)
 b(0,.166,.102,2.098,.039,.029,c)
 for(let i=0;i<4;i++)b(0,.715-.057*i,.141,2.138,.042,.093,darken(c,.624),.006).rotation.x=.215
 b(.99,.388,.171,.009,.681,.009,silver)
 tube(.99,.044,.171,.013,.069,c)
 glow(0,.037,.012,3.091,2.163,'#a079ff',.451)
}
function hex(c,a){
 let colors=['#e591fd',tint(a,.03),'#ff79bc',tint(a,.27),'#ff95db',tint(a,.02),'#ff8af9','#ffdadc','#d092ff']
 let i=0
 for(let [x,y] of [[-3,.5],[-2,0],[-1,.5],[0,0],[1,-.5],[1,.5],[2,0],[3,.5],[3,-.5]]){
 let xx=x*.218,yy=y*.252
 tube(xx,yy,.039,.146,.069,c,1,6).rotation.set(Math.PI/2,Math.PI/6,0)
 tube(xx,yy,.083,.133,.024,colors[i++],1,6,false).rotation.set(Math.PI/2,Math.PI/6,0)
 glow(xx,yy,.007,1.26,1.26,i%2?a:'#e73497',.418)
 }
}
function bolt(c,a){
 let p=[[.267,.546],[-.233,-.039],[.037,-.039],[-.237,-.556],[.263,.084],[-.036,.084],[.267,.546]]
 for(let i=0;i<p.length-1;i++){
 rod([...p[i],.068],[...p[i+1],.068],.029,tint(a,.65),false)
 glow(...p[i],.026,.886,.876,a,.52)
 }
}
function led(c,a){
 for(let i of [-1,0,1]){
 b(.221*i,0,.053,.077,.731,.077,ink,.032).rotation.z=-.435
 emit(.221*i,0,.096,.047,.71,.012,tint(a,.452)).rotation.z=-.435
 }
 glow(0,0,.018,1.965,1.927,a)
}
function floating(c,a){
 b(0,0,.135,1.36,.065,.269,c,.012)
 b(0,-.024,.048,1.271,.09,.073,c)
 emit(0,-.043,.068,1.266,.029,.031,a)
 for(let i=0;i<5;i++)b(-.574+i*.069,.16+(i%3)*.017,.127,.061,.267+(i%3)*.032,.18,[pale,ink,'#cc4735',silver,oak][i])
 pot(.403,.031,.13,.427)
 for(let i=0;i<3;i++)for(let j=0;j<5-i;j++){
 let x=.376+i*.061+Math.sin(i+j)*.027
 ball(x,.151-j*.089,.283,.046,.064,.031,[green,'#328e71','#6ac585'][j%3]).rotation.z=.468*(j%2?1:-1)
 }
 // miniature midnight cat
 ball(.039,.133,.14,.097,.109,.081,ink)
 ball(.039,.264,.14,.121,.103,.101,ink)
 for(let i of [-1,1]){
 tube(.039+.071*i,.353,.139,.056,.118,ink,0,6)
 ball(.039+.041*i,.271,.236,.017,.021,.009,'#ffe677',false)
 }
 glow(0,-.123,.008,2.559,1.026,a,.67)
}
function sound(c){
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
 b(-.451+i*.302,-.302+j*.302,.047,.287,.287,.087,c,.014)
 for(let k=-2;k<=2;k++){
 let alt=(i+j)%2
 b(-.451+i*.302+(alt?0:k*.052),-.302+j*.302+(alt?k*.052:0),.095,alt?.264:.022,alt?.022:.264,.022,darken(c,.74))
 }
 }
}
function roundRug(c){
 horizontal(contact(0,0,1.425,1.425,.006,.247))
 tube(0,.012,0,.949,.02,c,1,60)
 for(let r of [.697,.808,.854])ring(0,.021,0,r,.007,tint(c,.329),true).rotation.x=Math.PI/2
}
function rug(c){
 b(0,.014,0,2.945,.023,1.984,c,.011)
 horizontal(plane(0,.026,0,2.925,1.964,carpet,c,true))
}
function greenPot(c){contact(0,0,.594,.594);pot(0,0,0,1.247,c)}
function table(c,a){
 contact(0,0,.528,.528)
 tube(0,.17,0,.184,.314,c,.896)
 tube(0,.366,0,.297,.098,c)
 tube(0,.456,0,.111,.085,ink)
 ball(0,.639,0,.168,.168,.168,'#ffdbc3',false)
 glow(0,.611,.139,1.281,1.236,'#ff8148',.52)
}
export const items={
 station:['Battle station','Gear',2.75,.88,'#c7bfdc',station],
 chair:['Racing chair','Gear',.744,.75,'#935aff',chair],
 smallDesk:['Solo setup','Gear',1.472,.666,oak,smallDesk],
 cabinet:['Cinema unit','Gear',1.78,.49,'#363143',cabinet],
 arcade:['Retro arcade','Gear',.783,.89,'#6a42c4',arcade],
 speakers:['Subwoofer','Gear',.344,.343,ink,speakers],
 couch:['Cloud sofa','Furniture',2.09,.92,'#8863b5',couch],
 coffee:['Low table','Furniture',1.1,.6,oak,coffee],
 shelf:['Bookshelf','Furniture',1.398,.397,oak,shelf],
 bed:['Double bed','Furniture',1.54,2.14,'#528397',bed],
 stool:['Pouf','Furniture',.602,.602,'#dc815f',stool],
 table:['End table','Furniture',.591,.591,'#76524d',table],
 greenPot:['Monstera','Decor',.833,.833,'#e9dacc',greenPot],
 rug:['Ripple rug','Decor',2.945,1.984,'#56517d',rug,'mat'],
 frame:['Summit print','Decor',.735,1,ink,frame,'wall'],
 floating:['Cat shelf','Decor',1.36,.856,oak,floating,'wall'],
 windowView:['City view','Decor',2.249,1.574,ink,windowView,'wall'],
 sound:['Acoustic foam','Decor',1.206,.914,ink,sound,'wall'],
 roundRug:['Halo rug','Decor',1.91,1.91,'#943364',roundRug,'mat'],
 hex:['Hex panels','Lights',1.61,.586,ink,hex,'wall'],
 lamp:['Floor lamp','Lights',.524,.524,'#4e4a60',lamp],
 bolt:['Neon bolt','Lights',.59,1.15,'#ff80bd',bolt,'wall'],
 tower:['RGB bar','Lights',.304,.304,ink,tower],
 led:['Streak','Lights',.874,.762,'#87dcff',led,'wall'],
}
export const wallpapers={Dusk:screen,Metro:night,Pines:horizon,Orbit:rings}
export function object(type,color,accent,preview=false,display=''){
 const key=[type,color,accent,preview,display].join()
 if(modelCache.has(key))return modelCache.get(key).clone()
 target=null
 const g=target=group()
 const spec=items[type]
 spec[5](color,['bolt','led'].includes(type)?color:accent,wallpapers[display])
 batch(g)
 g.traverse(o=>{if(o.isMesh&&o.material.isMeshLambertMaterial){o.castShadow=spec[6]!=='mat';o.receiveShadow=true}})
 if(spec[6]==='wall'&&!preview){
 let sh=plane(0,-.031,.003,spec[2]*1.49,spec[3]*1.52,shade,'white',false,.518)
 }
 target=null
 modelCache.set(key,g)
 if(modelCache.size>72){
 let k=modelCache.keys().next().value
 modelCache.delete(k)
 }
 return g.clone()
}
export function makeLights(preview=false){
 const lights=new T.Group()
 lights.add(new T.HemisphereLight(preview?0xffffff:0xffedff,0xb6a0f8,preview?1.844:1.452))
 const rim=new T.DirectionalLight(0xffe8cd,preview?1.983:1.487)
 rim.position.set(4,8,4)
 if(!preview){
 rim.castShadow=true
 Object.assign(rim.shadow.camera,{near:.1,far:22,left:-4.5,right:4.5,top:4.5,bottom:-4.5})
 rim.shadow.mapSize.set(1024,1024)
 rim.shadow.bias=-.00026
 rim.shadow.normalBias=.012
 rim.shadow.radius=3.6
 rim.shadow.camera.updateProjectionMatrix()
 }
 lights.add(rim)
 const blue=new T.DirectionalLight(0x9072ff,preview?1.312:1.456)
 blue.position.set(-3,2,-1.7)
 lights.add(blue)
 return lights
}
const strip=canvas(32,256,(c,w,h)=>{
 c.rectf(0,0,w,h,c.grad(0,h,'#ffffff','#ffffff82','#ffffff38','#ffffff17','#ffffff00'))
})
const edge=canvas(256,256,(c,w,h)=>{
 for(let i=0;i<w;i++){
 let d=Math.min(i,255-i)
 c.rectf(i,0,1,h,'rgba(11,4,33,'+.59*Math.exp(-d*.117)+')')
 }
})
function makeWall(w,i,config){
 target=null
 let g=target=group()
 let a=config.accent
 b(0,H/2,-.075,w+.276,H,.153,config.wall)
 b(0,.076,.025,w+.096,.151,.063,darken(config.wall,.424))
 b(0,H-.064,.027,w+.068,.121,.074,darken(config.wall,.613))
 b(0,H+.015,-.059,w+.318,.054,.201,'#686080',.009)
 for(let j of [-1,1]){
 b((w/2+.064)*j,H/2,.024,.16,H,.069,'#514b6a')

 }
 plane(0,H*.5,.004,w,H,edge,'white',false,.95)
 plane(0,H-.466,.009,w,.704,strip,a,false,.652,true)
 plane(0,.391,.009,w,.642,strip,a,false,.458,true).rotation.z=Math.PI
 emit(0,.168,.054,w+.121,.021,.022,tint(a,.369))
 emit(0,H-.132,.053,w+.121,.028,.019,tint(a,.519))
 let center=i===1?.763:-.788
 glow(center*.5,1.48,.014,w*.86,H*.955,i===0?'#6662fb':a,.332)
 if(i===1){
 for(let k=0;k<11;k++)b(-2.282+k*.089,1.526,.013,.041,2.666,.021,'#915d7e')
 }
 if(i===2){
 b(1.05,1.119,.061,1.172,2.236,.094,ink)
 b(1.05,1.094,.112,1.071,2.188,.057,config.wall)
 b(1.43,1.031,.203,.201,.046,.083,silver)
 }
 batch(g)
 g.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
 target=null
 g.rotation.y=i*Math.PI/2
 g.position.set([0,-W/2,0,W/2][i],0,[-D/2,0,D/2,0][i])
 return g
}
export function shell(config){
 target=null
 const base=target=group(),a=config.accent
 b(0,-.17,0,W+.322,.321,D+.327,'#29253e',.057)
 b(0,-.063,0,W+.318,.072,D+.306,'#514b69',.018)
 b(0,-.013,0,W+.074,.023,D+.062,'#80718c')
 horizontal(plane(0,.001,0,W+.061,D+.06,planks,config.floor,true))
 const grid=horizontal(plane(0,.035,0,W,D,gridTex,'#d3e8ff',false,.275))
 for(let i=0;i<4;i++)sub([0,-W/2,0,W/2][i],0,[-D/2,0,D/2,0][i],i*Math.PI/2,()=>{
 const w=i%2?D:W
 horizontal(plane(0,.003,.249,w,.5,strip,a,false,.324,true))
 })
 batch(base)
 base.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
 target=null
 const walls=[0,1,2,3].map(i=>makeWall(i%2?D:W,i,config))
 const top=target=group()
 b(0,H+.053,0,W+.331,.086,D+.328,config.wall)
 target=null
 return {base,walls,top,grid}
}
export function initial(){
 return {
 name:'Midnight Loft',wall:'#484565',floor:'#aa8891',accent:'#b14dff',power:92,
 scene:[
 ['station',-2.501,.125,90],['chair',-1.474,.067,-72],['greenPot',-2.435,1.926,0],
 ['shelf',-2.658,-1.853,90],['windowView',-1.184,1.726,0],['couch',1.127,-1.769,0],
 ['frame',1.892,1.965,0],['floating',.763,2.404,0],['lamp',2.584,-1.938,0],
 ['hex',-.063,2.31,1],['bolt',-1.803,1.924,1],
 ['rug',.624,-.354,0],['coffee',.978,-.587,-6],['stool',1.9,.731,0],['tower',-2.202,-2.068,22],
 ['sound',-.636,1.571,3],['led',-1.216,1.738,2]
 ].map(([type,x,z,r],id)=>({type,id,x,z,r,c:items[type][4],s:({shelf:.678,windowView:1.094,floating:.906})[type]||1}))
 }
}

