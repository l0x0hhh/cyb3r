// 答案页保留本地签文与字形。翻动上一张纸时，下一张已排版，不需跳转或远程取数。
import * as Vue from 'vue';
import { useReducedMotion } from 'motion-v';
import { preloadAnswerFont } from '../composables/use-answer-font.js';
import ANSWER_BOOK_RESPONSES from '../content/answer-book-responses.json';

const AnswersPage = {
  setup() {
    const total = ANSWER_BOOK_RESPONSES.length;
    const answerIndex = Vue.ref(-1);
    const previous = Vue.ref(null);
    const isLoading = Vue.computed(() => previous.value !== null);
    const answer = Vue.computed(() => ANSWER_BOOK_RESPONSES[answerIndex.value] || '');
    const sheets = Vue.computed(() => isLoading.value ? [answerIndex.value, previous.value] : [answerIndex.value]);
    const prefersReducedMotion = useReducedMotion();
    const stage = Vue.ref(null);
    const notice = Vue.ref('');
    const sharing = Vue.ref(false);
    const mobileShare = Vue.ref(false);
    const pageNo = index => String(index + 1).padStart(2, '0');
    let answerTimerId = null;
    let shareToastTimerId = null;
    let originalTitle;
    let disposed = false;
    let focusAfterTurn = false;

    function finishTurn() {
      if (!isLoading.value) return;
      window.clearTimeout(answerTimerId);
      previous.value = null;
      if (focusAfterTurn) Vue.nextTick(() => {
        if (document.activeElement === document.body) {
          stage.value?.querySelector('.answers-retry-button')?.focus({ preventScroll: true });
        }
      });
    }

    // 在剩余页中等概率抽取，连续翻页不重复。动画结束优先，计时器仅为后台标签页兜底。
    function drawAnswer(event) {
      if (isLoading.value || sharing.value) return;
      window.clearTimeout(shareToastTimerId);
      notice.value = '';
      const current = answerIndex.value;
      const skipCurrent = current >= 0 && total > 1;
      const pick = Math.floor(Math.random() * (skipCurrent ? total - 1 : total));
      focusAfterTurn = event?.detail === 0 && document.activeElement === event.currentTarget;
      previous.value = current;
      answerIndex.value = skipCurrent && pick >= current ? pick + 1 : pick;
      if (prefersReducedMotion.value) finishTurn();
      else answerTimerId = window.setTimeout(finishTurn, 850);
    }
    Vue.watch(prefersReducedMotion, reduced => { if (reduced) finishTurn(); });

    function copyWithTextarea(text) {
      const focused = document.activeElement;
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.readOnly = true;
      textarea.style.cssText = 'position:fixed;inset:0 auto auto 0;width:1px;height:1px;opacity:0';
      document.body.appendChild(textarea);
      try {
        textarea.focus({ preventScroll: true });
        textarea.select();
        return document.execCommand('copy');
      } catch {
        return false;
      } finally {
        textarea.remove();
        focused?.focus({ preventScroll: true });
      }
    }
    async function copyAnswer() {
      if (isLoading.value || sharing.value || !answer.value) return;
      sharing.value = true;
      notice.value = '';
      window.clearTimeout(shareToastTimerId);
      const shareText = '我刚抽到答案之书：\n「' + answer.value + '」\n\n你也来抽一次\n' + window.location.origin + '/answers';
      try {
        if (mobileShare.value) {
          try {
            await navigator.share({ text: shareText });
            return;
          } catch (error) {
            if (error?.name === 'AbortError' || disposed) return;
          }
        }
        let copied = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(shareText);
            copied = true;
          }
        } catch { /* 在非安全上下文或剪贴板权限受限时，尝试本地复制。 */ }
        if (disposed) return;
        if (!copied) copied = copyWithTextarea(shareText);
        notice.value = copied ? '答案和链接已复制' : '未能复制，请选中答案手动复制';
        shareToastTimerId = window.setTimeout(() => { notice.value = ''; }, copied ? 2400 : 5000);
      } finally {
        sharing.value = false;
      }
    }

    Vue.onMounted(() => {
      originalTitle = document.title;
      document.documentElement.classList.add('answers-route');
      document.body.classList.add('answers-route');
      document.title = '答案之书 · 暨南大学网络空间安全学院';
      mobileShare.value = typeof navigator.share === 'function' &&
        (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1);
      preloadAnswerFont();
    });
    Vue.onBeforeUnmount(() => {
      disposed = true;
      window.clearTimeout(answerTimerId);
      window.clearTimeout(shareToastTimerId);
      document.documentElement.classList.remove('answers-route');
      document.body.classList.remove('answers-route');
      document.title = originalTitle;
    });
    return {
      answer, total, sheets, isLoading, sharing, mobileShare, notice, stage,
      responses: ANSWER_BOOK_RESPONSES, pageNo, drawAnswer, finishTurn, copyAnswer
    };
  },
  template: `
    <div class="answers-page">
      <header class="answers-masthead">
        <div class="answers-site-title">
          <svg width="26" height="24" viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
            <path d="M13 6Q9 2 2 4v15q7-2 11 2 4-4 11-2V4q-7-2-11 2v15M5 7q3-.5 5 1m6 0q2-1.5 5-1"/>
          </svg>
          <span>答案之书</span>
        </div>
        <a href="/borrow" class="answers-back-link">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M17 10H3m6-6-6 6 6 6"/></svg>
          返回借还
        </a>
      </header>
      <main class="answers-stage" ref="stage" aria-label="答案之书">
        <div class="answers-volume">
          <button type="button" class="answers-cover" @click="drawAnswer" :aria-disabled="isLoading || sharing"
            :aria-label="answer ? '再翻一页' : '翻开答案之书'">
            <img class="answers-book-image" src="/assets/answer-book.png" width="1024" height="1400" alt="" fetchpriority="high" decoding="async" />
          </button>
          <div class="answers-pages" :aria-busy="isLoading">
            <section v-for="(index, layer) in sheets" :key="index" class="answers-sheet"
              :class="{'answers-sheet--turning': layer > 0}" :inert="isLoading" :aria-hidden="layer > 0"
              @animationend.self="layer > 0 && finishTurn()">
              <div class="answers-face">
                <span class="answers-ribbon" aria-hidden="true"></span>
                <div class="answers-imprint">暨南大学网络空间安全学院</div>
                <div v-if="index === -1" class="answers-home">
                  <h1>答案之书</h1>
                  <p>在心里默念一个问题。</p>
                </div>
                <div v-else class="answers-result">
                  <h1 class="answers-result__quote" :class="{'is-long': responses[index].length > 8}">{{ responses[index] }}</h1>
                </div>
                <div class="answers-result__actions">
                  <button v-if="index === -1" type="button" class="answers-open-button" @click="drawAnswer">
                    翻开一页 <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.4" aria-hidden="true"><path d="M2 10h15m-5-5 5 5-5 5"/></svg>
                  </button>
                  <template v-else>
                    <button type="button" class="answers-retry-button" @click="drawAnswer" :aria-disabled="sharing">再抽一次</button>
                    <button type="button" class="answers-share-button" @click="copyAnswer" :aria-disabled="sharing">
                      {{ mobileShare ? '发给朋友' : '复制分享' }}
                    </button>
                  </template>
                </div>
                <div class="answers-folio">{{index < 0 ? '共 ' + total + ' 页' : '第 ' + pageNo(index) + ' 页'}}</div>
              </div>
              <div class="answers-verso" aria-hidden="true"></div>
            </section>
          </div>
        </div>
        <p role="status" aria-live="polite" aria-atomic="true" class="answers-message">
          <span v-if="isLoading">正在翻书…</span>
          <span v-else-if="notice">{{notice}}</span>
          <span v-else-if="answer" class="answers-spoken">{{answer}}</span>
        </p>
      </main>
    </div>
  `
};

export default AnswersPage;
