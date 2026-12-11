# 雨线三猫 · 借你一爪

<img src="assets/brand/boomkalakasha/watermark-auto.svg" width="288" alt="BOOMKALAKASHA 系列字标">

简体中文 · [English](README.en.md) · [好友房间](#好友房间) · [存档与升级](#存档与升级) · [安装与制品](#安装与制品)

末班缆车就要开了。Goldie、Bailey 和 Boss 要带着一枚录音芯片穿过三个雨夜站台。Goldie 一爪能把队友打下站台，也能把准备好接招的 Boss 送过断桥。你可以独自切换三只猫，也可以和一两位朋友分头踩踏板、拉闸、赶车。

**[在线开玩](https://boomkalakasha.fun/)** · [下载完整游戏，离线开玩](https://github.com/boomkalakasha/rainline-station/releases/latest/download/Rainline-Station.html) · [当前源码中的游戏文件](index.html)

![雨夜站台上的三只猫，Goldie 戴着项圈，Bailey 戴着墨镜，Boss 戴着耳机](assets/cover.jpg)

## 第一次过桥

1. 点上方「在线开玩」，或下载完整 HTML 后用桌面 Chrome 或 Edge 打开。离线文件包含启程教学、三座站台、画面和音效。
2. 点击「开始行动」，首次会进入「启程教学站」按五步完成热身并领取出口的**通关猫条**（可随时跳过教学）；每关随时可点「提示」查看分步通关指引。
3. 第一站按 **3** 切到戴耳机的 Boss，它开场面向 Goldie，按 **K** 站稳接招；按 **1** 切回 Goldie，轻按 **J** 送它落上黄铜踏板放下断桥。接下来带齐三只猫与芯片抵达出口按 **E** 领取通关猫条。

![Goldie 从左岸出爪，Boss 腾空跃向雨棚候车台右岸的放桥踏板](docs/game/station-relay.png)

| 操作 | 键盘 |
| --- | --- |
| 移动、跳跃、短扑 | 左右方向键或 A / D，空格跳跃，Shift 短扑 |
| 单人换猫 | 1 选 Goldie，2 选 Bailey，3 选 Boss |
| 出招 | J。Goldie 可蓄力横扫，Bailey 滑铲，Boss 发出双向声浪 |
| 接招 | 站定面朝伙伴，按 K。再按一次解除 |
| 互动或救援 | E 拉闸、交接芯片或登车。靠近倒地伙伴，按住 E 救援 |
| 单人指挥、暂停 | 按住 Tab 安排跟随、留守或接招，Esc 暂停并查看提示 |

触屏同时适配竖屏与横屏，提供左侧悬浮虚拟摇杆、右侧拇指弧形动作按键、防长按菜单干扰（保留输入框粘贴）及独立入口自动全屏与右上角全屏切换。单人游戏中轻点头像换猫，长按头像布置指令。错过首班车还可以等下一班。

## 好友房间

先按下文启动房间服务，再打开它提供的游戏网页。点「好友房间」，选择建房起点，创建房间，把**同一个游戏网址和七位邀请码**发给朋友。对方输入邀请码后，在安全落脚点接过一只猫。两人带一只 AI，三人各控一只。**只有房主可以给空闲 AI 下指令。**

打开「队伍 / 挑战」邀请一位真人队友。对方有 20 秒接受或拒绝。接受后，由被挑战者选首局项目，上一局的败者选下一项。猜拳时双方暗中锁定手势，五子棋在 9×9 棋盘上横、竖或斜向连五即可赢一局。平局用同一项目重打，先赢两局结束整场。两只参赛猫及随身芯片留在站台，第三位队友仍可行动或旁观；对决开始后需双方同意才会提前取消且无赛后权益。

![Goldie 对 Bailey 的第一局九路五子棋，双方已交替落下六枚棋子](docs/game/duel-board.png)

胜者返回原房后有 **120 秒**保护。败方原本会打掉胜方一心的一击，改为败方自己失去一心，同一击最多反扣一次。正确接招和已有无敌帧都不会触发反扣。第三只猫与环境伤害沿用普通规则。复赛会更新这一对猫的胜负关系，过关和掉线期间照常计时。取消或超时不会发奖。

刷新原标签页后可在 45 秒保留期内重连。对决选项目或出手限时 45 秒，每场累计可因掉线暂停 15 秒。房主离开后由在线队友接任。

## 存档与升级

| 想继续哪段行程 | 怎么做 |
| --- | --- |
| 从单人进度建房 | 在「好友房间」的「建房起点」选当前单人档，再创建房间。队伍从该站入口和此前取得的车票开始 |
| 继续此前的合作进度 | 选「最近联机」建新房。浏览器单独保留最近的联机检查点，包含站台入口和已完成车票。血量、席位、对决保护和房码属于原房间 |
| 联机进度带回单人 | 在离房或好友大厅选择将联机检查点转入单人，确认后进入独立副本。已有副本会在确认后替换，单人原档始终保留。通关后可复制车票 |
| 切回原来的单人档 | 主菜单选择「切回单人原档」。还可切回联机副本。设置中的 JSON 导出和导入只作用于当前选择的槽位 |

升级前在「设置与存档」导出需要保留的单人槽。旧版单人档继续作为原档使用。换浏览器、设备、下载文件路径或游戏网址后，可在新位置导入备份。沿用七位邀请码和 `/rooms` 协议，原有创建、加入与重连入口仍可用。活动房间存在服务内存中；重启会结束房间并释放原码。先让队友走到下个站台入口，再停服升级或切回旧制品。

## 安装与制品

<!-- icarus-release-fact: dynamic -->
[最新 GitHub Release](https://github.com/boomkalakasha/rainline-station/releases/latest) · [全部版本](https://github.com/boomkalakasha/rainline-station/releases)

| v1.3.0 制品 | 适用场景 |
| --- | --- |
| [完整源码与预构建游戏 ZIP](https://github.com/boomkalakasha/rainline-station/releases/download/v1.3.0/Rainline-Station-v1.3.0.zip) | 解压后打开 `index.html` 单玩，或用 Node.js 启动房间 |
| [Linux amd64 房间镜像 tar](https://github.com/boomkalakasha/rainline-station/releases/download/v1.3.0/Rainline-Rooms-v1.3.0-linux-amd64.tar) | 导入已构建镜像，运行多人版 |
| [SHA-256 校验清单](https://github.com/boomkalakasha/rainline-station/releases/download/v1.3.0/SHA256SUMS.txt) | 下载后用 `sha256sum 文件名` 或 PowerShell 的 `Get-FileHash 文件名` 对照 |

**用 Node.js 运行。** 准备 Node.js 20 或更新版本，在解压后含 `package.json` 的目录执行：

```sh
npm ci --ignore-scripts
npm run build
npm run rooms
```

打开 [本机房间服务](http://127.0.0.1:18982/)，用两个标签页走一遍建房和入房。若只想在本机网页测试单人游戏，另可用 `npm start` 打开 [本机单人站台](http://127.0.0.1:18741/)。

**用 Docker 运行。** 在 Linux amd64 或兼容的 Docker 环境中执行：

```sh
docker load -i Rainline-Rooms-v1.3.0-linux-amd64.tar
docker run --rm -p 127.0.0.1:18982:18742 -e GAME_ORIGIN=http://127.0.0.1:18982 rainline-rooms:1.3.0
```

从源码构建同一入口使用 `docker build -t rainline-rooms:1.3.0 .`。容器内监听 18742，本机示例映射到 18982。邀请其他设备时，给玩家同一个可达的游戏网址，并设置 `GAME_ORIGIN` 为准确的游戏 origin；页面与 `/rooms` 共用该 origin。位于反向代理之后时可按可信代理层数设置 `TRUST_PROXY_HOPS`（默认 `0`，范围 `0–5`）以隔离不同真实访客限流。HTTPS 游戏通过 WSS 连接；直接启用 TLS 时同时提供 `TLS_CERT` 和 `TLS_KEY`。只部署 `index.html` 和同目录 `sw.js` 可提供单人静态游戏，多人模式需要运行房间服务。

## 开发与反馈

`npm test` 复验逻辑、存档和房间规则。运行 `npm run test:rooms:campaign` 可让三个独立客户端走完三站。浏览器验收需先运行以下命令：

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
npm run test:browser:online
```

[问题反馈](https://github.com/boomkalakasha/rainline-station/issues) · [安全报告](SECURITY.md) · [游戏与美术来源](docs/game/artwork.md) · [MIT 许可证](LICENSE)
