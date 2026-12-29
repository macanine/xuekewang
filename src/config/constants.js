export const PC_HOST = 'zujuan.xkw.com';
export const MOBILE_HOST = 'mzujuan.xkw.com';
export const MOBILE_ORIGIN = `https://${MOBILE_HOST}`;
export const FORMULA_CDN_BASE = 'https://staticzujuan.xkw.com/quesimg/';

export const MOBILE_AD_SELECTORS = Object.freeze([
  '.app-box',
  '.default-app-box',
  '.open-app-bar',
  '.download-app-banner',
  '.app-download-tip',
  '.aside-pop.activity-btn',
  '.ai-entry.fixed',
]);

export const FORMULA_MODES = Object.freeze([
  { value: 'native', label: '原生 MathML' },
  { value: 'svg', label: '矢量 SVG' },
  { value: 'latex', label: 'LaTeX 源码' },
]);

export const PRINT_MODES = Object.freeze([
  { value: 'q', label: '仅试题' },
  { value: 'qa', label: '试题与答案解析' },
  { value: 'qe', label: '答案解析附末尾' },
  { value: 'a', label: '仅答案与解析' },
]);

export const FONT_OPTIONS = Object.freeze([
  { value: '"Times New Roman", SimSun, "Songti SC", serif', label: '宋体 + 新罗马' },
  { value: 'SimSun, "Songti SC", serif', label: '宋体' },
  { value: '"Microsoft YaHei", "PingFang SC", sans-serif', label: '微软雅黑' },
  { value: 'SimHei, "PingFang SC", sans-serif', label: '黑体' },
  { value: 'KaiTi, "Songti SC", serif', label: '楷体' },
  { value: 'FangSong, "Songti SC", serif', label: '仿宋' },
  { value: '"Noto Serif SC", "Times New Roman", serif', label: '思源宋体' },
  { value: '"Noto Sans SC", "PingFang SC", sans-serif', label: '思源黑体' },
]);

export const SIZE_OPTIONS = Object.freeze([
  '14px',
  '15px',
  '16px',
  '17px',
  '18px',
  '20px',
  '22px',
]);

export const LINE_HEIGHT_OPTIONS = Object.freeze([
  { value: '1.2', label: '1.2' },
  { value: '1.35', label: '1.35' },
  { value: '1.5', label: '1.5' },
  { value: '1.75', label: '1.75' },
  { value: '2', label: '2.0' },
]);

export const LAYOUT_PRESETS = Object.freeze({
  exam: {
    label: '考试标准',
    settings: {
      font: '"Times New Roman", SimSun, "Songti SC", serif',
      size: '16px',
      lineHeight: '1.5',
      titleSize: '24px',
      pageFont: '"Times New Roman", SimSun, "Songti SC", serif',
      pageSize: '12px',
      pageBold: true,
      showPageNumber: true,
      pageMargins: '18,15,22,15',
      questionSpacing: '10',
      paragraphSpacing: '8',
      contentAlign: 'left',
      numberGap: '0.55',
      answerRowHeight: '1.8',
      pageGap: '20',
      previewLayout: 'double',
      previewZoom: 'auto',
    },
  },
  'word-normal': {
    label: 'Word 普通',
    settings: { pageMargins: '25.4,25.4,25.4,25.4' },
  },
  'word-narrow': {
    label: 'Word 窄',
    settings: { pageMargins: '12.7,12.7,12.7,12.7' },
  },
  'word-moderate': {
    label: 'Word 适中',
    settings: { pageMargins: '25.4,19.05,25.4,19.05' },
  },
  compact: {
    label: '紧凑省纸',
    settings: {
      pageMargins: '12,12,16,12',
      questionSpacing: '4',
      paragraphSpacing: '4',
      lineHeight: '1.35',
    },
  },
  'word-wide': {
    label: 'Word 宽',
    settings: { pageMargins: '25.4,50.8,25.4,50.8' },
  },
});

export const DEFAULT_SETTINGS = Object.freeze({
  mode: 'q',
  formulaMode: 'native',
  font: '"Times New Roman", SimSun, "Songti SC", serif',
  size: '16px',
  lineHeight: '1.5',
  title: '',
  titleSize: '24px',
  pageFont: '"Times New Roman", SimSun, "Songti SC", serif',
  pageSize: '12px',
  pageBold: true,
  showPageNumber: true,
  pageMargins: '18,15,22,15',
  layoutPreset: 'exam',
  questionSpacing: '10',
  previewLayout: 'double',
  previewZoom: 'auto',
  paragraphSpacing: '8',
  contentAlign: 'left',
  numberGap: '0.55',
  answerRowHeight: '1.8',
  pageGap: '20',
  editorPanelWidth: '340',
  editorPanelTab: 'document',
  editorOpen: true,
  includeParse: true,
  autoRedirectMobile: false,
  interceptNativeDownload: true,
  interceptAction: 'studio',
});

export const PERSISTABLE_SETTING_KEYS = Object.freeze([
  'mode',
  'formulaMode',
  'font',
  'size',
  'lineHeight',
  'titleSize',
  'pageFont',
  'pageSize',
  'pageBold',
  'showPageNumber',
  'pageMargins',
  'layoutPreset',
  'questionSpacing',
  'previewLayout',
  'previewZoom',
  'paragraphSpacing',
  'contentAlign',
  'numberGap',
  'answerRowHeight',
  'pageGap',
  'editorPanelWidth',
  'editorPanelTab',
  'editorOpen',
  'includeParse',
  'autoRedirectMobile',
  'interceptNativeDownload',
  'interceptAction',
]);
