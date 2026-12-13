<p align="center">
  <img src="assets/banner.png" alt="AHU IC 3班 · 班级资料库" width="100%">
</p>

<p align="center">
  <b>安徽大学 · 2026级 · 集成电路设计与集成系统 3班</b><br>
  <sub>CONNECT · CALCULATE · CREATE</sub>
</p>

---

一个用 GitHub 免费托管的班级共享资料库：**能搜索、能按分类筛选、手机也能打开**，
同学不需要会 git，甚至不需要装任何软件。

**在线访问：** <https://w226302199-maker.github.io/ahu-ic3/>
**仓库地址：** <https://github.com/w226302199-maker/ahu-ic3>

> 同学在群里点开上面第一个链接就能用，不用注册、不用登录。

---

## 一、上线（一次性。两种方式任选：全程网页点，或本机命令行）

### 第 1 步：注册并新建仓库

1. 打开 <https://github.com>，注册账号（用邮箱即可）。
2. 点右上角 `+` → `New repository`。
3. `Repository name` 填 `ahu-ic3`（英文名网址更短），描述可以写
   `安徽大学 2026级 集成电路设计与集成系统 3班 班级资料库`。
4. 可见性选 **Public**（免费版 GitHub Pages 只支持公开仓库）。
5. 不要勾选 `Add a README file`，直接 `Create repository`。

### 第 2 步：把本文件夹的内容传上去

在新建好的空仓库页面，点 `uploading an existing file`（或 `Add file` → `Upload files`），
把本文件夹里的**所有内容**拖进去，然后点 `Commit changes`。

> ⚠️ 有两个名字以点开头的文件，Windows 资源管理器默认不显示：
> `.nojekyll` 和 `.github/workflows/build-index.yml`。
> 拖拽上传时它们**很可能被漏掉**，漏掉后面要手动补，建议直接用 GitHub Desktop 上传（见文末）。

#### 或者直接用命令行推（本机已经装好 git，这条路更干净）

```bash
cd 班级资料库
git init
git add -A
git commit -m "初始化 AHU IC 3班 资料库"
git branch -M main
git remote add origin https://github.com/w226302199-maker/ahu-ic3.git
git push -u origin main
```

第一次 `push` 会弹出浏览器让你用 GitHub 账号授权（Git Credential Manager），
授权一次之后就不用再登录了。这条路会自动带上 `.github` 和 `.nojekyll`，不会漏文件。

### 第 3 步：打开网页（GitHub Pages）

仓库 → `Settings` → 左侧 `Pages`：

- `Source` 选 **Deploy from a branch**
- `Branch` 选 **main**，目录选 **/(root)**
- 点 `Save`

等 1～2 分钟，页面顶部会出现网址：`https://w226302199-maker.github.io/ahu-ic3/`

### 第 4 步：填好自己的仓库地址

打开 `assets/config.js`，把 `repoUrl` 填上你的仓库地址：

```js
repoUrl: "https://github.com/w226302199-maker/ahu-ic3",
```

顺手可以改 `title`（网页标题）和 `subtitle`（副标题，现在是班训）。

### 第 5 步：验证

- 网页能打开，看见 3 个示例文件 → 索引正常。
- 确认后把示例文件删掉：
  `01-课程资料/高等数学/示例_可以删除.txt`、`03-代码与作业/示例_hello_可以删除.py`。

### 第 6 步（可选）：设置仓库社交预览图

仓库 → `Settings` → 最下面 `Social preview` → 上传 `assets/og-image.png`。
这样把链接发到群里，会显示带班徽的预览卡片。

---

## 二、日常怎么用

### 同学找资料

打开网址 → 搜索框输入关键词（如 `高数 第三章`，多个词用空格）→ 点 `打开` 直接看，
或点 `复制链接` 发到群里。

### 同学传资料

| 方式 | 适合谁 | 操作 |
|---|---|---|
| 网页拖拽 | 所有人 | 仓库 → 进入对应文件夹 → `Add file` → `Upload files` → 拖进去 → `Commit changes` |
| 交给班委 | 不想折腾的人 | 把文件发群里，一个人统一上传 |
| GitHub Desktop | 文件多的维护者 | 克隆 → 拖进本地文件夹 → `Commit` → `Push` |

**命名规范**：`日期_科目_内容_上传人.pdf`，例如
`2026-03-15_高数_第三章习题答案_张三.pdf`。按文件名排序就是按时间排序。

### 索引会不会自动更新？

会。每次往仓库推送文件，`.github/workflows/build-index.yml` 会自动重新扫描并生成
`data.json`，网页刷新就能看到新文件，**不用改任何代码**。

如果新文件没出现：

1. 去仓库的 `Actions` 标签页，看 `更新资料索引` 有没有跑成功；
2. 失败或没触发 → 点 `Run workflow` 手动跑一次；
3. 还是不行 → 本地装 Node 后执行 `node scripts/build-index.mjs`，把生成的 `data.json` 提交上去。

---

## 三、目录结构

```
ahu-ic3/
├─ index.html              网页首页
├─ data.json               自动生成的索引（不要手动改）
├─ assets/
│   ├─ config.js           站点配置（标题、仓库地址）← 改这里
│   ├─ style.css           样式
│   ├─ app.js              搜索 / 筛选 / 排序逻辑
│   ├─ logo.png            班徽（圆形，网页顶栏与页脚用）
│   ├─ logo-1024.png       班徽大图
│   ├─ banner.png          README 横幅
│   ├─ og-image.png        链接预览图（1200×630）
│   ├─ favicon.ico         浏览器标签页图标
│   └─ apple-touch-icon.png 手机加桌面时的图标
├─ scripts/
│   ├─ build-index.mjs     扫描文件生成 data.json
│   └─ serve.mjs           本地预览服务器（可选）
├─ .github/workflows/
│   └─ build-index.yml     推送后自动更新索引
├─ 01-课程资料/            按科目建子文件夹
│   ├─ 高等数学/
│   ├─ 大学英语/
│   └─ 专业基础课/
├─ 02-考试复习/
├─ 03-代码与作业/
├─ 04-班级事务/            通知、班费公示、网盘链接.md
├─ 05-工具模板/            模板、软件、常用表格
└─ 06-班级视觉/            班徽、海报等视觉素材
    ├─ 班徽/
    └─ 海报/
```

- 顶层文件夹名 = 网页上的「分类」，以 `01-` 这类数字开头只是为了排序，
  网页会自动去掉数字显示。
- 第二层文件夹 = 「科目」，会显示在卡片上。
- 想加分类：直接建一个 `07-实习资料/` 文件夹，网页会自动识别，不用改代码。

**文件夹里需要占位**：Git 不保存空文件夹，所以空目录里放了一个 `.gitkeep`，
传了真实文件后可以删掉。

---

## 四、限制与注意事项

### 体积限制

| 项目 | 限制 |
|---|---|
| 单个文件 | **100MB 硬上限**，超过直接传不上去 |
| 网页上传 | 单次建议 25MB 以内、文件数别太多 |
| 整个仓库 | 建议 < 1GB |
| 每月流量 | Pages 约 100GB/月，一个班完全够 |

超大文件（录课视频、活动原图）请放网盘，把链接登记到
`04-班级事务/网盘链接.md`。`node scripts/build-index.mjs` 会提示超限文件。

### 公开仓库 = 全世界可见

**绝对不要放**：学生名单、手机号、身份证号、家庭住址、成绩单、病历。
班级事务里需要公示的，用学号后四位或姓名首字母代替。

另外注意版权：老师发的付费讲义、教材扫描件、他人的作品，不适合公开上传。

### 国内访问

`github.com` 和 `*.github.io` 在国内**可能很慢或打不开**，尤其是手机流量。
如果同学反馈打不开：

1. 让同学用电脑打开，通常比手机稳；
2. 注册一个 [Cloudflare](https://www.cloudflare.com/) 免费账号，用
   `Pages` 连接这个仓库做一个镜像域名（`*.pages.dev` 国内可访问性通常更好）；
3. 或者把资料同步一份到飞书知识库 / 坚果云，群里发那个链接，GitHub 作为备份。

### 想私密怎么办

私有仓库 + Pages 需要 GitHub Pro（约 $4/月）。不想花钱又不想公开，
建议前台换成飞书知识库（免费、可设置仅班级可见、国内速度快），GitHub 只做存档。

---

## 五、常见问题

**网页 404？** Pages 没开，或者刚开还没部署完，等 2 分钟刷新。

**页面能开但显示「索引文件读取失败」？** `data.json` 还没生成。去 `Actions` 手动跑一次。

**新传的文件网页上没有？** `data.json` 还没更新，等 Action 跑完（约 30 秒）再刷新，记得强刷（Ctrl+F5）。

**手机打开是乱码/样式错乱？** 清一下浏览器缓存，或换个浏览器（微信内置浏览器有时会缓存旧版）。

**能用 git 命令吗？** 本机已经装好了 **git 2.56.1**（`C:\Program Files\Git`），
开 PowerShell 直接敲 `git` 就能用。提交署名已配置为 `Ahu-lab-web <1540911311@qq.com>`，
想改就执行 `git config --global user.name "新名字"`。图形化界面的话再装个 GitHub Desktop。

---

## 六、本地预览（可选，需要 Node.js）

```bash
cd ahu-ic3
node scripts/build-index.mjs    # 重新生成索引
node scripts/serve.mjs          # 启动本地预览
# 浏览器打开 http://127.0.0.1:8000
```

---

<p align="center">
  <img src="assets/logo-128.png" width="64" alt="班徽"><br>
  <sub>AHU IC 3班 · CONNECT · CALCULATE · CREATE</sub>
</p>
