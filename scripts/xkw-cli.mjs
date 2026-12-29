#!/usr/bin/env node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { exportPaperArtifacts, fetchMobilePaperByProtocol } from '../src/protocol/index.js';

const DEFAULT_COOKIE_CACHE_PATH = path.join(os.tmpdir(), 'xkw-protocol-cookies.json');

function printUsage() {
  console.log(`用法:
  node scripts/xkw-cli.mjs <试卷URL或ID> [选项]

示例:
  node scripts/xkw-cli.mjs https://zujuan.xkw.com/13p3601329.html
  node scripts/xkw-cli.mjs https://zujuan.xkw.com/13p3601329.html --mode qa -o paper.docx
  node scripts/xkw-cli.mjs 13p3601329 --format docx,md --mode qe

选项:
  --format <docx|md|json>   导出格式，支持逗号分隔多选如 docx,md（默认 docx）
  --mode <q|qa|qe|a>        内容模式：q=仅试题, qa=题+答, qe=答案附末尾, a=仅答案（默认 q）
  -o, --out <路径>          输出文件路径或目录（默认按试卷标题自动命名）
  --title <标题>            自定义试卷标题
  --no-parse                不包含详细解析
  --no-page-number          隐藏页码
  --cookie <Cookie>         传入已有 Cookie
  --no-cookie-cache         禁用本地会话 Cookie 复用
  --concurrency <1-8>       图片并发拉取数（默认 4）
  -h, --help                显示帮助`);
}

function parseCliArgs(argv) {
  const args = {
    input: '',
    format: 'docx',
    mode: 'q',
    out: '',
    title: '',
    includeParse: true,
    showPageNumber: true,
    cookie: '',
    useCookieCache: true,
    concurrency: 4,
    help: false,
  };

  for (let idx = 0; idx < argv.length; idx += 1) {
    const token = argv[idx];
    if (token === '-h' || token === '--help') {
      args.help = true;
    } else if (token === '--format') {
      args.format = argv[++idx] || 'docx';
    } else if (token === '--mode') {
      args.mode = argv[++idx] || 'q';
    } else if (token === '-o' || token === '--out') {
      args.out = argv[++idx] || '';
    } else if (token === '--title') {
      args.title = argv[++idx] || '';
    } else if (token === '--no-parse') {
      args.includeParse = false;
    } else if (token === '--no-page-number') {
      args.showPageNumber = false;
    } else if (token === '--cookie') {
      args.cookie = argv[++idx] || '';
    } else if (token === '--no-cookie-cache') {
      args.useCookieCache = false;
    } else if (token === '--concurrency') {
      args.concurrency = Number(argv[++idx]) || 4;
    } else if (!token.startsWith('-') && !args.input) {
      args.input = token;
    } else {
      throw new Error(`未知参数: ${token}`);
    }
  }
  return args;
}

async function readCachedCookie() {
  try {
    const raw = await fs.readFile(DEFAULT_COOKIE_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed?.cookie === 'string' ? parsed.cookie : '';
  } catch {
    return '';
  }
}

async function writeCachedCookie(cookieHeader) {
  if (!cookieHeader) return;
  try {
    await fs.writeFile(
      DEFAULT_COOKIE_CACHE_PATH,
      JSON.stringify({ cookie: cookieHeader, updatedAt: Date.now() }),
      'utf8',
    );
  } catch {
    // ignore cache write failure
  }
}

function resolveOutputPath(outArg, fileName, multiFormat) {
  if (!outArg) {
    return path.resolve(process.cwd(), fileName);
  }
  const resolved = path.resolve(process.cwd(), outArg);
  if (multiFormat) {
    const ext = path.extname(fileName);
    const base = path.extname(resolved) ? resolved.slice(0, -path.extname(resolved).length) : path.join(resolved, path.basename(fileName, ext));
    return `${base}${ext}`;
  }
  return resolved;
}

async function runCli() {
  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.help || !parsed.input) {
    printUsage();
    process.exit(parsed.help ? 0 : 1);
  }

  if (!['q', 'qa', 'qe', 'a'].includes(parsed.mode)) {
    throw new Error(`无效 --mode: ${parsed.mode}`);
  }

  const formats = parsed.format
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (!formats.length) {
    throw new Error('请指定至少一种导出格式');
  }

  const initialCookie = parsed.cookie || (parsed.useCookieCache ? await readCachedCookie() : '');
  const fetched = await fetchMobilePaperByProtocol(parsed.input, {
    cookie: initialCookie,
  });

  if (parsed.useCookieCache && fetched.cookies) {
    await writeCachedCookie(fetched.cookies);
  }

  const multiFormat = formats.length > 1;
  for (const format of formats) {
    const result = await exportPaperArtifacts(fetched.paper, {
      format,
      session: fetched.session,
      concurrency: parsed.concurrency,
      settings: {
        mode: parsed.mode,
        includeParse: parsed.includeParse,
        showPageNumber: parsed.showPageNumber,
        ...(parsed.title ? { title: parsed.title } : {}),
      },
      onProgress({ completed, total }) {
        if (total > 0 && (completed === total || completed % 20 === 0)) {
          process.stderr.write(`[xkw] 媒体抓取 ${completed}/${total}\n`);
        }
      },
    });

    const outPath = resolveOutputPath(parsed.out, result.fileName, multiFormat);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, result.data);

    const sizeKb = (result.data.length / 1024).toFixed(1);
    const summaryParts = [
      `已输出: ${outPath}`,
      `大小: ${sizeKb} KB`,
      `题数: ${result.paper.questionCount}`,
      `MathML: ${result.paper.formulaStats.mathmlCount}`,
      `LaTeX: ${result.paper.formulaStats.latexCount}`,
    ];
    if (typeof result.stats.embeddedMedia === 'number') {
      summaryParts.push(`内嵌图: ${result.stats.embeddedMedia}`);
    }
    console.log(summaryParts.join(' | '));
  }
}

runCli().catch((err) => {
  console.error(`[xkw] ${err?.message || err}`);
  process.exit(1);
});
