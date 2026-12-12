// 借还及管理页共用静态署名和按配置显示的备案链接，不请求第三方文案。
export default {
  name: 'SiteFooter',
  props: { section: String },
  setup: () => ({ filingNumber: import.meta.env.VITE_ICP_NUMBER || '' }),
  template: `
    <footer class="page-footer">
      <span>暨南大学网络空间安全学院 · {{ section }}</span>
      <a v-if="filingNumber" class="page-footer__filing-link" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{{ filingNumber }}</a>
    </footer>
  `
};
