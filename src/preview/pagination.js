const OVERFLOW_TOLERANCE = 0.75;

export function applyCjkLatinSpacing(root) {
  const cjkRegex = /[\u3400-\u9fff\uf900-\ufaff]/;
  const containers = root.querySelectorAll('.xkw-question-body, .xkw-answer-item, .xkw-section-title');

  containers.forEach((container) => {
    const textNodes = [];
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || !node.textContent || !/[A-Za-z]/.test(node.textContent) || !cjkRegex.test(node.textContent)) {
          return NodeFilter.FILTER_REJECT;
        }
        return parent.closest('script, style, svg, math, code, pre, .zh-latin-gap')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    let current;
    while ((current = walker.nextNode())) {
      textNodes.push(current);
    }

    textNodes.forEach((textNode) => {
      const raw = textNode.textContent;
      const marked = raw
        .replace(/([\u3400-\u9fff\uf900-\ufaff])(?=[A-Za-z])/g, '$1\u0000')
        .replace(/([A-Za-z])(?=[\u3400-\u9fff\uf900-\ufaff])/g, '$1\u0000');
      if (marked === raw) return;
      const frag = document.createDocumentFragment();
      marked.split('\u0000').forEach((part, idx, arr) => {
        if (part) frag.appendChild(document.createTextNode(part));
        if (idx < arr.length - 1) {
          const gap = document.createElement('span');
          gap.className = 'zh-latin-gap';
          gap.setAttribute('aria-hidden', 'true');
          frag.appendChild(gap);
        }
      });
      textNode.replaceWith(frag);
    });
  });
}

export function scaleFormulaSvgs(root, bodySizePx) {
  const ratio = Math.max(0.75, Math.min(2.2, (Number(bodySizePx) || 16) / 14));
  root.querySelectorAll('img.xkw-formula-svg').forEach((img) => {
    const baseW = Number(img.dataset.baseWidth) || img.naturalWidth || Number(img.getAttribute('width')) || 0;
    const baseH = Number(img.dataset.baseHeight) || img.naturalHeight || Number(img.getAttribute('height')) || 0;
    if (baseW > 0 && baseH > 0) {
      img.dataset.baseWidth = String(baseW);
      img.dataset.baseHeight = String(baseH);
      img.style.width = `${(baseW * ratio).toFixed(2)}px`;
      img.style.height = `${(baseH * ratio).toFixed(2)}px`;
    }
  });
}

function createPageNode() {
  const shell = document.createElement('div');
  shell.className = 'paper-shell';
  const paper = document.createElement('div');
  paper.className = 'paper';
  const content = document.createElement('div');
  content.className = 'paper-content';
  const footer = document.createElement('div');
  footer.className = 'paper-footer';
  paper.append(content, footer);
  shell.appendChild(paper);
  return { shell, paper, content, footer };
}

function nodeOverflows(node, contentEl) {
  const contentRect = contentEl.getBoundingClientRect();
  const nodeRect = node.getBoundingClientRect();
  return nodeRect.bottom > contentRect.bottom + OVERFLOW_TOLERANCE;
}

function findSplitElement(wrapper, pageBottom) {
  const candidates = wrapper.querySelectorAll(
    '.xkw-line, p, tr, .xkw-answer-row, .xkw-parse-row, .xkw-answer-space, .xkw-explain',
  );
  let firstOverflow = null;
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) continue;
    if (rect.bottom > pageBottom + OVERFLOW_TOLERANCE) {
      firstOverflow = el;
      if (el.classList.contains('xkw-line') || el.tagName === 'TR' || el.tagName === 'P') {
        return el;
      }
    }
  }
  return firstOverflow;
}

function splitWrapperAtElement(wrapper, splitEl) {
  const wrapperRect = wrapper.getBoundingClientRect();
  const splitRect = splitEl.getBoundingClientRect();
  if (splitRect.top <= wrapperRect.top + 4) {
    return null;
  }
  const range = document.createRange();
  range.setStartBefore(splitEl);
  range.setEndAfter(wrapper.lastChild);
  const extracted = range.extractContents();
  if (!extracted.textContent.trim() && !extracted.querySelector('img, math, .xkw-answer-space')) {
    return null;
  }
  const nextWrapper = document.createElement('div');
  nextWrapper.className = wrapper.className;
  nextWrapper.classList.add('q-wrapper-continued');
  if (wrapper.dataset.blockId) nextWrapper.dataset.blockId = wrapper.dataset.blockId;
  if (wrapper.dataset.blockLabel) nextWrapper.dataset.blockLabel = wrapper.dataset.blockLabel;
  nextWrapper.tabIndex = 0;
  nextWrapper.appendChild(extracted);
  return nextWrapper;
}

export function paginateDocument({ sourceRoot, paperContainer, blockEdits = {}, onPageCount }) {
  paperContainer.innerHTML = '';
  const pages = [];

  const appendNewPage = () => {
    const page = createPageNode();
    paperContainer.appendChild(page.shell);
    pages.push(page);
    return page;
  };

  let currentPage = appendNewPage();
  const queue = Array.from(sourceRoot.children).map((el) => el.cloneNode(true));
  let iterations = 0;
  const maxIterations = Math.max(400, queue.length * 16);

  while (queue.length > 0 && iterations < maxIterations) {
    iterations += 1;
    const block = queue.shift();
    const blockId = block.dataset?.blockId || '';
    const edit = blockId ? blockEdits[blockId] : null;

    if (edit?.lines > 0 && !block.querySelector('.xkw-answer-space')) {
      const space = document.createElement('div');
      space.className = 'xkw-answer-space';
      space.style.setProperty('--answer-lines', String(edit.lines));
      block.appendChild(space);
    }

    if (edit?.breakBefore && currentPage.content.children.length > 0) {
      const marker = document.createElement('div');
      marker.className = 'manual-break-badge';
      marker.textContent = '↓ 手动分页 ↓';
      currentPage.content.appendChild(marker);
      currentPage = appendNewPage();
    }

    currentPage.content.appendChild(block);

    if (nodeOverflows(block, currentPage.content)) {
      const contentHeight = currentPage.content.getBoundingClientRect().height;
      const blockHeight = block.getBoundingClientRect().height;
      const shouldSplitInPlace =
        block.classList.contains('q-wrapper') &&
        blockHeight > contentHeight * 0.65 &&
        currentPage.content.children.length > 1;

      if (shouldSplitInPlace) {
        const pageBottom = currentPage.content.getBoundingClientRect().bottom;
        const splitTarget = findSplitElement(block, pageBottom);
        if (splitTarget && splitTarget !== block) {
          const remainder = splitWrapperAtElement(block, splitTarget);
          if (remainder) {
            queue.unshift(remainder);
          } else {
            currentPage.content.removeChild(block);
            currentPage = appendNewPage();
            currentPage.content.appendChild(block);
          }
        } else {
          currentPage.content.removeChild(block);
          currentPage = appendNewPage();
          currentPage.content.appendChild(block);
        }
      } else if (currentPage.content.children.length > 1) {
        currentPage.content.removeChild(block);
        currentPage = appendNewPage();
        currentPage.content.appendChild(block);
      }

      const splitDepth = Number(block.dataset?.splitDepth || 0);
      if (nodeOverflows(block, currentPage.content) && block.classList.contains('q-wrapper') && splitDepth < 12) {
        const pageBottom = currentPage.content.getBoundingClientRect().bottom;
        const splitTarget = findSplitElement(block, pageBottom);
        if (splitTarget && splitTarget !== block) {
          const remainder = splitWrapperAtElement(block, splitTarget);
          if (remainder) {
            remainder.dataset.splitDepth = String(splitDepth + 1);
            queue.unshift(remainder);
          }
        }
      }
    }

    if (edit?.breakAfter && queue.length > 0) {
      const marker = document.createElement('div');
      marker.className = 'manual-break-badge';
      marker.textContent = '↓ 手动分页 ↓';
      currentPage.content.appendChild(marker);
      currentPage = appendNewPage();
    }
  }

  const total = pages.length;
  pages.forEach((page, idx) => {
    page.footer.textContent = `第 ${idx + 1} 页 / 共 ${total} 页`;
  });

  onPageCount?.(total);
  return pages;
}
