// The reader, brewing guide and price editor use this same recipe projection.
(function(global) {
  'use strict';
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d').trim();
  const amount = n => +n.toFixed(5);
  const positive = n => Number.isFinite(n) && n > 0;
  const validShots=n=>positive(n)&&n<=12;
  const measure=value=>{
    const text=String(value??'').trim().replace(',','.');
    if(!/^(?:\d+(?:\.\d{0,5})?|\.\d{1,5})$/.test(text))return null;
    const n=Number(text);
    return Number.isFinite(n)?n:null;
  };
  const aliases = {
    '2 qua cam':'Cam','nc dua':'Nước dừa','sua':'Sữa tươi','suc sua':'Sữa tươi','sdac':'Sữa đặc',
    'zig lun':'Rich lùn','zig':'Rich lùn','whisping':'Whipping','whinping':'Whipping','whip':'Whipping',
    'duong':'Nước đường','cacao':'Bột cacao','kem chesee':'Kem cheese','bot kem chesee':'Bột kem cheese',
    'la nep':'Siro lá dứa','la nep tuy vao bo':'Siro lá dứa','soda':'7Up','tra':'Trà nhài',
    'cot dua':'Bột foam dừa','bot cacao':'Bột cacao','chanh vang':'Chanh vàng','chuky luu':'Chunky lựu','pack dau':'Dâu','da':'Đá viên'
  };
  const free = n => /^(da vien|da|nuoc|nuoc nong|nuoc loc|nuoc danh matcha.*|nuoc hoa cacao)$/.test(fold(n));
  const batch = {'Kem cheese':'recipe-25','Trà nhài':'recipe-32','Sốt Milo':'recipe-24'};
  function parse(text) {
    const m = text.match(/^(.+?):\s*(\d+(?:[.,]\d+)?)\s*(\S.*)$/);
    if (!m) return {name:text,qty:null,unit:'g'};
    const key=fold(m[1]), unit=m[3].trim().toLowerCase();
    let name=Object.hasOwn(aliases,key)?aliases[key]:m[1].replace(/^syrup /i,'Siro ').trim();
    if (key==='tra nhai' && unit==='gói') name='Túi trà ô long lài';
    return {name:name.charAt(0).toUpperCase()+name.slice(1),qty:Number(m[2].replace(',','.')),unit:key==='pack dau'?'gói':unit};
  }
  function rows(recipe) {
    return recipe.ingredients.filter(t=>recipe.category!=='Cà phê'||!/^(hat ca phe|bot ca phe|espresso|cot ca phe|(?:\d+(?:[.,]\d+)? )?shot (cf|ca phe))\b/.test(fold(t))).map(parse);
  }
  const line = r => validNumber(r.qty)?r.name+': '+r.qty+' '+r.unit:r.name;
  function normalize(recipe,options={}) {
    const ingredients=rows(recipe).map(line);
    let shots=0;
    if (recipe.category==='Cà phê') {
      shots=validShots(recipe.shots)?recipe.shots:(['recipe-11','recipe-12'].includes(recipe.id)?2:1);
      ingredients.unshift('Hạt cà phê ('+String(amount(shots)).replace('.',',')+' shot): '+amount(shots*(options.bean||10))+' g',
                           'Espresso chiết: '+amount(shots*(options.brew||25))+' g');
    }
    return {...recipe,ingredients,shots,coffee_shots:shots};
  }
  const gram = u => u==='g'||u==='ml';
  const validNumber = n => n!=null && Number.isFinite(n) && n>=0;
  function rate(p) {
    if (!p || !positive(p.size)||!positive(p.price)) return null;
    const a=p.price/p.size;
    if (p.price2==null && p.size2==null) return a;
    return positive(p.price2)&&positive(p.size2)?(a+p.price2/p.size2)/2:null;
  }
  // Use unrounded raw cost for all intermediate batches. Only the final cup
  // gets a reserve, a rounding adjustment and (if applicable) packaging.
  function calculate(recipe, state, trail=[]) {
    const {options:o,prices,recipes,sales}=state;
    const r=normalize(recipe,o), prep=r.category==='Sơ chế';
    const list=rows(r);
    if(r.shots) list.unshift({name:'Hạt cà phê',qty:amount(r.shots*o.bean),unit:'g'});
    function value(row) {
      const {name,qty,unit}=row;
      const fail=issue=>({...row,cost:null,issue});
      if(qty===0) return {...row,cost:0,detail:'Tạm bỏ khi thử'};
      if(!positive(qty)) return fail('Thiếu lượng');
      if(free(name)) return {...row,cost:0,detail:'Bỏ qua'};
      if(Object.hasOwn(batch,name)) {
        const id=batch[name], child=recipes[id];
        if(!child||trail.includes(id)||r.id===id) return fail('Kiểm tra mẻ');
        if(!positive(child.yield)||!gram(unit)) return fail('Cần lượng thành phẩm');
        const result=calculate(child,state,trail.concat(r.id));
        if(result.raw==null) return fail('Kiểm tra '+child.title);
        return {...row,cost:result.raw*qty/child.yield,estimate:result.estimate,detail:'Theo mẻ '+child.title};
      }
      const sugar=name==='Nước đường', key=sugar?'Đường trắng':name;
      const p=Object.hasOwn(prices,key)?prices[key]:null, price=rate(p);
      if(price==null) return fail('Thiếu giá');
      let multiple=1;
      if(p.unit!==unit && !(gram(unit)&&gram(p.unit))) {
        if(gram(p.unit)&&unit===p.piece&&positive(p.weight)) multiple=p.weight;
        else return fail('Cần đổi '+unit+' ra '+p.unit);
      }
      const per=price*multiple/(sugar?2:1);
      return {...row,cost:per*qty,estimate:p.estimate,per,detail:sugar?'Đường và nước 1:1':multiple!==1?multiple+' '+p.unit+'/'+unit:''};
    }
    const parts=list.map(value), missing=parts.filter(x=>x.issue);
    const subtotal=parts.reduce((s,x)=>s+(x.cost||0),0);
    const raw=missing.length||!parts.length?null:subtotal;
    const estimate=parts.some(x=>x.estimate);
    const sale=positive(sales[r.id])?sales[r.id]:null;
    const shop=prep||raw==null?null:Math.ceil((raw*(1+o.reserve/100)-1e-7)/100)*100;
    const take=shop==null?null:shop+o.cup;
    const gross=sale==null?null:sale+o.extra;
    const net=gross==null?null:Math.round(gross*(1-o.grab/100));
    const margin=shop==null||sale==null?null:sale-shop;
    return {r,prep,parts,missing,estimate,subtotal,raw,shop,take,sale,gross,net,margin,
      grabMargin:net==null||take==null?null:net-take,ratio:margin==null?null:shop/sale*100};
  }
  // The denominator is the amount received after channel fees.
  function channelTotals(x, channel) {
    const grab=channel==='grab';
    const cost=channel==='shop'?x.shop:x.take;
    const received=grab?x.net:x.sale;
    const left=received==null||cost==null?null:received-cost;
    const percent=positive(received)&&cost!=null?100*cost/received:null;
    return {cost,received,left,percent};
  }
  function leadingPart(x) {
    if(!positive(x.raw))return null;
    const top=x.parts.reduce((a,b)=>b.cost>a.cost?b:a);
    return {...top,share:100*top.cost/x.raw};
  }
  const api={validShots,measure,channelTotals,leadingPart,parse,normalize,rows,line,free,batch,rate,calculate,fold,positive,validNumber};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else global.dalgomCostCore=api;
})(globalThis);
