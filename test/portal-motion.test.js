// 动效只改变反馈。用内存节点验证拖动、连点、降级和完整归还，无需连接数据库或浏览器。
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRenderer, nextTick } = require('vue');
const outcomes = import('../frontend/src/services/borrow-outcome.js');
const motion = import('../frontend/src/services/catalog-motion.js');
const burst = import('../frontend/src/components/SuccessBurst.js');

test('设备仅在本次成功记录与所有目标一致时庆祝，未命名冲突也要拦截', async () => {
  const { completedBatch } = await outcomes;
  for (const [kind, key] of [['borrowed', 'deviceId'], ['returned', 'recordId']]) {
    const result = { success: true, data: { conflicts: [], [kind]: [{ [key]: 'b' }, { [key]: 'a' }] } };
    const complete = () => completedBatch(result, ['a', 'b'], kind);
    assert.ok(complete());
    assert.ok(!completedBatch(result, [], kind));
    assert.ok(!completedBatch(result, ['a', 'b', 'c'], kind));
    result.success = false;
    assert.ok(!complete());
    result.success = true;
    result.data.conflicts.push({});
    assert.ok(!complete());
    result.data.conflicts.length = 0;
    result.data[kind][1][key] = 'b';
    assert.ok(!complete());
  }
});

test('物资最后一笔须整单结清，部分归还、重复提交及其他待审申请不触发', async () => {
  const { completedLoan } = await outcomes;
  const loan = { remaining: 4, lines: [{ id: 1, remaining: 0 }, { id: 2, remaining: 4 }], returns: [] };
  const approved = { id: 'r2', status: 'approved' };
  const lines = [{ lineId: 2, good: 3, consumed: 1 }];
  assert.ok(completedLoan(loan, lines, approved));
  for (const change of [{ status: 'pending' }, { repeated: true }, { id: null }]) {
    assert.ok(!completedLoan(loan, lines, { ...approved, ...change }));
  }
  for (const change of [{ good: 2 }, { lineId: 1 }, { damaged: 1 }, { lost: 1 }]) {
    assert.ok(!completedLoan(loan, [{ ...lines[0], ...change }], approved));
  }
  loan.returns.push({ id: 'r2', status: 'pending' });
  assert.ok(completedLoan(loan, lines, approved));
  loan.returns.push({ id: 'r1', status: 'pending' });
  assert.ok(!completedLoan(loan, lines, approved));
});

test('选中块从上一个可见位置出发，快速改选会中断旧动画，减少动效时直接切换', async t => {
  const { moveHighlight, changeLayout } = await motion;
  const calls = [];
  let cancelled = 0;
  const node = {
    getBoundingClientRect: () => ({ left: 100, top: 8, width: 80 }),
    animate(frames) { calls.push(frames); return { cancel() { cancelled++; } }; }
  };
  const start = { left: 0, top: 8, width: 100 };
  moveHighlight(node, start);
  assert.match(calls[0][0].transform, /translate\(-90px,0px\) scaleX\(1\.25\)/);
  moveHighlight(node, { ...start, left: 55 });
  assert.equal(cancelled, 1);
  let switched = 0;
  changeLayout(() => switched++);
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => { delete globalThis.matchMedia; delete globalThis.document; });
  globalThis.document = { startViewTransition: assert.fail };
  moveHighlight(node, start);
  changeLayout(() => switched++);
  assert.equal(switched, 2);
  assert.equal(calls.length, 2);
});

test('分段按钮支持方向键，拖动松手只确认一次，取消和短按保留原行为', async () => {
  const { glide } = await motion;
  const chosen = [], events = new Map();
  const mark = { offsetWidth: 80, style: { removeProperty() { this.transform = ''; } }, getBoundingClientRect: () => ({ width: 80, left: 0, top: 0 }) };
  const items = [0, 1, 2].map(i => ({
    querySelector: () => mark, setPointerCapture() {}, focus() {}, click() { chosen.push(i); },
    closest() { return this; }, getBoundingClientRect: () => ({ left: i * 80, width: 80 })
  }));
  const track = {
    classList: { add() {}, remove() {} }, querySelectorAll: () => items,
    addEventListener(name, handler, { signal }) {
      events.set(name, handler);
      signal.addEventListener('abort', () => events.delete(name));
    }
  };
  glide.mounted(track, { modifiers: { drag: true } });
  const fire = (type, data = {}) => events.get(type)({
    type, pointerId: 1, target: items[0], button: 0, clientX: 40, preventDefault() {}, ...data
  });
  fire('pointerdown'); fire('pointermove', { clientX: 42 }); fire('pointerup');
  fire('pointerdown'); fire('pointermove', { clientX: 119 }); fire('pointercancel');
  assert.equal(mark.style.transform, '');
  assert.deepEqual(chosen, []);
  fire('pointerdown'); fire('pointermove', { clientX: 197 });
  assert.equal(chosen.length, 0);
  assert.match(mark.style.transform, /scaleX\(1\.04\)/);
  fire('pointerup', { clientX: 197 });
  let stopped = false;
  fire('click', { detail: 1, stopImmediatePropagation() { stopped = true; } });
  assert.ok(stopped);
  fire('keydown', { key: 'ArrowRight' });
  fire('keydown', { key: 'End' });
  assert.deepEqual(chosen, [2, 1, 2]);
  // 宽按钮拖到尽头时，两侧只保留轨道内的伸长量。
  mark.offsetWidth = 529;
  fire('pointerdown'); fire('pointermove', { clientX: 250 });
  const scale = Number(mark.style.transform.match(/scaleX\(([^)]+)\)/)[1]);
  assert.ok(scale > 1 && (scale - 1) * mark.offsetWidth / 2 < 3);
  fire('pointercancel');
  glide.beforeUnmount(track);
  assert.equal(events.size, 0);
});

test('成功彩纸仅挂载时播放一次，800ms 内结束并清理，减少动效时不创建动画', async t => {
  const { default: SuccessBurst } = await burst;
  const timings = [];
  const create = () => ({
    children: [],
    animate(frames, timing) {
      assert.equal(frames.at(-1).opacity, 0);
      timings.push(timing.duration + timing.delay);
      return { finished: Promise.resolve(), cancel() {} };
    }
  });
  const renderer = createRenderer({
    createElement: create, createComment: create, createText: create,
    insert(node, parent) { parent.children.push(node); node.parent = parent; },
    parentNode: node => node.parent, nextSibling: () => null,
    remove(node) { node.parent.children.splice(node.parent.children.indexOf(node), 1); },
    patchProp() {}, setElementText() {}
  });
  const root = create();
  const app = renderer.createApp(SuccessBurst);
  const instance = app.mount(root);
  assert.equal(timings.length, 16);
  assert.ok(Math.max(...timings) <= 800);
  instance.$forceUpdate();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(root.children[0].children.length, 0);
  assert.equal(timings.length, 16);
  app.unmount();
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => { delete globalThis.matchMedia; });
  const reduced = renderer.createApp(SuccessBurst);
  reduced.mount(root);
  await nextTick();
  assert.equal(timings.length, 16);
  reduced.unmount();
});

test('真实透镜按曲面弯折边缘、放大中心，并对相邻采样点平滑插值', async () => {
  const { lensMap, refractInk } = await import('../frontend/src/services/liquid-lens.js');
  const w = 121, h = 45;
  const map = lensMap(w, h, 1);
  const at = (x,y) => Array.from(map.slice((y*w+x)*2, (y*w+x)*2+2));
  assert.deepEqual(at(60,22), [60,22]);
  assert.ok(at(0,22)[0] > 7 && at(120,22)[0] < 113);
  assert.ok(at(60,1)[1] > 7 && at(60,43)[1] < 37);
  assert.ok(at(40,22)[0] > 40);
  const ink = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
  ink.data[3] = 255;
  const output = new Uint8ClampedArray(12);
  refractInk(ink, output, [0,0,.5,.5,2,2], 0, 0, 1);
  assert.deepEqual([output[3], output[7], output[11]], [255,64,0]);
});

test('透镜绘制只跟随手势或选中动画，取消后立即移除，减少动态效果保留原生控件', async t => {
  const { showLens, followLens, clearLens } = await import('../frontend/src/services/liquid-lens.js');
  const saved = new Map();
  function stub(name, value) { saved.set(name, globalThis[name]); globalThis[name] = value; }
  t.after(() => { for (const [key, value] of saved) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  } });
  const frames = new Map();
  let painted = 0, attached = 0, blocked = false;
  const rect = () => ({ width: 120, height: 40, left: 0, top: 0 });
  const track = { isConnected: true, clientLeft: 0, clientTop: 0, getBoundingClientRect: rect, querySelectorAll: () => [], append() { attached++; } };
  const mark = { isConnected: true, offsetWidth: 120, offsetHeight: 40, getBoundingClientRect: rect, closest: () => track };
  const pixels = () => ({ width: 120, height: 40, data: new Uint8ClampedArray(120*40*4) });
  const canvas = () => ({
    style: {}, setAttribute() {}, remove() { attached--; },
    getContext: () => ({ scale() {}, getImageData: pixels, createImageData: pixels, putImageData() { painted++; } })
  });
  stub('matchMedia', () => ({ matches: blocked }));
  stub('requestAnimationFrame', cb => { frames.set(1,cb); return 1; });
  stub('cancelAnimationFrame', id => frames.delete(id));
  stub('document', { createElement: canvas, createRange: () => ({}), createTreeWalker: () => ({ nextNode: () => false }) });
  stub('NodeFilter', { SHOW_TEXT: 4 });
  stub('window', { devicePixelRatio: 1 });
  showLens(mark);
  assert.equal(attached, 1);
  assert.equal(painted, 1);
  assert.equal(frames.size, 0);
  followLens(track);
  assert.equal(frames.size, 1);
  clearLens(track);
  assert.equal(frames.size, 0);
  assert.equal(attached, 0);
  showLens(mark, { playState: 'running', finished: Promise.resolve() });
  assert.equal(attached, 1);
  await Promise.resolve();
  assert.equal(frames.size, 0);
  assert.equal(attached, 0);
  blocked = true;
  showLens(mark);
  assert.equal(attached, 0);
  assert.equal(painted, 2);
});

// 高分屏大按钮仍显示折射，窄屏的原采样精度不变。
test('桌面借还平分剩余宽度，放宽后透镜仍在原像素预算内', async () => {
  const { lensResolution } = await import('../frontend/src/services/liquid-lens.js');
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../frontend/src/styles/portal-links.css'), 'utf8');
  assert.match(css, /\.portal-actions\s*\{[^}]*repeat\(2, minmax\(0,1fr\)\)[^}]*flex: 1 1 0/);
  assert.doesNotMatch(css, /\.portal-actions\s*\{[^}]*(?:max-width|\bwidth:\s*min\()/);
  assert.match(css, /\.portal-tabs__meta\s*\{[^}]*flex: none/);
  for (const width of [472, 529, 568]) {
    for (const density of [1, 1.5, 2, 3]) {
      const lens = lensResolution(width, 54, density);
      assert.ok(lens.width * lens.height <= 110000 && lens.scale >= 1);
      assert.ok(lens.scale <= density);
    }
  }
  assert.deepEqual(lensResolution(136, 46, 3), { width: 272, height: 92, scale: 2 });
  assert.equal(lensResolution(0, 46, 2), null);
});

// 两个业务是独立页面。模拟旧页松手、新页挂载后浏览器再合成一次 click。
test('页头链接双向拖动只切换一次，长按、取消、竖向滑动和组合键各自独立', async () => {
  const { glide } = await motion;
  const { default: Header } = await import('../frontend/src/components/PortalHeader.js');
  const { createSSRApp } = require('vue');
  const { renderToString } = require('vue/server-renderer');
  assert.match(Header.template, /class="portal-switch" v-glide\.drag="materials"/);
  const ownerDocument = {}, visits = [];
  let captures = 0;
  function mount(current) {
    const events = new Map();
    const mark = {
      offsetWidth: 72, style: { transform: '', removeProperty() { this.transform = ''; } },
      getBoundingClientRect: () => ({ left: 72 * current, width: 72, top: 0 })
    };
    const anchors = ['/borrow','/materials'].map((path, i) => ({
      closest(selector) { return selector === 'a[aria-current="page"]' && current === i ? this : null; },
      querySelector() { return mark; }, focus() {}, setPointerCapture() { captures++; },
      getBoundingClientRect: () => ({ left: 72*i, width: 72 }),
      click() { if (!fire('click', { detail: 0, target: this })) visits.push(path); }
    }));
    const track = {
      ownerDocument, classList: { add() {}, remove() {} },
      matches: selector => selector === '.portal-switch',
      querySelectorAll: selector => selector === 'a[href]' ? anchors : [],
      addEventListener(name, handler, { signal }) {
        events.set(name, handler);
        signal.addEventListener('abort', () => events.delete(name));
      }
    };
    function fire(type, props = {}) {
      let prevented = false;
      events.get(type)({
        type, timeStamp: 100, target: anchors[current], pointerId: 4,
        pointerType: 'touch', clientX: current * 72 + 36, clientY: 22, button: 0,
        preventDefault() { prevented = true; }, stopImmediatePropagation() {}, ...props
      });
      return prevented;
    }
    glide.mounted(track, { modifiers: { drag: true } });
    return { fire, mark, unmount: () => glide.beforeUnmount(track) };
  }
  for (const current of [0, 1]) {
    const html = await renderToString(createSSRApp(Header, { materials: !!current }));
    const nav = html.match(/<nav class="portal-switch"[\s\S]*?<\/nav>/)[0];
    assert.equal((nav.match(/draggable="false"/g)||[]).length, 2);
    assert.equal((nav.match(/aria-current="page"/g)||[]).length, 1);
  }
  const a = mount(0);
  a.fire('pointerdown', { ctrlKey: true });
  a.fire('pointerdown', { button: 1 });
  assert.equal(captures, 0);
  assert.ok(!a.fire('contextmenu', { pointerType: 'mouse' }));
  a.fire('pointerdown');
  a.fire('pointermove', { clientX: 95, clientY: 120 });
  assert.equal(a.mark.style.transform, '');
  a.fire('pointercancel');
  a.fire('pointerdown');
  a.fire('pointermove', { clientX: 104 });
  a.fire('lostpointercapture');
  assert.equal(a.mark.style.transform, '');
  assert.deepEqual(visits, []);
  a.fire('pointerdown');
  assert.ok(a.fire('contextmenu', { timeStamp: 830 }));
  a.fire('pointermove', { clientX: 105, timeStamp: 900 });
  assert.match(a.mark.style.transform, /translateX\(69px\)/);
  assert.deepEqual(visits, []);
  a.fire('pointerup', { clientX: 105, timeStamp: 920 });
  assert.deepEqual(visits, ['/materials']);
  a.unmount();
  const b = mount(1);
  assert.ok(b.fire('click', { detail: 1, timeStamp: 930 }));
  assert.ok(!b.fire('click', { detail: 0, timeStamp: 940 }));
  b.fire('pointerdown');
  b.fire('pointermove', { clientX: 42 });
  b.fire('pointerup', { clientX: 42 });
  assert.deepEqual(visits, ['/materials','/borrow']);
  b.unmount();
  const c = mount(0);
  c.fire('pointerdown');
  c.fire('pointerup');
  assert.ok(!c.fire('click', { detail: 1 }));
  c.fire('keydown', { key: 'ArrowRight' });
  assert.deepEqual(visits, ['/materials','/borrow','/materials']);
  c.unmount();
});

test('移动端分类仍可横滑，极窄登录卡重置整层背景位置', () => {
  const css = name => require('node:fs').readFileSync(require('node:path').join(__dirname, '../frontend/src/styles', name), 'utf8');
  const portal = css('portal-links.css');
  assert.match(portal, /\.portal-switch\s*\{[^}]*touch-action: pan-y pinch-zoom/);
  assert.match(portal, /\.portal-chips\s*\{[^}]*overflow-x: auto;[^}]*scrollbar-width: none;/);
  assert.match(portal, /\.portal-chips::-webkit-scrollbar\s*\{[^}]*display: none;/);
  const mobile = css('admin.css').split('@media (max-width: 380px)')[1];
  assert.match(mobile, /\.login-brand\s*\{[^}]*background:\s*var\(--masthead\) center \/ cover no-repeat var\(--ink\)/);
});
