// 批量接口的 success 可能只代表部分成功。确认本次操作覆盖了所有目标，才展示庆祝。
export function completedBatch(result, expectedIds, kind) {
  const data = result?.data;
  if (!result?.success || !expectedIds.length || !Array.isArray(data?.conflicts) || data.conflicts.length) return false;
  const rows = data[kind];
  if (!Array.isArray(rows) || rows.length !== expectedIds.length) return false;
  const ids = new Set(rows.map(item => kind === 'borrowed' ? item.deviceId : item.recordId));
  return ids.size === expectedIds.length && expectedIds.every(id => ids.has(id));
}

// approved 只确认本次归还，检查每条明细是否都结清，包括按旧规则重新确认的记录。
export function completedLoan(loan, lines, result) {
  if (!result?.id || result.repeated || result.status !== 'approved' || !(loan?.remaining > 0)) return false;
  if (loan.returns?.some(r => r.status === 'pending' && r.id !== result.id)) return false;
  const outstanding = loan.lines.filter(line => line.remaining > 0);
  const settled = new Map(lines.map(line => [line.lineId, Number(line.good || 0) + Number(line.consumed || 0)]));
  return outstanding.length > 0 && outstanding.length === lines.length &&
    !lines.some(line => line.damaged || line.lost) &&
    outstanding.every(line => settled.get(line.id) === line.remaining);
}
