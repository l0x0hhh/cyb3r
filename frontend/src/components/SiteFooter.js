// 两个目录与管理后台共用页脚，清单和弹窗的遮挡规则沿用各页面设置。
import { useSiteFooter } from '../composables/use-site-footer.js';

// 原站备案号只属于主域名。其他部署可配置自己的号码，误填原号时也不显示。
const originalFiling = '豫ICP备2026040615号-1';
export function resolveFilingNumber(hostname, configured = '') {
  const number = configured.trim();
  if (number && number !== originalFiling) return number;
  return hostname === 'cyb3r.art' ? originalFiling : '';
}

export default {
  name: 'SiteFooter',
  props: { section: String },
  setup() {
    const filingNumber = resolveFilingNumber(globalThis.location?.hostname, import.meta.env.VITE_ICP_NUMBER);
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
