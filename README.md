<div align="center">

# xuekewang

学科网 / 组卷网（`zujuan.xkw.com` & `mzujuan.xkw.com`）试卷提取、**原生可编辑 Word 公式（OMML）导出**与 **A4 排版打印工作室**。

[![Version](https://img.shields.io/badge/version-v8.0.1-2563eb?style=flat-square)](./xuekewang.user.js)
[![Format](https://img.shields.io/badge/export-DOCX%20%7C%20Markdown%20%7C%20PDF-10b981?style=flat-square)](#核心特性)
[![Formula](https://img.shields.io/badge/formula-OMML%20%7C%20MathML%20%7C%20LaTeX-7c3aed?style=flat-square)](#核心特性)
[![License](https://img.shields.io/badge/license-MITNC--1.0-64748b?style=flat-square)](./LICENSE)

[快速安装](#快速安装油猴脚本) · [使用指南](#使用指南) · [核心特性](#核心特性) · [命令行导出](#进阶命令行与-esm-调用) · [开发与构建](#开发与构建)

</div>

<p align="center">
  <img src="./assets/demo.png" alt="xuekewang A4 排版预览工作室与原生公式导出界面" width="100%" />
  <br />
  <sub>所见即所得 A4 双页排版预览 · 原生 MathML 数学公式渲染 · 支持单题手动分页与一键导出原生 Word (.docx) / Markdown</sub>
</p>

## 快速安装（油猴脚本）

### 1. 安装脚本管理器

在浏览器中任选其一安装：

- **Chrome / Edge / 国产 Chromium 浏览器**：[篡改猴 Tampermonkey](https://www.tampermonkey.net/) 或 [脚本猫 ScriptCat](https://docs.scriptcat.org/)
- **Firefox**：[Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/) / [Violentmonkey](https://violentmonkey.github.io/)
- **Safari / iOS**：[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)

### 2. 一键安装脚本（国内直装镜像）

点击任意线路即可唤起油猴安装页，点 **安装** 即可使用（后续自动更新）：

| 线路 | 一键安装链接 | 说明 |
| --- | --- | --- |
| 国内镜像 1（推荐） | [**点击安装（jsdmirror）**](https://cdn.jsdmirror.com/gh/macanine/xuekewang@main/xuekewang.user.js) | 国内 CDN，响应快 |
| 国内镜像 2 | [点击安装（gcore jsDelivr）](https://gcore.jsdelivr.net/gh/macanine/xuekewang@main/xuekewang.user.js) | 备用 CDN 线路 |
| 国内镜像 3 | [点击安装（gh-proxy）](https://gh-proxy.com/https://raw.githubusercontent.com/macanine/xuekewang/main/xuekewang.user.js) | GitHub 实时反代，更新无缓存延迟 |
| GitHub 原链 | [点击安装（GitHub Raw）](https://raw.githubusercontent.com/macanine/xuekewang/main/xuekewang.user.js) | 需直连 GitHub |

> 也可在油猴管理面板点 **新建脚本**，手动复制仓库根目录的 [`xuekewang.user.js`](./xuekewang.user.js) 粘贴保存。

## 使用指南

装好脚本后，打开任意 `zujuan.xkw.com` 或 `mzujuan.xkw.com` 试卷详情页即可开始使用：

### 方式一：直接点击网页原有的「下载试卷」按钮

脚本默认自动接管页面原生下载按钮，点击即打开 **A4 排版预览工作室**；如需跳过预览直接下载，可在右侧抽屉 **导出 → 接管动作** 切换为「直接导出 Word (`.docx`)」。

### 方式二：使用页面底部悬浮指令栏

| 按钮 | 功能说明 |
| --- | --- |
| **排版预览** | 打开所见即所得 A4 排版工作室，支持单/双页切换、缩放、6 套版式预设、字体/字号/行距调整、点击单题微调答题留白与前后分页，支持打印与导出 PDF |
| **DOCX** | 一键导出原生 Word 文档（`.docx`），内嵌离线图片与 Word 原生可编辑 OMML 公式，默认 `Times New Roman` + `宋体` |
| **MD** | 一键导出带 `$...$` 公式源码的 Markdown 文档（`.md`） |
| **接管** | 一键开关原生下载按钮接管（绿点亮起为开启） |
| **移动版**（推荐） | PC 端一键跳转 `mzujuan.xkw.com`，内置 `document-start` 防跳回 Hook，桌面浏览器不会被踢回 PC 端 |

> **最佳实践**：导出 **原生可编辑 Word 公式（OMML）**、**LaTeX 源码** 以及 **完整答案与解析** 时，优先点击底部 **「移动版」** 或直接在 `mzujuan.xkw.com` 打开试卷（移动端/协议数据源包含完整 MathML / LaTeX 元数据与解析；PC 页内兜底仅含题干与公式图）。

## 核心特性

- **双端智能提取**：自动接管 PC & 移动端下载入口，按「移动端 Nuxt 内存 → 会话缓存 → 跨站协议直拉 → PC 页内提取」多策略获取全卷试题、答案与解析。
- **原生公式引擎与实体净化**：解码内嵌 MathML / LaTeX 元数据并补全复用公式，自动清理 `&nbsp;` / `&amp;nbsp;` / `&#160;` 等 HTML 实体，导出零乱码残留；预览支持 **原生 MathML / 矢量 SVG / LaTeX 源码** 实时切换。
- **自适应 A4 排版工作室**：零外部 CDN 依赖，PC 与手机浏览器均可流畅预览排版，支持仅试题、试题与解析、答案附末尾、仅答案 4 种内容模式。

| 导出格式 | 特点 |
| --- | --- |
| **原生 Word（`.docx`）** | 零外部依赖打包标准 OOXML，MathML 自动转为 Word 原生 `<m:oMath>` 可编辑公式，全篇 `Times New Roman` + `宋体`，完整保留选项表格、A4 页边距、页码域及自定义留白/分页 |
| **Word 富文本剪贴板** | 一键复制含 `<math>` 富文本，直接粘贴进 Word 即自动识别为原生公式 |
| **Markdown（`.md`）** | 保留 `$...$` LaTeX 公式源码与插图链接，适合 Obsidian / Typora / 题库整理 |
| **打印 / PDF** | 所见即所得分页输出，自动隐藏编辑标记，直接打印或另存为 PDF |

## 进阶：命令行与 ESM 调用

无需打开浏览器，在终端传入任意 `zujuan` / `mzujuan` 试卷链接或简写 ID（如 `13p3601329`）即可直接批量导出：

```bash
# 默认导出仅试题原生 .docx
npm run fetch -- https://zujuan.xkw.com/13p3601329.html

# 一次拉取同时导出「试题 + 答案解析」的 .docx 与 .md
node scripts/xkw-cli.mjs https://zujuan.xkw.com/13p3601329.html --mode qa --format docx,md -o ./output/13p3601329

# 仅导出答案附末尾的 Markdown + LaTeX
node scripts/xkw-cli.mjs 13p3601329 --mode qe --format md
```

在 Node.js（ESM）中以编程方式调用：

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
npm run build   # 打包生成 xuekewang.user.js、user.js 与 dist/xuekewang.user.js
npm run dev     # 监听 src/ 自动重新构建
npm test        # 运行核心模块单元测试
```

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

## 开源协议

本项目采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 协议开源。
