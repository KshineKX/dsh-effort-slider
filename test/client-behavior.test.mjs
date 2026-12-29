import test from 'node:test';
import assert from 'node:assert/strict';
import {clientHarness} from './helpers/client-harness.mjs';
function fixture(options={}) {
 let running=false;const probed=[];
 const h=clientHarness({...options,sessionsApi:{subagentAddress(){},binding(id){probed.push(id);return{session:{getSnapshot(){return{running}}}}}}});
 return {h,probed,setRunning(value){running=value}};
}
test('idle change works with the installed ClientSessions binding contract',async()=>{const {h}=fixture();await h.key('ArrowLeft');assert.equal(h.selections.length,1);assert.equal(h.selections[0].reasoningEffort,'high')});
test('reset clears Host Fast and the button',async()=>{const {h}=fixture();await h.click('fast');await h.click('reset');assert.equal(h.server.fast,false);assert.equal(h.fastPressed(),false)});
test('reset clears Fast even when effort is already default',async()=>{const {h}=fixture({effort:'high'});await h.click('fast');await h.click('reset');assert.equal(h.server.fast,false);assert.equal(h.selections.length,0)});
test('failed reset must not silently show Fast disabled while Host is still enabled',async()=>{const {h}=fixture({effort:'high'});await h.click('fast');h.setFailWrites(true);await h.click('reset');assert.equal(h.server.fast,true);assert.equal(h.fastPressed(),true);assert.equal(h.alerts().length,1)});
test('running turn defers a stop and submits it after completion',async()=>{const {h,setRunning}=fixture();setRunning(true);await h.key('Home');assert.equal(h.selections.length,0);setRunning(false);await h.tick();assert.equal(h.selections.length,1);assert.equal(h.selections[0].reasoningEffort,'off')});
test('queued preview matches the requested stop before the turn ends',async()=>{const {h,setRunning}=fixture();setRunning(true);await h.key('Home');assert.equal(h.rail()['aria-valuetext'],'Off')});
test('the newest queued stop wins',async()=>{const {h,setRunning}=fixture();setRunning(true);await h.key('ArrowLeft');await h.key('ArrowLeft');setRunning(false);await h.tick();assert.equal(h.selections.length,1);assert.equal(h.selections[0].reasoningEffort,'low')});
test('unmount clears the deferral timer',async()=>{const {h,setRunning}=fixture();setRunning(true);await h.key('Home');assert.ok(h.timers>0);h.unmount();assert.equal(h.timers,0)});
test('a mid-turn model switch must retain the target model when queued',async()=>{const {h,setRunning}=fixture();h.snapshot.groups[0].models.push({id:'model-b',name:'Other',reasoning:{defaultEffort:'low',efforts:['off','low','high','max'].map(id=>({id}))}});await h.settle();setRunning(true);await h.click('model-link');await h.clickModel('model-b');assert.equal(h.selections.length,0);setRunning(false);await h.tick();assert.equal(h.selections.length,1);assert.equal(h.selections[0].model,'model-b');assert.equal(h.selections[0].provider,'provider-a');assert.equal(h.selections[0].reasoningEffort,'low')});

test('Fast remains acknowledged while a reset is in flight',async()=>{
 const {h}=fixture({effort:'high'});await h.click('fast');h.pauseFastWrites();await h.click('reset');
 assert.equal(h.fastPressed(),true);await h.releaseFastWrite();assert.equal(h.fastPressed(),false);
});
test('a Fast response from an earlier session must not change the current session UI',async()=>{
 const {h}=fixture({effort:"high"});h.pauseFastWrites();await h.click('fast');await h.rerender({sessionId:'session-b'});
 assert.equal(h.fastPressed(),false);await h.releaseFastWrite();assert.equal(h.fastPressed(),false);
});

test('DeepSeek: Max and Ultra are separate stops; Ultra = max + prompt',async()=>{
 const {h}=fixture({provider:'deepseek-official'});
 await h.key('End');
 assert.equal(h.rail()['aria-valuetext'],'Ultra');
 assert.equal(h.server.enabled,true);
 assert.equal(h.selections.length,0,'effort stays max; only the injection flag changes');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);
 assert.equal(h.selections.length,0);
});

test('DeepSeek: choosing Ultra from a lower effort commits max and arms the host',async()=>{
 const {h}=fixture({provider:'deepseek-official',effort:'high'});
 await h.key('End');
 assert.equal(h.selections.length,1);
 assert.equal(h.selections[0].reasoningEffort,'max');
 assert.equal(h.server.enabled,true);
 assert.equal(h.rail()['aria-valuetext'],'Ultra');
});

test('non-DeepSeek routes also expose the synthetic Ultra stop',async()=>{
 const {h}=fixture({provider:'openai'});
 await h.key('End');
 assert.equal(h.rail()['aria-valuetext'],'Ultra');
 assert.equal(h.server.enabled,true,'Ultra arms the flag; the Host picks the provider-specific wording');
});

test('GPT-style native ladder stays ascending and Ultra is appended last',async()=>{
 const {h}=fixture({provider:'openai',effortIds:['low','medium','high','xhigh','max']});
 await h.settle();
 assert.equal(h.rail()['aria-valuemax'],5,'low/medium/high/xhigh/max/ultra');
 await h.key('End');
 assert.equal(h.rail()['aria-valuetext'],'Ultra');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'Max');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'XHigh');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'High');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'Medium');
 await h.key('ArrowLeft');
 assert.equal(h.rail()['aria-valuetext'],'Low');
});

test('all native effort IDs and names survive, including true ultra',async()=>{
 const {h}=fixture({effort:'ultra',effortIds:['none','minimal','low','high','max','ultra']});await h.settle();assert.equal(h.rail()['aria-valuemax'],6);await h.key('Home');assert.equal(h.selections.at(-1).reasoningEffort,'none');await h.key('End');assert.equal(h.selections.at(-1).reasoningEffort,'max');await h.key('ArrowLeft');assert.equal(h.selections.at(-1).reasoningEffort,'ultra');assert.equal(h.server.enabled,false);
});
test('Max to synthetic Ultra during running turn queues the prompt too',async()=>{
 const {h,setRunning}=fixture();await h.settle();setRunning(true);await h.key('End');assert.equal(h.server.enabled,false);setRunning(false);await h.tick();assert.equal(h.server.enabled,true);
});
test('failed Ultra write never claims active and shows failure',async()=>{
 const {h}=fixture();await h.settle();h.setFailWrites(true);await h.key('End');assert.equal(h.server.enabled,false);assert.equal(h.rail()['aria-valuetext'],'Max');assert.equal(h.alerts().length,1);
});

test('explicit max native selection when only adapter default is max',async()=>{const {h}=fixture({defaultEffort:'max'});delete h.snapshot.current.reasoningEffort;await h.settle();await h.key('End');assert.equal(h.selections.at(-1).reasoningEffort,'max');assert.equal(h.server.enabled,true)});

test('team toggle uses host session projection and native default field when live',async()=>{
 const {h}=fixture();await h.settle();assert.equal(h.teamSwitch().checked,false);
 await h.toggleTeam(true);assert.equal(h.teamSwitch().checked,true);assert.deepEqual(h.teamRequests,[{id:'session-a',enabled:true}]);assert.deepEqual(h.defaultWrites,[{field:'defaultEnabled',value:true}]);
 await h.toggleTeam(false);assert.equal(h.teamSwitch().checked,false);assert.equal(h.teamRequests.length,2);
});
test('team toggle does not write defaults not exposed by rc.5',async()=>{const {h}=fixture({defaultLive:false});await h.toggleTeam(true);assert.equal(h.teamSwitch().checked,true);assert.equal(h.defaultWrites.length,0)});
test('team switch is absent in a subagent session',async()=>{const {h}=fixture({subagent:true});await h.settle();assert.equal(h.teamSwitch(),undefined)});
test('team disable in used session needs confirmation; cancel leaves it enabled',async()=>{const {h}=fixture({team:true,lastUsed:{model:'model-a'}});await h.toggleTeam(false);assert.equal(h.teamRequests.length,0);assert.ok(h.teamModal());await h.cancelTeam();assert.equal(h.teamSwitch().checked,true);assert.equal(h.teamRequests.length,0);await h.toggleTeam(false);await h.confirmTeam();assert.equal(h.teamSwitch().checked,false);assert.equal(h.teamRequests.length,1)});
test('team rejection is shown without pretending the switch is enabled',async()=>{const {h}=fixture();h.setTeamFails(true);await h.toggleTeam(true);assert.equal(h.teamSwitch().checked,false);assert.match(h.teamNotice(),/team write failed/);assert.equal(h.defaultWrites.length,0)});
test('native selection made after queued slider operation still wins',async()=>{const {h,setRunning}=fixture();setRunning(true);await h.key('End');h.snapshot.current={...h.snapshot.current,reasoningEffort:'low'};await h.rerender();setRunning(false);await h.tick();assert.equal(h.selections.length,0);assert.equal(h.server.enabled,false);assert.equal(h.rail()['aria-valuetext'],'Low')});

test('default-save failure keeps confirmed session switch and shows notice',async()=>{const {h}=fixture({defaultSave:false});await h.toggleTeam(true);assert.equal(h.teamSwitch().checked,true);assert.equal(h.teamNotice(),'teamDefaultFailed')});
test('failed disable confirmation leaves mode enabled and dialog open',async()=>{const {h}=fixture({team:true,lastUsed:{model:'model-a'}});await h.toggleTeam(false);h.setTeamFails(true);await h.confirmTeam();assert.equal(h.teamSwitch().checked,true);assert.ok(h.teamModal());assert.equal(h.alerts().length,1);assert.equal(h.defaultWrites.length,0)});

test('Ultra to Max uses the actual pointer release even if the final move is missing',async()=>{
 const {h}=fixture({provider:'deepseek-official'});
 await h.key('End'); await h.click('fast');
 assert.equal(h.rail()['aria-valuetext'],'Ultra');
 // Rail 246px, thumb 26px; max is stop 3 of 4 intervals.
 await h.pointerDrag(233,178,{move:false});
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);
 assert.equal(h.server.fast,true);
 assert.equal(h.selections.length,0);
});
test('Ultra to Max by dragging and clicking preserves independent Fast state',async()=>{
 const {h}=fixture({provider:'deepseek-official'});
 await h.key('End'); await h.click('fast');
 await h.pointerDrag(233,178);
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);
 await h.key('End'); await h.pointerDrag(178,178);
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);
 assert.equal(h.server.fast,true);
});

test('Ultra drag survives loss of capture and continues on the window',async()=>{
 const {h}=fixture({provider:'deepseek-official'});
 await h.key('End'); await h.click('fast');
 await h.pointerDrag(233,178,{lost:true,windowOnly:true});
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);assert.equal(h.server.fast,true);
 assert.equal(h.dragListeners,0);
});
test('Ultra drag works when setPointerCapture is unavailable',async()=>{
 const {h}=fixture();await h.key('End');
 await h.pointerDrag(233,178,{captureFails:true,windowOnly:true});
 assert.equal(h.rail()['aria-valuetext'],'Max');
 assert.equal(h.server.enabled,false);assert.equal(h.dragListeners,0);
});
test('pointer cancellation or window blur aborts preview without changing Host flags',async()=>{
 const {h}=fixture();await h.key('End');const writes=h.requests.length;
 await h.pointerDrag(233,178,{windowOnly:true,cancel:true});
 assert.equal(h.rail()['aria-valuetext'],'Ultra');assert.equal(h.requests.length,writes);assert.equal(h.dragListeners,0);
 await h.pointerDrag(233,178,{windowOnly:true,blur:true});
 assert.equal(h.rail()['aria-valuetext'],'Ultra');assert.equal(h.requests.length,writes);assert.equal(h.dragListeners,0);
});
