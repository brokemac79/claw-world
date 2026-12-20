// The wider camera looks straight into the original block. On a tall screen
// the upper part of the frame extends into the district's solid blue fog.
// Paint the distant London horizon once, beyond the last visible buildings.
// Its own seed keeps every window, street light and vehicle in place.
export function paintHorizon(c,w,h,moonY=151) {
  let seed=12017
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function dot(x,y,r,color){
   c.fillStyle=color
   c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  function line(x,y,u,v,color,width=1){
   c.strokeStyle=color;c.lineWidth=width
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function haze(x,y,r,color){
   const glow=c.createRadialGradient(x,y,0,x,y,r)
   glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00')
   c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
  }
  const sky=c.createLinearGradient(0,0,0,h)
  for(const [stop,ink] of [[0,'#080f23'],[.23,'#10284a'],[.47,'#26517a'],[.62,'#926078'],[.72,'#ef9464'],[.95,'#203550']])
   sky.addColorStop(stop,ink)
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  haze(435,447,310,'#ffba707a')
  for(let i=0;i<260;i++){
   const x=random()*w,y=random()*330,r=.45+1.55*random()**3
   c.globalAlpha=(.4+random()*.6)*(1-y/370)
   dot(x,y,r,i%7?'#d5eaff':'#ffc997')
   if(r>1.8)haze(x,y,7,'#a7d8ff94')
  }
  c.globalAlpha=1
  // Warm pearl moon with subtle maria and a soft band of high cirrus.
  const x=1000,y=moonY,r=41
  haze(x,y,201,'#ffc47d55');haze(x,y,84,'#fff3c28c')
  c.save()
  const orb=c.createLinearGradient(x-r,y-r,x+r,y+r)
  orb.addColorStop(0,'#fffef2');orb.addColorStop(1,'#ffd48c')
  dot(x,y,r,orb);c.clip()
  for(let i=0;i<49;i++)dot(x+(random()-.4)*2*r,y+(random()-.4)*2*r,2+random()*10,'#d7823515')
  c.restore()
  for(let i=0;i<26;i++){
   const x=random()*w,y=184+random()*186
   c.save();c.translate(x,y);c.scale(1,.025+random()*.047)
   haze(0,0,55+random()*260,'#ffd4b712');c.restore()
  }
  // Terrace roofs, the clock tower and the wheel, in layers of river mist.
  function roofs(level,color){
   for(let x=-9;x<w;){
    const width=13+random()*42,y=level-random()*50
    c.fillStyle=color;c.fillRect(x,y,width,h-y)
    if(random()<.45)c.fillRect(x+6,y-8,width*.5,9)
    for(let p=x+4;p<x+width-4;p+=8)
     for(let q=y+5;q<level+32;q+=11)if(random()<.27){
      c.fillStyle=random()<.8?'#ffd29484':'#86cbff63';c.fillRect(p,q,3,4)
     }
    x+=width+random()*4
   }
  }
  roofs(432,'#645671')
  c.save();c.translate(359,321)
  c.fillStyle='#23304a';c.fillRect(-19,-22,38,141)
  c.fillRect(-23,-22,46,47);c.fillRect(-15,-49,30,28)
  c.beginPath();c.moveTo(-17,-47);c.lineTo(0,-93);c.lineTo(17,-47);c.fill()
  line(0,-94,0,-111,'#223350',3)
  dot(0,-111,2,'#ffd393')
  for(const i of [-1,1]){
   line(19*i,-22,19*i,-43,'#26334c',3)
   line(13*i,28,13*i,114,'#b27c51',2)
  }
  for(let j=-8;j<=8;j+=8)line(j,-43,j,-29,'#ffcb7b',4)
  for(const j of [-22,22,26])line(-23,j,23,j,'#fbb362',3)
  haze(0,0,42,'#ffb34a97');dot(0,0,16,'#f6b364');dot(0,0,13,'#ffeed4')
  line(0,0,-6,4,'#3b2733',3);line(0,0,10,-3,'#3b2733',3)
  c.restore()
  c.save();c.translate(611,307);c.scale(.91,1)
  for(const radius of [80,86]){
   c.strokeStyle='#3d465e';c.lineWidth=3
   c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.stroke()
  }
  for(let i=0;i<32;i++){
   const a=2*Math.PI*i/32,x=Math.cos(a),y=Math.sin(a)
   line(0,0,x*80,y*80,'#445675ab',1.6)
   line(x*80,y*80,x*86,y*86,'#dca394',2)
   dot(x*88,y*88,4.5,'#38435e');dot(x*88,y*88,2.9,'#ffe1a1')
  }
  for(const dx of [-37,42])line(0,0,dx,99,'#3d465b',7)
  dot(0,0,7,'#ffc483')
  c.restore()
  // The Shard catches the same warm light as the moon.
  c.beginPath();c.moveTo(842,437);c.lineTo(886,256);c.lineTo(897,437)
  c.fillStyle='#344b6a';c.fill()
  c.beginPath();c.moveTo(888,276);c.lineTo(918,437);c.lineTo(896,437)
  c.fillStyle='#84617a';c.fill()
  line(889,278,913,412,'#f4c19e',2.5)
  for(let i=0;i<20;i++){
   const y=298+6*i
   line(887-(y-264)*.21,y,886+(y-264)*.047,y,i%6===0?'#ffddafad':'#8ab5cf55',2)
  }
  roofs(451,'#304364')
  // Light along the Thames. A thin line of lamps stays visible in the mist.
  const water=c.createLinearGradient(0,454,0,557)
  water.addColorStop(0,'#785574');water.addColorStop(.65,'#304f74');water.addColorStop(1,'#213d5f')
  c.fillStyle=water;c.fillRect(0,454,w,120)
  for(let i=0;i<680;i++){
   const x=random()*w,y=456+random()*98
   line(x,y,x+8+random()*38,y,random()<.48?'#1324453d':'#e1eff72b',1.6)
  }
  for(let x=-92;x<w+100;x+=139){
   c.fillStyle='#1a3048'
   c.beginPath();c.moveTo(x,465);c.lineTo(x,430);c.lineTo(x+141,430)
   c.lineTo(x+141,465);c.lineTo(x+130,465)
   c.bezierCurveTo(x+115,430,x+25,430,x+10,465);c.fill()
   line(x,429,x+140,429,'#df986e',2.4)
   for(const post of [x,x+69]){
    line(post,431,post,415,'#16283e',4)
    haze(post,415,18,'#ffb044b8');dot(post,415,3.7,'#fff0bb')
   }
   for(let j=0;j<50;j++){
    const dx=x+134+random()*25, y=458+random()*68
    line(dx,y,dx+2+random()*14,y,'#e9a07463',2.2)
   }
  }
  for(let i=0;i<91;i++){
   const x=960+random()*58,y=456+random()*96
   line(x,y,x+4+random()*31,y,'#ffe7a879',2)
  }
  roofs(566,'#1c304c')
  const fog=c.createLinearGradient(0,365,0,621)
  fog.addColorStop(0,'#20355000');fog.addColorStop(.55,'#20355056');fog.addColorStop(1,'#203550')
  c.fillStyle=fog;c.fillRect(0,365,w,h)
}
