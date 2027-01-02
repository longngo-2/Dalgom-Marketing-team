(() => {
  // The island has its own camera gestures. Only a visible non-island page participates.
  const root = document.body;
  const reader = () => document.getElementById('recipe-reader');
  const allowed = () => !document.querySelector('#workspace-paper.paper-mobile.paper-mobile-reading:not([hidden])') && location.hash !== '#dao' && !!location.hash &&
    (root.classList.contains('workspace-open') || root.classList.contains('recipe-reading') || root.classList.contains('gau-chat-open'));
  const ignored = 'input,textarea,select,[contenteditable=true],button,a,canvas,iframe,[role=slider],[draggable=true]';
  const top = target => {
    if (window.scrollY > 2) return false;
    for (let el = target; el && el !== root; el = el.parentElement) {
      if (el.scrollTop > 2 && el.scrollHeight > el.clientHeight + 2) return false;
    }
    return true;
  };
  const indicator = document.createElement('div');
  indicator.setAttribute('role','status');
  indicator.setAttribute('aria-live','polite');
  Object.assign(indicator.style,{position:'fixed',zIndex:'2147483000',left:'50%',top:'max(env(safe-area-inset-top), 10px)',transform:'translate(-50%, -85px)',opacity:'0',pointerEvents:'none',padding:'10px 16px',borderRadius:'999px',background:'#fffaf3',color:'#56382c',border:'1px solid #d9c6b5',boxShadow:'0 5px 20px #58372b29',font:'600 13px system-ui',whiteSpace:'nowrap',transition:'opacity .12s ease, transform .12s ease'});
  root.append(indicator);
  let state=null,busy=false;
  const reset=()=>{state=null;indicator.style.opacity='0';indicator.style.transform='translate(-50%, -85px)';};
  function show(distance,text){indicator.textContent=text;indicator.style.opacity='1';indicator.style.transform='translate(-50%, '+Math.min(58,Math.max(0,distance*.5))+'px)';}
  async function refresh(){
    if(busy||!allowed())return;
    busy=true;show(58,'Đang tải dữ liệu mới…');
    if(location.hash==='#bao' && window.dalgomPaper?.refresh){
      try{await window.dalgomPaper.refresh();}finally{busy=false;reset();}
    }else{
      // A reload uses the existing signed-in session and current hash. Do not clear storage.
      // Don't interrupt an active recipe editor or an in-progress unsaved form.
      const r=reader();
      if(r?.querySelector('input:focus,textarea:focus, [contenteditable=true]:focus')){busy=false;reset();return;}
      location.reload();
    }
  }
  document.addEventListener('touchstart',e=>{
    reset();
    if(busy||!allowed()||e.touches.length!==1||!(e.target instanceof Element)||e.target.closest(ignored)||!top(e.target))return;
    const t=e.touches[0];state={x:t.clientX,y:t.clientY,d:0,claimed:false};
  },{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{
    if(!state)return;
    if(e.touches.length!==1||!allowed()){reset();return;}
    const t=e.touches[0], dx=t.clientX-state.x, dy=t.clientY-state.y;
    if(!state.claimed){
      if(Math.abs(dx)>12 && Math.abs(dx)>Math.abs(dy)*.75 || dy<-10){reset();return;}
      if(dy<12||dy<Math.abs(dx)*1.5)return;
      state.claimed=true;
    }
    if(e.cancelable)e.preventDefault();
    state.d=Math.max(0,dy);
    show(state.d,state.d>=79?'Thả để làm mới':'Kéo xuống để làm mới');
  },{passive:false,capture:true});
  document.addEventListener('touchend',()=>{const ready=state?.claimed&&state.d>=79;reset();if(ready)void refresh();},{passive:true,capture:true});
  document.addEventListener('touchcancel',reset,{passive:true,capture:true});
  window.addEventListener('hashchange',reset);
})();
