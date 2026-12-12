// 保留详情和提交反馈，目录不绑定视口动画。清单切换只暂存编号及数量。
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createSSRApp } = require('vue');
const { renderToString } = require('vue/server-renderer');

const motionModule = import(pathToFileURL(path.resolve(__dirname, '../frontend/src/components/borrow-motion.js')).href);

test('detail and feedback render native article, button and div from a string template', async () => {
  const { borrowMotionComponents } = await motionModule;
  const warnings = [];
  const app = createSSRApp({
    components: borrowMotionComponents,
    template: `
      <MotionArticle :initial="false">
        <button type="button">填写信息并借用</button>
        <button type="button" disabled>不可重复提交</button>
        <MotionDiv role="status" :initial="false">借用成功</MotionDiv>
      </MotionArticle>
    `
  });
  app.config.warnHandler = message => warnings.push(message);
  const html = await renderToString(app);
  assert.match(html, /<article\b/);
  assert.match(html, /<button\b[^>]*type="button"/);
  assert.match(html, /<button\b[^>]*\bdisabled(?:\s|=|>)/);
  assert.match(html, /<div\b[^>]*role="status"/);
  assert.doesNotMatch(html, /<motion\.|<Motion(?:Article|Button|Div)/);
  assert.equal(warnings.some(message => message.includes('Failed to resolve component')), false);
});


test('catalog no longer registers viewport animation or a spring gesture', async () => {
  const module = await motionModule;
  assert.equal(module.getDeviceCardMotionProps, undefined);
  assert.deepEqual(Object.keys(module.borrowMotionComponents).sort(), ['AnimatePresence', 'MotionArticle', 'MotionDiv']);
});

const session = import(pathToFileURL(path.resolve(__dirname, '../frontend/src/services/catalog-session.js')).href);
test('selection stays separate across catalogs, stores no form data and honors current stock', async t => {
  const { saveSelection, restoreSelection } = await session;
  const storage = new Map();
  globalThis.sessionStorage = { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
  t.after(() => { delete globalThis.sessionStorage; });
  const device = { id: 'same', name: '示例设备' };
  const material = { id: 'same', name: '示例物资', quantity: 2 };
  saveSelection('devices', [device, { id: 'expired' }]);
  saveSelection('materials', [{ materialId: 'same', quantity: 7, name: '示例物资' }]);
  assert.deepEqual([...storage.values()], ['[["same",1],["expired",1]]', '[["same",7]]']);
  assert.deepEqual(restoreSelection('materials',[material]), [{ item:material, quantity:2 }]);
  assert.deepEqual(restoreSelection('materials',[{...material,quantity:0}]), []);
  saveSelection('materials', []);
  assert.deepEqual(restoreSelection('materials',[material]), []);
  assert.deepEqual(restoreSelection('devices',[device]), [{item:device,quantity:1}]);
  storage.set('catalog.devices','invalid');
  assert.deepEqual(restoreSelection('devices',[device]), []);
});

test('disabled session storage does not prevent borrowing', async () => {
  const { saveSelection, restoreSelection } = await session;
  assert.doesNotThrow(()=>saveSelection('devices', [{ id: 'a' }]));
  assert.deepEqual(restoreSelection('devices', [{ id: 'a' }]), []);
});
