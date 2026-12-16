import {small,T,V,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,rand,choose,group,mesh,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,texture,sign,glow,shade,bulb,bake} from './kit.js'
export function parcel(parent,x,y,z,s=1){
 const g=group(parent,x,y,z);g.scale.setScalar(s)
 box(g,0,.17,0,.84,.34,.52,0xd59652,.024)
 box(g,0,.17,0,.14,.346,.524,0xffce81)
 box(g,0,.17,0,.843,.348,.035,0x8e3e24)
 box(g,-.19,.347,0,.2,.006,.3,cream).rotation.y=.14
 for(let i=0;i<7;i++)box(g,-.24+i*.014,.352,.06,.008,.008,.084,ink)
 box(g,.24,.18,.264,.125,.1,.007,red)
 return g
}
export function letter(g,x,y,z,size=1) {
 const h=group(g,x,y,z);h.scale.setScalar(size)
 box(h,0,0,0,.94,.59,.125,0xffdf99,.026)
 for(const s of [-1,1]){
  bar(h,[.45*s,.258,.068],[0,-.048,.068],.012,0xa36034)
  bar(h,[.45*s,-.26,.068],[.108*s,.01,.068],.009,0xce945f)
 }
 cyl(h,0,-.04,.08,.093,.048,red,'z')
 ring(h,0,-.04,.109,.057,.007,brass)
 return h
}
function plant(g,x,z,H){
 const a=group(g,x,0,z);a.scale.setScalar(H)
 shade(a,0,0,.93,.9)
 cyl(a,0,.14,0,.136,.28,0xb56340,'y',.2)
 cyl(a,0,.272,0,.21,.064,0xe2874c)
 cyl(a,0,.303,0,.192,.016,0x2f211b)
 for(let i=0;i<(small?10:22);i++){
  const angle=i*2.4,r=.12+rand()*.21,h=.39+rand()*.5
  const s=group(a,0,.29,0);s.rotation.y=angle
  const tone=choose([0x90b43c,0x4c8b40,0x207052,0x23653d,0x75a744])
  bar(s,[0,0,0],[r*.65,h*.45,0],.009,tone)
  const leaf=oval(s,r*.83,h*.54,0,.13+rand()*.076,h*.82,.032,tone)
  leaf.rotation.z=-r*1.9;leaf.rotation.y=rand()*1.5
 }
}
function lamp(g,x,y,z){
 const a=group(g,x,y,z)
 cyl(a,0,0,0,.23,.078,ink)
 bar(a,[0,0,0],[-.25,.61,0],.038,gold)
 bar(a,[-.25,.61,0],[.29,1.14,0],.04,gold)
 for(const [u,v] of [[-.25,.61],[.29,1.14]])cyl(a,u,v,0,.085,.12,ink,'z')
 cyl(a,.32,1.01,0,.34,.25,teal,'y',.11)
 cyl(a,.32,.884,0,.344,.035,gold)
 oval(a,.32,.849,0,.36,.16,.36,lantern)
 glow(a,.32,.79,.1,1.54,0xffac42,.7)
 bulb(a,.32,.7,0,0xffb44a,2.1,2.25)
}
function rack(g,x){
 const a=group(g,x,.31,-2.89)
 box(a,0,1.46,0,3.78,2.96,.74,0x542f22,.048)
 box(a,0,2.95,0,3.95,.12,.84,oak,.03)
 for(let j=0;j<6;j++)for(let i=0;i<5;i++){
  const u=(j-2.5)*.605,v=.336+i*.57
  box(a,u,v,.381,.54,.49,.025,0x261c1a)
  if(rand()>.42){
   const col=choose([0xb6673c,0x794631,0x865334,0x884c2e,0xc7884a])
   box(a,u,v,.428,.53,.478,.09,col,.024)
   box(a,u,v+.034,.486,.235,.113,.024,gold)
   box(a,u,v+.034,.501,.186,.08,.005,cream)
   cyl(a,u,v-.102,.51,.042,.06,gold,'z')
  }else{
   const N=1+Math.floor(rand()*6)
   for(let k=0;k<N;k++)box(a,u,v-.207+k*.045,.408,.45,.045,.28,choose([cream,gilt,0xffc999,0xb47340])).rotation.y=rand()*.28
  }
 }
 for(let i=0;i<2;i++)parcel(a,-1.36+i*.7,3.02,.04,.71).rotation.y=rand()*.18
}
function strips(g,x,y,z,w,h){
 box(g,x,y,z,w,h,.018,ink)
 for(let a=-w/2+.14;a<w/2-.08;a+=.24)box(g,x+a,y,z+.014,.117,h*1.16,.018,0xffb226).rotation.z=-.54
}
function hardware(g){
 // Copper supply and return, over the sorting wall.
 for(const [y,z] of [[4.18,-3.1],[4.43,-3.1]]){
  cyl(g,0,y,z,.08,11.68,gold,'x')
  for(let i=-5;i<6;i+=1.6)cyl(g,i,y,z,.105,.084,iron,'x')
 }
 for(const x of [-5.39,-1.38,2.11,5.43]){
  box(g,x,2.28,-3.21,.15,4.55,.17,iron,.022)
  for(let j=0;j<5;j++)cyl(g,x,j+.28,-3.11,.039,.059,steel,'z',.039,6)
 }
 for(const x of [2.56,2.95,3.34]){
  cord(g,[[x,.3,-2.82],[x,2.7,-2.82],[x+.1,3.45,-2.82],[x+.42,3.59,-2.82],[5.64,3.59,-2.82]],.125,steel)
  for(const h of [1.7,2.9])cyl(g,x,h,-2.82,.161,.1,ink)
 }
 const fan=group(g,4.49,2.64,-3)
 box(fan,0,0,0,1.55,1.55,.28,iron,.08)
 cyl(fan,0,0,.16,.645,.1,black,'z')
 ring(fan,0,0,.21,.67,.05,steel)
 for(let j=0;j<12;j++)box(fan,0,(j-5.5)*.096,.24,2*Math.sqrt(.39-((j-5.5)*.096)**2),.042,.08,iron)
 for(const x of [-4.56,-.06,4.67]){
  box(g,x,3.87,-3,1.64,.21,.38,ink,.06)
  box(g,x,3.805,-2.965,1.44,.105,.37,lantern,.04)
  glow(g,x,3.69,-2.86,2.15,0xff9c38,.59)
 }
 for(const x of [-5.86,5.86]){
  const arm=group(g,x,0,-3.48);arm.rotation.y=x<0?-pi/2:pi/2
  box(arm,x<0?1.5:-1.5,2.3,0,3,4.6,.24,iron)
 }
}
function pendant(g,x,y,z){
 // Single brass overhang, black enamel shade, pools of tungsten light.
 bar(g,[x,4.35,-3.23],[x,4.35,z],.044,ink)
 bar(g,[x,3.8,-3.14],[x,4.35,z-.36],.023,brass)
 cyl(g,x,(4.35+y)/2,z,.019,4.35-y,ink)
 cyl(g,x,y,z,.096,.165,gold)
 cyl(g,x,y-.184,z,.397,.276,0x13222d,'y',.107)
 ring(g,x,y-.32,z,.394,.025,gold,'y')
 cyl(g,x,y-.321,z,.381,.019,lantern)
 oval(g,x,y-.367,z,.176,.171,.176,lantern)
 glow(g,x,y-.398,z,2.06,0xffb74c,.84)
 bulb(g,x,y-.61,z,0xffaf56,4.6,4.47)
}
function extras(g){
 pendant(g,-1.759,3.666,-.838)
 // Work order, loose correspondence, satchel and clock.
 const c=group(g,-5.5,2.88,-2.29);c.rotation.y=1.17
 cyl(c,0,0,0,.449,.126,ink,'z')
 cyl(c,0,0,.073,.395,.043,cream,'z')
 ring(c,0,0,.109,.397,.024,gold)
 for(let i=0;i<12;i++)box(c,.317*Math.sin(i*pi/6),.317*Math.cos(i*pi/6),.104,.024,.079,.015,ink).rotation.z=-i*pi/6
 bar(c,[0,0,.126],[.199,.211,.126],.018,ink);bar(c,[0,0,.127],[-.127,.08,.127],.026,ink)
 cyl(c,0,0,.128,.042,.034,red,'z')
 const cart=group(g,.12,0,-1.946)
 shade(cart,0,0,2.72,1.59)
 box(cart,0,.423,0,1.316,.79,.895,0x69381d,.036)
 for(let i=0;i<4;i++)box(cart,0,.184+i*.19,.463,1.31,.173,.059,0x98512b,.014)
 for(const i of [-1,1]){
  box(cart,i*.561,.444,.52,.103,.825,.084,0x472719)
  for(const j of [.125,.755])cyl(cart,i*.563,j,.576,.024,.029,steel,'z')
 }
 sign(cart,0,.451,.51,.756,.221,'INBOUND','#ffe1a5')
 parcel(cart,-.176,.838,.118,.91).rotation.y=.205
 parcel(cart,.046,1.146,.108,.78).rotation.y=-.194
 for(const [x,z,a] of [[-1.926,-.04,.21],[-2.129,.18,-.13]]){
  const e=letter(g,x,.063,z,.514);e.rotation.order='YXZ';e.rotation.x=-pi/2;e.rotation.y=a
 }
 // Channel light goes around the crate and turns under the belt.
 const guide=light(0x61f6c1)
 cord(g,[[.933,.016,-3],[.933,.016,-1.51],[.94,.016,-.734],[.809,.016,-.478],[.29,.016,-.371],[-.05,.016,-.291],[-.18,.016,.434]],.022,guide,39)
 for(let j=0;j<12;j++)glow(g,.932,.052,-2.44+.16*j,.729,0x29ffbb,.09)
 for(const x of [-1.1,1.79]){
  box(g,x,1.116,-3.09,.137,1.68,.123,iron)
  for(const y of [.37,1.72])box(g,x,y,-3.016,.158,.09,.125,gold)
 }
 // Corner detailing, louvres and window reflections
 for(const s of [-1,1]){
  for(let i=0;i<10;i++)box(g,5.73*s,1.041+i*.17,-2.163,.083,.105,1.15,iron,.024)
  for(const z of [-.869,.554]){
   const pane=group(g,5.957*s,1.838,z)
   for(let j=0;j<2;j++)box(pane,0,.29,j*.165,.014,2.229,j?.048:.164,new T.MeshBasicMaterial({color:0xdefaff,transparent:true,opacity:.043,depthWrite:false})).rotation.x=.292
  }
 }
}
function sortingDesk(g){
 const d=group(g,-3.29,0,-.79)
 shade(d,0,0,5.7,2.3)
 for(const x of [-1.49,1.5]){
  box(d,x,.51,0,.64,1.02,.91,teal,.047)
  for(let j=0;j<3;j++){
   box(d,x,.223+j*.302,.472,.544,.263,.061,0x277478,.022)
   box(d,x,.25+j*.302,.52,.22,.035,.078,gold,.012)
  }
 }
 box(d,0,.86,.036,3.55,.22,.8,oak)
 box(d,0,1.054,0,3.91,.143,1.25,0xd59051,.046)
 box(d,0,1.016,.631,3.82,.04,.014,brass)
 lamp(d,-1.57,1.147,-.17)
 for(let i=0;i<11;i++)box(d,-.91,1.14+i*.02,.25,.57,.018,.373,choose([cream,0xf0bc79])).rotation.y=rand()*.18
 const crt=group(d,1.259,1.128,0);crt.rotation.y=.36
 box(crt,0,.079,0,.67,.159,.48,iron,.036)
 box(crt,0,.5,0,.98,.77,.59,0xd7ac70,.098)
 box(crt,0,.536,.265,.83,.55,.154,ink,.06)
 const map=texture(256,162,(c,w,h)=>{
  c.fillStyle='#073536';c.fillRect(0,0,w,h)
  c.fillStyle='#62ffbb';c.font='bold 26px monospace';c.fillText('> OUTBOX_',16,37)
  for(let i=0;i<5;i++)c.fillRect(17,62+i*18,rand()*110+74,6)
 })
 mesh(crt,new T.PlaneGeometry(.704,.427),new T.MeshBasicMaterial({map}),0,.545,.346)
 glow(crt,0,.55,.426,1.2,0x54fbdb,.22)
 for(let i=0;i<4;i++)cyl(crt,.18+i*.049,.2,.302,.016,.026,i?ink:mint,'z')
 box(d,1,1.15,.47,.84,.052,.23,black,.024)
 for(let j=0;j<3;j++)for(let k=0;k<11;k++)box(d,.65+k*.066,1.19,.397+j*.066,.05,.023,.051,cream)
 cyl(d,.22,1.271,.33,.125,.276,red)
 cyl(d,.22,1.412,.33,.103,.01,0x512d20)
 ring(d,.36,1.28,.33,.071,.026,red)
}
export function buildShell(g,config){
 // Chamfered layered plinth with a narrow reveal.
 function plinth(w,d,b,y,h,col){
  const pts=[[-w+b,-d],[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]]
  const shape=new T.Shape(pts.map(p=>new T.Vector2(...p)))
  const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelThickness:.053,bevelSize:.054,bevelSegments:3})
  geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
  mesh(g,geo,col,0,y,0).rotation.x=-pi/2
 }
 plinth(6.09,3.69,.86,-.94,.4,black)
 plinth(6.16,3.76,.88,-.51,.09,brass)
 plinth(6.22,3.82,.88,-.402,.31,iron)
 plinth(6.09,3.69,.89,-.148,.058,ink)
 for(let i=-5;i<=5;i++){
  for(const x of [-.28,.28])cyl(g,i+x,-.212,3.89,.039,.028,steel,'z',.039,6)
  if(i%2===0)for(let j=0;j<9;j++)box(g,i-.32+.08*j,-.702,3.754,.036,.21,.038,iron)
 }
 for(const x of [-4.4,4.4])strips(g,x,-.219,3.883,1.56,.152)
 for(let i=0;i<12;i++)for(let j=0;j<7;j++){
  if((i===0||i===11)&&j===6)continue
  box(g,i-5.5,-.052,j-3,.993,.101,.993,paint(choose([0x47515b,0x4c5862,0x535e66,0x49545e]),.22,.32),.016)
 }
 for(const x of [-5.492,5.492])box(g,x,-.055,2.912,.87,.098,.841,iron,.026)
 // Soft baked light and reflected colour on ceramic tiles.
 if(!small){
 const floor=texture(1536,896,(ctx,w,h)=>{
  function pool(x,y,r,color,strength){
   const a=ctx.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,color);a.addColorStop(1,color+'00')
   ctx.globalAlpha=strength;ctx.fillStyle=a;ctx.fillRect(0,0,w,h)
  }
  pool(382,472,326,'#ff9f40',.25);pool(1241,376,394,'#ffb043',.29)
  pool(887,357,198,'#32ffd1',.27);pool(56,604,199,'#ff931b',.39)
  ctx.globalAlpha=.07
  for(let i=0;i<8200;i++){
   ctx.fillStyle=rand()>.5?'#687577':'#fff2df'
   ctx.fillRect(rand()*w,rand()*h,rand()*6,.88)
  }
 })
 const glaze=mesh(g,new T.PlaneGeometry(11.62,6.64),new T.MeshBasicMaterial({map:floor,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,.003,0)
 glaze.rotation.x=-pi/2
 }
 // Back wall, exposed ribs, pilasters and cutaway glazing.
 box(g,0,2.277,-3.515,12.12,4.67,.348,ink,.06)
 for(let j=0;j<4;j++)for(let i=0;i<8;i++)box(g,(i-3.5)*1.493,.59+j*1.16,-3.292,1.483,1.146,.098,config?.wall||choose([0x6a5446,0x6a5c50,0x645244]),.034)
 box(g,0,4.59,-3.41,12.37,.26,.63,iron,.048)
 for(const s of [-1,1]){
  const x=s*5.98
  box(g,x,1.9,-2.41,.283,3.8,2.06,ink)
  box(g,x,3.94,-2.41,.36,.16,2.03,iron,.04)
  for(const z of [-3.43,-1.39,.084,1.55]){
   box(g,x,2,z,.095,4,.099,iron)
   box(g,x,.157,z,.174,.32,.19,black)
  }
  for(const y of [.1,3.09,3.96])box(g,x,y,.071,.125,.116,3.043,iron)
  box(g,x,2,.075,.018,3.84,2.88,new T.MeshStandardMaterial({color:0x8beaff,opacity:.105,transparent:true,depthWrite:false}))
  for(let j=0;j<5;j++)box(g,x-s*.16,2.07,-3.21+j*.362,.094,3.61,.332,0x774731)
  box(g,x,1.98,1.535,.16,3.99,.202,ink,.042)
  for(const y of [.42,3.66])box(g,x,y,1.55,.174,.081,.211,gold)
  box(g,x,2.34,1.661,.082,.83,.051,lantern)
  glow(g,x,2.37,1.78,1.42,0xffb065,.48)
 }
 if(config){
  box(g,0,.147,-3.12,11.57,.266,.212,ink)
  shade(g,0,-3.12,20,3.48);shade(g,-5.86,-.28,2.51,8.91);shade(g,5.86,-.28,2.53,8.91)
  return
 }
 hardware(g);extras(g);rack(g,-3.45);sortingDesk(g)
 plant(g,-5.24,1.462,2.16);plant(g,-4.6,2.02,1.29);plant(g,1.53,-2.06,1.83)
 plant(g,5.36,-1.86,1.62)
 for(let i=0;i<3;i++)parcel(g,3.55+i*.23,i*.34,-1.73).rotation.y=-.3+i*.2
 // Printed service route inlaid in the floor.
 for(const z of [2.79,2.87])box(g,0,.006,z,9.55,.009,.032,0xdf994c)
 for(const x of [-3.9,-3.56,-3.22,.92,1.26,1.6,3.9,4.24,4.58])for(const s of [-1,1])box(g,x,.012,2.552+s*.075,.085,.012,.214,0xf8bb60).rotation.y=-s*.82
 for(const z of [-2.45,-1.95,-1.45,-.95,-.45,.05])box(g,-.846,.01,z,.065,.018,.304,cream)
 box(g,0,.147,-3.12,11.57,.266,.212,ink)
 shade(g,0,-3.12,20,3.48)
 shade(g,-5.86,-.28,2.51,8.91)
 shade(g,5.86,-.28,2.53,8.91)
 for(const x of [-5.34,-5.16]){
  for(let i=0;i<3;i++)box(g,x,.081+i*.084,2.41,.144,.067,.205,brass)
 }
}
export {strips,lamp,plant,pendant}
