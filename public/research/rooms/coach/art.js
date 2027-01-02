import * as T from './three.module.js'
const cache = new Map()
export function paint(key,w,h,draw) {
  if (cache.has(key)) return cache.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  const ctx=canvas.getContext('2d')
  let seed=383
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  draw(ctx,w,h,rand)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  cache.set(key,tex)
  return tex
}
function gradient(c,colors,x,y) {
  const g=c.createLinearGradient(0,0,x,y)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
}
function disk(c,x,y,r,color) {
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}
export function town() {
  return paint('sky',1792,1024,(c,w,h,r)=>{
    c.fillStyle=gradient(c,['#080c42','#3028ae','#9854f1','#ff70ad','#ffbd81','#50216a'],0,h*.83)
    c.fillRect(0,0,w,h)
    for(let i=0;i<440;i++) disk(c,w*r(),r()*540,r()*1.9,'#fff9')
    c.shadowBlur=80;c.shadowColor='#f9b5ff'
    disk(c,1195,262,129,'#ffe5ef')
    c.shadowBlur=0
    for(let i=0;i<85;i++) {
      c.fillStyle=i%2?'#ffd7ea2a':'#4327a41a'
      c.fillRect(w*r(),r()*310+220,50+r()*490,1+r()*8)
    }
    for(let i=0;i<3;i++){
      const x=r()*w, y=r()*230
      c.beginPath();c.moveTo(x,y);c.lineTo(x-102,y+63);c.lineTo(x+5,y-1)
      c.fillStyle='#fff7';c.fill()
    }
    for(let j=0;j<4;j++) {
      let x=-35
      while(x<w) {
        const width=Math.round((22+r()*60)*(1+j*.48)), top=424+r()*190+j*90-r()*j*76
        const y=(j>=1 && r()>.79)?top-r()*178:top
        const base=['#9450bd','#532b9e','#27186c','#100e42'][j]
        c.fillStyle=base
        c.fillRect(x,y,width,h-y)
        if(r()>.43) {
          const a=20+100*r()
          c.fillRect(x+7,y-a*.3,width*.42,a*.3+2)
          c.fillRect(x+13,y-a,3,a)
          c.fillStyle='#ff6b98';c.fillRect(x+12,y-a-5,5,5)
        }
        c.fillStyle=['#d452a6','#84279a','#422093','#272060'][j]
        c.fillRect(x+width*.78,y,width*.21,h-y)
        if (j>0) {
          const neon=['#58caff','#ff52b0','#ed79ff','#fcbe81'][r()*4|0]
          c.fillStyle=neon
          if(r()>.71) {c.fillRect(x+width*.7,y+6,4,h-y);c.fillRect(x+5,y+6,width*.7,4)}
          for(let yy=y+15;yy<h;yy+=12+j) {
            for(let xx=x+5;xx<x+width*.65;xx+=11+j) if(r()>.53) {
              c.fillStyle=(r()>.51?neon:'#937aff')+(r()>.6?'dd':'66')
              c.fillRect(xx,yy,7+j,5)
            }
          }
        }
        x+=width-1
      }
    }
    for(const x of [355,1580]) {
      const y=x===355?250:360
      c.fillStyle='#15104e'
      c.fillRect(x,y,117,h-y);c.fillRect(x+16,y-32,84,34);c.fillRect(x+51,y-172,6,154)
      c.fillStyle='#61d9ff';c.fillRect(x+51,y-154,4,80)
      c.shadowBlur=12;c.shadowColor='#ff449e';disk(c,x+54,y-175,6,'#fff2fa')
      c.fillStyle='#ff59b7'
      for(let k=0;k<28;k++) c.fillRect(x+5,y+9+15*k,78,4)
      c.fillRect(x+94,y,5,h-y)
      c.shadowBlur=0
    }
  })
}
export function wood(kind) {
  return paint('wood'+kind,1536,1280,(c,w,h,r)=>{
    const base=['#6a5360','#373242','#b38268','#8a8793'][kind]
    c.fillStyle='#141024';c.fillRect(0,0,w,h)
    const count=kind===3?9:19, step=h/count
    for(let j=0;j<count;j++){
      const y=j*step
      let x=kind===3?0:r()*-450
      while(x<w) {
        const d=kind===3?step:360+r()*440
        c.fillStyle=base;c.fillRect(x,y,d-2,step-2)
        c.fillStyle='rgba(12,8,25,'+r()*.19+')';c.fillRect(x,y,d-2,step-2)
        if(kind!==3) for(let i=0;i<96;i++) {
          c.fillStyle=i%2?'#ffffff0c':'#130c2617'
          c.fillRect(x+r()*d*.52,y+r()*step,d*.47*r(),1+r()*2)
        }
        x+=d
      }
    }
  })
}
export function glow() {
  return paint('halo',256,256,c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128)
    for(const [t,col] of [[0,'#ffffffff'],[.22,'#ffffff89'],[.6,'#ffffff2e'],[1,'#ffffff00']]) g.addColorStop(t,col)
    c.fillStyle=g;c.fillRect(0,0,256,256)
  })
}
export function textile(a,b) {
  return paint('rug'+a+b,1024,700,(c,w,h,r)=>{
    c.fillStyle='#242039';c.fillRect(0,0,w,h)
    c.strokeStyle=gradient(c,[a,'#ecadd7',b],w,0)
    c.lineWidth=7
    c.strokeRect(25,25,w-50,h-50)
    c.save();c.translate(w*.66,h*.44)
    for(let i=0;i<17;i++){
      c.rotate(.038)
      c.beginPath();c.ellipse(0,0,216+i*23,115+i*26,1.75,0,2*Math.PI)
      c.lineWidth=4+i*.18;c.stroke()
    }
    c.restore()
    for(let i=0;i<42000;i++){
      c.fillStyle=i%2?'#f5d9ff20':'#13102538';c.fillRect(r()*w,r()*h,3,3)
    }
  })
}
export function arcadeScreen(a,b) {
  return paint('arcade'+a+b,512,440,(c,w,h,r)=>{
    c.fillStyle=gradient(c,['#140738','#391aa1',b,a],0,h);c.fillRect(0,0,w,h)
    for(let i=0;i<130;i++) disk(c,r()*w,r()*295,r()*3,'#fffc')
    for(let i=0;i<5;i++) for(let j=0;j<9;j++){
      c.fillStyle=['#ff678e','#ffcc75','#fff','#73eeff','#9e87ff'][i]
      const x=43+49*j,y=54+i*39
      c.fillRect(x,y,26,14);c.fillRect(x-5,y+8,36,6)
      c.fillRect(x,y+14,6,6);c.fillRect(x+20,y+14,6,6)
      c.fillStyle='#140738'; c.fillRect(x+5,y+5,5,6);c.fillRect(x+16,y+5,5,6)
    }
    c.fillStyle='white';c.fillRect(213,366,52,17);c.fillRect(230,350,16,26)
    c.fillRect(236,298,5,30)
    c.fillStyle='#0003';for(let y=0;y<h;y+=5)c.fillRect(0,y,w,2)
  })
}
export function sign(a) {
  return paint('sign'+a,768,144,(c,w,h)=>{
    c.fillStyle='#160c32';c.fillRect(0,0,w,h)
    c.font='italic 900 110px Arial';c.textAlign='center';c.shadowBlur=17;c.shadowColor=a
    c.fillStyle='#ffe5f8';c.fillText('STAR  RAID',384,110)
  })
}

