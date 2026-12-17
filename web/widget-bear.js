// One clock and copy table shared by the gallery and the exported iOS widget.
// Keep this function self-contained. Its source travels inside the .scriptable file.
function dalgomMoment(style,ms,report,sales,visits,offline) {
  const dayMs=86400000,local=new Date(ms+7*3600000),day=local.toISOString().slice(0,10);
  const hour=local.getUTCHours(),start=Date.parse(day+'T00:00:00+07:00');
  const edges=[5,9,12,17,22],i=edges.findIndex(h=>hour<h);
  const phase=i<=0?4:i-1;
  let next=start+(i<0?dayMs+5*3600000:edges[i]*3600000);
  const stamp=d=>d.slice(8,10)+'/'+d.slice(5,7);
  const yesterday=new Date(+local-dayMs).toISOString().slice(0,10);
  const checked=!!visits&&visits.date===day;
  const count=visits&&(checked||visits.date===yesterday)&&Number.isSafeInteger(visits.count)&&visits.count>0?visits.count:0;
  const special=checked&&[3,7,14,30,60,100,180,365].includes(count);
  let title,message,detail='';
  if(style==='mini'){
    title='🔥 '+count+' ngày';
    message=(checked?
      ['Tỉnh cả ngủ luôn!','Hôm nay có đôi rồi!','Thưởng miếng matcha nha!','Hết dỗi rồi đó.','Ngủ ngon, mai gặp nha.']:
      ['Tui dậy rồi… còn bạn?','Chạm một cái cho tỉnh!','Matcha hông, tui mời!','Bạn quên tui hả?','Chạm khẽ thôi…'])[phase];
    if(!checked&&count&&hour>=17)message=phase===4?'Suỵt… giữ chuỗi nha!':'Chuỗi mình sắp nguội…';
    if(special)message='Khao tui một ly đi!';
    if(hour>=22)next=start+dayMs;
  }else if(style==='news'){
    const has=!!report&&report.date<=day&&report.count>0,fresh=has&&report.date===day;
    title=has?report.count+' tin':'09:00';
    message=['9h mình hóng nha!','Soi ra gì rồi nè!','Món nào đang hot ta?','Đọc chung với tui đi!','Mai hóng tiếp nha.'][phase];
    if(has){
      if(offline||!fresh){title+= ' · '+stamp(report.date);if(offline)message='Tui giữ bản cũ đây!';else if(hour>=9)message=['','Tin mới chưa về…','Đọc lại cùng tui hông?','Còn tin này nè!','Để mai hóng tiếp.'][phase]}
      detail=report.title||'';
    }else message='Hẹn bạn lúc 9h nhé!';
    if(offline||(!fresh&&hour>=9))next=Math.min(next,ms+30*60000);
    if(hour>=22)next=Math.min(next,start+dayMs);
  }else{
    title=sales?sales.revenue:'••• ••• đ';
    message=sales?stamp(sales.date)+' · '+(sales.orders||'Đã chốt'):['Dậy đếm xu nào!','Két của tui đó!','Bán được mấy ly ta?','Cùng chốt sổ nha!','Đếm xu trong mơ…'][phase];
    detail=sales&&sales.compare||'';
  }
  const mini=style==='mini',news=style==='news';
  if(mini){
    const milestone=[3,7,14,30,60,100,180,365].find(n=>count<n);
    detail=special?'♥ Đã chạm mốc '+count+' ngày':milestone?'Còn '+(milestone-count)+' ngày tới mốc '+milestone+' ♥':'♥ Giữ nhịp mỗi ngày';
  }
  const heading=mini?'Gấu giữ chuỗi':news?'Gấu hóng tin':'Gấu thủ quỹ';
  // No sales amounts, order counts or comparison data on the Lock Screen.
  const lock=mini?{top:String(count),unit:'ngày',title:count+' ngày',line:checked?'Đã điểm danh':'Chạm để giữ chuỗi'}:
    news?{top:title.split(' ')[0],unit:title==='09:00'?'hẹn Gấu':'tin',title:heading,line:title==='09:00'?'Hẹn bạn lúc 9h':title}:
    {top:'🐻',unit:'Sổ quán',title:heading,line:'Mở sổ bán hàng'};
  lock.inline=mini?'🐻 '+lock.title+' · '+(checked?'Đã ghé':'Giữ chuỗi'):news?'🐻 '+lock.line:'🐻 Mở sổ quán';
  return {phase,day,yesterday,count,checked,special,title,message,detail,next,lock,heading,date:stamp(day)};
}

// Original vector character. Live SVG in the browser. Each exported pose is self-contained.
function dalgomBearScene(style,phase,square=false,live=false,celebrate=false){
  const news=style==='news',cash=style==='sales',night=phase===4,tea=phase===2;
  const moods={mini:['doze','wink','sip','pout','sleep'],news:['read','spy','wow','read','sleep'],sales:['doze','wow','wink','pout','sleep']};
  const mood=celebrate?'joy':moods[style][phase];
  const palettes={
    mini:[['#027d99','#00bec2','#a2f4e3'],['#04889e','#0bc9bf','#bcffca'],['#187b59','#63c65f','#f1fe91'],['#c44637','#ff7950','#ffce86'],['#39327f','#7061c8','#e2a8ff']],
    news:[['#ab335f','#fb7399','#ffcab0'],['#a93062','#f95184','#ffce92'],['#8241af','#de6abb','#ffbdc1'],['#ab3156','#ff6f6b','#ffd192'],['#4d2776','#a858a1','#ffb6bb']],
    sales:[['#995200','#f1a725','#ffed84'],['#a94c0c','#ff9932','#ffed7b'],['#056770','#1cb2a3','#d8f77c'],['#ab4907','#ff862c','#ffdf6f'],['#162e61','#236398','#65d6cb']]
  };
  const colors=palettes[style][phase];
  const tall=square==='tall',box=tall?'96 -84 168 252':square?'96 0 168 168':'0 0 360 168';
  const dark='#48221b',fur='url(#fur)',cream='#ffe3b6',ink='#371711';
  const g=(t,c,attr='')=>`<g transform="${t}" ${attr}>${c}</g>`;
  const path=(d,f='none',s='none',w=2.65,other='')=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" ${other}/>`;
  const oval=(x,y,rx,ry,f,s='none',w=2.7,more='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${w}" ${more}/>`;
  const spot=(x,y,r,f)=>oval(x,y,r,r,f);
  const line=(d,w=2.7,c=dark)=>path(d,'none',c,w);
  const at=(x,y,a,k,items,extra='')=>g(`translate(${x} ${y}) rotate(${a}) scale(${k})`,items,extra);
  const star=(x,y,k=1,c='#fff8c3')=>at(x,y,0,k,path('M0 -10 Q1.7 -1 8 0 Q1 2 0 10 Q-2 2 -8 0 Q-1 -2 0 -10Z',c));
  const heart=(x,y,k,a=0)=>at(x,y,a,k,path('M0 9 C-2 7 -15 -1 -8 -7 Q-4 -10 0 -5 Q4 -10 8 -7 C15 -1 2 7 0 9Z','#ff5970','#9d2c41',1.6)+line('M-6 -3q0 -2 2 -2',1.7,'#fff'));
  const bean=(x,y,a,k)=>at(x,y,a,k,oval(0,0,7,10,'#965032','#652f21',2)+line('M0 -9C7 -3 -6 2 0 9',1.7,'#ffbd77')+line('M-4 -4l1 -2',1.6,'#ed9c63'));
  const coin=(x,y,a,k)=>at(x,y,a,k,oval(0,2,15,15,'#e5791c','#773710',2.1)+oval(0,0,15,15,'#ffe366','#80350f',2.2)+oval(0,0,11,11,'#ffbc2e','#ee8d18',1.5)+path('M0 -8L2 -3L8 -2L4 2L5 7L0 5L-5 7L-4 2L-8 -2L-2 -3Z','#fff7ab')+line('M-11 -6Q-8 -11 -4 -11.5',2.6,'#fffbd3'));
  const steam=line('M-7 0C-15 -8 -1 -11 -9 -20M3 -3C-3 -9 8 -11 4 -16',3,'#ffffffd9');
  const z=(x,y,k)=>at(x,y,-13,k,line('M-5 -6H5L-5 6H5',3.2,'#fff8db'));
  const paw=(x,y,a,k=1)=>at(x,y,a,k,oval(0,0,12.7,14,fur,dark,2.5)+line('M-7 -9l1 3m5 -5l.4 3',1.8,'#894527'));
  const wake=`<g class="spark">${star(73,83,.88)}${star(288,61,.66)}${star(319,120,.66)}${star(41,134,.43)}${star(67,44,.45)}${star(252,73,.5)}</g>`;
  const floaty=night?
    path('M62 51C25 74 79 116 94 73C77 84 53 75 62 51Z','#ffe89a')+z(252,95,.87)+z(269,75,1.05)+z(294,55,1.29):
    mood==='joy'?heart(89,87,1.25,-22)+heart(268,102,1.6,22)+heart(298,70,.8,14):
    cash?coin(82,116,-21,.68)+coin(292,92,22,.9)+coin(241,78,9,.49):
    news?line('M93 86l-12 -9m19 1l-4 -13M263 113l14 -5m-8 15h12',4,'#fff6d5')+heart(302,91,.87,17):
    mood==='pout'?line('M75 111l-12 -5m18 -5l-8 -11M287 115l15 -7m-20 -4l8 -13',4,'#fff5db'):
    mood==='wink'?heart(87,111,1.4,-14)+heart(281,82,1.02,19)+heart(301,110,.62,15):
    tea?path('M67 122 Q60 100 88 95 Q90 117 67 122M259 90Q261 71 281 73Q279 90 259 90','#b5ed63','#46743c',2)+line('M67 122l14 -17M259 90l14 -11',2,'#46743c'):
    bean(81,114,-29,.98)+bean(272,79,35,.8)+bean(304,123,-19,.58);
  const ears=[-1,1].map(d=>at(d*48,-30,0,1,oval(0,0,18.5,18.7,fur,dark,3)+oval(d,1,10,10,'#874022')+oval(d,3,8.8,7.5,'#ee966c')+line('M-10 -9Q-7 -13 -2 -13',2.8,'#fbb582'))).join('');
  const scalp=path('M-67 5C-67 -27 -45 -43 0 -43S67 -27 67 5 C72 33 52 46 0 46S-72 33 -67 5Z',fur,dark,3.1)+
      path('M-64 10Q-51 39 1 39 Q53 39 65 9 C67 34 44 44 0 44S-67 34 -64 10','#ad562e')+
      line('M-37 -33Q-24 -39 -5 -39',3.6,'#ffbc82')+line('M2 -39l4 .2',3.4,'#ffbc82');
  const cheek=d=>g(`translate(${d*48} 15)`,oval(0,0,10,5.2,'#f08467')+line('M-4 1l2 -3M2 1l2 -3',1.5,'#ffc59f'));
  function eye(side){
    const flip=side<0?'scale(-1 1)':'';
    const t=`translate(${side*27} 1) ${flip}`;
    let lid='',brow='';
    const normal=oval(0,0,6.5,8.5,ink)+spot(-1.8*side,-3,2,'#fff');
    if(mood==='sleep'||mood==='sip'||mood==='joy'||(mood==='wink'&&side===1)){
      lid=line(mood==='sleep'?'M-9 1 Q0 10 9 0':mood==='wink'?'M7 -5L-6 1L8 5':'M-9 3Q0 -10 9 3',4.2,ink);
      brow=line('M-4 -14q5 -4 11 -1',3.5);
    }else if(mood==='doze'||mood==='pout'){
      const angry=mood==='pout';
      lid=path(angry?'M-13 0Q0 -5 12 -2C12 14 -11 13 -13 0Z':'M-12 2Q0 0 12 2C10 14 -10 13 -12 2Z','#fff7da',ink,2.4)+
          oval(-3,angry?2.6:5.2,5.5,angry?6:4.6,ink)+spot(-4,angry?1:4,1.3,'white');
      brow=line(angry?'M-14 -7Q-5 -7 10 -18':'M-9 -13Q0 -8 9 -9',5.7,ink);
    }else if(mood==='wow'){
      lid=oval(0,0,12,14,'#4d2120',ink,2.4)+oval(0,6,8,5,'#9d522b')+star(0,-3,.84,'#fff7b3')+spot(6,5,2,'white');
      brow=line('M-7 -19q6 -6 13 -3',4.1);
    }else{
      lid=normal;
      brow=line(mood==='spy'||mood==='read'?'M-11 -12L8 -19':'M-6 -12q6 -2 11 -8',4.6,ink);
    }
    return g(t,brow+g('',lid,'class="blink"'));
  }
  const mouth=mood==='doze'||mood==='wow'||mood==='spy'?oval(0,25,4.6,5.3,ink)+oval(0,27,2.8,2,'#f6847b'):
    mood==='pout'?line('M0 17V24M-6 24h12',2.8,ink):
    mood==='sip'?oval(0,23,3,2.9,ink):
    mood==='sleep'?line('M0 17v4m-6 0q3 4 6 0q3 4 6 0',2.4,ink):
    path('M-8 21Q0 25 8 21Q6 32 0 32Q-6 32 -8 21',ink,ink,1.6)+oval(0,28,4.2,2.55,'#ff8e87')+line('M0 17v5',2,ink);
  const muzzle=oval(0,19,20,15,'#ffdfb7')+path('M-7 12C-7 7 7 7 7 12Q6 17 0 18Q-6 17 -7 12',ink)+line('M-3 11h2',1.6,'#ae7560')+mouth;
  const specs=oval(-27,2,20.5,19.8,'#fff6df20','#44202b',3.6)+oval(27,2,20.5,19.8,'#fff6df20','#44202b',3.6)+line('M-6 1Q0 -4 6 1 M-48 -2L-58 -7M48 -2L58 -7',3.4)+line('M-41 -3l6 -6 M13 -3l6 -6',2.6,'#fff8dc');
  const cap=path('M-42 -29C-40 -55 27 -65 53 -45Q69 -32 82 -9Q64 -22 39 -22Z','#8181ed',dark,2.7)+
    path('M-43 -34Q-21 -53 38 -44Q49 -44 46 -29Q45 -24 34 -28Q-9 -39 -37 -21Q-47 -17 -43 -34Z','#fff8e3',dark,2.6)+oval(82,-8,11,11,'#fff6d3',dark,2.6)+star(55,-35,.6);
  const face=ears+scalp+cheek(-1)+cheek(1)+eye(-1)+eye(1)+muzzle+(mood==='read'?specs:'')+(night?cap:'');
  let [x,y,angle,k]=({doze:[168,124,-9,1.06],wink:[174,120,-8,1.03],sip:[167,119,-5,1.04],pout:[180,130,0,1.27],sleep:[172,133,9,1.08],spy:[167,121,-8,1.09],read:[180,120,6,1.07],wow:[180,121,-4,1.08],joy:[180,121,-8,1.02]})[mood];
  const beverage=at(0,0,0,1,tea?
    line('M-8 -1L-31 -9',4,'#f8ffdb')+path('M-17 -4L-14 27H14L17 -4Z','#e9ffcb',dark,2.6)+path('M-15 -1H15L14 15Q7 11 1 17T-13 13Z','#70ad37')+path('M-19 -6Q-19 -9 -16 -9H16Q19 -9 19 -6V-2H-19Z','#fbffe6',dark,2.5)+heart(0,11,.6):
    oval(22,8,11,10,'none',dark,7)+oval(22,8,11,10,'none','#fff2cc',2.7)+path('M-21 -3 Q-21 23 -9 25H10Q21 22 21 -3Z','#fff6de',dark,2.6)+oval(0,-3,21,5.5,'#ffe6c6',dark,2.6)+oval(0,-2,17,3.3,'#8f4220')+heart(0,13,.68));
  const glass=g('translate(200 122) rotate(-6)',line('M19 19L42 47',13,ink)+line('M20 19L41 46',7,'#6f4953')+oval(0,0,27,27,'#c0f4ff',dark,3.4)+oval(0,0,23,23,'#ffe09f','#fff',2)+oval(-3,0,13,16,ink)+spot(-7,-5,4,'white')+spot(1,5,2,'#fff9cc')+line('M7 -16Q15 -14 18 -5',3.1,'#fff'));
  const paper=at(178,149,-5,1,path('M-46 -7L-2 -3L43 -9L47 30H-49Z','#fff7dc',dark,2.3)+line('M0 -2V23',1.8,'#dfb991')+path('M-37 0L-14 2V15H-37','#ef7560')+line('M10 3L33 0M10 10L34 7M10 17L30 15',3.4,'#956057')+star(-25,8,.7));
  let prop='';
  if(night){
    prop=path('M50 174Q90 143 144 160T225 157Q281 131 313 180Z',news?'#ff94ac':cash?'#4cb9ba':'#aca0ff',dark,2.9)+
      paw(123,158,-15,.88)+paw(214,161,19,.88)+star(238,163,.55)+star(84,161,.5)+(cash?coin(246,148,21,.8):news?line('M85 147h16',3,'#ffdbbc'):'');
  }else if(mood==='joy'){
    prop=heart(179,154,2,-7)+paw(153,155,-18,.95)+paw(203,153,12,.95);
  }else if(cash){
    prop=coin(171,163,-12,1.7)+paw(140,158,-26,1)+paw(201,158,28,1)+coin(244,147,14,.82);
  }else if(mood==='spy'){
    prop=glass+paw(233,157,-24,1.12);
  }else if(news){
    prop=paper+paw(134,157,-12,.9)+paw(225,150,24,.93);
  }else if(mood==='pout'){
    prop=path('M0 158H360V180H0Z','#ffcc8e','#823c25',2.6)+paw(120,155,-27,1.1)+paw(240,155,25,1.1)+
     g('translate(260 86)',line('M-7 -9q-2 8 -10 8 M-7 -2q-1 8 -8 9 M-1 -10q0 6 7 6 M-1 0q1 6 6 7',3.8,'#fff0cc'));
  }else{
    prop=at(202,148,-6,1,beverage)+paw(177,157,-9,.93)+paw(228,156,19,.92)+(tea?'':g('translate(220 133)',steam,'class="steam"'));
  }
  const css=live?`<style>@media(prefers-reduced-motion:no-preference){
   .alive{transform-origin:180px 170px;animation:breath 3s ease-in-out infinite}
   .spark{animation:bright 2.4s ease-in-out infinite}
   .blink{animation:blink 5s ease-in-out infinite}
   .steam{animation:wisp 2.9s ease-in-out infinite}
   .float{animation:drift 3.2s ease-in-out infinite}
   @keyframes breath{50%{transform:scale(1.007,.978)}}
   @keyframes bright{50%{opacity:.53}}
   @keyframes blink{0%,57%,61%,100%{transform:scaleY(1)}59%{transform:scaleY(.12)}}
   @keyframes drift{50%{transform:translateY(-3px)}}
   @keyframes wisp{0%,100%{opacity:.5}50%{opacity:1;transform:translate(220px,129px)}}
  }</style>`:'';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${tall?560:square?640:900}" height="${tall?840:square?640:420}" stroke-linejoin="round" stroke-linecap="round">
  ${css}<defs>
   <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset=".68" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/></linearGradient>
   <linearGradient id="shade" x1="0" x2="0" y2="1"><stop stop-color="#351021" stop-opacity=".04"/><stop offset=".54" stop-color="#351021" stop-opacity=".2"/><stop offset="1" stop-color="#351021" stop-opacity="0"/></linearGradient>
   <linearGradient id="fur" x1="0" y1="0" x2=".15" y2="1"><stop stop-color="#e79b5d"/><stop offset=".48" stop-color="#c57a41"/><stop offset="1" stop-color="#bb6033"/></linearGradient>
  </defs>
  <rect y="${tall?-84:0}" width="360" height="${tall?252:168}" fill="url(#sky)"/><rect y="${tall?-84:0}" width="360" height="${tall?178:94}" fill="url(#shade)"/>
  <g fill="#fff" opacity=".22">${[[23,90,3],[18,155,7],[341,69,2],[304,154,3],[46,47,1.7],[286,33,1.6],[117,82,1.4],[324,91,2.3],[246,62,1.5],[69,145,2.3]].map(a=>spot(...a,'white')).join('')}</g>
  ${wake}<g class="float">${floaty}</g>
  <g class="alive">${at(x,y,angle,k,face)}</g>${prop}
  </svg>`;
}
if(typeof module!=='undefined'&&module.exports)module.exports={dalgomMoment,dalgomBearScene};
