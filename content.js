// 智能提取网页正文内容
function getPageContent() {
  // 尝试多种方式获取正文内容
  let content = '';

  // 方法1: 尝试获取 article 标签内容（语义化文章标签）
  const article = document.querySelector('article');
  if (article) {
    content = article.innerText.trim();
  }

  // 方法2: 尝试常见的正文容器选择器
  if (!content || content.length < 500) {
    const selectors = [
      '[class*="content"]',
      '[class*="article"]',
      '[class*="post"]',
      '[class*="entry"]',
      '[id*="content"]',
      '[id*="article"]',
      '[id*="post"]',
      '[id*="main"]',
      '.post-content',
      '.entry-content',
      '.article-content',
      '.post-body',
      '.article-body',
      'main',
      '.main'
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) {
        const text = element.innerText.trim();
        if (text.length > content.length && text.length > 500) {
          content = text;
        }
      }
    }
  }

  // 方法3: 使用 Readability 算法思路，找到文本密度最高的区域
  if (!content || content.length < 500) {
    content = extractByTextDensity();
  }

  // 方法4: 兜底方案，获取 body 内容
  if (!content || content.length < 100) {
    content = document.body.innerText;
  }

  // 清理内容
  content = cleanContent(content);

  // 防止极端页面占用过多内存；模型上下文限制由侧边栏按配置处理。
  return content.substring(0, 4_000_000);
}

// 通过文本密度算法提取正文
function extractByTextDensity() {
  const candidates = [];
  const paragraphs = document.querySelectorAll('p, div, section');

  paragraphs.forEach(el => {
    const text = el.innerText.trim();
    const textLength = text.length;
    const linkLength = Array.from(el.querySelectorAll('a')).reduce((sum, a) => sum + a.innerText.length, 0);
    const tagCount = el.querySelectorAll('*').length;

    // 计算文本密度分数
    if (textLength > 100 && tagCount > 0) {
      const linkDensity = linkLength / textLength;
      const textDensity = textLength / tagCount;

      // 过滤掉导航、侧边栏等（链接密度过高的区域）
      if (linkDensity < 0.3) {
        candidates.push({
          element: el,
          score: textDensity * Math.log(textLength),
          text: text
        });
      }
    }
  });

  // 按分数排序，返回最高分的内容
  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length > 0) {
    // 尝试获取最高分段落的父元素，以获得更完整的上下文
    const topCandidate = candidates[0].element;
    const parent = topCandidate.parentElement;

    if (parent && parent.innerText.length > candidates[0].text.length * 1.5) {
      return parent.innerText;
    }
    return candidates[0].text;
  }

  return '';
}

// 清理内容，移除多余空白和无关信息
function cleanContent(content) {
  return content
    .replace(/\n{3,}/g, '\n\n')  // 将3个以上换行替换为2个
    .replace(/[ \t]+/g, ' ')      // 将多个空格/制表符替换为单个空格
    .replace(/^\s+|\s+$/g, '')    // 移除首尾空白
    .trim();
}

// 检查内容是否有效
function isValidContent(content) {
  if (!content || content.length < 200) {
    return false;
  }

  // 检查是否主要是代码或无意义的字符
  const meaningfulChars = content.replace(/[\s\n\r\t\{\}\[\]\(\)<>/\\;:=+\-*&|^%$#@!~`"']/g, '');
  const ratio = meaningfulChars.length / content.length;

  return ratio > 0.3; // 至少30%是有意义的字符
}

// 避免每次重新检测时重复注册监听器。
if (!globalThis.__aiSummarizerContentListener) {
  globalThis.__aiSummarizerContentListener = true;
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getContent') {
      const content = getPageContent();
      sendResponse({
        content,
        valid: isValidContent(content),
        url: window.location.href,
        title: document.title
      });
    }
  });
}
