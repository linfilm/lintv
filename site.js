'use strict';
const $=id=>document.getElementById(id);
const icons={
 play:'M6 4L20 12 6 20Z',plus:'M5 12H19M12 5V19',check:'M4 12l5 5L20 6',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
 heart:'M12 21 4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z',search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2',menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M19 5L5 19',home:'M3 21V10L12 3l9 7v11h-6v-7H9v7Z',
 refresh:'M20 10a8.2 8.2 0 0 0-15-3L3 10m0-6v6h6M4 14a8.2 8.2 0 0 0 15 3l2-3m0 6v-6h-6',
 share:'M12 15V3M7 8l5-5 5 5M6 11H3V21H21V11H18'
};
function setIcon(b,k){
  b.querySelector('svg')?.remove();
  if(!k)return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',icons[k]);path.setAttribute('fill',k==='play'?'currentColor':'none');
  for(const [attr,val] of Object.entries({stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(attr,val);
  svg.append(path);b.prepend(svg);
}
document.querySelectorAll('[data-icon]').forEach(b=>setIcon(b,b.dataset.icon));
function el(tag,cl,t){const n=document.createElement(tag);if(cl)n.className=cl;if(t)n.textContent=t;return n}
function btn(t,f,cl=''){const b=el('button',cl,t);b.onclick=f;return b}
function read(k,d){try{return JSON.parse(localStorage.getItem('lintv:'+k))??d}catch{return d}}
function save(k,d){try{localStorage.setItem('lintv:'+k,JSON.stringify(d))}catch{notice('本机存储不可用，本次更改仅在当前页面生效')}}
let noticeTimer;
function notice(t){$('toast').textContent=t; $('toast').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').hidden=true,2400)}
const slides=[
 ['庆余年 第二季','古装','范闲归来，京城再起风云。','2024'],
 ['琅琊榜','古装','一卷琅琊榜，搅动金陵风云。','2015'],
 ['繁花','都市','九十年代的上海，黄河路上灯火正盛。','2023']
];
let slide=0, timer;
const categories=['首页','电视剧','电影','综艺','动漫'];
let tab='首页',kind=0,query='',pg=1,cards=[],pending,filmRequest,selected=null,route=0,episode=0,hls=null;
let favorites=read('favorites',[]),recent=read('history',[]),enabled=read('feeds',feeds.map(()=>true));
function summary(item){return {title:item.title,year:item.year||'',pic:item.pic||'',type:item.type||'',badge:item.badge||''}}
function same(a,b){return norm(a.title)===norm(b.title)&&(!a.year||!b.year||a.year===b.year)}
function liked(item){return favorites.some(x=>same(x,item))}
function banner(){const [title,type,,year]=slides[slide];return {title,type,year,art:slide}}
function updateFav(){
  const active=liked(banner());
  $('saveHero').classList.toggle('on',active);$('saveHero').setAttribute('aria-label',active?'取消收藏':'收藏推荐剧集');
  setIcon($('saveHero'),active?'check':'plus');
  const star=selected&&liked(selected);
  $('star').classList.toggle('on',!!star);$('star').setAttribute('aria-label',star?'取消收藏':'收藏');
  setIcon($('star'),star?'check':'heart');
}
function toggleFav(item){
  if(liked(item))favorites=favorites.filter(x=>!same(x,item));
  else favorites.unshift(summary(item));
  save('favorites',favorites);updateFav();if(tab==='saved')renderLocal();
}
function goSlide(n){
  slide=(n+slides.length)%slides.length;
  const [name,type,desc,year]=slides[slide];
  $('spot').querySelector('.art').style.backgroundImage='url(./icons/scene'+slide+'.webp)';
  $('edition').textContent='国剧精选　/　'+year+'　'+type;$('heroName').textContent=name;
  $('synopsis').textContent=desc;
  Array.from($('dots').children).forEach((d,i)=>d.classList.toggle('active',i===slide));
  updateFav();clearInterval(timer);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) timer=setInterval(()=>{
    if(!document.hidden&&!document.querySelector('dialog[open]')&&!$('spot').matches(':hover,:focus-within')&&!$('spot').hidden)goSlide(slide+1);
  },9000);
}
slides.forEach(([t],i)=>{const d=btn('',()=>goSlide(i));d.setAttribute('aria-label',t);$('dots').append(d)});
$('prev').onclick=()=>goSlide(slide-1);$('next').onclick=()=>goSlide(slide+1);
let startX;
$('spot').ontouchstart=e=>startX=e.touches[0].clientX;
$('spot').ontouchend=e=>{const dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>55)goSlide(slide-Math.sign(dx))};
$('saveHero').onclick=()=>{toggleFav(banner());notice(liked(banner())?'已收藏':'已取消收藏')};
$('playHero').onclick=()=>openFilm(banner());goSlide(0);
function poster(item,i){
  const card=btn('',()=>openFilm(item),'card');
  const cover=el('div','cover');
  let art=slides.findIndex(s=>norm(s[0])===norm(item.title));
  const color=['#634d47','#313c5e','#465944','#734142','#514767','#415967'][i%6];
  cover.style.background='linear-gradient(175deg,'+color+'55,'+color+'),url(./icons/scene'+(art<0?i%3:art)+'.webp) 77% center / cover';
  cover.append(el('strong','',item.title));
  if(httpsURL(item.pic)){
    const img=el('img');img.alt='';img.loading=i<6?'eager':'lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=item.pic;cover.append(img);
  }
  if(item.ep||item.badge)cover.append(el('b','',item.ep||item.badge));
  card.append(cover,el('span','',item.title),el('small','',[item.year,item.type].filter(Boolean).join(' · ')));card.title=item.title;return card;
}
function renderRecent(){
  $('resume').hidden=tab!=='首页'||!recent.length;
  $('last').replaceChildren(...recent.slice(0,8).map(poster));
}
function renderLocal(){
  const items=tab==='saved'?favorites:recent;
  $('grid').replaceChildren(...items.map(poster));$('message').textContent=items.length?'':tab==='saved'?'还没有收藏，点播放页的爱心即可加入。':'还没有观看记录。';
  $('change').hidden=!items.length;
}
const available=()=>feeds.map((_,i)=>i).filter(i=>enabled[i]);
function addTo(collection,it){
  const match=collection.find(x=>same(x,it));
  if(!match){collection.push(it);return}
  for(const line of it.routes)if(!match.routes.some(r=>r.index===line.index))match.routes.push(line);
}
function paintGrid(){
  $('grid').replaceChildren(...cards.map(poster));
}
const titles=['国产热播','国产剧','电影','综艺','动漫'];
function browse(append=false){
  pending?.abort();pending=new AbortController();const signal=pending.signal;
  const sources=available();
  const start=cards.length;
  if(!append){cards=[];paintGrid()}
  $('load').hidden=true;$('message').textContent='正在查询…';
  if(!sources.length){$('message').textContent='请在右上角的设置里开启至少一个数据来源。';return}
  // A single catalogue request normally suffices. Fall back on timeout or empty data.
  if(!query){
    const offset=(pg-1)%sources.length;
    sources.push(...sources.splice(0,offset));
  }
  let remaining=sources.length,success=0;
  const attempt=async index=>{
    try{
      const items=await apiList(index,query.replace(/\s+/g,''),kind,pg,signal);
      if(signal.aborted)return;
      success++;
      if(items.length){
        for(const item of items)addTo(cards,item);
        paintGrid();$('message').textContent='';
        if(!query&&cards.length>(append?start:0)){$('load').hidden=false;pending.abort();return}
      }
    }catch{}finally{
      if(!signal.aborted&&--remaining===0){
        if(cards.length===(append?start:0)){
          $('message').textContent=append?'暂无更多结果。':success?'没有找到匹配的可播放条目，试试缩短剧名。':'暂时无法访问片库，请检查网络后重试。';
          if(!append&&!success){$('load').hidden=false;$('load').textContent='重试'}
        }else{$('load').hidden=false;$('load').textContent='加载更多'}
      }
    }
  };
  sources.forEach((id,i)=>setTimeout(()=>{if(!signal.aborted)attempt(id)},query?0:i*1250));
}
function navigate(where,text=''){
  pending?.abort();tab=where;query=text;pg=1;kind=Math.max(0,categories.indexOf(where)-1);
  const local=['history','saved'].includes(tab);
  $('spot').hidden=tab!=='首页';
  $('heading').textContent=local?(tab==='saved'?'我的收藏':'观看历史'):where==='search'?(query?'“'+query+'” 的搜索结果':'搜索影视'):titles[categories.indexOf(tab)];
  $('query').value=text;$('load').hidden=true;$('load').textContent='加载更多';
  $('change').hidden=false;$('change').textContent=local?'清空':query?'重新搜索':'换一批';setIcon($('change'),local?'':'refresh');
  $('filters').replaceChildren();
  if(where==='电影')for(const [i,n] of ['剧情','动作','喜剧','爱情','科幻'].entries()){
    const b=btn(n,()=>{Array.from($('filters').children).forEach(c=>c.classList.toggle('active',c===b));kind=i===0?1:i+3;pg=1;browse()},i?'chip':'chip active');$('filters').append(b)
  }
  for(const b of document.querySelectorAll('[data-go]'))b.classList.toggle('active',b.dataset.go===tab);
  for(const b of $('topics').children)b.classList.toggle('active',b.textContent===tab);
  renderRecent();window.scrollTo(0,0);
  if(local)renderLocal();
  else if(where==='search'&&!text){$('grid').replaceChildren();$('message').textContent='在上方输入片名，搜索多个来源。';$('change').hidden=true;$('query').focus()}
  else browse();
}
for(const t of categories)$('topics').append(btn(t,()=>navigate(t)));
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));
$('finder').onsubmit=e=>{e.preventDefault();const q=$('query').value.trim();if(q){$('query').blur();navigate('search',q)}else $('query').focus()};
$('load').onclick=()=>{const next=$('load').textContent!=='重试';if(next)pg++;$('load').textContent='加载更多';browse(next)};
$('change').onclick=()=>{
  if(['saved','history'].includes(tab)){
    $('question').textContent='确定清空'+$('heading').textContent+'？';
    $('yes').onclick=()=>{if(tab==='saved'){favorites=[];save('favorites',[])}else{recent=[];save('history',[])}$('confirm').close();renderLocal();renderRecent();updateFav()};
    $('confirm').showModal();
  }else{pg=query?1:pg%8+1;browse()}
};
const video=$('film'),screenBox=$('screen');
let tracking=false,started=0,playID=0,loadLib,failureTimer;
function track(){
  if(!tracking||!selected||!$('remember').checked||!Number.isFinite(video.currentTime))return;
  const line=selected.routes[route],ep=line?.eps[episode];if(!ep)return;
  recent=recent.filter(x=>!same(x,selected));
  recent.unshift({...summary(selected),ep:ep.name,num:episode,time:video.ended?0:Math.floor(video.currentTime),src:line.index});
  recent=recent.slice(0,60);save('history',recent);
}
function stop(){
  track();tracking=false;playID++;clearTimeout(failureTimer);
  video.onloadedmetadata=video.onplaying=video.onerror=video.ontimeupdate=video.onpause=video.onended=null;
  hls?.destroy();hls=null;video.pause();video.removeAttribute('src');video.load();
}
function drawLines(){
  $('lines').replaceChildren(...selected.routes.map((l,i)=>btn(feeds[l.index][0],()=>{
    if(i!==route)play(i,episode,video.currentTime||0);
  },'chip'+(i===route?' active':''))));
}
function drawEpisodes(){
  const eps=selected.routes[route].eps;
  $('eps').replaceChildren(...eps.map((ep,j)=>btn(ep.name,()=>play(route,j),j===episode?'active':'')));
  $('eps').querySelector('.active')?.scrollIntoView({block:'nearest'});
  $('epName').textContent='选集 · '+eps.length;
  $('nextEp').disabled=episode>=eps.length-1;
}
function loadHls(){
  if(window.Hls)return Promise.resolve();
  if(!loadLib)loadLib=new Promise((ok,fail)=>{
    const s=el('script');s.src='./vendor/hls.light.min.js';s.onload=ok;s.onerror=()=>{loadLib=null;fail()};document.head.append(s);
  });return loadLib
}
async function play(line,n,seek=0){
  stop();const seq=playID;
  route=line;episode=Math.min(n,selected.routes[route].eps.length-1);
  const ep=selected.routes[route].eps[episode];
  drawLines();drawEpisodes();screenBox.scrollTop=0;
  $('status').textContent='正在加载 '+ep.name+'…';
  $('download').hidden=!/\.mp4([?#]|$)/i.test(ep.url);
  let failed=false;
  function fail(){
    if(seq!==playID||failed)return;
    failed=true;clearTimeout(failureTimer);
    $('status').textContent='这条线路无法播放。请切换下方线路或点选剧集重试。';
  }
  failureTimer=setTimeout(fail,19000);
  video.onerror=fail;
  video.onloadedmetadata=()=>{
    if(seq!==playID)return;
    clearTimeout(failureTimer);failed=false;
    if(seek>0&&video.duration>seek+5)video.currentTime=seek;
    $('status').textContent=video.paused?'轻点视频中的播放键开始观看。':'';
  };
  video.onplaying=()=>{failed=false;clearTimeout(failureTimer);$('status').textContent='';tracking=true;started=Date.now();track()};
  video.onpause=track;
  video.ontimeupdate=()=>{if(Date.now()-started>5000){track();started=Date.now()}};
  video.onended=()=>{track();if($('auto').checked&&!$('nextEp').disabled)play(route,episode+1)};
  function start(){video.play().catch(e=>{if(e.name==='NotAllowedError'&&seq===playID)$('status').textContent='轻点视频中的播放键开始观看。'})}
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)||/Apple Computer/.test(navigator.vendor);
  if(!/\.m3u8([?#]|$)/i.test(ep.url)||(video.canPlayType('application/vnd.apple.mpegurl')&&(apple||!window.MediaSource))){
    video.src=ep.url;start();
  }else try{
    await loadHls();if(seq!==playID)return;
    if(!window.Hls?.isSupported()){
      if(video.canPlayType('application/vnd.apple.mpegurl')){video.src=ep.url;start();return}
      return fail();
    }
    hls=new Hls({maxBufferLength:24,maxMaxBufferLength:60,enableWorker:true});
    hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)fail()});
    hls.on(Hls.Events.MANIFEST_PARSED,()=>{if(seq===playID)start()});
    hls.loadSource(ep.url);hls.attachMedia(video);
  }catch{fail()}
}
function openFilm(item){
  filmRequest?.abort();filmRequest=new AbortController();const signal=filmRequest.signal;
  selected={...summary(item),routes:[...(item.routes||[])].filter(l=>enabled[l.index])};
  route=episode=0;updateFav();$('now').textContent=item.title;$('eps').replaceChildren();$('lines').replaceChildren();
  $('status').textContent='正在查找可播放线路…';$('meta').textContent=[item.year,item.type].filter(Boolean).join(' · ');
  $('nextEp').disabled=true;$('download').hidden=true;$('epName').textContent='选集';
  screenBox.showModal();screenBox.scrollTop=0;
  const last=recent.find(x=>same(x,item));
  const startPlayback=()=>{const idx=selected.routes.findIndex(l=>l.index===last?.src);play(Math.max(0,idx),last?.num||0,last?.time||0)};
  if(selected.routes.length)startPlayback();
  const needed=available().filter(id=>!selected.routes.some(l=>l.index===id));
  Promise.allSettled(needed.map(async id=>{
    const items=await apiList(id,item.title.replace(/\s+/g,''),0,1,signal);
    if(signal.aborted)return;
    const evidence=items.find(x=>same(x,item)&&!x.type.includes('解说'));
    if(!evidence)return;
    selected.routes.push(evidence.routes[0]);
    if(!selected.pic)selected.pic=evidence.pic;
    if(selected.routes.length===1)startPlayback();else drawLines();
  })).then(()=>{
    if(!signal.aborted&&!selected.routes.length){
      $('status').textContent='未找到匹配的播放线路。';
      $('lines').append(btn('搜索其他版本',()=>{screenBox.close();navigate('search',item.title.split(' ')[0])},'soft'));
    }
  });
}
$('nextEp').onclick=()=>play(route,episode+1);
$('download').onclick=()=>{
  const ep=selected.routes[route].eps[episode];
  if(!/\.mp4([?#]|$)/i.test(ep.url))return;
  const a=el('a');a.href=ep.url;a.download=selected.title+'-'+ep.name+'.mp4';a.rel='noopener noreferrer';a.target='_blank';a.click();
  $('status').textContent='如浏览器打开了视频，可通过分享菜单存储到文件。';
};
$('star').onclick=()=>toggleFav(selected);
window.addEventListener('pagehide',track);
screenBox.onclose=()=>{filmRequest?.abort();stop();selected=null;renderRecent();if(tab==='saved'||tab==='history')renderLocal()};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
async function share(title){
  const url=new URL('./',location.href);if(title)url.searchParams.set('title',title);
  try{if(navigator.share)await navigator.share({title:title||'LinTV',url:url.href});
    else{await navigator.clipboard.writeText(url.href);if(screenBox.open)$('status').textContent='已复制分享链接';else window.alert('已复制网址')}
  }catch(e){if(e.name!=='AbortError')window.prompt('复制网址',url.href)}
}
$('share').onclick=()=>share(selected.title);$('shareHome').onclick=()=>share();
$('auto').checked=read('auto',true);$('remember').checked=read('remember',true);
for(const k of ['auto','remember'])$(k).onchange=()=>save(k,$(k).checked);
let dirty=false;
feeds.forEach(([name],i)=>{
  const label=el('label'),box=el('input');box.type='checkbox';box.checked=!!enabled[i];
  box.onchange=()=>{pending?.abort();enabled[i]=box.checked;save('feeds',enabled);dirty=true};
  label.append(box,document.createTextNode(' '+name));$('providers').append(label);
});
$('about').onclick=$('more').onclick=()=>$('preferences').showModal();
$('preferences').onclose=()=>{if(dirty){dirty=false;navigate(tab,query)}};
const shared=new URLSearchParams(location.search).get('title')?.slice(0,60);
if(shared)navigate('search',shared);else navigate('首页');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notice('离线界面暂时不可用，仍可在线观看'));

