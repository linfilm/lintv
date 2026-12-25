'use strict';
const catalog=(()=>{
  // Each column corresponds to one feed. Parent category IDs return empty lists.
  const buckets={
    电视剧:{
      内地:[13,12,13,14,31,26,20,20],中国香港:[14,13,14,18,33,27,4,4],韩国:[15,18,15,16,34,28,5,5],
      日本:[22,14,31,20,36,31,6,6],欧美:[16,15,16,17,32,29,3,3],中国台湾:[21,16,30,15,35,30,28,28],
      泰国:[24,17,33,21,38,33,7,7],海外:[23,0,32,0,37,32,0,0]
    },
    电影:{
      剧情:[11,10,11,10,26,15,14,14],动作:[6,5,6,6,21,10,9,9],喜剧:[7,6,7,12,22,11,11,11],爱情:[8,7,8,7,25,12,10,10],
      科幻:[9,8,9,8,24,13,12,12],恐怖:[10,9,10,11,23,14,13,13],战争:[12,11,12,9,27,16,15,15],动画:[0,20,29,13,50,5,23,23],
      纪录:[20,19,27,5,28,24,16,16],悬疑:[0,0,24,0,0,21,0,0],犯罪:[0,0,25,0,0,22,0,0],惊悚:[0,0,20,0,0,17,0,0],
      家庭:[0,0,21,0,0,18,0,0],历史:[0,0,23,0,0,20,0,0],古装:[0,0,22,0,0,19,0,0],灾难:[0,0,26,0,0,23,0,0],西部:[0,0,45,0,0,0,0,0]
    },
    综艺:{内地:[25,39,34,33,46,34,38,36],港台:[26,41,35,35,47,35,40,38],日韩:[27,40,36,34,48,36,39,37],欧美:[28,42,37,36,49,37,41,39]},
    动漫:{内地:[29,36,38,24,40,1,24,24],日韩:[30,37,40,25,41,2,25,25],欧美:[31,38,39,26,42,3,26,26],港台:[32,0,0,0,43,4,0,0],海外:[33,0,0,0,44,0,0,0]},
    短剧:{
      短剧:[36,0,46,0,58,38,30,30],古装仙侠:[0,43,50,37,66,0,42,40],现代都市:[0,44,47,38,65,0,43,41],
      穿越年代:[0,45,49,39,60,0,44,42],言情总裁:[0,46,52,40,63,0,45,43],反转爽剧:[0,48,51,42,62,0,47,45],
      脑洞悬疑:[0,49,48,43,0,0,48,46],重生民国:[0,47,0,41,59,0,46,44],成长逆袭:[0,0,53,0,0,0,0,0],闪婚离婚:[0,0,0,0,64,0,0,0],AI漫剧:[0,51,0,45,68,42,50,48]
    }
  };
  const genres={
    电视剧:'喜剧 爱情 古装 战争 悬疑 犯罪 剧情 动作 奇幻 科幻 武侠 家庭 都市 历史 冒险 青春 惊悚 传记',
    电影:Object.keys(buckets.电影).join(' ')+' 奇幻 冒险 武侠 传记 音乐 运动',
    综艺:'真人秀 脱口秀 音乐 舞蹈 喜剧 竞技 美食 旅行 访谈 晚会 亲子 恋爱 文化 选秀',
    动漫:'冒险 奇幻 动作 喜剧 爱情 科幻 热血 武侠 校园 运动 悬疑 日常 玄幻 少儿',
    短剧:Object.keys(buckets.短剧).slice(1).join(' ')
  };
  const regions='内地 中国香港 中国台湾 日本 韩国 美国 英国 泰国 法国 德国 加拿大 澳大利亚 意大利 西班牙 印度 新加坡 马来西亚'.split(' ');
  const areas={内地:'大陆',中国香港:'香港',中国台湾:'台湾'};
  const end=Math.max(2026,new Date().getFullYear());
  const years=Array.from({length:end-1979},(_,i)=>String(end-i));
  const labels={genre:'全部类型',area:'全部地区',year:'全部年份',sort:'默认排序',state:'全部状态',actor:'全部演员',tag:'全部看点'};
  const text=x=>String(x||'').replace(/<[^>]*>/g,' ').slice(0,480);
  function metadata(raw,item){
    const tags=[...new Set([text(raw.vod_class),text(raw.vod_tag)].join(',').split(/[,，\/、\s|;；.]+/).filter(t=>t.length>=2&&t.length<11))];
    const cast=[...new Set(text(raw.vod_actor).split(/[,，\/、|;；]+|\s+(?=[\u3400-\u9fff])/).map(t=>t.trim()).filter(t=>t.length>=2&&t.length<=18&&!/未知|主演|暂无|不详|待定|佚名|^null$/i.test(t)))].slice(0,12);
    const status=+raw.vod_isend===1||/完结|全集|全\d+集|大结局|收官/.test(item.badge)?'已完结':/更新|连载|更至/.test(item.badge)?'更新中':'';
    const rating=Number(raw.vod_douban_score);
    return {tags,cast,status,area:text(raw.vod_area),updated:parseInt(text(raw.vod_time).replace(/\D/g,'').slice(0,14).padEnd(14,'0'))||0,
      hits:Math.max(0,Number(raw.vod_hits)||0),rating:rating>0&&rating<=10?rating:0};
  }
  function caption(card,item){
    const info=item.info;
    const tags=info.tags.filter(t=>t!==item.type&&t!==item.type.slice(0,-1));
    const sub=el('small','',[item.year,choices.tag||choices.genre||tags[0]||item.type].filter(Boolean).join(' · '));
    card.append(sub);
    const cast=choices.actor?[choices.actor,...info.cast.filter(a=>a!==choices.actor)]:info.cast;
    if(cast.length)card.append(el('small','cast',cast.slice(0,3).join(' ')));
    const badge=choices.sort==='最热'&&info.hits?info.hits+' 次':info.rating?info.rating.toFixed(1)+' 分':'';
    if(badge)card.querySelector('.cover').append(el('em','rating',badge));
  }
  let active=false,choices={},pool=[],queue=[],loading=false,failed=false;
  const cache=new Map();
  function groups(){
    const map=buckets[tab],{area,genre}=choices;
    let keys=Object.keys(map);
    if(tab==='短剧'&&genre)keys=[genre];
    if(tab==='电影'&&genre&&map[genre]){
      keys=map[genre].filter(Boolean).length>1?[genre]:[genre,'剧情','动作','喜剧'];
    }
    if(area&&!['电影','短剧'].includes(tab)){
      const target=map[area]?area:/香港|台湾/.test(area)?'港台':/日本|韩国/.test(area)?'日韩':/泰国|印度|新加坡|马来西亚/.test(area)?'海外':'欧美';
      keys=[map[target]?target:'欧美'];
    }
    return keys;
  }
  function params(group,index){
    const {genre,area,year}=choices;
    const q={t:buckets[tab][group][index]};
    if(year)q.year=year;
    if(area&&area!==group)q.area=areas[area]||area;
    if(genre&&genre!==group)q.class=genre;
    return q;
  }
  function matches(item,group){
    const {genre,area,year}=choices;
    if(year&&item.year!==year)return false;
    if(area){
      const where=item.info.area;
      const known=regions.some(name=>where.includes(areas[name]||name))||where.includes('内地');
      if(known||group!==area){
        const place=where||item.type;
        if(area==='内地'?!/大陆|内地|国产|中国动漫/.test(place):!place.includes(areas[area]||area))return false;
      }
    }
    return !genre||genre===group||[item.type,...item.info.tags].some(t=>t.includes(genre));
  }
  function merge(item){
    const old=pool.find(it=>same(it,item));
    if(!old){pool.push(item);return}
    addTo(pool,item);
    const a=old.info,b=item.info;
    if(!a.cast.length)a.cast=b.cast;
    a.tags=[...new Set(a.tags.concat(b.tags))];
    for(const key of ['hits','rating','status','area'])if(!a[key])a[key]=b[key];
  }
  const localKeys=['actor','tag','state'];
  const fields={actor:'cast',tag:'tags',state:'status'};
  function accepts(it,omit){
    return localKeys.every(k=>k===omit||!choices[k]||it.info[fields[k]].includes(choices[k]));
  }
  function ranked(key){
    const counts=new Map();
    for(const it of pool)if(accepts(it,key)){
      const values=it.info[fields[key]];
      for(const value of key==='state'?[values]:values){
        if(!value||key==='tag'&&(genres[tab].split(' ').includes(value)||value===it.type||/^(内地剧|大陆剧|中国大陆|国产|动漫|内地|电影|综艺|短剧|动画|大陆)$/.test(value)))continue;
        counts.set(value,(counts.get(value)||0)+1);
      }
    }
    return [...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,key==='actor'?48:30);
  }
  function row(key,values){
    const root=$('filters'),label=labels[key];
    let line=root.querySelector('[data-key="'+key+'"]');
    const selected=choices[key]||'';
    if(selected&&!values.includes(selected))values=[selected,...values];
    if(!values.length){line?.remove();return}
    if(!line){
      line=el('div','facet');line.dataset.key=key;
      line.setAttribute('role','group');line.setAttribute('aria-label',label);
      const rail=el('div','options');
      const arrow=btn('',()=>{const left=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2?0:rail.scrollLeft+rail.clientWidth*.8;rail.scrollTo({left,behavior:'instant'})},'more-options');
      function update(){
        const last=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
        arrow.hidden=rail.scrollWidth<=rail.clientWidth+1;
        rail.classList.toggle('continued',!last);
        arrow.classList.toggle('rewind',last);
        arrow.setAttribute('aria-label',(last?'回到开头':'更多')+label.slice(2));
      }
      setIcon(arrow,'next');rail.onscroll=update;
      const all=btn(label,()=>choose(key,''),'all');
      line.append(all,rail,arrow);root.append(line);
      line.update=update;
    }
    const [all,rail]=line.children;
    const signature=JSON.stringify(values);
    if(rail.dataset.values!==signature){
      const x=rail.scrollLeft;
      rail.replaceChildren(...values.map(t=>btn(t,()=>choose(key,t))));
      rail.dataset.values=signature;rail.scrollLeft=x;
    }
    all.classList.toggle('chosen',!selected);
    all.setAttribute('aria-pressed',String(!selected));
    for(const b of rail.children){
      b.classList.toggle('chosen',b.textContent===selected);
      b.setAttribute('aria-pressed',String(b.textContent===selected));
    }
    if(!selected&&line.dataset.selected)rail.scrollLeft=0;
    line.dataset.selected=selected;
    line.update();
  }
  function filters(){
    row('genre',genres[tab].split(' '));
    row('area',tab==='短剧'?regions.slice(0,6):regions);
    row('year',years);
    const order=['最新'];
    if(pool.some(it=>it.info.hits))order.push('最热');
    if(pool.some(it=>it.info.rating))order.push('好评');
    row('sort',order);
    for(const key of ['state','actor','tag'])row(key,ranked(key));
    updateToggle();
    const count=Object.values(choices).filter(Boolean).length;
    $('change').disabled=!count;
    $('change').textContent=count?'重置 ('+count+')':'重置';setIcon($('change'),'refresh');
  }
  function paint(){
    filters();
    cards=pool.filter(it=>accepts(it));
    const metric={最新:'updated',最热:'hits',好评:'rating'}[choices.sort];
    if(metric)cards.sort((a,b)=>b.info[metric]-a.info[metric]);
    paintGrid();
    $('heading').textContent=tab+'筛选';
    if(cards.length)$('heading').append(el('small','total',cards.length+' 部'));
    $('grid').setAttribute('aria-busy',String(loading));
    $('load').hidden=loading||!queue.length||!available().length;
    $('load').textContent=failed?'重试':'加载更多';
    $('message').textContent=!available().length?'请在「我的 → 片源管理」中开启片源。':loading?(cards.length?'':'正在筛选…'):failed?'片库暂时无法访问，请重试。':cards.length?'':queue.length?'这批没有匹配的作品，可以加载更多或调整条件。':'没有匹配的作品，请调整条件。';
  }
  function choose(key,value){
    if(!value&& !choices[key])return;
    choices[key]=choices[key]===value?'':value;
    if(['genre','year','area'].includes(key))restart();
    else paint();
  }
  let checked=0,extended=false;
  // A lane owns its cursor. Fallbacks have their own page numbering, so start at 1.
  async function fetchGroup(job,signal){
    while(job.ids.length&&!signal.aborted){
      const index=job.ids[0],page=job.page;
      const q=params(job.group,index),key=JSON.stringify([index,page,q]);
      try{
        let data=cache.get(key);
        if(!data||Date.now()-data.stamp>=REFRESH_MS){
          data=await apiList(index,'',0,page,signal,q);
          if(signal.aborted)return;
          noteUpdates(data.list);
          data.stamp=Date.now();cache.set(key,data);
          if(cache.size>40)cache.delete(cache.keys().next().value);
        }
        const items=data.list.filter(it=>matches(it,job.group));
        if(!items.length&&page===1&&job.ids.length>1){
          job.ids.shift();
          continue;
        }
        return {items,next:page<data.pages};
      }catch{
        if(signal.aborted)return;
        if(job.ids.length===1)return;
        job.ids.shift();job.page=1;
      }
    }
  }
  async function more(budget=2,initial=false,backup=null){
    if(loading||!queue.length||!available().length)return;
    const signal=pending.signal,previous=pool.filter(it=>accepts(it)).length;
    if(!initial)extended=true;
    loading=true;failed=false;
    if(!pool.length&&!backup)paint();
    else{$('load').hidden=true;$('grid').setAttribute('aria-busy','true');if(!backup)$('message').textContent='正在加载…'}
    const jobs=queue.splice(0,3);
    let successes=0,painted=!!cards.length;
    const results=await Promise.all(jobs.map(async job=>{
      const result=await fetchGroup(job,signal);
      if(!result||signal.aborted)return;
      successes++;
      for(const it of result.items)merge({...it,routes:it.routes.slice(),info:{...it.info}});
      if(!painted&&pool.length){painted=true;paint()}
      return result;
    }));
    if(signal.aborted)return;
    const secondPages=[];
    jobs.forEach((job,i)=>{
      if(results[i]?.next){
        const next={...job,page:job.page+1};
        if(job.page===1)secondPages.push(next);else queue.push(next);
      }else if(!results[i]&&!successes)queue.push(job);
    });
    queue.unshift(...secondPages);
    failed=!successes;loading=false;
    if(backup&&!pool.length){pool=backup.pool;queue=backup.queue;failed=false;paint();return}
    if(pool.filter(it=>accepts(it)).length===previous&&queue.length&&!failed&&budget)return more(budget-1,initial);
    paint();
  }
  function restart(quiet=false){
    const backup=quiet?{pool,queue}:null;
    pending?.abort();pending=new AbortController();
    loading=false;failed=false;pool=[];queue=[];extended=false;checked=Date.now();
    const preferred=choices.genre||choices.area||choices.year?[0,1,5,2,6,7,4,3]:[1,5,2,0,6,7,4,3];
    for(const group of groups()){
      const ids=preferred.filter(i=>enabled[i]&&buckets[tab][group][i]);
      if(!ids.length)continue;
      const lanes=queue.length?1:Math.min(2,ids.length);
      for(let i=0;i<lanes;i++)queue.push({group,page:1,ids:ids.filter((_,j)=>j%lanes===i)});
    }
    if(queue.length)more(2,true,backup);else paint();
  }
  function refresh(){
    if(!loading&&!extended&&scrollY<60&&Date.now()-checked>=REFRESH_MS&&!Object.values(choices).some(Boolean))restart(true);
  }

  function updateToggle(){
    const open=$('filters').classList.contains('expanded');
    const n=['sort',...localKeys].filter(k=>choices[k]).length;
    $('moreFilters').setAttribute('aria-expanded',String(open));
    $('moreFilters').textContent=open?'收起筛选':n?'更多 ('+n+')':'更多筛选';
    setIcon($('moreFilters'),'next');
  }
  function toggleExtras(){
    $('filters').classList.toggle('expanded');
    updateToggle();
    for(const line of $('filters').children)line.update();
  };
  function reset(){choices={};$('filters').replaceChildren();$('filters').classList.remove('expanded');restart()}
  function close(){
    active=false;loading=false;pool=[];queue=[];choices={};
    $('filters').replaceChildren();$('change').disabled=false;
    $('library').classList.remove('browsing');
  }
  function open(){active=true;$('moreFilters').onclick=toggleExtras;$('library').classList.add('browsing');reset()}
  window.addEventListener('resize',()=>{if(active)for(const r of $('filters').children)r.update()});
  return {get active(){return active},metadata,caption,open,close,more,reset,refresh};
})();
