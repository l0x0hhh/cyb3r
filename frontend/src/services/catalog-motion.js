// 目录动作以真实元素的位置为起点。只处理可见条目，不在用户滚动时触发。
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { clearLens, followLens, showLens } from './liquid-lens.js';

const travel = 'cubic-bezier(.26,.8,.22,1)';
const out = 'cubic-bezier(.2,.75,.25,1)';
const playing = new WeakMap();

export function motionAllowed() {
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// 新操作从当前画面接手，不等待未完成的动画，也不留下内联样式。
function animate(node, keyframes, duration, delay = 0, easing = out) {
  if (!node?.animate || !motionAllowed()) return;
  playing.get(node)?.cancel();
  const animation = node.animate(keyframes, { duration, easing, delay, fill: 'backwards' });
  playing.set(node, animation);
  return animation;
}

export function moveHighlight(node, from) {
  if (!node || !from?.width || !motionAllowed()) return;
  const to = node.getBoundingClientRect();
  if (!to.width) return;
  const x = from.left - to.left + (from.width - to.width) / 2;
  const y = from.top - to.top;
  if (Math.abs(y) > 70) return;
  // 中段沿运动方向略微伸长。切换距离越短，伸长越小，停下时不回弹。
  const ratio = from.width / to.width;
  const stretch = Math.min(.105, Math.abs(x) / to.width * .08);
  const frame = (t, width) => ({
    offset: t,
    transform: 'translate(' + (1 - t) * x + 'px,' + (1 - t) * y + 'px) scaleX(' + width + ')'
  });
  const animation = animate(node, [
    frame(0, ratio),
    frame(.48, ratio * .52 + .48 + stretch),
    frame(1, 1)
  ], 410, 0, travel);
  if (animation) showLens(node, animation);
}

// 背景跟随当前选项，在不同字数和窄屏横向滚动下也能准确对齐。
const beforeChoice = new WeakMap();
const dragControllers = new WeakMap();

// 切换业务会重建整个页头。用同一文档记住松手产生的点击，避免新链接再次跳转。
const portalClicks = new WeakMap();

// 短选项和页头链接共用拖动手势，原生点击负责提交，键盘与辅助技术可直接触发。
function enableLens(el) {
  const controller = new AbortController();
  dragControllers.set(el, controller);
  const listen = (type, fn, capture = false) => el.addEventListener(type, fn, { signal: controller.signal, capture });
  const links = el.matches?.('.portal-switch');
  const options = () => Array.from(el.querySelectorAll(links ? 'a[href]' : 'button:not(:disabled)'));
  const activeSelector = links ? 'a[aria-current="page"]' : 'button[aria-pressed="true"]';
  let grip, suppressClick = false;
  if (links) {
    listen('contextmenu', event => {
      if (grip?.touch || event.pointerType === 'touch') event.preventDefault();
    });
  }

  listen('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || grip) return;
    const items = options();
    const index = items.indexOf(event.target);
    if (index < 0) return;
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[event.key];
    if (next == null) return;
    event.preventDefault();
    const button = items[(next + items.length) % items.length];
    button.focus({ preventScroll: true });
    button.click();
  });
  listen('pointerdown', event => {
    if (links) portalClicks.delete(el.ownerDocument);
    if (event.button !== 0 || event.isPrimary === false || grip) return;
    if (links && (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)) return;
    suppressClick = false;
    const selected = event.target.closest(activeSelector);
    const mark = selected?.querySelector('.choice-mark');
    if (!mark || !selected.setPointerCapture) return;
    const items = options().map(button => {
      const rect = button.getBoundingClientRect();
      return { button, center: rect.left + rect.width / 2 };
    });
    const center = items.find(item => item.button === selected).center;
    grip = {
      id: event.pointerId, start: event.clientX, top: event.clientY, touch: event.pointerType === 'touch',
      items, selected, mark, width: mark.offsetWidth, center
    };
    selected.setPointerCapture(event.pointerId);
    showLens(mark);
  });
  listen('pointermove', event => {
    if (!grip || grip.id !== event.pointerId) return;
    const { items, mark, center, start } = grip;
    if (!grip.moved) {
      const distance = Math.abs(event.clientX - start);
      if (distance < 5 || distance < Math.abs(event.clientY - grip.top)) return;
      grip.moved = true;
      playing.get(mark)?.cancel();
      el.classList.add('is-gliding');
    }
    const x = Math.min(items.at(-1).center, Math.max(items[0].center, center + event.clientX - start));
    // 宽屏拖至两端时收回拉伸，保持滑块在轨道内。
    const room = Math.min(x - items[0].center, items.at(-1).center - x);
    const stretch = Math.min(.04, (room + 2) * 2 / grip.width);
    mark.style.transform = 'translateX(' + (x - center) + 'px) scaleX(' + (1 + stretch) + ')';
    followLens(el);
    grip.destination = items.reduce((a,b) => Math.abs(a.center - x) < Math.abs(b.center - x) ? a : b).button;
  });
  function release(event) {
    if (!grip || grip.id !== event.pointerId) return;
    const { mark, moved, selected, destination } = grip;
    grip = null;
    clearLens(el);
    if (!moved) return;
    el.classList.remove('is-gliding');
    if (links) {
      portalClicks.set(el.ownerDocument, { id: event.pointerId, until: event.timeStamp + 600 });
    } else {
      suppressClick = true;
    }
    if (event.type === 'pointerup' && destination !== selected) {
      // 保留拖到的位置，交给跨页 enterPortal 或同页 glide 接着移动。
      destination.focus({ preventScroll: true });
      destination.click();
    } else {
      const from = mark.getBoundingClientRect();
      mark.style.removeProperty('transform');
      moveHighlight(mark, from);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(type, release);
  // 触摸松开还会产生一次原生 click，只拦截这次，不影响键盘和读屏。
  listen('click', event => {
    if (!event.detail) return;
    if (links) {
      const click = portalClicks.get(el.ownerDocument);
      if (!click || event.timeStamp > click.until || (event.pointerId > 0 && event.pointerId !== click.id)) return;
      portalClicks.delete(el.ownerDocument);
    } else {
      if (!suppressClick) return;
      suppressClick = false;
    }
    event.stopImmediatePropagation();
    event.preventDefault();
  }, true);
}

export const glide = {
  mounted(el, { modifiers }) {
    if (modifiers.drag) enableLens(el);
  },
  beforeUnmount(el) {
    clearLens(el);
    dragControllers.get(el)?.abort();
    dragControllers.delete(el);
  },
  beforeUpdate(el, { value, oldValue }) {
    if (value === oldValue || !motionAllowed()) return;
    beforeChoice.set(el, el.querySelector('.choice-mark')?.getBoundingClientRect());
  },
  updated(el) {
    const from = beforeChoice.get(el);
    beforeChoice.delete(el);
    if (from) moveHighlight(el.querySelector('.choice-mark'), from);
  }
};

function visibleCards(root) {
  const visible = [];
  if (!root?.isConnected) return visible;
  const height = window.innerHeight;
  const bounds = root.getBoundingClientRect();
  if (bounds.top > height || bounds.bottom < 0) return visible;
  // 设备按列排列，物资按行排列。只测量视口附近的卡片。
  const columns = root.querySelectorAll('.portal-device-list__column');
  for (const column of columns.length ? columns : [root]) {
    for (const card of column.children) {
      const rect = card.getBoundingClientRect();
      if (rect.top > height + 40) break;
      if (rect.bottom < -40 || !rect.width || !card.dataset.catalogId) continue;
      visible.push({ card, rect, id: card.dataset.catalogId });
    }
  }
  return visible.sort((a,b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
}

export function useCatalogMotion(items, list) {
  const catalogRoot = ref(null);
  let revision = 0;
  watch([items, list], async ([rows, isList], [previous, wasList]) => {
    const current = ++revision;
    if (!motionAllowed() || !rows.length) return;
    const layout = isList !== wasList;
    if (layout && layoutTransition) return;
    const before = visibleCards(catalogRoot.value);
    const positions = new Map(before.map(({id, rect}) => [id, rect]));
    // 先集中读位置，再停止上一次重排，避免快速输入时卡片跳回原处。
    for (const {card} of before) playing.get(card)?.cancel();
    await nextTick();
    if (current !== revision || !catalogRoot.value) return;
    const after = visibleCards(catalogRoot.value);
    for (const [index, {card, rect, id}] of after.entries()) {
      const old = positions.get(id);
      const delay = Math.min(index, 6) * (previous.length ? 10 : 17);
      if (old && !layout) {
        const dx = old.left - rect.left, dy = old.top - rect.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) continue;
        animate(card, [
          { transform: 'translate(' + dx + 'px,' + dy + 'px)' },
          { transform: 'none' }
        ], 310, 0, travel);
      } else {
        animate(card, [
          { opacity: 0, transform: 'translateY(' + (layout ? 8 : 14) + 'px)' },
          { opacity: 1, transform: 'none' }
        ], 300, delay);
      }
    }
  });
  onBeforeUnmount(() => { revision++; });
  return catalogRoot;
}

// 图片与列表切换只让同一件物品的照片连续移动，文字交叉淡入，避免整张卡片被拉伸。
let layoutTransition;
export function changeLayout(apply) {
  const doc = globalThis.document;
  if (!motionAllowed() || !doc?.startViewTransition) return apply();
  layoutTransition?.skipTransition();
  doc.documentElement.classList.add('catalog-reflow');
  const transition = doc.startViewTransition(async () => {
    apply();
    await nextTick();
  });
  layoutTransition = transition;
  transition.ready.catch(() => {}); // 页面切换、标签页隐藏时浏览器可跳过截图。
  transition.finished.finally(() => {
    if (layoutTransition === transition) {
      layoutTransition = null;
      doc.documentElement.classList.remove('catalog-reflow');
    }
  });
}

export function enterPortal(oldMark, toMaterials) {
  if (!motionAllowed()) return;
  moveHighlight(document.querySelector('.portal-switch .choice-mark'), oldMark);
  // 手机详情固定在视口，父级移动会临时改变它的定位参照。
  if (document.querySelector('.portal-page--detail')) return;
  const x = toMaterials ? 16 : -16;
  animate(document.querySelector('.portal-main'), [
    { opacity: .2, transform: 'translateX(' + x + 'px)' },
    { opacity: 1, transform: 'none' }
  ], 270);
}
