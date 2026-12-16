import {construct} from './wings.js'
import {group,bake,small,pi} from './kit.js'
import {studio} from './fittings.js'
import {gateway,scheduler,agents} from './operations.js'
import {servers,engineering} from './systems.js'
import {library,home} from './retreat.js'

export function furnish(scene,g,config){
 studio(g,config)
 const mechanism=group(scene)
 const tick=config.workshop?config.workshop(g,mechanism,config):config.floor?construct(g,mechanism,config):({gateway,scheduler,agents,servers,engineering,library,home})[config.id](g,mechanism)
 return ({t,p,dt,data,runner,clerk,wave,lean,stretch,event})=>{
  const busy=!event&&!data.offline&&data.active>0
  const working=busy||p<5.6
  const step=working?Math.sin((busy?t:p)*pi/5.6)**2:0
  const x=config.i===7?-3.91:config.i===4?-2.49:-2.718
  runner.root.position.set(x+step*(config.i===7?.31:1.095),.05,config.i===7?1.433:1.427)
  runner.root.rotation.y=.543+step*.643+Math.sin(t*.756)*.135-wave*.342
  runner.pose(t,Math.sin(step*pi)*.718,0,working?.6:0,lean*.561,wave+.19*stretch)
  clerk.pose(t,0,0,working?1:0,-stretch*.466)
  tick({t,p,dt,busy,data,event})
 }
}
