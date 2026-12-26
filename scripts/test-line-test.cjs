// Run with node --test scripts/test-line-test.cjs. No network or media files.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../line-test.js'),'utf8');
const base='https://example.invalid/';
const url=base+'video.m3u8';
const list='#EXTM3U\n#EXTINF:2,\na.ts\n#EXTINF:2,\nb.ts\n#EXTINF:2,\nc.ts';
function harness(fetch){
  return vm.runInNewContext(code+'\nlineTest',{fetch,performance,URL,TextDecoder,setTimeout});
}
function race(api,urls=[url],seek=0,light=false){
  return api.run(()=>urls,()=>false,seek,new AbortController(),light);
}
test('resume resolves relative variants and requests only two small ranges at the saved position',async()=>{
  const calls=[];
  const api=harness(async (u,o)=>{
    calls.push([u,o.headers.Range]);
    if(u===url)return new Response('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=300000\nsub/l.m3u8');
    if(u.endsWith('l.m3u8'))return new Response(list);
    return new Response(new Uint8Array(50),{status:206});
  });
  const result=await race(api,[url,url],2);
  assert.deepEqual(calls,[[url,undefined],[base+'sub/l.m3u8',undefined],
    [base+'sub/b.ts','bytes=0-24575'],[base+'sub/c.ts','bytes=0-24575']]);
  assert.equal(result.get(url).count,2);
});
test('implicit HLS byte offsets and data saver limit',async()=>{
  const ranges=[];
  const api=harness(async (u,o)=>{
    if(u===url)return new Response('#EXTM3U\n#EXTINF:3,\n#EXT-X-BYTERANGE:12000@500\nv.ts\n#EXTINF:3,\n#EXT-X-BYTERANGE:9000\nv.ts');
    ranges.push(o.headers.Range);
    return new Response(new Uint8Array(12),{status:206});
  });
  await race(api,[url],4,true);
  assert.deepEqual(ranges,['bytes=12500-20691']);
});
test('inaccessible native route remains a fallback, explicit errors rank last',async()=>{
  const api=harness(async u=>{
    if(u.endsWith('cors'))throw new TypeError('Failed to fetch');
    if(u===url)return new Response('',{status:403});
    return new Response(new Uint8Array(30),{status:206});
  });
  const rows=await race(api,[url,base+'cors',base+'v.mp4',base+'extra']);
  assert.equal(rows.size,3);
  const cost=u=>api.cost(rows.get(u),1);
  assert.ok(cost(base+'v.mp4')<cost(base+'cors')&&cost(base+'cors')<cost(url));
});
test('a stalled second segment cannot win on a fast first segment',async()=>{
  let cancelled=false;
  const api=harness(async (u,o)=>{
    if(u.endsWith('m3u8'))return new Response(list);
    if(u===base+'b.ts')return new Promise((_,reject)=>o.signal.addEventListener('abort',()=>{
      cancelled=true;reject(Error('aborted'));
    }));
    return new Response(new Uint8Array(20),{status:206});
  });
  const good=base+'ok/video.m3u8';
  const rows=await race(api,[url,good]);
  assert.ok(cancelled);
  assert.ok(api.cost(rows.get(good),1)<api.cost(rows.get(url),1));
});
