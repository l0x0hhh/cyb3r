// 切换布局时保留实物照片的对应关系，分类底色跟随选中项。
import UiIcon from './UiIcon.js';
import { changeLayout, glide } from '../services/catalog-motion.js';

export default {
  name: 'CatalogTools',
  components: { UiIcon },
  directives: { glide },
  methods: {
    setList(value) {
      if (value !== this.list) changeLayout(() => this.$emit('update:list', value));
    }
  },
  props: {
    title: String, count: Number, unit: String, placeholder: String, query: String,
    list: Boolean, category: String, categories: Array
  },
  emits: ['update:query', 'update:category', 'update:list'],
  computed: {
    search: {
      get() { return this.query; },
      set(value) { this.$emit('update:query', value); }
    }
  },
  template: `
    <div class="portal-catalog-tools">
      <div class="portal-section__heading" aria-live="polite">
        <h2>{{ title }}</h2>
        <span v-if="count != null" class="portal-count">{{ count }} {{ unit }}</span>
      </div>
      <label class="portal-search-bar">
        <UiIcon name="search" />
        <input class="portal-search input" type="search" v-model="search" :aria-label="placeholder" :placeholder="placeholder" />
      </label>
      <div class="catalog-display" v-glide.drag="list" :class="{ 'catalog-display--list': list }" role="group" aria-label="显示方式">
        <button type="button" :aria-pressed="!list" aria-label="图片视图" title="图片视图" @click="setList(false)"><span v-if="!list" class="choice-mark" aria-hidden="true"></span><UiIcon name="grid" /></button>
        <button type="button" :aria-pressed="list" aria-label="列表视图" title="列表视图" @click="setList(true)"><span v-if="list" class="choice-mark" aria-hidden="true"></span><UiIcon name="list" /></button>
      </div>
    </div>
    <div class="catalog-filters">
      <div class="portal-chips" v-glide="category" role="group" :aria-label="title + '分类'">
        <button type="button" v-for="item in categories" :key="item.id" class="portal-chip" :class="{ 'portal-chip--active': category === item.id }" :aria-pressed="category === item.id" @click="$emit('update:category', item.id)"><span v-if="category === item.id" class="choice-mark" aria-hidden="true"></span>{{ item.name }}</button>
      </div>
      <slot />
    </div>
  `
};
