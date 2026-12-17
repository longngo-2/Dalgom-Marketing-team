// Run the actual exported Scriptable program against a local in-memory iOS stub.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {dalgomMoment,dalgomBearScene}=require('../web/widget-bear.js');
const {dalgomInstallZip}=require('../web/widget-install.js');
// Files must extract a single Scriptable script, preserving UTF-8 content.
{
 const name='dalgom coffee - tin',filename=name+'.js',body='Gấu !?';
 const zip=Buffer.from(dalgomInstallZip(name,body)),end=zip.length-22;
 assert.equal(zip.readUInt32LE(0),0x04034b50);
 assert.equal(zip.readUInt32LE(14),0xbe6eb75b);
 assert.equal(zip.readUInt32LE(18),Buffer.byteLength(body));
 assert.equal(zip.readUInt32LE(end),0x06054b50);
 assert.equal(zip.readUInt16LE(end+10),1);
 const dir=zip.readUInt32LE(end+16);
 assert.equal(zip.readUInt32LE(dir),0x02014b50);
 assert.equal(zip.subarray(30,30+filename.length).toString(),filename);
 assert.equal(zip.subarray(30+filename.length,dir).toString(),body);
 assert.equal(zip.subarray(dir+46,end).toString(),filename);
 assert.throws(()=>dalgomInstallZip('../file',body));
}
const source=fs.readFileSync(path.join(__dirname,'../web/widget-template.txt'),'utf8')
  .replace('__DALGOM_MOMENT__',()=>dalgomMoment.toString());
const Run=Object.getPrototypeOf(async function(){}).constructor;
let total=0;
const home='webapp://dalgom-ai-studio.onrender.com/';
const shortcut='shortcuts://run-shortcut?name=dalgom%20coffee';
async function run(style,size='medium',choice=null,offline=false,tap=false,time='2026-12-17T09:10',files={}){
  const isSale=style==='sales',scheduled=[],removed=[],words=[],requests=[],links=[];
  const methods={small:'Small',medium:'Medium',large:'Large',extraLargePortrait:'ExtraLargePortrait',extraLarge:'ExtraLarge',accessoryCircular:'AccessoryCircular',accessoryRectangular:'AccessoryRectangular',accessoryInline:'AccessoryInline'};
  const locked=size.startsWith('accessory');
  const cfg={style,previewSize:choice===null?'small':size,brief:style==='news'?{date:'2026-12-16',title:'Bản lưu',count:1}:null,
     sales:isSale?{date:'2026-12-16',revenue:'123đ',orders:'2 đơn'}:null,
     art:Array.from({length:style==='mini'?6:5},(_,i)=>({wide:'wide'+i,square:'square'+i,tall:'tall'+i}))};
  const picks=Array.isArray(choice)?[...choice]:[choice],alerts=[],clipboard=[];
  const pref='dalgom-open-v1-'+style+'.json';
  const target=()=>files[pref]==='"shortcut"'?shortcut:home;
  let presented='';
  class Row{
    addText(v){words.push(v);return {centerAlignText(){}}}
    addSpacer(){}setPadding(){}
  }
  for(const [family,method] of Object.entries(methods))Row.prototype['present'+method]=async()=>{presented=family};
  let output;
  const ctx={
    config:{widgetFamily:choice===null?size:null,runsInAccessoryWidget:locked&&choice===null,runsInApp:choice!==null||tap,runsInWidget:choice===null&&!tap},
    args:{queryParameters:tap?{bean:'1'}:{}},Date:class extends Date{static now(){return Date.parse(time+':00+07:00')}},
    FileManager:{local:()=>({joinPath:(d,f)=>f,documentsDirectory:()=>'',readString:f=>files[f],writeString:(f,v)=>files[f]=v})},
    Notification:class{static async removePending(list){removed.push(...list)}setWeeklyTrigger(...args){this.trigger=args}async schedule(){scheduled.push(this)}},
    Safari:{open(url){links.push(url)}},
    Request:class{constructor(url){requests.push(url)} async loadJSON(){if(offline)throw Error();return {version:1,date:'2026-12-17',title:'Bản mới',items:[{},{}]}}},
    Pasteboard:{copyString:s=>clipboard.push(s)},
    Alert:class{addAction(){}addCancelAction(){}async presentAlert(){alerts.push(this.title);return picks.shift()??-1}},
    ListWidget:Row,Font:{boldSystemFont:x=>x,mediumSystemFont:x=>x},Color:class{},Data:{fromBase64String:x=>x},Image:{fromData:x=>x},
    Script:{name:()=> 'dalgom coffee - chuoi',setWidget(w){output=w},complete(){}}
  };
  await new Run(...Object.keys(ctx),source.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg)))(...Object.values(ctx));
  total++;
  if(tap){
    assert.deepEqual(links,[target()]);
    assert.equal(scheduled.length,0);assert.equal(requests.length,0);
    return JSON.parse(files['dalgom-visits-v1.json']);
  }
  if(choice===0||Array.isArray(choice)&&choice[0]===1){
    assert.equal(scheduled.length+removed.length,0);
    return {links,alerts,clipboard,output};
  }
  if(style==='mini')assert.equal(output.url,'scriptable:///run/dalgom%20coffee%20-%20chuoi?openEditor=false&bean=1');
  else assert.equal(output.url,target());
  assert.equal(requests.length,style==='news'?1:0);
  assert.equal(words.includes('123đ'),isSale&&!locked);
  assert.equal(presented,choice!==null?size:'');
  assert(!output.url.startsWith('http'));
  if(locked){
    assert.equal(output.backgroundImage,undefined);
    assert.equal(words.length,size==='accessoryInline'?1:2);
    assert(!words.some(w=>/123đ|2 đơn|undefined|NaN/.test(w)));
  }
  assert.equal(scheduled.length,choice===2?7:0);
  assert.equal(removed.length,choice===2||choice===3?7:0);
  scheduled.forEach((n,i)=>{assert.deepEqual(n.trigger,[i+1,9,0,true]);assert.ok(!n.body.includes('123đ'));assert.equal(n.openURL,output.url)});
  if(style==='news'&&!locked){
    assert.match(words[size==='extraLargePortrait'?1:0],offline?/1 tin · 16\/12/:/2 tin/);
    if(size==='large')assert.ok(words.includes(offline?'Bản lưu':'Bản mới'));
  }
  assert.ok(output.refreshAfterDate.getTime()>ctx.Date.now());
  if(!locked)assert.ok(output.backgroundImage.startsWith(size==='extraLargePortrait'?'tall':['medium','extraLarge'].includes(size)?'wide':'square'));
  return {output,words};
}
(async()=>{
 for(const m of ['mini','news','sales']){
   for(const size of ['small','medium','large','extraLargePortrait','accessoryCircular','accessoryRectangular','accessoryInline','extraLarge']){
     for(const offline of [true,false])await run(m,size,null,offline);
     await run(m,size,-1);
     await run(m,size,null,false,false,undefined,{['dalgom-open-v1-'+m+'.json']:'"browser"'});
   }
   for(const choice of [-1,2,3])await run(m,'medium',choice,false);
   const prefs={'dalgom-visits-v1.json':'{"date":"2026-12-16","count":8}'};
   const visit=prefs['dalgom-visits-v1.json'];
   const settings=arr=>run(m,'medium',arr,false,false,undefined,prefs);
   assert.deepEqual((await settings(0)).links,[home]);
   assert.deepEqual((await settings([1,1,1])).clipboard,[home]);
   assert.deepEqual((await settings([1,1,-1])).links,[]);
   assert.deepEqual((await settings([1,1,0])).links,[shortcut]);
   assert.deepEqual((await settings(0)).links,[shortcut]);
   await settings(2);
   assert.deepEqual((await settings([1,2])).links,[]);
   prefs['dalgom-open-v1-'+m+'.json']='"browser"';
   assert.deepEqual((await settings(0)).links,[home]);
   assert.deepEqual((await settings([1,0])).links,[home]);
   assert.equal(prefs['dalgom-visits-v1.json'],visit);
   prefs['dalgom-open-v1-'+m+'.json']='"https://untrusted.example/"';
   assert.deepEqual((await settings(0)).links,[home]);
   if(m==='mini'){
     assert.equal((await run('mini','medium',null,false,true,undefined,prefs)).count,9);
     await settings([1,1,0]);
     assert.equal((await run('mini','medium',null,false,true,undefined,prefs)).count,9);
   }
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
