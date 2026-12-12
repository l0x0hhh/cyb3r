// 用稳定编号关联重排前后的卡片，图片与列表切换时只移动实物照片。
import UiIcon from './UiIcon.js';
import { computed, defineComponent, type PropType } from 'vue';
import type { CardImageLoadPayload, DeviceCardEntry, DeviceCardPresentation, PortalDevice } from '../types/device';

export default defineComponent({
  name: 'MotionDeviceCard',
  props: {
    entry: { type: Object as PropType<DeviceCardEntry>, required: true },
    presentation: { type: Object as PropType<DeviceCardPresentation>, required: true },
    inCart: { type: Boolean, default: false }
  },
  emits: {
    'open-device': (deviceId: string) => typeof deviceId === 'string',
    'toggle-cart': (item: PortalDevice) => typeof item?.id === 'string',
    'image-load': (payload: CardImageLoadPayload) => typeof payload?.source === 'string' && !!payload.event,
    'image-error': (source: string) => typeof source === 'string'
  },
  setup(props, { emit }) {
    const device = computed(() => props.entry.item);

    function openDevice(event: MouseEvent) {
      event.preventDefault();
      emit('open-device', device.value.id);
    }

    function toggleCart(event: MouseEvent) {
      event.stopPropagation();
      emit('toggle-cart', device.value);
    }

    function reportImageLoad(source: string, event: Event) {
      emit('image-load', { source, event } satisfies CardImageLoadPayload);
    }

    return () => {
      const item = device.value;
      const view = props.presentation;
      const imageSource = view.imageSource;

      return (
        <article
          data-catalog-id={item.id}
          class={[
            'portal-device-row',
            'portal-device-row--' + view.categoryClass,
            { 'portal-device-row--selected': props.inCart }
          ]}
        >
          <a
            href={'/borrow?id=' + item.id}
            data-device-id={item.id}
            aria-label={'查看设备详情：' + item.name + ' ' + item.model}
            onClick={openDevice}
            class="portal-device-row__link"
          >
            <span
              class="portal-device-row__media"
              style={{ aspectRatio: view.aspectRatio, '--catalog-photo': props.entry.index < 16 ? 'inventory-' + props.entry.index : 'none' }}
            >
              {view.hasImage ? (
                <img
                  src={imageSource}
                  alt={item.name}
                  width={item.imageWidth || undefined}
                  height={item.imageHeight || undefined}
                  class={['portal-media-image', { 'is-loaded': view.imageLoaded }]}
                  style={{ objectPosition: '50% ' + view.positionY + '%' }}
                  loading={props.entry.index < 2 ? 'eager' : 'lazy'}
                  fetchpriority={props.entry.index < 2 ? 'high' : 'auto'}
                  decoding="async"
                  onLoad={(event: Event) => reportImageLoad(imageSource, event)}
                  onError={() => emit('image-error', imageSource)}
                />
              ) : (
                <span class="portal-image-placeholder portal-image-placeholder--small">
                  <span class="portal-device-row__icon" aria-hidden="true" innerHTML={view.categoryIcon}></span>
                  暂无图片
                </span>
              )}
            </span>
            <span class="portal-device-row__content">
              <strong>{item.name}</strong>
              <span class="portal-device-row__model">{item.model}</span>
              <small><UiIcon name="pin" />{item.location || '位置未填写'}</small>
            </span>
          </a>
          {item.status === 'available' && item.operationalStatus !== 'offline' ? (
            <button
              type="button"
              class={['portal-device-row__cart', { 'portal-device-row__cart--active': props.inCart }]}
              aria-pressed={props.inCart}
              aria-label={item.name + (props.inCart ? '，从清单移除' : '，加入借用清单')}
              onClick={toggleCart}
            >
              <UiIcon key={props.inCart ? 'selected' : 'add'} name={props.inCart ? 'check' : 'plus'} />
              {props.inCart ? '已加入清单' : '加入清单'}
            </button>
          ) : null}
        </article>
      );
    };
  }
});
