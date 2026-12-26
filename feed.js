/* LinTV, 2026-12-25. Based on TVBox Web, Copyright (C) 2026 silverbullet-liang.
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Adapted source list, public metadata relay, buildUrl, apiList, parsePlayUrl
 * and parseEpBlock from index.html at adba21efd6ebc821a0d0d9816de1b7b6b79173bf.
 * LinTV uses a fixed HTTPS allowlist, JSON only and no external executable scripts. */
'use strict';
// The initial layout is embedded in index.html. Load secondary views without blocking first paint.
if(typeof document!=='undefined')document.querySelectorAll('link[data-screen]').forEach(link=>link.media='all');
const feeds=[
  ['非凡','api.ffzyapi.com',13,11,25,29,6,7,8,9],
  ['红牛','www.hongniuzy2.com',12,10,39,36,5,6,7,8],
  ['360','360zyzz.com',13,11,34,38,6,7,8,9],
  ['速播','subocj.com',14,10,33,24,6,12,7,8],
  ['暴风','bfzy2.tv',31,26,46,40,21,22,25,24],
  ['魔都','www.mdzyapi.com',26,15,34,1,10,11,12,13],
  ['虎牙','huyazy.net',20,14,38,24,9,11,10,12],
  ['金鹰','jyzyapi.com',20,14,36,24,9,11,10,12]
];
const relay='https://4ketf1jgc1nbd.doubaoapps.com/app/app_17hst8x2js8/cors/';
function httpsURL(value){
  try{const u=new URL(String(value));if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
  return '';
}
function parseEpBlock(b){
  const eps=[];
  for(const p of b.split('#')){
    const idx=p.indexOf('$');
    const url=httpsURL(p.substring(idx+1).trim());
    if(!url||!/[.](m3u8|mp4|m4v)(?:[?#]|$)/i.test(url))continue;
    eps.push({name:idx>0?p.substring(0,idx).trim().slice(0,36):'第'+(eps.length+1)+'集',url});
  }
  return eps;
}
function parsePlayUrl(pu){
  return String(pu||'').split('$$$').map(parseEpBlock).filter(e=>e.length)
    .sort((a,b)=>Number(/\.m3u8/i.test(b[0].url))-Number(/\.m3u8/i.test(a[0].url)))[0]||[];
}
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·：:，,《》！!、。\-]/g,'');
// Normalize season labels only. Preserve language, cut, year and sequel distinctions.
function titleKey(item){
  const digits='零一二三四五六七八九';
  let key=norm(item.title).replace(/第([一二三四五六七八九十]{1,3})季/g,(all,s)=>{
    const parts=s.split('十');
    if(parts.length===1)return s.length===1?'第'+digits.indexOf(s)+'季':all;
    if(parts.length!==2||parts.some(p=>p.length>1))return all;
    return '第'+((parts[0]?digits.indexOf(parts[0]):1)*10+(parts[1]?digits.indexOf(parts[1]):0))+'季';
  });
  if(item.year&&key.endsWith('('+item.year+')'))key=key.slice(0,-6);
  return key;
}
function mediaGroup(type){
  if(/短剧|古装仙侠|现代都市|反转爽/.test(type))return 'short';
  if(/综艺/.test(type))return 'show';
  if(/片|电影/.test(type))return 'movie';
  if(/动漫/.test(type))return 'anime';
  if(/剧$/.test(type))return 'series';
  return '';
}
function same(a,b){
  if(a.year&&b.year&&a.year!==b.year)return false;
  if(titleKey(a)!==titleKey(b))return false;
  const x=mediaGroup(a.type),y=mediaGroup(b.type);
  return !x||!y||x===y;
}
// Share a small pool of concurrent lookups. Never start queued jobs after navigation.
async function runBatch(jobs,signal,task,limit=3){
  let next=0;
  async function worker(){
    while(next<jobs.length&&!signal.aborted){
      const job=jobs[next++];
      await task(job);
    }
  }
  await Promise.all(Array.from({length:Math.min(jobs.length,limit)},worker));
}
const backupLines=new Set([0,3,4]);
const responseStats=new Map();
function bySpeed(ids){
  const cost=i=>{
    const sample=responseStats.get(i);
    if(!sample||Date.now()-sample.at>1800000)return 1200;
    return sample.ms;
  };
  return [...ids].sort((a,b)=>cost(a)-cost(b));
}
function buildUrl(src,params){
  return relay+'https://'+src[1]+'/api.php/provide/vod/?'+new URLSearchParams(params);
}
async function apiList(index,query,kind,page,outer,filter=null){
  const src=feeds[index], params={ac:'detail',pg:page};
  if(filter)Object.assign(params,filter);
  else if(query)params.wd=query;else params.t=src[kind+2];
  const controller=new AbortController(),cancel=()=>controller.abort();
  if(outer.aborted)cancel();
  outer.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,query?5000:7500),begin=performance.now();
  try{
    const r=await fetch(buildUrl(src,params),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!r.ok)throw Error('HTTP '+r.status);
    const data=await r.json();
    if(!Array.isArray(data.list))throw Error('格式异常');
    const list=[];
    for(const it of data.list.slice(0,80)){
      const title=String(it?.vod_name||'').trim();
      const type=String(it?.type_name||'').slice(0,20);
      if(!title||/伦理|理论片|情色|成人|写真|福利|解说|预告|擦边|三级|里番|资讯|公告|两性/.test(type)||/电影解说|影视解说|预告片/.test(title))continue;
      if(query&&!titleKey({title}).includes(titleKey({title:query})))continue;
      const eps=parsePlayUrl(it.vod_play_url);
      if(!eps.length)continue;
      const year=String(it.vod_year||'').match(/(?:19|20)\d\d/)?.[0]||'';
      const pic=httpsURL(String(it.vod_pic||'').replace(/^http:/,'https:'));
      const item={title,year,pic,type,badge:String(it.vod_remarks||'').slice(0,16),routes:[{index,eps}]};
      if(it.vod_lang==='国语'||it.vod_lang==='粤语')item.lang=item.routes[0].lang=it.vod_lang;
      if(filter)item.info=catalog.metadata(it,item);
      list.push(item);
    }
    responseStats.set(index,{at:Date.now(),ms:performance.now()-begin});
    const pages=Number(data.pagecount);
    return {list,pages:Number.isInteger(pages)&&pages>=0?pages:page+Number(data.list.length>=20)};
  }catch(error){
    if(!outer.aborted)responseStats.set(index,{at:Date.now(),ms:30000});
    throw error;
  }finally{clearTimeout(timer);outer.removeEventListener('abort',cancel)}
}

if(typeof module!=='undefined')module.exports={feeds,apiList,norm};
