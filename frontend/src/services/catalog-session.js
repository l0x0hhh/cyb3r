// 本标签页只留视图偏好和两份清单的编号、数量。刷新后用最新库存重建，绝不写入借用表单。
import { ref, watch } from 'vue';

function read(key) {
  try { return JSON.parse(sessionStorage.getItem('catalog.' + key) || 'null'); }
  catch { return null; }
}
function write(key, value) {
  try {
    if (value == null) sessionStorage.removeItem('catalog.' + key);
    else sessionStorage.setItem('catalog.' + key, JSON.stringify(value));
  } catch { /* 禁用浏览器存储时，当前页照常借用。 */ }
}

export function useListView() {
  const list = ref(read('list') === true);
  watch(list, value => write('list', value));
  return list;
}

export function saveSelection(area, items) {
  const rows = items.map(item => area === 'devices' ? [item.id, 1] : [item.materialId, Number(item.quantity)]);
  write(area, rows.length ? rows : null);
}

export function restoreSelection(area, inventory) {
  const rows = read(area);
  if (!Array.isArray(rows)) return [];
  const available = new Map(inventory.map(item => [item.id, item]));
  const selected = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [id, count] = row;
    const item = available.get(id);
    if (!item || !Number.isSafeInteger(count) || count < 1) continue;
    if (area === 'materials' && !(item.quantity > 0)) continue;
    selected.push({ item, quantity: area === 'devices' ? 1 : Math.min(count, item.quantity) });
    available.delete(id);
  }
  return selected;
}
