import { z } from 'zod'
import fs from 'node:fs';
import vm from 'node:vm';

// Run the actual registered component and its callbacks with a small hook
// scheduler. This tests dataflow, not browser layout or native DSH integration.
export function clientHarness({effort='max',defaultEffort='high',sessionsApi,sourceFile,hostRemote,initialProps,provider='provider-a',effortIds=['off','low','high','max']}={}) {
  const hooks=[],effects=[],timers=new Map(),timeouts=new Map(),requests=[],selections=[];
  let cursor=0,renderNeeded=true,tree,registered,busy=false,nextTimer=1;
  let server={enabled:false,fast:false,topEffortId:null},failWrites=false,probeFails=false,pauseFast=false;
  const fastWaiters=[];
  const snapshot={groups:[{id:provider,name:'Provider',models:[{id:'model-a',name:'Model',reasoning:{defaultEffort,efforts:effortIds.map(id=>({id}))}}]}],current:{provider,model:'model-a',reasoningEffort:effort}};
  const props={directory:{subscribe(){return()=>{}},getSnapshot(){return snapshot}},available:true,locked:false,sessionId:'session-a',load(){},t:key=>key,async select(next){selections.push({...next});snapshot.current={...next};renderNeeded=true;return{ok:true}},...initialProps};
  const React={
    createElement(type,props,...children){return{type,props:props||{},children:children.flat(Infinity).filter(x=>x!==null&&x!==false&&x!==undefined)}},
    useState(initial){const i=cursor++;if(!hooks[i])hooks[i]={kind:'state',value:typeof initial==='function'?initial():initial};return[hooks[i].value,value=>{const next=typeof value==='function'?value(hooks[i].value):value;if(!Object.is(next,hooks[i].value)){hooks[i].value=next;renderNeeded=true}}]},
    useRef(initial){const i=cursor++;if(!hooks[i])hooks[i]={kind:'ref',current:initial};return hooks[i]},
    useEffect(fn,deps){const i=cursor++,old=hooks[i];const changed=!old||!deps||deps.some((d,n)=>!Object.is(d,old.deps?.[n]));if(changed){effects.push(()=>{old?.cleanup?.();const cleanup=fn();hooks[i].cleanup=typeof cleanup==='function'?cleanup:undefined});hooks[i]={kind:'effect',deps}}},
    useLayoutEffect(){cursor++},
    useSyncExternalStore(_subscribe,get){return get()},
  };
  const document={body:{},addEventListener(){},removeEventListener(){}};
  const sandbox={window:{__ModuleLoader__:{load(mod){registered=mod}}},document,navigator:{language:'en'},console,Node:class{},performance,
    setInterval(fn){const id=nextTimer++;timers.set(id,fn);return id},clearInterval(id){timers.delete(id)},setTimeout(fn,ms){const id=nextTimer++;timeouts.set(id,{fn,ms});return id},clearTimeout(id){timeouts.delete(id)},requestAnimationFrame(){return 0},cancelAnimationFrame(){},ResizeObserver:class{observe(){}disconnect(){}},
  };
  const call=async(id,patch)=>{
    const request={method:patch?'write':'read',sessionId:id,body:patch?{sessionId:id,...patch}:undefined}
    requests.push(request)
    if(!hostRemote && patch) Object.assign(server,patch)
    const value=hostRemote?await hostRemote(request):{ok:true,...server,pluginEnabled:true}
    if(!value.ok)return {ok:false,error:{message:value.error}}
    return {ok:true,value:{...value,selection:value.enabled?{provider,model:'model-a',reasoningEffort:'max'}:null}}
  }
  const remote={async $mount(){return()=>{}},effortSlider:{read:call,write:call}}
  vm.createContext(sandbox);vm.runInContext(fs.readFileSync(sourceFile || new URL('../../client.js',import.meta.url),'utf8'),sandbox,{filename:'client.js'});
  const mod=registered.factory(name=>{if(name==='react')return React;if(name==='react-dom')return{createPortal:node=>node};if(name==='zod')return{z};if(name==='@deepseek-ai/dsh-client-ui-primitives/client')return{Switch:'native-switch',Modal:'native-modal',Button:'native-button',Toast:'native-toast',IconAgentsOutlineRegular:'team-icon',IconWarningOutlineRegular:'warning-icon'};throw Error('Unexpected dependency '+name)});
  let Component;
  mod.apply({remote,inject(_keys,fn){return fn({remote,effect(fn){return fn()}})},sessions:sessionsApi || {turnOf(){if(probeFails)throw Error('fixture probe unavailable');return busy},subagentAddress(){}},modelDirectories:{directoryFor(){return{store:props.directory,load(){},select:props.select}}},locale:{register(){}},effect(fn){return fn()},slots:{inject(_name,fn){return fn()},register(_options,component){Component=component;return()=>{}}}});
  function render(){cursor=0;renderNeeded=false;const wrapped=Component(props);tree=wrapped.type(wrapped.props);while(effects.length)effects.shift()();}
  function nodes(node=tree,result=[]){if(node&&typeof node==='object'){result.push(node);for(const child of node.children||[])nodes(child,result)}return result;}
  async function settle(){for(let i=0;i<30;i++){if(renderNeeded)render();await Promise.resolve();await Promise.resolve();await Promise.resolve();}if(renderNeeded)throw Error('Hook scheduler did not settle');}
  return {nodes,requests,selections,props,snapshot,get server(){return{...server}},get timers(){return timers.size},setBusy(value){busy=value},setFailWrites(value){failWrites=value},setProbeFails(value){probeFails=value},pauseFastWrites(){pauseFast=true},async releaseFastWrite(){const resume=fastWaiters.shift();if(!resume)throw Error('No pending Fast write');resume();await settle()},async rerender(next={}){if(next.sessionId&&next.sessionId!==props.sessionId){for(const hook of hooks)hook?.cleanup?.();hooks.length=0;}Object.assign(props,next);renderNeeded=true;await settle()},settle,
    async clickModel(id){await settle();const option=nodes().find(n=>n.type==='button'&&n.props.key===id&&n.props.className==='dsh-codex-reasoning-effort-slider-option');if(!option)throw Error('Missing model '+id);option.props.onClick();await settle()},
    async click(part){await settle();const button=nodes().find(n=>n.type==='button'&&n.props.className?.split(' ').includes('dsh-codex-reasoning-effort-slider-'+part));if(!button)throw Error('Missing button '+part);if(!button.props.disabled)button.props.onClick();await settle()},
    async key(key){await settle();const rail=nodes().find(n=>n.props.role==='slider');if(!rail)throw Error('Missing slider');rail.props.onKeyDown({key,preventDefault(){},stopPropagation(){}});await settle()},
    async expire(ms){for(const [id,item] of [...timeouts])if(item.ms===ms){timeouts.delete(id);item.fn()}await settle()},
    async tick(){for(const fn of [...timers.values()])await fn();await settle()},
    fastPressed(){return nodes().find(n=>n.type==='button'&&n.props.className?.split(' ').includes('dsh-codex-reasoning-effort-slider-fast'))?.props['aria-pressed']},
    rail(){return nodes().find(n=>n.props.role==='slider')?.props},
    unmount(){for(const hook of hooks)hook?.cleanup?.()},
    alerts(){return nodes().filter(n=>n.props.role==='alert')},
  };
}
