import fs from 'node:fs';
import vm from 'node:vm';
import { z } from 'zod';

// Run the actual registered component and its callbacks with a small hook
// scheduler. This tests dataflow, not browser layout or native DSH integration.
export function clientHarness({effort='max',defaultEffort='high',sessionsApi,sourceFile,provider='provider-a',effortIds=['off','low','high','max'], team=false, lastUsed=null, subagent=false, defaultLive=true, defaultSave=true}={}) {
  let hooks=[];const effects=[],timers=new Map(),requests=[],selections=[];
  let cursor=0,renderNeeded=true,tree,registered,busy=false,nextTimer=1;
  let initial={enabled:false,fast:false,selection:null,pluginEnabled:true};const servers=new Map();const stateFor=id=>servers.get(id)||{...initial};let failWrites=false,probeFails=false,pauseFast=false;
  const fastWaiters=[];const teamRequests=[],defaultWrites=[];let teamFails=false;let teamEnabled=team;
  const snapshot={groups:[{id:provider,name:'Provider',models:[{id:'model-a',name:'Model',reasoning:{defaultEffort,efforts:effortIds.map(id=>({id}))}}]}],current:{provider,model:'model-a',reasoningEffort:effort}};
  const props={useProjection(key){return key==='agentTeam'?{enabled:teamEnabled}:key==='modelSelection'?{lastUsed}:undefined},useSession(select){return select({subagent:subagent?{}:null})},useSessions(select){return select({byId:{}})},directory:{subscribe(){return()=>{}},getSnapshot(){return snapshot}},available:true,locked:false,sessionId:'session-a',load(){},t:key=>key,async select(next){selections.push({...next});snapshot.current={...next};renderNeeded=true;return{ok:true}}};
  const React={
    createElement(type,props,...children){return{type,props:props||{},children:children.flat(Infinity).filter(x=>x!==null&&x!==false&&x!==undefined)}},
    useState(initial){const i=cursor++;if(!hooks[i])hooks[i]={kind:'state',value:typeof initial==='function'?initial():initial};return[hooks[i].value,value=>{const next=typeof value==='function'?value(hooks[i].value):value;if(!Object.is(next,hooks[i].value)){hooks[i].value=next;renderNeeded=true}}]},
    useRef(initial){const i=cursor++;if(!hooks[i])hooks[i]={kind:'ref',current:initial};return hooks[i]},
    useEffect(fn,deps){const i=cursor++,old=hooks[i];const changed=!old||!deps||deps.some((d,n)=>!Object.is(d,old.deps?.[n]));if(changed){effects.push(()=>{old?.cleanup?.();const cleanup=fn();hooks[i].cleanup=typeof cleanup==='function'?cleanup:undefined});hooks[i]={kind:'effect',deps}}},
    useLayoutEffect(){cursor++},
    useSyncExternalStore(_subscribe,get){return get()},
  };
  const document={body:{},addEventListener(){},removeEventListener(){}};
  const windowEvents=new Map();
  const emit=(type,event)=>{for(const fn of [...(windowEvents.get(type)||[])])fn(event)};
  const window={__ModuleLoader__:{load(mod){registered=mod}},
    addEventListener(type,fn){if(!windowEvents.has(type))windowEvents.set(type,new Set());windowEvents.get(type).add(fn)},
    removeEventListener(type,fn){windowEvents.get(type)?.delete(fn)}
  };
  const sandbox={window,document,navigator:{language:'en'},console,Node:class{},performance,
    setInterval(fn){const id=nextTimer++;timers.set(id,fn);return id},clearInterval(id){timers.delete(id)},setTimeout(){return nextTimer++},clearTimeout(){},requestAnimationFrame(){return 0},cancelAnimationFrame(){},ResizeObserver:class{observe(){}disconnect(){}},

  };
  vm.createContext(sandbox);vm.runInContext(fs.readFileSync(sourceFile || new URL('../../client.js',import.meta.url),'utf8'),sandbox,{filename:'client.js'});
  const mod=registered.factory(name=>{if(name==='react')return React;if(name==='react-dom')return{createPortal:node=>node};if(name==='zod')return{z};if(name==='@deepseek-ai/dsh-client-ui-primitives/client')return{Switch:'native-switch',Modal:'native-modal',Button:'native-button',Toast:'native-toast',IconAgentsOutlineRegular:'team-icon',IconWarningOutlineRegular:'warning-icon'};throw Error('Unexpected dependency '+name)});
  let Component;
  const remote={agentTeams:{async setEnabled(id,enabled){teamRequests.push({id,enabled});if(teamFails)return{ok:false,error:{message:'team write failed'}};teamEnabled=enabled;renderNeeded=true;return{ok:true}}},async $mount(){return()=>{}},effortSlider:{async read(id){return{ok:true,value:stateFor(id)}},async write(id,body){requests.push({id,body});if(failWrites)throw Error('fixture write failure');if(pauseFast&&typeof body.fast==='boolean')await new Promise(resolve=>fastWaiters.push(resolve));const value=stateFor(id);if(typeof body.enabled==='boolean'){value.enabled=body.enabled;value.selection=body.enabled?body.selection:null}if(typeof body.fast==='boolean')value.fast=body.fast;servers.set(id,value);return{ok:true,value:{...value}}}}};
  mod.apply({remote,inject(_names,fn){return fn({remote,get(name){if(name!=='configForms')return undefined;return{describe(){return{async ensure(){},getSnapshot(){return{view:{namespaces:defaultLive?[{ns:'agent-team',applies:'live',value:{defaultEnabled:teamEnabled}}]:[]}}}}},get(){return{async set(field,value){defaultWrites.push({field,value});return defaultSave}}}}},effect(fn){return fn()}})},sessions:sessionsApi || {turnOf(){if(probeFails)throw Error('fixture probe unavailable');return busy},subagentAddress(){}},modelDirectories:{directoryFor(){return{store:props.directory,load(){},select:props.select}}},locale:{register(){}},effect(fn){return fn()},slots:{inject(_name,fn){return fn()},register(_options,component){Component=component;return()=>{}}}});
  function render(){cursor=0;renderNeeded=false;const wrapped=Component(props);tree=wrapped.type(wrapped.props);while(effects.length)effects.shift()();}
  function nodes(node=tree,result=[]){if(node&&typeof node==='object'){result.push(node);for(const child of node.children||[])nodes(child,result);if(node.props?.footer)nodes(node.props.footer,result)}return result;}
  async function settle(){for(let i=0;i<30;i++){if(renderNeeded)render();await Promise.resolve();await Promise.resolve();await Promise.resolve();}if(renderNeeded)throw Error('Hook scheduler did not settle');}
  return {requests,selections,props,snapshot,teamRequests,defaultWrites,setTeamFails(value){teamFails=value},teamSwitch(){return nodes().find(n=>n.type==='native-switch')?.props},teamModal(){return nodes().find(n=>n.type==='native-modal')?.props},teamNotice(){return nodes().find(n=>n.type==='native-toast')?.props.text},async toggleTeam(next){await settle();const sw=nodes().find(n=>n.type==='native-switch');if(!sw)throw Error('team switch missing');sw.props.onChange(next);await settle()},async confirmTeam(){await settle();const button=nodes().find(n=>n.type==='native-button'&&n.children.includes('confirm'));if(!button)throw Error('confirm missing');button.props.onClick();await settle()},async cancelTeam(){await settle();const button=nodes().find(n=>n.type==='native-button'&&n.children.includes('cancel'));if(!button)throw Error('cancel missing');button.props.onClick();await settle()},get server(){return{...stateFor(props.sessionId)}},get timers(){return timers.size},setBusy(value){busy=value},setFailWrites(value){failWrites=value},setProbeFails(value){probeFails=value},pauseFastWrites(){pauseFast=true},async releaseFastWrite(){const resume=fastWaiters.shift();if(!resume)throw Error('No pending Fast write');resume();await settle()},async rerender(next={}){if(next.sessionId&&next.sessionId!==props.sessionId){for(const hook of hooks)hook?.cleanup?.();hooks=[];}Object.assign(props,next);renderNeeded=true;await settle()},settle,
    async clickModel(id){await settle();const option=nodes().find(n=>n.type==='button'&&n.props.key===id&&n.props.className==='dsh-codex-reasoning-effort-slider-option');if(!option)throw Error('Missing model '+id);option.props.onClick();await settle()},
    async click(part){await settle();const button=nodes().find(n=>n.type==='button'&&n.props.className?.split(' ').includes('dsh-codex-reasoning-effort-slider-'+part));if(!button)throw Error('Missing button '+part);button.props.onClick();await settle()},
    async pointerDrag(from,to,{move=true,lost=false,captureFails=false,windowOnly=false,cancel=false,blur=false}={}) {
      await settle();
      const getRail=()=>nodes().find(n=>n.props.role==='slider').props;
      const target={getBoundingClientRect:()=>({left:0,width:246}),focus(){},setPointerCapture(){if(captureFails)throw Error('capture unavailable')}};
      const event=clientX=>({clientX,pointerId:1,pointerType:'mouse',button:0,buttons:1,isPrimary:true,currentTarget:target,preventDefault(){}});
      getRail().ref.current=target;
      getRail().onPointerDown(event(from));await settle();
      if(lost){getRail().onLostPointerCapture?.(event(from));await settle()}
      if(move){if(windowOnly)emit('pointermove',event(to));else getRail().onPointerMove(event(to));await settle()}
      if(blur)emit('blur',{});else if(cancel){if(windowOnly)emit('pointercancel',event(to));else getRail().onPointerCancel(event(to))}
      else if(windowOnly)emit('pointerup',{...event(to),buttons:0});else getRail().onPointerUp({...event(to),buttons:0});
      await settle();
    },
    get dragListeners(){return [...windowEvents].reduce((n,[event,set])=>n+(event.startsWith('pointer') ? set.size : 0),0);
    },
    async key(key){await settle();const rail=nodes().find(n=>n.props.role==='slider');if(!rail)throw Error('Missing slider');rail.props.onKeyDown({key,preventDefault(){},stopPropagation(){}});await settle()},
    async tick(){for(const fn of [...timers.values()])await fn();await settle()},
    fastPressed(){return nodes().find(n=>n.type==='button'&&n.props.className?.split(' ').includes('dsh-codex-reasoning-effort-slider-fast'))?.props['aria-pressed']},
    rail(){return nodes().find(n=>n.props.role==='slider')?.props},
    unmount(){for(const hook of hooks)hook?.cleanup?.()},
    alerts(){return nodes().filter(n=>n.props.role==='alert')},
  };
}
