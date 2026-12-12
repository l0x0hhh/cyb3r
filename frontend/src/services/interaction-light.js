// 涟漪只响应可操作的按钮。光泽只跟随鼠标进入玻璃表面的那一刻，不监听整页移动。
import { motionAllowed } from './catalog-motion.js';

export function followLight(event) {
  if (event.pointerType !== 'mouse' || !motionAllowed()) return;
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  target.style.setProperty('--glint-x', (event.clientX - rect.left) + 'px');
  target.style.setProperty('--glint-y', (event.clientY - rect.top) + 'px');
}

export function buttonRipple(event) {
  if (!motionAllowed() || event.button !== 0 || event.isPrimary === false) return;
  const button = event.target.closest?.('button:is(.btn,.mm-button,.portal-device-row__cart,.portal-cart__bar,.mm-quantity button)');
  if (!button || button.disabled || button.closest('[inert]') || !button.animate) return;
  const rect = button.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  const radius = Math.hypot(Math.max(x,rect.width-x), Math.max(y,rect.height-y));
  const mask = document.createElement('span');
  mask.className = 'press-wave';
  mask.setAttribute('aria-hidden','true');
  const wave = document.createElement('span');
  wave.style.cssText = 'left:' + (x-radius) + 'px;top:' + (y-radius) + 'px;width:' + (radius*2) + 'px;height:' + (radius*2) + 'px';
  mask.append(wave);
  button.append(mask);
  const effect = wave.animate([
    { transform:'scale(0)', opacity:.19 },
    { transform:'scale(.62)', opacity:.10, offset:.42 },
    { transform:'scale(1)', opacity:0 }
  ], { duration:420, easing:'cubic-bezier(.2,.75,.25,1)' });
  effect.onfinish = effect.oncancel = () => mask.remove();
}
