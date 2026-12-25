'use strict';
(()=>{
  const input=$('query'),panel=$('findPanel'),discovery=$('discovery');
  const picks=['庆余年','琅琊榜','繁花','漫长的季节','甄嬛传','唐朝诡事录','爱情公寓','开端','赘婿','知否知否应是绿肥红瘦','隐秘的角落','大明王朝1566','三体','狂飙','去有风的地方','长安十二时辰','山海情','武林外传'];
  const stored=read('terms',[]);
  let terms=Array.isArray(stored)?stored.filter(s=>typeof s==='string'&&s.trim()).slice(0,24):[];
  let editing=false,expanded=false,batch=0,recommendations=[],before='',afterClose=null;
  function renderTerms(){
    $('pastSearch').hidden=!terms.length;
    $('manageSearch').textContent=editing?'完成':'';
    $('manageSearch').setAttribute('aria-label',editing?'完成':'管理搜索历史');
    if(!editing)setIcon($('manageSearch'),'trash');
    $('clearTerms').hidden=!editing;
    $('expandTerms').hidden=editing||terms.length<=6;
    $('expandTerms').textContent=expanded?'收起':'展开全部';
    $('expandTerms').setAttribute('aria-expanded',String(expanded));
    $('searchTerms').replaceChildren(...terms.slice(0,expanded||editing?24:6).map(t=>{
      const b=btn(t,()=>{
        if(!editing)return submit(t);
        terms=terms.filter(s=>s!==t);save('terms',terms);renderTerms();
      });
      if(editing){setIcon(b,'close');b.setAttribute('aria-label','删除 '+t)}
      return b;
    }));
  }
  function suggest(){
    const next=Array.from({length:6},(_,i)=>recommendations[(batch*6+i)%recommendations.length]);
    $('suggestions').replaceChildren(...next.map(t=>btn(t,()=>submit(t))));
  }
  function render(){
    editing=false;expanded=false;batch=0;
    const current=catalog.active||tab==='首页'?cards.slice(0,12).map(it=>it.title):[];
    recommendations=[...new Set([...current.slice(0,2),...picks.slice(0,4),...current.slice(2),...picks])];
    renderTerms();suggest();
    $('pastWatch').hidden=!recent.length;
    $('watched').replaceChildren(...recent.slice(0,6).map(item=>btn(item.title,()=>leave(()=>openFilm(item)))));
  }
  function background(hidden){
    for(const node of document.querySelectorAll('.top>:not(#findPanel),main,footer,#dock'))node.inert=hidden;
    document.body.classList.toggle('finding',hidden);
  }
  function show(push=true){
    if(!discovery.hidden)return;
    before=input.value;
    if(push)history.pushState({find:true},'',location.href);
    render();discovery.hidden=false;panel.classList.add('expanded');
    background(true);panel.scrollTop=0;
  }
  function close(){
    if(discovery.hidden)return;
    input.blur();input.value=before;
    panel.classList.remove('expanded');discovery.hidden=true;background(false);
    const action=afterClose;afterClose=null;
    if(action)action();
    else $('openSearch').focus({preventScroll:true});
  }
  function leave(action){
    if(discovery.hidden){action?.();return}
    afterClose=action;
    if(history.state?.find)history.back();else close();
  }
  function submit(value){
    const term=value.trim();
    if(!term){input.focus();return}
    if(read('remember',true)){
      terms=[term,...terms.filter(t=>norm(t)!==norm(term))].slice(0,24);
      save('terms',terms);
    }
    leave(()=>{
      navigate('search',term);
      requestAnimationFrame(()=>window.scrollTo(0,0));
    });
  }
  input.onfocus=()=>show();
  $('openSearch').onclick=()=>input.focus();
  $('exitSearch').onclick=()=>leave();
  $('finder').onsubmit=e=>{e.preventDefault();submit(input.value)};
  $('manageSearch').onclick=()=>{editing=!editing;renderTerms()};
  $('expandTerms').onclick=()=>{expanded=!expanded;renderTerms()};
  $('clearTerms').onclick=()=>{
    $('question').textContent='清空本机的搜索历史？';
    $('yes').textContent='清空';
    $('yes').onclick=()=>{terms=[];save('terms',terms);renderTerms();$('confirm').close()};
    $('confirm').showModal();
  };
  $('shuffle').onclick=()=>{batch++;suggest()};
  $('allHistory').onclick=()=>leave(()=>navigate('history'));
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.isComposing){e.preventDefault();leave()}
  });
  window.addEventListener('popstate',e=>{
    if(e.state?.find){show(false);input.focus()}
    else {if($('confirm').open&&!discovery.hidden)$('confirm').close();close()}
  });
  if(history.state?.find)show(false);
})();
