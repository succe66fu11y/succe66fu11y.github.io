/**
 * ============================================================
 *  Google Apps Script — бэкенд для "Отчёт по смене"
 * ============================================================
 *
 *  ИНСТРУКЦИЯ ПО ПОДКЛЮЧЕНИЮ:
 *
 *  1. Откройте https://sheets.google.com и создайте новую таблицу.
 *  2. В меню таблицы: Расширения → Apps Script.
 *  3. Удалите весь код в редакторе и вставьте этот файл целиком.
 *  4. Нажмите ▶ Выполнить функцию setup() один раз (создаст листы).
 *  5. Нажмите "Начать развертывание" → "Новое развертывание".
 *  6. Тип: "Веб-приложение".
 *  7. Выполнять от имени: "Меня".
 *  8. Доступ: "Все".
 *  9. Нажмите "Начать развертывание", авторизуйтесь.
 * 10. Скопируйте URL веб-приложения.
 * 11. Вставьте URL в настройках приложения (⚙️ Настройки → Google Sheets).
 *
 * ============================================================
 */

const SHEET_REPORTS   = 'Отчёты';
const SHEET_EMPLOYEES = 'Сотрудники';
const SHEET_CATEGORIES= 'Категории';
const SHEET_SCHEDULE  = 'График';
const SHEET_CHAT      = 'Чат';
const SHEET_TASKS     = 'Задачи';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'get';
  if (action === 'get') return json(getAllData());
  return json({ error: 'Unknown action' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'sync') {
      syncData(body.data);
      return json({ ok: true });
    }
    if (body.action === 'addReport') {
      addReportRow(body.report);
      return json({ ok: true });
    }
    return json({ error: 'Unknown action' });
  } catch (err) {
    return json({ error: err.toString() });
  }
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSS() { return SpreadsheetApp.getActiveSpreadsheet(); }

function ensureSheet(name, headers) {
  const ss = getSS();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getAllData() {
  ensureSheets();
  return {
    employees:  readSheet(SHEET_EMPLOYEES),
    categories: readSheet(SHEET_CATEGORIES),
    reports:    readSheet(SHEET_REPORTS),
    schedule:   readSheet(SHEET_SCHEDULE),
    chat:       readSheet(SHEET_CHAT),
    tasks:      readSheet(SHEET_TASKS),
  };
}

function readSheet(name) {
  const sheet = getSS().getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  return rows
    .filter(row => row[0] !== '')
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i]; });
      return obj;
    });
}

function syncData(data) {
  if (!data) return;
  if (data.employees)  rewriteSheet(SHEET_EMPLOYEES,  ['id', 'name', 'password'], data.employees);
  if (data.categories) rewriteSheet(SHEET_CATEGORIES, ['id', 'name', 'color', 'type'], data.categories);
  if (data.reports)    rewriteSheet(SHEET_REPORTS,    ['id', 'employeeIds', 'categoryId', 'description', 'shiftStart', 'shiftEnd', 'items', 'date', 'createdAt'], data.reports.map(normalizeReport));
  if (data.schedule)   rewriteSheet(SHEET_SCHEDULE,   ['employeeId', 'date', 'shiftType'], data.schedule);
  if (data.chat)       rewriteSheet(SHEET_CHAT,       ['id', 'employeeId', 'employeeName', 'text', 'timestamp'], data.chat);
  if (data.tasks)      rewriteSheet(SHEET_TASKS,      ['id', 'title', 'assigneeId', 'dueDate', 'status', 'createdByName', 'createdAt', 'completedAt'], data.tasks);
}

function normalizeReport(r) {
  const copy = { ...r };
  if (Array.isArray(copy.employeeIds)) copy.employeeIds = copy.employeeIds.join(', ');
  if (Array.isArray(copy.items)) {
    copy.items = copy.items.map(i => `${i.color}: ${i.kg} кг`).join('; ');
  } else if (copy.color || copy.quantityKg) {
    copy.items = `${copy.color || ''}: ${copy.quantityKg || 0} кг`;
  } else {
    copy.items = '';
  }
  return copy;
}

function rewriteSheet(name, headers, items) {
  const sheet = ensureSheet(name, headers);
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
  }
  if (!items || items.length === 0) return;
  const values = items.map(item => headers.map(h => item[h] !== undefined ? item[h] : ''));
  sheet.getRange(2, 1, values.length, headers.length).setValues(values);
}

function addReportRow(report) {
  const headers = ['id', 'employeeIds', 'categoryId', 'description', 'shiftStart', 'shiftEnd', 'items', 'date', 'createdAt'];
  const sheet = ensureSheet(SHEET_REPORTS, headers);
  sheet.appendRow(headers.map(h => report[h] !== undefined ? report[h] : ''));
}

function ensureSheets() {
  ensureSheet(SHEET_REPORTS,    ['id', 'employeeIds', 'categoryId', 'description', 'shiftStart', 'shiftEnd', 'items', 'date', 'createdAt']);
  ensureSheet(SHEET_EMPLOYEES,  ['id', 'name', 'password']);
  ensureSheet(SHEET_CATEGORIES, ['id', 'name', 'color', 'type']);
  ensureSheet(SHEET_SCHEDULE,   ['employeeId', 'date', 'shiftType']);
  ensureSheet(SHEET_CHAT,       ['id', 'employeeId', 'employeeName', 'text', 'timestamp']);
  ensureSheet(SHEET_TASKS,      ['id', 'title', 'assigneeId', 'dueDate', 'status', 'createdByName', 'createdAt', 'completedAt']);
}

/**
 * Ручной запуск для первоначального создания листов.
 */
function setup() {
  ensureSheets();
  SpreadsheetApp.getActiveSpreadsheet().toast('Листы созданы! Можно развертывать веб-приложение.');
}
