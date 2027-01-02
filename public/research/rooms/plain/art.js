import * as T from './vendor/three.module.min.js'
export function canvas(w,h,draw){
 const el=document.createElement('canvas')
 el.width=w; el.height=h
 const c=el.getContext('2d')
 c.rectf=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 c.circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 c.grad=(y,h,...colors)=>{const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 c.glow=(x,y,r,col)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.rectf(x-r,y-r,2*r,2*r,g)}
 draw(c,w,h)
 const t=new T.CanvasTexture(el)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function random(seed=432){
 return ()=>((seed=seed*16807%2147483647)/2147483647)
}
export const soft=canvas(128,128,c=>c.glow(64,64,64,'#ffffff'))
export const shade=canvas(128,128,c=>{
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
 const a=Math.max(0,Math.abs(x-64)-30),b=Math.max(0,Math.abs(y-64)-30)
 const d=Math.max(0,1-Math.hypot(a,b)/34)
 c.rectf(x,y,1,1,'rgba(3,0,20,'+d*d*(3-2*d)+')')
 }
})
export function city(){
 return canvas(1200,800,(c,w,h)=>{
 const r=random()
 c.rectf(0,0,w,h,c.grad(0,h,'#10104e','#523cc5','#ef84d2','#fc9a90'))
 for(let i=0;i<230;i++)c.circle(r()*w,r()*480,r()*1.9,'#eeeaff')
 c.glow(850,193,215,'#ffeeeea8')
 c.circle(850,193,69,'#fff2f6')
 for(let i=0;i<37;i++)c.rectf(r()*1400-150,r()*300+270,r()*260,2+r()*14,'#ffa1ee47')
 for(let layer=0;layer<3;layer++){
 const ink=['#8a4cad','#512881','#231d54'][layer]
 for(let x=-10;x<1200;){
 const ww=32+Math.floor(r()*85),y=335+layer*130+Math.floor(r()*210)-((x<280||x>920)?130*r():0)
 c.rectf(x,y,ww,800-y,ink)
 c.rectf(x+14,y-9,ww*.48,15,ink)
 if(r()<.5){c.rectf(x+ww*.5,y-60,3,80,ink);c.circle(x+ww*.5+1,y-60,3,'#ffacc7')}
 for(let i=x+7;i<x+ww-8;i+=10)
 for(let j=y+12;j<800;j+=15)if(r()<.35)c.rectf(i,j,5,7,r()<.6?'#ffc980':'#aff8ff')
 if(layer==1||r()<.25)c.rectf(x+2,y,3,130,'#ec62e3')
 x+=ww+3
 }
 }
 })
}
export const screen=canvas(1024,512,(c,w,h)=>{
 const r=random(123)
 c.rectf(0,0,w,h,c.grad(0,h,'#26105e','#c31fae','#ff7048','#380373'))
 c.glow(543,216,350,'#ff5821b0')
 c.circle(543,216,144,c.grad(90,260,'#fff4a5','#ff5a45'))
 for(let i=180;i<350;i+=16)c.rectf(380,i,320,(i-135)*.043,'#ff5f6c')
 for(let i=0;i<124;i++){let x=r()*w,y=r()*195;if(Math.abs(x-550)>170)c.circle(x,y,1.8*r(),'#fff')}
 for(let i=0;i<4;i++){
 c.fillStyle=['#dd3576','#7a2089','#3a1268','#130f3d'][i]
 c.beginPath();c.moveTo(0,h)
 for(let x=-8;x<1100;x+=26)c.lineTo(x,300+i*42+r()*32-Math.abs(x-530)*(.24+.08*Math.sin(x*.04+i)+r()*.12))
 c.lineTo(1100,h);c.fill()
 }
 c.fillStyle='#191441';c.fillRect(0,430,w,100)
 c.strokeStyle='#d947bb';c.lineWidth=1.8
 for(let i=-14;i<15;i++){
 c.beginPath();c.moveTo(540+i*16,430);c.lineTo(540+i*100,512);c.stroke()
 }
 for(let y of [430,435,443,455,475,505])c.rectf(0,y,w,2,'#ec5bca')
})
export const print=canvas(512,700,(c,w,h)=>{
 c.rectf(0,0,w,h,'#efe5c8')
 c.circle(252,223,175,'#fa482b')
 const r=random()
 for(let i=0;i<4;i++){
 c.fillStyle=['#d13946','#843054','#28255b','#17173d'][i]
 c.beginPath();c.moveTo(0,625)
 for(let x=-10;x<540;x+=14)c.lineTo(x,366+56*i-140*Math.sin(3.1*x/527+i*1.7)+30*r())
 c.lineTo(540,625);c.fill()
 }
 c.fillStyle='#17173d';c.font='bold 40px monospace';c.fillText('S U M M I T',25,674)
 c.fillText('01',431,674)
})
export const carpet=canvas(1024,690,(c,w,h)=>{
 c.rectf(0,0,w,h,'#fff')
 c.strokeStyle='#b3aadb';c.lineWidth=7
 c.strokeRect(29,29,w-58,h-58);c.strokeRect(42,42,w-84,h-84)
 c.lineWidth=23
 for(let i=0;i<10;i++){
 c.beginPath();c.arc(-14,270,130+69*i,0,7);c.stroke()
 c.beginPath();c.arc(1080,660,68+66*i,0,7);c.stroke()
 }
 const r=random()
 for(let i=0;i<60000;i++)c.rectf(r()*w,r()*h,3,3,'#10063719')
})
export function grain(){
 return canvas(1024,1024,(c,w,h)=>{
 const r=random()
 c.rectf(0,0,w,h,'#736774')
 for(let y=0;y<h;y+=48){
 for(let x=-Math.round(r()*380);x<w;x+=400){
 c.rectf(x,y,397,46,'hsl(30,10%,'+(84+13*r())+'%)')
 for(let j=0;j<74;j++)c.rectf(x+r()*270,y+r()*45,r()*130,r()+.38,'#52486712')
 }}
 })
}
export const gridTex=canvas(1200,960,(c,w,h)=>{
 for(let i=0;i<w;i+=50)c.rectf(i,0,2,h,'#ffffff')
 for(let i=0;i<h;i+=50)c.rectf(0,i,w,2,'#ffffff')
})

export const horizon=canvas(1024,512,(c,w,h)=>{
 const r=random(10)
 c.rectf(0,0,w,h,c.grad(0,h,'#040d26','#185568','#60daba','#c6f3a7'))
 for(let i=0;i<300;i++)c.circle(r()*w,r()*316,1.7*r(),'#ecf9fc')
 c.glow(313,203,190,'#f1ffe790')
 c.circle(313,203,65,'#f7ffeb')
 for(let i=0;i<4;i++){
 c.fillStyle=['#428d97','#1c616e','#0c3448','#061a31'][i]
 c.beginPath();c.moveTo(0,h)
 for(let x=0;x<1080;x+=17)c.lineTo(x,246+66*i+r()*11+Math.sin(x*.0123+i*2)*42+Math.cos(x*.006-i)*59)
 c.lineTo(w,h);c.fill()
 }
 for(let j=0;j<78;j++){
 let x=r()*w,y=492+16*r(),s=r()*67+25
 c.fillStyle='#03132b';c.beginPath();c.moveTo(x-19,y+34);c.lineTo(x,y-s);c.lineTo(x+18,y+34);c.fill()
 }
})
export const rings=canvas(1024,512,(c,w,h)=>{
 const r=random(13)
 c.rectf(0,0,w,h,c.grad(0,h,'#070320','#1a1259','#45218c'))
 for(let i=0;i<650;i++)c.circle(r()*w,r()*h,2*r(),'#fce5fd')
 c.glow(537,202,376,'#ef68fc99')
 c.translate(537,225);c.rotate(-.317)
 c.circle(0,0,158,c.grad(-139,318,'#ea64fa','#47228f','#110929','#09041d'))
 for(let i=0;i<15;i++){
 c.strokeStyle=i%2?'#aa60e7':'#fbc5ff'
 c.lineWidth=r()*6
 c.beginPath();c.ellipse(0,0,215+i*8,45+i*2,0,0,Math.PI);c.stroke()
 c.beginPath();c.ellipse(0,0,215+i*8,45+i*2,0,Math.PI,Math.PI+.72);c.stroke()
 c.beginPath();c.ellipse(0,0,215+i*8,45+i*2,0,Math.PI*2-.72,Math.PI*2);c.stroke()
 }
})

