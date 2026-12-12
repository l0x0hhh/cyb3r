// 只采样短轨道上的字和图标。按住、拖动和换挡时折射，静止后交还给原生文字。
const active = new WeakMap();
const selector = '.portal-actions, .catalog-display, .statistics-range, .portal-switch';

// 按胶囊的中轴线计算表面法线。平面略微放大，弯曲的边缘向内取样。
export function lensMap(width, height, scale) {
  const radius = Math.min(width, height) / 2;
  const straight = width / 2 - radius;
  const map = new Float32Array(width * height * 2);
  for (let y = 0, i = 0; y < height; y++) {
    const dy = y + .5 - height / 2;
    for (let x = 0; x < width; x++) {
      const dx = x + .5 - width / 2;
      const endX = Math.sign(dx) * Math.max(0, Math.abs(dx) - straight);
      const r = Math.hypot(endX, dy);
      const edge = Math.min(1, r / radius);
      const bend = Math.min(8 * scale, radius * .41) * edge ** 3.4 / (r || 1);
      map[i++] = x - Math.tanh(dx / (32 * scale)) * 2.6 * scale - endX * bend;
      map[i++] = y - dy * (.08 + bend);
    }
  }
  return map;
}

// 离屏只画一次透明字模，读取实际排版位置。保留原按钮、焦点与辅助技术语义。
function readInk(track, rect, scale) {
  const sheet = document.createElement('canvas');
  sheet.width = Math.ceil(rect.width * scale);
  sheet.height = Math.ceil(rect.height * scale);
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineCap = ctx.lineJoin = 'round';
  const text = document.createTreeWalker(track, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (text.nextNode()) {
    const node = text.currentNode;
    if (!node.data.trim()) continue;
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (!box.width) continue;
    const css = getComputedStyle(node.parentElement);
    ctx.font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily;
    ctx.fillText(node.data, box.left - rect.left + box.width / 2, box.top - rect.top + box.height / 2);
  }
  for (const icon of track.querySelectorAll('svg.ui-icon')) {
    const box = icon.getBoundingClientRect();
    if (!box.width) continue;
    ctx.save();
    ctx.translate(box.left - rect.left, box.top - rect.top);
    ctx.scale(box.width / 24, box.height / 24);
    ctx.lineWidth = Number(icon.getAttribute('stroke-width'));
    ctx.stroke(new Path2D(icon.querySelector('path').getAttribute('d')));
    ctx.restore();
  }
  return ctx.getImageData(0, 0, sheet.width, sheet.height);
}

// 双线性插值保持高分屏细笔画连续，采样范围始终限制在当前控件内。
export function refractInk(ink, output, map, left, top, stretch) {
  const { width, height, data } = ink;
  for (let i = 0, k = 3; i < map.length; k += 4) {
    const x = Math.min(width - 1, Math.max(0, left + map[i++] * stretch));
    const y = Math.min(height - 1, Math.max(0, top + map[i++]));
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const a = (y0 * width + x0) * 4 + 3;
    const b = x0 + 1 < width ? a + 4 : a;
    const row = y0 + 1 < height ? width * 4 : 0;
    const u = x - x0, v = y - y0;
    output[k] = (data[a] * (1-u) + data[b] * u) * (1-v)
      + (data[a + row] * (1-u) + data[b + row] * u) * v;
  }
}

export function clearLens(track) {
  active.get(track)?.dispose();
}

// 宽屏先按像素预算调整采样倍率，避免放宽借还按钮后在高分屏上关闭折射。
const maxPixels = 110000;
export function lensResolution(w, h, density) {
  if (!w || !h) return null;
  const scale = Math.min(2, density || 1, Math.sqrt(maxPixels / (w * h)));
  const width = Math.floor(w * scale), height = Math.floor(h * scale);
  return width && height ? { width, height, scale } : null;
}

export function showLens(mark, animation) {
  const track = mark?.closest?.(selector);
  if (!track || !track.isConnected || !globalThis.requestAnimationFrame ||
      matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active)').matches) return;
  clearLens(track);
  try {
    const rect = track.getBoundingClientRect();
    const resolution = lensResolution(mark.offsetWidth, mark.offsetHeight, window.devicePixelRatio);
    if (!resolution || !rect.width || !rect.height) return;
    const { width, height, scale } = resolution;
    const ink = readInk(track, rect, scale);
    if (!ink) return;
    const lens = document.createElement('canvas');
    lens.width = width;
    lens.height = height;
    lens.className = 'moving-lens';
    lens.setAttribute('aria-hidden', 'true');
    const ctx = lens.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = 10;
      image.data[i+1] = 67;
      image.data[i+2] = 88;
    }
    const map = lensMap(width, height, scale);
    let frame = 0;
    function dispose() {
      if (active.get(track)?.dispose !== dispose) return;
      cancelAnimationFrame(frame);
      active.delete(track);
      lens.remove();
    }
    function paint() {
      frame = 0;
      if (!mark.isConnected || document.hidden) return dispose();
      const rail = track.getBoundingClientRect();
      if (rail.width !== rect.width || rail.height !== rect.height) return dispose();
      const box = mark.getBoundingClientRect();
      const x = box.left - rail.left - track.clientLeft, y = box.top - rail.top - track.clientTop;
      refractInk(ink, image.data, map, (box.left - rail.left) * scale, (box.top - rail.top) * scale, box.width * scale / width);
      ctx.putImageData(image, 0, 0);
      lens.style.cssText = 'width:' + box.width + 'px;height:' + box.height + 'px;transform:translate3d(' + x + 'px,' + y + 'px,0)';
      if (animation?.playState === 'running') schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    active.set(track, { dispose, schedule });
    track.append(lens);
    animation?.finished.then(dispose, dispose);
    paint();
  } catch {
    // 隐私设置可能禁用画布读取。保留原生选择、滑块和键盘操作。
    clearLens(track);
  }
}

export function followLens(track) {
  active.get(track)?.schedule();
}
