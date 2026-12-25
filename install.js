'use strict';
(() => {
  // Some home-screen shortcuts keep the installation URL instead of the manifest start URL.
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
    location.replace('./');
    return;
  }
  const get = id => document.getElementById(id);
  const install = get('install');
  const copy = get('copy');
  const ua = navigator.userAgent;
  const apple = /iPhone|iPod|iPad/i.test(ua) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  const embedded = /MicroMessenger|Weibo|QQ\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua);
  let pending;
  function message(text) {
    get('status').textContent = text;
    get('status').hidden = !text;
  }
  function guide(...items) {
    get('steps').replaceChildren(...items.map(text => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
  }
  if (embedded) {
    const browser = apple ? 'Safari' : 'Chrome';
    get('heading').textContent = '在浏览器中添加';
    get('note').textContent = '当前应用可能无法安装网页应用。';
    guide('点右上角「···」，选择在浏览器中打开。',
      '如果没有该选项，复制下方安装链接，粘贴到 ' + browser + ' 地址栏。',
      '按新页面的提示添加到主屏幕。');
  } else if (apple) {
    guide('在 Safari 中点「共享」。如果没看到，先点「···」。',
      '向上滑动菜单，选择「添加到主屏幕」。',
      '如果有「作为网页 App 打开」，请保持开启。点「添加」确认。');
  } else if (/Android/i.test(ua)) {
    guide('在 Chrome 中点右上角「⋮」。',
      '选择「安装并创建快捷方式」。部分版本显示「添加到主屏幕」或「安装应用」。',
      '点「安装」或「添加」确认。');
  } else {
    get('heading').textContent = '添加到桌面';
    guide('用手机或平板扫码，按提示添加到主屏幕。',
      '在本机安装，可使用 Chrome 或 Edge 地址栏的安装图标。');
  }
  copy.hidden = false;
  copy.onclick = async () => {
    const url = new URL('install.html', location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      message('安装链接已复制');
    } catch {
      message(url);
      const range = document.createRange();
      range.selectNodeContents(get('status'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
    install.hidden = false;
  });
  install.onclick = async () => {
    if (!pending) return;
    const prompt = pending;
    pending = null;
    install.hidden = true;
    message('');
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (get('steps').hidden) return;
      message(result.outcome === 'accepted' ? '已确认，请等待系统完成安装。' : '已取消，可通过浏览器菜单再次添加。');
    } catch {
      message('未能调起安装窗口，请通过浏览器菜单添加。');
    }
  };
  window.addEventListener('appinstalled', () => {
    pending = null;
    install.hidden = get('steps').hidden = true;
    get('heading').textContent = '已安装 Linema';
    get('note').textContent = '现在可以从桌面或应用列表打开。';
    message('');
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
