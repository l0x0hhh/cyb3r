// 验证学院借还门户共用入口、清单、权限和必要的操作反馈。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const readFrontend = relativePath => fs.readFileSync(path.resolve(__dirname, '../frontend/src', relativePath), 'utf8');
const entrySource = readFrontend('main.js');
const borrowPageSource = readFrontend('pages/BorrowPage.js');
const adminSource = readFrontend('pages/AdminPage.js');
const answersSource = readFrontend('pages/AnswersPage.js');
const apiSource = readFrontend('services/api.js');
const footerSource = readFrontend('components/SiteFooter.js');
const headerSource = readFrontend('components/PortalHeader.js');
const catalogSource = readFrontend('components/CatalogTools.js');
const cartSource = readFrontend('components/CatalogCart.js');
const materialsSource = readFrontend('pages/MaterialsPage.js');
const dateSource = readFrontend('utils/date.js');
// 跨页面总量/文案约束使用完整模块集合，页面归属断言直接读取对应页面。
const source = [entrySource, borrowPageSource, answersSource, adminSource, apiSource, footerSource, headerSource, catalogSource, dateSource].join('\n');
const html = fs.readFileSync(path.resolve(__dirname, '../frontend/index.html'), 'utf8');
const stylePaths = Array.from(html.matchAll(/<link rel="stylesheet" href="\.\/src\/(styles\/[^"]+\.css)"/g), match => match[1]);
const documentSource = [html, ...stylePaths.map(readFrontend), readFrontend('styles/portal-links.css')].join('\n');
const motionCardPath = path.resolve(__dirname, '../frontend/src/components/MotionDeviceCard.tsx');
const motionCardSource = fs.existsSync(motionCardPath) ? fs.readFileSync(motionCardPath, 'utf8') : '';
const motionConfigSource = fs.readFileSync(path.resolve(__dirname, '../frontend/src/components/borrow-motion.js'), 'utf8');
const presentationSource = fs.readFileSync(path.resolve(__dirname, '../frontend/src/composables/use-device-presentation.js'), 'utf8');
const borrowCartSource = fs.readFileSync(path.resolve(__dirname, '../frontend/src/composables/use-borrow-cart.js'), 'utf8');

// 页面使用运行时字符串模板，Vite 构建成功也可能遗漏模板编译错误。
test('portal and admin templates compile with the shared icon component', () => {
  const { compile } = require('vue');
  for (const page of [borrowPageSource, adminSource]) {
    const templates = [...page.matchAll(/template: `([\s\S]*?)`\s*[,}]/g)];
    assert.equal(templates.length, page === adminSource ? 2 : 1);
    for (const [, template] of templates) {
      const warnings = [];
      const render = compile(template, { onError: err => warnings.push(err.message), onWarn: err => warnings.push(err.message) });
      assert.equal(typeof render, 'function');
      assert.deepEqual(warnings, []);
    }
    assert.match(page, /components: \{[^}]*\bUiIcon\b/);
  }
});

test('catalog distinguishes a failed request, empty inventory and empty filters', () => {
  assert.match(borrowPageSource, /v-else-if="listFailed"[\s\S]*?@click="loadAvailableDevices"/);
  assert.match(borrowPageSource, /v-else-if="!availableDevices\.length"[\s\S]*?v-else-if="!filteredDevices\.length"/);
  assert.match(borrowPageSource, /@click="searchQuery = ''; activeCategory = ''">清除筛选/);
  assert.match(catalogSource, /:aria-pressed="category === item\.id"/);
  assert.match(borrowPageSource, /if \(requestId !== listRequestId\) return/);
});

test('the shared borrow dialog keeps distinct actions and only the catalog displays the cart', () => {
  assert.equal(borrowPageSource.match(/v-model\.trim="form\.borrowerName"/g)?.length, 1);
  for (const action of ['doBorrow', 'doBatchBorrow', 'doOtherBorrow']) {
    assert.ok(borrowPageSource.includes('submit: ' + action + ' }'));
  }
  assert.match(borrowPageSource, /@click="borrowDialog\.submit\(\)"/);
  assert.match(borrowPageSource, /<CatalogCart v-if="activeMode === 'borrow' && !selectedDeviceId && borrowCart\.length"/);
  assert.match(borrowPageSource, /@keydown\.esc="closeBorrowDialog"/);
  assert.match(motionCardSource, /aria-pressed=\{props\.inCart\}/);
});

test('pages share transport, footer and date tools without sharing business state', () => {
  for (const page of [borrowPageSource, adminSource]) {
    assert.match(page, /import \{ apiCall \} from '\.\.\/services\/api\.js'/);
    assert.ok(page.includes("import SiteFooter from '../components/SiteFooter.js'"));
    assert.match(page, /import \{ formatDate \} from '\.\.\/utils\/date\.js'/);
    assert.match(page, /<SiteFooter/);
    assert.doesNotMatch(page, /(?:async )?function apiCall\(|function formatDate\(/);
  }
  assert.match(footerSource, /name: 'SiteFooter'/);
  assert.doesNotMatch(footerSource, /localStorage|borrowCart|\/api\//);
  assert.match(dateSource, /if \(!iso\) return '-'/);
  assert.match(dateSource, /d\.getFullYear\(\)/);
  assert.match(dateSource, /d\.getHours\(\)/);
});

test('answer page keeps the shared answer source and preloads its paired font only on mount', () => {
  assert.match(answersSource, /import ANSWER_BOOK_RESPONSES from '\.\.\/content\/answer-book-responses\.json'/);
  assert.match(answersSource, /import \{ preloadAnswerFont \} from '\.\.\/composables\/use-answer-font\.js'/);
  assert.match(answersSource, /Vue\.onMounted\([\s\S]*?preloadAnswerFont\(\)/);
  assert.doesNotMatch([entrySource, borrowPageSource, adminSource].join('\n'), /preloadAnswerFont/);
});


test('unified portal uses the public available list and shared device-status detail', () => {
  assert.match(borrowPageSource, /\/api\/devices\/available/);
  assert.match(borrowPageSource, /\/api\/devices\/' \+ deviceId \+ '\/status'/);
  assert.doesNotMatch(borrowPageSource, /\/api\/records\/active/);
  assert.match(borrowPageSource, /currentBorrower/);
  assert.doesNotMatch(borrowPageSource, /activeRecord\?\.borrowerId/);
  assert.doesNotMatch(borrowPageSource, /activeRecord\?\.notes/);
});

test('administrator UI exposes archive lifecycle actions', () => {
  assert.match(source, /archiveRecord/);
  assert.match(source, /restoreRecord/);
  assert.match(source, /deleteRecordPermanently/);
  assert.match(source, /archivedRecords/);
  assert.match(source, /key: 'archived'/);
});

test('administrator history views retain complete borrower details', () => {
  const historySource = adminSource.slice(
    adminSource.indexOf('<!-- 全部记录 -->'),
    adminSource.indexOf('<!-- 添加/编辑设备弹窗 -->')
  );

  assert.match(historySource, /rec\.borrowerId/);
  assert.match(historySource, /rec\.borrowerPhone/);
  assert.match(historySource, /rec\.major/);
  assert.match(historySource, /rec\.purpose/);
});

test('device image picker advertises only safe raster formats', () => {
  assert.match(source, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.doesNotMatch(source, /accept="image\/\*"/);
});

// 图片上传契约：客户端提前拦截超过 20 MB 的文件，减少无效网络传输。
test('device image picker rejects files larger than 20 MB before upload', () => {
  assert.match(source, /MAX_IMAGE_UPLOAD_BYTES\s*=\s*20\s*\*\s*1024\s*\*\s*1024/);
  assert.match(source, /file\.size\s*>\s*MAX_IMAGE_UPLOAD_BYTES/);
  assert.match(source, /图片不能超过 20 MB/);
});

// 编辑设备契约：已有图片也必须提供明确的替换入口。
test('administrator can explicitly replace an existing device image', () => {
  assert.match(source, /image-crop-editor__replace/);
  assert.match(source, /更换图片/);
  assert.match(source, /@click\.stop="triggerUpload"/);
});

// 构建契约：ExcelJS 只在管理端工作簿操作发生时动态加载。
test('ExcelJS is dynamically loaded instead of entering the initial bundle', () => {
  assert.doesNotMatch(source, /import\s+ExcelJS\s+from\s+['"]exceljs['"]/);
  assert.match(source, /import\(['"]exceljs['"]\)/);
});

test('return page queries by exact name and full phone before returning', () => {
  assert.match(borrowPageSource, /returnLookup\.borrowerName/);
  assert.match(borrowPageSource, /returnLookup\.borrowerPhone/);
  assert.match(borrowPageSource, /完整手机号/);
  assert.match(borrowPageSource, /\/api\/records\/return-lookup/);
  assert.match(borrowPageSource, /returnToken/);
  assert.match(borrowPageSource, /\/api\/records\/return/);
});

// 答案之书彩蛋契约：归还成功后可从非阻塞反馈进入独立的答案页。
test('successful returns expose an answers-book action and the standalone route', () => {
  assert.match(borrowPageSource, /showActionFeedback\('设备已归还',[\s\S]*答案之书/);
  assert.match(borrowPageSource, /actionFeedback\.action/);
  assert.match(borrowPageSource, /href: '\/answers'/);
  assert.match(answersSource, /const AnswersPage = \{/);
  assert.match(entrySource, /const isAnswersPage = path === '\/answers'/);
  assert.match(entrySource, /<AnswersPage v-else-if="isAnswers" \/>/);
});

// 答案页契约：本地答案池支持首次抽取、再抽一次和返回借还页。
test('answers book supports drawing another local answer without an API', () => {
  assert.match(answersSource, /答案之书/);
  assert.match(answersSource, /drawAnswer/);
  assert.match(answersSource, /再抽一次/);
  assert.match(answersSource, /href="\/borrow"/);
  assert.doesNotMatch(answersSource, /apiCall\(/);
});

// 参考站点视觉契约：初始页、翻书态和结果态使用相同的核心文案与操作。
test('answer book flips locally, announces progress and offers native sharing or clipboard fallback', () => {
  assert.match(answersSource, /在心里默念一个问题/);
  assert.match(answersSource, /正在翻书/);
  assert.match(answersSource, /navigator\.share\(/);
  assert.match(answersSource, /navigator\.clipboard\.writeText/);
  assert.match(answersSource, /未能复制，请选中答案手动复制/);
  assert.match(answersSource, /copyAnswer/);
  assert.match(answersSource, /src="\/assets\/answer-book\.png"/);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../public/assets/answer-book.png')));
});

test('answers result wraps long text and retry stays on the same page', () => {
  assert.match(answersSource, /<button[^>]*class="answers-retry-button"[^>]*@click="drawAnswer"/);
  assert.match(answersSource, /if \(isLoading\.value \|\| sharing\.value\) return/);
  assert.match(answersSource, /if \(prefersReducedMotion\.value\) finishTurn/);
  assert.match(documentSource, /\.answers-result__quote\s*\{[^}]*white-space: normal;[^}]*overflow-wrap: anywhere;/);
});

test('answers masthead offers a way back and the page owns its viewport color', () => {
  assert.match(answersSource, /<a href="\/borrow" class="answers-back-link">[\s\S]*?返回借还/);
  assert.match(answersSource, /document\.documentElement\.classList\.add\('answers-route'\)/);
  assert.match(answersSource, /document\.documentElement\.classList\.remove\('answers-route'\)/);
  assert.match(documentSource, /html\.answers-route,\s*body\.answers-route\s*\{[^}]*background:\s*#0b2030;/s);
});

test('borrowing form requires professional major and purpose fields', () => {
  assert.match(borrowPageSource, /form\.major/);
  assert.match(borrowPageSource, /form\.purpose/);
  assert.match(borrowPageSource, /专业/);
  assert.match(borrowPageSource, /用途/);
  assert.match(borrowPageSource, /placeholder="如：网络空间安全"/);
  assert.doesNotMatch(borrowPageSource, /数字媒体技术/);
  assert.doesNotMatch(borrowPageSource, /院系 \/ 实验室/);
});

// 其他设备契约：用户可填写未录入库存的设备，仍调用普通借用记录接口。
test('borrow portal supports borrowing an unlisted other device', () => {
  assert.match(borrowPageSource, /其他设备/);
  assert.match(borrowPageSource, /showOtherBorrowForm/);
  assert.match(borrowPageSource, /otherDeviceName/);
  assert.match(borrowPageSource, /\/api\/records\/borrow-other/);
  assert.match(source, /isOtherDevice/);
});

test('public and administrator pages identify the JNU Cyber Security School', () => {

  assert.match(headerSource, /portal-affiliation[^>]*>暨南大学网络空间安全学院</);
  assert.match(footerSource, /暨南大学网络空间安全学院 · {{ section }}/);
  assert.match(borrowPageSource, /<SiteFooter section="设备借还"/);
  assert.match(materialsSource, /<SiteFooter v-if="!embedded" section="团委物资"/);
  assert.match(source, /nav-affiliation[^>]*>暨南大学网络空间安全学院</);
  assert.match(source, /login-subtitle[^>]*>暨南大学网络空间安全学院</);
  assert.match(adminSource, /<SiteFooter class="admin-footer" section="借还管理"/);
  assert.match(source, /redirect-affiliation[^>]*>暨南大学网络空间安全学院</);
  assert.match(documentSource, /<title>暨南大学网络空间安全学院 · 设备管理系统<\/title>/);
});

// 页脚统一展示一言、计时和已配置的备案链接，避免读屏每秒播报。
test('shared footer renders a quiet timer, quote and configured filing link', () => {
  assert.match(footerSource, /import\.meta\.env\.VITE_ICP_NUMBER/);
  assert.ok(footerSource.includes('v-if="filingNumber" class="page-footer__filing-link" href="https://beian.miit.gov.cn/"'));
  assert.ok(footerSource.includes('{{ filingNumber }}'));
  assert.ok(footerSource.includes('role="timer" aria-live="off">{{ siteRuntime }}'));
  assert.ok(footerSource.includes(':href="quote.url || null" target="_blank" rel="noopener noreferrer">{{ quote.text }}'));
  assert.match(documentSource, /\.page-footer__runtime\s*\{[^}]*font-variant-numeric: tabular-nums/);
  assert.doesNotMatch(footerSource, /v-html/);
  assert.doesNotMatch(footerSource, /setInterval|setTimeout|fetch\(/);
  assert.ok(documentSource.includes('.page-footer__filing-link:focus-visible'));
});

test('college emblem is placed in the public header, administrator navigation and login card', () => {
  assert.match(headerSource, /class="portal-emblem"[^>]*src="\/assets\/jnu-cyber-security-emblem\.png"[^>]*width="52"[^>]*height="52"/);
  assert.match(source, /class="nav-emblem"[^>]*src="\/assets\/jnu-cyber-security-emblem\.png"[^>]*width="38"[^>]*height="38"/);
  assert.match(source, /class="login-emblem"[^>]*src="\/assets\/jnu-cyber-security-emblem\.png"[^>]*width="88"[^>]*height="88"/);
  assert.match(source, /alt="暨南大学网络空间安全学院院徽"/);
});

test('frontend theme uses the emblem cyan palette without replacing device status colors', () => {

  assert.match(documentSource, /--brand:\s*#0080a0/i);
  assert.match(documentSource, /--brand-bright:\s*#00a0b0/i);
  assert.match(documentSource, /--brand-soft:/i);
  assert.doesNotMatch(documentSource, /--amber:/i);
  assert.match(documentSource, /--moss:/i);
  assert.match(documentSource, /--clay:/i);
});

test('frontend source no longer bundles the obsolete single-device borrowing component', () => {
  assert.doesNotMatch(source, /const LegacyBorrowPage/);
  assert.doesNotMatch(source, /原借用人手机号后四位/);
  assert.doesNotMatch(source, /院系 \/ 实验室/);
});

test('unified portal exposes borrow and return navigation and preserves old device links', () => {
  assert.match(borrowPageSource, /借设备/);
  for (const p of [borrowPageSource, materialsSource]) {
    assert.match(p, /<PortalHeader/);
    assert.match(p, /<CatalogTools/);
    assert.match(p, /<CatalogCart/);
    assert.match(cartSource, /class="portal-cart__bar"/);
  }
  assert.ok(headerSource.includes('href="/borrow"') && headerSource.includes('href="/materials"'));
  assert.match(headerSource, /:aria-current=/);
  assert.doesNotMatch(materialsSource, /mm-sidebar|mm-hero|mm-art-sheet/);
  assert.match(adminSource, /<MaterialsPage[^>]*activeArea==='materials'/);
  assert.match(adminSource, /<UiIcon :name="area.icon"/);
  assert.match(borrowPageSource, /本浏览器的借用记录/);
  assert.match(borrowPageSource, /还设备/);
  assert.match(borrowPageSource, /new URLSearchParams\(window\.location\.search\)\.get\('id'\)/);
  assert.match(borrowPageSource, /history\.pushState/);
});

// 瀑布流使用显式响应式列，避免列高平衡把少量设备全部推到第一列。
test('portal waterfall distributes devices across responsive columns', () => {
  assert.match(source, /const waterfallColumnCount = Vue\.ref\(getWaterfallColumnCount\(\)\)/);
  assert.match(source, /const deviceColumns = Vue\.computed\(\(\) =>/);
  assert.ok(borrowPageSource.includes("const columnCount = listView.value ? 1 : waterfallColumnCount.value;"));
  assert.match(source, /columnIndex = index % columnCount/);
  assert.match(source, /class="portal-device-list__column"/);
  assert.match(source, /v-for="column in deviceColumns"/);

  assert.match(documentSource, /\.portal-device-list--waterfall\s*\{[^}]*display:\s*flex/s);
  assert.match(documentSource, /\.portal-device-list__column\s*\{[^}]*display:\s*flex/s);
  assert.doesNotMatch(documentSource, /\.portal-device-list--waterfall\s*\{[^}]*column-count:/s);
});

test('borrow page renders the public device image with a fallback', () => {
  assert.match(borrowPageSource, /device\.image/);
  assert.match(borrowPageSource, /portal-detail__media/);
  assert.match(borrowPageSource, /portal-image-placeholder/);
  assert.match(borrowPageSource, /markImageFailed/);
});

// PC 详情恢复普通文档流，返回时不做向上离场并恢复进入前的滚动位置。
test('desktop portal detail restores the original layout without an upward leave animation', () => {
  const desktopStyles = documentSource.slice(
    documentSource.indexOf('@media (min-width: 561px)'),
    documentSource.indexOf('@media (max-width: 700px)')
  );
  assert.match(borrowPageSource, /detailScrollY/);
  assert.match(borrowPageSource, /detailScrollY\.value = window\.scrollY/);
  assert.match(borrowPageSource, /window\.scrollTo\(\{ top: savedDetailScrollY/);
  assert.match(borrowPageSource, /!isMobileDetailLayout\(\)[\s\S]*window\.scrollTo\(\{ top: 0, behavior: 'auto' \}\)/);
  assert.match(desktopStyles, /\.portal-detail-view\s*\{[^}]*position:\s*static/s);
  assert.match(desktopStyles, /\.portal-device-list-view--covered\s*\{[^}]*display:\s*none/s);
  assert.match(borrowPageSource, /'portal-page--feed':\s*activeMode === 'borrow'\s*,/);
  assert.match(desktopStyles, /\.portal-detail-slide-leave-active\s*\{[^}]*transition:\s*none/s);
  assert.match(desktopStyles, /\.portal-detail-slide-leave-to\s*\{[^}]*transform:\s*none[^}]*opacity:\s*1/s);
  assert.doesNotMatch(documentSource, /portal-detail-slide-leave-to\s*\{[^}]*translateY\(-/);
});

test('image loading strategy prioritizes the scan page and lazy-loads admin lists', () => {
  assert.match(borrowPageSource, /loading="eager"/);
  assert.match(borrowPageSource, /fetchpriority="high"/);
  assert.match(source, /<img v-if="hasAdminImage\(dev\)"[^>]*loading="lazy"/);
  assert.match(source, /decoding="async"/);
});

test('images use a fixed-color blurred fade-in placeholder without shimmer', () => {
  assert.match(source, /hasAdminImage\(dev\)/);
  assert.match(source, /markAdminImageLoaded\(adminImageSource\(dev\)\)/);
  assert.match(documentSource, /--media:\s*#[a-f0-9]{6};/i);
  for (const target of ['portal-device-row__media', 'portal-detail__media', 'portal-return-card__media', 'device-card-img', 'portal-image-placeholder']) {
    assert.match(documentSource, new RegExp('\\.' + target + '\\s*\\{[^}]*background:\\s*var\\(--media\\)'));
  }
  assert.match(documentSource, /\.portal-media-image\s*\{[^}]*opacity:\s*0[^}]*transform:\s*none[^}]*transition:\s*opacity \.3s ease/s);
  assert.match(documentSource, /\.portal-media-image\.is-loaded\s*\{[^}]*opacity:\s*1/s);
  assert.match(documentSource, /\.device-card-img img\s*\{[^}]*opacity:\s*0[^}]*filter:\s*blur\(15px\)[^}]*transform:\s*scale\(1\.03\)[^}]*transition:\s*opacity \.3s ease, filter \.6s ease, transform \.6s ease/s);
  assert.doesNotMatch(documentSource, /image-shimmer|animation:\s*image-shimmer/);
});

test('available devices render as a responsive waterfall using optimized thumbnails', () => {
  assert.match(borrowPageSource, /portal-page--feed/);
  assert.match(borrowPageSource, /portal-device-list--waterfall/);
  assert.match(presentationSource, /item\.imageThumb \|\| item\.image/);
  assert.match(presentationSource, /aspectRatio: imageDisplayAspectRatio\(item\)/);
  assert.match(motionCardSource, /const imageSource = view\.imageSource/);
  assert.match(borrowPageSource, /handleCardImageLoad/);
  assert.match(borrowPageSource, /import \{ useDevicePresentation \} from ['"]\.\.\/composables\/use-device-presentation\.js['"]/);
  assert.match(borrowPageSource, /const devicePresentation = useDevicePresentation\(categories\)/);
  assert.match(borrowPageSource, /\.\.\.devicePresentation/);
  assert.match(motionCardSource, /props\.entry\.index < 2 \? 'eager' : 'lazy'/);

  assert.match(documentSource, /\.portal-device-list--waterfall\s*\{[^}]*display:\s*flex/s);
  assert.match(documentSource, /\.portal-device-list__column\s*\{[^}]*flex-direction:\s*column/s);
  assert.doesNotMatch(documentSource, /\.portal-device-list--waterfall\s*\{[^}]*column-count:/s);
  assert.doesNotMatch(documentSource, /break-inside:\s*avoid/);
});

test('available device cards apply the saved display aspect ratio and vertical position', () => {
  assert.match(presentationSource, /aspectRatio: imageDisplayAspectRatio\(item\)/);
  assert.match(presentationSource, /positionY: imageDisplayPositionY\(item\)/);
  assert.match(motionCardSource, /aspectRatio:\s*view\.aspectRatio/);
  assert.match(motionCardSource, /objectPosition:\s*'50% '\s*\+\s*view\.positionY\s*\+\s*'%'/);
});

test('catalog count follows each filter without remounting or animating the title', () => {
  assert.match(borrowPageSource, /:count="[^"]*filteredDevices\.length"/);
  assert.match(materialsSource, /:count="[^"]*filtered\.length"/);
  assert.match(catalogSource, /aria-live="polite"/);
  assert.ok(catalogSource.includes('{{ count }} {{ unit }}'));
  assert.doesNotMatch(catalogSource, /<transition/);
});

test('device detail applies the saved display ratio and vertical position', () => {
  assert.match(borrowPageSource, /<div class="portal-detail__media"[^>]*:style="detailMediaStyle\(device\)"/);
  assert.match(borrowPageSource, /detailImageAspectRatio\(device\)/);
  assert.match(presentationSource, /detailMediaStyle\(item\)/);

  assert.match(documentSource, /\.portal-detail__media\s*\{[^}]*width:\s*100%[^}]*display:\s*flex/s);
  assert.match(documentSource, /\.portal-detail__media\s*\{[^}]*justify-content:\s*center/s);
  assert.match(documentSource, /\.portal-detail__media--fixed\s*\{[^}]*aspect-ratio:\s*var\(--detail-media-aspect-ratio/s);
  assert.match(documentSource, /object-position:\s*50% var\(--detail-media-position-y, 50%\)/);
});

// Motion 详情容器仍必须保留完整卡片底框，避免图片和正文贴在页面背景上。
test('motion device detail keeps a visible card frame', () => {
  assert.match(borrowPageSource, /<MotionArticle[^>]*class="portal-detail"/);
  assert.match(documentSource, /\.portal-detail\s*\{[^}]*display:\s*block[^}]*background:\s*var\(--card\)[^}]*border:[^}]*border-radius:[^}]*box-shadow:/s);
  assert.match(documentSource, /\.portal-detail__body\s*\{[^}]*background:\s*var\(--card\)/s);
});

test('administrator UI exposes active-record edit and force-return actions', () => {
  assert.match(source, /editActiveRecord/);
  assert.match(source, /forceReturnRecord/);
  assert.match(source, /\/api\/records\/.*force-return/);
  assert.match(source, /待上线设备/);
});

test('offline confirmation happens before the optional reason prompt', () => {
  const toggleSource = adminSource.slice(
    adminSource.indexOf('async function toggleOperationalStatus'),
    adminSource.indexOf('async function generatePortalQR')
  );
  assert.ok(toggleSource.indexOf('confirm(`确定将') < toggleSource.indexOf('prompt('));
});

test('administrator device deletion asks before cascading borrowing records', () => {
  assert.match(source, /deleteRecords=true/);
  assert.match(source, /借用记录/);
  // 借出中的设备连下线都不允许，删除同样必须在归还后进行。
  assert.match(source, /设备正在借用中，请归还后再删除/);
  assert.match(source, /deleteDevice[\s\S]*?status === 'borrowed'/);
});

test('administrator manages operational status and the unified portal QR code', () => {
  assert.match(source, /operationalStatus/);
  assert.match(source, /offlineReason/);
  assert.match(source, /\/operational-status/);
  assert.match(source, /\/api\/qrcode\/portal/);
  assert.match(source, /统一二维码/);
});

// 批量下线使用设备选择、统一原因和管理员保护的整批接口。
test('administrator can select devices for atomic batch offline', () => {
  assert.match(source, /selectedDeviceIds/);
  assert.match(source, /toggleDeviceSelection/);
  assert.match(source, /batch-operational-status/);
  assert.match(source, /batchOfflineReason/);
  assert.match(source, /showBatchOffline/);
  assert.match(source, /openBatchOnline/);
  assert.match(source, /submitBatchOnline/);
  assert.match(source, /批量上线/);
  assert.match(source, /批量下线/);
  assert.match(source, /type="checkbox"/);
});

// 设备工具栏在窄屏与选择状态下保持单一操作上下文，避免按钮堆叠。
test('administrator device toolbar switches to a responsive selection context', () => {
  assert.match(source, /device-toolbar__normal/);
  assert.match(source, /device-toolbar__selection/);
  assert.match(source, /mobile-device-more/);
  assert.match(source, /clearDeviceSelection/);
  assert.match(source, /v-if="!selectedDeviceIds\.length"/);
  assert.match(source, /v-else class="device-toolbar__selection"/);
  assert.match(documentSource, /\.section-header--devices/);
  assert.match(documentSource, /\.device-toolbar__mobile-actions/);
  assert.match(documentSource, /\.mobile-device-more/);
  assert.match(documentSource, /\.section-header--devices \.section-title\s*\{[^}]*white-space:\s*nowrap/s);
});

// 批量分类在桌面端直接显示，移动端保留分类并把状态操作收进选择菜单。
test('administrator batch categorization fits desktop and mobile selection toolbars', () => {
  assert.match(source, /\/api\/devices\/batch-category/);
  assert.match(source, /showBatchCategory/);
  assert.match(source, /batchCategoryId/);
  assert.match(source, /openBatchCategory/);
  assert.match(source, /submitBatchCategory/);
  assert.match(source, /devices_batch_categorized/);
  assert.match(source, /device-toolbar__category/);
  assert.match(source, /device-toolbar__desktop-status-actions/);
  assert.match(source, /device-toolbar__mobile-batch-more/);
  assert.match(documentSource, /\.device-toolbar__mobile-batch-more/);
  assert.match(documentSource, /\.device-toolbar__desktop-label/);
  assert.match(documentSource, /\.device-toolbar__mobile-label/);
});

test('administrator can generate a printable QR code for each individual device', () => {
  assert.match(source, /generateDeviceQR/);
  assert.match(source, /设备二维码/);
  assert.match(source, /\/api\/devices\/.*\/qrcode/);
});

test('frontend source and document use UTF-8 Chinese text without replacement characters', () => {
  assert.match(documentSource, /<meta charset="UTF-8">/i);
  assert.match(documentSource, /设备管理系统/);
  assert.doesNotMatch(documentSource, /�/);
  assert.doesNotMatch(source, /�/);
});

test('cards use semantic article element with portal-device-row class', () => {
  assert.match(motionCardSource, /<article/);
  assert.match(motionCardSource, /'portal-device-row'/);
  assert.doesNotMatch(borrowPageSource, /class="portal-device-button"/);
});

test('waterfall cards end after device metadata without a hidden action spacer', () => {
  assert.doesNotMatch(borrowPageSource, /portal-device-row__action/);

  assert.doesNotMatch(documentSource, /portal-device-row__action/);
});

test('portal includes search input and category chips', () => {
  assert.match(catalogSource, /portal-search/);
  assert.match(catalogSource, /portal-chip/);
  assert.match(catalogSource, /aria-label="列表视图"/);
  assert.match(catalogSource, /aria-label="图片视图"/);
});

test('portal uses filteredDevices computed property', () => {
  assert.match(borrowPageSource, /filteredDevices/);
});

// 移动端详情覆盖列表但不锁根页面，返回时直接使用未曾改变的原滚动位置。
test('mobile device detail keeps native document scroll untouched behind a fixed detail layer', () => {
  const openDeviceSource = borrowPageSource.slice(
    borrowPageSource.indexOf('function openDevice'),
    borrowPageSource.indexOf('function closeDevice')
  );
  const closeDeviceSource = borrowPageSource.slice(
    borrowPageSource.indexOf('function closeDevice'),
    borrowPageSource.indexOf('function finishCloseDevice')
  );
  const finishCloseDeviceSource = borrowPageSource.slice(
    borrowPageSource.indexOf('function finishCloseDevice'),
    borrowPageSource.indexOf('function switchMode')
  );

  assert.match(borrowPageSource, /transition name="portal-detail-slide"/);
  assert.doesNotMatch(borrowPageSource, /<transition name="portal-detail-slide"[^>]*mode="out-in"/);
  assert.match(borrowPageSource, /portal-device-list-view/);
  assert.match(borrowPageSource, /portal-detail-view/);
  assert.doesNotMatch(borrowPageSource, /listScrollY|restoreListScroll|setDetailOpenState/);
  assert.doesNotMatch(closeDeviceSource, /window\.scrollTo/);
  assert.match(finishCloseDeviceSource, /savedDetailScrollY !== null && !isMobileDetailLayout\(\)[\s\S]*window\.scrollTo/);
  assert.match(openDeviceSource, /history\.pushState\(\{\s*portalDeviceId:\s*deviceId[\s\S]*\}/);
  assert.match(closeDeviceSource, /history\.state\?\.portalDeviceId\s*===\s*selectedDeviceId\.value[\s\S]*history\.back\(\)/);
  assert.match(closeDeviceSource, /history\.replaceState\(\{\},\s*'',\s*'\/borrow'\)/);
  assert.match(borrowPageSource, /<transition name="portal-detail-slide" :css="isMobileDetailLayout\(\)" @after-leave="finishCloseDevice">/);
  assert.doesNotMatch(closeDeviceSource, /device\.value\s*=\s*null/);
  assert.match(finishCloseDeviceSource, /focus\(\{\s*preventScroll:\s*true\s*\}\)/);
  assert.doesNotMatch(finishCloseDeviceSource, /setDetailOpenState/);
  assert.doesNotMatch(closeDeviceSource, /loadAvailableDevices\(\)/);
  assert.match(documentSource, /@media \(max-width: 560px\)[\s\S]*?\.portal-detail-view\s*\{[^}]*position:\s*fixed[^}]*overflow-y:\s*auto/s);
  // 只检查根元素选择器，避免把文档标签到普通组件 overflow 之间的文本误判为根滚动锁。
  assert.doesNotMatch(documentSource, /portal-detail-open|(?:^|\})\s*(?:html|body)(?:\s*,\s*(?:html|body))*\s*\{[^}]*overflow:\s*hidden/ms);
  assert.match(documentSource, /\.portal-page--detail \.modal-overlay\s*\{[^}]*z-index:\s*200/s);
  assert.match(documentSource, /@media \(max-width: 560px\)[\s\S]*?\.portal-detail-slide-enter-active\s*\{\s*transition:\s*transform \.18s ease-out;\s*\}/s);
  assert.match(documentSource, /@media \(max-width: 560px\)[\s\S]*?\.portal-detail-slide-leave-active\s*\{\s*transition:\s*none;\s*\}/s);
  assert.match(documentSource, /@media \(max-width: 560px\)[\s\S]*?\.portal-detail-slide-enter-from\s*\{[^}]*opacity:\s*1/s);
  assert.match(documentSource, /@media \(max-width: 560px\)[\s\S]*?\.portal-detail-slide-leave-to\s*\{[^}]*transform:\s*none[^}]*opacity:\s*1/s);
});

test('portal category chips are text only', () => {
  assert.ok(catalogSource.includes('v-for="item in categories"'));
  assert.ok(catalogSource.includes('>{{ item.name }}</button>'));
  assert.doesNotMatch(catalogSource, /portal-chip__icon/);
  assert.doesNotMatch(catalogSource, /categoryIcon\(cat\.icon\)/);
});

test('admin image upload keeps the original aspect ratio without a cropper flow', () => {
  assert.match(source, /pendingImageFile/);
  assert.match(source, /URL\.createObjectURL\(file\)/);
  assert.match(source, /formData\.append\('image', pendingImageFile/);
  assert.doesNotMatch(source, /Cropper|cropImage|showCropModal|confirmCrop|setCropRatio/);
  assert.doesNotMatch(source, /裁剪图片|确认裁剪/);
  assert.match(documentSource, /\.image-crop-editor\s*\{/);
  assert.doesNotMatch(documentSource, /cropper-shell|cropper-image/);
});

test('administrator device categories are required and detail images fill the container width naturally', () => {
  assert.match(source, /<label>设备分类 <span class="required">\*<\/span><\/label>/);
  assert.match(source, /alert\('请选择设备分类'\)/);
  assert.match(source, /formData\.append\('category', editingDevice\.category\)/);

  assert.match(documentSource, /\.portal-detail__media img\s*\{[^}]*width:\s*100%[^}]*height:\s*auto/s);
  assert.doesNotMatch(documentSource, /\.portal-detail__media img\s*\{[^}]*max-height:/s);
});

test('administrator image preview exposes a drag-only crop height handle', () => {
  assert.match(source, /class="image-crop-editor"/);
  assert.match(source, /H: \{\{ cropDisplayHeight \}\}px/);
  assert.match(source, /class="image-crop-editor__handle"/);
  assert.match(source, /@pointerdown\.stop\.prevent="startCropMove"/);
  assert.match(source, /startCropMove/);
  assert.match(source, /startCropResize/);
  assert.match(source, /moveCropResize/);
  assert.match(source, /imageDisplayHeight/);
  assert.match(source, /imageDisplayPositionY/);
  assert.match(source, /imageDisplayAspectRatio/);
  assert.match(source, /cropDisplayPositionY/);
  assert.doesNotMatch(source, /type="number"[^>]*imageDisplayHeight/);

  assert.match(documentSource, /\.image-crop-editor__shade/);
  assert.match(documentSource, /\.image-crop-editor__selection[^}]*cursor:\s*grab/s);
  assert.match(documentSource, /\.image-crop-editor__handle[^}]*cursor:\s*ns-resize/s);
  assert.match(documentSource, /object-position:\s*50% var\(--detail-media-position-y, 50%\)/);
});

test('administrator categories render a compact drag-sort list including cat-other', () => {
  assert.match(source, /class="category-sort-item"/);
  assert.match(source, /transition-group v-else name="category-sort"/);
  assert.match(source, /draggable="true"/);
  assert.match(source, /startCategoryDrag/);
  assert.match(source, /dragOverCategory/);
  assert.match(source, /dropCategory/);
  assert.match(source, /\/api\/categories\/reorder/);
  assert.match(source, /cat\.id !== 'cat-other'/);
  assert.doesNotMatch(source, /newCategoryIcon|newCategorySort|categoryIconEmoji/);
});

test('collapsing admin navigation releases its column and narrow screens get a menu button', () => {
  assert.match(adminSource, /'admin-shell--compact': adminNavigationCollapsed/);
  assert.match(adminSource, /class="admin-menu__item"[^>]*:aria-label="item\.label"/);
  assert.match(documentSource, /\.admin-shell--compact\s*\{[^}]*grid-template-columns:\s*68px minmax\(0, 1fr\)/);
  assert.match(documentSource, /@media \(max-width: 940px\)[\s\S]*?\.admin-sidebar\s*\{\s*display: none;[\s\S]*?\.admin-mobile-menu-button\s*\{\s*display: inline-grid/);
  assert.match(documentSource, /\.tab-badge\s*\{[^}]*flex:\s*none/s);
  assert.doesNotMatch(documentSource, /\.tab-btn\b|\.hero-bg-pattern\b/);
});

// 管理端设备视图切换契约：卡片与紧凑列表共用设备操作，并记住管理员选择。
test('administrator can switch between persistent card and list device views', () => {
  assert.match(source, /class="device-view-toggle"/);
  assert.match(source, /setDeviceViewMode\('card'\)/);
  assert.match(source, /setDeviceViewMode\('list'\)/);
  assert.match(source, /deviceViewMode === 'list'/);
  assert.match(source, /localStorage\.getItem\('adminDeviceViewMode'\)/);
  assert.match(source, /localStorage\.setItem\('adminDeviceViewMode', mode\)/);
  assert.match(documentSource, /\.device-grid--list\s*\{/);
  assert.match(documentSource, /\.device-view-toggle\s*\{/);
});

// 列表模式布局契约：文字可收缩，操作区不会把设备内容推出视口。
test('administrator list device rows constrain media and action columns', () => {
  assert.match(documentSource, /\.device-grid--list \.device-card-body\s*\{[^}]*min-width:\s*0/s);
  assert.match(documentSource, /\.device-grid--list \.device-card-actions\s*\{[^}]*min-width:\s*0/s);
  assert.match(documentSource, /\.device-grid--list \.device-card-img\s*\{[^}]*width:\s*88px/s);
  assert.match(documentSource, /\.device-grid--list \.device-card-actions\s*\{[^}]*flex-wrap:\s*wrap/s);
});

// 列表缩略图与信息区使用固定方形比例和统一行高，避免字段数量造成留白不齐。
test('administrator list device rows keep square thumbnails and aligned content heights', () => {
  assert.match(documentSource, /\.device-grid--list \.device-card\s*\{[^}]*grid-template-rows:\s*minmax\(112px, auto\) auto/s);
  assert.match(documentSource, /\.device-grid--list \.device-card-img\s*\{[^}]*aspect-ratio:\s*1\s*\/\s*1[^}]*align-self:\s*center/s);
  assert.match(documentSource, /@media \(max-width:\s*700px\)[\s\S]*?\.device-grid--list \.device-card\s*\{[^}]*grid-template-rows:\s*minmax\(96px, auto\) auto/s);
});

// 管理端统计面板契约：独立 Tab 加载受保护的聚合接口并提供三个时间范围。
test('administrator dashboard exposes borrowing statistics with range controls', () => {
  assert.match(source, /\{ key: 'statistics', label: '借用统计'/);
  assert.match(source, /activeTab === 'statistics'/);
  assert.match(source, /const range = statisticsRange\.value/);
  assert.match(source, /apiCall\('GET', '\/api\/statistics\/borrowing\?range=' \+ range\)/);
  assert.match(source, /setStatisticsRange\('7d'\)/);
  assert.match(source, /setStatisticsRange\('30d'\)/);
  assert.match(source, /setStatisticsRange\('all'\)/);
  assert.match(source, /statisticsDisplay\.summary\.borrowCount/);
  assert.match(source, /statistics\.popularDevices/);
  assert.match(source, /statistics\.trend/);
  assert.match(documentSource, /\.statistics-summary\s*\{/);
  assert.match(documentSource, /\.statistics-trend\s*\{/);
});

// 管理端统计动效契约：三个范围统一入场，密集日期可横向浏览且数值贴近柱顶。
test('administrator statistics animate data changes without replacing the panel', () => {
  assert.match(source, /statisticsLoading\s*&&\s*!statisticsReady/);
  assert.match(source, /statistics-panel/);
  assert.match(source, /statisticsDisplay\.summary\.borrowCount/);
  assert.match(source, /<transition name="portal-count" mode="out-in"><strong :key="statisticsDisplay\.summary\.borrowCount">/);
  assert.match(source, /function updateStatisticsSummary\(summary\)/);
  assert.doesNotMatch(source, /function animateStatisticsSummary\(summary\)/);
  assert.match(source, /trendBarHeight\(point\.borrowCount\)/);
  assert.match(source, /statisticsTrendAnimationKey/);
  assert.match(source, /:key="statisticsTrendAnimationKey" class="statistics-trend"/);
  assert.match(source, /statisticsTrendAnimationKey\.value \+= 1/);
  assert.match(source, /const requestId = \+\+statisticsRequestId/);
  assert.match(source, /if \(requestId !== statisticsRequestId\) return/);
  assert.match(source, /'--trend-height'\s*:\s*trendBarHeight\(point\.borrowCount\)/);
  assert.match(documentSource, /\.statistics-panel--updating\s*\{[^}]*opacity:\s*\.88/s);
  assert.match(documentSource, /\.statistics-range__button\s*\{[^}]*transition:[^}]*\.12s/s);
  assert.match(source, /'--trend-count'\s*:\s*statistics\.trend\.length/);
  assert.match(documentSource, /\.statistics-trend\s*\{[^}]*column-gap:\s*8px/s);
  assert.match(documentSource, /\.statistics-trend\s*\{[^}]*overflow-y:\s*hidden/s);
  assert.match(documentSource, /\.statistics-trend\s*\{[^}]*scrollbar-width:\s*thin/s);
  assert.match(documentSource, /\.statistics-trend--dense\s*\{[^}]*grid-template-columns:\s*repeat\(var\(--trend-count,\s*1\),\s*44px\)/s);
  assert.match(documentSource, /\.statistics-trend__bar\s*\{[^}]*width:\s*min\(100%,\s*32px\)/s);
  assert.match(documentSource, /\.statistics-trend__value\s*\{[^}]*margin-bottom:\s*4px/s);
  assert.match(documentSource, /\.statistics-trend__bar\s*\{[^}]*height:\s*var\(--trend-height,\s*2px\)/s);
  assert.match(documentSource, /\.statistics-section__header h3\s*\{[^}]*font-family:\s*var\(--sans\)/s);
  assert.match(documentSource, /\.statistics-trend__bar--animated\s*\{[^}]*animation:\s*statistics-bar-rise\s*\.22s/s);
  assert.match(documentSource, /@keyframes statistics-bar-rise\s*\{[\s\S]*?from\s*\{\s*height:\s*2px;?\s*\}[\s\S]*?to\s*\{\s*height:\s*var\(--trend-height,\s*2px\)/);
  assert.match(documentSource, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.statistics-trend__bar[^}]*transition:\s*none/s);
});

// 管理端操作日志契约：独立 Tab 加载受保护日志，并按四类动作进行本地筛选。
test('administrator dashboard exposes filterable operation logs', () => {
  assert.match(source, /\{ key: 'operation-logs', label: '操作日志'/);
  assert.match(source, /activeTab === 'operation-logs'/);
  assert.match(source, /apiCall\('GET', '\/api\/operation-logs'\)/);
  assert.match(source, /operationLogFilter/);
  assert.match(source, /filteredOperationLogs/);
  assert.match(source, /device_created/);
  assert.match(source, /device_updated/);
  assert.match(source, /device_offlined/);
  assert.match(source, /admin_returned/);
  assert.match(documentSource, /\.operation-log-list\s*\{/);
  assert.match(documentSource, /\.operation-log-item\s*\{/);
});

// 管理端邮件通知设置契约：SMTP 凭据只作为密码输入提交，不在页面回显。
test('administrator can configure encrypted SMTP notifications and event rules', () => {
  assert.match(source, /email-notifications/);
  assert.match(source, /\/api\/admin\/email-settings/);
  assert.match(source, /\/api\/admin\/email-settings\/test/);
  assert.match(source, /emailSettings\.notifyBorrow/);
  assert.match(source, /emailSettings\.notifyReturn/);
  assert.match(source, /emailSettings\.notifyAdminReturn/);
  assert.match(source, /type="password"[^>]*autocomplete="new-password"/);
  assert.match(source, /secretConfigured/);
  assert.match(source, /emailSettings\.templates\[emailPreviewEvent\.value\]/);
  assert.match(source, /templates\[emailPreviewEvent\]\.subject/);
  assert.match(source, /templates\[emailPreviewEvent\]\.body/);
  assert.match(source, /设备借出：\{\{deviceName\}\}/);
  assert.match(source, /用户归还：\{\{deviceName\}\}/);
  assert.match(source, /管理员归还：\{\{deviceName\}\}/);
  assert.match(source, /templates:\s*\{\s*borrow:/);
  assert.ok(source.includes("'借用明细：', '{{recordList}}'"));
  assert.ok(source.includes("'归还明细：', '{{recordList}}'"));
  assert.ok(source.includes("'归还备注：{{returnNotes}}'"));
  assert.match(source, /maskSensitiveData/);
  assert.match(source, /emailTemplateFields/);
  assert.match(source, /borrowerPhoneMasked/);
  assert.match(source, /insertEmailVariable/);
  assert.match(source, /emailTemplatePreview/);
  assert.match(adminSource, /return \{\s*isLoggedIn,[\s\S]*?emailTemplateLabel,/);
  assert.match(source, /previewEvent/);
  assert.match(source, /发送当前模板测试邮件/);
  assert.match(documentSource, /\.email-settings-layout\s*\{/);
  assert.match(documentSource, /\.email-template-editor-grid\s*\{/);
  assert.match(documentSource, /\.email-variable-button\s*\{/);
  assert.match(documentSource, /\.email-template-preview\s*\{/);
  assert.match(documentSource, /\.email-settings-message--error\s*\{/);
});

// 管理员分级前端契约：登录身份和功能管理入口必须由服务端返回的角色驱动。
test('administrator UI supports username login, role-aware management, and password changes', () => {
  assert.match(source, /username/);
  assert.match(source, /\/api\/admin\/users/);
  assert.match(source, /super_admin/);
  assert.match(source, /admin-management/);
  assert.match(source, /permissions/);
  assert.match(source, /\/api\/admin\/password/);
  assert.match(source, /原密码/);
  assert.match(source, /确认新密码/);
  assert.match(source, /删除管理员/);
});

// 管理员数据加载契约：没有对应权限时不应请求受保护的日志和邮件接口。
test('administrator data loading gates protected requests by permission', () => {
  assert.match(source, /hasAdminPermission\('operation-logs'\)\s*\?/);
  assert.match(source, /hasAdminPermission\('email-settings'\)\s*\?/);
});

test('administrator navigation groups management areas and supports a mobile drawer', () => {
  assert.match(source, /admin-sidebar/);
  assert.match(source, /运营管理/);
  assert.match(source, /配置管理/);
  assert.match(source, /数据分析/);
  assert.match(source, /系统设置/);
  assert.match(source, /admin-drawer/);
  assert.match(source, /toggleAdminNavigation/);
  assert.equal(adminSource.match(/<AdminMenu\s/g)?.length, 2);
  assert.doesNotMatch(source, /class="tab-bar"/);
});

test('administrator desktop device toolbar keeps data tools and QR action visible', () => {
  const desktopToolbar = source.match(/<div class="device-toolbar__desktop-actions">([\s\S]*?)<\/div>/)?.[1] || '';
  assert.match(desktopToolbar, />下载模板</);
  assert.match(desktopToolbar, />导入设备</);
  assert.match(desktopToolbar, />导出设备</);
  assert.match(desktopToolbar, /device-toolbar__separator/);
  assert.match(desktopToolbar, />统一二维码</);
  assert.match(desktopToolbar, /\+ 添加设备/);
  assert.doesNotMatch(desktopToolbar, /更多设备操作/);
  assert.match(source, /class="mobile-device-more"/);
});

// 管理端短内容页面仍将页脚推到页面底部，长内容不改变自然滚动。
test('administrator footer stays at the bottom for short content', () => {
  assert.match(documentSource, /\.admin-layout\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*flex:\s*1/s);
  assert.match(documentSource, /\.admin-shell\s*\{[^}]*flex:\s*1/s);
  assert.match(documentSource, /\.admin-main\s*\{[^}]*min-height:\s*0/s);
  assert.match(documentSource, /\.page-footer\s*\{[^}]*margin-top:\s*auto;/s);
  assert.match(source, /<div v-else class="admin-layout">[\s\S]*<SiteFooter class="admin-footer"/);
});

// 侧栏数字徽标使用弹性布局，确保数字在徽标内部水平、垂直居中。
test('administrator sidebar count badges center their numbers', () => {
  assert.match(documentSource, /\.admin-menu__item \.tab-badge\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;[^}]*line-height:\s*1;/s);
});

// 收起侧栏的箭头和菜单图标使用固定几何盒居中，避免字体基线和窄栏列宽造成视觉偏移。
test('collapsed administrator sidebar centers its arrow and menu icons', () => {
  assert.match(source, /class="admin-sidebar__chevron"/);
  assert.match(documentSource, /\.admin-sidebar__collapse\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;[^}]*font-size:\s*0;[^}]*line-height:\s*0;/s);
  assert.match(documentSource, /\.admin-sidebar__chevron\s*\{[^}]*width:\s*9px;[^}]*height:\s*9px;[^}]*display:\s*block;[^}]*border-left:[^}]*border-bottom:[^}]*transform:\s*rotate\(45deg\)/s);
  assert.match(documentSource, /\.admin-sidebar--collapsed \.admin-menu__item\s*\{[^}]*min-height:\s*42px;[^}]*padding:\s*0;/s);
  assert.match(documentSource, /\.admin-sidebar--collapsed \.admin-menu__icon\s*\{[^}]*width:\s*42px;[^}]*height:\s*42px;[^}]*flex:\s*0 0 42px;[^}]*display:\s*grid;[^}]*place-items:\s*center;/s);
});

// 低频统计与日志入口排在分类管理之后，并复用本地线性图标。
test('administrator places low-frequency tabs after categories with matching icons', () => {
  assert.match(source, /\{ key: 'categories', label: '分类管理', icon: 'tag'[^}]*\},\s*\{ key: 'statistics', label: '借用统计', icon: 'chart'[^}]*\},\s*\{ key: 'operation-logs', label: '操作日志', icon: 'history'[^}]*\}/s);
});

// 批量导入导出统一使用真实 XLSX、多列中文表头和提交前预览。
test('administrator device batch import and export uses an XLSX preview workflow', () => {
  assert.match(source, /loadExcelJS/);
  assert.match(source, /import\('exceljs'\)/);
  assert.match(source, /设备名称[\s\S]*设备型号[\s\S]*设备分类[\s\S]*存放位置[\s\S]*设备说明/);
  assert.match(source, /accept="\.xlsx"/);
  assert.match(source, /downloadDeviceImportTemplate/);
  // 模板内置当前分类清单，并把分类列配置为可直接选择的 Excel 下拉框。
  assert.match(source, /addWorksheet\('分类选项'\)/);
  assert.match(source, /dataValidation\s*=\s*\{/);
  assert.match(source, /type:\s*'list'/);
  assert.match(source, /'分类选项'!\$A\$2:/);
  assert.match(source, /handleDeviceImportFile/);
  assert.match(source, /deviceImportPreview/);
  assert.match(source, /\/api\/devices\/batch-import/);
  assert.match(source, /exportDevices/);
  assert.match(source, />下载模板</);
  assert.match(source, />导入设备</);
  assert.match(source, />导出设备</);
});

test('portal uses native type with one local answer-only font face', () => {
  assert.doesNotMatch(documentSource, /noto-sans-sc|Noto Sans SC/);
  assert.match(documentSource, /--sans: system-ui,[^;]*PingFang SC[^;]*Microsoft YaHei/);
  assert.equal((documentSource.match(/@font-face/g) || []).length, 1);
  assert.match(documentSource, /font-family: 'AnswerBookFont';[^}]*font-display: swap;/);
  assert.doesNotMatch(documentSource, /fonts\.googleapis\.com/);
  assert.doesNotMatch(documentSource, /fonts\.gstatic\.com/);
});

test('document includes prefers-reduced-motion override', () => {
  assert.match(documentSource, /@media \(prefers-reduced-motion: reduce\)/);
});

// 两个公共目录不得加载全局粒子效果和闲置动画脚本。
test('catalog pages have no click particles or animation script requests', () => {
  assert.doesNotMatch(source + materialsSource + documentSource, /fireworks|anime\.min\.js/i);
  for (const file of ['public/js/fireworks.js','public/js/anime.min.js','frontend/src/services/borrow-fireworks.js']) {
    assert.equal(fs.existsSync(path.resolve(__dirname, '..', file)), false);
  }
});

test('sticky tabs have a solid background and leave the admin navigation independent', () => {
  assert.ok(documentSource.includes('.portal-tabs { position: sticky;'));
  assert.match(documentSource, /\.portal-tabs\s*\{[^}]*background:\s*var\(--card\)/);
  assert.match(documentSource, /\.admin-nav\s*\{[^}]*backdrop-filter:\s*blur\(/s);
});

// 管理端与用户端顶部入口都使用宽版容器，内容区仍保留可读宽度。
test('admin AppBar and user portal tabs use stable full-width containers', () => {
  assert.match(documentSource, /\.admin-page\s*\{[^}]*overflow-x:\s*(?:clip|hidden)/s);
  assert.match(documentSource, /\.admin-nav\s*\{[^}]*width:\s*calc\(100%\s*\+\s*36px\)[^}]*margin-inline:\s*-18px[^}]*padding:\s*18px/s);
  assert.match(documentSource, /@media\s*\(max-width:\s*700px\)[\s\S]*?\.admin-nav\s*\{[^}]*width:\s*calc\(100%\s*\+\s*24px\)[^}]*margin-inline:\s*-12px[^}]*padding:\s*12px/s);
  assert.ok(documentSource.includes('max-width: var(--page-width)'));
  assert.match(documentSource, /\.portal-page:not\(\.portal-page--feed\)\s+\.portal-main\s*\{[^}]*max-width:\s*720px[^}]*margin-inline:\s*auto/s);
  assert.match(documentSource, /\.portal-tabs\s*\{[^}]*width:\s*100%/);
  assert.ok(documentSource.includes('.portal-header__inner, .portal-tabs__inner, .portal-main'));
});

// 根页面始终预留滚动条槽位，避免在不同高度的管理页面之间切换时横向跳动。
test('root page reserves a stable scrollbar gutter', () => {
  assert.match(documentSource, /html\s*\{[^}]*scrollbar-gutter:\s*stable/s);
});

// 约束图片选区使用独立玻璃层，不直接模糊正在编辑的原图。
test('image editor exposes a glass overlay without blurring the source image', () => {
  assert.match(documentSource, /\.image-crop-editor__glass\s*\{[^}]*backdrop-filter:\s*blur\(/s);
  assert.match(documentSource, /\.image-crop-editor__glass\s*\{[^}]*background:\s*rgba\(/s);
  assert.doesNotMatch(documentSource, /\.image-crop-editor__image\s*\{[^}]*filter:\s*blur\(/s);
});

test('portal tabs do not render a sliding blue indicator line', () => {
  assert.doesNotMatch(source, /portal-tab__indicator/);
  assert.doesNotMatch(documentSource, /portal-tab__indicator/);
});

test('old portal-subtitle is removed from the document', () => {
  assert.doesNotMatch(documentSource, /portal-subtitle/);
});

// 保留主要操作的可见反馈，移除装饰性动画。
test('borrow portal provides non-blocking equipment interaction feedback', () => {
  assert.match(borrowPageSource, /class="portal-feedback"/);
  assert.match(borrowPageSource, /actionFeedback/);
  assert.match(borrowPageSource, /showActionFeedback/);
  assert.match(borrowPageSource, /<transition-group[^>]*name="portal-return"/);

  assert.match(documentSource, /\.portal-device-row--selected\s*\{/);
  assert.match(documentSource, /\.portal-feedback\s*\{/);
  assert.match(documentSource, /\.portal-return-move/);
});

// 新增反馈计时器必须在用户端组件卸载时清理，且减少动态效果时不保留新增动画。
test('borrow portal cleans up feedback timers and disables new motion when requested', () => {
  assert.match(borrowPageSource, /feedbackTimerId/);
  assert.match(borrowPageSource, /window\.clearTimeout\(feedbackTimerId\)/);
  assert.match(borrowPageSource, /Vue\.onBeforeUnmount\([\s\S]*?clearActionFeedback/);

  assert.match(documentSource, /prefers-reduced-motion:\s*reduce[\s\S]*?\.portal-feedback/);
  assert.doesNotMatch(documentSource, /portal-device-row__scan|portal-detail__scan|@keyframes\s+(?:card-scan|detail-scan)/);
});

// 检查直接使用的 motion 组件与成员调用，允许导入共用的 catalog-motion.js 指令。
test('borrow portal limits motion to contextual transitions and feedback', () => {
  assert.match(source, /from ['"]motion-v['"]/);
  assert.match(borrowPageSource, /<MotionArticle/);
  assert.doesNotMatch(motionConfigSource, /whileInView|spring/);
  assert.match(borrowPageSource, /components:\s*\{\s*\.\.\.borrowMotionComponents/);
  assert.doesNotMatch(borrowPageSource, /<\/?motion\./);
  assert.match(borrowPageSource, /<AnimatePresence(?:\s[^>]*)?>/);
  assert.match(borrowPageSource, /useReducedMotion/);
  assert.doesNotMatch(adminSource, /(?:^|[^\w-])motion\./);
  for (const [page, field] of [[adminSource, 'statisticsRange'], [catalogSource, 'list']]) {
    assert.ok(page.includes('v-glide.drag="' + field + '"'));
    assert.match(page, /class="choice-mark" aria-hidden="true"/);
    assert.match(page, /:aria-pressed=/);
  }
});

// 管理端 Tab 与弹窗应使用可进出场的 Vue 动效，并复用减少动态效果状态。
test('administrator uses transition wrappers for tabs and modal surfaces', () => {
  assert.match(adminSource, /<transition[^>]+name="admin-tab"/);
  assert.match(adminSource, /<transition[^>]+name="admin-modal"/);
  assert.match(adminSource, /prefersReducedMotion/);
  assert.match(documentSource, /\.admin-tab-(?:enter|leave)/);
  assert.match(documentSource, /\.admin-modal-(?:enter|leave)/);
});

// 管理端移动导航和设备编辑层应有独立进出场过渡。
test('administrator drawer and device editor use transition wrappers', () => {
  assert.match(adminSource, /<transition[^>]+name="admin-drawer"/);
  assert.match(adminSource, /<transition[^>]+name="admin-device-modal"/);
  assert.match(documentSource, /\.admin-drawer-enter/);
  assert.match(documentSource, /\.admin-device-modal-enter/);
});

test('catalog cards and primary buttons stay still on scroll, hover and press', () => {
  assert.doesNotMatch(borrowPageSource, /<MotionButton|:whileHover|:whilePress/);
  assert.ok(borrowPageSource.includes('class="btn btn--primary btn--full btn--lg" @click="showBorrowForm = true"'));
  assert.match(borrowPageSource, /<MotionDeviceCard[\s\S]*:entry="entry"/);
  assert.ok(borrowPageSource.includes(':in-cart="isInCart(entry.item.id)"'));
  assert.ok(borrowPageSource.includes(':presentation="getDeviceCardPresentation(entry.item)"'));
  assert.match(motionCardSource, /DeviceCardPresentation/);
  assert.doesNotMatch(motionCardSource, /IntersectionObserver|whileHover|whilePress|motion\.article/);
});

// 用户反馈契约：顶部不重复展示列表数量，筛选结果数量仍保留在列表标题旁。
test('borrow portal avoids duplicating the filtered device count in the header', () => {
  assert.doesNotMatch(borrowPageSource, /class="portal-signal"/);
  assert.match(catalogSource, /class="portal-count"/);
  assert.doesNotMatch(headerSource, /portal-count/);
});

// 批量借用契约：多台设备共用一份借用信息，一次提交；清单与浮层样式存在。
test('portal supports batch borrowing with a shared borrow cart', () => {
  assert.match(borrowPageSource, /\/api\/records\/borrow-batch/);
  assert.match(borrowPageSource, /borrowCart/);
  assert.match(borrowPageSource, /加入借用/);
  assert.match(borrowPageSource, /统一填写信息并借用/);
  assert.match(borrowCartSource, /MAX_BATCH_BORROW\s*=\s*10/);
  assert.match(borrowPageSource, /const borrowCartState = useBorrowCart\(\)/);

  // setup 的 return 必须暴露批量借用状态与函数，否则模板渲染报错导致白屏。
  const setupReturn = borrowPageSource.slice(borrowPageSource.indexOf('return {'));
  assert.match(setupReturn, /\bMAX_BATCH_BORROW, borrowCart, showBorrowCart, showBatchBorrowForm, isInCart, toggleCartDevice, clearBorrowCart, openBatchBorrowForm, doBatchBorrow\b/);

  assert.match(documentSource, /\.portal-cart\s*\{/);
  assert.match(documentSource, /\.portal-device-row__cart\s*\{/);
  assert.match(documentSource, /\.portal-batch-chip\s*\{/);
});

test('batch borrow submits a snapshot and retains unsuccessful selections and edited form data', () => {
  const batchSource = borrowPageSource.slice(
    borrowPageSource.indexOf('async function doBatchBorrow()'),
    borrowPageSource.indexOf('async function doBorrow()')
  );
  assert.match(batchSource, /if \(submitting\.value \|\| !borrowCart\.length\) return/);
  assert.match(batchSource, /snapshotBorrowCart\(\)\.map/);
  assert.match(batchSource, /deviceIds: submittedDeviceIds/);
  assert.match(batchSource, /if \(res\.success\)\s*\{[\s\S]*?settleBatchBorrow\(submittedDeviceIds, borrowedDeviceIds\)/);
  assert.match(batchSource, /const submittedForm = \{ \.\.\.form \}/);
  assert.match(batchSource, /form\[field\] === submittedForm\[field\]/);
  assert.match(batchSource, /if \(!borrowCart\.length && formUnchanged\) resetBorrowForm\(\)/);
  assert.doesNotMatch(batchSource, /clearBorrowCart\(\)/);
});

// 用户批量归还契约：勾选多台 + 统一备注一次归还，并保留单台各自备注归还。
test('portal return page supports batch return with a shared note', () => {
  assert.match(borrowPageSource, /\/api\/records\/return-batch/);
  assert.match(borrowPageSource, /returnSelected/);
  assert.match(borrowPageSource, /batchReturnNotes/);
  assert.match(borrowPageSource, /批量归还所选/);
  assert.match(borrowPageSource, /doBatchReturn/);
  assert.match(borrowPageSource, /toggleSelectAllReturns/);
  // 勾选进批量的设备：单台归还备注与确认归还按钮置灰，避免数量与状态冲突。
  assert.match(borrowPageSource, /:disabled="!!returnSelected\[record\.recordId\]"/);
  assert.match(borrowPageSource, /已加入批量归还/);

  assert.match(documentSource, /\.portal-return-batch\s*\{/);
  assert.match(documentSource, /\.portal-return-card__check\s*\{/);
});

// 管理员批量归还契约：勾选当前借出记录统一备注强制归还，后端只写一条汇总日志。
test('administrator supports batch force-return of active records', () => {
  assert.match(adminSource, /\/api\/records\/force-return-batch/);
  assert.match(adminSource, /selectedActiveRecordIds/);
  assert.match(adminSource, /openBatchForceReturn/);
  assert.match(adminSource, /submitBatchForceReturn/);
  assert.match(adminSource, /批量归还（\{\{ selectedActiveRecordIds\.length \}\}）/);
  // 勾选进批量的记录：单台操作按钮置灰，单独归还后同步移除勾选。
  assert.match(adminSource, /:disabled="selectedActiveRecordIds\.includes\(rec\.id\)"/);
  assert.match(adminSource, /已选入批量/);
});

// 邮件模板契约：批量设备清单由既有 {{deviceName}}/{{deviceModel}} 字段渲染，不新增变量。
test('email template editor does not add a separate batch device list variable', () => {
  assert.doesNotMatch(source, /deviceList/);
});

// 邮件模板契约：新变量可插入编辑器，并在默认模板中拆分待上线提醒与批量明细。
test('email template editor exposes device reminder and grouped record variables', () => {
  assert.match(source, /key: 'deviceNotice', label: '待上线提醒'/);
  assert.match(source, /key: 'recordList', label: '借用明细'/);
  assert.match(source, /\{\{deviceNotice\}\}/);
  assert.match(source, /\{\{recordList\}\}/);
});
