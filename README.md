# 血色牌局 · 联机版（2-4 人）

还原桌游《血色牌局》的联机实现 + 经典德州扑克模式，Web 网页版，云服务器/局域网开服即玩。
目前已经部署在云服务器，点击 https://blood-table.top 开玩

## 《勿停 · 倒带》单人案件《全员撤离》

[在线游玩](https://blood-table.top/rewind/index.html) 或用浏览器打开 [本地游戏](client/public/rewind/index.html)。无需建房或登录。开场先看三年前的出口监控，再拆开姚禾的信。标题页可以开声音或关闭强惊吓。

独立片段 [《灯亮了吗？》](https://blood-table.top/rewind/aftercall.html) 也可以从标题页进入，或直接打开 [本地试玩](client/public/rewind/aftercall.html)。这段试玩不读写正篇存档。

第一次调查时，向左拖到黄色标记，点「放大副驾」，再点「保存截图」。按住「倒带」也能找到第一条线索。「怎么玩」里可以重看开场，「给点提示」会告诉你下一步怎么做。左右方向键微调时间，空格播放或暂停，F 切换工具，S 保存证据，Esc 跳过演出或暂停。看完结局可以重填调查表。进度存在当前浏览器，本地文件、开发地址和线上地址之间不互通。

独立游戏文件在 `client/public/rewind/`，随 Vite 构建复制到 `client/dist/rewind/`。保留整个目录即可离线运行。开场和提示在 `guide.js`，剧情规则在 `case.js`，调查与存档在 `game.js`，证人、调查表与结局在 `dossier.js`，演出和混音在 `footage.js`。更换对白可在安装了对应中文语音的 Windows 电脑上运行 `scripts/rewind-dialogue.ps1`。美术记录见 [单人版画面记录](rulebook/rewind/FULL-ART.md)。

## 在线游玩（现成服务器）

**https://blood-table.top** —— 打开即玩：创建房间后把「网址 + 房间码」发给朋友，
朋友打开网址、粘贴房间码即可加入。无需安装任何东西。

- **血色牌局模式**（主模式，按 `rulebook/RULES.md` 严格还原）：
  每人一副 54 张牌，8 阶段回合制（抽牌→换牌→出牌→对决→结算→购买→删牌→重整），
  暗扣 5 张同时亮牌比牌型（含 JOKER/强化芯片合成的五条~七条等扩展牌型），
  黑市购买强化芯片/道具/秘密交易，血筹为货币、车票为胜利目标（2/3/4 人局 24/20/16，房主可自定义 8-30），
  临时特权证决定行动顺序与额外换牌次数。全部 58 名角色技能均已自动化（拓展角色含少量交互流程，见角色详情内的实装说明）。
  内置速攻计分变体：**抢跑**（本局首个夺魁额外 +1🎫）与**连胜**（连续回合夺魁从第二连起每次 +1🎫），
  奖励前几轮连打建立胜势的速攻打法，制衡芯片发育流。
- **经典德州扑克模式**：完整德扑规则（盲注/边池/单挑特例等），建房时可切换。
- **扫雷竞速模式**：1~2 人相同雷位独立棋盘竞速，全覆盖开局、点雷出局、先扫完或活到最后者胜。
- **血色猎场模式**（格子战棋，规则见 `rulebook/RULES-TACTICS.md`）：2~4 人在随机对称地图上
  回合制大逃杀——行动点制移动/攻击/技能（距离与射程按曼哈顿距离、墙挡脚不挡手）、
  三种静态守卫野怪，最后存活者获胜。
- **心有灵犀模式**（双人填词趋同，规则见 `rulebook/RULES-CONVERGE.md`）：两人不交流每轮各写
  一个词，两边都提交后同时亮牌，宽松归一化判同（全角/半角、大小写、空格不敏感），
  想到同一个答案即相遇、用时轮数即默契值；不限时、提交后可改、支持观战。
- **你画我猜模式**（2~4 人轮流作画猜词，规则见 `rulebook/RULES-DRAW.md`）：画手从简单/中等/困难
  三档候选里挑一个词作画（×1/×1.5/×2 计分），其他人在猜词框里猜——越快猜中得分越高、画手按猜中人数
  得分；猜词宽松归一化 + 常见别称，接近只提示本人，猜中后的发言只对画手与猜中者可见；
  画面经增量笔画同步（专用限流、新进房/重连补整幅快照），词库只在服务端。
- **勿停模式**（1~4 人合作夜路逃亡，仅电脑，规则见 `rulebook/RULES-DRIVE.md`）：共乘一辆车行驶在深夜
  无限夜路上。v2 三根支柱：**真弯道**（连续转向，弯道把车往外甩，不打方向冲出路面）、
  **信息不对称**（挡风玻璃上趴着个东西，挡住驾驶员的左边、车越慢挡得越狠；副驾驶看导航地图，用快捷喊话和
  地图标记传达；Tab 切岗位）、**夜行者主动袭击停下的车**（车一停稳附近的全冲过来扒车撕扯，
  唯一的解法是开得比它更快——约 32km/h 起、随路牌升高；而加油站必须停车）。服务器模拟制（15Hz 权威模拟 + ~10Hz 视图广播，
  客户端只发按键意图并做转向预测）；画面是 three.js / WebGL 真 3D（按需加载，进勿停对局才下载），
  后视镜为实时画面，被扒/被爬的一侧亮红色警示灯。房主可调路牌间隔/车耐久/猎影凶度/爬窗频率/
  弯道凶度/目标模式。**勿停的 3D 画面无法自动化测试**：纯逻辑都在 `client/src/drive/` 的
  roadPath/fx/map/cluster/clinger 里单测，3D 场景靠真浏览器目检（本机 localhost 下有 `window.__drvDev`
  与 `window.__drv` 诊断入口，可读实时视图、量真实帧耗时，线上不暴露）。

## 运行

要求 Node.js ≥ 20。

```bash
npm install        # 首次安装依赖（workspaces: server + client）

npm run dev        # 开发模式：服务端 :3000 + 前端 Vite :5173（浏览器访问 5173）

npm run build      # 构建前端到 client/dist
npm start          # 生产模式：单端口 :3000 同时提供网页和 WebSocket（联机用这个）
```

本地试玩时浏览器打开 `http://localhost:3000`。建房时选择模式、人数上限、拓展选将与拓展黑市开关
（开局必定角色：角色牌足够时每人随机 2 张选 1——拓展选将开启后 3/4 人局同样可选将，基础池 3/4 人局随机分配 1 名），
把网址和房间码发给朋友即可。所有阶段 60 秒超时托管，断线重连自动恢复座位与手牌。

## 安全（公网开放）

服务面向公网开放（无需账号即可游玩），内置滥用防护：
消息大小上限 16KB、全局/单 IP 连接数与新建连接频率限制、每连接消息限速（超速丢弃、持续洪泛断开）、
房间总数与单 IP 建房数配额、加入尝试限速（防房间码枚举）、昵称清洗与重名后缀、房主请离玩家、
空房自动回收（换房/离场即时清理，无泄漏）。服务器建议配合防火墙（Web 服务器仅放行 22/80/443，
应用端口 3000 限本机访问）与 `pm2-logrotate` 使用。

线上服务器架构：nginx 反代 443 → 本机 3000（`deploy/nginx-blood-table.conf`），
HTTPS 证书由 certbot（Let's Encrypt）签发并自动续期，80 强制跳转 443；
客户端按页面协议自动使用 ws/wss，无需区分。

## 云服务器部署

推荐直接部署在云服务器上（2核1G 起步，Ubuntu 22.04/24.04），所有玩家直连、无需任何组网工具：

```bash
# 服务器上
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git curl && sudo npm i -g pm2
git clone https://github.com/hellcrown/Blood-Table.git
cd Blood-Table && bash deploy.sh
```

**安全组怎么放行，取决于你要哪种模式**（两种模式不要混用）：

| 模式 | 安全组放行 | 玩家访问 | 说明 |
| --- | --- | --- | --- |
| **生产（推荐）** | 22 / 80 / 443，**不放行 3000** | `https://你的域名` | nginx 反代 443 → 本机 3000；账号密码与管理密钥全程 TLS，也绕不开 nginx 层防护 |
| 内网 / 试玩 | 22 + 3000 | `http://服务器IP:3000` | 明文 HTTP，**口令与管理密钥会以明文过网**，仅限内网或临时试玩 |

> ⚠️ 早期文档在这里前后矛盾（一处写「3000 限本机」、一处写「放行 3000」）。以本表为准：
> 公网生产环境**不要**直接放行 3000。另外 `deploy.sh` 的回显也不再诱导你开放 3000 端口。

生产模式（nginx + Let's Encrypt）落地步骤——`deploy/nginx-blood-table.conf` 是现成配置，此前没有任何文档说明怎么用它：

```bash
sudo cp deploy/nginx-blood-table.conf /etc/nginx/sites-available/blood
sudo ln -s /etc/nginx/sites-available/blood /etc/nginx/sites-enabled/blood
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名          # 自动签发并配置续期；证书到期前会自动续
```

> nginx 配置里的三处细节别删：`/ws` 的 `Upgrade`/长超时（否则对局被掐断）、
> `X-Real-IP`/`X-Forwarded-For`（缺了它服务端眼里的来源 IP 全是 127.0.0.1，
> 单 IP 配额会退化成全站共享）、`/assets/` 长缓存 + `index.html` 协商缓存（发版后刷新即得新版）。

> **发版后玩家侧感知**：服务端 `GET /api/version` 下发当前部署的**构建标识**（构建产物的哈希资源名，
> 如 `index-b4DagTlm.js`，启动时从 `client/dist/index.html` 里读出），前端每 5 分钟 / 回到前台比对一次：
> 页面自己的构建标识（取自 `import.meta.url`）与它不同，就说明这个标签页还开着旧包 →
> 大厅顶部弹出「🆕 新版本已发布」横幅与「立即刷新」按钮，而不是靠玩家自己想起来刷新。
> 之所以不用更新日志日期：那个口径要求每次发版都改日志，而实际最近 30 个提交里 21 个根本没动它，
> 同一天内多次发版就完全检测不到。取不到构建标识时（开发环境 / 未升级的老服务端）才回退按日期比
> （同日不提示：两个方向都无从判断先后，宁可漏报也不让所有人白刷一次）。
> 「稍后」按**具体版本**记忆（换版本会重新提示）；玩家没读过的更新日志另在「📜 更新日志」入口显示角标，点开即消。
>
> **更新日志的写作口径**：`shared/src/changelog.ts` 是给**玩家**看的，只写玩家看得见、用得上的变化；
> 命令、部署、仓库、接口、限流参数、管理端功能等开发/运维细节写在本 README 与提交记录里，不要写进日志。
> `server/test/changelog.test.ts` 用开发者词汇黑名单守着这条口径（并有「黑名单确实有牙」的用例防止守卫退化）。

> **更新与进行中对局**：deploy.sh 默认进入「排水」模式——先向所有进行中的对局广播更新公告，等待对局自然结束（上限 900 秒，超时强制重启）再重启服务。`DEPLOY_NO_DRAIN=1 bash deploy.sh` 或 `bash deploy.sh --now` 可跳过等待；`DEPLOY_DRAIN_MAX=1800` 可调上限。重启会清空内存中的对局状态（玩家会被送回大厅）。
前端构建产物 `client/dist` 已随仓库提交，服务器无需构建（1G 内存小机可跑）。
建仓后执行一次 `pm2 save && pm2 startup` 可开机自启。

## 血色牌局模式速览

- **每人独立 54 张牌堆**（含大小王），初始构筑两轮「抽 8 删 ≤4」
- 每回合 8 阶段：抽牌（至手牌上限 6）→ 换牌（默认 3 次，特权证 4 次，未用次数兑 1 血筹/次）→
  出牌（暗扣 5 张，界面上实时显示当前牌型）→ 对决（亮牌宣告）→
  结算（牌型 → 5 张总点数 → 离特权证顺时针最近；按名次发车票/血筹）→
  购买（黑市五格，买/跳过循环，右两格叠 1 血筹）→ 删牌（免费 1 张 + 2 血筹/张）→
  重整（重洗牌库 或 +2 血筹）
- 强化芯片可把牌改点/改花色/造出五条~七条/触发血筹效果；备用道具（荷官证）可翻转比较规则；
  秘密交易买后立即结算
- 集齐目标车票立即获胜；平局比血筹、再比特权证距离；房主可「再来一场」
- 完整规则与黑市 57 张卡表见 `rulebook/RULES.md`

## 经典德州扑克模式速览

- 标准 2-4 人：盲注轮转（2 人单挑庄家即小盲）、最小加注、不足额全下不重开行动权、边池切分
- 默认盲注 5/10、初始筹码 1000，房主可改；筹码打光即出局，最后留在桌上者胜

## 血色猎场模式速览

- 2~4 人，每人 HP 10、每回合 4 行动点（AP）：移动一格/攻击/技能各耗 1 点，用完自动结束回合
- 移动按 BFS 真实路径计费（墙/野怪/玩家都是障碍）；**距离与射程一律按曼哈顿距离**（墙挡脚不挡手）
- 技能：重击（伤害 4，冷却 3 个自己回合）与包扎（自回 3，冷却 4 个自己回合）
- 野怪全静态：血蛭 / 废墟弩手（远程）/ 石像守卫（精英）；走进射程被拦截、打不死被反击
- 地图 180° 中心对称随机生成（11×11 / 15×15 / 19×19），回合时限 30/60/90 秒房主任选；
  HP≤0 淘汰，最后存活者获胜
- 支持🤖机器人补位：单人加 bot 即可开局，AI 会走位接敌/算斩杀/用技能/残血自保
- 完整规则与数值表见 `rulebook/RULES-TACTICS.md`

## 项目结构

```
shared/src/
  protocol.ts             前后端共享的 WS 消息与类型
  changelog.ts            更新日志（前端渲染 + 服务端 /api/version 的版本比对口径）
  updateNotice.ts         「新版本已发布」提示的判定（纯函数，前后端与测试共用）
  bloodCards.ts           黑市牌定义（基础 25 种 57 张，拓展黑市另 27 种 55 张，数据驱动）
  bloodEval.ts            血色对决评估器（前后端共用，出牌实时牌型提示）
  bloodChars.ts           58 名角色定义（含难度分级与实装说明）
  tacticsProtocol.ts      血色猎场协议与数值表（角色/野怪/地图预设，数据驱动）
  tacticsGrid.ts          血色猎场棋盘几何（BFS 移动/曼哈顿距离，服务端校验与客户端高亮共用）
server/src/
  blood/                  血色模式引擎（8 阶段状态机/视图/超时托管/机器人 AI）
  tactics/                血色猎场引擎（对称地图生成/回合制行动点/静态野怪）
  game/                   经典德扑引擎
  rooms.ts                房间、会话、重连、广播、计时、配额与排水
  index.ts                HTTP + WebSocket 服务、静态托管、鉴权、心跳、限流
  auth.ts | matchlog.ts | feedback.ts   账号/天梯落库、对局统计、反馈
  net/limits.ts           限流原语（滑动窗口 / 令牌桶 / 按 IP 表）
server/test/              单元测试 + 随机整场模拟 + HTTP 接入层测试 + WS 端到端冒烟
client/src/
  net/socket.ts           WS 客户端、自动重连、token 管理、血战日志本地累积
  net/version.ts          版本提示（取构建标识 + 读存储的薄壳）
  pages/Lobby|Room|Table|BloodTable
  components/             卡牌、座位、操作栏、结算浮层、日志、图鉴、管理面板
bin/bloodtable            服务器运维命令（update/deploy/restart/logs/clear/status…）
deploy/nginx-blood-table.conf  线上 nginx 反代配置（443 → 本机 3000）
```

服务端为权威服务器：规则判定全在服务端，私有信息（手牌/牌堆/弃牌区）只下发给所有者。

## 测试

```bash
npm test           # 625 个服务端用例：德扑规则回归 + 血色评估器 + 血色引擎流程 + 角色技能 + 机器人
                   # + 扫雷/猎场/心有灵犀/你画我猜/勿停引擎与房间接线 + 随机整场模拟（牌张守恒等不变量）
                   # + 账号/天梯 + 更新日志版本与写作口径 + 房间生命周期（请离/重连/空房回收）+ 广播体积 + HTTP 接入层
                   # （client 另有 165 个：画布几何/日志合并/勿停道路几何·预测平滑·地图·仪表盘·挡风玻璃上那东西的纯逻辑 + 组件 jsdom）
```

端到端脚本（**先启动服务器**；`bloodSmoke.ts` 会真的打完整局，含对决演示节奏，通常需要几十秒到几分钟）：

```bash
cd server && npx tsx test/bloodSmoke.ts   # 血色模式 2 机器人完整对局到车票胜利（2 人局目标 24）
cd server && npx tsx test/smoke.ts        # 经典模式联机 + 断线重连
```

> 这两个脚本不在 `npm test` 里（文件名不匹配 vitest 的 `*.test.ts`），需要手动跑。
> 失败时会打印最后一次看到的阶段/提示，以及两个机器人期间收到的**服务端拒绝与连接关闭**记录 ——
> 「等待超时」几乎总是症状，真正原因在那几行里。

## 已知限制

- 对局状态在内存中，服务器进程重启后进行中的对局会丢失
- 浏览器后台标签页可能被系统挂起导致连接中断，回到前台刷新页面即可恢复
- 血色模式角色技能已全部自动化；观战已支持（大厅输入房间码点「观战」，不占座位、可随时入座；AI 机器人补位已支持）

## 云服务器部署

1. 购买任意云服务器（2核1G 起步即可），系统镜像选 **Ubuntu 22.04**，安全组放行 TCP 22 与 3000；
2. SSH 登录后安装 Node 20+ 与 git，然后：
   ```bash
   git clone https://github.com/hellcrown/Blood-Table.git
   cd Blood-Table
   bash deploy.sh
   ```
3. 访问 `http://服务器IP:3000` 即可游玩；代码更新后 `git pull && bash deploy.sh` 一键重启。

说明：前端构建产物 `client/dist` 已随仓库提交，服务器上无需构建（1G 内存小机也跑得动）；
`deploy.sh` 使用 pm2 守护进程并开机自启（`pm2 save` 后执行一次 `pm2 startup` 按提示操作）。

| 命令                        | 作用                                    |
| --------------------------- | --------------------------------------- |
| bloodtable update           | 拉最新代码并重启（最常用）              |
| bloodtable deploy           | 只部署当前代码并重启（**不联网**，见下） |
| bloodtable restart / reboot | 重启游戏服务                            |
| bloodtable clear            | 一键清空所有房间                        |
| bloodtable status / logs    | 看运行状态 / 看日志                     |

`bloodtable` 本体就在仓库里（`bin/bloodtable`），不再是只存在于服务器上的手写脚本——换机器、重装服务器都不再丢命令。
脚本会自行定位仓库目录（顺序：`$BLOOD_TABLE_DIR` → 脚本所在仓库 → `~/Blood-Table`），因此从 `/usr/local/bin` 调用也能找到代码。
新机器安装与查看用法：

```bash
sudo ln -sf "$PWD/bin/bloodtable" /usr/local/bin/bloodtable   # 或 bash bin/bloodtable install
bloodtable help                                              # 查看全部子命令
```

> **两种上线方式**：① 服务器上 `git pull && bash deploy.sh`（= `bloodtable update`，最常用）；
> ② 本机 `git push server main` —— 线上仓库设置了 `receive.denyCurrentBranch=updateInstead`，
> 推送会直接更新服务器的工作区，但**不会重启进程**，还须执行 `bloodtable deploy`（只跑 deploy.sh，
> 不依赖外网）或 `bloodtable restart` 才生效。
> 本仓库另有一个指向线上仓库的 `server` 远端（地址见本机 `.git/config`，不写入本文档）。

> **为什么要有 `deploy`**：线上机器出网到 GitHub 并不稳定（实测多次连接超时 / TLS 中断），
> 而 `update` 的第一步就是 `git pull` —— 网络一抖，明明代码已由推送到达服务器却上不了线。
> `update` 现在会在拉取失败时**明确告警后继续部署当前工作区代码**，只想上线当前代码可直接用 `deploy`。

> **推送被拒怎么查**（`Entry 'xxx' not uptodate. Cannot merge.` / `Could not update working tree to new HEAD`）：
> `updateInstead` 要求线上工作区**干净**才能更新，报错既不说谁改的、也不说怎么修；若该文件还带
> `skip-worktree` 位，连服务器上 `git status` 都显示干净。直接在服务器跑 `bloodtable doctor` 自检，
> 或手工修复：
>
> ```bash
> git update-index --no-skip-worktree <文件> && git checkout -- <文件>
> ```
>
> 这个坑的源头是「在服务器上跑 `npm install`」——它会重写被跟踪的 `package-lock.json`。
> `deploy.sh` 现已改用 `npm ci`（只按 lock 安装、从不写 lock），并在部署后断言 lock 未被改动。
>
