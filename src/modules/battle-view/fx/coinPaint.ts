import {burst,clamp,ease,glow,ring,star,tau,type Scene,type Pen} from './light'
import {BOUNCE,CREDIT,COIN_END,toss,type Flight} from './coinFlight'

// Orthographic projection of a milled cylinder. The visible rim switches
// sides every half turn, with the specular band fixed to the light.
function mint(g:Pen,img:HTMLImageElement|undefined,p:ReturnType<typeof toss>){
 const {x,y,r,pitch,tilt,roll}=p
 if(r<.5)return
 const z=Math.cos(pitch),flat=Math.abs(z),edge=Math.sin(pitch)*r*.083
 g.save();g.translate(x,y);g.rotate(tilt)
 const band=g.createLinearGradient(-r,0,r,0)
 for(const [stop,color] of [[0,'#622504'],[.16,'#e98c17'],[.32,'#fff8b5'],[.52,'#c07716'],[.72,'#743310'],[.9,'#ffd66b'],[1,'#9d4908']] as const)band.addColorStop(stop,color)
 g.fillStyle=band
 g.beginPath()
 for(const sign of [-1,1]){
  for(let i=0;i<=48;i++){
   const u=(i/24-1)*sign
   g.lineTo(u*r,sign*(Math.abs(edge)+r*flat*Math.sqrt(Math.max(0,1-u*u))))
  }
 }
 g.closePath();g.fill()
 if(Math.abs(edge)>.35){
  g.lineWidth=Math.max(.65,r*.024);g.strokeStyle='#421900a8';g.beginPath()
  for(let i=0;i<48;i++){
   const a=Math.PI*((i+roll*5%1)/48)
   const px=r*Math.cos(a),py=-Math.sign(edge)*r*flat*Math.sin(a)
   g.moveTo(px,py-edge);g.lineTo(px,py+edge)
  }
  g.stroke()
 }
 if(flat>.012){
  // The near face is offset from the cylinder centre by the projected half thickness.
  g.translate(0,edge);g.scale(1,flat)
  g.beginPath();g.arc(0,0,r,0,tau);g.clip()
  g.fillStyle='#b97515';g.fill()
  g.save();g.rotate(roll)
  if(z>0&&img?.complete&&img.naturalWidth){
   const w=img.naturalWidth
   g.drawImage(img,w*.141,w*.096,w*.716,w*.656,-r,-r,2*r,2*r)
  }else{
   g.fillStyle=band;g.fillRect(-r,-r,r*2,r*2)
   ring(g,0,0,r*.81,'#663306',r*.12)
   ring(g,0,0,r*.78,'#ffe889',r*.025)
   g.fillStyle='#13383f';g.beginPath();g.arc(0,0,r*.63,0,tau);g.fill()
   for(let i=0;i<32;i++){
    g.rotate(tau/32)
    if(i%4===0)star(g,0,r*.82,r*.072,'#fff2af')
    else{g.fillStyle='#ffd876';g.fillRect(-.6,r*.77,1.2,r*.075)}
   }
   ring(g,0,0,r*.55,'#00aeaf',r*.025)
   g.save();g.rotate(Math.PI/4);star(g,0,0,r*.44,'#b58a38');g.restore()
   star(g,0,0,r*.63,'#fbc450');star(g,0,0,r*.39,'#7ffff7')
  }
  g.restore()
  const shine=Math.sin(pitch+.65)*r*1.3
  const light=g.createLinearGradient(shine-r*.4,0,shine+r*.4,r*.25)
  light.addColorStop(0,'#ffffd500');light.addColorStop(.5,'#fff6ce94');light.addColorStop(1,'#fff3ac00')
  g.fillStyle=light;g.fillRect(-r,-r,2*r,2*r)
  ring(g,0,0,r*.98,'#ffc455',r*.045)
  ring(g,0,0,r*.96,'#fff5be',r*.04,3.55,5.18)
 }
 g.restore()
}

export function paintCoin(s:Scene,flight:Flight,ms:number,img?:HTMLImageElement){
 const {g}=s,{floor,mana}=flight,p=toss(flight,ms),r=floor.r
 const near=1-clamp(Math.abs(ms-BOUNCE)/260)
 if(near){
  g.save();g.translate(p.x,floor.y+4);g.scale(1,.19)
  g.fillStyle='rgba(10,4,2,'+near*.78+')';g.beginPath();g.arc(0,0,r*1.28,0,tau);g.fill();g.restore()
 }
 if(ms>=BOUNCE){
  const t=clamp((ms-BOUNCE)/360)
  g.save();g.globalAlpha=1-t
  glow(s,'gold',floor.x,floor.y,2.7*r,1,r*.6)
  g.translate(floor.x,floor.y);g.scale(1,.29)
  ring(g,0,0,r*(1+ease(t)*1.4),'#ffe297',2)
  g.restore()
  burst(s,floor,t,'gold','spark',17)
 }
 if(ms<CREDIT){
  for(let i=1;i<=12;i++){
   const q=toss(flight,ms-i*7)
   const y=q.y+Math.sin(i*1.4)*i*.7,x=q.x+Math.cos(i*2)*i*.6
   glow(s,ms>BOUNCE?'ice':'gold',x,y,r*.43,(1-i/13)*.44)
   if(i%3===0)star(g,x,y,r*.055,'#ffefbb')
  }
  glow(s,'gold',p.x,p.y,p.r*1.7,.34)
  mint(g,img,p)
  const flash=Math.pow(Math.abs(Math.cos(p.pitch)),8)
  if(flash>.1)star(g,p.x-p.r*.71,p.y-p.r*.57,flash*r*.22,'#fff9d7')
 }else{
  const t=clamp((ms-CREDIT)/(COIN_END-CREDIT))
  g.save();g.globalAlpha=1-ease(t)
  glow(s,'ice',mana.x,mana.y,r*1.65,.65)
  ring(g,mana.x,mana.y,r*(.25+t*.86),'#92fbff',1.6)
  burst(s,{...mana,r:r*.7},t,'ice','dust',14)
  g.restore()
 }
}
