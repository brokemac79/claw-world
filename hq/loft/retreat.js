import {countJobs} from './rooms.js'
import {T,small,V,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,rand,choose,group,mesh,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,texture,sign,glow,shade,bulb,bake} from './kit.js'
import {stageDisplay,desk,mug,terminal,readout,dais,cyan,amber} from './fittings.js'
import {plant,lamp,pendant} from './props.js'
const walnut=0x6b3726,leather=0x96362a
function rug(g,x,z,w,d,col){
 box(g,x,.02,z,w,.041,d,col,.02)
 for(const i of [-1,1]){
  for(const margin of [.113,.178]){
   box(g,x,.046,z+(d/2-margin)*i,w-.22,.009,.024,brass)
   box(g,x+i*(w/2-margin),.046,z,.024,.009,d-.22,brass)
  }
  for(let j=0;j<28;j++)box(g,x+(w/2+.08)*i,.027,z-d*.479+j*d*.035,.174,.013,.055,cream)
 }
 for(let k=0;k<4;k++)box(g,x+(k-1.5)*1.168,.047,z,.77,.012,.77,0x963c30).rotation.y=pi/4
}
function shelves(g,x,w=3.53,sides=4){
 const a=group(g,x,.053,-2.811)
 box(a,0,1.939,0,w,3.79,.78,0x47251a,.026)
 for(let j=0;j<=sides;j++)box(a,0,.161+.876*j,.285,w+.061,.098,.557,oak,.022)
 for(const s of [-1,1])box(a,s*(w/2-.068),1.942,.381,.141,3.784,.339,walnut)
 for(let i=0;i<sides;i++){
  let u=.15-w/2
  while(u<w/2-.36){
   const width=.14+rand()*.182,h=.44+rand()*.309,v=.211+i*.876
   const m=choose([leather,teal,0xc37a3c,0x386454,0x2b4263,0x855742,0xb05a38,0x753039])
   const book=group(a,u+width*.5,v,.462)
   box(book,0,h/2,0,width-.012,h,.398,m,.009)
   box(book,0,h*.77,.202,width*.84,.032,.012,gold)
   if(!small)box(book,0,.073,.202,width*.84,.018,.012,gold)
   u+=width
  }
 }
}
function book(g,x,y,z){
 const d=group(g,x,y,z)
 d.rotation.x=.21
 for(const s of [-1,1]){
  const a=group(d);a.rotation.z=s*.169
  box(a,.435*s,0,0,.87,.082,1.044,leather,.027)
  box(a,.424*s,.109,0,.833,.141,.977,cream,.03)
  for(let j=0;j<8;j++)box(a,.422*s,.184,(j-3.5)*.091,j%3?.603:.452,.009,.014,oak)
 }
 box(d,.046,.17,.321,.043,.018,.795,red)
 return d
}
export function library(g,stage){
 rug(g,-.83,1.429,8.604,3.404,0x682925)
 shelves(g,-3.825);shelves(g,.007);shelves(g,3.82)
 const d=desk(g,-3.258,-.453,3.569,walnut,.92)
 lamp(d,-1.228,.953,-.153)
 book(d,.374,1.017,.028).scale.setScalar(.741)
 mug(d,1.309,.953,.094,0x5c7d5e)
 for(let j=0;j<5;j++){
  const a=group(g,-.512,.101+j*.115,-.966);a.rotation.y=.167*j
  box(a,0,.057,0,1,.114,.828,choose([teal,leather,oak]))
  box(a,.024,.058,.025,.961,.079,.81,cream)
 }
 const ladder=group(g,.781,0,-.776);ladder.rotation.x=-.333
 for(const s of [-1,1]){
  cyl(ladder,s*.484,1.928,0,.06,4.047,gold)
  cyl(ladder,s*.484,.132,0,.149,.104,ink,'x')
 }
 for(let j=0;j<10;j++)box(ladder,0,.36+j*.366,0,1.03,.071,.136,0xc8864a,.028)
 // An atlas drawn on a rotating sphere. The globe turns for a knowledge run.
 const stand=dais(g,3.417,.386,1.464,.669,gold)
 cyl(stand,0,.918,0,.232,.591,oak)
 ring(stand,0,2.04,0,1.33,.059,gold)
 const tilt=group(stage,3.417,2.039,.386)
 tilt.rotation.z=.324
 cyl(tilt,0,0,0,.053,2.836,gold)
 const atlas=group(tilt)
 const map=texture(1024,512,(c,w,h)=>{
  c.fillStyle='#175572';c.fillRect(0,0,w,h)
  for(const land of [
   [[-168,66],[-140,70],[-122,67],[-100,75],[-52,52],[-76,40],[-80,22],[-98,20],[-110,30],[-128,54],[-156,58]],
   [[-82,11],[-67,12],[-35,-7],[-48,-26],[-69,-55],[-77,-24]],
   [[-23,35],[8,38],[32,30],[44,10],[34,-24],[19,-36],[9,-21],[5,1],[-17,7]],
   [[-10,36],[-10,49],[8,54],[24,69],[65,74],[118,71],[156,62],[178,68],[140,37],[104,15],[99,3],[80,19],[74,7],[60,27],[43,9],[31,32],[23,40]],
   [[113,-21],[138,-12],[153,-32],[132,-39],[114,-33]],
   [[-57,59],[-73,79],[-28,83],[-17,73]],[[46,-13],[50,-12],[48,-24],[45,-21]]
  ]){
   c.beginPath();land.forEach(([x,y])=>c.lineTo((x+180)*w/360,(90-y)*h/180));c.closePath()
   c.fillStyle='#a0ba62';c.fill();c.strokeStyle='#ffdfa5';c.lineWidth=3;c.stroke()
  }
  c.fillStyle='#ffc16f77'
  for(let x=0;x<w;x+=w/24)c.fillRect(x,0,2,h)
  for(let y=0;y<h;y+=h/12)c.fillRect(0,y,w,2)
 })
 mesh(atlas,new T.SphereGeometry(1.154,small?24:56,small?16:38),new T.MeshStandardMaterial({map,roughness:.385}),0,0,0)
 for(const j of [-1,1])oval(tilt,0,1.407*j,0,.154,.151,.154,gold)
 for(const x of [-3.64,2.41])pendant(g,x,4.093,-1.754)
 const leaf=group(stage,-2.884,1.172,-.42)
 box(leaf,.284,0,0,.56,.015,.688,cream)
 const label=readout(g,-.127,4.044,-2.048,2.257,.326,'#ffd28d')
 return ({t,p,data,busy,event,dt})=>{
  if(busy||p<5.6)atlas.rotation.y+=dt*.771
  leaf.rotation.z=busy||p<5.6?.18+2.79*(1+Math.sin(t*2))*.5:.18
  label(data.postcard?'CHEERS':data.offline?'NO FEED':event?'REPLAY':busy?'RUNNING':countJobs(data.jobs.length).toUpperCase())
 }
}
function stove(g){
 const stove=group(g,-.29,0,-2.179)
 shade(stove,0,0,3.09,2.338)
 box(stove,0,.083,.187,2.418,.178,1.866,iron,.031)
 cyl(stove,0,3.134,-.413,.237,2.817,ink)
 for(const y of [2.43,3.421,3.921])cyl(stove,0,y,-.413,.261,.094,gold)
 box(stove,0,1.218,0,1.75,1.779,1.416,ink,.13)
 box(stove,0,2.119,0,1.941,.102,1.595,iron,.041)
 box(stove,0,1.329,.666,1.414,1.153,.148,gold,.074)
 box(stove,0,1.329,.729,1.322,1.046,.122,black,.056)
 for(let j=0;j<7;j++)box(stove,-.487+j*.159,.56,.71,.082,.154,.036,gold)
 for(const j of [-1,1])cyl(stove,.611*j,.269,.461,.107,.352,ink)
}
export function home(g,stage){
 rug(g,.079,1.133,9.081,3.96,0x742514)
 const win=group(g,-3.491,2.666,-2.948)
 box(win,0,0,0,3.997,2.674,.262,walnut,.059)
 box(win,0,0,.132,3.682,2.416,.059,0x193760)
 oval(win,.86,.426,.197,.79,.79,.048,lantern)
 for(let i=0;i<28;i++)oval(win,rand()*3.441-1.72,rand()*1.312-.28,.19,.039,.04,.031,lantern)
 for(let i=0;i<8;i++)cyl(win,-1.601+i*.453,-.647,.239,.239,.711+rand()*.519,0x112c36,'y',.008)
 for(const x of [-.673,.673])box(win,x,0,.484,.067,2.541,.181,oak)
 for(const y of [-1.222,.022])box(win,0,y,.482,3.948,.094,.169,oak)
 for(const s of [-1,1])for(let j=0;j<3;j++)cyl(win,s*(1.687+j*.108),0,.613,.126,2.669,0x863e30,'y',.083)
 const couch=group(g,-3.262,0,-1.053)
 shade(couch,0,0,5.287,2.489)
 box(couch,0,.392,0,3.704,.548,1.556,0x17483f,.176)
 for(const i of [-1,0,1]){
  box(couch,i*1.033,.859,-.667,1.026,1.227,.398,0x337059,.122)
  box(couch,i*1.033,.572,.021,1.026,.31,1.269,0x438563,.109)
 }
 for(const i of [-1,1]){
  box(couch,i*1.71,.658,.031,.411,.69,1.509,0x23594e,.121)
  box(couch,1.047*i,1.016,-.02,.741,.737,.212,i<0?gilt:0xcc5d33,.102).rotation.z=i*.334
 }
 stove(g)
 const flames=[]
 for(let j=0;j<7;j++){
  const f=oval(stage,-.779+j*.162,1.187,-1.364,.213,.443,.106,j%2?amber:lantern)
  flames.push(f)
 }
 const fire=bulb(stage,-.286,1.073,-.964,0xff7912,4.62,3.52)
 glow(stage,-.275,1.223,-1.262,2.147,0xff7112,.68)
 const tv=readout(g,3.198,2.787,-2.872,3.927,1.46,'#ffce81')
 const table=dais(g,3.281,.347,1.666,.69,gold)
 const windows=light(0xffe8a4),dock=light(0x253348);windows.userData.dynamic=dock.userData.dynamic=true
 const model=group(table,0,.724,0);model.rotation.y=-.323
 box(model,0,.598,0,1.991,1.192,1.579,cream,.037)
 for(const i of [-1,1]){
  box(model,i*.535,1.533,0,1.427,.153,1.951,0xac3325,.022).rotation.z=-i*.622
  box(model,i*.676,.719,.813,.434,.498,.063,oak)
  box(model,i*.676,.714,.847,.332,.407,.043,i<0?dock:windows)
  box(model,i*.676,.714,.889,.033,.427,.036,oak)
 }
 const triangle=new T.Shape();triangle.moveTo(-.99,0);triangle.lineTo(0,.716);triangle.lineTo(.99,0)
 mesh(model,new T.ShapeGeometry(triangle),cream,0,1.187,.787)
 box(model,0,.457,.862,.516,.896,.126,teal,.014)
 oval(model,.132,.462,.949,.071,.071,.061,gold)
 box(model,.656,1.817,-.526,.306,.909,.38,walnut,.021)
 plant(g,5.213,-1.214,2.453)
 const vacuum=group(stage,.821,.058,1.949)
 shade(vacuum,0,0,1.339,1.294)
 cyl(vacuum,0,.152,0,.527,.215,cream)
 cyl(vacuum,0,.125,0,.539,.081,ink)
 cyl(vacuum,0,.294,0,.174,.121,teal)
 cyl(vacuum,0,.36,0,.146,.021,mint)
 bake(vacuum)
 return ({t,busy,data,p,event})=>{
  flames.forEach((flame,i)=>{flame.scale.y=.519+.25*Math.sin(i*2+t*5)+.097*Math.cos(i+t*8)})
  fire.intensity=4.474+.381*Math.cos(t*6.162)
  const vac=data.signals?.vacuum
  dock.color.setHex(!vac?0x253348:vac.cleaning?0x78e8ff:['Docked','Charged'].includes(vac.label)?0x7bffd1:0xffad64)
  windows.color.setHex(data.ring?0x87faff:data.signals?.lights?.on?0xffe8a4:0x253348)
  const cleaning=data.signals?.vacuum?.cleaning
  const x=cleaning?t:Math.min(p,5.6)
  vacuum.position.x=.248+(cleaning||event&&p<5.6?1.42*Math.cos(x*2*pi/5.6)-1.42:0)
  if(data[stageDisplay])return tv(...data[stageDisplay])
  tv(data.postcard?'WELCOME':'HOME JOBS',data.postcard?'HOME':data.offline?'NO FEED':event?'REPLAY':data.active+' ACTIVE')
 }
}
