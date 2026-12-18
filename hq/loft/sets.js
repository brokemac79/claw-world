import {construct} from './wings.js'
import {group} from './kit.js'
import {studio} from './fittings.js'
import {gateway,scheduler,agents} from './operations.js'
import {servers,engineering} from './systems.js'
import {library,home} from './retreat.js'

export function furnish(scene,g,config){
 studio(g,config)
 const mechanism=group(scene)
 const tick=config.workshop?config.workshop(g,mechanism,config):config.floor?construct(g,mechanism,config):({gateway,scheduler,agents,servers,engineering,library,home})[config.id](g,mechanism)
 return ({t,p,dt,data,event})=>{
  const busy=!event&&!data.offline&&data.active>0
  tick({t,p,dt,busy,data,event})
 }
}
