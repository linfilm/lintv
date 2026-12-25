'use strict';
(() => {
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
    location.replace('./');
    return;
  }
  const $ = id => document.getElementById(id);
  const ua = navigator.userAgent;
  const apple = /iPhone|iPod|iPad/i.test(ua) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  const embedded = /MicroMessenger|Weibo|QQ\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua);
  const mac = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  const platform = $('platform');
  platform.value = embedded ? 'embedded' : apple ? 'ios' : /Android/i.test(ua) ? 'android' : mac ? 'mac' : 'desktop';
  const browser = apple ? 'Safari' : 'Chrome';
  const glyphs = {
    share:'M12 15V2m-4 4 4-4 4 4M7 10H4v12h16V10h-3',
    plus:'M3 4Q3 2 5 2H19Q21 2 21 4V20Q21 22 19 22H5Q3 22 3 20ZM7 12h10M12 7v10',
    vertical:'M12 5h.01M12 12h.01M12 19h.01',
    dots:'M5 12h.01M12 12h.01M19 12h.01',
    bookmark:'M6 21V3h12v18l-6-4Z',
    add:'M12 3v11m-4-4 4 4 4-4M4 15v5h16v-5',
    install:'M8 4H3v13h18v-5M9 20h6m0-18v10m-4-4 4 4 4-4',
    check:'m4 12 5 5L20 6',
    link:'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
    copy:'M8 8h13v13H8ZM3 16V3h13',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2a16 16 0 0 0 0 20 16 16 0 0 0 0-20',
    back:'m15 5-7 7 7 7', next:'m9 5 7 7-7 7',
    star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    refresh:'M20 9a9 9 0 1 0 0 7M20 3v6h-6',
    file:'M4 3h10l6 6v12H4ZM14 3v6h6M8 13h8m-8 4h6',
    phone:'M7 2h10v20H7ZM11 19h2',
    home:'M2 11 12 2l10 9m-17-2v12h14V9M10 21v-7h4v7'
  };
  // Diagram content consists solely of the fixed labels and icons below.
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[name]+'" stroke-width="'+(['dots','vertical'].includes(name)?3.6:1.8)+'"/></svg>';
  const row = (content,active=false) => '<span class="row '+(active?'focus':'muted')+'">'+content+'</span>';
  const ring = (key,extra='') => '<span class="focus '+extra+'">'+icon(key)+'</span>';
  const frame = (content,kind='') => '<span class="frame '+kind+'">'+content+'</span>';
  const app = '<span class="app"><img src="./icons/180.png?linema2" alt="">Linema</span>';
  const address = '<span class="address">'+icon('globe')+'linfilm.github.io</span>';
  const confirm = (verb,question) => frame(app+'<span class="cell">'+question+'</span><span class="cell"><small>取消</small><span class="focus">'+verb+'</span></span>');
  const copyHelp = '点下方「复制安装链接」，打开 '+browser+'，长按地址栏，选择「粘贴并前往」。';
  const flows = {
    ios:[
      ['share','点 Safari 的「共享」','在屏幕底部或顶部找方框向上箭头。只有「…」时，先点它，再选「共享」。',
        frame('<span class="muted">'+icon('back')+'</span>'+address+ring('share','round'),'tool'),
        '工具栏里只有「…」？',row(icon('dots')+'页面菜单'+icon('next')+icon('share')+'共享')+'轻点地址栏旁的「…」，再点上箭头图标。若在微信里，请在右上角切换到「微信等应用」查看演示。'],
      ['plus','选「添加到主屏幕」','在共享面板里向上滑，越过应用图标，点带方框加号的这一行。',
        frame(row('拷贝'+icon('copy'))+row('添加到主屏幕'+icon('plus'),true)+row('添加书签'+icon('bookmark')),'sheet'),
        '没看到「添加到主屏幕」？',row('编辑操作'+icon('next')+icon('plus')+'添加到主屏幕')+'滑到共享菜单最底部，点「编辑操作」，再点「添加到主屏幕」旁的加号。点「完成」后回到共享菜单。'],
      ['check','点右上角「添加」','如果看到「作为网页 App 打开」，保持开启。点「添加」后，回到主屏幕找 Linema。',
        frame('<span class="cell"><small>取消</small>添加到主屏幕<span class="focus">添加</span></span>'+app+'<span class="cell">作为网页 App 打开<span class="switch"></span></span>'),
        '没有这个开关？','有些系统只显示名称和网址。保留名称 Linema，直接点右上角「添加」。']
    ],
    android:[
      ['vertical','点 Chrome 右上角的 ⋮','在地址栏最右边，点竖着的三个点，打开浏览器菜单。',
        frame(address+'<span class="muted">'+icon('star')+'</span>'+ring('vertical','round'),'tool top'),
        '使用小米自带浏览器？','如果菜单里有「添加到桌面」，选择它并确认即可。没有时，'+copyHelp],
      ['phone','选「安装并创建快捷方式」','向上滑动菜单查看下方选项。如果看到「安装应用」或「添加到主屏幕」，直接点它。',
        frame(row(icon('star')+'书签')+row(icon('phone')+'安装并创建快捷方式',true)+row(icon('share')+'分享')),
        '三个选项都没有？','确认当前是 Chrome 普通标签页。若已显示「在 Linema 中打开」，说明应用已安装。若在微信里，切换到「微信等应用」查看演示。'],
      ['add','选择「安装」','如果出现两种方式，优先选「安装」。只有「创建快捷方式」时，选它也能放到桌面。',
        frame(row(icon('add')+'安装',true)+row(icon('plus')+'创建快捷方式')),
        '已经看到确认窗口？','直接点窗口里的「安装」或「添加」，无需退回菜单。'],
      ['check','确认安装 Linema','点弹窗中的「安装」。如果是桌面快捷方式，点「添加」或「自动添加」。',
        confirm('安装','安装此应用？'),'桌面没看到图标？','先在应用列表中搜索 Linema，长按图标拖到桌面。若系统询问是否允许创建桌面快捷方式，请按需确认。']
    ],
    embedded:[
      ['dots','点屏幕右上角的「···」','在微信顶部，点关闭按钮旁边的三个点，打开操作菜单。',
        frame(icon('back')+'<b>Linema</b><span class="spacer">'+ring('dots','round')+'</span>','tool top'),
        '不是微信或没有「···」？',copyHelp],
      ['globe','选「在浏览器中打开」','在底部菜单的工具栏左右滑动。打开 '+browser+' 后，安装指引会自动切换。',
        frame('<span>'+icon('copy')+'复制链接</span><span class="focus">'+icon('globe')+'在浏览器中打开</span><span>'+icon('star')+'收藏</span>','choices'),
        '没有「在浏览器中打开」？',copyHelp]
    ],
    desktop:[
      ['install','点地址栏右侧的安装图标','在 Chrome 或 Edge 地址栏右侧，找到显示器和向下箭头组成的图标。悬停时会显示安装提示。',
        frame(address+ring('install')+icon('star'),'tool top'),
        '地址栏没有安装图标？','在 Chrome 右上角点「⋮」，展开「投放、保存和分享」，选择「安装 Linema」或「将网页安装为应用」。在 Edge 中点「…」后选择「应用」里的安装选项。'],
      ['check','点弹窗中的「安装」','确认应用名称为 Linema，然后点「安装」。之后可在应用列表里打开。',
        confirm('安装','安装应用？'),'想放到 Windows 桌面？','如果 Edge 弹出安装后的选项，勾选「创建桌面快捷方式」。也可在 Chrome 中前往 chrome://apps，右键 Linema，选择「创建快捷方式」。']
    ],
    mac:[
      ['file','点菜单栏的「文件」','在 Mac 屏幕左上方，找到 Safari 旁边的「文件」。',frame('<b>Safari</b><span class="focus">文件</span>编辑　显示','tool top'),
        '看不到菜单栏？','将指针移到屏幕最上沿，等待菜单栏出现。'],
      ['plus','选「添加到程序坞」','在「文件」菜单中选择下图标记的选项。',frame(row('新建标签页')+row('添加到程序坞',true)+row('打印…')),
        '找不到这个选项？','也可以点 Safari 工具栏的「共享」，选「添加到程序坞」。需要 macOS Sonoma 14 或更高版本。'],
      ['check','点「添加」','保留名称 Linema，点「添加」后即可在程序坞中打开。',confirm('添加','添加到程序坞'),'程序坞没显示？','在「访达」中打开个人文件夹里的「应用程序」，搜索 Linema。']
    ]
  };
  let index=0, overview=false, pending=null, started=false;
  const guide=$('guide'), install=$('install'), copy=$('copy');
  function message(text){
    $('status').textContent=text;
    $('status').hidden=!text;
  }
  function render(){
    const steps=flows[platform.value], last=index===steps.length-1;
    const [,title,note,picture,hint,help]=steps[index];
    $('count').textContent=overview?'安装演示 · 共 '+steps.length+' 步':'安装演示 · 第 '+(index+1)+' / '+steps.length+' 步';
    $('progress').innerHTML=steps.map((_,i)=>'<span class="'+(overview||i<=index?'filled':'')+'"></span>').join('');
    $('all').textContent=overview?'返回演示':'查看全部步骤';
    $('demo').hidden=overview;
    $('help').open=false;
    $('back').hidden=overview||!index;
    if(overview){
      const embeddedFlow=platform.value==='embedded';
      const intro=embeddedFlow?'现在打开系统浏览器':platform.value==='ios'?'现在回到 Safari 工具栏':platform.value==='desktop'?'现在看地址栏右侧':'现在打开浏览器菜单';
      const desc=embeddedFlow?'用下列步骤切换浏览器，或复制链接到 '+browser+' 打开。':'演示不会安装应用。请在浏览器里按顺序操作，点下方任意一行可重看示意图。';
      $('steps').innerHTML='<h1>'+intro+'</h1><p>'+desc+'</p><ol>'+steps.map(([symbol,name],i)=>
        '<li><button data-step="'+i+'">'+icon(symbol)+(i+1)+'. '+name+'<small>看图</small></button></li>').join('')+'</ol>';
      $('next').textContent=embeddedFlow?'复制安装链接':'从头演示';
      copy.hidden=embeddedFlow;
      return;
    }
    copy.hidden=false;
    $('steps').innerHTML='<h1>'+title+'</h1><p>'+note+'</p>';
    $('scene').innerHTML=picture;
    $('scene').setAttribute('aria-label','示意图，'+title+'。'+(last?'查看操作顺序':'预览下一步'));
    $('scene').querySelector('.frame').setAttribute('aria-hidden','true');
    $('help').querySelector('summary').textContent=hint;
    $('answer').innerHTML=help;
    $('next').innerHTML=last?'查看操作顺序':'下一步'+icon('next');
    $('demo').querySelector('.caption').textContent='操作示意图 · 点红框'+(last?'查看操作顺序':'预览下一步');
  }
  function show(step,summary=false){
    started=true;
    index=step;
    overview=summary;
    message('');
    render();
    if($('count').getBoundingClientRect().top<0)$('count').scrollIntoView({block:'start'});
  }
  function showGuide(visible){
    guide.hidden=!visible;
    $('manual').textContent=visible?'收起手动安装演示':'查看手动安装演示';
    $('manual').setAttribute('aria-expanded',String(visible));
  }
  $('manual').onclick=()=>{
    started=true;
    showGuide(guide.hidden);
  };
  platform.onchange=()=>{showGuide(true);show(0)};
  $('help').addEventListener('toggle',()=>{if($('help').open)started=true});
  $('all').onclick=()=>show(index,!overview);
  $('steps').onclick=event=>{
    const b=event.target.closest('button[data-step]');
    if(b)show(Number(b.dataset.step));
  };
  $('back').onclick=()=>show(overview?index:Math.max(0,index-1));
  $('scene').onclick=$('next').onclick=()=>{
    if(overview){
      if(platform.value==='embedded')copyLink();
      else show(0);
    }else if(index+1===flows[platform.value].length)show(index,true);
    else show(index+1);
  };
  async function copyLink(){
    const url=new URL('install.html',location.href).href;
    try{
      await navigator.clipboard.writeText(url);
      message(platform.value==='embedded'?'已复制。打开 '+browser+'，长按地址栏，点「粘贴并前往」。':'安装链接已复制');
    }catch{
      message(url);
      const range=document.createRange();
      range.selectNodeContents($('status'));
      const selection=window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    $('status').scrollIntoView({block:'nearest'});
  }
  copy.onclick=copyLink;
  render();
  guide.hidden=false;
  window.addEventListener('beforeinstallprompt',event=>{
    if(!$('done').hidden)return;
    event.preventDefault();
    pending=event;
    $('native').hidden=install.hidden=false;
    showGuide(started);
  });
  install.onclick=async()=>{
    if(!pending)return;
    const request=pending;
    pending=null;
    $('native').hidden=install.hidden=true;
    showGuide(true);
    message('');
    try{
      await request.prompt();
      const result=await request.userChoice;
      if(!$('done').hidden)return;
      message(result.outcome==='accepted'?'已确认，请等待系统完成安装。':'已取消。可按图示手动添加。');
    }catch{
      message('未能调起安装窗口，请跟着演示手动添加。');
    }
  };
  window.addEventListener('appinstalled',()=>{
    pending=null;
    $('native').hidden=install.hidden=guide.hidden=platform.parentElement.hidden=true;
    $('done').hidden=copy.hidden=false;
    message('');
  });
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
