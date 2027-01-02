const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../web/agent-chat.js'),'utf8');
const local=new Map(),calls=[],roleBusy=[];
const window={dalgomRoleBusy:(role,on)=>roleBusy.push([role,on])};
const context={window,document:{createElement:()=>({}),head:{append(){}}},
 localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},
 AbortController,setTimeout,clearTimeout,
 fetch:async(url,opts)=>{calls.push([url,opts]);
  return {ok:true,status:200,headers:{get:()=>null},json:async()=>url.endsWith('/status')?{csrf:'fixture'}:{answer:'Kết quả',sources:[{title:'Nguồn thử'}]}}
 }};
const instrumented=code.replace(/\}\)\(\);\s*$/, 'window.lifecycle={submitRole,pending,files,drafts,feedback,attachmentReads,registerView,publish,busy,history};})();');
vm.runInNewContext(instrumented,context);
const L=window.lifecycle,role='hoa';
const view=()=>{const observed=[];return {observed,connected:()=>true,paint(){observed.push(L.feedback.get(role)?.text||'')},controls(){observed.push(L.feedback.get(role)?.text||'')},syncDraft(){}}};
(async()=>{
 const phases=[];
 const answer=await window.dalgomAsk(role,'test',{onPhase:phase=>phases.push(phase)});
 assert.equal(answer,'Kết quả');assert.deepEqual(phases,['connection','request']);
 assert.equal(calls[0][0],'/api/agents/status');assert.equal(calls[1][0],'/api/agents/ask');
 assert.equal(calls[1][1].headers['X-CSRF-Token'],'fixture');
 const first=view(),second=view();L.registerView(role,first);L.registerView(role,second);
 L.files.set(role,{image:'fixture-image',file:{name:'fixture.jpg'}});
 let finish,reject,used;
 window.dalgomAsk=(r,q,opts)=>{used={r,q,opts};opts.onPhase('request');return new Promise((ok,no)=>{finish=ok;reject=no})};
 const sent=L.submitRole(role,'Giữ câu này');
 assert.equal(L.busy(role),true);assert.equal(used.opts.image,'fixture-image');
 assert.match(first.observed.at(-1),/chờ phản hồi/);assert.match(second.observed.at(-1),/chờ phản hồi/);
 const late=view();L.registerView(role,late);L.publish(role);
 assert.match(late.observed.at(-1),/chờ phản hồi/);
 await L.submitRole(role,'không gửi lặp');assert.equal(used.q,'Giữ câu này');
 reject(Error('Mất mạng'));await sent;
 assert.equal(L.busy(role),false);assert.equal(L.feedback.get(role).failed,true);
 assert.match(second.observed.at(-1),/Mất mạng/);assert.match(late.observed.at(-1),/Mất mạng/);
 assert.equal(L.drafts.get(role),'Giữ câu này');assert.equal(JSON.parse(local.get('dalgom-unsent-hoa')),'Giữ câu này');assert.equal(L.files.get(role).image,'fixture-image');
 assert.equal(L.history(role).length,0);
 L.attachmentReads.add(role);await L.submitRole(role,'không gửi lúc đọc ảnh');assert.equal(L.pending.has(role),false);L.attachmentReads.delete(role);
 const retried=L.submitRole(role,'Giữ câu này');used.opts.onResult({sources:[{title:'Nguồn thật'}]});finish('Trả lời thật');await retried;
 assert.equal(L.busy(role),false);assert.equal(L.files.has(role),false);assert.equal(L.drafts.has(role),false);assert.equal(L.history(role).length,2);
 assert.equal(L.history(role)[0].text,'Giữ câu này');assert.equal(L.history(role)[1].sources[0].title,'Nguồn thật');assert.equal(L.feedback.get(role).failed,false);
 assert.deepEqual(roleBusy,[[role,true],[role,false],[role,true],[role,false]]);
 console.log('Agent chat: truthful phases, concurrent-view status, lock, failure preservation, retry and real result passed.');
})().catch(e=>{console.error(e);process.exit(1)});
