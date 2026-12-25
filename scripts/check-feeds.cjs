// Public catalogue checks only. No playback requests, user searches or stored records.
'use strict';
const {feeds,apiList,norm}=require('../feed.js');
const fs=require('node:fs');
const notes=['## Linema 片目检查','','| 片源 | 国产剧前两页 | 搜索命中 | 用时 |','|---|---:|---:|---:|'];
async function check(index){
  const signal=new AbortController().signal,at=Date.now();
  const get=(page,term='')=>apiList(index,term,0,page,signal).then(r=>r.list).catch(()=>[]);
  const one=await get(1),two=await get(2),search=await get(1,'庆余年');
  const a=new Set(one.map(it=>norm(it.title)));
  const newPage=two.some(it=>!a.has(norm(it.title)));
  const ok=one.length&&newPage&&search.length;
  notes.push('| '+feeds[index][0]+' | '+one.length+' + '+two.length+(newPage?'':'（需复核）')+' | '+search.length+' | '+(Date.now()-at)+' ms |');
  if(!ok)console.warn('::warning::'+feeds[index][0]+' 片目或搜索未通过，需在用户网络复核。');
}
async function candidates(){
  // Read a registry as data only. Never request any URL supplied by that registry.
  const res=await fetch('https://raw.githubusercontent.com/hafrey1/LunaTV-config/main/jin18.json',
    {signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!res.ok)throw Error('upstream unavailable');
  const registry=await res.json();
  const known=new Set(feeds.map(f=>f[1])),others=new Set();
  for(const entry of Object.values(registry.api_site).slice(0,200)){
    try{
      const u=new URL(entry.api);
      if(u.protocol==='https:'&&!u.search&&!u.port&&!u.username&&!u.password&&
        /^\/api\.php\/provide\/vod\/?$/.test(u.pathname)&&/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)&&!known.has(u.hostname))others.add(u.hostname);
    }catch{}
  }
  notes.push('','### 每日候选检查','当前清单中未接入的候选域名 '+others.size+' 个，仅供复核，不自动接入。','',...Array.from(others).sort().map(h=>'- '+String.fromCharCode(96)+h+String.fromCharCode(96)));
}
(async()=>{
  for(let i=0;i<feeds.length;i+=2)await Promise.all([check(i),check(i+1)]);
  notes.push('','此处只检查片目和检索，实际播放质量由用户设备判断。');
  if(process.argv.includes('--daily'))try{await candidates()}catch{notes.push('候选清单暂不可用，线上配置未变。')}
  const report=notes.join('\n')+'\n';
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,report);
  else console.log(report);
})();
