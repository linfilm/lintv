// One short race per episode. Only the player owns the full media request.
'use strict';
const lineTest=(()=>{
  const manifestLimit=384*1024;
  const invalid=new Error('unusable response');
  function resolve(path,base){
    const url=new URL(path,base);
    if(url.protocol!=='https:'||url.username||url.password)throw invalid;
    return url.href;
  }
  async function read(url,signal,limit,offset=null){
    const media=offset!==null,started=performance.now();
    const response=await fetch(url,{
      signal,credentials:'omit',referrerPolicy:'no-referrer',
      headers:media?{Range:'bytes='+offset+'-'+(offset+limit-1)}:{}
    });
    const reader=response.body?.getReader();
    try{
      // Some servers reject ranges or block script access but allow native video.
      if(media&&[405,416,501].includes(response.status))throw Error('range');
      if(!response.ok||/text\/html|application\/json/i.test(response.headers.get('content-type')))throw invalid;
      if(!reader||media&&offset>0&&response.status!==206)throw Error('unmeasurable');
      const decoder=media?null:new TextDecoder();
      let bytes=0,first=0,text='';
      while(bytes<limit){
        const {value,done}=await reader.read();
        if(done)break;
        if(!bytes)first=performance.now()-started;
        if(!media)text+=decoder.decode(value,{stream:true});
        bytes+=value.byteLength;
      }
      if(!bytes)throw invalid;
      if(!media&&bytes>=limit)throw Error('large playlist');
      const size=response.status===206?Number(response.headers.get('content-range')?.split('/')[1]):
        Number(response.headers.get('content-length'));
      return {text,url:response.url||url,first,ms:performance.now()-started,bytes,size};
    }finally{reader?.cancel().catch(()=>{})}
  }
  // Resolve one master level, then locate the segment at the saved time.
  // Never fetch keys, subtitles, external audio or entire media files.
  async function segments(url,seek,signal,count,result,level=0){
    const page=await read(url,signal,manifestLimit);
    const lines=page.text.trim().split(/\r?\n/);
    if(lines[0].trim()!=='#EXTM3U')throw invalid;
    result.playlist=true;
    const samples=[];
    let variant=false,duration=0,time=0,range=null,offset=0;
    for(const raw of lines){
      const line=raw.trim();
      if(!line)continue;
      if(line.startsWith('#EXT-X-STREAM-INF:'))variant=true;
      if(line.startsWith('#EXTINF:'))duration=parseFloat(line.slice(8));
      if(line.startsWith('#EXT-X-BYTERANGE:'))range=line.slice(17).split('@').map(Number);
      if(line.startsWith('#'))continue;
      if(variant){
        if(level)throw Error('nested master');
        return segments(resolve(line,page.url),seek,signal,count,result,level+1);
      }
      if(!(duration>0))continue;
      const start=range?(range[1]??offset):0;
      time+=duration;
      if(time>seek){
        samples.push({url:resolve(line,page.url),start,length:range?.[0],duration});
        if(samples.length===count)break;
      }
      offset=range?start+range[0]:0;range=null;duration=0;
    }
    if(!samples.length)throw Error('no matching segment');
    return samples;
  }
  async function probe(url,seek,signal,light,result){
    const start=performance.now();
    try{
      const hls=/\.m3u8(?:[?#]|$)/i.test(url);
      const targets=hls?await segments(url,seek,signal,light?1:2,result):[{url,start:0}];
      result.setup=performance.now()-start;
      for(const part of targets){
        const limit=Math.min(part.length||Infinity,light?8192:24576);
        const data=await read(part.url,signal,limit,part.start);
        // Estimate a full segment only when the server supplies its size.
        // Otherwise use observed latency, without guessing the stream bitrate.
        const size=part.length||data.size;
        const transfer=data.ms-data.first;
        const estimate=size>data.bytes&&transfer>=10?data.first+transfer*size/data.bytes:data.ms;
        if(part.duration)result.load=Math.max(result.load,estimate/(part.duration*1000));
        result.worst=Math.max(result.worst,data.ms);
        result.count++;
      }
    }catch(error){
      if(!signal.aborted){
        result.bad=error===invalid;
        result.incomplete=result.count>0;
      }
    }
  }
  function cost(result,rate){
    if(result?.bad)return 100000;
    if(!result?.count){
      if(result?.playlist)return result.timeout?3000:2600;
      return result?.timeout?4700:3500;
    }
    const risk=Math.max(0,result.load*rate-.75);
    return result.setup*.3+result.worst+(result.incomplete?2300:0)+
      (result.count>1?0:100)+Math.min(8000,risk*3200);
  }
  async function run(getOptions,searching,seek,controller,light){
    const signal=controller.signal,results=new Map(),limit=light?2:3;
    const started=performance.now(),deadline=started+(light?2400:3200);
    let firstGood=0;
    try{
      while(!signal.aborted){
        const now=performance.now(),options=getOptions();
        for(const url of options){
          if(results.size>=limit)break;
          if(results.has(url))continue;
          const result={count:0,worst:0,load:0};
          results.set(url,result);
          probe(url,seek,signal,light,result).finally(()=>{result.done=true});
        }
        const current=options.map(url=>results.get(url)).filter(Boolean);
        const good=current.some(r=>r.done&&r.count&&!r.bad&&!r.incomplete&&r.load<1);
        if(good&&!firstGood)firstGood=now;
        const pending=searching()&&results.size<limit;
        if(now>=deadline||(!pending&&current.every(r=>r.done))||
           (good&&now-firstGood>=350)||
           (good&&!pending&&current.length===1)||
           (!pending&&current.length===1&&now-started>=850))break;
        await new Promise(ok=>setTimeout(ok,40));
      }
      for(const r of results.values()){
        if(!r.done&&!r.count)r.timeout=true;
        if(!r.done&&r.count)r.incomplete=!!firstGood;
      }
      return results;
    }finally{controller.abort()}
  }
  return {run,cost};
})();
