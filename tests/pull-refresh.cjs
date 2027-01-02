const assert = require('node:assert/strict');
const vm = require('node:vm'), fs=require('node:fs');
const handlers={}, winHandlers={};let calls=0,reloads=0,reading=false;
class Element{
  constructor(){this.style={};this.parentElement=null;this.scrollTop=0;this.scrollHeight=400;this.clientHeight=300;this.ignored=false;}
  setAttribute(){}
  closest(){return this.ignored?this:null}
  append(){}
  querySelector(){return null}
}
const root=new Element, target=new Element;
target.parentElement=root;
const flags=new Set(['workspace-open']);
root.classList={contains:x=>flags.has(x)};
const loc={hash:'#bao',reload:()=>reloads++};
const context={Element,document:{body:root,querySelector:()=>reading?{}:null,createElement:()=>new Element,addEventListener:(e,h)=>handlers[e]=h,getElementById:()=>null},window:{scrollY:0,dalgomPaper:{refresh:()=>{calls++;return Promise.resolve()}},addEventListener:(e,h)=>winHandlers[e]=h},location:loc};
vm.runInNewContext(fs.readFileSync('web/pull-refresh.js','utf8'),context);
async function swipe(dx,dy,{multi=false,ignore=false}={}){
  target.ignored=ignore;
  handlers.touchstart({target,touches:multi?[{},{}]:[{clientX:100,clientY:100}]});
  handlers.touchmove({touches:[{clientX:100+dx/2,clientY:100+dy/2}],cancelable:true,preventDefault(){}});
  handlers.touchmove({touches:[{clientX:100+dx,clientY:100+dy}],cancelable:true,preventDefault(){}});
  handlers.touchend({});
  await new Promise(resolve=>setImmediate(resolve));
}
(async()=>{
  await swipe(0,100);assert.equal(calls,1);
  reading=true;await swipe(0,100);assert.equal(calls,1,'reader owns vertical scrolling');reading=false;
  await swipe(100,20);assert.equal(calls,1);
  await swipe(0,50);assert.equal(calls,1);
  target.scrollTop=25;await swipe(0,100);assert.equal(calls,1);target.scrollTop=0;
  await swipe(0,100,{multi:true});assert.equal(calls,1);
  await swipe(0,100,{ignore:true});assert.equal(calls,1);
  loc.hash='#dao';winHandlers.hashchange();await swipe(0,100);assert.equal(calls,1);assert.equal(reloads,0);
  loc.hash='#menu';winHandlers.hashchange();await swipe(0,100);assert.equal(reloads,1);
  assert.equal(loc.hash,'#menu');
  console.log('PASS pull-down, swipe horizontal, threshold, scrolled area, pinch, form controls, island exemption, menu refresh');
})().catch(e=>{console.error(e);process.exit(1)});
