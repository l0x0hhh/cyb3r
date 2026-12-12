# 项目规则与代码导航

业务功能与目录结构见 README.md。设备与物资分别维护库存及记录，共用管理员登录；物资库存和借用记录权限独立，设备权限不授予物资权限。

普通用户免账户、直接借用。物资卡片可直接增减借用数量，减到零取消选择；长按加号选满，长按减号清空该物资选择。清单可继续修改数量，详情页可取消选择。选择不占库存，服务端提交时校验并按数量扣减，支持部分归还。手机号用于查询索引，每笔借用保留独立 ID。公开接口脱敏；本人查询需要姓名与完整手机号。

正常归还自动完成。单次申报消耗超过原借出数量 30% 时审核，可按物资调整阈值；损坏、丢失需要处理。上传支持选图和手机拍照。

环境变量见 .env.example、deploy/device-management.env.example。ADMIN_PASSWORD_HASH 用于初始管理员凭证，数据库已有管理员时不要将更换环境变量视为重置密码。会话与访客关联存储在 site-state.sqlite，物资库和设备库分别保存；不可提交任何运行时数据库。

生产必须独立配置 ADMIN_PASSWORD_HASH、EMAIL_CONFIG_KEY 和 HTTPS，关闭 MATERIALS_DEMO。更多部署步骤见 DEPLOY.md。没有预置服务器、真实账号或自动发布目标。

## 借还前端

- 设备端 /borrow 与团委物资 /materials 复用 components/PortalHeader.js、CatalogTools.js、CatalogCart.js 和 SiteFooter.js。顶部切换业务，第二行选择借还或录入，搜索、分类、图片和列表模式及底部清单使用同一布局。登录后的管理端复用同一个页脚，保留首页 DB-IP 署名。
- components/SiteFooter.js 和 composables/use-site-footer.js 显示站点运行时间与一言。按北京时间 2026-07-21 12:00 起算，离开页尾或隐藏标签页时暂停秒表，重新显示时按实际时间校准。每次整页加载最多请求一次诗词或哲学一言，跨目录共用。请求不带凭据和来路，2.5 秒超时或无有效内容时保留本地文案。页脚用浏览器的 hostname 精确匹配 cyb3r.art，原站备案号只在该主域名显示，链接至工信部备案系统。VITE_ICP_NUMBER 可在构建时指定其他自有备案号，优先于默认值。其他域名未配置或误填原站号码时不展示备案链接。
- services/catalog-session.js 在当前标签页 sessionStorage 中保存图片或列表偏好，以及按业务隔离的物品编号和数量。初次加载以最新可借目录恢复，缺货不恢复，超出库存时数量下调。禁止在清单里存姓名、手机号、借用凭证或表单内容。存储不可用时仍可完成当前页借还。两类清单分开提交。
- pages/BorrowPage.js 处理设备借还、扫码详情和本机记录，components/MotionDeviceCard.tsx 渲染设备卡片。pages/MaterialsPage.js 处理物资借还、入库与嵌入后台。两类清单均先核对再填表，物资可以在清单里直接输入数量。pages/AdminPage.js 负责登录、业务分区与权限菜单。/admin 和 /materials/admin 使用同一登录，后者默认进入物资库存，实际可见菜单受账号权限限制。
- 上述源码位于 frontend/src/。styles/base.css 定义全局色彩与控件，portal-links.css 定义公共页头、工具栏和列表，borrow.css 定义卡片、清单和设备业务样式。materials.css 负责物资表单、记录和弹窗，materials-public.css 在 .mm-app--public 内补充物资目录，materials-admin.css 在 .mm-app--embedded 内补充后台表格。admin.css 和 admin-areas.css 控制统一后台及管理区切换，assets/camera.svg 用于后台登录。
- main.js 为两个公开目录处理站内切换及前进后退。services/catalog-motion.js 控制卡片重排、分类选中和照片视图过渡。页头的设备与物资链接、借还选项、图片与列表、后台统计时段支持点击、按住选中块拖动后松手或用方向键切换。页头保留链接和组合键行为，跨页过滤松手后的重复点击。手机分类栏保留原生横滑并隐藏滚动条。窄屏登录卡在隐藏相机插图时同时重置背景位置。触摸取消不提交，长按物资加减的 600 毫秒规则不变。
- components/GlassOptics.js、services/interaction-light.js 和 styles/glass.css 提供导航与清单的边缘光影及局部按钮反馈。正文、库存及表单保持实底。styles/catalog-motion.css、catalog-cart-motion.css 分别控制目录和清单动效。无视图过渡或滤镜支持时仍可操作，尊重系统减少动态效果设置。
- services/borrow-outcome.js 校验批量设备和物资整单的成功条件。components/SuccessBurst.js 只在新借用完整成功、当前查询内的设备全部归还或一张物资单全部结清后局部播放一次，最长 800 毫秒。部分完成、冲突、重复请求、待审核和随意点击均不庆祝。列表不监听滚动来重播入场，桌面和触屏观感由维护者手动验收。

## 字体、动画与升级兼容

- 常用页面使用 styles/base.css 中的系统字体栈。旧 Noto 子集文件保留给旧缓存，当前入口不引用清单。pages/AnswersPage.js 和 styles/answers.css 负责书封、翻页、再次抽取与分享。仅挂载答案页时加载专用的本地字体。所有答案由本地数组选取，不收集用户问题。
- 设备和物资共用 PortalHeader.js 的借还主操作区。portal-links.css 让主操作平分录入和管理入口以外的可用空间，services/liquid-lens.js 按画布像素上限计算采样倍率。物资的「还物资」仍进入 mine 归还与记录，次要按钮仍进入 entry 录入。主操作、图文显示、统计范围支持点击、拖动和键盘。services/liquid-lens.js 用局部画布重绘短控件的文字与图标，按曲面采样，不截图、不读取用户输入。动画结束释放画布，无法读取或用户要求减少动态、透明效果时使用原生控件。
- 物资目录先建立本机访客关联，借用记录随后加载，录入历史按需查询。待提交的借用跨页结束后再恢复清单。查询条件改变后忽略过期响应。长按仍为 600 毫秒，卡片输入 0 取消，超量输入保持原值。
- 物资公开页样式限定 .mm-app--public，后台样式限定 .mm-app--embedded 或对应后台分区。公共表单保持至少 16px，窄屏表格可横向滚动。实盘盘点使用 POST /api/v2/admin/materials/:id/stocktake，填写 counted、expected、reason、requestId，只改变完好在库量。重复请求不重复调整，库存变动返回 409。累计消耗提醒仅供具有物资借用记录权限的管理员查看，运行维护仅供超级管理员使用。见 [运维说明](OPERATIONS.md)。
- 更新前核对目标是否包含 f4975b2 的运维和库存能力。只针对已有该版本的环境，前端重建即可。若基线缺失，需连同服务器接口、权限、测试及运维代码一起审查、构建和重启。在独立候选目录构建，保留设备、物资和站点会话各自的数据库、上传文件及二维码。不得用演示库覆盖现有数据。
