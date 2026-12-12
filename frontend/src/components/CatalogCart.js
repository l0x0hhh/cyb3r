// 设备和物资共用贴底清单，展开时保留底栏位置，增减行时只调整实际变化的高度。
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue';
import UiIcon from './UiIcon.js';
import { followLight } from '../services/interaction-light.js';
import '../styles/catalog-cart-motion.css';

export default {
  name: 'CatalogCart',
  components: { UiIcon },
  props: { open: Boolean, summary: String, title: String, action: String },
  emits: ['update:open', 'clear', 'proceed'],
  setup(props, { emit }) {
    const panelId = useId();
    const dock = ref(null), panel = ref(null), toggle = ref(null);
    const parts = computed(() => (props.summary || '').split(/(\d+)/));
    async function setOpen(value) {
      emit('update:open', value);
      await nextTick();
      if (props.open === value) (value ? panel : toggle).value?.focus({ preventScroll: true });
    }
    onBeforeUnmount(() => {
      if (dock.value) dock.value.inert = true;
    });

    // 清单可能有多行型号，按自然高度收放。快速反向操作直接从当前进度返回。
    const moving = new WeakMap();
    function animateRow(row, leaving, done) {
      if (!props.open || !row.animate || !row.offsetHeight || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        done();
        return;
      }
      let animation = moving.get(row);
      if (animation) {
        animation.reverse();
      } else {
        const expanded = { height: row.offsetHeight + 'px', paddingBlock: getComputedStyle(row).paddingBlock, opacity: 1 };
        const folded = { height: '0px', paddingBlock: '0px', opacity: 0 };
        animation = row.animate([folded, expanded], {
          fill: 'both',
          duration: leaving ? 160 : 215,
          direction: leaving ? 'reverse' : 'normal',
          easing: leaving ? 'cubic-bezier(.4,0,.5,1)' : 'cubic-bezier(.2,.75,.25,1)'
        });
        moving.set(row, animation);
      }
      animation.onfinish = animation.oncancel = () => {
        animation.onfinish = animation.oncancel = null;
        moving.delete(row);
        done();
        animation.cancel();
      };
    }
    function showRow(row, done) {
      animateRow(row, false, done);
    }
    function hideRow(row, done) {
      if (row.contains(document.activeElement)) {
        const next = row.nextElementSibling || row.previousElementSibling;
        (next?.querySelector('.portal-cart__remove') || toggle.value)?.focus({ preventScroll: true });
      }
      row.inert = true;
      animateRow(row, true, done);
    }
    return { followLight, panelId, dock, panel, toggle, setOpen, parts, showRow, hideRow };
  },
  template: `
    <div ref="dock" class="portal-cart" @keydown.esc="setOpen(false)">
      <Transition name="cart-tray">
        <div v-show="open" class="portal-cart__tray" :inert="!open">
          <div class="portal-cart__clip">
            <form :id="panelId" @submit.prevent="$emit('proceed')" ref="panel" tabindex="-1" class="portal-cart__panel" :aria-label="title">
              <div class="portal-cart__panel-header">
                <strong>{{title}}</strong>
                <button type="button" class="portal-cart__clear" @click="$emit('clear')">清空</button>
              </div>
              <TransitionGroup tag="ul" class="portal-cart__items" :css="false" @enter="showRow" @leave="hideRow">
                <slot />
              </TransitionGroup>
              <button type="submit" class="btn btn--primary btn--full btn--lg">{{action}}</button>
            </form>
          </div>
        </div>
      </Transition>
      <button type="button" ref="toggle" class="portal-cart__bar" @pointermove="followLight" @click="setOpen(!open)" :aria-expanded="open" :aria-controls="panelId">
        <UiIcon name="clipboard" />
        <span class="portal-cart__spoken" aria-live="polite" aria-atomic="true">{{summary}}</span>
        <span aria-hidden="true">
          <template v-for="(part,index) in parts" :key="index">
            <span v-if="index % 2" class="portal-cart__number">
              <Transition name="cart-digit"><span :key="part">{{part}}</span></Transition>
            </span>
            <template v-else>{{part}}</template>
          </template>
        </span>
        <strong>{{open ? '收起' : '查看清单'}}<UiIcon name="up" /></strong>
      </button>
    </div>
  `
};
