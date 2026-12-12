// 彩纸只随成功反馈挂载一次。用局部坐标模拟抛物线，结束后释放所有动画及节点。
import { defineComponent, h, onMounted, onBeforeUnmount, ref } from 'vue';
import { motionAllowed } from '../services/catalog-motion.js';

const colors = ['#087cad', '#17c4cd', '#386db5', '#11adb6', '#dca93f', '#1188aa', '#42d1d4', '#5ca4e0'];
const pieces = colors.length * 2;

export default defineComponent({
  name: 'SuccessBurst',
  setup() {
    const host = ref(null);
    const animations = [];
    const visible = ref(true);
    onMounted(() => {
      if (!motionAllowed() || !host.value?.animate) {
        visible.value = false;
        return;
      }
      for (const [index, paper] of Array.from(host.value.children).entries()) {
        const side = index % 2 ? 1 : -1;
        const seed = Math.floor(index / 2);
        const distance = 22 + (seed * 29 + index * 7) % 74;
        const height = 25 + (index * 19) % 30;
        const frames = Array.from({ length: 17 }, (_, frame) => {
          const t = frame / 16;
          const x = side * distance * (1 - (1 - t) ** 2);
          const y = -4 * height * t * (1 - t) + 5 * t;
          const angle = side * (seed * 37 + t * (160 + index * 19));
          return {
            transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg) rotateX(' + (t * 520 + seed * 17) + 'deg)',
            opacity: Math.min(1, 10 * t, (1 - t) * 4)
          };
        });
        const animation = paper.animate(frames, {
          duration: 680 + index % 4 * 24, delay: index % 5 * 12, easing: 'linear', fill: 'both'
        });
        animations.push(animation);
      }
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        visible.value = false;
        animations.length = 0;
      });
    });
    onBeforeUnmount(() => animations.forEach(animation => animation.cancel()));
    return () => visible.value ? h('span', { ref: host, class:'success-burst', 'aria-hidden':'true' },
      Array.from({ length: pieces }, (_, i) => h('i', { style: { backgroundColor: colors[Math.floor(i / 2)] } }))
    ) : null;
  }
});
