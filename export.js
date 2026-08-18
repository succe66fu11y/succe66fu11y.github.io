'use strict';

function getExportReports() {
  const range = getSummaryRange();
  return {
    reports: getReportsInRange(range.from, range.to),
    range,
  };
}

function exportExcel() {
  const { reports: reportsRaw, range } = getExportReports();
  const reports = [...reportsRaw].sort((a, b) => (a.date + a.shiftStart) < (b.date + b.shiftStart) ? -1 : 1);

  let csv = '\uFEFF';
  csv += 'Дата;Категория;Начало;Окончание;Длительность;Цвет;Количество (кг);Сотрудники;Описание\n';

  reports.forEach(r => {
    const cat = getCatName(r.categoryId);
    const names = (r.employeeIds || []).map(id => {
      const emp = getEmployeeById(id);
      return emp ? emp.name : '—';
    }).join(', ');
    const dur = formatDuration(calcShiftMinutes(r.shiftStart, r.shiftEnd));
    const desc = (r.description || '').replace(/"/g, '""').replace(/;/g, ',').replace(/\n/g, ' ');
    const items = reportItems(r);
    if (items.length) {
      items.forEach(i => {
        csv += `${r.date};"${cat}";${r.shiftStart || ''};${r.shiftEnd || ''};"${dur}";"${i.color || ''}";"${formatKg(i.kg)}";"${names}";"${desc}"\n`;
      });
    } else {
      csv += `${r.date};"${cat}";${r.shiftStart || ''};${r.shiftEnd || ''};"${dur}";"";"";"${names}";"${desc}"\n`;
    }
  });

  const totalMin = reports.reduce((s, r) => s + calcShiftMinutes(r.shiftStart, r.shiftEnd), 0);
  const paintedAgg = getColorAggregates(reports, 'painting');
  const packedAgg = getColorAggregates(reports, 'packing');

  csv += `\nПокрашено по цветам:\n`;
  Object.keys(paintedAgg).forEach(c => { csv += `;"${c}";"${formatKg(paintedAgg[c])}"\n`; });
  csv += `\nЗафасовано по цветам:\n`;
  Object.keys(packedAgg).forEach(c => { csv += `;"${c}";"${formatKg(packedAgg[c])}"\n`; });
  csv += `\nИтого:;;;;${formatDuration(totalMin)};${reports.length} записей\n`;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Отчёт_${range.from}${range.to !== range.from ? '_' + range.to : ''}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  toast('Файл CSV/Excel выгружен', 'success');
}

function exportPDF() {
  const { reports: reportsRaw, range } = getExportReports();
  const reports = [...reportsRaw].sort((a, b) => (a.date + a.shiftStart) < (b.date + b.shiftStart) ? -1 : 1);
  const categories = Storage.getCategories();
  const totalMinutes = reports.reduce((s, r) => s + calcShiftMinutes(r.shiftStart, r.shiftEnd), 0);
  const paintedAgg = getColorAggregates(reports, 'painting');
  const packedAgg = getColorAggregates(reports, 'packing');
  const totalPainted = Object.values(paintedAgg).reduce((s, v) => s + v, 0);
  const totalPacked = Object.values(packedAgg).reduce((s, v) => s + v, 0);
  const employeesOnShift = new Set();
  reports.forEach(r => (r.employeeIds || []).forEach(id => employeesOnShift.add(id)));

  const win = window.open('', '_blank');
  if (!win) { toast('Разрешите всплывающие окна для экспорта PDF', 'error'); return; }

  const dateLabel = formatRangeLabel(range.from, range.to);

  const byCat = {};
  reports.forEach(r => {
    if (!byCat[r.categoryId]) byCat[r.categoryId] = { count: 0, minutes: 0, kg: 0 };
    byCat[r.categoryId].count++;
    byCat[r.categoryId].minutes += calcShiftMinutes(r.shiftStart, r.shiftEnd);
    byCat[r.categoryId].kg += reportTotalKg(r);
  });

  const colorTableRows = (agg) => Object.keys(agg).length
    ? Object.keys(agg).map(c => `<tr><td>${escHtml(c)}</td><td style="text-align:center">${formatKg(agg[c])}</td></tr>`).join('')
    : '<tr><td colspan="2" style="text-align:center;color:#999">Нет данных</td></tr>';

  const catRows = Object.keys(byCat).length
    ? categories.filter(c => byCat[c.id]).map(c => {
        const v = byCat[c.id];
        const kgStr = v.kg ? ` / ${formatKg(v.kg)}` : '';
        return `<tr><td>${escHtml(c.name)}</td><td style="text-align:center">${v.count}</td><td style="text-align:center">${formatDuration(v.minutes)}${kgStr}</td></tr>`;
      }).join('')
    : '<tr><td colspan="3" style="text-align:center;color:#999">Нет данных</td></tr>';

  const tableRows = reports.length
    ? reports.map(r => {
        const names = (r.employeeIds || []).map(id => {
          const emp = getEmployeeById(id);
          return emp ? emp.name : '—';
        }).join(', ');
        const itemsHtml = reportItems(r).length
          ? reportItems(r).map(i => `${escHtml(i.color)}: ${formatKg(i.kg)}`).join('<br>')
          : '—';
        return `<tr>
          <td style="white-space:nowrap;">${formatDateShort(r.date)}</td>
          <td>${escHtml(getCatName(r.categoryId))}</td>
          <td style="text-align:center;white-space:nowrap;">${r.shiftStart || '?'}—${r.shiftEnd || '?'}</td>
          <td>${itemsHtml}</td>
          <td>${escHtml(names)}</td>
          <td>${escHtml(r.description || '—')}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="6" style="text-align:center;color:#999">Нет записей</td></tr>';

  win.document.write(`<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8">
<title>Отчёт ${range.from}${range.to !== range.from ? ' — ' + range.to : ''}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1e293b; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .subtitle { color: #64748b; font-size: 14px; margin-bottom: 24px; }
  .stats { display: flex; gap: 16px; margin-bottom: 24px; }
  .stat { background: #f0f2f5; border-radius: 8px; padding: 14px 24px; text-align: center; flex: 1; }
  .stat-val { font-size: 22px; font-weight: 700; color: #4f46e5; }
  .stat-lbl { font-size: 12px; color: #64748b; margin-top: 2px; }
  h2 { font-size: 16px; margin: 24px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px; }
  th { background: #f0f2f5; padding: 8px 10px; text-align: left; font-size: 12px; color: #64748b; }
  td { padding: 7px 10px; border-top: 1px solid #e2e8f0; }
  .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head><body>
  <h1>📋 Отчёт по смене</h1>
  <div class="subtitle">${dateLabel}</div>

  <div class="stats">
    <div class="stat"><div class="stat-val">${reports.length}</div><div class="stat-lbl">Записей</div></div>
    <div class="stat"><div class="stat-val">${employeesOnShift.size}</div><div class="stat-lbl">На смене</div></div>
    <div class="stat"><div class="stat-val">${formatKg(totalPainted) || '—'}</div><div class="stat-lbl">Покрашено</div></div>
    <div class="stat"><div class="stat-val">${formatKg(totalPacked) || '—'}</div><div class="stat-lbl">Зафасовано</div></div>
    <div class="stat"><div class="stat-val">${formatDuration(totalMinutes)}</div><div class="stat-lbl">Общее время</div></div>
  </div>

  <h2>🎨 Покрашено по цветам</h2>
  <table>
    <thead><tr><th>Цвет</th><th style="text-align:center">Количество</th></tr></thead>
    <tbody>${colorTableRows(paintedAgg)}</tbody>
  </table>

  <h2>📦 Зафасовано по цветам</h2>
  <table>
    <thead><tr><th>Цвет</th><th style="text-align:center">Количество</th></tr></thead>
    <tbody>${colorTableRows(packedAgg)}</tbody>
  </table>

  <h2>По категориям работ</h2>
  <table>
    <thead><tr><th>Категория</th><th style="text-align:center">Записей</th><th style="text-align:center">Время / кг</th></tr></thead>
    <tbody>${catRows}</tbody>
  </table>

  <h2>Детальный отчёт</h2>
  <table>
    <thead><tr><th>Дата</th><th>Категория</th><th>Смена</th><th>Цвета и кг</th><th>Сотрудники</th><th>Описание</th></tr></thead>
    <tbody>${tableRows}</tbody>
  </table>

  <div class="footer">
    Отчёт сформирован: ${new Date().toLocaleString('ru-RU')} · Shift Report App
  </div>

  <div class="no-print" style="margin-top:20px;">
    <button onclick="window.print()" style="padding:10px 24px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;">🖨 Печать / Сохранить PDF</button>
  </div>
</body></html>`);
  win.document.close();
}

