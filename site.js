'use strict';
const $=id=>document.getElementById(id);
const icons={
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a8 6 0 0 1 16 0v1Z',
 edit:'M15 5l4 4M4 20l4-1 13-13-3-3L5 16Z',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 play:'M6 4L20 12 6 20Z',plus:'M5 12H19M12 5V19',check:'M4 12l5 5L20 6',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
 heart:'M12 21 4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z',search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2',close:'M5 5l14 14M19 5L5 19',home:'M3 21V10L12 3l9 7v11h-6v-7H9v7Z',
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
const heroImages=$('spot').querySelectorAll('.art img');
const slides=[
  {title:'庆余年 第二季',year:'2024',genre:'古装',count:36,desc:'范闲回京，接手春闱，查办科场舞弊案。'},
  {title:'琅琊榜',year:'2015',genre:'古装',count:54,desc:'梅长苏重返金陵，辅佐靖王，重查赤焰旧案。'},
  {title:'繁花',year:'2023',genre:'都市',count:30,desc:'九十年代的上海，阿宝在黄河路上闯出名堂。'}
].map((item,i)=>({...item,type:'国产剧',image:heroImages[i]}));
const picks=new Map(slides.map(item=>[titleKey(item),item]));
function featured(item){
  const pick=picks.get(titleKey(item));
  return pick&&same(pick,item)?pick:null;
}
let slide=0, timer;
const categories=Array.from($('topics').children,b=>b.textContent);
let tab='首页',kind=0,query='',pg=1,cards=[],pending,filmRequest,selected=null,route=0,episode=0,hls=null;
let favorites=read('favorites',[]),recent=read('history',[]);
const oldSwitches=read('feeds',[]);
const enabled=feeds.map((_,i)=>oldSwitches[i]??(!oldSwitches.length||oldSwitches.some(Boolean)));
const playbackSpeeds=[0.5,0.75,1,1.25,1.5,1.75,2,2.5,3];
function summary(item){return {title:item.title,year:item.year||'',pic:item.pic||'',type:item.type||'',badge:item.badge||'',lang:item.lang}}
function liked(item){return favorites.some(x=>same(x,item))}
function episodeCount(item){
  const count=Number(item.badge?.match(/(?:更新至|第|全|更至)\s*0*(\d+)\s*[集话期]/)?.[1]);
  return count||0;
}
function noteUpdates(list){
  if(!favorites.length)return;
  let changed=false;
  for(const it of list){
    const count=episodeCount(it);
    if(!count||count>5000)continue;
    const hit=favorites.find(f=>same(f,it));
    if(!hit||count<=episodeCount(hit))continue;
    if(episodeCount(hit)||recent.some(x=>same(x,it)&&x.num+1<count))hit.newEpisode=true;
    hit.badge=it.badge;changed=true;
  }
  if(changed)save('favorites',favorites);
  return changed;
}
function banner(){
  const {title,type,year,count}=slides[slide];
  return {title,type,year,badge:'全'+count+'集',art:slide};
}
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
let warmTimer;
function manualSlides(){
  const connection=navigator.connection;
  return connection?.saveData||/2g|3g/.test(connection?.effectiveType)||matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function ensureArt(image,priority){
  image.fetchPriority=priority;
  if(!image.hasAttribute('src'))image.src=image.dataset.src;
}
function warmNext(){
  clearTimeout(warmTimer);
  if(manualSlides())return;
  const current=slide;
  warmTimer=setTimeout(()=>{
    if(current!==slide||document.hidden||$('spot').hidden||document.querySelector('dialog[open]'))return;
    const next=slides[(slide+1)%slides.length].image;
    if(!next.hasAttribute('src'))ensureArt(next,'low');
  },3200);
}
window.addEventListener('load',warmNext,{once:true});
function goSlide(n){
  slide=(n+slides.length)%slides.length;
  const {title,genre,desc,year,count}=slides[slide];
  ensureArt(slides[slide].image,'high');
  slides.forEach(({image},i)=>image.hidden=i!==slide);
  if(document.readyState==='complete')warmNext();
  $('edition').textContent=year+'　'+genre+'　全 '+count+' 集';$('heroName').textContent=title;
  $('synopsis').textContent=desc;
  Array.from($('dots').children).forEach((d,i)=>{
    d.classList.toggle('active',i===slide);
    d.setAttribute('aria-pressed',String(i===slide));
  });
  updateFav();clearInterval(timer);
  if(!manualSlides())timer=setInterval(()=>{
    if(!manualSlides()&&!document.hidden&&!document.querySelector('dialog[open]')&&!$('spot').matches(':hover,:focus-within')&&!$('spot').hidden)goSlide(slide+1);
  },9000);
}
slides.forEach(({title},i)=>{const d=btn('',()=>goSlide(i));d.setAttribute('aria-label',title);$('dots').append(d)});
$('prev').onclick=()=>goSlide(slide-1);$('next').onclick=()=>goSlide(slide+1);
let startX;
$('spot').ontouchstart=e=>startX=e.touches[0].clientX;
$('spot').ontouchend=e=>{const dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>55)goSlide(slide-Math.sign(dx))};
$('saveHero').onclick=()=>{toggleFav(banner());notice(liked(banner())?'已收藏':'已取消收藏')};
$('playHero').onclick=()=>openFilm(banner());goSlide(0);
const covers='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
    const img=e.target;covers.unobserve(img);img.src=img.dataset.source;
  }
},{rootMargin:'240px'}):null;
function poster(item,i){
  const card=btn('',()=>openFilm(item),'card');
  const cover=el('div','cover');
  const art=featured(item);
  const color=['#634d47','#313c5e','#465944','#734142','#514767','#415967'][i%6];
  cover.style.background=art?'url("'+(art.image.dataset.src||art.image.src)+'") '+(art===slides[2]?'67%':'50%')+' center / cover':
    'linear-gradient(175deg,'+color+'55,'+color+')';
  const fallback=el('strong');
  fallback.setAttribute('aria-hidden','true');
  if(item.title.length>12)setIcon(fallback,'play');
  else fallback.textContent=item.title;
  if(!art)cover.append(fallback);
  if(httpsURL(item.pic)){
    const img=el('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();
    const eager=i<(innerWidth<=630?3:6);
    if(eager||!covers){img.fetchPriority=eager?'high':'auto';img.src=item.pic}
    else{img.dataset.source=item.pic;covers.observe(img)}
    cover.append(img);
  }
  if(item.ep||item.badge)cover.append(el('b','',item.ep||item.badge));
  if(item.newEpisode)cover.append(el('em','rating','有更新'));
  card.append(cover,el('span','',item.title));
  if(item.info)catalog.caption(card,item);
  else card.append(el('small','',[item.year,item.type].filter(Boolean).join(' · ')));
  card.title=item.title;return card;
}
function historyCard(item,i){
  const row=el('div','history-entry');
  const remove=btn('',()=>{
    $('question').textContent='删除《'+item.title+'》的观看记录和进度？';
    $('yes').textContent='删除';
    $('yes').onclick=()=>{
      const index=recent.indexOf(item);
      $('confirm').close();
      if(index<0)return;
      recent.splice(index,1);
      forgetResume(item);
      save('history',recent);
      renderRecent();
      if(tab==='history')renderLocal();
      notice('已删除这条观看记录');
    };
    $('confirm').showModal();
  },'remove-history');
  remove.setAttribute('aria-label','删除《'+item.title+'》的观看记录');
  remove.title='删除这条记录';
  setIcon(remove,'trash');
  row.append(poster(item,i),remove);
  return row;
}
function renderRecent(){
  $('resume').hidden=tab!=='首页'||!recent.length;
  $('last').replaceChildren(...recent.slice(0,8).map(historyCard));
}
function renderLocal(){
  const items=tab==='saved'?favorites:recent;
  $('grid').replaceChildren(...items.map(tab==='saved'?poster:historyCard));$('message').textContent=items.length?'':tab==='saved'?'还没有收藏，点播放页的爱心即可加入。':'还没有观看记录。';
  $('change').hidden=!items.length;
}
let autoNext=read('auto',true);
let rememberProgress=read('remember',true);
let rememberTerms=read('rememberTerms',rememberProgress);
const available=()=>feeds.map((_,i)=>i).filter(i=>enabled[i]);
function addTo(collection,it){
  const match=collection.find(x=>same(x,it));
  if(!match){collection.push(it);return}
  if(!match.year)match.year=it.year;
  if(!match.pic)match.pic=it.pic;
  if(!match.badge)match.badge=it.badge;
  for(const line of it.routes)if(!match.routes.some(r=>r.index===line.index))match.routes.push(line);
}
// Store the next unconsumed page per feed. Failed requests never advance the cursor.
const resultsCache=new Map(),firstPageKey='lintv:home:v3';
let cursors=[],homeStamp=0,homePreferred=null,refreshing=false;
const REFRESH_MS=300000;
function keepList(key,home,partial=false){
  const entry={key,items:cards.slice(),next:cursors.slice(),preferred:homePreferred,stamp:Date.now(),partial,ttl:partial?30000:REFRESH_MS};
  resultsCache.delete(key);resultsCache.set(key,entry);
  if(resultsCache.size>10)resultsCache.delete(resultsCache.keys().next().value);
  if(home&&pg===1)try{
    const json=JSON.stringify(entry);
    if(json.length<420000)sessionStorage.setItem(firstPageKey,json);
  }catch{}
}
function readList(key,home){
  let entry=resultsCache.get(key);
  if(!entry&&home)try{
    const stored=JSON.parse(sessionStorage.getItem(firstPageKey));
    if(stored?.key===key&&Array.isArray(stored.items)&&stored.items.every(item=>
      item&&typeof item.title==='string'&&Array.isArray(item.routes)&&item.routes.length&&
      item.routes.every(l=>enabled[l.index]&&Array.isArray(l.eps)&&l.eps.length&&l.eps.every(ep=>httpsURL(ep.url)))))entry=stored;
  }catch{}
  if(!entry||!Array.isArray(entry.next))return null;
  const age=Date.now()-entry.stamp;
  if(age>=0&&age<entry.ttl)return entry;
  // Keep showing recent titles during a refresh, but never start playback with expired URLs.
  if(home&&pg===1&&age>=0&&age<6*3600000){
    return {...entry,stale:true,items:entry.items.map(summary)};
  }
  return null;
}
function paintGrid(start=0){
  const grid=$('grid');
  if(!start){grid.querySelectorAll('img[data-source]').forEach(img=>covers?.unobserve(img));grid.replaceChildren()}
  grid.append(...cards.slice(start).map((it,i)=>poster(it,start+i)));
  grid.setAttribute('aria-busy','false');
}
function loadButton(){
  $('load').hidden=!cursors.some(Boolean);$('load').textContent='加载更多';
}
async function browse(append=false,force=false,quiet=false){
  pending?.abort();pending=new AbortController();
  const signal=pending.signal,sources=available(),home=!query;
  const term=query.replace(/\s+/g,''),key=JSON.stringify([sources,kind,pg,term]);
  const original=cards.length,oldPages=cursors,oldWinner=homePreferred;
  let resume=false;
  refreshing=quiet;
  if(!append){
    const prev=!force&&readList(key,home);
    if(prev){
      cards=prev.items.slice();cursors=prev.next.slice();homePreferred=prev.preferred;
      if(home)homeStamp=prev.stamp;
      paintGrid();$('message').textContent='';loadButton();
      if(prev.stale)return browse(false,true,true);
      if(!prev.partial)return;
      resume=true;
    }
    if(!resume){
      cursors=feeds.map((_,i)=>enabled[i]?pg:0);homePreferred=null;
      if(!quiet){cards=[];paintGrid()}
    }
  }
  $('load').hidden=true;
  if(!quiet&&!resume)$('message').textContent='正在查询…';
  if(!sources.length){$('message').textContent='请在「我的 → 片源管理」中开启片源。';return}
  if(!append&&!quiet&&!resume)$('grid').setAttribute('aria-busy','true');
  let success=0,won=false;
  const failedFeeds=new Set();
  const attempt=async index=>{
    const page=cursors[index];
    if(!page||signal.aborted)return;
    try{
      const {list,pages}=await apiList(index,term,kind,page,signal);
      if(signal.aborted)return;
      noteUpdates(list);
      success++;
      cursors[index]=page<pages?page+1:0;
      const previous=cards.length;
      if(home&&list.length){
        const set=[];
        for(const item of list)addTo(set,item);
        if(!append)cards=set;
        else for(const item of set)addTo(cards,item);
        if(!append||cards.length>previous){
          won=true;homeStamp=Date.now();homePreferred=index;
          paintGrid(append?previous:0);
          $('message').textContent='';if(!append)keepList(key,true);
          loadButton();refreshing=false;pending.abort();
        }
      }else if(!home&&list.length){
        for(const item of list)addTo(cards,item);
        if(cards.length>previous)paintGrid(previous);
        $('message').textContent='';
        if(!append&&cards.length)keepList(key,false,true);
      }
    }catch{if(!signal.aborted)failedFeeds.add(index)}
  };
  const start=append?original:0;
  for(let pass=0;pass<3&&!signal.aborted;pass++){
    const ids=bySpeed([1,0,5,6,7,2,4,3].filter(i=>cursors[i]&&enabled[i]&&!failedFeeds.has(i)&&(!resume||cursors[i]===1)));
    if(!ids.length)break;
    if(home){
      ids.sort((a,b)=>Number(b===homePreferred)-Number(a===homePreferred));
      // Give the previous winner a head start before trying two other feeds.
      await runBatch(ids,signal,async i=>{
        const rank=ids.indexOf(i);
        if(rank===1||rank===2)await new Promise(done=>setTimeout(done,rank===1?260:650));
        await attempt(i);
      });
    }else await runBatch(ids,signal,attempt);
    if(won||cards.length>start||!success||!append)break;
  }
  if(signal.aborted)return;
  refreshing=false;
  $('grid').setAttribute('aria-busy','false');
  if(quiet){homeStamp=Date.now();cursors=oldPages;homePreferred=oldWinner;loadButton();return}
  // A failed feed alone shouldn't keep "load more" visible after the last good page.
  if(success)for(const id of failedFeeds)cursors[id]=0;
  if(!append&&!home&&cards.length)keepList(key,false);
  loadButton();
  if(cards.length===start){
    $('message').textContent=!success?'暂时无法访问片库，请重试。':append?'本批没有新片名。':'没有找到匹配的可播放条目，试试缩短剧名。';
    if(!success){$('load').hidden=false;$('load').textContent='重试'}
  }
}
function refreshVisible(){
  if(document.hidden||!navigator.onLine||document.querySelector('dialog[open]')||document.body.classList.contains('finding'))return;
  if(tab==='首页'&&pg===1&&!refreshing&&homeStamp&&Date.now()-homeStamp>=REFRESH_MS&&scrollY<80&&cards.length&&available().length){
    browse(false,true,true);
  }
  if(catalog.active)catalog.refresh();
  if(tab==='saved')checkSavedUpdates();
}
let checkedSaved=0;
async function checkSavedUpdates(){
  // Compare public recent listings locally, without sending a list of private favorites.
  if(!favorites.length||!available().length||Date.now()-checkedSaved<REFRESH_MS)return;
  checkedSaved=Date.now();
  pending?.abort();pending=new AbortController();
  const signal=pending.signal;
  const jobs=preferredLines(available()).slice(0,2);
  let changed=false;
  await runBatch(jobs,signal,async id=>{
    try{
      const {list}=await apiList(id,'',0,1,signal);
      if(!signal.aborted&&noteUpdates(list))changed=true;
    }catch{}
  });
  if(!signal.aborted&&changed&&tab==='saved')renderLocal();
}
setInterval(refreshVisible,30000);
document.addEventListener('visibilitychange',refreshVisible);
window.addEventListener('online',refreshVisible);

function navigate(where,text=''){
  covers?.disconnect();
  $('grid').setAttribute('aria-busy','false');
  pending?.abort();tab=where;query=text;pg=1;kind=Math.max(0,categories.indexOf(where)-1);
  const local=['history','saved'].includes(tab);
  $('topics').classList.toggle('local-page',local||tab==='me');
  $('library').hidden=tab==='me';
  $('profile').hidden=tab!=='me';
  $('spot').hidden=tab!=='首页';
  $('heading').textContent=local?(tab==='saved'?'我的收藏':'观看历史'):where==='search'?(query?'“'+query+'” 的搜索结果':'搜索影视'):'国产热播';
  $('query').value=text;$('load').hidden=true;$('load').textContent='加载更多';
  $('change').hidden=false;$('change').textContent=local?'清空':query?'重新搜索':'换一批';setIcon($('change'),local?'':'refresh');
  catalog.close();
  for(const b of document.querySelectorAll('[data-go]'))b.classList.toggle('active',b.dataset.go===tab);
  for(const b of $('topics').children)b.classList.toggle('active',b.textContent===tab);
  renderRecent();window.scrollTo(0,0);
  if(recent.length&&(tab==='history'||tab==='me'))warmResumePlayer();
  if(tab==='me')renderProfile();
  else if(categories.indexOf(where)>0)catalog.open();
  else if(local){renderLocal();if(tab==='saved')checkSavedUpdates()}
  else if(where==='search'&&!text){$('grid').replaceChildren();$('message').textContent='在上方输入片名，搜索多个来源。';$('change').hidden=true;$('query').focus()}
  else browse();
}
for(const b of $('topics').children)b.onclick=()=>navigate(b.textContent);
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));
$('load').onclick=()=>{if(catalog.active)return catalog.more();if(!cards.length)return browse(false,true);pg++;browse(true)};
$('change').onclick=()=>{
  if(catalog.active)return catalog.reset();
  if(['saved','history'].includes(tab)){
    $('question').textContent='确定清空'+$('heading').textContent+'？';
    $('yes').textContent='清空';
    $('yes').onclick=()=>{if(tab==='saved'){favorites=[];save('favorites',[])}else{recent=[];save('history',[]);forgetResume()}$('confirm').close();renderLocal();renderRecent();updateFav()};
    $('confirm').showModal();
  }else{pg=query?1:pg%8+1;browse(false,true)}
};
const video=$('film'),screenBox=$('screen');
let tracking=false,started=0,playID=0,loadLib,failureTimer;
let startingAt=0,tryNext=null,frameId=null,progressTimer;

const preferNative=!!video.canPlayType('application/vnd.apple.mpegurl')&&
  (/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)||/Apple Computer/.test(navigator.vendor)||!window.MediaSource);
// Initial order from browser playlist checks. Local playback results take precedence.
const initialRank=[1,6,7,5,2,0,3,4];
const quality=read('lineQuality',{}),day=86400000;
function recordLine(id,event,ms=0){
  const key=feeds[id][1],now=Date.now();
  const stat=quality[key]||(quality[key]={});
  if(event==='frame'){
    stat.ms=stat.ms?Math.round(stat.ms*.6+ms*.4):Math.round(ms);
    stat.at=now;
    stat.failures=Math.max(0,(stat.failures||0)-1);
  }else if(event==='fail'){
    stat.failures=Math.min(5,(stat.failures||0)+1);stat.failedAt=now;
  }else if(event==='stall')stat.stalledAt=now;
  else if(event==='unstable')stat.unstableAt=now;
  else if(event==='ad')stat.adAt=now;
  else if(event==='flag')stat.flaggedAt=now;
  else if(event==='unflag')delete stat.flaggedAt;
  try{localStorage.setItem('lintv:lineQuality',JSON.stringify(quality))}catch{}
}
function routeScore({index}){
  const stat=quality[feeds[index][1]]||{},now=Date.now();
  const rank=initialRank.indexOf(index);
  const measured=stat.at>now-7*day;
  const startup=measured?Math.min(stat.ms,12000):1400+rank*220;
  return startup+(backupLines.has(index)&&!measured?15000:0)
    +(stat.adAt>now-7*day||stat.flaggedAt>now-7*day?40000:0)
    +(stat.unstableAt>now-1800000?16000:stat.stalledAt>now-1800000?2500:0)
    +(stat.failedAt>now-day?(stat.failures||0)*4000:0)
    +(stat.failedAt>now-120000&&stat.failedAt>(stat.at||0)?60000:0);
}
function preferredLines(ids){
  return [...ids].sort((a,b)=>routeScore({index:a})-routeScore({index:b}));
}
function recentlyStuck(id){
  const stat=quality[feeds[id]?.[1]],cutoff=Date.now()-1800000;
  return !!stat&&(stat.unstableAt>cutoff||stat.stalledAt>cutoff||
    (stat.failedAt>cutoff&&stat.failedAt>(stat.at||0)));
}
function inspectPlaylist(id,body){
  if(typeof body==='string'&&body.trimStart().startsWith('#EXTM3U')&&
    /#EXT-X-(?:CUE-OUT|SCTE35|DATERANGE:.*(?:scte|interstitial))|(?:^|\/)(?:ads?|adverts?|guanggao)(?:\/|[_-])/im.test(body)){
    recordLine(id,'ad');
  }
}
let buffering;
function playerInView(){
  return !document.hidden||document.pictureInPictureElement===video||video.webkitPresentationMode==='picture-in-picture';
}

function matchingEpisode(eps,ep,index){
  const exact=eps.findIndex(e=>norm(e.name)===norm(ep.name));
  if(exact>=0)return exact;
  const number=s=>{
    const label=norm(s);
    const arabic=label.match(/^(?:第|ep)?0*(\d+)(?:集|话|期)?$/)?.[1];
    if(arabic)return arabic;
    const cn=label.match(/^第([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])[集话期]$/)?.[1];
    if(!cn)return;
    const digits='零一二三四五六七八九',[a,b]=cn.split('十');
    return String(b===undefined?digits.indexOf(a):(a?digits.indexOf(a):1)*10+digits.indexOf(b));
  };
  const num=number(ep.name);
  if(num)return eps.findIndex(e=>number(e.name)===num);
  return eps.length===1&&index===0&&mediaGroup(selected.type)==='movie'?0:-1;
}
function track(){
  if(!tracking||video.seeking||!selected||!rememberProgress||!Number.isFinite(video.currentTime))return;
  const line=selected.routes[route],ep=line?.eps[episode];if(!ep)return;
  recent=recent.filter(x=>!same(x,selected));
  recent.unshift({...summary(selected),ep:ep.name,num:episode,time:video.ended?0:Math.floor(video.currentTime),src:line.index,
    duration:Number.isFinite(video.duration)?Math.round(video.duration):0,updated:Date.now(),finished:video.ended});
  recent=recent.slice(0,60);save('history',recent);
}
function stop(){
  playbackStats?.probe?.abort();
  track();tracking=false;playID++;clearTimeout(failureTimer);clearTimeout(buffering);clearInterval(progressTimer);
  playbackStats=null;
  tryNext=null;
  if(frameId!==null){video.cancelVideoFrameCallback(frameId);frameId=null}
  video.onloadedmetadata=video.onplaying=video.onerror=video.ontimeupdate=video.onpause=video.onended=null;
  video.onwaiting=video.onstalled=video.onseeking=video.onseeked=video.onplay=null;
  hls?.destroy();hls=null;video.pause();video.removeAttribute('src');video.load();
}
function drawLines(){
  $('lines').replaceChildren(...selected.routes.map((l,i)=>btn(feeds[l.index][0],()=>{
    if(i===route)return;
    const ep=selected.routes[route].eps[episode],match=matchingEpisode(l.eps,ep,episode);
    if(match===-1){$('status').textContent='这条线路没有匹配的剧集，请换一条线路。';return}
    play(i,match,tracking?video.currentTime:(playbackStats?.resumeAt||0),newSession());
  },'chip'+(i===route?' active':''))));
  window.playerUI?.update();
}
function drawEpisodes(){
  const eps=selected.routes[route].eps;
  $('eps').replaceChildren(...eps.map((ep,j)=>btn(ep.name,()=>play(route,j),j===episode?'active':'')));
  $('eps').querySelector('.active')?.scrollIntoView({block:'nearest'});
  $('epName').textContent='选集 · '+eps.length;
  $('nextEp').disabled=episode>=eps.length-1;
  window.playerUI?.update();
}
function loadHls(priority='auto'){
  if(window.Hls)return Promise.resolve();
  if(!loadLib)loadLib=new Promise((ok,fail)=>{
    const s=el('script'),sw=navigator.serviceWorker;
    const firstVisit=sw&&!sw.controller;
    s.fetchPriority=priority;s.src='./vendor/hls.light.min.js';
    s.onload=()=>{
      ok();
      // The first script request can precede the worker's control of this page.
      if(firstVisit)sw.ready.then(reg=>reg.active?.postMessage('keep-player')).catch(()=>{});
    };
    s.onerror=()=>{loadLib=null;fail()};
    document.head.append(s);
  });return loadLib
}
function warmResumePlayer(){
  if(!preferNative&&window.MediaSource&&!navigator.connection?.saveData&&!document.hidden&&!loadLib&&!window.Hls)
    loadHls().catch(()=>{});
}
// Prepare only the local decoder, never prefetch third-party playlists or video.
if(!preferNative&&window.MediaSource){
  const warm=()=>{
    if(!document.hidden&&!loadLib&&!window.Hls)loadHls('low').catch(()=>{});
  };
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('#playHero,.card,#resumeLast,#watched button'))warm();
  },{passive:true});
  window.addEventListener('load',()=>{
    const c=navigator.connection;
    if(c?.saveData||c?.type==='cellular'||/2g|3g/.test(c?.effectiveType))return;
    setTimeout(()=>window.requestIdleCallback?requestIdleCallback(warm,{timeout:3000}):warm(),1300);
  },{once:true});
}
// Save one verified route per recent title, separately from transferable history.
const resumeTTL=day,resumeCount=8;
function resumeLines(){
  const rows=read('resumeLines',[]),now=Date.now();
  return Array.isArray(rows)?rows.slice(0,resumeCount).filter(r=>r&&typeof r.title==='string'&&
    r.until>now&&r.until<=now+resumeTTL&&Number.isInteger(r.index)&&enabled[r.index]&&
    feeds[r.index]?.[1]===r.host&&recent.some(x=>same(x,r)&&x.src===r.index)):[];
}
function writeResume(rows){
  try{
    if(rows.length)localStorage.setItem('lintv:resumeLines',JSON.stringify(rows));
    else localStorage.removeItem('lintv:resumeLines');
  }catch{} // Optional cache. History and playback must still work without it.
}
function forgetResume(item){
  writeResume(item?resumeLines().filter(r=>!same(r,item)):[]);
}
function rememberLine(line){
  if(!rememberProgress||line.cached||!enabled[line.index]||line.unavailable)return;
  const record={title:selected.title,year:selected.year,type:selected.type,index:line.index,
    host:feeds[line.index][1],eps:line.eps,lang:line.lang||selected.lang,until:Date.now()+resumeTTL};
  if(JSON.stringify(record).length>65536)return;
  writeResume([record,...resumeLines().filter(r=>!same(r,selected))].slice(0,resumeCount));
}
function cachedResume(last){
  if(!rememberProgress||!Number.isInteger(last?.src)||!enabled[last.src])return;
  const stat=quality[feeds[last.src][1]],now=Date.now();
  if(stat&&(stat.failedAt>now-120000&&stat.failedAt>(stat.at||0)||
     stat.flaggedAt>now-7*day||stat.adAt>now-7*day))return;
  const row=resumeLines().find(r=>r.index===last.src&&same(r,last));
  if(!Array.isArray(row?.eps)||!row.eps.length||!row.eps.every(ep=>typeof ep?.name==='string'&&
    typeof ep.url==='string'&&httpsURL(ep.url)===ep.url&&/\.(m3u8|mp4|m4v)(?:[?#]|$)/i.test(ep.url)))return;
  return {index:row.index,eps:row.eps,lang:row.lang,cached:true};
}
writeResume(rememberProgress?resumeLines():[]);
// Other routes remain in memory for this tab only.
const recentRoutes=[];
function isMatch(x,item){
  return same(x,item)&&!String(x.type||'').includes('解说')&&
    (item.art===undefined||(x.year===item.year&&mediaGroup(x.type)==='series'));
}
function seedRoutes(item){
  const now=Date.now(),lines=[],ids=new Set();
  function add(routes){
    for(const line of routes||[]){
      if(!enabled[line.index]||ids.has(line.index)||line.unavailable)continue;
      ids.add(line.index);lines.push(line);
    }
  }
  add(item.routes);
  for(let i=recentRoutes.length-1;i>=0;i--)if(recentRoutes[i].expires<=now)recentRoutes.splice(i,1);
  add(recentRoutes.find(r=>isMatch(r,item))?.routes);
  // A home recommendation or a saved title can already be in a fresh catalogue response.
  if(item.year&&!item.routes?.length){
    for(const entry of [...resultsCache.values()].reverse()){
      if(now-entry.stamp>=entry.ttl)continue;
      const match=entry.items.find(x=>x.year===item.year&&isMatch(x,item));
      if(match)add(match.routes);
    }
  }
  return lines;
}
function keepRoutes(item){
  if(!item?.routes.length)return;
  let hit=recentRoutes.find(r=>same(r,item));
  if(!hit){
    hit={...summary(item),expires:Date.now()+REFRESH_MS,routes:[]};
    recentRoutes.unshift(hit);
    recentRoutes.length=Math.min(recentRoutes.length,8);
  }
  hit.routes=item.routes.filter(l=>!l.unavailable&&!l.cached);
}
// Use the active HLS loader's rolling window. No parallel downloads or disk cache.
function rollingBuffer(engine,network){
  let bytesPerSecond=0,ceiling=engine.config.maxMaxBufferLength,applied=ceiling;
  function tune(){
    const cfg=engine.config;
    const save=network?.saveData||/2g/.test(network?.effectiveType);
    const mobile=network?.type==='cellular'||network?.effectiveType==='3g';
    const budget=(save?12:mobile?24:48)*1024*1024;
    const active=tracking&&!video.paused&&!video.ended;
    // Preserve a lower limit imposed by hls.js after a buffer quota error.
    if(cfg.maxMaxBufferLength<applied)ceiling=cfg.maxMaxBufferLength;
    const target=active?(save?24:mobile?75:120):15;
    const seconds=bytesPerSecond?Math.floor(budget/bytesPerSecond):target;
    applied=Math.min(ceiling,target,Math.max(12,seconds));
    cfg.maxMaxBufferLength=applied;
    cfg.maxBufferLength=applied;
    cfg.maxBufferSize=budget;
    cfg.backBufferLength=save||mobile?15:30;
  }
  engine.on(Hls.Events.FRAG_BUFFERED,(_, {frag})=>{
    if(frag.type!=='main'||!Number.isFinite(frag.sn)||!frag.stats.total||!frag.duration)return;
    const rate=frag.stats.total/frag.duration;
    bytesPerSecond=bytesPerSecond ? .75*bytesPerSecond+.25*rate : rate;
    tune();
  });
  network?.addEventListener?.('change',tune);
  engine.on(Hls.Events.DESTROYING,()=>network?.removeEventListener?.('change',tune));
  tune();
  return tune;
}
let playbackStats;
function newSession(){
  return {tried:new Set(),urls:new Set(),stalls:0,lastSwitch:-Infinity,samples:new Map()};
}
function lineCost(line,url,session){
  const history=routeScore(line),sample=session.samples.get(url);
  const measured=typeof lineTest==='undefined'?0:lineTest.cost(sample,window.playerUI?.rate||1);
  // A good first response alone must not erase repeated stalls or ad flags.
  return measured+Math.min(history,sample?.count?2500:10000)*.045+(recentlyStuck(line.index)?2200:0)+
    (history>=40000?18000:0);
}
function optionsFor(ep,n,session){
  const options=new Map();
  for(const [line,l] of selected.routes.entries()){
    if(!enabled[l.index]||l.unavailable||session.tried.has(l.index))continue;
    if(selected.lang&&l.lang&&l.lang!==selected.lang)continue;
    const match=matchingEpisode(l.eps,ep,n);
    if(match<0)continue;
    const url=l.eps[match].url;
    if(session.urls.has(url))continue;
    const cost=lineCost(l,url,session);
    // Several catalogues can point to the exact same file. Such an alias
    // must not bypass either a bad playback record or the retry limit.
    const current=options.get(url);
    if(current){
      const penalized=recentlyStuck(l.index)||routeScore(l)>=40000;
      if(penalized)current.cost=Math.max(current.cost,cost);
    }
    else options.set(url,{line,match,url,cost});
  }
  return [...options.values()].sort((a,b)=>a.cost-b.cost);
}
async function play(line,n,seek=0,session,begin=performance.now()){
  stop();const seq=playID;
  const automatic=!session;
  session??=newSession();
  playbackStats=session;
  session.resumeAt=seek;
  const {tried,urls}=session;
  window.playerUI?.resetMedia();
  startingAt=begin;
  route=line;episode=Math.min(n,selected.routes[route].eps.length-1);
  const network=navigator.connection,slow=/2g|3g/.test(network?.effectiveType);
  if(automatic&&typeof lineTest!=='undefined'){
    const target=selected.routes[route].eps[episode],index=episode;
    const controller=session.probe=new AbortController();
    drawLines();drawEpisodes();$('download').hidden=true;
    $('status').textContent='正在测试同集线路 · '+target.name;
    window.playerUI?.testing?.();
    const choices=()=>optionsFor(target,index,session);
    const results=await lineTest.run(()=>choices().map(o=>o.url),()=>selected.finding,
      seek,controller,!!network?.saveData||/2g/.test(network?.effectiveType));
    if(seq!==playID||!screenBox.open)return;
    session.probe=null;session.samples=results;
    session.tested=[...results.values()].filter(r=>r.count&&!r.bad).length;
    const best=choices()[0];
    if(best){route=best.line;episode=best.match}
    window.playerUI?.endTesting?.();
  }
  const ep=selected.routes[route].eps[episode];
  const id=selected.routes[route].index;
  let tuneBuffer;
  tried.add(selected.routes[route].index);
  urls.add(ep.url);
  drawLines();drawEpisodes();screenBox.scrollTop=0;
  $('status').textContent=(tried.size>1?'自动换线 · ':'正在加载 · ')+feeds[selected.routes[route].index][0]+' '+ep.name+'…';
  $('download').hidden=!/\.mp4([?#]|$)/i.test(ep.url);
  let failed=false,shown=false,pausedByUser=false,requested=0,lastByte=0;
  let lastPosition=seek,stallStart=0;
  let recentStalls=[],seekedAt=-Infinity,capUntil=0;
  let clock=0,movedAt=0,reported=false,lastGapAt=-Infinity;
  const position=()=>tracking?(video.currentTime||lastPosition):seek;
  function offerRecovery(terminal=false){
    if(seq!==playID||!screenBox.open||pausedByUser||video.ended)return;
    const alternative=candidateLine(false);
    window.playerUI?.recovery?.(feeds[id][0],alternative?feeds[alternative.index][0]:'',terminal,()=>{
      if(seq!==playID||!canRecover())return;
      if(alternative&&selected.routes.includes(alternative)&&retry(false,alternative))return;
      play(route,episode,position());
    });
  }
  $('meta').textContent=[selected.year,selected.type].filter(Boolean).join(' · ');
  function shownFrame(){
    if(seq!==playID||shown||failed)return;
    if(seek>0&&video.seeking&&video.requestVideoFrameCallback){
      frameId=video.requestVideoFrameCallback(shownFrame);return;
    }
    // A poster frame can arrive before a native resume seek has completed.
    shown=true;
    if(selected.routes[route].unavailable){
      delete selected.routes[route].unavailable;
      keepRoutes(selected);
    }
    if(performance.now()-requested<15000)recordLine(id,'frame',performance.now()-requested);
    if(!pausedByUser&&tracking)$('status').textContent='';
    const elapsed=((performance.now()-startingAt)/1000).toFixed(2);
    $('meta').textContent=[selected.year,selected.type,feeds[selected.routes[route].index][0]+'线路',(video.requestVideoFrameCallback?'首帧 ':'起播 ')+elapsed+' 秒'].filter(Boolean).join(' · ');
  }
  function canRecover(){
    return seq===playID&&screenBox.open&&!pausedByUser&&!video.ended&&playerInView()&&
      navigator.onLine!==false&&!window.playerUI?.hold();
  }
  function candidateLine(early){
    for(const option of optionsFor(ep,episode,session)){
      const l=selected.routes[option.line],sample=session.samples.get(option.url);
      if(sample?.bad)continue;
      if(early){
        const stats=quality[feeds[l.index][1]],now=Date.now();
        if(stats&&(stats.unstableAt>now-1800000||stats.flaggedAt>now-7*day||
          stats.adAt>now-7*day||stats.failedAt>now-120000))continue;
      }
      return l;
    }
  }
  function retry(early=false,chosen=null){
    if(!canRecover())return false;
    const fresh=selected.routes[route].fresh;
    if(fresh&&!early&&!chosen){
      const match=matchingEpisode(fresh.eps,ep,episode);
      if(match>=0&&!urls.has(fresh.eps[match].url)){
        selected.routes[route]=fresh;
        play(route,match,position(),session,tracking?performance.now():begin);
        return true;
      }
    }
    const candidate=chosen||candidateLine(early);
    if(!candidate){
      // A backup can fail before its first playable frame. Give the last
      // working route one bounded restart instead of stranding the viewer.
      const prior=session.previous;
      if(!early&&!tracking&&prior&&!session.reloaded&&enabled[prior.id]){
        const index=selected.routes.findIndex(l=>l.index===prior.id&&!l.unavailable);
        const match=index<0?-1:matchingEpisode(selected.routes[index].eps,ep,episode);
        if(match>=0){
          session.reloaded=true;
          play(index,match,seek,session);
          return true;
        }
      }
      return false;
    }
    if(tracking){
      session.lastSwitch=performance.now();
      if(!failed)session.previous={id};
    }
    play(selected.routes.indexOf(candidate),matchingEpisode(candidate.eps,ep,episode),position(),session,tracking?performance.now():begin);
    return true;
  }
  function clearWait(){
    clearTimeout(buffering);stallStart=0;tryNext=null;
  }
  function resetClock(){
    clock=video.currentTime;movedAt=performance.now();
    window.playerUI?.clearRecovery?.();
    if(reported){reported=false;clearWait();$('status').textContent=''}
  }
  function recoverFrozen(){
    if(reported||failed||video.paused||!canRecover())return;
    reported=true;
    if(retry())return;
    // Only one reload per viewing session, even if the same media hangs again.
    if(!session.reloaded){
      session.reloaded=true;
      play(route,episode,video.currentTime||lastPosition,session);
      return;
    }
    tryNext=()=>reported&&!video.paused&&retry();
    offerRecovery(true);
    $('status').textContent='播放仍未恢复，请切换线路或重试。';
    $('status').append(btn('从当前进度重试',()=>{
      if(seq===playID)play(route,episode,video.currentTime||lastPosition);
    },'soft'));
  }
  function checkProgress(){
    if(seq!==playID||failed||!tracking)return;
    if(video.paused||!canRecover()||Math.abs(video.currentTime-clock)>.08){
      resetClock();return;
    }
    // Some native HLS stalls never fire waiting or seeked, even with readyState 4.
    if(reported)return;
    const now=performance.now(),elapsed=now-movedAt;
    if(elapsed>=1500){
      // Native HLS can wait forever at a discontinuity despite having the
      // next segment. Cross only a confirmed sub-second gap, never a seek.
      if(!hls&&!video.seeking&&now-lastGapAt>10000){
        const t=video.currentTime,ranges=video.buffered;
        for(let i=0;i<ranges.length;i++){
          const start=ranges.start(i);
          if(start<=t&&t<ranges.end(i)-.08)break;
          if(start<=t)continue;
          if(start-t<=.5&&ranges.end(i)-start>.25){
            lastGapAt=now;
            try{video.currentTime=start+.04;return}catch{}
          }
          break;
        }
      }
      offerRecovery();
    }
    // With a measured backup we can leave a silent source sooner, without
    // interrupting a seek or bouncing between lines on a short hiccup.
    if(elapsed>=(slow?4000:2400)&&!video.seeking&&now-session.lastSwitch>15000){
      const backup=candidateLine(true);
      if(backup){
        const match=matchingEpisode(backup.eps,ep,episode);
        const sample=session.samples.get(backup.eps[match].url);
        if(sample?.count&&!sample.incomplete&&sample.load<1&&!recentlyStuck(backup.index)){
          if(!stallStart)session.stalls++;
          recordLine(id,'stall');
          if(retry(true,backup))return;
        }
      }
    }
    if(elapsed<(slow?7500:5000))return;
    if(stallStart&&performance.now()-stallStart<(slow?8000:5500))return;
    if(!stallStart){session.stalls++;recordLine(id,'stall');window.playerUI?.updateStreamInfo?.()}
    recoverFrozen();
  }
  function watchBuffer(){
    if(!tracking||video.paused||video.seeking||video.ended||failed||stallStart||video.readyState>=3)return;
    const at=video.currentTime;
    stallStart=performance.now();
    const afterSeek=stallStart-seekedAt<900;
    const switchingBoost=window.playerUI?.switchingBoost;
    let counted=false,marked=false,penalized=false,adjusted=false;
    const limit=slow?7500:5000;
    const stillWaiting=()=>!video.paused&&!video.seeking&&video.readyState<3&&Math.abs(video.currentTime-at)<.2;
    function check(){
      if(seq!==playID||!stallStart)return;
      if(!stillWaiting()){clearWait();return}
      if(!canRecover()){
        if(seq===playID&&!video.paused){stallStart=performance.now();buffering=setTimeout(check,1500)}
        return;
      }
      const now=performance.now(),elapsed=now-stallStart;
      if(elapsed<150){buffering=setTimeout(check,160-elapsed);return}
      if(!counted&&!afterSeek){
        counted=true;session.stalls++;window.playerUI?.updateStreamInfo?.();
        recentStalls=recentStalls.filter(s=>now-s.at<60000);
        recentStalls.push({at:stallStart,duration:0});
      }
      if(counted&&!adjusted&&(elapsed>=600||recentStalls.length>=2)){
        adjusted=true;
        // Leave automatic quality selection on, but avoid immediately jumping back up.
        if(hls?.autoLevelEnabled&&hls.levels.length>1){
          const level=hls.currentLevel>=0?hls.currentLevel:hls.loadLevel;
          if(level>hls.minAutoLevel&&hls.maxAutoLevel>=level){
            hls.autoLevelCapping=level-1;
            hls.nextAutoLevel=hls.maxAutoLevel;
            capUntil=now+45000;
          }
        }
      }
      if(counted)recentStalls[recentStalls.length-1].duration=elapsed;
      const lost=recentStalls.reduce((sum,s)=>sum+s.duration,0);
      const frequent=counted&&((recentStalls.length>=4&&lost>=750)||
        (recentStalls.length>=3&&lost>=1400)||
        (recentStalls.length>=2&&elapsed>=500&&lost>=2000));
      // Count stalls normally, but let a temporary speed change settle before switching sources.
      if(frequent&&!marked&&(!switchingBoost||elapsed>=600)){
        marked=true;recordLine(id,'unstable');
        if(now-session.lastSwitch>=30000){
          if(retry(true))return;
          tryNext=()=>stillWaiting()&&retry(true);
        }
      }
      if(elapsed>=2500&&!penalized&&!marked){penalized=true;recordLine(id,'stall')}
      if(elapsed<limit){buffering=setTimeout(check,Math.min(limit-elapsed+10,500));return}
      recoverFrozen();
    }
    buffering=setTimeout(check,160);
  }
  function fail(){
    if(seq!==playID||failed)return;
    failed=true;clearTimeout(failureTimer);clearWait();
    selected.routes[route].unavailable=true;
    if(selected.routes[route].cached)forgetResume(selected);
    const cached=recentRoutes.find(r=>same(r,selected));
    if(cached)cached.routes=cached.routes.filter(l=>l.index!==id);
    recordLine(id,'fail');
    if(retry())return;
    tryNext=retry;
    $('status').textContent='这条线路无法播放。请切换下方线路或点选剧集重试。';
    offerRecovery(true);
  }
  function watchStartup(){
    if(seq!==playID||failed||tracking||pausedByUser)return;
    if(!canRecover()){
      failureTimer=setTimeout(watchStartup,1500);return;
    }
    const receiving=lastByte&&performance.now()-lastByte<1500;
    if((receiving||(!seek&&video.readyState>0))&&performance.now()-requested<8500){
      failureTimer=setTimeout(watchStartup,1600);return;
    }
    recordLine(id,'stall');
    if(retry())return;
    tryNext=()=>!tracking&&retry();
    offerRecovery();
    failureTimer=setTimeout(()=>{
      if(seq!==playID||tracking||pausedByUser)return;
      if(canRecover())fail();else watchStartup();
    },8000);
  }
  // The viewer's timer includes decoder setup. A source's score and timeout must not.
  function beginRequest(){
    requested=performance.now();
    failureTimer=setTimeout(watchStartup,slow?6500:3800);
  }
  video.onerror=fail;
  video.onloadedmetadata=()=>{
    if(seq!==playID)return;
    failed=false;
    const position=window.playerUI?.initialTime(seek)??seek;
    if(position>0&&video.duration>position+(tried.size>1?0:5)&&Math.abs(video.currentTime-position)>.35)
      video.currentTime=position;
    $('status').textContent=video.paused?'轻点视频中的播放键开始观看。':'';
  };
  video.onplaying=()=>{
    if(seq!==playID||video.paused)return;
    const opening=!tracking;
    const previous=recentStalls[recentStalls.length-1];
    if(previous&&previous.at===stallStart)previous.duration=performance.now()-stallStart;
    failed=false;clearTimeout(failureTimer);clearWait();$('status').textContent='';tracking=true;started=Date.now();track();
    if(opening){
      resetClock();
      progressTimer=setInterval(checkProgress,500);
      rememberLine(selected.routes[route]);
    }
    tuneBuffer?.();
    if(!video.requestVideoFrameCallback)shownFrame()
  };
  if(video.requestVideoFrameCallback)frameId=video.requestVideoFrameCallback(shownFrame);
  video.onwaiting=video.onstalled=watchBuffer;
  video.onseeking=()=>{clearWait();recentStalls=[];resetClock()};
  video.onseeked=()=>{seekedAt=performance.now();watchBuffer()};
  video.onpause=()=>{
    if(!video.paused)return;
    if(!video.error){pausedByUser=true;clearWait();clearTimeout(failureTimer)}
    tuneBuffer?.();
    track();
  };
  video.onplay=()=>{
    if(pausedByUser&&!tracking){clearTimeout(failureTimer);failureTimer=setTimeout(watchStartup,slow?6500:3800)}
    pausedByUser=false;resetClock();
  };
  video.ontimeupdate=()=>{
    if(tracking&&video.currentTime>0)lastPosition=video.currentTime;
    if(capUntil&&performance.now()>=capUntil&&hls&&hls.mainForwardBufferInfo?.len>=10){
      hls.autoLevelCapping=-1;capUntil=0;
    }
    if(Date.now()-started>5000){track();started=Date.now()}
  };
  video.onended=()=>{track();if(window.playerUI?.end())return;if(autoNext&&!$('nextEp').disabled)play(route,episode+1)};
  function start(){
    if(window.playerUI?.hold()){clearTimeout(failureTimer);$('status').textContent='定时已结束，点播放继续。';return}
    video.play().catch(e=>{if(e.name==='NotAllowedError'&&seq===playID){pausedByUser=true;clearTimeout(failureTimer);$('status').textContent='轻点视频中的播放键开始观看。'}})
  }
  const resume=recent.find(x=>same(x,selected)&&matchingEpisode(selected.routes[route].eps,{name:x.ep},x.num)===episode);
  const startPosition=seek>0&&(!resume?.duration||seek+5<resume.duration)?seek:-1;
  function nativePlay(){
    // Give native HLS the target before it chooses the first segment. Keep
    // loadedmetadata as a fallback for players that ignore media fragments.
    const fragment=preferNative&&startPosition>0&&!ep.url.includes('#')?'#t='+startPosition:'';
    beginRequest();video.preload='auto';video.src=ep.url+fragment;start();
  }
  if(!/\.m3u8([?#]|$)/i.test(ep.url)||preferNative){
    nativePlay();
  }else try{
    await loadHls();if(seq!==playID)return;
    if(!window.Hls?.isSupported()){
      if(video.canPlayType('application/vnd.apple.mpegurl'))return nativePlay();
      return fail();
    }
    const policy=Hls.DefaultConfig.fragLoadPolicy.default;
    const lastFragment=new Map();
    hls=new Hls({
      startPosition,enableWorker:true,startFragPrefetch:true,
      abrBandWidthFactor:.8,abrBandWidthUpFactor:.65,maxStarvationDelay:1.5,
      fLoader:class extends Hls.DefaultConfig.loader{
        load(context,config,callbacks){
          // Retry one silent segment before the old 10 s deadline. Keep the
          // library's full timeout for retries and downloads already in progress.
          const type=context.frag?.type,key=[context.url,context.rangeStart,context.rangeEnd].join('|');
          const repeated=lastFragment.get(type)===key;
          lastFragment.set(type,key);
          if(!repeated&&context.frag?.sn!=='initSegment'&&
             (hls?.mainForwardBufferInfo?.len||0)<10*video.playbackRate){
            config.loadPolicy={...config.loadPolicy,maxTimeToFirstByteMs:slow?6000:4200};
          }
          super.load(context,config,callbacks);
        }
      },
      maxBufferLength:15,maxMaxBufferLength:120,backBufferLength:30,
      fragLoadPolicy:{default:{...policy,
        errorRetry:{...policy.errorRetry,retryDelayMs:250,maxRetryDelayMs:4000}
      }},
      xhrSetup(xhr,url){
        if(!shown)xhr.addEventListener('progress',()=>{if(!shown)lastByte=performance.now()});
        if(/\.m3u8(?:[?#]|$)/i.test(url))xhr.addEventListener('load',()=>{
          if(seq===playID&&(!xhr.responseType||xhr.responseType==='text'))inspectPlaylist(id,xhr.responseText);
        },{once:true});
      }
    });
    tuneBuffer=rollingBuffer(hls,network);
    hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal||(!shown&&[403,404,410].includes(d.response?.code)))fail()});
    hls.on(Hls.Events.MANIFEST_PARSED,()=>{if(seq===playID)start()});
    beginRequest();hls.loadSource(ep.url);hls.attachMedia(video);
  }catch{fail()}
}
// The first series has both numbered and unnumbered catalogue entries.
// Do not strip arbitrary numbers from titles, or mix the two 1995 series.
function firstSeriesLanguage(item){
  if(item.year!=='1995'||mediaGroup(item.type)!=='series')return;
  return /^刑事侦缉档案1?(国语|粤语)$/.exec(titleKey(item))?.[1];
}
function openFilm(item){
  if(!available().length){notice('请在「我的 → 片源管理」中开启片源');return}
  const openAt=performance.now();
  if(item.newEpisode){delete item.newEpisode;save('favorites',favorites)}
  if(!preferNative&&!window.Hls)loadHls().catch(()=>{});
  filmRequest?.abort();filmRequest=new AbortController();const signal=filmRequest.signal;
  selected={...summary(item),routes:seedRoutes(item)};
  route=episode=0;updateFav();$('now').textContent=item.title;$('eps').replaceChildren();$('lines').replaceChildren();
  $('status').textContent='正在查找可播放线路…';$('meta').textContent=[item.year,item.type].filter(Boolean).join(' · ');
  $('nextEp').disabled=true;$('download').hidden=true;$('epName').textContent='选集';
  screenBox.showModal();screenBox.scrollTop=0;
  window.playerUI?.open();
  const last=recent.find(x=>same(x,item));
  const match=l=>last?.ep?matchingEpisode(l.eps,{name:last.ep},last.num):(last?.num||0);
  const playable=l=>{
    if(selected.lang&&l.lang&&l.lang!==selected.lang)return false;
    const n=match(l);return n>=0&&n<l.eps.length;
  };
  const priority=preferredLines(available());
  const language=firstSeriesLanguage(item);
  selected.lang=language||item.lang||last?.lang;
  selected.routes=selected.routes.filter(l=>!selected.lang||!l.lang||l.lang===selected.lang);
  const queryTitle=language?'刑事侦缉档案':item.title.replace(/\s+/g,'');
  const matchesLine=x=>{
    if(selected.lang&&x.lang&&x.lang!==selected.lang)return false;
    if(!language)return isMatch(x,item);
    if(x.year!==item.year||mediaGroup(x.type)!=='series'||(x.lang&&x.lang!==language))return false;
    if(isMatch(x,item))return true;
    return x.routes[0].eps.length===20&&(firstSeriesLanguage(x)===language||
      (titleKey(x)===queryTitle&&x.lang===language));
  };
  if(last){
    const saved=cachedResume(last);
    if(saved&&playable(saved)&&!selected.routes.some(l=>l.index===saved.index&&playable(l))){
      selected.routes=selected.routes.filter(l=>l.index!==saved.index);
      selected.routes.unshift(saved);
    }
    const pos=priority.indexOf(last.src);
    if(pos>0&&!recentlyStuck(last.src)&&routeScore({index:last.src})<12000)priority.unshift(...priority.splice(pos,1));
  }
  // A prior catalogue check only influences lookup order. The current
  // episode's measurements decide which of the returned routes to play.
  const preferModu=language==='粤语'&&(!last||last.num===0)&&priority.includes(5)&&
    !recentlyStuck(5)&&routeScore({index:5})<12000;
  if(preferModu)priority.unshift(...priority.splice(priority.indexOf(5),1));
  else if(last&&recentlyStuck(last.src))priority.sort((a,b)=>Number(recentlyStuck(a))-Number(recentlyStuck(b)));
  const needed=priority.filter(id=>!selected.routes.some(l=>l.index===id&&!l.cached&&playable(l)));
  // Schedule known matches in the first batch even for a cold history entry.
  if(language)needed.sort((a,b)=>Number([0,4,5].includes(b))-Number([0,4,5].includes(a)));
  if(last&&needed.includes(last.src)&&routeScore({index:last.src})<40000)
    needed.unshift(...needed.splice(needed.indexOf(last.src),1));
  selected.finding=needed.length>0;
  let launched=false;
  const begin=()=>{
    if(launched||signal.aborted||!selected.routes.some(playable))return;
    launched=true;
    selected.routes.sort((a,b)=>priority.indexOf(a.index)-priority.indexOf(b.index));
    keepRoutes(selected);
    const best=selected.routes.find(playable);
    play(selected.routes.indexOf(best),match(best),last?.time||0,undefined,openAt);
  };
  begin();
  runBatch(needed,signal,async id=>{
    let items;
    try{({list:items}=await apiList(id,queryTitle,0,1,signal))}catch{return}
    if(signal.aborted)return;
    const evidence=items.find(x=>matchesLine(x)&&playable(x.routes[0]));
    if(!evidence)return;
    const idx=selected.routes.findIndex(l=>l.index===id);
    const fresh=evidence.routes[0];
    if(idx<0)selected.routes.push(fresh);
    else if(launched&&idx===route&&!playbackStats?.probe){
      const current=selected.routes[idx].eps[episode];
      const n=matchingEpisode(fresh.eps,current,episode);
      if(n>=0&&fresh.eps[n].url===current.url){
        const redraw=n!==episode||fresh.eps.length!==selected.routes[idx].eps.length||
          fresh.eps.some((ep,i)=>ep.name!==selected.routes[idx].eps[i].name);
        selected.routes[idx]=fresh;
        episode=n;if(redraw)drawEpisodes();
        if(tracking)rememberLine(fresh);
      }else selected.routes[idx].fresh=fresh;
    }
    else selected.routes[idx]=fresh;
    keepRoutes(selected);
    if(!selected.pic)selected.pic=evidence.pic;
    if(!launched)begin();else if(!tryNext?.())drawLines();
  }).then(()=>{
    if(signal.aborted)return;
    selected.finding=false;
    if(launched)return;
    if(selected.routes.some(playable)){begin();return}
    $('status').textContent=last?'暂未找到上次观看的剧集，请搜索其他版本。':'未找到匹配的播放线路。';
    $('lines').append(btn('搜索其他版本',()=>{screenBox.close();navigate('search',item.title.split(' ')[0])},'soft'));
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
video.addEventListener('seeked',track);
document.addEventListener('visibilitychange',()=>{if(document.hidden)track()});
screenBox.onclose=()=>{window.playerUI?.close();filmRequest?.abort();stop();selected=null;renderRecent();if(tab==='saved'||tab==='history')renderLocal();if(tab==='me')renderProfile()};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
async function share(title){
  const url=new URL('./',location.href);if(title)url.searchParams.set('title',title);
  try{if(navigator.share)await navigator.share({title:title||'Linema',url:url.href});
    else{await navigator.clipboard.writeText(url.href);if(screenBox.open)$('status').textContent='已复制分享链接';else window.alert('已复制网址')}
  }catch(e){if(e.name!=='AbortError')window.prompt('复制网址',url.href)}
}
$('share').onclick=()=>share(selected.title);
const shared=new URLSearchParams(location.search).get('title')?.slice(0,256);
if(shared)navigate('search',shared);else navigate('首页');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notice('离线界面暂时不可用，仍可在线观看'));

