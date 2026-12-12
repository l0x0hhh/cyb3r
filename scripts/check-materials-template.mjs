// 使用 Node 渲染真实模板，检查数量输入、实盘、历史记录和跨页借用，不启动浏览器。
import { createServer } from 'vite';
import { createRenderer, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import assert from 'node:assert/strict';

const storage = { getItem: () => null };
globalThis.sessionStorage = storage;
globalThis.localStorage = storage;
globalThis.window = { location: { pathname: '/materials' } };
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType:'custom' });
try {
  const { default: Component } = await server.ssrLoadModule('/src/pages/MaterialsPage.js');
  const variants = [
    { page:'catalog', admin:false, expected:'物资目录' },
    { page:'mine', admin:false, expected:'查询借用记录' },
    { page:'entry', admin:false, expected:'拍照上传' },
    { page:'inventory', admin:true, expected:'导出库存' },
    { page:'entry', admin:true, expected:'确认入库' },
    { page:'loans', admin:true, expected:'借用人' },
    { page:'returns', admin:true, expected:'暂无归还或核销申请' },
    { page:'entries', admin:true, expected:'暂无物资录入申请' },
    { page:'ledger', admin:true, expected:'可借结余' },
    { page:'inventory', admin:true, modal:'adjust', expected:'实盘完好在库数量' },
    { page:'inventory', admin:true, modal:'policy', expected:'保存审核阈值' },
    { page:'mine', admin:false, modal:'return', consumed:10, expected:'确认归还并结算' },
    { page:'mine', admin:false, modal:'return', consumed:30, expected:'确认归还并结算' },
    { page:'mine', admin:false, modal:'return', consumed:31, expected:'提交管理员确认' }
  ];
  for (const variant of variants) {
    globalThis.window.location.pathname = variant.admin ? '/materials/admin' : '/materials';
    const app = createSSRApp({ ...Component, setup(props, context) {
      const state=Component.setup(props,context);state.page.value=variant.page;state.loading.value=false;
      if (variant.modal === 'adjust') state.openAdjust({id:'sample',name:'演示纸杯',unit:'个',quantity:100});
      if (variant.page === 'loans') state.alerts.value = [{line_id:'line',loan_id:'loan-1',name:'演示纸杯',unit:'个',borrowed:100,consumed:40,threshold:30}];
      if(variant.modal==='policy')state.modal.value={kind:'policy',item:{name:'演示消耗品'}};
      if(variant.modal==='return') {
        state.modal.value={kind:'return',loan:{id:'demo'}};
        state.returnLines.value=[{id:'demo-line',name:'演示纸杯',unit:'个',borrowed:100,remaining:100,consumable:true,consumption_review_percent:30,alreadyConsumed:0,good:0,damaged:0,lost:0,consumed:variant.consumed}];
      }
      return state;
    }}, { embedded:variant.admin, section:variant.page, adminUser:variant.admin?{username:'admin',role:'super_admin'}:null });
    const html=await renderToString(app);
    assert.ok(html.includes(variant.expected),`${variant.page} missing ${variant.expected}`);
    if (variant.page === 'loans') assert.ok(html.includes('累计消耗提醒') && html.includes('借用单 loan-1'));
    if (variant.modal === 'return') assert.ok(html.includes('完成后仍待处理 ' + (100 - variant.consumed) + '个'));
    if (variant.admin) {
      assert.ok(!html.includes('class="mm-sidebar"') && !html.includes('class="mm-topbar"'));
      assert.ok(!html.includes('登录密码') && !html.includes('退出后台'));
    }
    if (!variant.admin) {
      assert.ok(html.includes('class="portal-switch"') && html.includes('href="/borrow"') && html.includes('href="/materials"'));
      assert.ok(!html.includes('mm-hero') && !html.includes('mm-sidebar'));
    }
    if (variant.page === 'mine') {
      assert.ok(html.includes('借用人姓名') && html.includes('手机号码'));
      assert.ok(!html.includes('粘贴借用凭证') && !html.includes('恢复记录'));
    }
    console.log(`Rendered ${variant.admin?'admin':'public'}/${variant.page}${variant.login?'/login':''}`);
  }
  // Exercise selection, quantity limits and removal through the page's actual handlers.
  const selected = { id:'fixture', name:'示例物资', unit:'个', location:'示例地点', images:[], quantity:3, category:'其他物资', model:'', consumable:false };
  let interactionState;
  const app = createSSRApp({ ...Component, setup(props, context) {
    const state = Component.setup(props, context);
    interactionState = state;
    state.page.value = 'catalog'; state.loading.value = false; state.materials.value = [selected];
    state.cartOpen.value = true; state.listView.value = true;
    state.toggleCart(selected);
    assert.equal(state.cart.value.length, 1);
    state.changeCartQuantity(selected,1);
    state.changeCartQuantity(selected,1);
    state.changeCartQuantity(selected,1);
    assert.equal(state.cart.value[0].quantity, 3, 'quantity cannot exceed available stock');
    assert.equal(state.cartQuantity.value, 3);
    state.changeCartQuantity(selected,-1);
    state.changeCartQuantity(selected,-1);
    state.changeCartQuantity(selected,-1);
    assert.equal(state.cart.value.length, 0, 'decrement to zero removes the item');
    state.addToCart(selected);
    assert.equal(state.cart.value[0].quantity, 1, 'reselect starts at one');
    state.addToCart(selected);
    assert.equal(state.cart.value[0].quantity, 1, 'duplicate add does not silently increment');
    state.cart.value[0].quantity = 2;
    assert.equal(state.cartItem(selected.id).quantity, 2, 'quantity edited in the cart is shared with the card');
    assert.equal(state.cartQuantity.value, 2);
    return state;
  }});
  const selectedHtml = await renderToString(app);
  assert.ok(selectedHtml.includes('减少示例物资借用数量') && selectedHtml.includes('增加示例物资借用数量'));
  assert.ok(selectedHtml.includes('数量合计 2') && selectedHtml.includes('示例物资借用数量，输入零取消'));
  assert.ok(selectedHtml.includes('class="portal-cart__bar"') && selectedHtml.includes('已选 1 种'));
  assert.ok(selectedHtml.includes('aria-label="物资类型"') && selectedHtml.includes('data-catalog-id="fixture"'));
  assert.ok(selectedHtml.includes('choice-mark') && selectedHtml.includes('--catalog-photo:inventory-0'));
  const classSets = Array.from(selectedHtml.matchAll(/class="([^"]+)"/g), match => match[1].split(/\s+/));
  assert.ok(classSets.some(classes => classes.includes('catalog-display') && classes.includes('catalog-display--list')));
  assert.ok(classSets.some(classes => classes.includes('mm-grid') && classes.includes('catalog-list')));
  assert.ok(selectedHtml.includes('portal-cart__panel'));
  assert.ok(selectedHtml.includes('物资清单（1 种）') && selectedHtml.includes('填写信息并借用'));
  interactionState.editQuantity(interactionState.cart.value[0], '4');
  assert.equal(interactionState.cartQuantity.value, 2, 'cart rejects quantities above stock');
  interactionState.onlyAvailable.value = true;
  interactionState.type.value = 'consumable';
  assert.equal(interactionState.filtered.value.length, 0);
  interactionState.clearFilters();
  assert.equal(interactionState.filtered.value.length, 1);
  console.log('Selection, quantity limits, cart synchronization and selected state passed.');
  const heldClasses = new Set();
  const pointer = { button:0, isPrimary:true, pointerId:1, currentTarget:{classList:{
    add:name => heldClasses.add(name), remove:name => heldClasses.delete(name)
  }} };
  const click = { detail:1 };
  const waitForHold = () => new Promise(resolve => setTimeout(resolve, 650));
  interactionState.startQuantityHold(pointer, selected, 1);
  assert.ok(heldClasses.has('is-holding'));
  await waitForHold();
  assert.ok(!heldClasses.has('is-holding'));
  interactionState.endQuantityHold(pointer);
  interactionState.quantityClick(click, selected, 1);
  assert.equal(interactionState.cartItem(selected.id).quantity, 3, 'hold fills to the current stock');
  interactionState.startQuantityHold(pointer, selected, -1);
  await waitForHold();
  interactionState.endQuantityHold(pointer);
  interactionState.quantityClick(click, selected, -1);
  assert.equal(interactionState.cart.value.length, 0, 'hold minus removes the item');
  interactionState.startQuantityHold(pointer, selected, 1);
  assert.ok(heldClasses.has('is-holding'));
  await waitForHold();
  assert.ok(!heldClasses.has('is-holding'));
  interactionState.endQuantityHold(pointer);
  interactionState.quantityClick(click, selected, 1);
  assert.equal(interactionState.cartItem(selected.id).quantity, 3, 'hold on the initial add button selects all');
  interactionState.removeCart(selected.id);
  interactionState.startQuantityHold(pointer, selected, 1);
  interactionState.endQuantityHold(pointer);
  assert.ok(!heldClasses.has('is-holding'), 'cancelled hold clears progress');
  interactionState.quantityClick(click, selected, 1);
  await waitForHold();
  assert.equal(interactionState.cartItem(selected.id).quantity, 1, 'short click adds one and cancels the timer');
  interactionState.quantityClick({detail:0}, selected, 1);
  assert.equal(interactionState.cartItem(selected.id).quantity, 2, 'keyboard click increments one');
  interactionState.setCartQuantity(selected,3);
  assert.equal(interactionState.cartItem(selected.id).quantity,3);
  interactionState.setCartQuantity(selected,4);
  assert.equal(interactionState.cartItem(selected.id).quantity,3,'direct input cannot exceed inventory');
  interactionState.setCartQuantity(selected,1.5);
  assert.equal(interactionState.cartItem(selected.id).quantity,3,'fractions are rejected');
  interactionState.setCartQuantity(selected,'');
  assert.equal(interactionState.cartItem(selected.id).quantity,3,'clearing an input is not an explicit zero');
  interactionState.setCartQuantity(selected,0);
  assert.equal(interactionState.cart.value.length,0,'direct zero removes selection');
  console.log('Long press, direct entry, release suppression, cancellation and keyboard activation passed.');

  // 用真实组件生命周期模拟切换目录，所有请求只走内存中的测试数据。
  const saved = new Map();
  globalThis.sessionStorage = {
    getItem:key => saved.get(key) ?? null, setItem:(key,value) => saved.set(key,value), removeItem:key => saved.delete(key)
  };
  globalThis.document = { cookie:'', activeElement:null, querySelector:() => null };
  globalThis.window.scrollTo = () => {};
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const renderer = createRenderer({createComment:() => ({}), insert(){}, remove(){}, parentNode:() => null, nextSibling:() => null});
  const mount = (props = {}) => {
    let state;
    const app = renderer.createApp({...Component, setup(p, ctx) { state = Component.setup(p,ctx); return state; }, render:() => null}, props);
    app.mount({});
    return { state, unmount:() => app.unmount() };
  };
  const response = data => ({ ok:true, json:async () => ({ success:true, data }) });
  let releaseBorrow, releaseLookup, holdLookup = false;
  const attempts = [];
  globalThis.fetch = async (url, options) => {
    switch (url) {
      case '/api/v2/catalog': return response({materials:[selected], demo:false});
      case '/api/v2/records': return response([]);
      case '/api/v2/entries': throw new Error('录入记录暂时不可用');
      case '/api/v2/records/lookup':
        if (!holdLookup) return response([{id:'previous'}]);
        return new Promise(resolve => { releaseLookup = () => resolve(response([{id:'previous'}])); });
      case '/api/v2/borrow': return new Promise(resolve => { releaseBorrow = () => resolve(response({id:'new-loan'})); });
      case '/api/v2/admin/inventory': return response({materials:[selected]});
      case '/api/v2/admin/records': return response({alerts:[{loan_id:'loan-1'}]});
      case '/api/v2/admin/materials/fixture/stocktake':
        attempts.push(JSON.parse(options.body));
        if (attempts.length === 1) throw new Error('暂时无法连接');
        return response({repeated:true});
      default: throw Error('Unexpected request ' + url);
    }
  };
  const first = mount();
  await tick();
  assert.equal(first.state.loadFailed.value, false);
  assert.equal(first.state.materials.value.length, 1, 'entry history failure leaves the catalog usable');
  first.state.addToCart(selected);
  first.state.openBorrow();
  await tick();
  assert.ok(saved.has('catalog.materials'));
  first.state.borrow();
  first.unmount();
  const second = mount();
  await tick();
  releaseBorrow();
  await tick();
  assert.equal(saved.has('catalog.materials'), false, 'a confirmed order clears the selection after unmount');
  assert.equal(second.state.cartQuantity.value, 0, 'remount must not restore a submitted cart');
  second.state.switchPage('entry');
  await tick();
  second.state.showEntryRecords();
  await tick();
  assert.equal(second.state.toast.value.error, true);
  assert.equal(second.state.loadFailed.value, false);
  second.state.switchPage('mine');
  await tick();
  Object.assign(second.state.lookupForm, {name:'示例',phone:'000000'});
  second.state.lookupBorrowings();
  await tick();
  assert.equal(second.state.loans.value[0].id,'previous');
  holdLookup = true;
  const refresh = second.state.load();
  await tick();
  second.state.lookupForm.name = '其他示例';
  second.state.resetLookup();
  releaseLookup();
  await refresh;
  assert.equal(second.state.activeLookup.value, null);
  assert.equal(second.state.loans.value.length, 0, 'a delayed response cannot bring back a different identity');
  second.unmount();
  const admin = mount({embedded:true, adminUser:{role:'super_admin'}});
  await tick();
  assert.equal(admin.state.alerts.value[0].loan_id,'loan-1');
  admin.state.openAdjust(selected);
  admin.state.action.counted = 2;
  admin.state.action.note = '演示差异';
  admin.state.adjust();
  await tick();
  admin.state.adjust();
  await tick();
  assert.equal(attempts.length,2);
  assert.ok(attempts[0].requestId);
  assert.deepEqual(attempts[0], {expected:3,counted:2,reason:'演示差异',requestId:attempts[1].requestId});
  admin.unmount();
  console.log('History isolation, navigation during checkout, identity changes and stocktake retry passed.');
} finally { await server.close(); }
