# 变更记录

## 2026-10-27 数量长按操作

- 物资卡片支持长按选满和长按取消选择，保留短按及键盘逐件调整；完成备份和验证后手动上线。

## 2026-10-27 物资选择可取消

- 物资卡片可直接增减借用数量，减到零即取消选择，详情页和借用清单同步状态；随长按功能手动上线。

## 2026-10-27 设备页入口调整

- 将物资借用入口移至设备页借还导航，优化移动端占位和跳转提示；完成备份和校验后手动上线，服务未重启。

## 2026-10-25 物资用户端界面优化

- 放大正文、标题、表单与库存数字；重做物资大厅主视觉、玻璃导航、卡片层次与借用清单浮层。
- 加入轻量进入、悬停与装饰浮动动画，适配窄屏、减少动态效果和模糊不支持场景；设备端与共享后台不受视觉层影响。
- 类型检查、构建、112 项相关检查、物资与后台渲染检查通过，确认版 d7d86b3 的 GitHub Linux CI 成功。用户确认后已备份并增量部署生产，原子替换前端资源，服务未重启；公网入口 200，业务数据及设备源码校验一致。

## 2026-10-25

- 整理独立公开版本及来源关联，设备和物资分别管理、共用后台。
- 移除生产数据和内部运维资料；使用全新历史，CI 仅验证。
- 小程序 AppID 与域名使用示例，备案号支持构建时配置，初始化配置使用密码哈希。

## 2026-10-25 页面互通与物资后台优化

- 为设备和物资门户添加双向页头入口；放大物资后台文字、表格与操作区域，增加分层卡片和支持减少动态效果的轻量动画。完成备份后手动增量上线，服务未重启、业务数据未变化，自动部署保持关闭。

## 2026-12-12 设备与物资整合预览

- 基于主分支 56da0ca 移植设备借还和统一后台改版，保留物资入口、管理分区与独立权限。独立预览库验证了临时登录、库存及记录读取，未改原库或部署。Windows 测试 265 项通过，5 项限 Linux 的测试跳过，浏览器验收待反馈。

## 2026-12-12 统一借还界面

- 设备与团委物资共享院徽导航、搜索、图片及列表模式和清单核对，两类选择分开暂存。取消点击彩花、滚动弹跳、物资宣传区和动态页脚。后台切换不再更换主题。仅本地验证，262 项通过，5 项 Linux 发布测试跳过，桌面和手机待维护者验收。
- 页面与组件涉及 BorrowPage.js、MaterialsPage.js、AdminPage.js、PortalHeader.js、CatalogTools.js、CatalogCart.js、SiteFooter.js、UiIcon.js、MotionDeviceCard.tsx、borrow-motion.js 及 services/catalog-session.js。
- 样式涉及 base.css、borrow.css、portal-links.css、materials.css、materials-public.css、materials-admin.css 和 admin-areas.css。移除 use-site-footer.js、borrow-fireworks.js、public/js/fireworks.js 和 public/js/anime.min.js。
- 验证和说明涉及 scripts/check-materials-template.mjs、test/frontend-source.test.js、test/motion-components.test.js、docs/CURRENT_STATUS.md、docs/PROJECT_GUIDE.md 和 docs/CHANGELOG.md。

## 2026-12-12 交互与液态玻璃滑块

- 两个目录可直接切换。图片与列表、后台统计时段支持拖动及键盘选中。改善清单展开、卡片重排、弹窗和手机导航，完整借用或全部归还后才显示局部彩纸。仅本地预览，267 项通过，5 项 Linux 发布测试跳过，桌面与真机待验收。
- 页面与入口位于 frontend/src/，涉及 main.js、pages/BorrowPage.js、pages/MaterialsPage.js 和 pages/AdminPage.js。
- frontend/src/components/ 涉及 PortalHeader.js、CatalogTools.js、CatalogCart.js、MotionDeviceCard.tsx、GlassOptics.js 和 SuccessBurst.js。
- frontend/src/services/ 涉及 catalog-motion.js、interaction-light.js 和 borrow-outcome.js。
- frontend/src/styles/ 涉及 portal-links.css、catalog-motion.css、catalog-cart-motion.css、glass.css、admin.css 和 admin-areas.css。
- 验证与说明涉及 scripts/check-materials-template.mjs、test/frontend-source.test.js、test/portal-motion.test.js、docs/CURRENT_STATUS.md、docs/PROJECT_GUIDE.md 和 docs/CHANGELOG.md。

## 2026-12-12 字体、借还滑块和线上库存兼容

- 改用系统字体，放大借还主操作，滑块移动时折射字形与图标。答案之书可原地翻页与分享。基于 f4975b2 保留线上盘点、提醒、数字直填和运行维护，修正离页清单、旧查询及录入历史异常。仅本地，273 项通过，5 项跳过，浏览器待手测。
- 入口与页面改动包括 frontend/index.html 和 frontend/src/pages/ 下的 BorrowPage.js、MaterialsPage.js、AdminPage.js、AnswersPage.js。
- frontend/src/ 下涉及 components/PortalHeader.js、services/catalog-motion.js、services/liquid-lens.js，以及 styles/ 中的 base.css、portal-links.css、catalog-motion.css、glass.css、answers.css、materials-public.css。
- 验证与说明涉及 scripts/check-materials-template.mjs、test/build-config.test.js、test/frontend-source.test.js、test/portal-motion.test.js、docs/CURRENT_STATUS.md、docs/PROJECT_GUIDE.md 和 docs/CHANGELOG.md。
- 兼容分支沿用上游已有的 backend/materials/routes.js、backend/materials/store.js、backend/operations.js、server.js、frontend/src/styles/operations-panel.css、scripts/check-unified-admin.mjs、scripts/operations-report.py、test/materials-store.test.js、test/operations.test.js 和 docs/OPERATIONS.md。上述上游文件没有本轮本地改动。

## 2026-12-12 桌面借还栏宽度

- 设备与物资的主操作平分剩余空间，手机布局保持原样。调整高分屏折射采样和拖动边界，增加回归检查。Windows 274 项通过，5 项 Linux 发布测试跳过。
- 涉及 frontend/src/styles/portal-links.css、frontend/src/services/liquid-lens.js、frontend/src/services/catalog-motion.js、test/portal-motion.test.js、docs/CURRENT_STATUS.md、docs/PROJECT_GUIDE.md 和 docs/CHANGELOG.md。
- e6d9ecd 已推送至 main。Linux CI、专用发布入口和生产只读检查通过。五个页面、主脚本和样式、公开目录接口及 23 个图片地址已核对，桌面和手机实测待反馈。

## 2026-12-12 手机端切换与登录页

- 设备与物资链接支持按住选中项拖动，松手切换一次。隐藏手机分类滚动条并保留横滑，修复窄屏登录页标题左侧白边。Windows 测试 276 项通过，5 项 Linux 发布测试跳过，隔离预览登录与退出通过。
- 涉及 frontend/src/components/PortalHeader.js、frontend/src/services/catalog-motion.js、frontend/src/styles 下的 portal-links.css、glass.css 和 admin.css、test/portal-motion.test.js 以及 docs 下的 CURRENT_STATUS.md、PROJECT_GUIDE.md 和 CHANGELOG.md。
- 4a398a4 已推送 main 并上线。Linux CI 与生产只读检查通过，五个入口和资源哈希已核对，23 个图片地址正常。实机手势与登录页显示待反馈。

## 2026-12-12 恢复站点运行时间和一言

- 设备、团委物资和管理端共用运行时间、按需加载的一言和备案链接。桌面并排显示元信息，窄屏分行。跨日、超时、切换目录和可见性测试通过。Windows 279 项通过，5 项仅 Linux 运行。
- 涉及 frontend/src/components/SiteFooter.js、frontend/src/composables/use-site-footer.js、frontend/src/styles/base.css、test/frontend-source.test.js、test/site-footer.test.js 以及 docs 下的 CURRENT_STATUS.md、PROJECT_GUIDE.md 和 CHANGELOG.md。
- 运行版本 9c8c5c0 通过 Linux CI 及生产只读检查。时间与一言已发布。公开构建未包含本机备案配置，线上备案号待配置。

## 2026-12-12 恢复主站备案链接

- 维护者确认公开原站备案号，仅允许主域名显示，其他部署支持自有号码。清除本机临时预览配置。280 项测试通过，5 项 Linux 发布测试在 Windows 跳过，三处共用页脚均通过域名和配置组合验证。
- 涉及 frontend/src/components/SiteFooter.js、test/site-footer.test.js、README.md、docs/CURRENT_STATUS.md、docs/PROJECT_GUIDE.md、docs/CHANGELOG.md。
- b441904 已通过 Linux CI 并上线。线上资源哈希与本地一致，已核对备案条件、工信部链接、五个入口及公开目录，实机待反馈。
