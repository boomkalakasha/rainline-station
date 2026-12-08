# 雨线三猫 · 借你一爪

简体中文 · [English](README.en.md)

末班缆车快开了。你要带着一枚录音芯片，把三只猫一起送上车。Goldie 的横扫会把同伴打下站台，也能把准备好接招的 Boss 直接送过断桥。这是一款中文单人平台解谜游戏，一人切换三只猫，穿过雨棚候车台、检票夹层和双月台。

**[下载游戏 ZIP](https://github.com/boomkalakasha/rainline-station/archive/refs/heads/main.zip)** · [操作](#操作) · [开发与自建站点](#开发与自建站点)

![Goldie、Bailey 和 Boss 的雨夜车站封面](assets/cover.jpg)

## 开始游戏

1. 下载上方 ZIP 并解压，找到里面的 `index.html`。
2. 双击文件，用桌面 Chrome 或 Edge 打开。游戏画面、音效和关卡都在这个文件里，断网也能玩。
3. 点「开始行动」→「进入站台」。第一棒可以这样试：按 **3** 切到 Boss，它起步时正面朝 Goldie。按 **K** 让它站定接招，再按 **1** 切回 Goldie，按 **J** 把 Boss 送上对岸的黄铜踏板。桥放下来，就可以带全队去检票了。

想分享给朋友，直接把上面的 ZIP 下载链接发给对方即可。每个人在自己的设备上单独游玩。

## 操作

| 想做什么 | 键盘 |
| --- | --- |
| 移动、转向、跳跃 | ← → 或 A / D 移动，空格跳跃 |
| 短扑 | Shift |
| 换猫 | 1 选 Goldie，2 选 Bailey，3 选 Boss |
| 出招 | J。Goldie 可按住蓄力横扫，Bailey 滑铲，Boss 向两侧发出声浪 |
| 接住同伴的攻击 | 站定、面朝出招者，按一次 K。再按一次取消 |
| 让队友留守、跟随或朝指定方向接招 | 按住 Tab 布置，松开继续 |
| 操作手闸、交接芯片、登车 | E。靠近倒地的同伴时，按住 E 扶起它 |
| 暂停、查看提示或重试本房 | Esc |

触屏可横屏操作，轻点头像换猫，长按头像布置指令。错过首班缆车可以等下一班。最后要让三只猫和芯片一起到达出口。

## 存档

游戏自动记录当前房间入口和已取得的车票成绩。下次用同一浏览器打开，点「继续行动」即可。如果要换设备、换浏览器或移动游戏文件，先在「设置与存档」里导出 JSON，再到新位置导入。如果浏览器限制本地存储，离开页面前也可以这样备份。

## 开发与自建站点

游玩只需要浏览器。要修改游戏，请在仓库根目录使用 Node.js 20 或更高版本。

```sh
npm run build
npm test
npm start
```

构建会把 `src/` 的代码和封面合进 `index.html`，同时更新 `sw.js` 的缓存版本。`npm test` 检查角色互动、关卡和存档，这两步都使用 Node.js 内置模块。`npm start` 启动本机服务，在浏览器打开 [本机站台](http://127.0.0.1:18741/) 即可。

要复验浏览器操作、三关通关和离线重载，可在开发目录安装 Playwright 与 Chromium，再运行：

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
```

自建站点时，将 `index.html` 和 `sw.js` 上传到同一个静态目录。用 HTTPS 访问一次并完成缓存后，可以离线重新打开。

## 许可

游戏代码及封面均采用 [MIT 许可证](LICENSE)。
