// 设备与物资页共用站内历史，管理、扫码详情及外部链接仍按原入口处理。
import * as Vue from 'vue';
import BorrowPage from './pages/BorrowPage.js';
import AdminPage from './pages/AdminPage.js';
import AnswersPage from './pages/AnswersPage.js';
import MaterialsPage from './pages/MaterialsPage.js';
import './styles/portal-links.css';
import './styles/catalog-motion.css';
import './styles/glass.css';
import { buttonRipple } from './services/interaction-light.js';
import { enterPortal } from './services/catalog-motion.js';
const { createApp } = Vue;

// ==================== 路由 ====================
const path = window.location.pathname;
const isBorrowPage = path === '/borrow' || path === '/borrow/';
const isAdminPage = path === '/admin' || path === '/admin/' || /^\/materials\/admin\/?$/.test(path);
const isAnswersPage = path === '/answers' || path === '/answers/';
const isMaterialsPage = /^\/materials\/?$/.test(path);

// ==================== 创建应用 ====================
const app = createApp({
  setup() {
    const isAdmin = Vue.ref(isAdminPage);
    const isBorrow = Vue.ref(isBorrowPage);
    const isAnswers = Vue.ref(isAnswersPage);
    const isMaterials = Vue.ref(isMaterialsPage);

    function syncRoute() {
      const p = window.location.pathname;
      const nextMaterials = /^\/materials\/?$/.test(p);
      const changingPortal = (isBorrow.value && nextMaterials) || (isMaterials.value && /^\/borrow\/?$/.test(p));
      const oldMark = changingPortal && document.querySelector('.portal-switch .choice-mark')?.getBoundingClientRect();
      isBorrow.value = p === '/borrow' || p === '/borrow/';
      isAdmin.value = p === '/admin' || p === '/admin/' || /^\/materials\/admin\/?$/.test(p);
      isAnswers.value = p === '/answers' || p === '/answers/';
      isMaterials.value = nextMaterials;
      if (changingPortal) Vue.nextTick(() => enterPortal(oldMark, nextMaterials));
    }

    Vue.provide('switchCatalog', target => {
      history.pushState({}, '', target);
      syncRoute();
      window.scrollTo({ top: 0, behavior: 'instant' });
      Vue.nextTick(() => document.querySelector('.portal-switch [aria-current]')?.focus({ preventScroll: true }));
    });
    const root = document.getElementById('app');
    Vue.onMounted(() => {
      window.addEventListener('popstate', syncRoute);
      root.addEventListener('pointerdown', buttonRipple, { passive: true });
    });
    Vue.onBeforeUnmount(() => {
      window.removeEventListener('popstate', syncRoute);
      root.removeEventListener('pointerdown', buttonRipple);
    });

    return { isAdmin, isBorrow, isAnswers, isMaterials };
  },

  template: `
    <MaterialsPage v-if="isMaterials" />
    <BorrowPage v-else-if="isBorrow" />
    <AdminPage v-else-if="isAdmin" />
    <AnswersPage v-else-if="isAnswers" />
    <div v-else class="redirect-page">
      <div class="redirect-content">
        <picture><source srcset="/assets/jnu-cyber-security-emblem.webp" type="image/webp" /><img class="redirect-emblem" src="/assets/jnu-cyber-security-emblem.png" width="76" height="76" alt="暨南大学网络空间安全学院院徽" loading="eager" decoding="async" /></picture>
        <h1>设备管理系统</h1>
        <p class="redirect-affiliation">暨南大学网络空间安全学院</p>
        <p class="redirect-status">正在跳转...</p>
      </div>
    </div>
  `,

  components: { BorrowPage, AdminPage, AnswersPage, MaterialsPage }
});

app.mount('#app');
