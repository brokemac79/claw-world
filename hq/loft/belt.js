import {T,pi,ink,iron,black,brass,gilt,cream,teal,red,group,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,sign,glow,shade,bulb,bake} from './kit.js'
import {strips,letter} from './props.js'
export const hues={delivered:0x65ffbc,'not-delivered':0xffb137,unknown:0xffc94b,'not-requested':0x87beec,stale:0x93a0ab,error:0xff5742,running:0x6addff}
export function conveyor(scene,rigid){
 const b=group(rigid,0,0,1.063)
 const rolls=group(scene,0,0,1.063)
 shade(b,2.08,0,8.1,2.36)
 for(const x of [-.24,1.15,2.64,3.93])for(const z of [-.57,.57]){
  box(b,x,.401,z,.13,.81,.165,iron,.018)
  box(b,x,.089,z,.241,.149,.235,black,.019)
  box(b,x,.217,z,.155,.056,.191,gold)
 }
 for(const z of [-.624,.624]){
  box(b,1.968,.728,z,5.382,.282,.134,ink,.049)
  box(b,1.97,.875,z,5.302,.064,.163,steel,.013)
  for(let k=0;k<12;k++)cyl(b,-.55+k*.41,.725,z+.072,.047,.033,steel,'z',.047,6)
 }
 box(b,1.96,.724,0,5.33,.17,1.18,black)
 for(let i=0;i<26;i++)cyl(b,-.566+i*.201,.811,0,.096,.998,steel,'z',.096,16)
 strips(b,.638,.725,.708,.91,.138);strips(b,2.948,.725,.708,.91,.138)
 // Bands travel along the rollers. No motion until there's a delivery event.
 for(let i=0;i<10;i++)for(const z of [-.37,.37])box(rolls,-.42+i*.402,.909,z,.059,.016,.134,0x172435)
 bake(rolls)
 const gate=group(b,4.531,0,0)
 box(gate,0,1.106,0,1.445,2.188,1.972,teal,.126)
 box(gate,0,.154,0,1.591,.29,2.112,ink,.044)
 box(gate,0,2.148,0,1.569,.176,2.075,iron,.051)
 box(gate,-.732,1.384,0,.108,1.121,1.389,black,.045)
 for(const z of [-.737,.737])box(gate,-.81,1.36,z,.176,1.199,.124,gold,.024)
 box(gate,-.809,1.962,0,.176,.124,1.56,gold,.035)
 // Second, open scanner arch, so the light hits the mail below.
 for(const z of [-.704,.704]){
  box(b,3.056,1.24,z,.112,1.26,.142,iron,.018)
  box(b,3.056,1.149,z,.148,.213,.173,gold,.027)
 }
 box(b,3.056,1.855,0,.184,.168,1.57,ink,.039)
 box(gate,0,1.29,.994,1.134,1.29,.051,ink,.026)
 sign(gate,.006,1.414,1.024,.863,.773,'04','#ffd390')
 strips(gate,0,.855,1.03,1.09,.164)
 for(const x of [-.51,.51])for(const y of [.728,1.853])cyl(gate,x,y,1.035,.033,.033,steel,'z')
 cyl(gate,0,2.341,0,.369,.204,black)
 cyl(gate,0,2.448,0,.328,.066,gold)
 ring(gate,0,2.825,0,.233,.029,ink,'y')
 const logo=group(rigid,.322,2.515,-3.039)
 box(logo,0,0,0,2.694,1.97,.36,iron,.12)
 box(logo,0,0,.171,2.531,1.799,.123,black,.08)
 for(const s of [-1,1])for(const t of [-1,1])cyl(logo,1.202*s,.812*t,.243,.033,.025,steel,'z')
 const mark=group(scene,.322,2.515,-2.763)
 const panel=group(scene,4.53,2.44,1.063)
 const neon=light(hues.stale);neon.userData.dynamic=true
 const line=(x,y,u,v)=>bar(mark,[x,y,0],[u,v,0],.036,neon)
 for(const s of [-1,1]){
  line(.824*s,-.495,.824*s,.495);line(-.824,s*.495,.824,s*.495);line(.824*s,.456,0,-.11)
  line(.816*s,-.45,.342*s,.116)
 }
 cyl(panel,0,.196,0,.25,.347,neon,'y',.228)
 oval(panel,0,.344,0,.456,.206,.456,neon)
 box(panel,-1.48,-.67,0,.121,.051,1.377,neon)
 const shine=glow(panel,0,.25,.227,2.3,0xffffff,.73),lamp=bulb(panel,0,.431,0,0xffffff,2.93,3.4)
 const haze=glow(mark,0,0,.082,3.653,0xffffff,.276),wash=bulb(mark,0,0,.506,0xffffff,1.74,3.6)
 const mail=letter(scene,-.47,.99,1.063,1)
 const down=new T.Quaternion().setFromEuler(new T.Euler(-pi*.5,0,0))
 const spot=shade(scene,0,1.063,1.67,1.1,.922)
 bake(mail)
 const gateGlow=bulb(scene,3.039,1.48,1.06,0xffffff,0,1.36)
 const trace=group(scene)
 for(let j=0;j<17;j++)box(trace,-.364+.224*j,.446,1.694,.145,.042,.051,neon)
 // At rest the departure chute is empty. A missing receipt parks mail at the scanner.
 return function set(status,t,progress,flight,grip,release,scale){
  const col=hues[status]??hues.unknown
  for(const o of [neon,shine.material,lamp,haze.material,wash,gateGlow])o.color.set(col)
  const pulse=flight?.7+.3*Math.cos(t*6):.71
  shine.material.opacity=pulse;lamp.intensity=pulse*3.2
  gateGlow.intensity=flight?pulse*1.9:0
  const stop=status!=='delivered',hasMail=['delivered','unknown','not-delivered'].includes(status)
  rolls.position.x=flight?(progress*4.02)%.402:0
  spot.visible=hasMail&&progress>=0&&(stop||progress<.999)
  mail.visible=hasMail&&scale>0&&(stop||progress<.999)
  if(!mail.visible)return
  progress=Math.max(0,progress)
  mail.position.x=spot.position.x=-.241+progress*(stop?2.817:4.14)
  mail.rotation.x=-pi*.5+.026*Math.sin(progress*37);mail.rotation.y=.032
  if(release<1){
   // Transform the courier's grip into world space, then arc onto the belt.
   const target=mail.position.clone()
   grip.getWorldPosition(mail.position).lerp(target,release)
   mail.position.y+=.24*Math.sin(pi*release)
   grip.getWorldQuaternion(mail.quaternion).slerp(down,release)
  }
  mail.scale.setScalar(scale*(stop?1:Math.min(1,Math.max(.01,(1-progress)*10))))
 }
}
