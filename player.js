// LinTV player UI. The original video element is kept across layout and episode changes.
(()=>{
'use strict';
const view=$('viewer'),surface=$('touchPad'),range=$('scrub'),panel=$('playerPanel'),items=$('panelItems');
const labels={
  pause:'M8 5v14M9 5v14M15 5v14M16 5v14',
  skip:'M15 4a9 9 0 1 0 5.5 6 M15 1v4h5', full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  volume:'M3 9v6h4l5 4V5L7 9zM16 9q3 3 0 6m3-9q6 6 0 12',
  muted:'M3 9v6h4l5 4V5L7 9zM16 10l5 5m0-5-5 5',
  watch:'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6l3 2M9 1h6',
  rate:'M5 19a10 10 0 1 1 14 0H5M12 14l5-6m-4 6a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  more:'M4 11a1 1 0 1 1-.01 0M12 11a1 1 0 1 1-.01 0M20 11a1 1 0 1 1-.01 0',
  pip:'M3 5h18v14H3zM12 11h6v5h-6z',
  forwardEp:'M5 5l10 7-10 7zM19 5v14',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 8v2'
};
Object.assign(icons,labels);
function icon(id,name,text){
  const b=$(id);if(text!==undefined)b.textContent=text;setIcon(b,name);
}
for(const [id,k] of Object.entries({collapse:'back',lockScreen:'lock',unlock:'unlock',rewind:'skip',forward:'skip',fullMode:'full',pipMode:'pip',optionsBtn:'more',goPrev:'forwardEp',goNext:'forwardEp',panelClose:'close'}))icon(id,k);
for(const id of ['goPrev','rewind'])$(id).querySelector('svg').style.transform='scaleX(-1)';
const speeds=playbackSpeeds;
let speed=read('speed',1),fit='contain',brightness=1,locked=false,sliding=false;
if(!speeds.includes(speed))speed=1;
let hideTimer,msgTimer,tapTimer,holdTimer,bufferTimer,timerTick,unlockTimer,deadline=0,afterEpisode=false,sleeping=false;
let menu='',gesture=null,lastTap=null,orientationLocked=false;
let cuts={intro:0,outro:0},advanced=false;
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
const wide=()=>view.classList.contains('wide');
const duration=()=>Number.isFinite(video.duration)?video.duration:0;
const activeList=()=>selected?.routes[route]?.eps||[];
function clock(sec){
  const n=Math.max(0,Math.floor(sec||0));
  return (n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
function hint(text,ms=1150){
  clearTimeout(msgTimer);
  $('feedback').textContent=text;$('feedback').hidden=false;
  if(ms)msgTimer=setTimeout(()=>$('feedback').hidden=true,ms);
}
function endCredits(){
  if(!cuts.outro||advanced||!tracking||sleeping||video.paused||video.seeking||sliding||gesture||
     !autoNext||afterEpisode||$('nextEp').disabled||duration()<cuts.intro+cuts.outro+30)return;
  if(duration()-video.currentTime<=cuts.outro){
    advanced=true;tracking=false;
    changeEp(episode+1);
    hint('已跳过片尾');
  }
}
function reveal(){
  clearTimeout(hideTimer);
  if(locked)return;
  view.classList.remove('quiet');
  if(!screenBox.open||menu||video.paused||sliding||gesture)return;
  hideTimer=setTimeout(()=>{if(!menu&&!video.paused&&!gesture&&!sliding)view.classList.add('quiet')},3200);
}
function showUnlock(){
  clearTimeout(unlockTimer);$('unlock').hidden=false;
  unlockTimer=setTimeout(()=>$('unlock').hidden=true,3000);
}
function controls(){
  if(locked){showUnlock();return}
  if(view.classList.contains('quiet'))reveal();
  else view.classList.add('quiet');
}
new MutationObserver(()=>{
  if(!wide()||!screenBox.open)return;
  const text=$('status').textContent;
  if(text.startsWith('自动换线')||text.startsWith('播放仍未恢复')||text.startsWith('这条线路')||text.startsWith('未找到')||text.startsWith('轻点')){
    if(!$('buffering').classList.contains('terminal')){ready();hint(text,2400)}
    reveal();
  }
}).observe($('status'),{childList:true});
function setLocked(yes){
  if(yes){clearTimeout(tapTimer);lastTap=null;restore()}
  locked=yes;view.classList.toggle('quiet',yes);$('unlock').hidden=!yes;
  if(yes){closePanel();hint('已锁定触控，轻点画面可解锁');showUnlock();clearTimeout(hideTimer)}
  else{clearTimeout(unlockTimer);reveal()}
}
function refreshPlay(){
  const paused=video.paused||video.ended;
  $('togglePlay').dataset.state=paused?'play':'pause';icon('togglePlay',paused?'play':'pause');
  $('togglePlay').setAttribute('aria-label',paused?'播放':'暂停');
}
function toggle(){
  if(playbackStats?.probe)return;
  if(!video.paused){video.pause();return}
  sleeping=false;
  if(!video.currentSrc&&!video.getAttribute('src')){
    if(activeList().length)play(route,episode,playbackStats?.resumeAt||0);
    else hint('正在查找线路');
    return;
  }
  if(video.error&&activeList().length){play(route,episode,video.currentTime||playbackStats?.resumeAt||0);return}
  video.play().catch(()=>hint('请重试或切换线路'));reveal();
}
function reflect(t=video.currentTime||0){
  const total=duration();
  range.disabled=!total;range.max=String(total||1);range.value=String(t);
  range.style.setProperty('--pos',total?Math.min(100,100*t/total)+'%':'0%');
  $('played').textContent=clock(t);$('length').textContent=clock(total);
  range.setAttribute('aria-valuetext',clock(t)+' / '+clock(total));
}
function seek(t,show=true){
  if(!duration()){hint('视频准备好后可调整进度');return}
  const time=clamp(t,0,Math.max(0,duration()-.05));
  try{video.currentTime=time;reflect(time);if(show)hint(clock(time)+' / '+clock(duration()),750)}
  catch{hint('此线路暂时无法拖动')}
  reveal();
}
function bufferedEnd(t){
  const ranges=video.buffered;
  for(let i=0;i<ranges.length;i++){
    if(ranges.start(i)<=t&&t<ranges.end(i))return ranges.end(i);
  }
  return 0;
}
function updateBuffer(){
  const total=duration(),end=total?bufferedEnd(video.currentTime):0;
  range.style.setProperty('--buf',end?Math.min(100,100*end/total)+'%':'0%');
  if(gesture?.boost)adjustBoost(end);
  if(menu==='more')updateStreamInfo();
}
function updateStreamInfo(){
  const info=$('streamInfo'),id=selected?.routes[route]?.index;
  if(!info||id===undefined||!playbackStats)return;
  const ahead=Math.floor(Math.max(0,bufferedEnd(video.currentTime)-video.currentTime));
  const tested=playbackStats.tested?' · 测得 '+playbackStats.tested+' 条线路':'';
  const text=feeds[id][0]+' · 已缓冲 '+ahead+' 秒 · 本次卡顿 '+playbackStats.stalls+' 次'+tested;
  if(info.textContent!==text)info.textContent=text;
}
function preview(t){
  const delta=Math.round(t-video.currentTime);
  const cached=bufferedEnd(t)?' · 已缓冲':'';
  hint((delta>=0?'快进 ':'后退 ')+Math.abs(delta)+' 秒'+cached+'\n'+clock(t)+' / '+clock(duration()),0);reflect(t);
}
function sound(){
  const m=video.muted||!video.volume;icon('mute',m?'muted':'volume');
  $('mute').setAttribute('aria-label',m?'取消静音':'静音');
  $('loudness').value=m?'0':String(video.volume);
  $('loudness').style.setProperty('--pos',(m?0:100*video.volume)+'%');
}
function volume(n){
  const val=clamp(n,0,1);
  try{video.volume=val;if(Math.abs(video.volume-val)>.01)throw Error();video.muted=!val;hint('音量 '+Math.round(val*100)+'%',650)}
  catch{hint('请使用设备的音量键',900)}
}
function applyRate(){
  video.defaultPlaybackRate=speed;video.playbackRate=speed;
  icon('rateBtn','rate',speed===1?'倍速':speed+'×');
}
function timerLabel(){
  const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  const label=afterEpisode?'本集结束':deadline?clock(remaining):'定时';
  if($('sleepBtn').textContent!==label||!$('sleepBtn').querySelector('svg'))icon('sleepBtn','watch',label);
  $('sleepBtn').classList.toggle('ticking',!!(deadline||afterEpisode));
}
function cancelTimer(){
  deadline=0;afterEpisode=false;clearInterval(timerTick);timerLabel();
}
function sleep(){
  cancelTimer();sleeping=true;video.pause();track();
  if(locked)setLocked(false);
  closePanel();reveal();hint('定时结束，已停止播放',3500);
}
function tick(){
  if(deadline&&Date.now()>=deadline)sleep();
  else if(deadline)timerLabel();
}
function setTimer(minutes){
  cancelTimer();sleeping=false;
  if(minutes==='end')afterEpisode=true;
  else if(minutes){deadline=Date.now()+minutes*60000;timerTick=setInterval(tick,500)}
  timerLabel();closePanel();
  hint(afterEpisode?'播完本集后停止':deadline?minutes+' 分钟后停止播放':'已关闭定时');
}
function changeEp(n){
  if(n<0||n>=activeList().length)return;
  sleeping=false;closePanel();play(route,n);
}
function update(){
  const list=activeList();
  $('goPrev').disabled=!list.length||!episode;
  $('goNext').disabled=episode>=list.length-1;
  $('playingTitle').textContent=[selected?.title,list[episode]?.name].filter(Boolean).join(' · ');
  if(menu==='episodes')renderPanel();
}
function closePanel(){
  menu='';$('panelShade').hidden=panel.hidden=true;view.classList.remove('panelOpen');reveal();
}
function choice(label,action,active=false){
  const b=btn(label,action,active?'active':'');b.setAttribute('aria-pressed',String(!!active));return b;
}
function renderPanel(){
  const keys={timer:'定时停止',rate:'播放倍速',more:'播放设置',episodes:'选集与线路',skip:'本剧片头片尾'};
  $('panelTitle').textContent=keys[menu];items.replaceChildren();
  if(menu==='timer'){
    for(const n of [15,30,45,60,90])items.append(btn(n+' 分钟',()=>setTimer(n)));
    items.append(choice('播完本集',()=>setTimer('end'),afterEpisode));
    const form=el('form','customSleep span'),num=el('input');
    num.type='number';num.inputMode='numeric';num.min='1';num.max='360';num.required=true;
    num.placeholder='自定义分钟数';num.setAttribute('aria-label','停止前的分钟数');
    form.append(num,el('button','','开始计时'));
    form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())setTimer(Number(num.value))};
    items.append(form,btn('关闭定时',()=>setTimer(0),'span'));
  }else if(menu==='rate'){
    for(const n of speeds)items.append(choice(n+'×',()=>{speed=n;save('speed',n);applyRate();closePanel();hint(n+'× 播放')},n===speed));
  }else if(menu==='skip'){
    const f=el('form','cutSettings span');
    for(const [key,label] of [['intro','片头'],['outro','片尾']]){
      const l=el('label','',label),input=el('input');
      input.type='number';input.name=key;input.inputMode='numeric';input.min='0';input.max='600';input.required=true;input.value=cuts[key];
      l.append(input,document.createTextNode('秒'));f.append(l);
    }
    f.append(el('p','span','填 0 关闭。下次从头播放时跳片头，自动连播时跳片尾。设置仅对本剧生效。'));
    const submit=el('button','span active','保存设置');f.append(submit);
    f.onsubmit=e=>{
      e.preventDefault();
      cuts={intro:Number(f.elements.intro.value),outro:Number(f.elements.outro.value)};
      save('cuts:'+norm(selected.title),cuts);closePanel();hint('已保存本剧设置');
    };
    items.append(f);
  }else if(menu==='more'){
    const info=el('p','span');info.id='streamInfo';items.append(info);updateStreamInfo();
    for(const [mode,label] of [['contain','适应画面'],['cover','铺满裁切'],['fill','拉伸填满']])
      items.append(choice(label,()=>{fit=mode;video.style.objectFit=mode;closePanel();hint(label)},mode===fit));
    items.append(choice(autoNext?'连播已开':'连播已关',()=>{autoNext=!autoNext;save('auto',autoNext);renderPanel()},autoNext));
    items.append(btn('片头片尾',()=>openPanel('skip')));
    items.append(btn('还原亮度',()=>{dim(1);closePanel()}));
      if(pipAvailable())items.append(btn(pipActive()?'退出画中画':'画中画',togglePip,'span'));
      else items.append(el('p','span','此浏览器未开放画中画，可试试系统全屏里的小窗按钮。'));
      const id=selected?.routes[route]?.index;
      if(id!==undefined){
        const flagged=quality[feeds[id][1]]?.flaggedAt>Date.now()-7*day;
        items.append(btn(feeds[id][0]+(flagged?' · 撤销标记':' · 标记广告或水印'),()=>{
          recordLine(id,flagged?'unflag':'flag');
          closePanel();hint(flagged?'已撤销标记':'7 天内降低该片源的推荐优先级',2400);
        },'span'));
      }
    if(typeof video.webkitEnterFullscreen==='function')items.append(btn('系统全屏',()=>{
      closePanel();try{video.webkitEnterFullscreen()}catch{hint('请在开始播放后再试')}
    }));
    if(typeof video.webkitShowPlaybackTargetPicker==='function')items.append(btn('隔空播放',()=>{closePanel();video.webkitShowPlaybackTargetPicker()}));
    items.append(el('p','span','双击画面暂停或继续播放，左右滑动调进度，长按临时加速。左侧上下滑调画面亮度，右侧调音量。iPhone 音量请用侧键。'));
  }else if(menu==='episodes'){
    const routes=el('div','span playerOptions routeStrip');
    selected?.routes.forEach((l,i)=>routes.append(choice(feeds[l.index][0],()=>{
      closePanel();if(i!==route)$('lines').children[i]?.click();
    },i===route)));
    items.append(routes);
    activeList().forEach((ep,i)=>items.append(choice(ep.name,()=>changeEp(i),i===episode)));
    if(!activeList().length)items.append(el('p','span',$('status').textContent||'暂无可选剧集'));
  }
}
function openPanel(key){
  if(menu===key)return closePanel();
  menu=key;clearTimeout(hideTimer);view.classList.add('panelOpen');
  $('panelShade').hidden=panel.hidden=false;renderPanel();panel.scrollTop=0;
  if(key==='episodes')items.querySelector(':scope > .active')?.scrollIntoView({block:'nearest'});
  $('panelClose').focus({preventScroll:true});
}
function dim(f){brightness=clamp(f,.25,1.4);view.style.setProperty('--brightness',brightness);hint('画面亮度 '+Math.round(brightness*100)+'%',700)}
let nativeMode=false;
const touchScreen=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
function syncLandscape(){
  const portrait=touchScreen&&innerHeight>innerWidth;
  const sideways=wide()&&portrait;
  if(view.classList.contains('sideways')!==sideways){
    restore();clearTimeout(tapTimer);lastTap=null;
    $('feedback').hidden=true;
    view.classList.toggle('sideways',sideways);
  }
  const label=wide()?'退出全屏':portrait?'横屏':'全屏';
  if($('fullMode').textContent!==label)icon('fullMode',wide()?'shrink':'full',label);
}
window.addEventListener('resize',syncLandscape);
syncLandscape();
function layout(expand){
  $('feedback').hidden=true;
  if(locked)setLocked(false);closePanel();
  screenBox.classList.toggle('cinema',expand);view.classList.toggle('wide',expand);
  syncLandscape();
  if(!expand&&orientationLocked){try{screen.orientation.unlock()}catch{}orientationLocked=false}
  screenBox.scrollTop=0;reveal();
}
async function full(){
  if(wide()){
    if(document.fullscreenElement===view)try{await document.exitFullscreen()}catch{}
    else if(document.webkitFullscreenElement===view)try{document.webkitExitFullscreen()}catch{}
    layout(false);return;
  }
  layout(true);
  try{
    if(view.requestFullscreen&&document.fullscreenEnabled)await view.requestFullscreen();
    else if(view.webkitRequestFullscreen&&document.webkitFullscreenEnabled)view.webkitRequestFullscreen();
    else throw Error();
    if(wide()&&screen.orientation?.lock&&touchScreen)try{
      await screen.orientation.lock('landscape');orientationLocked=true;
      if(!wide()){screen.orientation.unlock();orientationLocked=false}
    }catch{}
  }catch{ /* The in-page landscape layout is already active. */ }
}
function fullChange(){
  const elem=document.fullscreenElement||document.webkitFullscreenElement;
  if(elem===view)nativeMode=true;
  else if(nativeMode){nativeMode=false;layout(false)}
}
document.addEventListener('fullscreenchange',fullChange);
document.addEventListener('webkitfullscreenchange',fullChange);
function goBack(){
  if(menu){closePanel();return true}
  if(locked){setLocked(false);return true}
  if(wide()){full();return true}
  return false;
}
screenBox.addEventListener('cancel',e=>{if(goBack())e.preventDefault()});
// Keep the selected rate separate from the temporary long-press rate.
let boostChangedAt=-Infinity;
function temporaryRate(rate){
  if(video.playbackRate===rate)return;
  boostChangedAt=performance.now();
  video.playbackRate=rate;
}
function cancelBoost(){
  const g=gesture;
  if(!g?.boost||!g.fast)return;
  // Do not retry a speed that has already stopped the clock during this press.
  g.blocked=true;g.fast=false;
  temporaryRate(speed);
  hint('播放不畅 · 已恢复 '+speed+'×',0);
}
function displayedFrames(){
  const q=video.getVideoPlaybackQuality?.();
  return q?q.totalVideoFrames-q.droppedVideoFrames:0;
}
function adjustBoost(end){
  const g=gesture;
  if(!g?.boost||g.blocked||video.paused||video.ended||video.seeking)return;
  const target=speed>=2?3:2;
  const ahead=end-video.currentTime;
  const complete=end>0&&duration()>0&&end>=duration()-.05;
  // Use different start/stop thresholds so segment arrivals don't flap the rate.
  const reserve=target*(g.fast?1.5:preferNative?4:2.5);
  const fast=speed===target||(video.readyState>=3&&(complete||ahead>=reserve));
  if(g.fast===fast)return;
  g.fast=fast;
  if(fast){
    g.clock=video.currentTime;g.frames=displayedFrames();
    g.advancedAt=g.frameAt=performance.now();
  }
  temporaryRate(fast?target:speed);
  hint(fast?'快进  '+target+'×':'缓冲较少 · 保持 '+speed+'×',0);
}
function checkBoost(){
  const g=gesture;
  if(!g?.boost||g.blocked)return;
  // timeupdate/progress may both stop on a native decoder stall.
  if(g.fast){
    const now=performance.now(),frames=displayedFrames();
    if(video.currentTime>g.clock+.04){g.clock=video.currentTime;g.advancedAt=now}
    if(frames!==g.frames){g.frames=frames;g.frameAt=now}
    if(now-g.advancedAt>=700||(frames>0&&now-g.frameAt>=1000))return cancelBoost();
  }
  adjustBoost(bufferedEnd(video.currentTime));
}
function restore(){
  clearTimeout(holdTimer);
  if(gesture?.boost){
    clearInterval(gesture.monitor);
    temporaryRate(speed);
    $('feedback').hidden=true;
  }
  gesture=null;
}
function down(e){
  if(!e.isPrimary||e.button!==0||gesture||locked)return;
  clearTimeout(hideTimer);
  surface.setPointerCapture(e.pointerId);
  const bounds=surface.getBoundingClientRect();
  const rotated=view.classList.contains('sideways');
  const width=rotated?bounds.height:bounds.width,height=rotated?bounds.width:bounds.height;
  const fraction=(rotated?e.clientY-bounds.top:e.clientX-bounds.left)/width;
  gesture={x:e.clientX,y:e.clientY,rotated,fraction,width,height,at:video.currentTime||0,v:video.volume,b:brightness,axis:'',pointer:e.pointerId};
  holdTimer=setTimeout(()=>{
    if(gesture&&!gesture.axis&&!video.paused&&!video.seeking&&!locked){
      gesture.boost=true;
      adjustBoost(bufferedEnd(video.currentTime));
      gesture.monitor=setInterval(checkBoost,200);
    }
  },380);
}
function move(e){
  if(!gesture){if(e.pointerType==='mouse'&&locked)showUnlock();return}
  const g=gesture;
  if(g.pointer!==e.pointerId||g.boost)return;
  const x=g.rotated?e.clientY-g.y:e.clientX-g.x;
  const y=g.rotated?e.clientX-g.x:g.y-e.clientY;
  if(!g.axis){
    if(Math.max(Math.abs(x),Math.abs(y))<9)return;
    clearTimeout(holdTimer);clearTimeout(tapTimer);lastTap=null;
    g.axis=Math.abs(x)>Math.abs(y)?'x':'y';
  }
  if(g.axis==='x'){
    if(!duration()){hint('正在准备视频');return}
    const span=clamp(duration()*.2,60,240);
    g.target=clamp(g.at+x/g.width*span,0,duration());
    preview(g.target);
  }else if(g.fraction<.5)dim(g.b+y/g.height);
  else volume(g.v+y/g.height);
}
function up(e,cancel=false){
  if(locked){showUnlock();return}
  if(!gesture||gesture.pointer!==e.pointerId)return;
  const g=gesture;restore();
  if(g.boost){
    if(!view.classList.contains('quiet'))reveal();
    return;
  }
  if(g.axis||cancel)reveal();
  if(cancel){$('feedback').hidden=true;reflect();return}
  if(g.axis){
    if(g.target!=null)seek(g.target);return;
  }
  tap(e,e.pointerType==='mouse');
}
function tap(e,immediate){
  const now=performance.now(),x=e.clientX,y=e.clientY;
  const delay=e.pointerType==='mouse'?450:320;
  clearTimeout(tapTimer);
  if(lastTap&&now-lastTap.time<delay&&Math.hypot(x-lastTap.x,y-lastTap.y)<48){
    // A mouse click or the central play button already acted on the first tap.
    const handled=lastTap.immediate;
    lastTap=null;
    if(!handled)toggle();
    return;
  }
  lastTap={x,y,time:now,immediate};
  if(immediate)toggle();
  tapTimer=setTimeout(()=>{
    lastTap=null;
    if(!immediate&&screenBox.open&&!menu&&!locked)controls();
  },delay);
}
surface.onpointerdown=down;surface.onpointermove=move;
surface.onpointerup=e=>up(e);surface.onpointercancel=e=>up(e,true);
surface.onlostpointercapture=e=>{if(gesture)up(e,true)};
surface.oncontextmenu=e=>e.preventDefault();
$('togglePlay').onclick=e=>e.detail?tap(e,true):toggle();
$('rewind').onclick=()=>seek(video.currentTime-10);$('forward').onclick=()=>seek(video.currentTime+10);
$('fullMode').onclick=$('collapse').onclick=full;
$('goPrev').onclick=()=>changeEp(episode-1);$('goNext').onclick=()=>changeEp(episode+1);
$('mute').onclick=()=>{if(!video.volume)volume(.6);else video.muted=!video.muted;sound()};
$('loudness').oninput=e=>volume(+e.target.value);
$('rateBtn').onclick=()=>openPanel('rate');$('sleepBtn').onclick=()=>openPanel('timer');
$('optionsBtn').onclick=()=>openPanel('more');$('pickEpisodes').onclick=()=>openPanel('episodes');
$('lockScreen').onclick=()=>setLocked(true);$('unlock').onclick=()=>setLocked(false);
$('panelClose').onclick=$('panelShade').onclick=closePanel;
range.oninput=()=>{sliding=true;preview(+range.value)};
range.onchange=()=>{sliding=false;seek(+range.value)};
range.onpointercancel=()=>{sliding=false;$('feedback').hidden=true;reflect();reveal()};
range.onblur=()=>{if(sliding){sliding=false;seek(+range.value)}};
view.addEventListener('click',e=>{if(!surface.contains(e.target)&&!locked)reveal()});
view.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!gesture&&!locked)reveal()});
view.addEventListener('focusin',()=>{if(!locked)reveal()});
const pip=$('pipMode');
const pipActive=()=>document.pictureInPictureElement===video||video.webkitPresentationMode==='picture-in-picture';
const standardPip=()=>document.pictureInPictureEnabled&&typeof video.requestPictureInPicture==='function'&&!video.disablePictureInPicture;
function safariPip(){
  if(typeof video.webkitSetPresentationMode!=='function')return false;
  try{return !video.webkitSupportsPresentationMode||video.webkitSupportsPresentationMode('picture-in-picture')}
  catch{return false}
}
function pipAvailable(){return pipActive()||standardPip()||safariPip()}
function syncPip(){
  const active=pipActive();
  pip.hidden=!pipAvailable();
  pip.title=active?'退出画中画':'画中画';
  pip.setAttribute('aria-label',pip.title);
  pip.setAttribute('aria-pressed',String(active));
  pip.classList.toggle('active',active);
  if(menu==='more')renderPanel();
}
async function leavePip(){
  if(document.pictureInPictureElement===video)await document.exitPictureInPicture();
  else if(video.webkitPresentationMode==='picture-in-picture')video.webkitSetPresentationMode('inline');
}
async function togglePip(){
  closePanel();
  if(!pipActive()&&(!video.readyState||!video.videoWidth))return hint('请在画面出现后开启画中画');
  try{
    if(pipActive())await leavePip();
    else if(standardPip()){
      try{await video.requestPictureInPicture()}
      catch(e){
        if(e.name!=='NotSupportedError'||!safariPip())throw e;
        video.webkitSetPresentationMode('picture-in-picture');
      }
    }else if(safariPip())video.webkitSetPresentationMode('picture-in-picture');
    else hint('当前浏览器未开放画中画');
  }catch{hint('无法切换画中画，请检查浏览器权限或使用系统全屏',2500)}
  syncPip();reveal();
}
pip.onclick=togglePip;
for(const event of ['loadedmetadata','playing','enterpictureinpicture','leavepictureinpicture','webkitpresentationmodechanged','emptied']){
  video.addEventListener(event,syncPip);
}
syncPip();
function waiting(){
  cancelBoost();
  clearTimeout(bufferTimer);
  bufferTimer=setTimeout(()=>{if(!video.paused&&screenBox.open&&!video.ended)$('buffering').hidden=false},500)
}
const loader=$('buffering');
function recovery(source,next,terminal,action){
  if(locked||sliding||gesture||!screenBox.open)return;
  const label=source+(terminal?' · 播放中断':' · 缓冲中');
  const button=next?'换到'+next:'原进度重试';
  if(loader.dataset.action===label+button)return;
  clearTimeout(bufferTimer);
  loader.dataset.action=label+button;
  loader.classList.toggle('terminal',terminal);
  loader.replaceChildren(label,btn(button,()=>{if(!locked)action()}));
  loader.hidden=false;
}
function ready(){
  clearTimeout(bufferTimer);loader.hidden=true;
  if(loader.dataset.action){
    delete loader.dataset.action;loader.classList.remove('terminal');loader.textContent='加载中';
  }
}
video.addEventListener('waiting',waiting);video.addEventListener('playing',ready);
video.addEventListener('pause',ready);video.addEventListener('error',ready);
for(const event of ['pause','ended','error'])video.addEventListener(event,()=>{if(gesture?.boost)restore()});
video.addEventListener('volumechange',sound);
video.addEventListener('timeupdate',()=>{if(!sliding&&gesture?.axis!=='x')reflect();if(deadline)tick();endCredits()});
video.addEventListener('durationchange',()=>reflect());
for(const ev of ['progress','seeked','timeupdate','emptied'])video.addEventListener(ev,updateBuffer);
video.addEventListener('loadedmetadata',()=>{applyRate();reflect()});
for(const ev of ['pause','play','ended','emptied'])video.addEventListener(ev,()=>{refreshPlay();reveal()});
video.addEventListener('playing',()=>{tick();if(sleeping)video.pause()});
video.addEventListener('play',()=>{if(sleeping&&video.readyState>=2)sleeping=false});
document.addEventListener('visibilitychange',()=>{tick();restore();$('feedback').hidden=true});
window.addEventListener('pageshow',tick);
document.addEventListener('keydown',e=>{
  if(!screenBox.open||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'){if(goBack())e.preventDefault();return}
  if(locked||menu||e.target.tagName==='INPUT')return;
  if(e.key==='Tab'){reveal();return}
  const actions={' ':toggle,k:toggle,f:full,m:()=>$('mute').click(),arrowleft:()=>seek(video.currentTime-10),arrowright:()=>seek(video.currentTime+10),arrowup:()=>volume(video.volume+.05),arrowdown:()=>volume(video.volume-.05)};
  const act=actions[e.key.toLowerCase()];
  if(act){e.preventDefault();act();reveal()}
});
window.playerUI={
  testing(){hint('正在自动测速…',0);$('togglePlay').disabled=true},
  endTesting(){$('feedback').hidden=true;$('togglePlay').disabled=false},
  updateStreamInfo,recovery,
  clearRecovery(){if(loader.dataset.action)ready()},
  get switchingBoost(){return performance.now()-boostChangedAt<500},
  get rate(){return speed},
  set rate(value){if(speeds.includes(value)){speed=value;save('speed',speed);applyRate()}},
  update,
  open(){
    cuts=read('cuts:'+norm(selected.title),{intro:0,outro:0});
    sleeping=false;cancelTimer();update();refreshPlay();reflect();applyRate();sound();reveal();
  },
  initialTime(seek){
    if(seek>0||!cuts.intro||duration()<cuts.intro+cuts.outro+30)return seek;
    hint('已跳过片头 '+cuts.intro+' 秒');
    return cuts.intro;
  },
  resetMedia(){
    this.endTesting();
    advanced=false;
    restore();clearTimeout(tapTimer);lastTap=null;sliding=false;ready();
    $('feedback').hidden=true;range.style.setProperty('--buf','0%');reflect(0);applyRate();reveal();
  },
  hold(){tick();return sleeping},
  end(){
    tick();
    if(afterEpisode){sleep();return true}
    return sleeping
  },
  close(){
    this.endTesting();
    if(wide())full();
    closePanel();cancelTimer();sleeping=false;restore();clearTimeout(tapTimer);lastTap=null;
    ready();$('feedback').hidden=true;clearTimeout(hideTimer);
    if(pipActive())leavePip().catch(()=>{});
  }
};
video.controls=false;view.classList.add('enhanced');
})();
