// 用内存节点模拟滚到页尾、切换标签页和再次挂载，不访问外部服务。
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRenderer, h } = require('vue');
const { setImmediate: flush } = require('node:timers/promises');
const source = '../frontend/src/composables/use-site-footer.js';

test('按北京时间上线时刻计算，跨日进位，客户端时钟偏早时不显示负数', async () => {
  const { formatSiteRuntime } = await import(source);
  const start = Date.UTC(2026, 6, 21, 4);
  assert.equal(formatSiteRuntime(start - 1000), '本站已运行 0 天 00 小时 00 分 00 秒');
  assert.equal(formatSiteRuntime(start + 86399999), '本站已运行 0 天 23 小时 59 分 59 秒');
  assert.equal(formatSiteRuntime(start + 86400000), '本站已运行 1 天 00 小时 00 分 00 秒');
});

// 备案按浏览器解析后的完整主机名区分，不能由子域或相似域名继承。
test('原站备案仅在主域名显示，独立部署可以使用自己的备案号', async () => {
  const { resolveFilingNumber } = await import('../frontend/src/components/SiteFooter.js');
  const original = '豫ICP备2026040615号-1';
  assert.equal(resolveFilingNumber('cyb3r.art'), original);
  assert.equal(resolveFilingNumber('cyb3r.art', '   '), original);
  for (const host of [undefined, 'localhost', '127.0.0.1', 'www.cyb3r.art', 'cyb3r.art.example.org', 'notcyb3r.art']) {
    assert.equal(resolveFilingNumber(host), '');
    assert.equal(resolveFilingNumber(host, ' ' + original + ' '), '');
  }
  assert.equal(resolveFilingNumber('campus.example.org', '  自有备案号  '), '自有备案号');
  assert.equal(resolveFilingNumber('cyb3r.art', '更新后的备案号'), '更新后的备案号');
});

function setupFooter(t, useSiteFooter, respond) {
  const page = new EventTarget();
  let notify, disconnected = false;
  global.document = page;
  global.IntersectionObserver = class {
    constructor(handler) { notify = visible => handler([{ isIntersecting: visible }]); }
    observe(node) { assert.ok(node); }
    disconnect() { disconnected = true; }
  };
  t.after(() => { delete global.document; delete global.IntersectionObserver; });
  const fetch = t.mock.method(global, 'fetch', respond);
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: Date.UTC(2026, 6, 21, 4) });
  const renderer = createRenderer({
    createElement: () => ({}), insert() {}, remove() {}, parentNode: () => null, nextSibling: () => null
  });
  function mount() {
    let state;
    const app = renderer.createApp({
      setup() {
        state = useSiteFooter();
        return () => h('footer', { ref: state.footer });
      }
    });
    app.mount({});
    return { ...state, unmount: () => app.unmount() };
  }
  return {
    fetch, mount, near: value => notify(value), disconnected: () => disconnected,
    hide(value) { page.hidden = value; page.dispatchEvent(new Event('visibilitychange')); }
  };
}

test('接近页尾才取一言，暂停后校准时钟，跨目录复用同一句', async t => {
  const { useSiteFooter } = await import(source);
  const runtime = setupFooter(t, useSiteFooter, async () => ({
    ok: true, json: async () => ({ hitokoto: '  海上生明月，天涯共此时。 ', uuid: 'id&more' })
  }));
  const first = runtime.mount();
  t.mock.timers.tick(1000);
  assert.match(first.siteRuntime.value, /00 秒$/);
  assert.equal(runtime.fetch.mock.callCount(), 0);
  runtime.near(true);
  await flush();
  const [url, options] = runtime.fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).origin, 'https://v1.hitokoto.cn');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.credentials, 'omit');
  assert.deepEqual(first.quote.value, {
    text: '海上生明月，天涯共此时。', url: 'https://hitokoto.cn/?uuid=id%26more'
  });
  t.mock.timers.tick(1000);
  assert.match(first.siteRuntime.value, /02 秒$/);
  runtime.hide(true);
  t.mock.timers.tick(5000);
  assert.match(first.siteRuntime.value, /02 秒$/);
  runtime.hide(false);
  assert.match(first.siteRuntime.value, /07 秒$/);
  runtime.near(false);
  t.mock.timers.tick(1000);
  assert.match(first.siteRuntime.value, /07 秒$/);
  first.unmount();
  assert.ok(runtime.disconnected());
  const next = runtime.mount();
  runtime.near(true);
  assert.equal(runtime.fetch.mock.callCount(), 1);
  assert.equal(next.quote.value.text, first.quote.value.text);
  next.unmount();
  runtime.hide(false);
  t.mock.timers.tick(1000);
  assert.match(next.siteRuntime.value, /08 秒$/);
});

test('一言超时后保留原站文案，不留下空链接', async t => {
  const { useSiteFooter } = await import(source + '?timeout');
  const runtime = setupFooter(t, useSiteFooter, (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  const state = runtime.mount();
  runtime.near(true);
  t.mock.timers.tick(2500);
  await flush();
  assert.equal(runtime.fetch.mock.calls[0].arguments[1].signal.aborted, true);
  assert.deepEqual(state.quote.value, { text: '山高水长，行稳致远。', url: '' });
  state.unmount();
});
