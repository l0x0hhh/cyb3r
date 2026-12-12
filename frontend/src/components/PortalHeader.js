// 业务链接与借还按钮共用拖动手势，保留普通链接的地址和组合键操作。
import UiIcon from './UiIcon.js';
import GlassOptics from './GlassOptics.js';
import { followLight } from '../services/interaction-light.js';
import { inject } from 'vue';
import { glide } from '../services/catalog-motion.js';

export default {
  name: 'PortalHeader',
  components: { UiIcon, GlassOptics },
  directives: { glide },
  props: { materials: Boolean, locked: Boolean, demo: Boolean, active: String },
  setup() {
    const switchCatalog = inject('switchCatalog', null);
    function navigate(event, current) {
      // 保留中键、组合键、新建标签和独立挂载时的原生链接行为。
      if (!switchCatalog || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!current) switchCatalog(event.currentTarget.pathname);
    }
    return { navigate, followLight };
  },
  template: `
    <GlassOptics />
    <header class="portal-header" :inert="locked">
      <div class="portal-header__inner">
        <div class="portal-brand">
          <picture><source srcset="/assets/jnu-cyber-security-emblem.webp" type="image/webp" /><img class="portal-emblem" src="/assets/jnu-cyber-security-emblem.png" width="52" height="52" alt="暨南大学网络空间安全学院院徽" loading="eager" fetchpriority="high" decoding="async" /></picture>
          <div>
            <h1 class="portal-title">借还服务<span v-if="demo" class="portal-demo">演示数据</span></h1>
            <p class="portal-affiliation">暨南大学网络空间安全学院</p>
          </div>
        </div>
        <nav class="portal-switch" v-glide.drag="materials" @pointermove="followLight" aria-label="借还服务">
          <a href="/borrow" draggable="false" @click="navigate($event, !materials)" :aria-current="!materials ? 'page' : undefined"><span v-if="!materials" class="choice-mark" aria-hidden="true"></span><UiIcon name="camera" />设备借还</a>
          <a href="/materials" draggable="false" @click="navigate($event, materials)" :aria-current="materials ? 'page' : undefined"><span v-if="materials" class="choice-mark" aria-hidden="true"></span><UiIcon name="box" />团委物资</a>
        </nav>
      </div>
    </header>
    <nav class="portal-tabs" :inert="locked" :aria-label="materials ? '物资操作' : '设备操作'">
      <div class="portal-tabs__inner">
        <div class="portal-actions" role="group" :aria-label="materials ? '物资借还' : '设备借还'" v-glide.drag="active">
          <slot />
        </div>
        <div class="portal-tabs__meta">
          <slot name="secondary" />
          <a :href="materials ? '/materials/admin' : '/admin?tab=devices'" aria-label="管理后台" title="管理后台">
            <span>管理后台</span><UiIcon name="user" />
          </a>
        </div>
      </div>
    </nav>
  `
};
