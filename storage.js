'use strict';

const Storage = (() => {

  const KEYS = {
    employees: 'sr_employees',
    categories: 'sr_categories',
    reports: 'sr_reports',
    schedule: 'sr_schedule',
    chat: 'sr_chat',
    tasks: 'sr_tasks',
    colors: 'sr_colors',
    currentUser: 'sr_current_user',
    sheetsUrl: 'sr_sheets_url',
    chatRead: 'sr_chat_read',
    reminderShown: 'sr_reminder_shown',
  };

  const DEFAULT_CATEGORIES = [
    { id: 'cat_paint',  name: 'Покраска',         color: '#6366f1', type: 'painting' },
    { id: 'cat_pack',   name: 'Фасовка',          color: '#10b981', type: 'packing' },
    { id: 'cat_repair', name: 'Ремонт / наладка', color: '#f59e0b', type: 'standard' },
    { id: 'cat_service',name: 'Обслуживание',     color: '#06b6d4', type: 'standard' },
    { id: 'cat_clean',  name: 'Уборка',           color: '#ec4899', type: 'standard' },
    { id: 'cat_docs',   name: 'Документы',        color: '#8b5cf6', type: 'standard' },
    { id: 'cat_other',  name: 'Прочее',           color: '#94a3b8', type: 'standard' },
  ];

  const DEFAULT_COLORS = [
    'Красный', 'Оранжевый', 'Жёлтый', 'Зелёный', 'Голубой',
    'Синий', 'Фиолетовый', 'Белый', 'Чёрный', 'Серый',
    'Коричневый', 'Бежевый', 'Розовый', 'Бордовый',
  ];

  const DEFAULT_PASSWORD = '1234';

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function ensureDefaults() {
    if (!localStorage.getItem(KEYS.employees)) write(KEYS.employees, []);
    if (!localStorage.getItem(KEYS.categories)) write(KEYS.categories, DEFAULT_CATEGORIES);
    if (!localStorage.getItem(KEYS.reports)) write(KEYS.reports, []);
    if (!localStorage.getItem(KEYS.schedule)) write(KEYS.schedule, []);
    if (!localStorage.getItem(KEYS.chat)) write(KEYS.chat, []);
    if (!localStorage.getItem(KEYS.tasks)) write(KEYS.tasks, []);
    if (!localStorage.getItem(KEYS.colors)) write(KEYS.colors, DEFAULT_COLORS);
  }

  function migrateEmployees() {
    const list = read(KEYS.employees, []);
    let changed = false;
    list.forEach(e => {
      if (e.password === undefined) { e.password = DEFAULT_PASSWORD; changed = true; }
    });
    if (changed) write(KEYS.employees, list);
  }

  function migrateReports() {
    const list = read(KEYS.reports, []);
    let changed = false;
    list.forEach(r => {
      if (!r.date) {
        const d = new Date(r.createdAt || Date.now());
        r.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        changed = true;
      }
    });
    if (changed) write(KEYS.reports, list);
  }

  function reportItems(r) {
    if (Array.isArray(r.items)) return r.items;
    if (r.color || r.quantityKg) return [{ color: r.color, kg: parseFloat(r.quantityKg) || 0 }];
    return [];
  }

  return {
    init() { ensureDefaults(); migrateEmployees(); migrateReports(); },
    uid,
    DEFAULT_COLORS,
    DEFAULT_PASSWORD,

    getColors() { return read(KEYS.colors, DEFAULT_COLORS); },
    addColor(name) {
      const name_ = name.trim();
      if (!name_) return { ok: false, error: 'Введите название цвета' };
      const list = this.getColors();
      if (list.some(c => c.toLowerCase() === name_.toLowerCase())) {
        return { ok: false, error: 'Такой цвет уже есть' };
      }
      list.push(name_);
      write(KEYS.colors, list);
      return { ok: true, color: name_ };
    },
    removeColor(name) {
      write(KEYS.colors, this.getColors().filter(c => c !== name));
    },
    colorUsageCount(name) {
      let count = 0;
      this.getReports().forEach(r => {
        reportItems(r).forEach(i => { if (i.color === name) count++; });
      });
      return count;
    },

    getEmployees() { return read(KEYS.employees, []); },
    addEmployee(name, password) {
      const list = this.getEmployees();
      const emp = { id: uid(), name: name.trim(), password: password || DEFAULT_PASSWORD };
      list.push(emp);
      write(KEYS.employees, list);
      return emp;
    },
    updateEmployee(id, updates) {
      const list = this.getEmployees();
      const idx = list.findIndex(e => e.id === id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...updates }; write(KEYS.employees, list); }
    },
    removeEmployee(id) {
      write(KEYS.employees, this.getEmployees().filter(e => e.id !== id));
    },

    getCategories() { return read(KEYS.categories, []); },
    addCategory(name, type) {
      const list = this.getCategories();
      const cat = { id: uid(), name: name.trim(), color: '#4f46e5', type: type || 'standard' };
      list.push(cat);
      write(KEYS.categories, list);
      return cat;
    },
    removeCategory(id) {
      write(KEYS.categories, this.getCategories().filter(c => c.id !== id));
    },

    getReports() { return read(KEYS.reports, []); },
    getReportById(id) { return this.getReports().find(r => r.id === id) || null; },
    getReportsByDate(dateStr) {
      return this.getReports().filter(r => r.date === dateStr);
    },
    addReport(report) {
      const list = this.getReports();
      const entry = { id: uid(), createdAt: Date.now(), ...report };
      list.push(entry);
      write(KEYS.reports, list);
      return entry;
    },
    updateReport(id, updates) {
      const list = this.getReports();
      const idx = list.findIndex(r => r.id === id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...updates, updatedAt: Date.now() };
        write(KEYS.reports, list);
        return list[idx];
      }
      return null;
    },
    removeReport(id) {
      write(KEYS.reports, this.getReports().filter(r => r.id !== id));
    },

    getSchedule() { return read(KEYS.schedule, []); },
    setShift(employeeId, date, shiftType) {
      let list = this.getSchedule();
      list = list.filter(s => !(s.employeeId === employeeId && s.date === date));
      if (shiftType) list.push({ employeeId, date, shiftType });
      write(KEYS.schedule, list);
    },
    getShift(employeeId, date) {
      return this.getSchedule().find(s => s.employeeId === employeeId && s.date === date);
    },

    getChatMessages() { return read(KEYS.chat, []); },
    addChatMessage(employeeId, employeeName, text) {
      const list = this.getChatMessages();
      const msg = { id: uid(), employeeId, employeeName, text, timestamp: Date.now() };
      list.push(msg);
      if (list.length > 500) list.splice(0, list.length - 500);
      write(KEYS.chat, list);
      return msg;
    },

    getTasks() { return read(KEYS.tasks, []); },
    addTask(task) {
      const list = this.getTasks();
      const entry = { id: uid(), createdAt: Date.now(), status: 'pending', ...task };
      list.push(entry);
      write(KEYS.tasks, list);
      return entry;
    },
    updateTask(id, updates) {
      const list = this.getTasks();
      const idx = list.findIndex(t => t.id === id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...updates }; write(KEYS.tasks, list); }
    },
    removeTask(id) {
      write(KEYS.tasks, this.getTasks().filter(t => t.id !== id));
    },

    getCurrentUser() { return read(KEYS.currentUser, null); },
    setCurrentUser(user) { write(KEYS.currentUser, user); },
    clearCurrentUser() { localStorage.removeItem(KEYS.currentUser); },

    getSheetsUrl() { return localStorage.getItem(KEYS.sheetsUrl) || ''; },
    setSheetsUrl(url) { localStorage.setItem(KEYS.sheetsUrl, url); },

    getChatReadTimestamp() { return parseInt(localStorage.getItem(KEYS.chatRead) || '0', 10); },
    setChatReadTimestamp(ts) { localStorage.setItem(KEYS.chatRead, String(ts)); },

    getReminderShown(dateStr) {
      const data = read(KEYS.reminderShown, {});
      return data[dateStr] === true;
    },
    setReminderShown(dateStr) {
      const data = read(KEYS.reminderShown, {});
      data[dateStr] = true;
      write(KEYS.reminderShown, data);
    },

    async syncToSheets() {
      const url = this.getSheetsUrl();
      if (!url) return { ok: false, error: 'URL не задан' };
      const payload = {
        employees: this.getEmployees(),
        categories: this.getCategories(),
        reports: this.getReports(),
        schedule: this.getSchedule(),
        chat: this.getChatMessages(),
        tasks: this.getTasks(),
      };
      try {
        await fetch(url, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'sync', data: payload }),
        });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    async loadFromSheets() {
      const url = this.getSheetsUrl();
      if (!url) return { ok: false, error: 'URL не задан' };
      try {
        const res = await fetch(url + '?action=get');
        const data = await res.json();
        if (data.employees) write(KEYS.employees, data.employees);
        if (data.categories) write(KEYS.categories, data.categories);
        if (data.reports) write(KEYS.reports, data.reports);
        if (data.schedule) write(KEYS.schedule, data.schedule);
        if (data.chat) write(KEYS.chat, data.chat);
        if (data.tasks) write(KEYS.tasks, data.tasks);
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    exportAll() {
      return {
        employees: this.getEmployees(),
        categories: this.getCategories(),
        reports: this.getReports(),
        schedule: this.getSchedule(),
        chat: this.getChatMessages(),
        tasks: this.getTasks(),
        exportedAt: new Date().toISOString(),
      };
    },
  };
})();
