# xuekewang

学科网 / 组卷网（`zujuan.xkw.com` & `mzujuan.xkw.com`）试卷提取、原生可编辑 Word 公式导出（`Times New Roman` + 宋体）与 A4 排版打印助手。

## 开始使用（安装油猴脚本）

### 1. 安装脚本管理器

在浏览器中任选其一安装：

- Chrome / Edge / 国产 Chromium 内核浏览器：[篡改猴 Tampermonkey](https://www.tampermonkey.net/) 或 [脚本猫 ScriptCat](https://docs.scriptcat.org/)
- Firefox：[Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/) / [Violentmonkey](https://violentmonkey.github.io/)
- Safari / iOS：[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)

### 2. 一键安装脚本（国内直装镜像）

点击下方任意链接即可直接唤起油猴安装页面，点击 **安装** 即完成：

| 线路 | 一键安装链接 | 说明 |
| --- | --- | --- |
| 国内镜像 1（推荐） | [点击安装（jsdmirror）](https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js) | 国内 CDN，响应快 |
| 国内镜像 2 | [点击安装（gcore jsDelivr）](https://gcore.jsdelivr.net/gh/macanine/xuekewang@main/xuekewang.user.js) | 备用 CDN 线路 |
| 国内镜像 3 | [点击安装（gh-proxy）](https://gh-proxy.com/https://raw.githubusercontent.com/macanine/xuekewang/main/xuekewang.user.js) | GitHub 实时反代，更新无缓存延迟 |
| GitHub 原链 | [点击安装（GitHub Raw）](https://raw.githubusercontent.com/macanine/xuekewang/main/xuekewang.user.js) | 需直连 GitHub |

也可以在油猴管理面板点 **新建脚本**，手动复制本仓库根目录的 [`xuekewang.user.js`](./xuekewang.user.js) 粘贴保存。

## 怎么用

装好脚本后，打开任意 `zujuan.xkw.com` 或 `mzujuan.xkw.com` 试卷详情页即可直接使用：

1. **直接点网页原有的「试卷下载 / 下载试卷」**
   - 脚本默认自动接管原生下载按钮，点击即打开 A4 排版预览（也可在右侧抽屉 **导出 → 接管动作** 切换为点击直接导出 `.docx`）。
2. **使用底部悬浮指令栏**
   - **排版预览**：进入所见即所得 A4 排版工作室，支持单/双页视图、缩放、6 套版式预设、字体/字号/行距调整、点击任意题目微调答题留白或前后分页，支持直接打印与导出 PDF。
   - **DOCX**：一键导出原生 Word 文档（`.docx`），内置离线图片与 Word 原生可编辑 OMML 公式，默认 `Times New Roman` + `宋体`。
   - **MD**：一键导出带 `$...$` 公式源码的 Markdown 文档（`.md`）。
   - **接管**：一键开关原生下载按钮接管（绿点亮起为开启）。
   - **移动版**（PC 页面显示，**推荐**）：一键跳转 `mzujuan.xkw.com` 移动端页面，脚本已在 `document-start` 内置防跳回 Hook（桌面浏览器不会再被踢回 PC 端）。

> **推荐提示**：导出原生可编辑 Word 公式（OMML）和 LaTeX 源码时，**优先点底部「移动版」或在 `mzujuan.xkw.com` 下使用**（协议与移动端数据源才包含完整 MathML / LaTeX 公式、答案与解析；PC 页内兜底仅含题干与公式图）。

## 核心特性

- **PC & 移动端双端即用**：自动接管原生下载入口，按「移动端 Nuxt 内存 → 会话缓存 → 跨站协议直拉 → PC 页内提取」多策略获取全卷试题、答案与解析。
- **原生公式引擎与实体净化**：解码内嵌 MathML / LaTeX 元数据并补全复用公式，自动净化 `&nbsp;` / `&amp;nbsp;` / `&#160;` 等 HTML 实体，导出零 `nbsp` 残留；预览支持 **原生 MathML / 矢量 SVG / LaTeX 源码** 切换。
- **多格式导出**：
  - **原生 Word（`.docx`）**：零依赖打包标准 OOXML，MathML 转为 Word 原生 OMML（`<m:oMath>`），全篇 `Times New Roman` + `宋体`，保留选项表格、A4 页边距、页码域及自定义留白/分页。
  - **Word 富文本剪贴板**：一键复制含 `<math>` 富文本，粘贴到 Word 自动转为原生公式。
  - **Markdown + LaTeX（`.md`）**：保留 `$...$` 公式源码与插图链接。
- **自适应 A4 排版工作室**：零外部 CDN 依赖，PC 与手机浏览器均可流畅预览排版。

## 进阶：命令行纯协议导出（CLI / ESM）

如需在终端直接批量导出，传入任意 `zujuan` / `mzujuan` 试卷链接或简写 ID（如 `13p3601329`）即可：

```bash
# 默认导出仅试题原生 .docx
npm run fetch -- https://zujuan.xkw.com/13p3601329.html

# 一次拉取同时导出「试题+答案解析」的 .docx 与 .md
node scripts/xkw-cli.mjs https://zujuan.xkw.com/13p3601329.html --mode qa --format docx,md -o ./output/13p3601329

# 仅导出答案附末尾的 Markdown + LaTeX
node scripts/xkw-cli.mjs 13p3601329 --mode qe --format md
```

ESM 编程调用：

```js
import { exportPaperByProtocol } from './src/protocol/index.js';

const { data, fileName, paper, stats } = await exportPaperByProtocol('https://zujuan.xkw.com/13p3601329.html', {
  format: 'docx',
  settings: { mode: 'qa' },
});
```

## 开发与构建

需要 Node.js 20+：

```bash
npm install
npm run build   # 打包生成 dist/xuekewang.user.js 并同步更新根目录 user.js
npm run dev     # 监听 src/ 自动重新构建
npm test        # 运行核心模块单元测试
```

目录结构：

```text
src/
├── config/      # 油猴元数据、默认配置、版式预设与存储适配
├── router/      # PC ↔ mzujuan URL 规范化解析
├── crawler/     # Nuxt 提取、跨站 GM 协议拉取、PC DOM 兜底与下载接管
├── formula/     # MathML/LaTeX 解码、HTML 实体净化与 Word OMML 转换
├── exporter/    # 原生 .docx / Word 富文本 / Markdown+LaTeX 导出
├── protocol/    # 纯 HTTP 协议拉取与离线导出
├── preview/     # A4 排版引擎、样式、预览端脚本与浮层桥接
├── ui/          # 悬浮指令栏、广告清理与轻量提示
└── main.js      # 双端统一入口
```
