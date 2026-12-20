// Original Snow Day scores. Render stereo signed 16 bit PCM at 48 kHz.
// A music-box figure passes from Home to Work. --lab scores the 60-second capture.
import {writeFileSync} from 'node:fs'
const lab=process.argv.includes('--lab')
const narrated=!lab && process.argv.includes('--narrated')
const rate=48000, frames=(lab?60:72)*rate, beat=.6, tau=2*Math.PI
const left=new Float32Array(frames),right=new Float32Array(frames)
let seed=21
const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1)
const pitch=n=>440*2**((n-69)/12)
function place(time,length,vol,pan,voice){
  const a=Math.floor(rate*time), b=Math.min(frames,Math.ceil(rate*(time+length)))
  const l=Math.sqrt(.5-pan*.5)*vol, r=Math.sqrt(.5+pan*.5)*vol
  for(let i=a;i<b;i++){
    const t=(i-a)/rate
    const s=voice(t)*Math.min(1,t/.002,(b-i)/(rate*.024))
    left[i]+=s*l;right[i]+=s*r
  }
}
const {sin,exp}=Math
function box(at,key,level=.15,pan=0,bright=false) {
  const w=tau*pitch(key)
  place(at,bright?3:2.3,level,pan,t=>{
    const f=w*t
    return (1-exp(-240*t))*(
      sin(f+.04*sin(2.006*f))*exp(-t*(bright?1.7:2.8))+
      .32*sin(f*2.003)*exp(-t*4.6)+.14*sin(f*3.991)*exp(-t*6.4)+
      .17*sin(f*5.37)*exp(-t*16)+.04*noise()*exp(-55*t))
  })
}
function string(at,key,length,level,pan) {
  const w=tau*pitch(key)
  place(at,length,level,pan,t=>{
    const f=w*t+.09*sin(t*28+key)
    return Math.min(1,t/.46,(length-t)/.63)*
      (.52*sin(f)+.34*sin(f*.997)+.32*sin(f*1.003)+.14*sin(2*f)+.07*sin(3*f))
  })
}
function low(at,key,level) {
  const w=tau*pitch(key)
  place(at,1.9,level,-.04,t=>(1-exp(-42*t))*exp(-1.8*t)*(sin(w*t)+.34*sin(2*w*t)+.16*sin(3*w*t)))
}
function brush(at,v,pan) {
  let z=0
  place(at,.18,v,pan,t=>{
    const x=noise()
    const s=x-z;z=x
    return (s*.55+sin(7210*t)*.14+sin(10605*t)*.12)*exp(-35*t)
  })
}
const chords={
 D:[38,54,57,62,66],G:[31,55,59,62,69],A:[33,52,57,61,64],
 B:[35,54,57,62,66],E:[40,55,59,64,66],F:[42,54,57,61,64],S:[33,52,57,62,64]
}
const bars=(lab?'B G D A B E G A D G B F E B F G S A B G E S A G D':'D G B A E G D F B G E A D G B F E S A D G D B E G S A G A D').split(' ')
const tune=lab?[
 [71,74,78],[79,null,74,71],[69,74,76,78],[76,null,73],
 [71,null,74,78],[76,74,71],[67,71,74,79],[76,null,73,76],
 [78,74,null,69],[71,74,79],[78,74,71],[69,73,76],
 [67,null,71,74],[71,74,null,78],[73,null,69,73],[74,null,71],
 [69,74,76],[73,76,81],[78,null,74,71],[67,71,79],
 [76,74,71],[69,74,76],[73,null,76,81],[79,74,71,69],[74]
]:[
 [78,null,76,74],[71,74,null,69],[71,null,73,74],[76,null,null,null],
 [71,null,67,69],[71,74,null,76],[78,null,81,78],[76,73,null,null],
 [74,null,73,71],[67,null,69,71],[76,null,74,71],[73,null,null,null],
 [78,76,74,null],[79,null,78,76],[74,null,71,69],[73,null,null,69],
 [67,71,76,null],[74,null,71,null],[73,76,81,null],[78,null,null,null],
 [79,null,78,74],[81,78,null,76],[74,null,73,71],[76,null,79,null],
 [74,null,null,null],[null,69,74,null],[76,null,73,69],[71,74,79,null],
 [76,73,69,null],[74,null,null,null]
]
bars.forEach((name,n)=>{
  const t=n*beat*4,[bass,...chord]=chords[name]
  const tension=lab?n>=11&&n<16:n>=14&&n<=18,quiet=lab?n===13||n===19:n===24||n===25,final=n===bars.length-1
  chord.forEach((key,i)=>string(t+i*.042,key,final?2.34:3.03,quiet?.028:.048,(i-1.5)*.38))
  low(t,bass,quiet?.065:.185)
  if(!quiet&&!final)low(t+beat*2,bass+7,.083)
  if(!quiet&&!final) {
    const pattern=n%2?[0,2,3,2,1,0,2,1]:[0,1,2,3,1,2,0,1]
    for(let j=0;j<8;j++){
      const s=t+j*beat/2+(j%2?.012:0)
      if((j+n)%5!==1)box(s,chord[pattern[j]]+(tension?0:12),j%4?.039:.06,j%2?-.38:.35)
      if(n>=3 && n<28 && j%2)brush(s,.017+(j===3?.013:0),j<4?.41:-.22)
    }
  }
  tune[n].forEach((m,i)=>{if(m)box(t+i*beat+(i%2?.025:0),m,narrated ? (tension ? .061 : .085) : (tension ? .118 : .146),n<10?-.24:.22,true)})
})
for(const t of lab?[4.8,12,18,23.4,28.8,36,43.2,48,55.2]:[5,10.4,22.6,35.4,43.6,47.1,52.3,58.7,66.2]){
  let z=0
  place(t-.48,.88,.085,.06,x=>{z=.92*z+.08*noise();return z*sin(x/.88*Math.PI)**2})
}
for(const [at,notes] of lab?[[2.4,[86,83]],[12,[76,79,83]],[19.2,[74,78,81]],[36,[74,79]],[43.2,[78,81,83]],[55.2,[79,83,86]],[57.6,[74,81,86]]]:[[5,[86,81]],[22.8,[76,78,81]],[47.1,[74,78,81]],[55.5,[83,86]],[66.2,[78,81,86]],[69.6,[74,81,86]]])
  notes.forEach((n,j)=>box(at+j*.134,n,.12,j*.42-.42,true))
// The narrated edit keeps the same theme, leaving space for the spoken line.
// Clockwork in the low register for the meeting, three distinct gate sounds,
// then the two desks answer each other across the stereo field.
if (narrated) {
  function tick(at, note, side, level, damp) {
    const w=tau*pitch(note)
    place(at,.42,level,side,t=>{
      const hit=sin(w*t+.34*sin(w*1.7*t))+.5*sin(1.51*w*t)+.2*noise()
      return hit*exp(-damp*t)
    })
  }
  for(const [bar,label] of bars.entries()) {
    const start=bar*beat*4
    const [bass,one,two,three,four]=chords[label]
    if (bar<4 || bar===16 || bar===17 || bar===29) continue
    const driving=bar>=18 && bar<27
    const keys=driving?[one,two,three,one]:[one,three,bass+12,two]
    for (const [i,key] of keys.entries()) {
      const at=start+i*beat
      const f=tau*pitch(key-12)
      place(at,.55,driving?.093:.072,.2,t=>{
        const v=f*t+.16*sin(12*t)
        return (1-exp(-130*t))*exp(-8*t)*(sin(v)+.7*sin(2*v)+.26*sin(3.01*v)+.11*sin(4.01*v))
      })
      if (driving || bar===9 || bar===10) tick(at+.302,83+2*(i%2),i%2?.53:-.51,.037,43)
    }
    if (bar%2===0) string(start,four+12,3.32,.024,.54)
  }
  for (const [at,notes] of [[.05,[86,93,90]],[4.25,[86,83]],[15.22,[90,93]],[26.7,[81,85,88]],[33.6,[88,91,95]],[43.82,[83,88]],[69.55,[86,90,93,98]]]) {
    notes.forEach((key,i)=>box(at+i*.097,key,.069,i%2?.73:-.73,true))
  }
  for(const at of [30.76,34.64,35.54,36.39,37.24,48.62,55.94,60.65,62.83,66.99,68.39]) {
    tick(at,61,-.33,.134,32)
    tick(at+.061,73,.25,.102,31)
  }
  for(const at of [4.72,9.91,21.55,28.73,39.56,44.33,51.5,58.7,64.74,69.9]){
    let a=0,b=0
    place(at-.51,.88,.23,.12,t=>{
      a=a*.975+.025*noise()
      b=b*.995+.005*a
      return (a-b)*sin(Math.PI*t/.88)**2
    })
  }
}
for(let n=0;n<4;n++) {
  const lag=Math.floor(rate*[.191,.293,.417,.530][n])
  for(let i=lag;i<frames;i++){
    left[i]+=right[i-lag]*.117
    right[i]+=left[i-lag+84]*.118
  }
}
const pcm=Buffer.alloc(frames*4)
let peak=0,energy=0
for(let i=0;i<frames;i++){
  const fade=Math.min(1,i/(rate*.035),(frames-i)/(rate*1.65))
  for(let j=0;j<2;j++){
    const value=Math.tanh(1.41*(j?right:left)[i])*.89*fade
    pcm.writeInt16LE(Math.round(value*32767),4*i+2*j)
    energy+=value*value
    peak=Math.max(peak,Math.abs(value))
  }
}
console.log('peak',peak,'RMS',Math.sqrt(energy/(2*frames)))
writeFileSync(process.argv[2],pcm)
