(() => {
  'use strict';
  const core=window.dalgomCostCore;
  const {fold,positive,validNumber,calculate,rate}=core;
  const key='dalgom-house-recipes-v1', settings='dalgom-cost-v1';
  const store=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(n,d=0)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:d});
  const cash=n=>n==null?'—':fmt(n)+'đ';
  const ratio=n=>n==null?'—':fmt(n,1)+'%';
  const field=(label,name,value,other='')=>`<label>${esc(label)}<input type="number" min="0" step="any" inputmode="decimal" name="${name}" value="${esc(value)}" placeholder="Chưa nhập" ${other}></label>`;
  const units=['g','ml','gói','lát','cái','quả','phần'];
  const opts=(values,value)=>[...new Set([...values,value])].map(s=>`<option${value===s?' selected':''}>${esc(s)}</option>`).join('');
  const decimalText=n=>n==null?'':String(+n.toFixed(5)).replace('.',',');
  const num=el=>el.type==='text'?core.measure(el.value):el.value===''?null:el.valueAsNumber;
  const goodName=s=>typeof s==='string' && s.trim() && s.length<=120 && !/[:\n<>]/.test(s) && !Object.hasOwn(Object.prototype,s);
  const describe={bean:'Hạt mỗi shot (g)',brew:'Chiết mỗi shot (g)',reserve:'Dự phòng (%)',cup:'Bao bì (đ)',extra:'Cộng giá Grab (đ)',grab:'Phí Grab (%)'};
  const validOptions=o=>Object.keys(describe).every(k=>validNumber(o[k]))&&o.grab<=100&&o.reserve<=100&&positive(o.bean)&&positive(o.brew);
  const cleanPrice=p=>p&&units.includes(p.unit)&&positive(p.size)&&
    (p.price==null||positive(rate(p)))&&(!p.piece||units.includes(p.piece))&&(p.weight==null||positive(p.weight));

  window.dalgomCreateCosts=function(house,complete){
    let seed,loadTask,dirty=false,version=0;
    const byId=Object.fromEntries(house.items.map(r=>[r.id,r]));
    const readOptions=()=>({...seed?.options,...store(settings).options});
    window.dalgomMenuPrice=name=>{
      const r=house.items.find(x=>x.menuName===name);
      if(r) return store(key)[r.id]?.sale;
    };
    function leave(){
      if(dirty&&!confirm('Bỏ các thay đổi chưa lưu?')) return false;
      dirty=false;version++;return true;
    }
    const leaveTrial=()=>{dirty=false;version++};
    function write(k,data) {
      try{localStorage.setItem(k,JSON.stringify(data))}
      catch{alert('Trình duyệt chưa lưu được. Kiểm tra dung lượng và quyền lưu dữ liệu.');return false}
      dirty=false;
      window.dalgomRefreshHouse?.();
      window.dispatchEvent(new Event('dalgom-recipes-changed'));
      return true;
    }
    function read() {
      const local=store(settings), edits=store(key),options=readOptions();
      const prices={...seed.prices,...local.prices},sales={...seed.sales},recipes={};
      for(const item of house.items){
        const r=complete({...item,...edits[item.id]},options);
        recipes[item.id]=r;
        if(r.sale!=null) sales[item.id]=r.sale;
        for(const row of core.rows(r)){
          const n=row.name;
          if (goodName(n)&&!core.free(n)&&!Object.hasOwn(core.batch,n)&&n!=='Nước đường'&&!Object.hasOwn(prices,n))
            prices[n]={price:null,size:1,unit:row.unit,source:'Từ công thức'};
        }
      }
      return {prices,sales,recipes,options};
    }
    async function load() {
      const [data,menu]=await Promise.all(['/api/recipes/prices','/api/shop/menu'].map(async url=>{
        const response=await fetch(url,{cache:'no-store'});
        if(response.status===401)throw Error('Phiên đã hết hạn. Tải lại trang để đăng nhập.');
        if(!response.ok)throw Error('Chưa tải được giá nhập hoặc menu. Hãy thử lại.');
        return response.json();
      }));
      const items=menu.groups.flatMap(g=>g.items);
      for(const r of house.items){
        const price=items.find(i=>i.name===r.menuName)?.price;
        if(price)data.sales[r.id]=price;
      }
      seed=data;
    }
    async function mount(host,initial,onBackToRecipe){
      const token=++version;
      host.innerHTML='<div class="cost-app" aria-busy="true">Đang đối chiếu giá nhập và menu…</div>';
      const root=host.firstChild;
      try{await (loadTask??=load())}
      catch(err){
        loadTask=null;
        root.innerHTML=`<p>${esc(err.message)}</p><button>Thử lại</button>`;
        root.querySelector('button').onclick=()=>mount(host,initial);return;
      }
      if(token!==version||!root.isConnected)return;
      root.removeAttribute('aria-busy');
      const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
      const top=()=>{host.closest('#recipe-reader').scrollTop=0};
      const bind=(s,fn)=>{$(s).onclick=fn};
      let group='Đang dùng',query='',pquery='',tab='menu',scroll=0;
      const go=fn=>{if(leave())fn()};
      const saveSettings=patch=>write(settings,{...store(settings),...patch});
      function view(name,flash=''){
        if(location.hash.startsWith('#cost/'))history.replaceState(null,'','#cost');
        tab=name;
        const tabs={menu:'Theo món',prices:'Giá nhập',options:'Quy đổi'};
        root.innerHTML=`<div class="c-tabs">${Object.entries(tabs).map(([k,t])=>`<button data-tab="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div>
          <div class="c-notice" role="status">${esc(flash)}</div><div data-canvas></div>
          <p class="c-muted">Lưu trên máy này · Sao lưu ở mục Quy đổi.</p>`;
        all('[data-tab]').forEach(b=>b.onclick=()=>go(()=>view(b.dataset.tab)));
        const area=$('[data-canvas]');
        if(tab==='menu')table(area);
        if(tab==='prices')inventory(area);
        if(tab==='options')options(area);
        top();
      }
      const channels={shop:'Tại quán',take:'Mang đi',grab:'Grab'};
      let channel='shop';
      const approximate=(x,v)=>x.estimate&&v!=='—'?'≈'+v:v;
      const channelBar=()=>`<div class="c-channel" role="group" aria-label="Kênh bán">${Object.entries(channels).map(([k,v])=>`<button type="button" data-channel="${k}" aria-pressed="${channel===k}">${v}</button>`).join('')}</div>`;
      function bindChannel(update){
        all('[data-channel]').forEach(b=>b.onclick=()=>{
          channel=b.dataset.channel;
          all('[data-channel]').forEach(a=>a.setAttribute('aria-pressed',String(a===b)));
          update();
        });
      }
      function table(area){
        const s=read(),o=s.options;
        const results=Object.values(s.recipes).map(r=>calculate(r,s));
        const active=x=>!['inactive','archived'].includes(x.r.status);
        const drinks=results.filter(x=>active(x)&&!x.prep);
        const needs=x=>!x.prep&&(x.raw==null||x.estimate||!x.sale);
        const filters=['Đang dùng',...house.categories,'Cần kiểm tra','Tạm ngưng'];
        area.innerHTML=`<div class="c-intro"><h2>Giá vốn theo món</h2>
          <p>Chọn món để xem định lượng và thử giá vốn. Bản thử không tự lưu.</p></div>
          <div class="c-search"><input type="search" aria-label="Tìm món hoặc nguyên liệu" placeholder="Tìm theo tên món hoặc nguyên liệu…" value="${esc(query)}"></div>
          <div class="rr-filters" role="group" aria-label="Lọc món">${filters.map((v,i)=>`<button type="button" data-filter="${i}">${esc(v)}</button>`).join('')}</div>
          <div class="c-summary">${channelBar()}<small data-match-count aria-live="polite"></small></div>
          <div data-focus></div><div class="c-grid" tabindex="0"></div>
          <details class="c-how"><summary>Cách tính và ký hiệu</summary>
          <p>≈ là tạm tính. Giá vốn gồm ${o.reserve}% dự phòng, làm tròn lên 100đ. Mang đi và Grab cộng ${cash(o.cup)} bao bì.</p>
          <p>Giá Grab cộng ${cash(o.extra)}. Thực nhận đã trừ phí ${o.grab}%. Tỷ lệ vốn = giá vốn / thực nhận. Còn lại = thực nhận trừ giá vốn, chưa trừ chi phí vận hành.</p></details>`;
        const list=$('.c-grid');
        function draw(){
          const filtered=results.filter(x=>{
            const r=x.r;
            if(!(group==='Tạm ngưng'?!active(x):active(x)&&(group==='Đang dùng'?!x.prep:group==='Cần kiểm tra'?needs(x):group===r.category)))return false;
            return fold([r.title,r.category,r.menuName,...r.ingredients].join(' ')).includes(fold(query.trim()));
          });
          all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(filters[b.dataset.filter]===group)));
          $('[data-match-count]').textContent=filtered.length+' / '+drinks.length+' món đang dùng';
          const isBatch=group==='Sơ chế';
          $('.c-channel').hidden=isBatch;
          const rows=filtered.map(x=>({x,...core.channelTotals(x,channel)}));
          const valid=rows.filter(a=>a.percent!=null);
          const urgent=rows.filter(a=>a.left<0).sort((a,b)=>a.left-b.left)[0];
          const high=urgent||valid.sort((a,b)=>b.percent-a.percent)[0];
          const focus=$('[data-focus]');
          if(high&&group!=='Tạm ngưng'&&(urgent||valid.length>1)){
            const {x,left,percent}=high;
            const cue=urgent?`Thiếu <strong>${approximate(x,cash(-left))}/ly</strong> để đủ vốn`:
              `Tỷ lệ vốn cao nhất · <strong>${approximate(x,ratio(percent))}</strong>`;
            focus.innerHTML=`<button class="c-inspect${urgent?' c-warn':''}" type="button"><span><b>${esc(x.r.title)}</b> · ${cue}</span><span aria-hidden="true">›</span></button>`;
            focus.firstChild.onclick=()=>{scroll=list.scrollTop;edit(x.r.id)};
          }else focus.replaceChildren();
          const grab=channel==='grab';
          const heads=`<th>Món</th><th class="c-wide">${grab?'Thực nhận':'Giá bán'}</th><th>Giá vốn</th><th class="c-wide">Tỷ lệ vốn</th><th>Còn lại/ly</th>`;
          list.innerHTML=!rows.length?'<p>Không tìm thấy món phù hợp.</p>':`<table aria-label="${isBatch?'Sơ chế':'Giá vốn '+channels[channel]}"><thead><tr>${isBatch?'<th>Mẻ</th><th>Thành phẩm</th><th>Giá vốn</th>':heads}</tr></thead>
          <tbody>${rows.map(({x,cost,received,left,percent})=>{
            const r=x.r;
            if(x.prep)return `<tr data-id="${r.id}"><td><button><b>${esc(r.title)}</b></button></td><td${isBatch?'':' colspan="2"'}>${r.yield?fmt(r.yield)+' '+(r.id==='recipe-32'?'ml':'g'):'Chưa cân'}</td><td class="c-main"${isBatch?'':' colspan="2"'}>${cash(x.raw)}</td></tr>`;
            const issue=x.missing.length?'Thiếu · '+x.missing[0].name:!x.sale?'Thiếu giá bán':x.estimate?'Tạm tính':'';
            const meta=[r.shots?decimalText(r.shots)+' shot · '+fmt(r.shots*o.bean,2)+' g':'',issue].filter(Boolean).join(' · ');
            const income=received==null?'Thiếu giá bán':(grab?'Nhận ':'Bán ')+cash(received);
            return `<tr data-id="${r.id}"><td><button><b>${esc(r.title)}</b>${meta?`<small class="c-wide">${esc(meta)}</small>`:''}
              <small class="c-narrow">${income}${r.shots?' · '+decimalText(r.shots)+' shot':''}</small></button></td>
              <td class="c-wide">${cash(received)}${grab&&x.gross!=null?`<small>Giá ${cash(x.gross)}</small>`:''}</td>
              <td class="c-main">${cost==null?'<span class="c-warn">Thiếu</span>':`<strong>${approximate(x,cash(cost))}</strong>`}
              <small class="c-narrow">${cost==null?esc(x.missing[0]?.name||'Định lượng'):ratio(percent)}</small></td>
              <td class="c-wide"><strong>${ratio(percent)}</strong></td>
              <td class="c-left${left<0?' c-warn':''}"><strong>${approximate(x,cash(left))}</strong></td></tr>`
          }).join('')}</tbody></table>`;
          all('tr[data-id]').forEach(b=>b.onclick=()=>{scroll=list.scrollTop;edit(b.dataset.id)});
        }
        $('.c-search input').oninput=e=>{query=e.target.value;draw();list.scrollTop=0};
        all('[data-filter]').forEach(b=>b.onclick=()=>{group=filters[b.dataset.filter];scroll=0;draw();list.scrollTop=0});
        bindChannel(draw);draw();list.scrollTop=scroll;
      }

      function edit(id){
        const s=read(),r=s.recipes[id],o=s.options;
        if(!Object.hasOwn(s.recipes,id))return view('menu');
        const prep=r.category==='Sơ chế',tea=id==='recipe-32',coffee=r.category==='Cà phê';
        const rows=core.rows(r),savedRows=core.rows(r),original=calculate(r,s);
        const choices=[...Object.keys(s.prices),...Object.keys(core.batch),'Nước đường','Nước','Đá viên','Nước nóng']
          .filter(n=>!coffee||n!=='Hạt cà phê').sort((a,b)=>a.localeCompare(b,'vi'));
        root.innerHTML=`<div class="c-title"><button data-back>${id===initial&&onBackToRecipe?'← Về công thức':'← Danh sách cost'}</button><small>${esc(r.category)} · ${prep?'1 mẻ':'1 ly'}</small></div>
          <h2>${esc(r.title)}</h2>${r.menuName&&r.menuName!==r.title?`<small>Menu · ${esc(r.menuName)}</small>`:''}
          <form id="recipe-cost-form" autocomplete="off">
          <div class="c-trial"><strong>Thử định lượng</strong><small>Sửa lượng bên dưới để xem giá vốn thay đổi ngay. Chưa bấm lưu thì công thức gốc giữ nguyên.</small></div>
          ${prep?'':channelBar()}
          <div class="c-flex">${coffee?`<label>Số shot<input name="shots" type="text" inputmode="decimal" maxlength="10" required value="${decimalText(r.shots)}"></label>`:''}
          ${prep?field('Thành phẩm ('+(tea?'ml':'g')+')','yield',r.yield):field('Giá bán tại quán (đ)','sale',s.sales[id])}
          ${!prep?field('Số ly thử tính','cups',1,'required max="999"'):''}</div>
          <div class="c-live" aria-live="polite" aria-atomic="true">
            <div class="c-metrics"></div><div class="c-try-info"></div>
          </div>
          <div data-finding></div>
          <div class="c-help" data-warning></div>
          <div class="c-title"><h3>Định lượng ${prep?'mỗi mẻ':'mỗi ly'}</h3><small>Nhập lượng để thử giá</small></div>
          <div class="c-parts"></div>
          <div class="c-add"><input aria-label="Nguyên liệu mới" list="c-choices" placeholder="Tên nguyên liệu…" maxlength="80"><datalist id="c-choices">${choices.map(n=>`<option value="${esc(n)}">`).join('')}</datalist><button type="button" data-add>+ Thêm</button></div>
          <details class="c-math"><summary>${prep?'Chi phí mẻ':'So sánh các kênh · 1 ly'}</summary><div class="c-detail"></div></details>
          <label>Ghi chú pha chế<textarea name="note" rows="2">${esc(r.note)}</textarea></label>
          <details><summary>Khôi phục công thức gốc</summary><p>Giữ giá nhập chung và trạng thái món.</p><button type="button" data-reset>Khôi phục món này</button></details>
          <div class="c-actions"><button type="button" data-cancel>Thoát không lưu</button><button type="button" class="c-undo" hidden>Đặt lại</button><button class="rr-primary" type="submit" disabled>Lưu công thức</button></div></form>`;
        const form=$('form'),f=form.elements;
        const returnTo=()=>id===initial&&onBackToRecipe?onBackToRecipe():view('menu');
        bind('[data-back]',()=>go(returnTo));
        bind('[data-cancel]',()=>{leaveTrial();returnTo()});
        bind('.c-undo',()=>{dirty=false;edit(id)});
        const head=host.closest('#recipe-reader').querySelector('.rr-head');
        function pin(){form.style.setProperty('--cost-top',head.offsetHeight+'px')}
        pin();
        form.addEventListener('focusin',event=>{
          pin();
          const t=event.target;
          if(t.matches('input[inputmode=decimal][type=text]'))t.select();
        });
        // Enter dismisses the mobile keyboard. Only the save button commits a trial.
        form.addEventListener('keydown',event=>{
          if(event.key==='Enter'&&event.target.matches('input:not(.c-add input)')){
            event.preventDefault();event.target.blur();
          }
        });
        bind('[data-reset]',()=>{
          if(!confirm('Khôi phục định lượng, ghi chú và giá bán gốc của '+r.title+'?'))return;
          const data=store(key);
          data[id]=data[id]?.status?{status:data[id].status}:{};
          if(write(key,data))edit(id);
        });
        let draft,result,trialShots=coffee?r.shots:null;
        if(coffee)f.shots.oninput=()=>{trialShots=num(f.shots)};
        bindChannel(recalc);
        function recalc(){
          const shots=coffee?trialShots:null;
          draft={...r,ingredients:rows.map(core.line),note:f.note.value.trim(),costEdited:true,shots};
          if(prep)draft.yield=num(f.yield);
          else draft.sale=s.sales[id]=num(f.sale)??seed.sales[id];
          const x=result=calculate(draft,s),cups=prep?1:num(f.cups)||1;
          const multi=n=>cash(n==null?null:n*cups);
          const validShots=!coffee||core.validShots(shots);
          const warnings=[...x.missing.map(m=>m.name+' · '+m.issue)];
          if(!validShots)warnings.unshift('Nhập số shot lớn hơn 0 và tối đa 12.');
          if(rows.some(v=>v.qty===0))warnings.push('Lượng 0 chỉ dùng để thử. Xóa dòng nếu muốn bỏ nguyên liệu.');
          if(!prep&&!x.sale)warnings.push('Chưa có giá bán.');
          if(prep&&!positive(draft.yield))warnings.push('Cân thành phẩm để tính giá theo g hoặc ml.');
          if(x.estimate)warnings.push('Tạm tính · kiểm tra '+x.parts.filter(m=>m.estimate).map(m=>m.name).join(', ')+'.');
          if(r.review&&id!=='recipe-18'&&!r.costEdited)warnings.push(r.review);
          
          const totals=core.channelTotals(x,channel),was=core.channelTotals(original,channel);
          const base=prep?original.raw:was.cost,now=validShots?(prep?x.raw:totals.cost):null;
          const delta=base==null||now==null?null:now-base;
          const rawChange=x.raw==null||original.raw==null?null:x.raw-original.raw;
          const diff=v=>v==null?'—':(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),2)+'đ';
          const itemUnit=prep?'mẻ':'ly';
          const preview=coffee&&shots!==r.shots||rows.length!==savedRows.length||
            rows.some((v,i)=>v.qty!==savedRows[i]?.qty||v.unit!==savedRows[i]?.unit||v.name!==savedRows[i]?.name)||
            (prep&&draft.yield!==(r.yield??null))||x.raw!==original.raw;
          const main=preview?
            [['Vốn gốc/'+itemUnit,approximate(original,cash(base))],['Đang thử/'+itemUnit,approximate(x,cash(now))],['Chênh lệch',diff(delta)]]:
            prep?[['Giá một mẻ',cash(x.raw)],['Mỗi '+(tea?'ml':'g'),x.raw!=null&&positive(draft.yield)?fmt(x.raw/draft.yield,2)+'đ':'—']]:
            [['Giá vốn/ly',approximate(x,cash(totals.cost))],['Tỷ lệ vốn',approximate(x,ratio(totals.percent))],['Còn lại/ly',approximate(x,cash(totals.left))]];
          const meter=$('.c-metrics');
          meter.classList.toggle('is-trying',preview);
          meter.innerHTML=main.map(([label,value],i)=>`<div${i===2&&(preview?delta>0:totals.left<0)?' class="c-short"':''}>${label}<b>${value}</b></div>`).join('');
          const facts=[];
          if(preview){
            if(delta===0&&Math.abs(rawChange)>.0001)facts.push('Nguyên liệu '+diff(rawChange)+' · vốn làm tròn chưa đổi');
            else if(delta===0&&rawChange===0)facts.push('Giá vốn không đổi');
            else if(now==null)facts.push('Chưa đủ định lượng hoặc giá nhập');
            if(validShots&&!prep&&totals.percent!=null&&totals.left>=0){
              facts.push('Vốn '+ratio(totals.percent)+' · còn '+approximate(x,cash(totals.left))+'/ly');
            }
            if(prep&&now!=null&&positive(draft.yield))facts.push(fmt(now/draft.yield,2)+'đ/'+(tea?'ml':'g'));
          }
          if(!prep&&cups>1&&now!=null)facts.push(fmt(cups)+' ly · '+approximate(x,multi(now))+(preview&&delta!=null?' ('+diff(delta*cups)+')':''));
          $('.c-try-info').textContent=facts.join(' · ');
          const topPart=core.leadingPart(x);
          const finding=$('[data-finding]');
          const points=[];
          if(validShots&&totals.left<0){
            points.push(`Thiếu <b>${approximate(x,cash(-totals.left))}/ly</b> để đủ vốn. Kiểm tra giá bán và định lượng.`);
          }
          if(validShots&&topPart&&!preview){
            const only=x.parts.filter(p=>p.cost>0).length===1;
            points.push(`<strong>${esc(topPart.name)}</strong> ${approximate(x,cash(topPart.cost))}${only?'':' · <b>'+ratio(topPart.share)+'</b> tiền nguyên liệu'}.`);
          }
          if(validShots&&channel==='grab'&&x.net!=null&&points.length<2&&!preview){
            points.push(`Grab trả <b>${cash(x.net)}/ly</b> sau phí ${o.grab}%.`);
          }
          finding.innerHTML=points.slice(0,2).join(' ');
          $('[data-warning]').textContent=warnings.join(' • ');
          $('.c-undo').hidden=!dirty;
          form.querySelector('[type=submit]').disabled=!dirty;
          $('.c-math').hidden=!validShots;
          const moving=coffee&&document.activeElement===f.beans;
          if(coffee&&!moving)f.beans.value=validShots?decimalText(x.parts[0].qty):'';
          all('[data-part]').forEach((box,i)=>{
            const v=x.parts[i],beans=coffee&&i===0;
            const before=beans?original.parts[0]:v.name===original.parts[i]?.name?original.parts[i]:null;
            const modified=before&&v.cost!=null&&before.cost!=null&&Math.abs(v.cost-before.cost)>.0001;
            box.classList.toggle('c-key-part',validShots&&(preview?!!modified:topPart?.name===v.name));
            box.querySelector('output').textContent=core.free(v.name)||beans&&!validShots?'—':cash(v.cost);
            const detail=beans?(validShots?fmt(shots*o.brew,2)+' g chiết':'Kiểm tra lượng hạt'):v.detail;
            box.querySelector('small').textContent=[v.issue||detail,modified&&validShots?diff(v.cost-before.cost):v.per!=null?fmt(v.per,2)+'đ/'+v.unit:'',v.estimate?'Tạm tính':''].filter(Boolean).join(' · ');
          });

          const prev=seed.previous[id];
          const breakdown=[[x.raw==null?'Phần đã có giá':'Nguyên liệu',cash(x.subtotal)]];
          if(!prep){
            breakdown.push(['Dự phòng '+o.reserve+'% và làm tròn',x.shop==null?'—':cash(x.shop-x.raw)],
              ['Giá vốn tại quán',cash(x.shop)],['Bao bì',cash(o.cup)],['Giá vốn mang đi',cash(x.take)],
              ['Giá Grab',cash(x.gross)],['Grab trả sau phí '+o.grab+'%',cash(x.net)]);
            for(const [k,v] of Object.entries(channels)){
              const m=core.channelTotals(x,k);
              breakdown.push(['Còn lại · '+v,cash(m.left)]);
            }
            if(prev)breakdown.push(['Vốn tại quán ngày 12/12',cash(prev)]);
          }
          $('.c-detail').innerHTML=`<dl>${breakdown.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>
            <p>${prep?'Dự phòng chỉ cộng khi tính theo ly.':(coffee?'Chỉ tính tiền hạt một lần. ':'')+'Còn lại = thực nhận trừ giá vốn. Chưa trừ chi phí vận hành.'}</p>`;

        }
        function paint(){
          $('.c-parts').innerHTML=(coffee?[{name:'Hạt cà phê'},...rows]:rows).map((v,i)=>{
            const fixed=coffee&&i===0,n=v.name;
            const label=core.free(n)?esc(n):`<button type="button" data-price>${esc(n)} <span>↗</span></button>`;
            return `<div data-part><div>${label}<small></small></div>${fixed?'<input name="beans" aria-label="Lượng Hạt cà phê" type="text" inputmode="decimal" maxlength="12"><span data-dose>g</span>':
              `<input aria-label="Lượng ${esc(n)}" type="text" inputmode="decimal" maxlength="12" placeholder="?" value="${decimalText(v.qty)}">
              <select aria-label="Đơn vị ${esc(n)}">${opts(units,v.unit)}</select>`}
              <output></output>${fixed?'<span></span>':`<button type="button" data-delete aria-label="Xóa ${esc(n)}">×</button>`}</div>`
          }).join('');
          all('[data-part]').forEach((box,i)=>{
            const idx=coffee?i-1:i,v=idx<0?{name:'Hạt cà phê'}:rows[idx];
            if(idx<0){
              box.querySelector('input').oninput=e=>{
                const g=num(e.target);
                trialShots=g==null?null:g/o.bean;
                f.shots.value=decimalText(trialShots);
              };
            }else{
              box.querySelector('input').oninput=e=>{v.qty=num(e.target)};
              box.querySelector('select').onchange=e=>{v.unit=e.target.value;dirty=true;recalc()};
              box.querySelector('[data-delete]').onclick=()=>{rows.splice(idx,1);dirty=true;paint()};
            }
            const b=box.querySelector('[data-price]');
            if(b)b.onclick=()=>{
              if(Object.hasOwn(core.batch,v.name))return go(()=>edit(core.batch[v.name]));
              const n=v.name==='Nước đường'?'Đường trắng':v.name;
              priceDialog(n,s.prices[n]||{size:1,unit:v.unit},v.unit,p=>{s.prices[n]=p;recalc()});
            };
          });
          recalc();
        }
        bind('[data-add]',()=>{
          const input=$('.c-add input'),name=input.value.trim();
          if(!goodName(name)||/^(hat ca phe|bot ca phe|espresso|cot ca phe|(?:\d+ )?shot (cf|ca phe))/.test(fold(name)))return alert('Chọn nguyên liệu hoặc nhập tên mới. Hạt và espresso đổi theo ô Số shot.');
          const parsed=core.parse(name+': 1 g').name;
          const n=choices.find(x=>fold(x)===fold(parsed))||parsed;
          if(rows.some(v=>fold(v.name)===fold(n)))return alert('Đã có nguyên liệu này. Sửa lượng ở dòng có sẵn.');
          rows.push({name:n,qty:null,unit:s.prices[n]?.unit||'g'});
          dirty=true;input.value='';paint();all('[data-part] input').at(-1)?.focus();
        });
        $('.c-add input').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('[data-add]').click()}};
        form.oninput=e=>{if(e.target!==f.cups&&!e.target.matches('.c-add input'))dirty=true;recalc()};
        form.onsubmit=e=>{
          e.preventDefault();if(!dirty)return;recalc();
          if(!result.parts.length||rows.some(row=>!positive(row.qty)||!goodName(row.name)))return alert('Điền đủ định lượng dương hoặc xóa dòng chưa dùng.');
          if(coffee&&!core.validShots(draft.shots))return alert('Kiểm tra số shot.');
          if(!prep&&(!Number.isInteger(num(f.cups))||num(f.cups)<1||num(f.sale)===0))return alert('Kiểm tra số ly và giá bán.');
          if(prep&&draft.yield===0)return alert('Thành phẩm phải lớn hơn 0.');
          const data=store(key);
          const patch={ingredients:draft.ingredients,note:draft.note,costEdited:true};
          if(coffee)patch.shots=draft.shots;
          if(prep)patch.yield=draft.yield;
          else patch.sale=draft.sale;
          data[id]={...data[id],...patch};
          if(write(key,data))view('menu','Đã lưu '+r.title+' và tính lại các món liên quan.');
        };
        paint();top();
      }

      function priceDialog(name,p,unit,done) {
        const wasDirty=dirty;
        const piece=!['g','ml'].includes(unit)&&unit!==p.unit?unit:p.piece||({'Chanh vàng':'lát','Dâu':'gói','Nhãn khô':'cái'})[name];
        const modal=document.createElement('dialog');
        modal.className='c-modal';
        root.append(modal);
        modal.innerHTML=`<form><h2>${esc(name||'Thêm nguyên liệu')}</h2>
          <p>${esc(p.source||'Giá nhập của quán')}${p.estimate?' · Giá tạm tính':''}</p>
          ${name?'':'<label>Tên nguyên liệu<input required name="ingredient" maxlength="80"></label>'}
          <div class="c-flex">${field('Giá mua (đ)','price',p.price,'required')}${field('Quy cách','size',p.size,'required')}
          <label>Đơn vị<select name="unit">${opts(units,p.unit)}</select></label></div>
          <details ${p.size2?'open':''}><summary>Giá thứ hai · lấy trung bình đơn giá</summary>
          <div class="c-flex">${field('Giá mua (đ)','price2',p.price2)}${field('Quy cách cùng đơn vị','size2',p.size2)}</div></details>
          <details ${piece?'open':''}><summary>Đổi lát, gói hoặc cái ra g / ml</summary>
          <div class="c-flex"><label>Một<select name="piece">${opts(units.slice(2),piece||'gói')}</select></label>${field('Tương đương (g hoặc ml)','weight',p.weight)}</div></details>
          <p data-rate></p>
          <p>Giá này áp dụng cho mọi món dùng chung nguyên liệu, kể cả các mẻ sơ chế.</p>
          <div class="c-actions"><button type="button">Hủy</button><button type="submit" class="rr-primary">Lưu giá chung</button></div></form>`;
        const form=modal.querySelector('form'),f=form.elements;
        const hint=document.createElement('label');
        if(p.estimate){
          hint.innerHTML='<input type="checkbox" name="estimate" checked> Vẫn dùng giá tạm tính';
          form.querySelector('[data-rate]').after(hint);
        }
        const draft=()=>({price:num(f.price),size:num(f.size),price2:num(f.price2),size2:num(f.size2),unit:f.unit.value,
          piece:num(f.weight)?f.piece.value:null,weight:num(f.weight),estimate:!!f.estimate?.checked,source:'Giá chỉnh trên máy này'});
        form.oninput=()=>{
          const v=draft(),per=rate(v);
          modal.querySelector('[data-rate]').textContent=per==null?'Nhập giá và quy cách.':fmt(per,3)+'đ / '+v.unit;
        };
        form.oninput();
        modal.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();modal.close()});
        modal.onkeydown=e=>e.stopPropagation();
        modal.onclose=()=>modal.remove();
        form.querySelector('button').onclick=()=>modal.close();
        form.onsubmit=e=>{
          e.preventDefault();
          const keyName=name||f.ingredient.value.trim(),v=draft();
          if(!goodName(keyName)||(!name&&[...Object.keys(read().prices),...Object.keys(core.batch),'Nước đường'].some(k=>fold(k)===fold(keyName)))||core.free(keyName))return alert('Tên không hợp lệ hoặc đã có trong bảng giá.');
          if(!positive(rate(v))||!cleanPrice(v))return alert('Kiểm tra lại giá mua, quy cách và phần quy đổi.');
          const prices={...store(settings).prices,[keyName]:v};
          if(!saveSettings({prices}))return;
          dirty=wasDirty;modal.close();modal.remove();done(v);
        };
        modal.showModal();
      }
      function inventory(area){
        const s=read();
        area.innerHTML=`<div class="c-search"><input type="search" aria-label="Tìm giá nhập" placeholder="Tìm nguyên liệu…" value="${esc(pquery)}"><button>+ Thêm giá</button></div>
          <p class="c-help">Chọn nguyên liệu để đổi giá cho tất cả món. Với hai quy cách, lấy trung bình giá mỗi g hoặc ml.</p><div class="c-stock"></div>`;
        function draw(){
          const names=Object.keys(s.prices).filter(n=>fold(n).includes(fold(pquery))).sort((a,b)=>Number(!!rate(s.prices[a]))-Number(!!rate(s.prices[b]))||a.localeCompare(b,'vi'));
          $('.c-stock').innerHTML=names.map(n=>{
            const p=s.prices[n],per=rate(p);
            const count=Object.values(s.recipes).filter(r=>calculate(r,s).parts.some(v=>v.name===n||n==='Đường trắng'&&v.name==='Nước đường')).length;
            return `<button data-stock="${esc(n)}"><span><b>${esc(n)}</b><small>${count} công thức · ${esc(p.source)}</small></span>
              <span>${per==null?'<b class="c-warn">Thiếu giá</b>':`<b>${p.estimate?'≈ ':''}${fmt(per,2)}đ/${esc(p.unit)}</b><small>${cash(p.price)} / ${fmt(p.size,2)} ${esc(p.unit)}${p.price2?' và '+cash(p.price2)+' / '+fmt(p.size2,2):''}</small>`}</span></button>`
          }).join('')||'<p>Chưa có nguyên liệu này.</p>';
          all('[data-stock]').forEach(b=>b.onclick=()=>{
            const n=b.dataset.stock;
            const y=host.closest('#recipe-reader').scrollTop;
            priceDialog(n,s.prices[n],s.prices[n].unit,()=>{view('prices','Đã cập nhật '+n);host.closest('#recipe-reader').scrollTop=y});
          });
        }
        $('.c-search input').oninput=e=>{pquery=e.target.value;draw()};
        bind('.c-search button',()=>priceDialog('',{size:1000,unit:'g'},'g',()=>{pquery='';view('prices','Đã thêm giá nhập.')}));
        draw();
      }
      function options(area){
        const o=readOptions();
        area.innerHTML=`<form><h3>Quy đổi cho toàn quán</h3><div class="c-flex">
          ${Object.entries(describe).map(([k,label])=>field(label,k,o[k],'required')).join('')}</div>
          <p>1 g ≈ 1 ml. Nước đường pha 1 phần đường trắng và 1 phần nước. Tiền hạt tính theo lượng trước khi chiết.</p>
          <button class="rr-primary">Lưu quy đổi</button></form>
          <h3>Sơ chế</h3><p>Mở từng mẻ để sửa nguyên liệu và lượng thành phẩm thực tế.</p>
          <div class="c-tabs">${house.items.filter(r=>r.category==='Sơ chế').map(r=>`<button data-batch="${r.id}">${esc(r.title)}</button>`).join('')}</div>
          <h3>Sao lưu trên máy</h3><p>Tệp chứa các thay đổi công thức, giá nhập và quy đổi. Chỉ chia sẻ với người được xem giá vốn.</p>
          <div class="c-tabs"><button data-export>Xuất bản sao</button><button data-import>Nhập bản sao</button><input type="file" accept=".json" hidden></div>`;
        all('[data-batch]').forEach(b=>b.onclick=()=>go(()=>edit(b.dataset.batch)));
        const form=$('form');
        form.oninput=()=>{dirty=true};
        form.onsubmit=e=>{
          e.preventDefault();
          const options=Object.fromEntries(Object.keys(describe).map(k=>[k,num(form.elements[k])]));
          if(!validOptions(options))return alert('Kiểm tra định lượng shot và tỷ lệ từ 0 đến 100%.');
          if(saveSettings({options}))view('menu','Đã tính lại giá vốn theo quy đổi mới.');
        };
        bind('[data-export]',()=>{
          const a=document.createElement('a');
          const blob=new Blob([JSON.stringify({schema:'dalgom-recipes-1',edits:store(key),prefs:store(settings)})],{type:'application/json'});
          a.href=URL.createObjectURL(blob);a.download='dalgom-cong-thuc-'+new Date().toISOString().slice(0,10)+'.json';
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        });
        const input=$('[type=file]');
        bind('[data-import]',()=>input.click());
        input.onchange=async()=>{
          const file=input.files[0];if(!file)return;
          try{
            if(file.size>1000000)throw Error();
            const {schema,edits,prefs}=JSON.parse(await file.text());
            if(schema!=='dalgom-recipes-1'||!edits||!prefs||typeof edits!=='object'||typeof prefs!=='object'||Array.isArray(edits)||Array.isArray(prefs))throw Error();
            if(prefs.options&&!validOptions(prefs.options))throw Error();
            for(const [n,p] of Object.entries(prefs.prices||{}))if(!goodName(n)||!cleanPrice(p)||typeof p.source!=='string')throw Error();
            for(const [id,item] of Object.entries(edits)){
              if(!Object.hasOwn(byId,id)||!item||Object.keys(item).some(k=>!['ingredients','note','costEdited','shots','yield','sale','status'].includes(k)))throw Error();
              if(item.ingredients&&(!Array.isArray(item.ingredients)||item.ingredients.some(t=>typeof t!=='string'||t.length>300||/[<>]/.test(t))))throw Error();
              if(item.note!=null&&typeof item.note!=='string'||item.sale!=null&&!positive(item.sale)||item.yield!=null&&!positive(item.yield)||item.shots!=null&&!core.validShots(item.shots))throw Error();
            }
            if(!confirm('Thay các thay đổi trên trình duyệt này bằng bản sao đã chọn?'))return;
            const old=store(settings);
            if(!write(settings,prefs))return;
            if(!write(key,edits)){write(settings,old);return}
            view('menu','Đã nhập bản sao.');
          }catch{alert('Không đọc được bản sao công thức. Hãy chọn đúng tệp đã xuất.')}
          finally{input.value=''}
        };
      }
      if(initial)edit(initial);else view('menu');
    }
    return {mount,leave,normalize:(r,o)=>core.normalize(r,o||readOptions())};
  };
})();
