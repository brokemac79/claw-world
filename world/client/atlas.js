import {map,detail,feature,mesh,geoOrthographic,geoPath,geoGraticule10,geoDistance,geoInterpolate} from './geo.js'
export const places=[
 ['826','United Kingdom','London',-.12,51.51,924,'Manchester',-2.24,53.48,372,'Edinburgh',-3.19,55.95,214],
 ['840','United States','New York',-74,40.71,1423,'San Francisco',-122.4,37.78,1220,'Chicago',-87.63,41.88,681],
 ['392','Japan','Tokyo',139.7,35.68,875,'Osaka',135.5,34.69,553,'Sapporo',141.35,43.06,188],
 ['076','Brazil','São Paulo',-46.6,-23.6,637,'Rio',-43.2,-22.91,341,'Manaus',-60,-3.1,172],
 ['276','Germany','Berlin',13.41,52.52,514,'Munich',11.58,48.14,307,'Hamburg',9.99,53.55,262],
 ['356','India','Mumbai',72.88,19.08,532,'Delhi',77.1,28.68,447,'Bengaluru',77.59,12.97,692],
 ['036','Australia','Sydney',151.21,-33.87,613,'Melbourne',144.96,-37.81,480,'Perth',115.86,-31.95,218],
 ['124','Canada','Toronto',-79.38,43.65,525,'Vancouver',-123.1,49.28,419,'Montréal',-73.57,45.5,312],
 ['250','France','Paris',2.35,48.86,628,'Lyon',4.84,45.76,254,'Nantes',-1.55,47.22,160],
 ['710','South Africa','Cape Town',18.42,-33.92,286,'Johannesburg',28.05,-26.21,310,'Durban',31.02,-29.86,79],
 ['404','Kenya','Nairobi',36.82,-1.29,193,'Mombasa',39.67,-4.04,91,'Kisumu',34.76,-.09,68],
 ['724','Spain','Madrid',-3.7,40.42,320,'Barcelona',2.17,41.38,419,'Seville',-5.98,37.39,151],
 ['410','South Korea','Seoul',126.98,37.57,436,'Busan',129.08,35.18,225,'Jeju',126.53,33.5,67],
 ['484','Mexico','Mexico City',-99.1,19.43,492,'Guadalajara',-103.35,20.66,247,'Monterrey',-100.3,25.67,182],
 ['360','Indonesia','Jakarta',106.85,-6.21,401,'Surabaya',112.75,-7.25,164,'Medan',98.67,3.6,136],
 ['554','New Zealand','Auckland',174.76,-36.85,242,'Wellington',174.78,-41.29,129,'Christchurch',172.64,-43.53,104],
 ['818','Egypt','Cairo',31.24,30.04,212,'Alexandria',29.92,31.2,132,'Luxor',32.64,25.69,79],
 ['752','Sweden','Stockholm',18.07,59.33,348,'Gothenburg',11.97,57.71,177,'Malmö',13,55.61,114]
].map(([id,name,...cities],i)=>{
 const towns=[]
 for(let j=0;j<cities.length;j+=4)towns.push({name:cities[j],loc:cities.slice(j+1,j+3),count:cities[j+3],country:i,key:i*3+j/4})
 return {id,name,towns,count:towns.reduce((s,t)=>s+t.count,0),loc:towns[0].loc,key:i}
})
export function sun(time){
 const date=new Date(time),d=(time-Date.UTC(date.getUTCFullYear(),0,1))/86400000
 return [180-360*((time/86400000)%1),-23.44*Math.cos(2*Math.PI*(d+10)/365.242)]
}
export const total=places.reduce((s,p)=>s+p.count,0)
export const num=n=>n.toLocaleString('en-GB')
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(x,y,t)=>x+(y-x)*t
export function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
const tau=Math.PI*2,rad=Math.PI/180
export function buffer(w,h){
 const s=document.createElement('canvas');s.width=w;s.height=h;return s.getContext('2d')
}
export function halo(c,x,y,r,color,alpha=1){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color+'ff');g.addColorStop(.27,color+'6c');g.addColorStop(1,color+'00')
 c.save();c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
export function circle(c,x,y,r,col,weight=0){
 c.beginPath();c.arc(x,y,r,0,tau)
 if(weight){c.lineWidth=weight;c.strokeStyle=col;c.stroke()}else{c.fillStyle=col;c.fill()}
}
export function pill(c,x,y,text,kind='dark',size=13){
 c.save();c.font='bold '+size+'px DM'
 const w=c.measureText(text).width+24,h=size+15
 c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,8)
 c.fillStyle=kind==='home'?'#ff7959':kind==='hot'?'#ffe1a3':'#071525f2'
 c.fill();c.strokeStyle=kind==='dark'?'#96d7ee66':'#ffffff73';c.lineWidth=1;c.stroke()
 c.fillStyle=kind==='dark'?'#e4f1ff':'#101727';c.textAlign='center';c.textBaseline='middle'
 c.fillText(text,x,y+.5);c.restore();return w
}
const country=feature(detail,detail.objects.countries).features
const coasts=mesh(map,map.objects.countries,(a,b)=>a===b)
const graticule=geoGraticule10()
const world=feature(map,map.objects.countries)
const projections=[
 [-3,54.55,11.4],[-98,38.9,51],[137,37,18],[-54,-14,48],[10.3,51,9.9],[80,22,34],[134,-27,45],[-99,58,51],[2,46.4,11],[25,-29,15],[37.5,0,12],[-3,40,11],[128,36,6.1],[-102,23,23],[119,-3,40],[173,-41,15],[30,26.5,11],[16,62,16]
]
const routes=[[0,1],[0,3],[0,2],[0,10],[0,5],[0,8],[0,17],[1,3],[1,13],[1,2],[2,5],[2,6],[2,12],[4,16],[5,10],[7,0],[7,13],[9,3],[9,10],[9,6],[6,15],[5,14],[14,6],[11,10],[10,16]].map(([a,b])=>{
 const f=geoInterpolate(places[a].loc,places[b].loc)
 return Array.from({length:51},(_,i)=>[f(i/50),Math.sin(i*Math.PI/50)*(.07+f.distance*.068)])
})
const rnd=seed(444)
const sparks=places.flatMap(p=>p.towns.flatMap(({loc:[x,y],count})=>Array.from({length:Math.floor(count*.44)},()=>{
 const a=rnd()*tau,d=rnd()**2*4.6
 return [[x+Math.sin(a)*d/Math.cos(y*rad),y+Math.cos(a)*d*.7],rnd()]
})))
export function atlas(c, community=false){
 const proj=geoOrthographic().precision(.5),path=geoPath(proj,c)
 const rand=seed(1283),stars=Array.from({length:840},()=>[rand(),rand(),rand()])
 const landDots=[]
 const vectors=[[],[]]
 // Sample Natural Earth on a regular equal-distance lattice for the night lights.
 const mask=buffer(1440,720)
 for(const land of world.features)for(const poly of land.geometry.type==='MultiPolygon'?land.geometry.coordinates:[land.geometry.coordinates]){
  mask.beginPath()
  for(const ring of poly)for(const [lon,lat] of ring)mask.lineTo((180+lon)*4,(90-lat)*4)
  mask.fill('evenodd')
 }
 const pixels=mask.getImageData(0,0,1440,720).data
 for(let y=-80;y<84;y+=.84)for(let x=-179.8;x<180;x+=.84/Math.cos(y*rad)){
  if(pixels[(Math.floor((90-y)*4)*1440+Math.floor((180+x)*4))*4+3]>128){
   const s=rand()
   if(community){
    const k=Math.cos(y*rad)
    vectors[Number(s>.87)].push(k*Math.cos(x*rad),k*Math.sin(x*rad),Math.sin(y*rad))
   }else landDots.push([[x,y],s])
  }
 }
 const wash=(obj,col,stroke,n=.7)=>{
  c.beginPath();path(obj)
  if(col){c.fillStyle=col;c.fill()}
  if(stroke){c.lineWidth=n;c.strokeStyle=stroke;c.stroke()}
 }
 const shapes=places.map(p=>country.find(e=>e.id===p.id))
 let last,cache,lightMap,lastGeo
 function draw(w,h,t,lon,lat,focus,amount,hover,small,cinema=false,sky=null,fx=null){
  const zoom=amount>.002,[tx,ty,extent]=projections[focus]
  const W=small||cinema?w:w-Math.min(w*.25,350)
  // During a city flight the projection moves from its map pane to the full screen.
  const frame=sky?.frame
  const cx=frame?.x??(cinema?w/2:w-W*.5-(small?0:16)),cy=frame?.y??h*(small&&!cinema?.555:.50)
  const R=frame?.radius??Math.min(W*.415,h*(small?.334:.429))
  const scale=R*(116/extent)**amount
  const centre=[lon,lat]
  proj.translate([cx,cy]).scale(scale).rotate([-lon,-lat])
  if(community)proj.precision(0)
  else proj.clipExtent([[0,0],[w,h]])
  const visible=(loc,threshold=Math.PI*.5)=>geoDistance(centre,loc)<threshold
  const key=[w,h,lon,lat,cx,cy,scale,focus,c.canvas.width].join(',')
  if(last!==key){
   c.fillStyle='#040910';c.fillRect(0,0,w,h)
   halo(c,cx,cy,R*1.92,'#184b76',.57)
   halo(c,cx-R*.83,cy-R*.66,R*1.13,'#09668a',.23)
   const sw=frame?.width??w,sh=frame?.height??h
   for(const [x,y,v] of stars)c.fillStyle='rgba(207,234,255,'+(.09+v*.58)+')',c.fillRect((x-.5)*sw+(frame?.x??w/2),(y-.5)*sh+(frame?.y??h/2),.45+v, .45+v)
   if(scale<Math.max(w,h)*1.45){
    for(const k of [1.09,1.18])circle(c,cx,cy,scale*k,'#73cdea25',.7)
    for(let j=0;j<180;j++){
     const a=j*tau/180,d=scale*1.09
     c.strokeStyle=j%5?'#84e0ff44':'#84e0ff99';c.lineWidth=.72;c.beginPath()
     for(const r of [d,d+(j%5?2:6)])c.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r)
     c.stroke()
    }
    c.save();c.shadowColor='#339df6';c.shadowBlur=38;circle(c,cx,cy,scale,'#48bfff');c.restore()
   }
   c.save()
   c.beginPath();c.arc(cx,cy,scale,0,tau);c.clip()
   const ocean=c.createRadialGradient(cx-scale*.32,cy-scale*.42,0,cx,cy,scale)
   for(const [k,v] of [[0,'#143451'],[.66,'#0a2138'],[.94,'#0a1d34'],[.989,'#1b476d'],[1,'#5298b9']])ocean.addColorStop(k,v)
   c.fillStyle=ocean;c.fillRect(0,0,w,h)
   wash(graticule,null,'#67c0df2a')
   wash(amount>.65?{type:'FeatureCollection',features:country}:world,'#17516a','#45819a',.55)
   if(amount<=.65)wash(coasts,null,'#6cd4e8b5',.91)
   if(amount<.69){
    const radius=Math.min(3.5,scale*.0037)
    c.globalAlpha=1-clamp((amount-.45)/.24)
    // The town camera moves every frame. Project the precomputed unit vectors
    // as two batches rather than invoking the geographic path API per point.
    if(community){
     const X=Math.cos(lon*rad),Y=Math.sin(lon*rad),U=Math.cos(lat*rad),V=Math.sin(lat*rad)
     for(const [i,v] of vectors.entries()){
      c.fillStyle=i?'#71ddda9c':'#3da9b19a'
      for(let j=0;j<v.length;j+=3){
       const A=v[j]*X+v[j+1]*Y,B=v[j+2]
       if(A*U+B*V<=0)continue
       const x=cx+scale*(v[j+1]*X-v[j]*Y),y=cy+scale*(A*V-B*U)
       if(x>=0&&x<=w&&y>=0&&y<=h)c.fillRect(x,y,radius,radius)
      }
     }
    }else for(const [loc,s] of landDots){
     if(!visible(loc))continue
     const [x,y]=proj(loc)
     if(x<0||x>w||y<0||y>h)continue
     c.fillStyle=s>.87?'#71ddda9c':'#3da9b19a'
     c.fillRect(x,y,radius,radius)
    }
    c.globalAlpha=1
   }
   if(amount>.45){
    c.globalAlpha=clamp((amount-.45)*2.4)
    wash(shapes[focus],'#175766','#76e8e3',1.45)
    c.save();c.clip()
    for(let j=0;j<80;j++){
     c.beginPath();c.moveTo(15*j,0);c.lineTo(15*j+600,h);c.strokeStyle='#8deedf18';c.lineWidth=1;c.stroke()
    }
    c.restore();c.globalAlpha=1
   }
   if(!community&&amount<.95)for(const [loc,s] of sparks){
    if(!visible(loc))continue
    const [x,y]=proj(loc)
    if(x<0||x>w||y<0||y>h)continue
    c.fillStyle=s>.7?'#fff6bc':'#ffb858ab'
    const a=(s+.32)*clamp(scale*.006,1.2,2.6)
    c.fillRect(x,y,a,a)
   }
   const shade=c.createRadialGradient(cx-R*.23,cy-R*.31,R*.21,cx,cy,scale)
   shade.addColorStop(0,'#05142b00');shade.addColorStop(.92,'#0008186b');shade.addColorStop(1,'#90eaff47')
   c.fillStyle=shade;c.fillRect(0,0,w,h)
   c.restore()
   if(scale<Math.max(w,h))circle(c,cx,cy,scale,'#9feaffba',1.64)
   if(amount>.66)for(const town of places[focus].towns){
    const [x,y]=proj(town.loc)
    halo(c,x,y,75,'#fd9446',.75)
    const r=seed(347+town.key)
    for(let i=0;i<town.count*.45;i++){
     const a=r()*tau,d=r()**2*R*.14
     c.fillStyle=r()>.3?'#ffe48f':'#f59149'
     c.fillRect(x+Math.sin(a)*d,y+Math.cos(a)*d,1.6,1.6)
    }
   }
   if(!cache||cache.canvas.width!==c.canvas.width||cache.canvas.height!==c.canvas.height)cache=buffer(c.canvas.width,c.canvas.height)
   cache.drawImage(c.canvas,0,0);last=key
  }else c.drawImage(cache.canvas,0,0,w,h)
  if(sky&&amount<.55){
   // Project a twilight band onto the visible hemisphere. No browser geolocation.
   const [sx,sy]=sky.sun,a=(sx-lon)*rad,b=sy*rad,d=lat*rad
   const X=Math.sin(a)*Math.cos(b),Y=Math.cos(a)*Math.cos(b)*Math.sin(d)-Math.sin(b)*Math.cos(d),Z=Math.cos(geoDistance(centre,sky.sun))
   const size=sky.nightLights?192:144
   if(!lightMap||lightMap.canvas.width!==size)lightMap=buffer(size,size)
   const pixels=lightMap.createImageData(size,size)
   for(let i=0;i<size*size;i++){
    const x=(i%size+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1,z=1-x*x-y*y
    if(z<0)continue
    const cos=x*X+y*Y+Math.sqrt(z)*Z
    if(sky.nightLights){
     // Blend smoothly through dusk, including when the globe fills the viewport.
     const day=clamp((cos+.12)/.24),warm=1-clamp(Math.abs(cos)/.24)
     const j=i*4
     pixels.data[j]=3+day*159+warm*66
     pixels.data[j+1]=7+day*213+warm*22
     pixels.data[j+2]=29+day*200-warm*14
     pixels.data[j+3]=108-day*66-warm*34
    }else pixels.data.set(cos<0?[2,5,24,120*clamp(-cos*4)]:[255,189,98,50*clamp(cos*3)+46*Math.exp(-Math.abs(cos)*15)],i*4)
   }
   lightMap.putImageData(pixels,0,0)
   c.save();c.globalAlpha=1-clamp((amount-.25)/.30);c.drawImage(lightMap.canvas,cx-scale,cy-scale,scale*2,scale*2)
   if(Z>-.06){halo(c,cx+X*scale,cy+Y*scale,39,'#ffe293',.8);circle(c,cx+X*scale,cy+Y*scale,5,'#fff2c4')}
   if(sky.nightLights){
    const strength=c.globalAlpha
    c.save();c.beginPath();c.arc(cx,cy,scale,0,tau);c.clip()
    for(const p of places)for(const town of p.towns){
     if(!visible(town.loc))continue
     const night=clamp((geoDistance(town.loc,sky.sun)-Math.PI/2)*5)
     if(!night)continue
     const [x,y]=proj(town.loc)
     if(x<-25||x>w+25||y<-25||y>h+25)continue
     c.globalAlpha=strength*night
     const r=seed(933+town.key),spread=scale*.038
     halo(c,x,y,spread*1.65,'#ff9326',.43)
     c.fillStyle='#ffdd96'
     for(let j=0;j<25;j++){
      const a=r()*tau,d=r()**1.4*spread
      c.fillRect(x+Math.sin(a)*d,y+Math.cos(a)*d*.68,1.35,1.35)
     }
    }
    c.restore()
   }
   if(sky.data)for(const p of places){
    if(!visible(p.loc))continue
    const [x,y]=proj(p.loc),item=sky.data[p.key],dia=4+Math.sqrt(item.count)*.76
    halo(c,x,y,dia*1.7,sky.tint,.78);circle(c,x,y,dia,sky.tint+'9d',1.1)
    if(sky.layer)circle(c,x,y,Math.max(dia*.26,2),sky.tint)
   }
   c.restore()
  }
  if(amount<.43){
   c.globalAlpha=1-amount*2.3
   for(const [idx,line] of routes.entries()){
    const pos=Math.floor(((t*.14+idx*.618)%1)*50)
    c.beginPath();let started=false,light
    for(const [j,[loc,z]] of line.entries()){
     if(!visible(loc)){started=false;continue}
     let [x,y]=proj(loc)
     x+=(x-cx)*z;y+=(y-cy)*z
     if(!started)c.moveTo(x,y);else c.lineTo(x,y)
     if(j===pos)light=[x,y];started=true
    }
    c.lineWidth=idx%3?.95:1.12;c.strokeStyle=idx%3?'#9eeaff74':'#ffcf90ac';c.stroke()
    if(light){halo(c,...light,8,'#ffa247');circle(c,...light,1.82,'#ffefbe')}
   }
   c.globalAlpha=1
  }
  const hits=[],labels=[],region=amount>.74
  const list=community?[]:region?places[focus].towns:places
  const marks=[]
  for(const p of list){
   if(!visible(p.loc,1.54))continue
   const [x,y]=proj(p.loc)
   if(x<-5||x>w+5||y<0||y>h)continue
   const home=p.key===0,on=p===hover
   const hue=home?'#ff7959':on?'#ffffff':'#ffbc60'
   const radius=home||on?6:region?5:3.4
   halo(c,x,y,home?33:21,hue,.82)
   const pulse=(t*.49+p.key*.14)%1
   c.globalAlpha=1-pulse;circle(c,x,y,radius+1+pulse*14,hue,1);c.globalAlpha=1
   circle(c,x,y,radius+1,'#091a28');circle(c,x,y,radius,hue);circle(c,x,y,1.87,'#fff4bc')
   marks.push({p,x,y,home,on});hits.push({x,y,r:region?25:12,p})
  }
  fx?.({proj,visible,places,focus,amount})
  if(!sky?.hideLabels&&(!cinema||sky)&&(amount<.13||region)){
   marks.sort((a,b)=>Number(b.on)-Number(a.on)||Number(b.home)-Number(a.home))
   for(const {p,x,y,home,on} of marks){
    if(!region&&!on&&!home&&labels.length>=(small?3:6))continue
    let text=sky?.layer&&!region?p.name+" · "+(sky.layer>4?sky.data[p.key].tag:num(sky.data[p.key].count)):p.name
    const sz=small?11:region?14:12
    if(region&&!small)text+='  ·  '+num(p.count)
    c.font='bold '+sz+'px DM'
    const w0=c.measureText(text).width+26
    for(const [dx,dy] of [[0,-31],[0,32],[w0/2+16,0],[-w0/2-16,0],[0,-61],[0,62]]){
     const xx=clamp(x+dx,12+w0/2,w-12-w0/2),yy=y+dy
     if(yy<45||yy>h-58||!small&&xx-w0/2<Math.min(305,w*.26))continue
     if(labels.some(l=>Math.abs(yy-l.y)<34&&Math.abs(xx-l.x)<(l.w+w0)*.5+4))continue
     if(marks.some(m=>m.p!==p&&Math.abs(m.x-xx)<w0*.5+1&&Math.abs(m.y-yy)<16)&&!on&&!home&&!region)continue
     c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.lineWidth=1;c.strokeStyle='#dedfd988';c.stroke()
     pill(c,xx,yy,text,home?'home':on?'hot':'dark',sz)
     labels.push({x:xx,y:yy,w:w0});hits.unshift({x:xx,y:yy,w:w0,h:32,p});break
    }
   }
  }
  lastGeo={proj,visible,places,focus,amount}
  return hits
 }
 return {draw,centres:projections,overlay(fn){if(lastGeo)fn(lastGeo)}}
}
