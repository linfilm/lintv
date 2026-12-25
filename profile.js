'use strict';

// Keep the local record format independent from the future CloudBase session.
// No login SDK or remote storage is active in this release.
const profileRecords=(()=>{
  const format='linema-library-v1';
  function entry(item,watch){
    if(!item||typeof item.title!=='string'||!item.title.trim()||item.title.length>512)throw Error('title');
    const clean={title:item.title.trim(),year:/^\d{4}$/.test(item.year)?String(item.year):'',
      type:typeof item.type==='string'?item.type.slice(0,20):'',badge:typeof item.badge==='string'?item.badge.slice(0,16):''};
    if(watch){
      if(!Number.isSafeInteger(item.num)||item.num<0||item.num>100000||!Number.isFinite(item.time)||item.time<0||item.time>31536000)throw Error('position');
      Object.assign(clean,{num:item.num,time:Math.floor(item.time),finished:item.finished===true,
        ep:typeof item.ep==='string'?item.ep.slice(0,36):'',
        updated:Number.isSafeInteger(item.updated)&&item.updated>0&&item.updated<=Date.now()+300000?item.updated:0,
        duration:Number.isSafeInteger(item.duration)&&item.duration>0&&item.duration<=31536000?item.duration:0});
    }
    return clean;
  }
  function snapshot(){
    return {format,created:new Date().toISOString(),favorites:favorites.map(it=>entry(it,false)),history:recent.map(it=>entry(it,true))};
  }
  function prepare(data){
    if(data?.format!==format||!Array.isArray(data.history)||!Array.isArray(data.favorites)||data.history.length>60||data.favorites.length>5000)throw Error('format');
    const saved=favorites.slice(),watched=recent.slice();
    const key=it=>norm(it.title)+'|'+it.year;
    const known=new Set(saved.map(key));
    for(const raw of data.favorites){
      const clean=entry(raw,false);
      if(!known.has(key(clean))){saved.push(clean);known.add(key(clean))}
    }
    for(const raw of data.history){
      const clean=entry(raw,true),i=watched.findIndex(it=>same(it,clean));
      if(i===-1)watched.push(clean);
      else if(clean.updated>(watched[i].updated||0))watched[i]={...watched[i],...clean};
    }
    watched.sort((a,b)=>(b.updated||0)-(a.updated||0));
    return {saved,watched:watched.slice(0,60)};
  }
  function commit({saved,watched}){
    // Roll back the first write if the second one exceeds the browser's quota.
    const old=localStorage.getItem('lintv:favorites');
    localStorage.setItem('lintv:favorites',JSON.stringify(saved));
    try{localStorage.setItem('lintv:history',JSON.stringify(watched))}
    catch(error){
      if(old===null)localStorage.removeItem('lintv:favorites');
      else localStorage.setItem('lintv:favorites',old);
      throw error;
    }
    favorites=saved;recent=watched;
    forgetResume();
    updateFav();renderRecent();renderProfile();
  }
  return {snapshot,prepare,commit};
})();

function profileTime(seconds){
  const pad=x=>String(x).padStart(2,'0');
  return (seconds>=3600?Math.floor(seconds/3600)+':':'')+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60);
}
function renderProfile(){
  $('nickname').textContent=read('nickname','')||'我的放映厅';
  $('favCount').textContent=favorites.length;
  $('watchCount').textContent=recent.length;
  $('autoPlay').checked=autoNext;
  $('keepProgress').checked=rememberProgress;
  $('keepTerms').checked=rememberTerms;
  $('defaultSpeed').value=String(window.playerUI.rate);
  $('feedCount').textContent=available().length+' / '+feeds.length+' 已启用';
  const last=recent[0];
  $('meResume').hidden=!last;
  $('exportData').disabled=!recent.length&&!favorites.length;
  $('lastCover').replaceChildren();
  if(!last){$('resumeLast').onclick=null;return}
  if(httpsURL(last.pic)){
    const img=el('img');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=last.pic;$('lastCover').append(img);
  }
  $('lastTitle').textContent=last.title;
  $('lastPosition').textContent=[last.ep,last.finished?'本集已看完':last.time?'上次看到 '+profileTime(last.time):'从头播放'].filter(Boolean).join(' · ');
  $('lastProgress').hidden=!last.duration;
  $('lastProgress').value=last.finished?100:last.duration?100*last.time/last.duration:0;
  $('resumeLast').onclick=()=>openFilm(last);
}
$('rename').onclick=()=>{
  $('newName').value=read('nickname','');
  $('nameDialog').showModal();$('newName').focus();$('newName').select();
};
$('nameForm').onsubmit=e=>{
  e.preventDefault();save('nickname',$('newName').value.trim());$('nameDialog').close();renderProfile();
};
$('autoPlay').onchange=e=>{autoNext=e.target.checked;save('auto',autoNext)};
$('keepProgress').onchange=e=>{
  rememberProgress=e.target.checked;
  if(!rememberProgress)forgetResume();
  save('rememberTerms',rememberTerms);save('remember',rememberProgress);
};
$('keepTerms').onchange=e=>{rememberTerms=e.target.checked;save('rememberTerms',rememberTerms)};
for(const n of playbackSpeeds)$('defaultSpeed').add(new Option(n+'×',String(n)));
$('defaultSpeed').onchange=e=>{window.playerUI.rate=Number(e.target.value)};
$('chooseFeeds').onclick=()=>{
  const order=preferredLines(feeds.map((_,i)=>i));
  const recommended=order.find(i=>enabled[i]);
  $('feedList').replaceChildren(...order.map(i=>{
    const name=feeds[i][0];
    const line=el('label','',name),box=el('input');
    if(i===recommended)line.append(el('small','recommended','推荐'));
    box.type='checkbox';box.setAttribute('role','switch');box.checked=!!enabled[i];
    box.onchange=()=>{
      enabled[i]=box.checked;save('feeds',enabled);
      if(!enabled[i])writeResume(resumeLines());
      resultsCache.clear();try{sessionStorage.removeItem(firstPageKey)}catch{}
      const best=order.find(id=>enabled[id]);
      $('feedList').querySelector('.recommended')?.remove();
      if(best!==undefined){
        const target=$('feedList').children[order.indexOf(best)];
        target.insertBefore(el('small','recommended','推荐'),target.lastChild);
      }
      renderProfile();
    };
    line.append(box);return line;
  }));
  $('sourcesDialog').showModal();
};
$('accountEntry').onclick=()=>{
  $('backupStatus').textContent='';
  $('accountDialog').showModal();
};
$('exportData').onclick=()=>{
  try{
    const blob=new Blob([JSON.stringify(profileRecords.snapshot())],{type:'application/json'});
    const link=el('a');
    link.href=URL.createObjectURL(blob);link.download='Linema-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    $('backupStatus').textContent='已生成备份，请将 JSON 文件保存到安全的位置。';
  }catch{$('backupStatus').textContent='备份生成失败，原有记录未变。'}
};
$('importData').onclick=()=>$('backupFile').click();
$('backupFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{
    if(file.size>4*1024*1024)throw Error('size');
    const data=JSON.parse(await file.text());
    const merged=profileRecords.prepare(data);
    if(!$('accountDialog').open)return;
    $('question').textContent='合并备份中的 '+data.favorites.length+' 个收藏和 '+data.history.length+' 条历史？同一部作品保留较新进度，历史最多保留最近 60 条。';
    $('yes').textContent='合并';
    $('yes').onclick=()=>{
      $('confirm').close();
      try{
        profileRecords.commit(merged);
        $('backupStatus').textContent='已合并。现有 '+favorites.length+' 个收藏、'+recent.length+' 条观看记录。';
      }catch{$('backupStatus').textContent='保存失败，请检查浏览器存储空间。'}
    };
    $('confirm').showModal();
  }catch{$('backupStatus').textContent='无法读取。请选择 4 MB 以内的 Linema 备份文件。'}
};
