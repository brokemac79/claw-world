// Workshop measurements are in model metres, y up. All artwork is built locally.
import * as T from '/three.module.min.js'
export {T}
export const V=(...a)=>new T.Vector3(...a),pi=Math.PI
export const ink=0x16212e, iron=0x344356, black=0x0b131c, brass=0xdb9348, gilt=0xffc573, oak=0x99562e, cream=0xffe0a2, teal=0x146968, red=0xcd3727
export const small=document.documentElement.hasAttribute("data-offline")||['/','/atelier','/overview','/roof','/upper','/basement'].includes(location.pathname)
let seed=78
// Synchronous construction only. A gift must not sample or advance the
// stream used to place props in the owner's live building.
export function withSeed(initial, build) {
 const previous=seed
 seed=initial
 try { return build() } finally { seed=previous }
}
export const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export const choose=a=>a[Math.floor(rand()*a.length)]
const paints=new Map(),shapes=new Map()
function cached(key,f) {if(!shapes.has(key)) shapes.set(key,f()); return shapes.get(key)}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group(); parent.add(g); g.position.set(x,y,z); return g
}
export function paint(color,metal=0.1,rough=.53){
 if(color?.isMaterial)return color
 const key=[color,metal,rough].join()
 if(!paints.has(key)){
  const m=new T.MeshStandardMaterial({color,roughness:rough,metalness:metal})
  paints.set(key,m)
 }
 return paints.get(key)
}
export function light(c){return new T.MeshBasicMaterial({color:c})}
export const steel=paint(0xaab4bc,.63,.32),gold=paint(brass,.54,.33),lantern=light(0xffe8a4),mint=light(0x75ffd6)
export function mesh(g,geo,m,x,y,z){
 const obj=new T.Mesh(geo,paint(m));g.add(obj);obj.position.set(x,y,z)
 obj.castShadow=obj.receiveShadow=!obj.material.isMeshBasicMaterial&&!obj.material.transparent
 return obj
}
// Rounded edges keep a readable line of light even on small props.
function rounded(w,h,d,r) {
 const geo=new T.BoxGeometry(w,h,d,5,5,5),p=geo.attributes.position,n=geo.attributes.normal
 const norm=V(),point=V(),size=[w,h,d]
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i)
  for(let j=0;j<3;j++){
   const v=point.getComponent(j)
   norm.setComponent(j,Math.sign(v)*Math.max(0,Math.round(Math.abs(v)*5/size[j]-.5)))
   point.setComponent(j,Math.sign(v)*(size[j]*.5-r))
  }
  norm.normalize();point.addScaledVector(norm,r)
  n.setXYZ(i,...norm);p.setXYZ(i,...point)
 }
 return geo
}
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,small?10:24,small?7:16)
export function box(g,x,y,z,w,h,d,m,r=0){
 if(r&&!small)return mesh(g,cached([w,h,d,r].join(),()=>rounded(w,h,d,Math.min(r,w*.499,h*.499,d*.499))),m,x,y,z)
 const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o
}
export function oval(g,x,y,z,w,h,d,m){
 const o=mesh(g,sphere,m,x,y,z);o.scale.set(w,h,d);return o
}
export function cyl(g,x,y,z,r,h,m,axis='y',rt=r,segments=24){
 if(small)segments=Math.min(segments,r>.36?18:8)
 const o=mesh(g,cached('c'+[r,rt,segments],()=>new T.CylinderGeometry(rt,r,1,segments)),m,x,y,z)
 o.scale.y=h
 if(axis==='x')o.rotation.z=pi/2
 if(axis==='z')o.rotation.x=pi/2
 return o
}
export function ring(g,x,y,z,r,t,m,axis='z'){
 const o=mesh(g,cached('r'+[r,t],()=>new T.TorusGeometry(r,t,small?4:8,small?18:36)),m,x,y,z)
 if(axis==='y')o.rotation.x=pi/2
 if(axis==='x')o.rotation.y=pi/2
 return o
}
export function bar(g,a,b,r,m){
 const u=V(...a),v=V(...b)
 const o=cyl(g,...u.clone().lerp(v,.5),r,u.distanceTo(v),m,'y',r,12)
 o.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return o
}
export function cord(g,pts,r,m,s=24){
 const line=new T.CatmullRomCurve3(pts.map(p=>V(...p)))
 return mesh(g,new T.TubeGeometry(line,small?8:s,r,small?4:8,false),m,0,0,0)
}
export function texture(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function sign(g,x,y,z,w,h,str,col='#fff2cf',bg='',lit=false){
 const H=small?36:128,W=Math.round(H*w/h)
 const map=texture(W,H,(ctx)=>{
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)}
  ctx.fillStyle=col;ctx.font='bold '+Math.round(.74*H)+'px "Space",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(str,W/2,H*.54,W*.94)
 })
 const M=lit?T.MeshBasicMaterial:T.MeshStandardMaterial
 return mesh(g,new T.PlaneGeometry(w,h),new M({map,transparent:true,depthWrite:false}),x,y,z)
}
const halo=texture(128,128,c=>{
 const grad=c.createRadialGradient(64,64,0,64,64,64)
 ;[ [0,1],[.08,.68],[.25,.31],[.53,.10],[1,0] ].forEach(([i,v])=>grad.addColorStop(i,'rgba(255,255,255,'+v+')'))
 c.fillStyle=grad;c.fillRect(0,0,128,128)
})
export function glow(g,x,y,z,size,color,opacity=.52){
 const o=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false,color,opacity,transparent:true}))
 o.position.set(x,y,z);o.scale.set(size,size,1);g.add(o);return o
}
const smudge=texture(128,128,c=>{
 const grad=c.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#000');grad.addColorStop(.46,'#0009');grad.addColorStop(1,'#0000');c.fillStyle=grad;c.fillRect(0,0,128,128)
})
export function shade(g,x,z,w,d,y=.008,opacity=.8){
 const a=mesh(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:smudge,transparent:true,depthWrite:false,opacity}),x,y,z)
 a.rotation.x=-pi/2;return a
}
export function bulb(g,x,y,z,col,power,reach){
 const o=new T.PointLight(col,power,reach);o.position.set(x,y,z);g.add(o);return o
}
// Merge rigid geometry by finish (rather than by colour) to minimise draw calls.
export function bake(g){
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert(),batches=new Map()
 g.traverse(o=>{
  if(!o.isMesh||o.material.map||o.material.transparent||o.material.userData.dynamic)return
  const {roughness,metalness,type}=o.material,key=[roughness,metalness,type].join()
  if(!batches.has(key))batches.set(key,[])
  batches.get(key).push(o)
 })
 const p=V(),n=V(),q=new T.Matrix3()
 for(const obs of batches.values()){
  if(obs.length<2)continue
  let count=0,idx=0
  for(const o of obs){count+=o.geometry.attributes.position.count;idx+=o.geometry.index.count}
  const pos=new Float32Array(count*3),norm=new Float32Array(count*3),colors=new Float32Array(count*3),indices=new Uint32Array(idx)
  let offset=0,next=0
  for(const o of obs){
   const m=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),{position,normal}=o.geometry.attributes
   q.getNormalMatrix(m)
   for(let i=0;i<position.count;i++){
    const j=(offset+i)*3
    p.fromBufferAttribute(position,i).applyMatrix4(m).toArray(pos,j)
    n.fromBufferAttribute(normal,i).applyNormalMatrix(q).toArray(norm,j)
    o.material.color.toArray(colors,j)
   }
   for(const i of o.geometry.index.array)indices[next++]=i+offset
   offset+=position.count;o.removeFromParent()
  }
  const geo=new T.BufferGeometry()
  for(const [name,arr] of [['position',pos],['normal',norm],['color',colors]])geo.setAttribute(name,new T.BufferAttribute(arr,3))
  geo.setIndex(new T.BufferAttribute(indices,1))
  const m=obs[0].material.clone();m.color.set(0xffffff);m.vertexColors=true
  mesh(g,geo,m,0,0,0)
 }
 return g
}
