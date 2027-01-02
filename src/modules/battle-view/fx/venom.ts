import { clamp, ease, envelope, glow, n, out, ring, star, tau, type Pen, type Point, type Scene } from './light.ts'

export const BLADE_CONTACT=235
export const BLADE_GAP=255
export const VENOM_CONTACT=430

function oval(g:Pen,x:number,y:number,w:number,h:number,color:string){
 g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill()
}

// A lit liquid rim, rising bubbles and droplets following ballistic arcs.
function splash(s:Scene,p:Point,t:number,amber:boolean){
 const {g,seed}=s,r=p.r
 if(t<=0||t>=1)return
 const ink=amber?'#ffad29':'#a8fe38',core=amber?'#fff7bf':'#eeffae'
 g.save();g.translate(p.x,p.y)
 g.globalAlpha=envelope(t,.04,.62)
 glow(s,amber?'gold':'blight',0,0,r*1.6,1-t)
 for(let i=0;i<3;i++){
  const a=t*(1+i*.6)+i*tau/3
  ring(g,0,0,r*(.38+.88*out(t)),ink,2.6*(1-t),a,a+1.53)
 }
 for(let i=0;i<(s.light?10:20);i++){
  const k=seed+i*17,a=n(k)*tau,u=clamp(t*(.84+n(k+2)*.58))
  const d=r*(.2+out(u)*(.54+n(k+8)*1.12))
  const x=Math.cos(a)*d,y=Math.sin(a)*d+r*(1.8*u*u-1.35*u)
  const size=(1-u*.76)*r*(.05+n(k+3)*.115)
  g.save();g.translate(x,y);g.rotate(a)
  if(i%3===0){
   oval(g,0,0,size,size,'#34400a');ring(g,0,0,size,ink,1.1)
   oval(g,-size*.35,-size*.35,size*.31,size*.22,core)
  }else{
   oval(g,0,0,size*(2.6-u*1.9),size*.53,ink)
   oval(g,size*.45,0,size*.72,size*.25,core)
  }
  g.restore()
 }
 g.restore()
}

// A curved sabre sweeps across the portrait. The edge passes the centre at contact.
export function blade(s:Scene,p:Point,ms:number,hand:number){
 const {g}=s,r=p.r,t=clamp(ms/(2*BLADE_CONTACT)),u=ease(t)
 const x=(u-.5)*5.6
 g.save();g.translate(p.x,p.y);g.scale(r*hand,r);g.rotate(-.72)
 g.globalAlpha=envelope(t,.18,.27)
 // Three nested ribbons trace the blade's flight.
 for(const [width,ink] of [[.48,'#e54b164d'],[.27,'#ff890eb0'],[.12,'#ffdd61'],[.037,'#fffde2']] as const){
  const a=Math.max(-2.4,x-3.7),b=Math.min(2.4,x+.35)
  g.fillStyle=ink;g.beginPath();g.moveTo(a,.12*a*a)
  g.quadraticCurveTo((a+b)/2,.12*a*b-width,b,.12*b*b)
  g.quadraticCurveTo((a+b)/2,.12*a*b+width,a,.12*a*a);g.fill()
 }
 g.save();g.translate(x,.12*x*x);g.rotate(Math.atan(.24*x))
 g.globalAlpha*=envelope(t,.28,.37)
 glow(s,'gold',0,0,.98,.94)
 // Hooked point, silver bevel, amber fuller and obsidian grip.
 g.beginPath();g.moveTo(-.64,.09);g.quadraticCurveTo(.14,.21,.95,-.47)
 g.quadraticCurveTo(.54,.34,-.64,.31);g.closePath()
 g.fillStyle='#bc5a0c';g.fill();g.strokeStyle='#ffdf77';g.lineWidth=.045;g.stroke()
 g.beginPath();g.moveTo(-.62,.27);g.quadraticCurveTo(.46,.23,.95,-.47)
 g.quadraticCurveTo(.55,.38,-.62,.32);g.fillStyle='#fffde5';g.fill()
 g.fillStyle='#291622';g.fillRect(-1.18,.105,.54,.16)
 g.fillStyle='#ffc047';g.fillRect(-.72,-.09,.095,.55)
 for(let i=0;i<4;i++)g.fillRect(-1.17+i*.115,.105,.035,.16)
 oval(g,-.68,.18,.105,.105,'#b6ff34')
 g.restore();g.restore()
 if(ms>BLADE_CONTACT)splash(s,p,(ms-BLADE_CONTACT)/355,true)
}

export function dart(s:Scene,from:Point,p:Point,t:number){
 const {g}=s,u=t*t*(2-t),dx=p.x-from.x,dy=p.y-from.y
 g.save();g.translate(from.x+u*dx,from.y+u*dy);g.rotate(Math.atan2(dy,dx))
 g.globalAlpha=ease(t/.18)
 for(let i=0;i<9;i++)glow(s,'blight',-i*6,Math.sin(i+t*9)*2,13-i,(9-i)*.09)
 g.fillStyle='#70400c';g.fillRect(-44,-3,37,6)
 g.fillStyle='#d1ff51';g.fillRect(-36,-2,21,4)
 g.beginPath();g.moveTo(3,0);g.lineTo(-17,-6);g.lineTo(-13,0);g.lineTo(-17,6)
 g.fillStyle='#fff6b5';g.fill()
 for(const side of [-1,1]){
  g.beginPath();g.moveTo(-34,0);g.lineTo(-48,side*7);g.lineTo(-44,0);g.fillStyle='#ffad26';g.fill()
 }
 g.restore()
}

// The alchemist fans out acid jets. The cobra follows a sinuous path to the hero.
export function venom(s:Scene,from:Point,p:Point,ms:number,snake:boolean){
 const {g}=s,u=clamp(ms/VENOM_CONTACT),dx=p.x-from.x,dy=p.y-from.y
 const length=Math.max(1,Math.hypot(dx,dy)),bend=Math.min(54,length*.23)
 const wave=(v:number)=>bend*Math.sin(Math.PI*v)*(snake?Math.sin(tau*v+u*2):.7)
 if(ms<VENOM_CONTACT+160){
  g.save();g.translate(from.x,from.y);g.rotate(Math.atan2(dy,dx))
  const head=ease(u),tail=ease((ms-240)/350)
  const count=s.light?18:30
  g.globalAlpha=envelope(ms/590,.12,.3)
  // Tapered continuous stream, independent of the droplet sampling density.
  for(const [width,color] of [[1.55,snake?'#de651b60':'#95fe4240'],[1,snake?'#46210c':'#549017'],[.62,snake?'#ff9b20':'#b3f839'],[.18,'#fff8b9']] as const){
   g.beginPath()
   for(const sign of [1,-1]){
    for(let j=0;j<=count;j++){
     const q=sign===1?j/count:1-j/count,v=tail+(head-tail)*q
     const size=(snake?2+q*7:1+q*3.5)*width
     const slope=Math.atan2(wave(v+.002)-wave(v-.002),length*.004)
     g.lineTo(length*v-sign*Math.sin(slope)*size,wave(v)+sign*Math.cos(slope)*size)
    }
   }
   g.closePath();g.fillStyle=color;g.fill()
  }
  for(let i=0;i<=count;i++){
   const q=i/count,v=tail+(head-tail)*q,x=length*v,y=wave(v)
   const w=snake?2+q*6:1+q*3
   if(i%3===0)glow(s,snake?'gold':'blight',x,y,w*3,.57)
   if(snake&&i%2===0)oval(g,x,y,w*.45,w*.63,'#8a430c')
   if(!snake&&i%5===0)glow(s,'blight',x,y+Math.cos(i+u*7)*9,19,.42)
   if(i%4===0)oval(g,x,y+Math.sin(i*5+u*11)*11,1.7,1.7,'#fcffd7')
  }
  g.translate(length*head,wave(head))
  g.rotate(Math.atan2(wave(head+.01)-wave(head-.01),length*.02))
  if(snake){
   for(const side of [-1,1]){
    g.save();g.scale(1,side)
    g.beginPath();g.moveTo(-38,0);g.bezierCurveTo(-25,8,-19,32,-1,19)
    g.quadraticCurveTo(9,10,4,0);g.closePath()
    g.fillStyle='#442413';g.fill();g.strokeStyle='#ffbd34';g.lineWidth=2;g.stroke()
    g.beginPath();g.moveTo(5,6);g.quadraticCurveTo(21,10,24,3);g.lineTo(6,2);g.fillStyle='#fffec8';g.fill()
    ring(g,-10,12,4,'#ffae26',1.8)
    g.fillStyle='#da7625';g.fillRect(-24,5,10,2)
    g.restore()
   }
   oval(g,2,0,14,9,'#301b11')
   for(const sign of [-1,1])oval(g,6,sign*5,4,2,'#cbff41')
  }else star(g,0,0,6,'#eeffae')
  g.restore()
 }
 splash(s,p,(ms-VENOM_CONTACT)/520,false)
}
