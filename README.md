# TVBox Web · 影视资源中心

> 一个纯前端、单文件、零构建的影视聚合播放器——**打开网页就能看，不装软件、不要账号、不依赖服务端。**

[![在线体验](https://img.shields.io/badge/▶_立即体验-在线版-2ea44f?style=for-the-badge)](https://silverbullet-liang.github.io/tvbox-web/)
[![轻量版](https://img.shields.io/badge/轻量版-lite-1565C0?style=for-the-badge)](https://silverbullet-liang.github.io/tvbox-web/lite.html)
[![宣传页](https://img.shields.io/badge/了解更多-宣传页-6750A4?style=for-the-badge)](https://silverbullet-liang.github.io/tvbox-web/promo.html)

![纯前端](https://img.shields.io/badge/纯前端-无服务端-informational)
![单文件](https://img.shields.io/badge/单文件-零构建-informational)
![许可证](https://img.shields.io/badge/许可-AGPL--3.0-blue)
![隐私](https://img.shields.io/badge/数据-只留在本机-success)

- 主站：https://silverbullet-liang.github.io/tvbox-web/
- 轻量版：https://silverbullet-liang.github.io/tvbox-web/lite.html
- 宣传页：https://silverbullet-liang.github.io/tvbox-web/promo.html
- 源状态：https://silverbullet-liang.github.io/tvbox-web/status/
- Source: https://github.com/silverbullet-liang/tvbox-web
- 许可证：AGPL-3.0-or-later
- Contact: silverbullet_liang@qq.com

## 特性

**聚合搜索**：内置 20 条实测可用的采集源并行搜索，单源返回即上屏，不等最慢的源；结果按源分栏，可切换线路。另有 3 条备用源默认关闭，可在设置里启用并检测。各源实时可用性见[源状态页](https://silverbullet-liang.github.io/tvbox-web/status/)。

**播放**：倍速、画质、画幅、选集、全屏、画中画、投屏、手势控制、键盘快捷键、暗色主题、断点续播。

**字幕**：导入 SRT / VTT / ASS，字号、描边、背景透明度、位置可调；支持浏览器内实时字幕。

**广告跳过**：两档识别。规则版看画面色彩与音频特征，零下载；模型版在浏览器本地运行 `silver-adskip-2-Pro`，视频 / 音频 / 图片三路输入，音频分支误报率 3.2%，建议阈值 0.80，可识别博彩口播广告（检出率约 82%）。模型在本地推理，画面与声音不出本机。

**语音识别**：浏览器内 Whisper，7 款模型（中 / 英 / 日 / 粤），按设备内存自动推荐，41 MB 起步。

**下载与录制**：选集页整集下载，M3U8 转封装、MP4 直链、WebM 录制，显示进度与速度。

**一起看**：通过公共 MQTT broker 同步播放与聊天，房间号在分享链接里。

**多语言**：正式版八种界面语言，轻量版四种；首次访问按浏览器语言自动选择，设置里随时切换。

**条款**：隐私政策、免责声明、用户协议三份，八种语言完整正文，版本变化后重新征询。

**备份**：导出 / 导入覆盖全部可迁移设置，AES-GCM 加密，兼容旧版备份文件。

## 快速开始

**在线使用**：打开主站即可，无需下载。

**本地运行**：下载仓库中的 `index.html`，双击用浏览器打开。部分接口有跨域限制时，用本地服务器：

```bash
python3 -m http.server 8000
# 浏览器访问 http://localhost:8000/index.html
```

**嵌入自己的页面**：

```html
<div id="tvbox-app" style="height:100vh"></div>
<script src="https://cdn.jsdelivr.net/gh/silverbullet-liang/tvbox-web@v1.2.1/dist/tvbox-web.min.js"></script>
<script>
  TVBox.mount('#tvbox-app', {
    sources: [{ key:'ffzy', name:'非凡资源', api:'https://api.ffzyapi.com/api.php/provide/vod/' }]
  });
</script>
```

## 目录结构

```
index.html            正式版（单文件，含全部样式与脚本）
lite.html             轻量版（固定 4 源，四语）
promo.html            宣传页
CHANGELOG.md          更新日志
models/               广告识别模型（Pro / Omega / Alpha / Beta）
  index.json          模型索引（前端按此渲染模型列表）
  silver-adskip-2-Pro-alpha/   当前在售模型（前端显示为 silver-adskip-2-Pro）
    README.md         模型卡
    DISCLAIMER.md     模型使用说明
    fp32 / int8 / fp16  三档权重
legal/                条款文档，八种语言
  privacy.md          简体中文
  en/ ja/ zh-TW/ ko/ fr/ de/ es/   其余七语
dist/                 组件库构建产物（CDN 分发）
```

模型说明：模型权重与索引已并入主仓库 `models/` 目录，原先独立的模型仓库已停止使用。前端从本仓库读取模型，模型卡与权重路径不变。

## 数据源

内置源按以下口径逐个实测：同一接口分别搜索两个不同关键词，比对结果 ID 交集，重合超过六成判定为忽略关键词；同时检查片名、播放地址、年份是否完整。

源站没有统一的跨域头，浏览器取数依赖公开转发通道。源可用性检测在设置里，每个源独立显示结果。源站随时可能失效或更换域名，本仓库随版本调整列表，不承诺长期可用。

支持在设置里添加自定义 CMS 源；另有一个标签为「首页」的豆瓣资源源，只在开关与首页推荐源选择中出现，点击其片名会跳到搜索页由其它源找片源。URL 参数控制（搜索 `q`、页面 `page`、播放 `src`+`id`+`ep`）与 `?api=1` 伪 JSON API 的用法见 [docs/url-api-and-sources.md](docs/url-api-and-sources.md)。

## 数据与隐私

无账号、无服务端、无统计、无广告 SDK、无跨站追踪。收藏、历史、设置、模型缓存全部在本机。清除浏览器站点数据即删除，没有云端副本。

导出的备份包含全部可迁移设置与观看记录，使用你设置的密钥加密，请妥善保管，不要公开分享。

## 开源许可

本项目以 [AGPL-3.0-or-later](LICENSE) 发布。你可以自由使用、修改、分发，但修改后通过网络提供服务时须公开源代码。

界面中的第三方库（hls.js、mux.js、Iconify、mdui）遵循各自许可证，版权归各自作者。

## 免责

本项目不含任何广告，也不生产、存储、分发影视内容。页面内容来自第三方公开采集接口，其合法性、可用性与内容由各运营方负责；片源内可能出现赌博、色情、充值等广告，与本项目无关，请勿相信、勿点击。

下载与录制仅供个人合法备份，不得传播或商用。详细条款见 [隐私政策](legal/privacy.md)、[免责声明](legal/disclaimer.md)、[用户协议](legal/terms.md)，均有八语版本。

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。
