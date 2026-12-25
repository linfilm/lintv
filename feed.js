/* LinTV, 2026-12-25. Based on TVBox Web, Copyright (C) 2026 silverbullet-liang.
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Adapted source list, public metadata relay, buildUrl, apiList, parsePlayUrl
 * and parseEpBlock from index.html at adba21efd6ebc821a0d0d9816de1b7b6b79173bf.
 * LinTV uses a fixed HTTPS allowlist, JSON only and no external executable scripts. */
'use strict';
const feeds=[
  ['非凡','api.ffzyapi.com',13,11,25,29,6,7,8,9],
  ['红牛','www.hongniuzy2.com',12,10,39,36,5,6,7,8],
  ['360','360zyzz.com',13,11,34,38,6,7,8,9],
  ['速播','subocj.com',14,10,33,24,6,12,7,8],
  ['暴风','bfzy2.tv',31,26,46,40,21,22,25,24]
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
  const timer=setTimeout(cancel,11500);
  try{
    const r=await fetch(buildUrl(src,params),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok)throw Error('HTTP '+r.status);
    const data=await r.json();
    if(!Array.isArray(data.list))throw Error('格式异常');
    const list=[];
    for(const it of data.list.slice(0,80)){
      const title=String(it?.vod_name||'').trim();
      const type=String(it?.type_name||'').slice(0,20);
      if(!title||/伦理|理论片|情色|成人|写真|福利|解说|预告|擦边|三级/.test(type))continue;
      if(query&&!norm(title).includes(norm(query)))continue;
      const eps=parsePlayUrl(it.vod_play_url);
      if(!eps.length)continue;
      const year=String(it.vod_year||'').match(/(?:19|20)\d\d/)?.[0]||'';
      const pic=httpsURL(String(it.vod_pic||'').replace(/^http:/,'https:'));
      const item={title,year,pic,type,badge:String(it.vod_remarks||'').slice(0,16),routes:[{index,eps}]};
      if(filter)item.info=catalog.metadata(it,item);
      list.push(item);
    }
    return filter?{list,pages:Number(data.pagecount)||page+(data.list.length?1:0)}:list;
  }finally{clearTimeout(timer);outer.removeEventListener('abort',cancel)}
}
