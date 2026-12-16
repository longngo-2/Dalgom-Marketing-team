// Render the subset of Markdown used by the assistants. Keep raw text for history.
// Construct every node locally. Model-provided HTML is never interpreted.
(() => {
  'use strict';
  const el=(name,content)=>{
    const node=document.createElement(name);
    if(content!=null)node.textContent=content;
    return node;
  };
  // Format brand mentions in generated copy without rewriting links, file paths or code.
  window.dalgomBrand=value=>String(value??'').replace(/(?:https?:\/\/|www\.)\S+|`[^`\n]*`|#dalgom(?:[_-]?coffee)?\b|(?<![\w./@-])dalgom(?:[ _-]*coffee)?(?![\w@/-]|\.\w)/gi,m=>
    /^#/.test(m)?m.toLowerCase():/^dalgom/i.test(m)?'dalgom coffee':m);
  function sourceLink(value,label){
    if(typeof value!=='string')return null;
    const raw=value.trim();
    if(!/^(?:https?:\/\/|www\.)/i.test(raw)||/[\s<>]/.test(raw))return null;
    try{
      const dest=new URL(/^www\./i.test(raw)?'https://'+raw:raw);
      if(!['http:','https:'].includes(dest.protocol)||dest.username||dest.password)return null;
      const link=el('a',label||dest.hostname);
      link.href=dest.href;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.title=dest.hostname;
      return link;
    }catch{return null}
  }
  window.dalgomSourceLink=sourceLink;
  function appendText(parent,text){
    let index=0;
    for(const m of text.matchAll(/\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi)){
      const value=m[0].replace(/[.,;:!?…\]}]+$/,'').replace(/\)+$/,end=>{
        const before=m[0].slice(0,m[0].lastIndexOf(end));
        const pairs=(before.match(/\(/g)||[]).length-(before.match(/\)/g)||[]).length;
        return end.slice(0,Math.max(0,pairs));
      });
      const link=sourceLink(value,value);
      if(!link)continue;
      parent.append(text.slice(index,m.index),link);
      index=m.index+value.length;
    }
    parent.append(text.slice(index));
  }
  function inline(parent,text,depth=0) {
    if(depth>3){parent.append(text);return}
    const token=/\\([\\#*_|~`])|`([^`\n]+)`|!\[([^\]\n]*)\]\([^\n)]*\)|\[([^\]\n]+)\]\(([^)\s]+)\)|(\*\*\*|___|\*\*|__|~~|\*|(?<!\w)_)(?!\s)([^\n]+?)(?<!\s)\6(?!\*)|<br\s*\/?>/gi;
    let index=0;
    for(const match of text.matchAll(token)){
      const [full,literal,code,alt,label,url,mark,inner]=match;
      appendText(parent,text.slice(index,match.index));
      if(literal)parent.append(literal);
      else if(code)parent.append(el('code',code));
      else if(alt!=null)parent.append(alt);
      else if(label)parent.append(sourceLink(url,label)||label);
      else if(mark){
        const node=el(mark==='~~'?'del':mark.length===1?'em':'strong');
        const target=mark.length===3?el('em'):node;
        if(target!==node)node.append(target);
        inline(target,inner,depth+1);parent.append(node);
      }else parent.append(el('br'));
      index=match.index+full.length;
    }
    appendText(parent,text.slice(index));
  }
  const splitCells=line=>line.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'').split(/(?<!\\)\|/).map(c=>c.trim());
  const divider=row=>row.length>=2&&row.every(c=>/^:?-{2,}:?$/.test(c));
  function table(rows){
    const header=rows.length>1&&divider(rows[1]);
    const panel=el('div'),grid=el('table'),body=el('tbody');
    panel.className='bear-matrix';
    panel.tabIndex=0;panel.setAttribute('role','region');panel.setAttribute('aria-label','Bảng phân tích');
    const labels=[];
    for(let i=0;i<rows.length;i++){
      const cells=rows[i];
      if(divider(cells))continue;
      const tr=el('tr'),head=header&&i===0;
      for(const [n,value] of cells.entries()){
        const td=el(head?'th':'td');
        inline(td,value);
        if(head){td.scope='col';labels.push(td.textContent)}
        else if(labels[n])td.dataset.label=labels[n];
        tr.append(td);
      }
      if(head){const thead=el('thead');thead.append(tr);grid.append(thead)}
      else body.append(tr);
    }
    if(header&&body.rows.length&&rows.every(r=>r.length===rows[0].length))panel.classList.add('bear-labelled');
    grid.append(body);panel.append(grid);return panel;
  }
  window.dalgomAnswer=text=>{
    const root=el('div');
    root.className='bear-answer';
    const lines=window.dalgomBrand(text).replace(/\r\n?/g,'\n').split('\n');
    let list=null,paragraph=null;
    const reset=()=>{paragraph=null;list=null};
    for(let i=0;i<lines.length;i++){
      const line=lines[i].trim();
      if(!line){reset();continue}
      if(/^```/.test(line)){
        reset();
        const code=[];
        while(++i<lines.length&&!/^```/.test(lines[i].trim()))code.push(lines[i]);
        const pre=el('pre');pre.append(el('code',code.join('\n')));root.append(pre);continue;
      }
      if(/^(?:-{3,}|_{3,}|\*{3,})$/.test(line)){
        reset();root.append(el('hr'));continue;
      }
      const heading=line.match(/^(#{1,6})\s+(.+)$/);
      if(heading){
        reset();
        const h=el(heading[1].length<=2?'h3':'h4');
        inline(h,heading[2].replace(/\s+#+$/,''));root.append(h);continue;
      }
      if(line.includes('|')){
        const first=splitCells(line),next=splitCells(lines[i+1]||'');
        if(first.length>=2&&(divider(next)||line.startsWith('|')&&line.endsWith('|')||first.length===next.length&&next.length>1)){
          reset();
          const rows=[first];
          while(i+1<lines.length&&lines[i+1].includes('|')){
            const row=splitCells(lines[i+1]);
            if(row.length<2)break;
            i++;rows.push(row);
          }
          root.append(table(rows));continue;
        }
      }
      const bullet=line.match(/^(?:(\d{1,4})[.)]|[-+*•])\s+(.+)$/);
      if(bullet){
        paragraph=null;
        const type=bullet[1]?'ol':'ul';
        if(list?.localName!==type){list=el(type);root.append(list)}
        const item=el('li');
        if(bullet[1])item.value=Number(bullet[1]);
        inline(item,bullet[2]);list.append(item);continue;
      }
      if(/^>\s?/.test(line)){
        reset();const quote=el('blockquote');inline(quote,line.replace(/^>\s?/,''));root.append(quote);continue;
      }
      list=null;
      if(!paragraph){paragraph=el('p');root.append(paragraph)}
      else paragraph.append(el('br'));
      inline(paragraph,line);
    }
    return root;
  };
})();
