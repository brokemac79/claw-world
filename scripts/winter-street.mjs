// Render the empty winter street once with WebGL. This scene has no rooms,
// names, owner records or status indicators. The ordinary canvas fallback
// supplies them from the same layout as the interactive 3D view.
import {build} from 'esbuild'
import {resolve} from 'node:path'
import {mkdir, writeFile} from 'node:fs/promises'
const source = `
  import {T} from './hq/loft/kit.js'
  import {district} from './hq/loft/night.js'
  const scene=district({
    name:' ', letters:[], winter:true,
    faces:[4,4,3,2].map(n=>[Array(n).fill(null),Array(n).fill(null)]),
  })
  const canvas=document.querySelector('canvas')
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(3168,1728,false)
  scene.orbit(Math.PI/4,.315)
  scene.frame(3168,1728,new Map())
  // Include a margin for portrait crops. The winter street paints 18 pixels
  // per model metre and is centred on the same corner as district.frame.
  const draw=renderer.render.bind(renderer)
  renderer.render=(world,lens)=>{
    lens.zoom=59/96
    lens.updateProjectionMatrix()
    draw(world,lens)
  }
  scene.render(renderer,new Map(),3150,true,0)
  const save=document.createElement('a')
  save.href=canvas.toDataURL('image/webp',.9)
  save.download='winter.webp'
  save.textContent='Save winter.webp'
  document.body.prepend(save)
`
const {outputFiles}=await build({
  stdin:{contents:source,resolveDir:resolve('.')},bundle:true,minify:true,write:false,
  plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/^\/three\.module\.min\.js$/},()=>({path:resolve('hq/node_modules/three/build/three.module.min.js')}))
  }}],
})
await mkdir('screens',{recursive:true})
await writeFile('screens/winter-street.html',
  '<!doctype html><html data-offline><meta charset="utf-8"><title>Empty winter street</title>'+
  '<body><canvas style="display:block;width:100%"></canvas><script>'+outputFiles[0].text+'</script></body></html>')
console.log('Open screens/winter-street.html and save the artwork to hq/atelier/winter.webp.')
