// 页脚沿用原站上线时间。按当前时刻计算，切回标签页后不会漏掉暂停期间的秒数。
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

const launch = Date.parse('2026-07-21T12:00:00+08:00');
const twoDigits = n => String(n).padStart(2, '0');

export function formatSiteRuntime(now = Date.now()) {
  const total = Math.max(0, Math.floor((now - launch) / 1000));
  const days = Math.floor(total / 86400);
  const hours = twoDigits(Math.floor(total / 3600) % 24);
  const minutes = twoDigits(Math.floor(total / 60) % 60);
  return `本站已运行 ${days} 天 ${hours} 小时 ${minutes} 分 ${twoDigits(total % 60)} 秒`;
}

// 每份页面只取一句，设备与物资互切时复用。请求不带凭据或来路，失败保留原站文案。
const fallback = { text: '山高水长，行稳致远。', url: '' };
const quote = shallowRef(fallback);
let requested = false;

async function loadQuote() {
  if (requested) return;
  requested = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch('https://v1.hitokoto.cn/?c=i&c=k&max_length=40&encode=json', {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
    });
    if (!response.ok) return;
    const { hitokoto, uuid } = await response.json();
    const text = typeof hitokoto === 'string' && hitokoto.trim();
    if (!text || Array.from(text).length > 40) return;
    const url = typeof uuid === 'string' && uuid.trim()
      ? 'https://hitokoto.cn/?uuid=' + encodeURIComponent(uuid.trim()) : '';
    quote.value = { text, url };
  } catch {
    // 断网、超时或返回格式异常时，页脚保持可读，不打断借还。
  } finally {
    clearTimeout(timeout);
  }
}

// 只有页脚即将进入视口且标签页可见时才更新时钟，离开页面时移除监听。
export function useSiteFooter() {
  const footer = ref(null);
  const siteRuntime = ref(formatSiteRuntime());
  let observer, timer;
  let nearby = false;
  const tick = () => { siteRuntime.value = formatSiteRuntime(); };

  function stopClock() {
    clearInterval(timer);
    timer = undefined;
  }
  function syncClock() {
    if (!nearby || document.hidden) return stopClock();
    if (timer !== undefined) return;
    tick();
    timer = setInterval(tick, 1000);
    loadQuote();
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', syncClock);
    if (typeof IntersectionObserver === 'undefined') {
      nearby = true;
      syncClock();
      return;
    }
    observer = new IntersectionObserver(entries => {
      nearby = entries.at(-1).isIntersecting;
      syncClock();
    }, { rootMargin: '120px 0px' });
    observer.observe(footer.value);
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    document.removeEventListener('visibilitychange', syncClock);
    stopClock();
  });
  return { footer, quote, siteRuntime };
}
