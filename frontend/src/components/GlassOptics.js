// 红、绿两条位移曲线只折射边缘经过的背景。正文和图标始终在单独的清晰图层。
import { h } from 'vue';

function edgeMap(horizontal) {
  const stops = horizontal
    ? ['#ff0000','#9a0000','#800000','#800000','#660000','#000000']
    : ['#00ff00','#009a00','#008000','#008000','#006600','#000000'];
  const offsets = horizontal ? [0,1,3,97,99,100] : [0,6,18,82,94,100];
  const ramp = stops.map((color,i) => '<stop offset="' + offsets[i] + '%" stop-color="' + color + '"/>').join('');
  const axis = horizontal ? 'x2="100%" y2="0"' : 'x2="0" y2="100%"';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60" preserveAspectRatio="none">' +
    '<linearGradient id="r" ' + axis + '>' + ramp + '</linearGradient><path fill="url(#r)" d="M0 0h200v60H0z"/></svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const x = edgeMap(true), y = edgeMap(false);
export default {
  name: 'GlassOptics',
  render() {
    return h('svg', { width:0, height:0, class:'glass-optics', 'aria-hidden':'true', focusable:'false' }, [
      h('defs', [h('filter', { id:'campus-lens', x:'0%', y:'0%', width:'100%', height:'100%', 'color-interpolation-filters':'sRGB' }, [
        h('feImage', { href:x, preserveAspectRatio:'none', result:'edgeX' }),
        h('feImage', { href:y, preserveAspectRatio:'none', result:'edgeY' }),
        h('feComposite', { in:'edgeX', in2:'edgeY', operator:'arithmetic', k2:1, k3:1, result:'offsets' }),
        h('feDisplacementMap', { in:'SourceGraphic', in2:'offsets', xChannelSelector:'R', yChannelSelector:'G', scale:12 })
      ])])
    ]);
  }
};
