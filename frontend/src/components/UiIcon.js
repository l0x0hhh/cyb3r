// 两端共用同一套线性图标，名称只映射到本地路径，文字含义由外层控件提供。
import { defineComponent, h } from 'vue';

const paths = {
  camera: 'M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  external: 'M5 19 18 6M7 6h11v11',
  borrow: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V3m-5 5 5-5 5 5',
  return: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12m-5-5 5 5 5-5',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  plus: 'M5 12h14M12 5v14',
  check: 'm4 12 5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  box: 'm12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  clipboard: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8m-8 5h6',
  archive: 'M3 4h18v4H3zM5 8v12h14V8m-9 5h4',
  tag: 'M3 3h9l9 9-9 9-9-9V3Zm5 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  chart: 'M4 3v17h17M9 15v-5m5 5V5m5 10V8',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  mail: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 2 10 7L22 7',
  users: 'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1m1-16a4 4 0 0 1 0 8m1 2a5 5 0 0 1 4 5v1',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
  menu: 'M3 5h18M3 12h18M3 19h18',
  image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 14 5-5 4 4 4-5 5 5M15 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  edit: 'm4 16 13-13 4 4-13 13-5 1 1-5ZM14 6l4 4M13 21h8',
  remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  phone: 'M7 3H4c-1 0-2 1-1.8 2 1 9 8 16 17 17 1 .1 1.8-.8 1.8-1.8V17l-5-2-2 2a16 16 0 0 1-7-7l2-2Z'
};

export default defineComponent({
  name: 'UiIcon',
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h('svg', {
      class: 'ui-icon', viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none',
      stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round',
      'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false'
    }, [h('path', { d: paths[props.name] })]);
  }
});
