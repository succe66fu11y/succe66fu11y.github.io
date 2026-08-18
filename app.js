'use strict';

let currentWeekStart = getMonday(new Date());
let selectedLoginEmployeeId = null;
let editingReportId = null;

function init() {
  Storage.init();
  setCurrentDate();

  const user = Storage.getCurrentUser();
  if (user) {
    showMainScreen(user);
  } else {
    showLoginScreen();
  }

  const summaryDate = document.getElementById('summaryDate');
  if (summaryDate) summaryDate.value = todayStr();
  const listDate = document.getElementById('listDate');
  if (listDate) listDate.value = todayStr();
  const reportDate = document.getElementById('reportDate');
  if (reportDate) reportDate.value = todayStr();
}

function setCurrentDate() {
  const el = document.getElementById('currentDate');
  if (!el) return;
  const d = new Date();
  const weekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  el.textContent = `${weekdays[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dateToStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function strToDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getMonday(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getInitials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function timeAgo(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'только что';
  if (mins < 60) return `${mins} мин назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  return `${Math.floor(hrs / 24)} дн назад`;
}

function calcShiftMinutes(start, end) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins < 0) mins += 24 * 60;
  return mins;
}

function formatDuration(minutes) {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} ч ${m} мин`;
  if (h) return `${h} ч`;
  return `${m} мин`;
}

function formatKg(kg) {
  if (kg === undefined || kg === null || kg === '') return '';
  const n = parseFloat(kg);
  if (isNaN(n)) return '';
  return `${+n.toFixed(1)} кг`;
}

function formatChatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === now.toDateString()) return time;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')} ${time}`;
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
}

function getCategoryById(id) {
  return Storage.getCategories().find(c => c.id === id);
}

function getEmployeeById(id) {
  return Storage.getEmployees().find(e => e.id === id);
}

function getCatColor(id) {
  const cat = getCategoryById(id);
  return cat ? cat.color : '#94a3b8';
}

function getCatName(id) {
  const cat = getCategoryById(id);
  return cat ? cat.name : 'Без категории';
}

function getCatType(id) {
  const cat = getCategoryById(id);
  return cat ? (cat.type || 'standard') : 'standard';
}

function catNeedsDetails(catId) {
  const t = getCatType(catId);
  return t === 'painting' || t === 'packing';
}

function reportItems(r) {
  if (Array.isArray(r.items)) return r.items;
  if (r.color || r.quantityKg) return [{ color: r.color, kg: parseFloat(r.quantityKg) || 0 }];
  return [];
}

function reportTotalKg(r) {
  return reportItems(r).reduce((s, i) => s + (parseFloat(i.kg) || 0), 0);
}

function escHtml(s) {
  const div = document.createElement('div');
  div.textContent = s || '';
  return div.innerHTML;
}

function toast(msg, type) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, 3000);
}

function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === 'tab-' + tabName));

  if (tabName === 'summary') renderSummary();
  if (tabName === 'schedule') renderSchedule();
  if (tabName === 'tasks') renderTasks();
  if (tabName === 'chat') { renderChat(); markChatRead(); }
}

// ===== ВХОД С ПАРОЛЕМ =====

function showLoginScreen() {
  document.getElementById('loginScreen').classList.add('active');
  document.getElementById('mainScreen').classList.remove('active');
  document.getElementById('loginStep1').style.display = 'block';
  document.getElementById('loginStep2').style.display = 'none';
  selectedLoginEmployeeId = null;
  document.getElementById('loginPassword').value = '';
  renderEmployeeLoginList();
}

function showMainScreen(user) {
  document.getElementById('loginScreen').classList.remove('active');
  document.getElementById('mainScreen').classList.add('active');

  const badge = document.getElementById('userBadge');
  badge.style.display = 'flex';
  document.getElementById('userAvatar').textContent = getInitials(user.name);
  document.getElementById('userName').textContent = user.name;

  populateSelects();
  renderEmployeesCheckboxes();
  setDefaultShiftTimes();
  onCategoryChange();
  renderTodayReports();
  updateChatBadge();
  updateTasksBadge();
  checkShiftReminder();
}

function renderEmployeeLoginList() {
  const list = document.getElementById('employeeLoginList');
  const employees = Storage.getEmployees();
  if (employees.length === 0) {
    list.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:16px 0;">Список пуст. Добавьте первого сотрудника.</p>';
    return;
  }
  list.innerHTML = employees.map(e => `
    <div class="login-item" onclick="selectLoginEmployee('${e.id}')">
      <span class="user-avatar">${getInitials(e.name)}</span>
      <span>${escHtml(e.name)}</span>
    </div>
  `).join('');
}

function selectLoginEmployee(employeeId) {
  const emp = getEmployeeById(employeeId);
  if (!emp) return;
  selectedLoginEmployeeId = employeeId;
  document.getElementById('loginStep1').style.display = 'none';
  document.getElementById('loginStep2').style.display = 'block';
  document.getElementById('loginStep2Name').textContent = emp.name;
  document.getElementById('loginPassword').value = '';
  setTimeout(() => document.getElementById('loginPassword').focus(), 50);
}

function loginBack() {
  document.getElementById('loginStep1').style.display = 'block';
  document.getElementById('loginStep2').style.display = 'none';
  selectedLoginEmployeeId = null;
}

function verifyPassword() {
  const emp = getEmployeeById(selectedLoginEmployeeId);
  if (!emp) { toast('Сотрудник не выбран', 'error'); return; }
  const pwd = document.getElementById('loginPassword').value;
  if (pwd !== (emp.password || Storage.DEFAULT_PASSWORD)) {
    toast('Неверный пароль', 'error');
    document.getElementById('loginPassword').value = '';
    return;
  }
  Storage.setCurrentUser(emp);
  showMainScreen(emp);
  toast('Добро пожаловать, ' + emp.name + '!', 'success');
}

function logout() {
  Storage.clearCurrentUser();
  document.getElementById('reminderBanner').style.display = 'none';
  showLoginScreen();
}

function showAddEmployee() {
  document.getElementById('addEmployeeForm').style.display = 'flex';
  document.getElementById('newEmployeeName').focus();
}

function addEmployeeFromLogin() {
  const name = document.getElementById('newEmployeeName').value.trim();
  const pwd = document.getElementById('newEmployeePassword').value || Storage.DEFAULT_PASSWORD;
  if (!name) { toast('Введите имя', 'error'); return; }
  Storage.addEmployee(name, pwd);
  document.getElementById('newEmployeeName').value = '';
  document.getElementById('newEmployeePassword').value = '';
  document.getElementById('addEmployeeForm').style.display = 'none';
  renderEmployeeLoginList();
  toast('Сотрудник добавлен. Пароль: ' + pwd, 'success');
}

// ===== ФОРМА ОТЧЁТА =====

function setDefaultShiftTimes() {
  const start = document.getElementById('reportShiftStart');
  const end = document.getElementById('reportShiftEnd');
  if (start && !start.value) start.value = '08:00';
  if (end && !end.value) end.value = '18:00';
}

function populateSelects() {
  const employees = Storage.getEmployees();
  const categories = Storage.getCategories();

  const fillSelect = (id, items, valueKey, textKey) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const current = sel.value;
    const first = sel.options[0] ? sel.options[0].outerHTML : '';
    sel.innerHTML = first + items.map(i => `<option value="${i[valueKey]}">${escHtml(i[textKey])}</option>`).join('');
    sel.value = current;
  };

  fillSelect('assignEmployee', employees, 'id', 'name');
  fillSelect('filterEmployee', employees, 'id', 'name');
  fillSelect('taskAssignee', employees, 'id', 'name');
  fillSelect('taskFilterAssignee', employees, 'id', 'name');
  fillSelect('filterCategory', categories, 'id', 'name');

  const catSelect = document.getElementById('reportCategory');
  if (catSelect) {
    catSelect.innerHTML = '<option value="">— Выберите —</option>' +
      categories.map(c => `<option value="${c.id}">${escHtml(c.name)}</option>`).join('');
  }

  const user = Storage.getCurrentUser();
  if (user && document.getElementById('taskAssignee')) {
    document.getElementById('taskAssignee').value = user.id;
  }
}

function renderEmployeesCheckboxes(selectedIds) {
  const container = document.getElementById('reportEmployeesList');
  if (!container) return;
  const employees = Storage.getEmployees();
  const user = Storage.getCurrentUser();
  const sel = selectedIds || (user ? [user.id] : []);

  if (employees.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">Нет сотрудников</p>';
    return;
  }

  container.innerHTML = employees.map(e => `
    <label class="checkbox-item">
      <input type="checkbox" value="${e.id}" ${sel.includes(e.id) ? 'checked' : ''}>
      <span class="user-avatar" style="width:26px;height:26px;font-size:11px;">${getInitials(e.name)}</span>
      <span>${escHtml(e.name)}</span>
    </label>
  `).join('');
}

function getSelectedEmployeeIds() {
  return Array.from(document.querySelectorAll('#reportEmployeesList input:checked')).map(i => i.value);
}

function colorRowHtml(selectedColor, kgValue) {
  const colors = Storage.getColors().slice();
  if (selectedColor && !colors.includes(selectedColor)) colors.push(selectedColor);
  const options = colors.map(c =>
    `<option value="${escHtml(c)}" ${c === selectedColor ? 'selected' : ''}>${escHtml(c)}</option>`
  ).join('');
  return `
    <div class="color-row">
      <select class="input color-row-select">${options}</select>
      <input type="number" class="input color-row-kg" min="0" step="0.1" placeholder="кг" value="${kgValue !== undefined && kgValue !== null ? kgValue : ''}">
      <button type="button" class="btn-icon color-row-remove" onclick="removeColorRow(this)" title="Удалить строку">✕</button>
    </div>`;
}

function renderColorRows(items) {
  const wrap = document.getElementById('colorRows');
  if (!wrap) return;
  const colors = Storage.getColors();
  const list = (items && items.length) ? items : [{ color: colors[0] || '', kg: '' }];
  wrap.innerHTML = list.map(i => colorRowHtml(i.color, i.kg)).join('');
}

function addColorRow() {
  const wrap = document.getElementById('colorRows');
  if (!wrap) return;
  const colors = Storage.getColors();
  wrap.insertAdjacentHTML('beforeend', colorRowHtml(colors[0] || '', ''));
  const rows = wrap.querySelectorAll('.color-row');
  const last = rows[rows.length - 1];
  if (last) last.querySelector('.color-row-kg').focus();
}

function removeColorRow(btn) {
  const wrap = document.getElementById('colorRows');
  const row = btn.closest('.color-row');
  if (!row || !wrap) return;
  if (wrap.querySelectorAll('.color-row').length <= 1) {
    row.querySelector('.color-row-kg').value = '';
    return;
  }
  row.remove();
}

function collectColorItems() {
  const rows = document.querySelectorAll('#colorRows .color-row');
  const items = [];
  rows.forEach(row => {
    const color = row.querySelector('.color-row-select').value;
    const kg = parseFloat(row.querySelector('.color-row-kg').value);
    if (color && kg > 0) {
      const existing = items.find(i => i.color === color);
      if (existing) existing.kg += kg;
      else items.push({ color, kg });
    }
  });
  return items;
}

function onCategoryChange() {
  const catId = document.getElementById('reportCategory').value;
  const dynWrap = document.getElementById('dynamicFields');
  const colorLabel = document.getElementById('colorLabel');

  if (catNeedsDetails(catId)) {
    const catType = getCatType(catId);
    if (colorLabel) colorLabel.textContent = catType === 'painting' ? 'Цвета и количество (покраска)' : 'Цвета и количество (фасовка)';
    renderColorRows();
    dynWrap.style.display = 'block';
  } else {
    dynWrap.style.display = 'none';
  }
}

function addReport(e) {
  e.preventDefault();
  const categoryId = document.getElementById('reportCategory').value;
  const description = document.getElementById('reportDescription').value.trim();
  const shiftStart = document.getElementById('reportShiftStart').value;
  const shiftEnd = document.getElementById('reportShiftEnd').value;
  const employeeIds = getSelectedEmployeeIds();
  const reportDate = document.getElementById('reportDate').value || todayStr();

  if (!categoryId) { toast('Выберите вид работы', 'error'); return; }
  if (employeeIds.length === 0) { toast('Отметьте, кто был на смене', 'error'); return; }
  if (!shiftStart || !shiftEnd) { toast('Укажите время начала и окончания смены', 'error'); return; }
  if (reportDate > todayStr()) { toast('Нельзя создать отчёт на будущую дату', 'error'); return; }

  const isEditing = !!editingReportId;

  const report = {
    employeeIds,
    categoryId,
    description,
    shiftStart,
    shiftEnd,
    date: reportDate,
  };

  if (catNeedsDetails(categoryId)) {
    const items = collectColorItems();
    if (items.length === 0) { toast('Укажите хотя бы один цвет и количество кг', 'error'); return; }
    report.items = items;
  }

  if (isEditing) {
    Storage.updateReport(editingReportId, report);
    toast('Запись обновлена', 'success');
  } else {
    Storage.addReport(report);
    toast('Запись добавлена', 'success');
  }

  const listDateEl = document.getElementById('listDate');
  if (listDateEl) listDateEl.value = reportDate;

  exitEditMode();
  document.getElementById('reportForm').reset();
  document.getElementById('reportDate').value = todayStr();
  populateSelects();
  renderEmployeesCheckboxes();
  setDefaultShiftTimes();
  onCategoryChange();
  renderTodayReports();
  Storage.syncToSheets();
}

// ===== РЕДАКТИРОВАНИЕ ОТЧЁТОВ =====

function setEditMode(on) {
  const title = document.getElementById('reportFormTitle');
  const submitBtn = document.getElementById('reportSubmitBtn');
  const cancelBtn = document.getElementById('reportCancelBtn');
  if (on) {
    title.textContent = '✏️ Редактирование записи';
    submitBtn.textContent = '💾 Сохранить изменения';
    cancelBtn.style.display = 'block';
  } else {
    title.textContent = 'Добавить выполненную работу';
    submitBtn.textContent = '➕ Добавить в отчёт';
    cancelBtn.style.display = 'none';
  }
}

function exitEditMode() {
  editingReportId = null;
  setEditMode(false);
}

function startEditReport(id) {
  const r = Storage.getReportById(id);
  if (!r) { toast('Запись не найдена', 'error'); return; }

  editingReportId = id;
  setEditMode(true);

  populateSelects();
  document.getElementById('reportDate').value = r.date || todayStr();
  document.getElementById('reportCategory').value = r.categoryId || '';
  onCategoryChange();

  if (Array.isArray(r.items) && r.items.length) {
    renderColorRows(r.items.map(i => ({ color: i.color, kg: i.kg })));
  }

  document.getElementById('reportShiftStart').value = r.shiftStart || '08:00';
  document.getElementById('reportShiftEnd').value = r.shiftEnd || '18:00';
  document.getElementById('reportDescription').value = r.description || '';
  renderEmployeesCheckboxes(r.employeeIds || []);

  const listDateEl = document.getElementById('listDate');
  if (listDateEl) listDateEl.value = r.date || todayStr();

  document.getElementById('tab-report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  toast('Редактирование записи — внесите изменения и сохраните', 'success');
}

function cancelEditReport() {
  exitEditMode();
  document.getElementById('reportForm').reset();
  document.getElementById('reportDate').value = todayStr();
  populateSelects();
  renderEmployeesCheckboxes();
  setDefaultShiftTimes();
  onCategoryChange();
  toast('Редактирование отменено');
}

function deleteReport(id) {
  if (!confirm('Удалить эту запись?')) return;
  Storage.removeReport(id);
  if (editingReportId === id) {
    cancelEditReport();
  }
  renderTodayReports();
  toast('Запись удалена');
}

function reportInvolvesEmployee(r, employeeId) {
  if (r.employeeIds && Array.isArray(r.employeeIds)) return r.employeeIds.includes(employeeId);
  return r.employeeId === employeeId;
}

function getListDate() {
  const el = document.getElementById('listDate');
  return (el && el.value) ? el.value : todayStr();
}

function onListDateChange() {
  renderTodayReports();
}

function onReportDateChange() {
  const d = document.getElementById('reportDate').value;
  if (d && d > todayStr()) {
    toast('Нельзя создать отчёт на будущую дату', 'error');
    document.getElementById('reportDate').value = todayStr();
  }
}

function renderTodayReports() {
  const container = document.getElementById('todayReports');
  const countEl = document.getElementById('todayCount');
  const listDate = getListDate();

  const labelEl = document.getElementById('listDateLabel');
  if (labelEl) labelEl.textContent = listDate === todayStr() ? 'сегодня' : formatDateShort(listDate);

  const filterEmp = document.getElementById('filterEmployee').value;
  const filterCat = document.getElementById('filterCategory').value;

  let reports = Storage.getReportsByDate(listDate);
  if (filterEmp) reports = reports.filter(r => reportInvolvesEmployee(r, filterEmp));
  if (filterCat) reports = reports.filter(r => r.categoryId === filterCat);

  reports.sort((a, b) => b.createdAt - a.createdAt);
  countEl.textContent = reports.length;

  if (reports.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📝</div>
        <p>Записей за ${formatDateShort(listDate)} нет.<br>Добавьте выполненную работу!</p>
      </div>`;
    return;
  }

  container.innerHTML = reports.map(r => {
    const names = (r.employeeIds || []).map(id => {
      const emp = getEmployeeById(id);
      return emp ? emp.name : '—';
    });
    const catColor = getCatColor(r.categoryId);
    const catName = getCatName(r.categoryId);
    const shiftMin = calcShiftMinutes(r.shiftStart, r.shiftEnd);
    const items = reportItems(r);
    const edited = r.updatedAt ? `<span class="report-item-edited" title="Изменено ${new Date(r.updatedAt).toLocaleString('ru-RU')}">изм. ${timeAgo(r.updatedAt)}</span>` : '';

    let extra = `<div class="report-item-duration">🕒 ${r.shiftStart || '?'} — ${r.shiftEnd || '?'} · ${formatDuration(shiftMin)}</div>`;
    if (items.length) {
      const total = reportTotalKg(r);
      const bits = items.map(i => `<span class="report-item-chip">🎨 ${escHtml(i.color)} — <b>${formatKg(i.kg)}</b></span>`).join('');
      extra += `<div class="report-item-extra">${bits}<span class="report-item-total">Итого: <b>${formatKg(total)}</b></span></div>`;
    }

    return `
      <div class="report-item ${editingReportId === r.id ? 'report-item-editing' : ''}">
        <div class="report-item-body">
          <div class="report-item-header">
            <span class="category-tag" style="background:${catColor}22;color:${catColor};">${escHtml(catName)}</span>
            <span class="report-item-time">${timeAgo(r.createdAt)}</span>
            ${edited}
          </div>
          <div class="report-item-names">👥 ${names.map(escHtml).join(', ')}</div>
          ${r.description ? `<div class="report-item-desc">${escHtml(r.description)}</div>` : ''}
          ${extra}
        </div>
        <div class="report-item-actions">
          <button class="btn-icon" onclick="startEditReport('${r.id}')" title="Редактировать">✏️</button>
          <button class="btn-icon report-item-delete" onclick="deleteReport('${r.id}')" title="Удалить">🗑</button>
        </div>
      </div>`;
  }).join('');
}

// ===== ЗАДАЧИ =====

function addTask(e) {
  e.preventDefault();
  const title = document.getElementById('taskTitle').value.trim();
  const assigneeId = document.getElementById('taskAssignee').value;
  const dueDate = document.getElementById('taskDueDate').value;
  const user = Storage.getCurrentUser();

  if (!title) { toast('Введите название задачи', 'error'); return; }

  Storage.addTask({
    title,
    assigneeId: assigneeId || null,
    dueDate: dueDate || null,
    createdByName: user ? user.name : '',
  });

  document.getElementById('taskForm').reset();
  populateSelects();
  renderTasks();
  updateTasksBadge();
  toast('Задача добавлена', 'success');
  Storage.syncToSheets();
}

function toggleTaskDone(id) {
  const task = Storage.getTasks().find(t => t.id === id);
  if (!task) return;
  const newStatus = task.status === 'done' ? 'pending' : 'done';
  Storage.updateTask(id, { status: newStatus, completedAt: newStatus === 'done' ? Date.now() : null });
  renderTasks();
  updateTasksBadge();
}

function deleteTask(id) {
  if (!confirm('Удалить задачу?')) return;
  Storage.removeTask(id);
  renderTasks();
  updateTasksBadge();
}

function renderTasks() {
  const container = document.getElementById('tasksList');
  const filterStatus = document.getElementById('taskFilterStatus').value;
  const filterAssignee = document.getElementById('taskFilterAssignee').value;

  let tasks = Storage.getTasks();
  if (filterStatus !== 'all') tasks = tasks.filter(t => t.status === filterStatus);
  if (filterAssignee) tasks = tasks.filter(t => t.assigneeId === filterAssignee);

  tasks.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'done' ? 1 : -1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return b.createdAt - a.createdAt;
  });

  if (tasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">✅</div>
        <p>Задач нет.<br>Добавьте первую задачу!</p>
      </div>`;
    return;
  }

  const today = todayStr();

  container.innerHTML = tasks.map(t => {
    const assignee = t.assigneeId ? getEmployeeById(t.assigneeId) : null;
    const assigneeName = assignee ? assignee.name : 'Все';
    const isDone = t.status === 'done';
    const overdue = !isDone && t.dueDate && t.dueDate < today;
    return `
      <div class="task-item ${isDone ? 'task-done' : ''}">
        <label class="task-check">
          <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleTaskDone('${t.id}')">
          <span class="task-checkmark"></span>
        </label>
        <div class="task-body">
          <div class="task-title">${escHtml(t.title)}</div>
          <div class="task-meta">
            <span class="task-assignee">👤 ${escHtml(assigneeName)}</span>
            ${t.dueDate ? `<span class="${overdue ? 'task-overdue' : ''}">📅 ${formatDateShort(t.dueDate)}${overdue ? ' (просрочено)' : ''}</span>` : ''}
            ${t.createdByName ? `<span style="color:var(--text-muted);">от ${escHtml(t.createdByName)}</span>` : ''}
          </div>
        </div>
        <button class="btn-icon" onclick="deleteTask('${t.id}')" title="Удалить">🗑</button>
      </div>`;
  }).join('');
}

function updateTasksBadge() {
  const count = Storage.getTasks().filter(t => t.status === 'pending').length;
  const badge = document.getElementById('tasksBadge');
  if (count > 0) {
    badge.style.display = 'inline-block';
    badge.textContent = count;
  } else {
    badge.style.display = 'none';
  }
}

// ===== СВОДКА =====

function addDays(dateStr, days) {
  const d = strToDate(dateStr);
  d.setDate(d.getDate() + days);
  return dateToStr(d);
}

function getSummaryRange() {
  const period = document.getElementById('summaryPeriod').value || 'day';
  const from = document.getElementById('summaryDate').value || todayStr();
  let to = from;
  if (period === 'week') {
    to = addDays(from, 6);
  } else if (period === 'month') {
    to = addDays(from, 29);
  } else if (period === 'custom') {
    const toEl = document.getElementById('summaryDateTo');
    to = (toEl && toEl.value) ? toEl.value : from;
    if (to < from) { const t = from; to = from; }
  }
  return { period, from, to: to < from ? from : to };
}

function getReportsInRange(from, to) {
  return Storage.getReports().filter(r => r.date >= from && r.date <= to);
}

function formatRangeLabel(from, to) {
  if (from === to) {
    const d = strToDate(from);
    const weekdays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    return `${weekdays[d.getDay()]}, ${formatDateShort(from)}.${d.getFullYear()}`;
  }
  return `Период: ${formatDateShort(from)} — ${formatDateShort(to)} (${Math.round((strToDate(to) - strToDate(from)) / 86400000) + 1} дн.)`;
}

function onSummaryPeriodChange() {
  const period = document.getElementById('summaryPeriod').value;
  const toWrap = document.getElementById('summaryDateToWrap');
  if (toWrap) toWrap.style.display = period === 'custom' ? 'inline' : 'none';
  renderSummary();
}

function getColorAggregates(reports, catType) {
  const result = {};
  reports.forEach(r => {
    if (getCatType(r.categoryId) !== catType) return;
    reportItems(r).forEach(item => {
      const color = item.color || 'Не указан';
      result[color] = (result[color] || 0) + (parseFloat(item.kg) || 0);
    });
  });
  return result;
}

function renderColorBreakdown(title, icon, aggregates) {
  const keys = Object.keys(aggregates);
  if (!keys.length) return '';
  const total = keys.reduce((s, k) => s + aggregates[k], 0);
  const rows = keys.map(color => {
    const pct = Math.round((aggregates[color] / total) * 100);
    return `
      <div class="summary-bar-row">
        <div class="summary-bar-label">${escHtml(color)}</div>
        <div class="summary-bar-track">
          <div class="summary-bar-fill" style="width:${Math.max(pct, 8)}%;">${formatKg(aggregates[color])}</div>
        </div>
      </div>`;
  }).join('');
  return `
    <div class="summary-section-title">${icon} ${title} — итого ${formatKg(total)}</div>
    <div class="summary-by-category">${rows}</div>`;
}

function renderSummary() {
  const range = getSummaryRange();
  const reports = getReportsInRange(range.from, range.to);

  const statsEl = document.getElementById('summaryStats');
  const byColorEl = document.getElementById('summaryByColor');
  const byCatEl = document.getElementById('summaryByCategory');
  const tableEl = document.getElementById('summaryTable');
  const labelEl = document.getElementById('summaryPeriodLabel');

  if (labelEl) labelEl.textContent = formatRangeLabel(range.from, range.to);

  const categories = Storage.getCategories();

  const totalMinutes = reports.reduce((s, r) => s + calcShiftMinutes(r.shiftStart, r.shiftEnd), 0);
  const paintedAgg = getColorAggregates(reports, 'painting');
  const packedAgg = getColorAggregates(reports, 'packing');
  const totalPainted = Object.values(paintedAgg).reduce((s, v) => s + v, 0);
  const totalPacked = Object.values(packedAgg).reduce((s, v) => s + v, 0);

  const employeesOnShift = new Set();
  reports.forEach(r => (r.employeeIds || []).forEach(id => employeesOnShift.add(id)));

  statsEl.innerHTML = `
    <div class="stat-card"><div class="stat-value">${reports.length}</div><div class="stat-label">Записей</div></div>
    <div class="stat-card"><div class="stat-value">${employeesOnShift.size}</div><div class="stat-label">Сотрудников на смене</div></div>
    <div class="stat-card"><div class="stat-value">${formatKg(totalPainted) || '—'}</div><div class="stat-label">Покрашено</div></div>
    <div class="stat-card"><div class="stat-value">${formatKg(totalPacked) || '—'}</div><div class="stat-label">Зафасовано</div></div>
    <div class="stat-card"><div class="stat-value">${formatDuration(totalMinutes)}</div><div class="stat-label">Общее время смен</div></div>
  `;

  byColorEl.innerHTML =
    renderColorBreakdown('Покрашено по цветам', '🎨', paintedAgg) +
    renderColorBreakdown('Зафасовано по цветам', '📦', packedAgg);

  const byCat = {};
  reports.forEach(r => {
    if (!byCat[r.categoryId]) byCat[r.categoryId] = { count: 0, minutes: 0, kg: 0 };
    byCat[r.categoryId].count++;
    byCat[r.categoryId].minutes += calcShiftMinutes(r.shiftStart, r.shiftEnd);
    byCat[r.categoryId].kg += reportTotalKg(r);
  });

  const maxCatVal = Math.max(...Object.values(byCat).map(v => Math.max(v.minutes, 1)), 1);
  byCatEl.innerHTML = '<div class="summary-section-title">По категориям работ</div>' +
    (Object.keys(byCat).length ? categories.filter(c => byCat[c.id]).map(c => {
      const v = byCat[c.id];
      const pct = Math.round((v.minutes / maxCatVal) * 100);
      const kgStr = v.kg ? ` · ${formatKg(v.kg)}` : '';
      return `
        <div class="summary-bar-row">
          <div class="summary-bar-label">${escHtml(c.name)}</div>
          <div class="summary-bar-track">
            <div class="summary-bar-fill" style="width:${pct}%;background:${c.color};">${v.count} зап. · ${formatDuration(v.minutes)}${kgStr}</div>
          </div>
        </div>`;
    }).join('') : '<p style="color:var(--text-muted);">Нет данных</p>');

  const sorted = [...reports].sort((a, b) => (b.date + b.shiftStart) < (a.date + a.shiftStart) ? -1 : 1);
  tableEl.innerHTML = `
    <thead><tr>
      <th>Дата</th><th>Категория</th><th>Смена</th><th>Цвета и кг</th><th>Сотрудники</th><th>Описание</th><th></th>
    </tr></thead>
    <tbody>
      ${sorted.length ? sorted.map(r => {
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
          <td style="white-space:nowrap;">${r.shiftStart || '?'}—${r.shiftEnd || '?'}</td>
          <td>${itemsHtml}</td>
          <td>${escHtml(names)}</td>
          <td>${escHtml(r.description || '—')}</td>
          <td><button class="btn-icon" onclick="switchTab('report');startEditReport('${r.id}')" title="Редактировать">✏️</button></td>
        </tr>`;
      }).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">Нет записей за выбранный период</td></tr>'}
    </tbody>`;
}

// ===== ГРАФИК СМЕН =====

function renderSchedule() {
  const grid = document.getElementById('scheduleGrid');
  const employees = Storage.getEmployees();
  const schedule = Storage.getSchedule();

  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + i);
    weekDays.push(d);
  }

  const endWeek = new Date(weekDays[6]);
  const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  document.getElementById('weekRange').textContent =
    `${weekDays[0].getDate()} ${months[weekDays[0].getMonth()]} — ${endWeek.getDate()} ${months[endWeek.getMonth()]}`;

  const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const todayD = todayStr();

  let html = '<table class="schedule-table"><thead><tr><th>Сотрудник</th>';
  weekDays.forEach((d, i) => {
    const ds = dateToStr(d);
    const isToday = ds === todayD;
    html += `<th${isToday ? ' style="color:var(--primary);"' : ''}>${weekdays[i]}<br><small>${d.getDate()}.${d.getMonth() + 1}</small></th>`;
  });
  html += '</tr></thead><tbody>';

  if (employees.length === 0) {
    html += '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:24px;">Добавьте сотрудников в настройках</td></tr>';
  } else {
    employees.forEach(emp => {
      html += `<tr><td class="emp-name">${escHtml(emp.name)}</td>`;
      weekDays.forEach(d => {
        const ds = dateToStr(d);
        const shift = schedule.find(s => s.employeeId === emp.id && s.date === ds);
        const isToday = ds === todayD;
        let cellClass = 'schedule-cell';
        let label = '';
        if (shift) {
          cellClass += ' ' + shift.shiftType;
          label = shift.shiftType === 'day' ? '✓' : 'В';
        }
        html += `<td><div class="${cellClass}${isToday ? ' today' : ''}" onclick="cycleShift('${emp.id}','${ds}')" title="Нажмите для переключения">${label}</div></td>`;
      });
      html += '</tr>';
    });
  }
  html += '</tbody></table>';
  grid.innerHTML = html;
}

function cycleShift(employeeId, date) {
  const current = Storage.getShift(employeeId, date);
  const order = [null, 'day', 'off'];
  const idx = current ? order.indexOf(current.shiftType) : 0;
  const next = order[(idx + 1) % order.length];
  Storage.setShift(employeeId, date, next);
  renderSchedule();
}

function prevWeek() {
  currentWeekStart.setDate(currentWeekStart.getDate() - 7);
  renderSchedule();
}

function nextWeek() {
  currentWeekStart.setDate(currentWeekStart.getDate() + 7);
  renderSchedule();
}

function openAssignModal() {
  populateSelects();
  document.getElementById('assignModal').style.display = 'flex';
  document.getElementById('assignDate').value = todayStr();
}

function closeAssignModal(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('assignModal').style.display = 'none';
}

function assignShift() {
  const empId = document.getElementById('assignEmployee').value;
  const date = document.getElementById('assignDate').value;
  const shift = document.getElementById('assignShift').value;
  if (!empId || !date) { toast('Заполните все поля', 'error'); return; }
  Storage.setShift(empId, date, shift);
  closeAssignModal();
  renderSchedule();
  toast('Смена назначена', 'success');
}

// ===== НАПОМИНАНИЯ =====

function checkShiftReminder() {
  const user = Storage.getCurrentUser();
  if (!user) return;
  const today = todayStr();
  if (Storage.getReminderShown(today)) {
    showReminderBanner(user, today);
    return;
  }
  Storage.setReminderShown(today);
  showReminderBanner(user, today);
}

function showReminderBanner(user, dateStr) {
  const banner = document.getElementById('reminderBanner');
  const shift = Storage.getShift(user.id, dateStr);
  const weekdays = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
  const d = new Date();

  let text, icon, cls;
  if (!shift) {
    text = `Сегодня (${weekdays[d.getDay()]}) смена не назначена. Уточните у руководителя.`;
    icon = '⚠️'; cls = 'reminder-warn';
  } else if (shift.shiftType === 'day') {
    text = `Напоминаем: сегодня (${weekdays[d.getDay()]}) ваша рабочая смена!`;
    icon = '🔔'; cls = 'reminder-info';
  } else {
    text = `Сегодня (${weekdays[d.getDay()]}) у вас выходной. Хорошего отдыха!`;
    icon = '🌴'; cls = 'reminder-off';
  }

  banner.className = 'reminder-banner ' + cls;
  banner.innerHTML = `<span>${icon} ${escHtml(text)}</span><button class="btn-icon" onclick="dismissReminder()">✕</button>`;
  banner.style.display = 'flex';

  if (shift && shift.shiftType === 'day') {
    toast(text, 'success');
  }
}

function dismissReminder() {
  document.getElementById('reminderBanner').style.display = 'none';
}

// ===== ЧАТ =====

function renderChat() {
  const container = document.getElementById('chatMessages');
  const messages = Storage.getChatMessages();
  const currentUser = Storage.getCurrentUser();

  if (messages.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="margin:auto;">
        <div class="empty-state-icon">💬</div>
        <p>Сообщений пока нет.<br>Начните общение!</p>
      </div>`;
    return;
  }

  container.innerHTML = messages.map(m => {
    const isMine = currentUser && m.employeeId === currentUser.id;
    return `
      <div class="chat-msg ${isMine ? 'mine' : 'other'}">
        ${!isMine ? `<div class="chat-msg-author">${escHtml(m.employeeName)}</div>` : ''}
        ${escHtml(m.text)}
        <div class="chat-msg-time">${formatChatTime(m.timestamp)}</div>
      </div>`;
  }).join('');

  container.scrollTop = container.scrollHeight;
}

function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  const user = Storage.getCurrentUser();
  if (!user) { toast('Войдите как сотрудник', 'error'); return; }
  Storage.addChatMessage(user.id, user.name, text);
  input.value = '';
  renderChat();
  markChatRead();
}

function markChatRead() {
  Storage.setChatReadTimestamp(Date.now());
  updateChatBadge();
}

function updateChatBadge() {
  const lastRead = Storage.getChatReadTimestamp();
  const unread = Storage.getChatMessages().filter(m => m.timestamp > lastRead).length;
  const badge = document.getElementById('chatBadge');
  if (unread > 0) {
    badge.style.display = 'inline-block';
    badge.textContent = unread;
  } else {
    badge.style.display = 'none';
  }
}

// ===== НАСТРОЙКИ =====

function openSettings() {
  renderSettingsEmployees();
  renderSettingsCategories();
  renderSettingsColors();
  document.getElementById('sheetsUrl').value = Storage.getSheetsUrl();
  document.getElementById('settingsModal').style.display = 'flex';
}

function closeSettings(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('settingsModal').style.display = 'none';
}

function renderSettingsEmployees() {
  const list = document.getElementById('settingsEmployeeList');
  const employees = Storage.getEmployees();
  list.innerHTML = employees.length ? employees.map(e => `
    <div class="settings-item">
      <div class="settings-item-name">
        <span class="user-avatar" style="width:28px;height:28px;font-size:12px;">${getInitials(e.name)}</span>
        ${escHtml(e.name)}
      </div>
      <div class="settings-item-actions">
        <button class="btn btn-outline btn-sm" onclick="editPassword('${e.id}')">🔑 Пароль</button>
        <button class="btn-icon" onclick="removeEmployee('${e.id}')" title="Удалить">🗑</button>
      </div>
    </div>
  `).join('') : '<p style="color:var(--text-muted);font-size:14px;">Нет сотрудников</p>';
}

function editPassword(empId) {
  const emp = getEmployeeById(empId);
  if (!emp) return;
  const newPwd = prompt(`Новый пароль для "${emp.name}":`, emp.password || Storage.DEFAULT_PASSWORD);
  if (newPwd === null) return;
  if (newPwd.trim().length < 1) { toast('Пароль не может быть пустым', 'error'); return; }
  Storage.updateEmployee(empId, { password: newPwd.trim() });
  toast('Пароль изменён', 'success');
}

function renderSettingsCategories() {
  const list = document.getElementById('settingsCategoryList');
  const categories = Storage.getCategories();
  const typeLabels = { painting: 'Покраска', packing: 'Фасовка', standard: 'Обычная' };
  list.innerHTML = categories.length ? categories.map(c => `
    <div class="settings-item">
      <div class="settings-item-name">
        <span style="width:14px;height:14px;border-radius:4px;background:${c.color};display:inline-block;"></span>
        ${escHtml(c.name)}
        <span class="cat-type-badge">${typeLabels[c.type] || 'Обычная'}</span>
      </div>
      <button class="btn-icon" onclick="removeCategory('${c.id}')" title="Удалить">🗑</button>
    </div>
  `).join('') : '<p style="color:var(--text-muted);font-size:14px;">Нет категорий</p>';
}

function addEmployeeFromSettings() {
  const name = document.getElementById('settingsNewEmployee').value.trim();
  const pwd = document.getElementById('settingsNewEmployeePwd').value || Storage.DEFAULT_PASSWORD;
  if (!name) { toast('Введите имя', 'error'); return; }
  Storage.addEmployee(name, pwd);
  document.getElementById('settingsNewEmployee').value = '';
  document.getElementById('settingsNewEmployeePwd').value = '';
  renderSettingsEmployees();
  populateSelects();
  renderEmployeesCheckboxes();
  toast('Сотрудник добавлен. Пароль: ' + pwd, 'success');
}

function removeEmployee(id) {
  if (!confirm('Удалить сотрудника?')) return;
  Storage.removeEmployee(id);
  renderSettingsEmployees();
  populateSelects();
  renderEmployeesCheckboxes();
  toast('Сотрудник удалён');
}

function addCategoryFromSettings() {
  const name = document.getElementById('settingsNewCategory').value.trim();
  const type = document.getElementById('settingsNewCategoryType').value;
  if (!name) { toast('Введите название', 'error'); return; }
  Storage.addCategory(name, type);
  document.getElementById('settingsNewCategory').value = '';
  renderSettingsCategories();
  populateSelects();
  toast('Категория добавлена', 'success');
}

function removeCategory(id) {
  if (!confirm('Удалить категорию?')) return;
  Storage.removeCategory(id);
  renderSettingsCategories();
  populateSelects();
  toast('Категория удалена');
}

// ===== ЦВЕТА =====

function renderSettingsColors() {
  const list = document.getElementById('settingsColorList');
  const colors = Storage.getColors();
  if (!colors.length) {
    list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">Нет цветов. Добавьте хотя бы один.</p>';
    return;
  }
  list.innerHTML = colors.map(c => {
    const usage = Storage.colorUsageCount(c);
    return `
      <div class="settings-item">
        <div class="settings-item-name">
          <span class="color-swatch" style="background:${cssColorByName(c)};" title="${escHtml(c)}"></span>
          ${escHtml(c)}
          ${usage ? `<span class="cat-type-badge">в ${usage} зап.</span>` : ''}
        </div>
        <button class="btn-icon" onclick="removeColor('${escHtml(c)}')" title="Удалить цвет">🗑</button>
      </div>`;
  }).join('');
}

function addColorFromSettings() {
  const input = document.getElementById('settingsNewColor');
  const result = Storage.addColor(input.value);
  if (!result.ok) { toast(result.error, 'error'); return; }
  input.value = '';
  renderSettingsColors();
  onCategoryChange();
  toast('Цвет добавлен', 'success');
  Storage.syncToSheets();
}

function removeColor(name) {
  const usage = Storage.colorUsageCount(name);
  const msg = usage
    ? `Удалить цвет "${name}"? Он использован в ${usage} записях — старые записи сохранятся.`
    : `Удалить цвет "${name}"?`;
  if (!confirm(msg)) return;
  if (Storage.getColors().length <= 1) {
    toast('Должен остаться хотя бы один цвет', 'error');
    return;
  }
  Storage.removeColor(name);
  renderSettingsColors();
  onCategoryChange();
  toast('Цвет удалён');
  Storage.syncToSheets();
}

const COLOR_NAME_TO_HEX = {
  'красный': '#ef4444', 'оранжевый': '#f97316', 'жёлтый': '#facc15', 'желтый': '#facc15',
  'зелёный': '#22c55e', 'зеленый': '#22c55e', 'голубой': '#38bdf8', 'синий': '#3b82f6',
  'фиолетовый': '#8b5cf6', 'белый': '#f8fafc', 'чёрный': '#1e293b', 'черный': '#1e293b',
  'серый': '#94a3b8', 'коричневый': '#92400e', 'бежевый': '#d6bfa5', 'розовый': '#ec4899',
  'бордовый': '#9f1239',
};

function cssColorByName(name) {
  return COLOR_NAME_TO_HEX[(name || '').trim().toLowerCase()] || '#64748b';
}

function saveSheetsUrl() {
  const url = document.getElementById('sheetsUrl').value.trim();
  Storage.setSheetsUrl(url);
  const status = document.getElementById('syncStatus');
  if (!url) { status.className = 'sync-status'; status.textContent = 'URL очищен'; return; }
  status.className = 'sync-status ok';
  status.textContent = '✓ URL сохранён. Синхронизация будет работать после развертывания Apps Script.';
  toast('URL сохранён', 'success');
}

document.addEventListener('DOMContentLoaded', init);

setInterval(updateChatBadge, 10000);
setInterval(checkShiftReminder, 300000);
