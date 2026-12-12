// 两个目录与管理后台共用页脚，清单和弹窗的遮挡规则沿用各页面设置。
import { useSiteFooter } from '../composables/use-site-footer.js';

export default {
  name: 'SiteFooter',
  props: { section: String },
  setup() {
    const filingNumber = import.meta.env.VITE_ICP_NUMBER?.trim() || '';
    return { ...useSiteFooter(), filingNumber };
  },
  template: `
    <footer ref="footer" class="page-footer">
      <p class="page-footer__quote">
        <a :href="quote.url || null" target="_blank" rel="noopener noreferrer">{{ quote.text }}</a>
      </p>
      <div class="page-footer__meta">
        <span>暨南大学网络空间安全学院 · {{ section }}</span>
        <span class="page-footer__runtime" role="timer" aria-live="off">{{ siteRuntime }}</span>
        <a v-if="filingNumber" class="page-footer__filing-link" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{{ filingNumber }}</a>
      </div>
    </footer>
  `
};
