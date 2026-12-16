// Exercise the generated Scriptable code without an iOS connection or private data.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../web/widget-template.txt'),'utf8');
const Run=Object.getPrototypeOf(async function(){}).constructor;
async function render(style,size,choice,offline){
  const isSale=style==='sales',scheduled=[],removed=[],words=[],requests=[];
  const cfg={style,icon:"icon",brief:isSale?null:{date:'2020-01-01',title:'Bản lưu',count:1},sales:isSale?{date:'2020-01-02',revenue:'123đ',orders:'2 đơn'}:null};
  class Row{addText(v){words.push(v);return {}}addImage(){return {}}addStack(){return new Row()}
    centerAlignContent(){}layoutVertically(){}addSpacer(){}setPadding(){}async presentSmall(){}async presentMedium(){}}
  let output;
  const ctx={
    config:{widgetFamily:size,runsInApp:choice!==null,runsInWidget:choice===null},
    FileManager:{local:()=>({joinPath:()=>'',documentsDirectory:()=>'',fileExists:()=>false,writeString(){}})},
    Notification:class{static async removePending(list){removed.push(...list)}setWeeklyTrigger(...args){this.trigger=args}async schedule(){scheduled.push(this)}},
    Request:class{constructor(url){requests.push(url)} async loadJSON(){if(offline)throw Error();return {version:1,date:'2020-01-02',title:'Bản mới',items:[{},{}]}}},
    Alert:class{addAction(){}addCancelAction(){}async presentAlert(){return choice}},
    ListWidget:Row,Font:{boldSystemFont:size=>size,systemFont:size=>size},Color:class{},Size:class{},Data:{fromBase64String:()=>null},Image:{fromData:()=>null},
    Script:{setWidget(w){output=w},complete(){}}
  };
  await new Run(...Object.keys(ctx),source.replace('__DALGOM_WIDGET_CONFIG__',()=>JSON.stringify(cfg)))(...Object.values(ctx));
  assert.ok(words.includes('dalgom coffee'));
  assert.equal(output.url.split('#')[1],isSale?'doanh-so':'ban-tin');
  assert.equal(requests.length,isSale?0:1);
  assert.equal(words.includes('123đ'),isSale);
  assert.equal(scheduled.length,choice===0?7:0);
  assert.equal(removed.length,choice===0||choice===1?7:0);
  scheduled.forEach((n,i)=>{assert.deepEqual(n.trigger,[i+1,9,0,true]);assert.ok(!n.body.includes('123đ'))});
  if(style==='news')assert.ok(words.includes(offline?'Bản lưu':'Bản mới'));
}
(async()=>{
 for(const m of ['mini','news','sales'])for(const size of ['small','medium','large'])for(const offline of [true,false])await render(m,size,null,offline);
 for(const choice of [-1,0,1])await render('mini',undefined,choice,false);
 console.log('21 widget scenarios passed');
})().catch(e=>{console.error(e);process.exit(1)});
