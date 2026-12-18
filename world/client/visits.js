import {claw, tree} from './city.js'
import {circle, halo, seed, places} from './atlas.js'
import {designs} from './street-life.js'

const cities = places.flatMap(country => country.towns)
const palette = [
  ['#171b47','#537ab0','#ffd075'], ['#123646','#52ae94','#ffe68f'],
  ['#692e69','#fa9073','#ffe1a0'], ['#092844','#4365ac','#f3ad67'],
]
function text(parent, tag, value, cls = '') {
  const node = document.createElement(tag)
  node.textContent = value
  node.className = cls
  parent.append(node)
  return node
}

// A tiny illustrated print, with no metadata or private job information.
export function printCard(sender, recipient, design) {
  const card = document.createElement('canvas')
  const [name, phrase] = designs[design]
  const city = cities[sender.city].name
  card.className = 'cw-print'
  card.width = 1000
  card.height = 554
  card.setAttribute('role','img')
  card.setAttribute('aria-label', name + ' postcard from ' + sender.alias + ' in ' + city +
    ' to ' + recipient.alias + '. ' + phrase)
  const c = card.getContext('2d')
  c.scale(2,2)
  const [night, horizon, moon] = palette[design]
  const ink = '#203547', paper = '#fff0cf'
  const rect = (x,y,w,h,col) => { c.fillStyle = col; c.fillRect(x,y,w,h) }
  const label = (word,x,y,font,color,max) => {
    c.font = font; c.fillStyle = color; c.fillText(word,x,y,max)
  }
  const random = seed(92 + sender.city * 19 + design)
  rect(0,0,500,277,paper)
  c.save()
  for (let i = -20; i < 525; i += 24) {
    c.setTransform(2,0,-1.1,2,i*2,0)
    rect(0,0,12,6,i%48===4?'#e8664b':'#346288')
    rect(149,271,12,6,i%48===4?'#346288':'#e8664b')
  }
  c.restore()
  c.save()
  c.beginPath(); c.rect(12,15,225,247); c.clip()
  const sky = c.createLinearGradient(0,15,0,236)
  sky.addColorStop(0,night); sky.addColorStop(1,horizon)
  rect(12,15,225,247,sky)
  for (let i=0;i<86;i++) circle(c,12+random()*225,20+random()*130,random()*1.4,'#fff8daaa')
  const sunX = design===2 ? 75 : 169
  const sunY = design===2 ? 135 : 88
  halo(c,sunX,sunY,71,moon,.35)
  circle(c,sunX,sunY,design===2 ? 34 : 25,moon)
  if (design === 0) circle(c,sunX-10,sunY-8,21,'#28345f')
  if (design === 3) {
    for (const [x,y,r] of [[68,91,36],[154,128,26],[210,68,19]]) {
      for (let i=0;i<14;i++) {
        const a = i*Math.PI/7
        for (let j=4;j<10;j++) circle(c,x+Math.cos(a)*r*j/10,y+Math.sin(a)*r*j/10,1.3,i%2?'#9cf9dd':'#ffd994')
      }
    }
  }
  for (let i=0;i<19;i++) {
    const h=18+random()*58, x=12+i*13
    rect(x,202-h,13,h,'#142442')
    for (let j=1;j<h/6;j++) if (random()<.6) rect(x+4,202-h+j*6,4,2,'#f5b65d')
  }
  if (design===2) {
    rect(12,166,225,84,'#25587e')
    for (let i=0;i<30;i++) rect(20+random()*210,168+random()*44,4+random()*12,2,'#ffc189')
    rect(171,107,9,64,paper); rect(166,106,19,8,'#d95b3c')
    rect(170,95,11,11,moon); rect(166,90,19,5,ink)
    halo(c,175,101,31,moon,.7)
  }
  rect(12,211,225,51,night)
  if (design===1) for (const [x,h] of [[25,102],[71,64],[166,73],[217,108]]) tree(c,x,218,h)
  for(let i=0;i<11;i++) circle(c,20+i*22,205+Math.sin(i*.88)*3,2.3,moon)
  claw(c,120,229,1.46,4.8,'#ff6844',sender.style)
  label(city.toUpperCase(),26,52,'bold 26px Space, sans-serif',paper,199)
  label('CLAW WORLD    /    '+name.toUpperCase(),25,251,'bold 10px DM, sans-serif',paper,202)
  c.restore()
  rect(394,24,86,69,night)
  for(let i=0;i<=10;i++)for(const y of [24,93])circle(c,395+i*8.4,y,2.4,paper)
  for(let i=0;i<=8;i++)for(const x of [394,480])circle(c,x,25+i*8.4,2.4,paper)
  claw(c,434,75,.4,2.3,'#ff8967',sender.style)
  label('01',459,43,'bold 12px DM, sans-serif',paper,16)
  c.strokeStyle = '#3649648c'
  for(let i=0;i<3;i++){
    c.beginPath()
    for(let j=0;j<=85;j++) c.lineTo(347+j,63+i*6+Math.sin(j/10)*3)
    c.stroke()
  }
  label('AIR MAIL',255,47,'bold 16px Space, sans-serif','#a33c24',106)
  label('FROM',255,77,'bold 12px DM, sans-serif','#8a6041',70)
  label(sender.alias,255,103,'bold 21px Space, sans-serif',ink,209)
  const words=phrase.split(' '), lines=['']
  c.font='bold 18px DM, sans-serif'
  for(const word of words){
    if(c.measureText(lines.at(-1)+word).width>215)lines.push('')
    lines[lines.length-1]+=word+' '
  }
  lines.forEach((s,i)=>label(s,255,142+i*23,c.font,'#365674',215))
  rect(255,200,219,1,'#b29976')
  label('TO',255,224,'bold 12px DM, sans-serif','#8a6041',65)
  label(recipient.alias,255,249,'bold 20px Space, sans-serif',ink,220)
  return card
}

// Paint a single arrival over the original reception. Never transfer the
// neighbour's renderer, data, job names or agent session into the lobby.
const animations = new WeakMap()
export function arrive(canvas, style, still, delivered = false) {
  const first = animations.get(canvas)
  if (first) cancelAnimationFrame(first.frame)
  const backdrop = first?.backdrop || document.createElement('canvas')
  if (!first) {
    backdrop.width = canvas.width; backdrop.height = canvas.height
    backdrop.getContext('2d').drawImage(canvas,0,0)
  }
  const animation = {backdrop,frame:0}
  animations.set(canvas,animation)
  const c = canvas.getContext('2d'), start = performance.now()
  function walk(now) {
    const done = still() || document.hidden || !canvas.isConnected
    const phase = done ? 1 : Math.min(1,(now-start)/2100)
    const k = delivered ? 1 : 1-Math.pow(1-phase,2)
    const x = 54+109*k, y = 210-33*k-12*Math.sin(k*Math.PI)
    c.save()
    c.setTransform(2,0,0,2,0,0)
    c.drawImage(backdrop,0,0,400,224)
    claw(c,x,y,delivered ? 1.3 : 11*k+2,2.12,'#ff8350',style)
    const f = delivered ? 1-Math.pow(1-phase,3) : 0
    c.translate(x+14+50*f,y-13-47*f-29*Math.sin(Math.PI*f))
    c.rotate(-.16+.27*f)
    c.fillStyle='#fff1c5'; c.fillRect(-13,-8,26,16)
    c.strokeStyle='#b55832'; c.lineWidth=1.4
    c.strokeRect(-13,-8,26,16)
    c.beginPath();c.moveTo(-13,-8);c.lineTo(0,2);c.lineTo(13,-8);c.stroke()
    circle(c,0,1,2.5,'#ef5830')
    c.restore()
    if (phase < 1) animation.frame=requestAnimationFrame(walk)
  }
  animation.frame=requestAnimationFrame(walk)
}

export function savePrint(canvas) {
  const link=document.createElement('a')
  link.href=canvas.toDataURL('image/png')
  link.download='Claw-World-greeting.png'
  link.click()
}

export async function desk(root, options, focus=false, checked) {
  const {sender, recipient, deliver, onArrival, postage}=options
  let {left}=options
  root.replaceChildren()
  if(!recipient.accepts){
    text(root,'p','Reception is closed to postcards.','cw-hint')
    return
  }
  if(!sender){
    text(root,'p','This reception accepts postcards from listed HQs.','cw-hint')
    return
  }
  const demo=recipient.example
  if(postage){
    const hint=text(root,'p','Checking postage…','cw-hint')
    hint.setAttribute('role','status')
    let status=checked
    if(!status){
      try { status=(await postage()).status } catch { status='error' }
    }
    // A slow check must not replace another reception or a newer draft.
    if(!hint.isConnected)return
    if(status!=='ready'){
      hint.textContent=status==='sent'?'Already sent today. One postcard per HQ every 24 hours.':
        status==='limit'?'Six postcards sent in the last 24 hours. Try again later.':
        status==='unavailable'?'Postage unavailable. Check the listings or try again later.':
        'Could not check postage. Try again.'
      const retry=text(root,'button','Check again')
      retry.onclick=()=>desk(root,options,true)
      if(focus)retry.focus()
      return
    }
    hint.remove()
  }
  const trigger=text(root,'button',left!=null?'See your postcard':'Leave a postcard →','cw-write')
  if(focus)trigger.focus()
  trigger.onclick=()=>{
    root.replaceChildren()
    const note=text(root,'p',demo?'Practice visit · nothing leaves this page.':
      'Your public HQ name, city and selected card go to this reception for up to 7 days. One per destination HQ, six total per sending account every 24 hours.','cw-hint')
    const pick=text(root,'select','')
    pick.setAttribute('aria-label','Postcard design')
    designs.forEach(([title],i)=>pick.add(new Option(title,i)))
    pick.value=String(left??0)
    const preview=text(root,'div','')
    const show=()=>preview.replaceChildren(printCard(sender,recipient,+pick.value))
    pick.onchange=show
    show()
    const actions=text(root,'div','','cw-buttons')
    const send=text(actions,'button',demo?'Leave demo card':'Send postcard','cw-write')
    const cancel=text(actions,'button','Cancel')
    const status=text(root,'p','','cw-hint')
    status.setAttribute('role','status')
    const reset=()=>desk(root,{...options,left:demo?left:undefined},true)
    cancel.onclick=reset
    function receipt(){
      note.textContent=demo?'Demo card left at reception. Nothing was sent.':'Postcard left at reception.'
      send.hidden=pick.hidden=true
      status.textContent='The picture includes both HQ names. It cannot be imported as a room.'
      cancel.disabled=false
      const save=text(actions,'button','Save picture')
      save.onclick=()=>savePrint(preview.querySelector('canvas'))
      cancel.textContent='Done'
      cancel.focus({preventScroll:true})
      // Size after the form collapses and the host has painted the arrival.
      // Centre the confirmation + controls together, not the lobby above it.
      requestAnimationFrame(()=>{
        if(cancel.isConnected)root.scrollIntoView({block:'center',behavior:'instant'})
      })
    }
    if(left!=null)receipt()
    else {
      pick.focus({preventScroll:true})
      root.scrollIntoView({block:'nearest'})
    }
    send.onclick=async()=>{
      const choice=+pick.value
      pick.disabled=cancel.disabled=send.disabled=true
      try{
        await deliver(choice)
        if(!send.isConnected)return
        left=choice
        receipt()
        onArrival()
      }catch(err){
        if(!send.isConnected)return
        // Another tab may have used the stamp since this form opened.
        if(postage&&err.status===409){
          let current
          try { current=await postage() } catch {}
          if(!send.isConnected)return
          if(current?.status==='sent'||current?.status==='limit')return desk(root,options,true,current.status)
        }
        status.textContent=err.message
        pick.disabled=cancel.disabled=send.disabled=false
      }
    }
  }
}
