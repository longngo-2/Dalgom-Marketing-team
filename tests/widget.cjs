// Run the actual exported Scriptable program against a local in-memory iOS stub.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {dalgomMoment,dalgomBearScene}=require('../web/widget-bear.js');
const source=fs.readFileSync(path.join(__dirname,'../web/widget-template.txt'),'utf8')
  .replace('__DALGOM_MOMENT__',()=>dalgomMoment.toString());
const Run=Object.getPrototypeOf(async function(){}).constructor;
let total=0;
async function run(style,size='medium',choice=null,offline=false,tap=false,time='2026-12-17T09:10',files={}){
  const isSale=style==='sales',scheduled=[],removed=[],words=[],requests=[],links=[];
  const cfg={style,brief:style==='news'?{date:'2026-12-16',title:'Bản lưu',count:1}:null,
     sales:isSale?{date:'2026-12-16',revenue:'123đ',orders:'2 đơn'}:null,
     art:Array.from({length:style==='mini'?6:5},(_,i)=>({wide:'wide'+i,square:'square'+i}))};
  class Row{
    addText(v){words.push(v);return {centerAlignText(){}}}
    addSpacer(){}setPadding(){}async presentMedium(){}
  }
  let output;
  const ctx={
    config:{widgetFamily:size,runsInApp:choice!==null||tap,runsInWidget:choice===null&&!tap},
    args:{queryParameters:tap?{bean:'1'}:{}},Date:class extends Date{static now(){return Date.parse(time+':00+07:00')}},
    FileManager:{local:()=>({joinPath:(d,f)=>f,documentsDirectory:()=>'',readString:f=>files[f],writeString:(f,v)=>files[f]=v})},
    Notification:class{static async removePending(list){removed.push(...list)}setWeeklyTrigger(...args){this.trigger=args}async schedule(){scheduled.push(this)}},
    URLScheme:{forRunningScript:()=>'scriptable:///run?scriptName=demo'},Safari:{open(url){links.push(url)}},
    Request:class{constructor(url){requests.push(url)} async loadJSON(){if(offline)throw Error();return {version:1,date:'2026-12-17',title:'Bản mới',items:[{},{}]}}},
    Alert:class{addAction(){}addCancelAction(){}async presentAlert(){return choice}},
    ListWidget:Row,Font:{boldSystemFont:x=>x,mediumSystemFont:x=>x},Color:class{},Data:{fromBase64String:x=>x},Image:{fromData:x=>x},
    Script:{setWidget(w){output=w},complete(){}}
  };
  await new Run(...Object.keys(ctx),source.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg)))(...Object.values(ctx));
  total++;
  if(tap){
    assert.deepEqual(links,['https://dalgom-ai-studio.onrender.com/#ban-tin']);
    assert.equal(scheduled.length,0);assert.equal(requests.length,0);
    return JSON.parse(files['dalgom-visits-v1.json']);
  }
  if(style==='mini')assert.equal(output.url,'scriptable:///run?scriptName=demo&bean=1');
  else assert.equal(output.url.split('#')[1],isSale?'doanh-so':'ban-tin');
  assert.equal(requests.length,style==='news'?1:0);
  assert.equal(words.includes('123đ'),isSale);
  assert.equal(scheduled.length,choice===0?7:0);
  assert.equal(removed.length,choice===0||choice===1?7:0);
  scheduled.forEach((n,i)=>{assert.deepEqual(n.trigger,[i+1,9,0,true]);assert.ok(!n.body.includes('123đ'));assert.equal(n.openURL,output.url)});
  if(style==='news'){
    assert.match(words[0],offline?/1 tin · 16\/12/:/2 tin/);
    if(size==='large')assert.ok(words.includes(offline?'Bản lưu':'Bản mới'));
  }
  assert.ok(output.refreshAfterDate.getTime()>ctx.Date.now());
  assert.ok(output.backgroundImage.startsWith(size==='medium'?'wide':'square'));
  return {output,words};
}
(async()=>{
 for(const m of ['mini','news','sales']){
   for(const size of ['small','medium','large'])for(const offline of [true,false])await run(m,size,null,offline);
   for(const choice of [-1,0,1])await run(m,'medium',choice,false);
   const poses=new Set();
   for(const [i,h] of ['05','09','12','17','22'].entries()){
     const {output}=await run(m,'medium',null,false,false,'2026-12-17T'+h+':00');
     assert.equal(output.backgroundImage,'wide'+i);
     const svg=dalgomBearScene(m,i);
     assert.ok(!/undefined|NaN|<script|https:/.test(svg));poses.add(svg);
   }
   assert.equal(poses.size,5);
 }
 const files={};
 const check=(day,time)=>run('mini','medium',null,false,true,'2026-12-'+day+'T'+time,files);
 assert.equal((await check('17','05:10')).count,1);
 assert.equal((await check('17','23:59')).count,1);
 assert.equal((await check('18','00:01')).count,2);
 assert.equal((await check('19','17:55')).count,3);
 const special=await run('mini','medium',null,false,false,'2026-12-19T18:00',files);
 assert.equal(special.output.backgroundImage,'wide5');assert.match(special.words[0],/3 ngày/);
 assert.equal((await check('21','11:30')).count,1);
 console.log(total,'widget scenarios passed');
})().catch(e=>{console.error(e);process.exit(1)});
