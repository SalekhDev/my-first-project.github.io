/* Финансовый обозреватель - основной JavaScript */
(function(){
  // --- Вспомогательные функции ---
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  const STORAGE_KEYS = {
    users: 'fo_users_v1',
    data: (userId) => `fo_data_v1_${userId}`,
    currentUser: 'fo_current_user_v1',
    theme: 'fo_theme'
  };

  function uid(prefix='id') {
    return prefix + Math.random().toString(36).slice(2, 9);
  }

  function nowDateInput() {
    return new Date().toISOString().slice(0, 10);
  }

  function moneyFormat(n) {
    return Number(n).toLocaleString('ru-RU') + ' ₽';
  }

  // --- Работа с localStorage ---
  function readUsers() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.users) || '[]');
  }

  function writeUsers(u) {
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(u));
  }

  function readData(userId) {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.data(userId)) || '{}');
  }

  function writeData(userId, data) {
    localStorage.setItem(STORAGE_KEYS.data(userId), JSON.stringify(data));
  }

  function setCurrentUser(id) {
    localStorage.setItem(STORAGE_KEYS.currentUser, id);
  }

  function getCurrentUser() {
    return localStorage.getItem(STORAGE_KEYS.currentUser);
  }

  function clearCurrentUser() {
    localStorage.removeItem(STORAGE_KEYS.currentUser);
  }

  // --- Категории по умолчанию ---
  const DEFAULT_CATEGORIES = {
    income: ['Зарплата', 'Стипендия', 'Подработка', 'Прочее'],
    expense: ['Еда', 'Транспорт', 'Жильё', 'Развлечения', 'Прочее']
  };

  // --- Аутентификация ---
  function register({name, email, password}) {
    const users = readUsers();
    if (users.find(u => u.email === email)) {
      throw new Error('Пользователь с таким email уже существует');
    }
    
    const id = uid('u_');
    users.push({id, name, email, password});
    writeUsers(users);
    
    // Инициализация данных пользователя
    const data = {
      categories: {
        income: [...DEFAULT_CATEGORIES.income],
        expense: [...DEFAULT_CATEGORIES.expense]
      },
      operations: []
    };
    writeData(id, data);
    setCurrentUser(id);
    return id;
  }

  function login({email, password}) {
    const users = readUsers();
    const user = users.find(u => u.email === email && u.password === password);
    if (!user) throw new Error('Неверные email или пароль');
    
    setCurrentUser(user.id);
    return user.id;
  }

  function logout() {
    clearCurrentUser();
  }

  function getUserInfo() {
    const id = getCurrentUser();
    if (!id) return null;
    
    const users = readUsers();
    return users.find(u => u.id === id) || null;
  }

  // --- Операции с данными ---
  function ensureData() {
    const id = getCurrentUser();
    if (!id) return null;
    
    const data = readData(id);
    if (!data.categories) {
      data.categories = {
        income: [...DEFAULT_CATEGORIES.income],
        expense: [...DEFAULT_CATEGORIES.expense]
      };
    }
    if (!data.operations) {
      data.operations = [];
    }
    writeData(id, data);
    return data;
  }

  function addOperation(operation) {
    const id = getCurrentUser();
    if (!id) throw new Error('Неавторизован');
    
    const data = ensureData();
    operation.id = uid('op_');
    data.operations.push(operation);
    writeData(id, data);
    return operation;
  }

  function updateOperation(operationId, patch) {
    const id = getCurrentUser();
    const data = ensureData();
    const index = data.operations.findIndex(o => o.id === operationId);
    
    if (index === -1) throw new Error('Операция не найдена');
    
    data.operations[index] = {...data.operations[index], ...patch};
    writeData(id, data);
  }

  function deleteOperation(operationId) {
    const id = getCurrentUser();
    const data = ensureData();
    data.operations = data.operations.filter(o => o.id !== operationId);
    writeData(id, data);
  }

  function addCategory(type, name) {
    const id = getCurrentUser();
    const data = ensureData();
    
    if (!data.categories[type]) {
      data.categories[type] = [];
    }
    if (!data.categories[type].includes(name)) {
      data.categories[type].push(name);
    }
    writeData(id, data);
  }

  function deleteCategory(type, name) {
    const id = getCurrentUser();
    const data = ensureData();
    data.categories[type] = data.categories[type].filter(c => c !== name);
    writeData(id, data);
  }

  // --- Экспорт/Импорт ---
  function exportJSON() {
    const id = getCurrentUser();
    const data = readData(id);
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finances_export.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportCSVAll() {
    const id = getCurrentUser();
    const data = readData(id);
    let csv = 'type,date,category,amount,description\n';
    
    data.operations.forEach(operation => {
      csv += `${operation.type},${operation.date},${operation.category},${operation.amount},"${(operation.desc || '').replace(/"/g, '""')}"\n`;
    });
    
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finances.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function importFile(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const id = getCurrentUser();
        
        if (file.name.endsWith('.json')) {
          const parsedData = JSON.parse(e.target.result);
          writeData(id, parsedData);
          alert('Импорт успешно выполнен');
          location.reload();
        } else if (file.name.endsWith('.csv')) {
          const data = ensureData();
          const lines = e.target.result.split(/\r?\n/).filter(Boolean);
          const headers = lines.shift().split(',');
          
          lines.forEach(line => {
            const parts = line.split(',');
            const type = parts[0];
            const date = parts[1];
            const category = parts[2];
            const amount = parseFloat(parts[3]) || 0;
            const desc = parts.slice(4).join(',').replace(/^"|"$/g, '');
            
            data.operations.push({
              id: uid('op_'),
              type,
              date,
              category,
              amount,
              desc
            });
          });
          
          writeData(id, data);
          alert('CSV импортирован');
          location.reload();
        } else {
          alert('Неподдерживаемый формат');
        }
      } catch (error) {
        alert('Ошибка импорта: ' + error.message);
      }
    };
    reader.readAsText(file);
  }

  // --- Управление темой ---
  function initThemeToggle() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    const themeButton = document.getElementById('themeToggle');
    
    function updateThemeIcon() {
      const isDark = document.body.classList.contains('dark');
      if (themeButton) {
        themeButton.textContent = isDark ? '☀️' : '🌙';
      }
    }
    
    function toggleTheme() {
      document.body.classList.add('theme-changing');
      
      setTimeout(() => {
        document.body.classList.toggle('dark');
        const isDark = document.body.classList.contains('dark');
        localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
        updateThemeIcon();
        
        setTimeout(() => {
          document.body.classList.remove('theme-changing');
        }, 50);
      }, 150);
    }
    
    // Применяем сохранённую тему
    if (savedTheme === 'dark') {
      document.body.classList.add('dark');
    }
    
    // Настраиваем кнопку
    if (themeButton) {
      updateThemeIcon();
      themeButton.addEventListener('click', toggleTheme);
    }
  }

  // --- Общие функции UI ---
  function initCommon() {
    const user = getUserInfo();
    const userNameElements = $$('[id="userName"]');
    const logoutLink = document.getElementById('logoutLink');
    const authLink = document.getElementById('authLink');
    
    if (user) {
      userNameElements.forEach(el => {
        el.textContent = user.name || user.email;
      });
      
      if (logoutLink) {
        logoutLink.style.display = 'inline';
        logoutLink.onclick = (e) => {
          e.preventDefault();
          logout();
          location.href = 'index.html';
        };
      }
      
      if (authLink) {
        authLink.textContent = 'Кабинет';
        authLink.href = 'dashboard.html';
      }
    } else {
      userNameElements.forEach(el => {
        el.textContent = 'Гость';
      });
      
      if (logoutLink) {
        logoutLink.style.display = 'none';
      }
      
      if (authLink) {
        authLink.textContent = 'Войти';
        authLink.href = 'login.html';
      }
    }
  }

  // --- Формы авторизации ---
  function initAuthForms() {
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = $('#regName').value.trim();
        const email = $('#regEmail').value.trim().toLowerCase();
        const password = $('#regPassword').value;
        
        try {
          register({name, email, password});
          location.href = 'dashboard.html';
        } catch (error) {
          $('#regError').textContent = error.message;
        }
      });
    }
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = $('#loginEmail').value.trim().toLowerCase();
        const password = $('#loginPassword').value;
        
        try {
          login({email, password});
          location.href = 'dashboard.html';
        } catch (error) {
          $('#loginError').textContent = error.message;
        }
      });
    }
  }

  // --- Дашборд ---
  function renderDashboard() {
    const userId = getCurrentUser();
    if (!userId) return;
    
    const data = ensureData();
    const operations = data.operations || [];
    
    // Расчёт баланса
    const balance = operations.reduce((sum, operation) => {
      return sum + (operation.type === 'income' ? Number(operation.amount) : -Number(operation.amount));
    }, 0);
    
    // Операции за текущий месяц
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthStartStr = monthStart.toISOString().slice(0, 10);
    const monthOperations = operations.filter(op => op.date >= monthStartStr);
    
    const monthIncome = monthOperations
      .filter(op => op.type === 'income')
      .reduce((sum, op) => sum + Number(op.amount), 0);
      
    const monthExpenses = monthOperations
      .filter(op => op.type === 'expense')
      .reduce((sum, op) => sum + Number(op.amount), 0);
    
    // Обновление UI
    $('#balance').textContent = moneyFormat(balance.toFixed(2));
    $('#monthIncome').textContent = moneyFormat(monthIncome.toFixed(2));
    $('#monthExpenses').textContent = moneyFormat(monthExpenses.toFixed(2));
    
    // Последние операции
    const recentOperations = operations
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 10);
    
    const tableBody = $('#recentTable tbody');
    if (tableBody) {
      tableBody.innerHTML = '';
      recentOperations.forEach(operation => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${operation.date}</td>
          <td>${operation.type === 'income' ? 'Доход' : 'Расход'}</td>
          <td>${operation.category}</td>
          <td>${moneyFormat(Number(operation.amount).toFixed(2))}</td>
          <td>${operation.desc || ''}</td>
        `;
        tableBody.appendChild(row);
      });
    }
    
    // Круговая диаграмма
    try {
      const canvas = document.getElementById('pieCanvas');
      if (canvas && canvas.getContext) {
        drawPieChart(canvas, monthOperations.filter(op => op.type === 'expense'));
      }
    } catch (error) {
      console.warn('Ошибка при отрисовке диаграммы:', error);
    }
  }

  // --- Страницы доходов/расходов ---
  function initTransactionsPage(type) {
    const form = document.getElementById(type === 'income' ? 'incomeForm' : 'expenseForm');
    if (!form) return;
    
    const categorySelect = document.getElementById(type === 'income' ? 'incomeCategory' : 'expenseCategory');
    const tableBody = document.querySelector(`#${type}Table tbody`);
    
    function refreshTransactions() {
      const data = ensureData();
      
      // Заполняем категории
      categorySelect.innerHTML = '';
      (data.categories[type] || []).forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categorySelect.appendChild(option);
      });
      
      // Устанавливаем текущую дату
      const dateField = document.getElementById(type === 'income' ? 'incomeDate' : 'expenseDate');
      if (dateField) {
        dateField.value = nowDateInput();
      }
      
      // Заполняем таблицу
      tableBody.innerHTML = '';
      const typeOperations = (data.operations || [])
        .filter(op => op.type === type)
        .sort((a, b) => b.date.localeCompare(a.date));
      
      typeOperations.forEach(operation => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${operation.date}</td>
          <td>${operation.category}</td>
          <td>${moneyFormat(Number(operation.amount).toFixed(2))}</td>
          <td>${operation.desc || ''}</td>
          <td>
            <button class="btn" data-action="edit" data-id="${operation.id}">Изм</button>
            <button class="btn btn-ghost" data-action="delete" data-id="${operation.id}">Удалить</button>
          </td>
        `;
        tableBody.appendChild(row);
      });
    }
    
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const amount = parseFloat(document.getElementById(type === 'income' ? 'incomeAmount' : 'expenseAmount').value);
      const category = (document.getElementById(type === 'income' ? 'incomeCategory' : 'expenseCategory').value || '').trim();
      const date = document.getElementById(type === 'income' ? 'incomeDate' : 'expenseDate').value;
      const description = document.getElementById(type === 'income' ? 'incomeDesc' : 'expenseDesc').value.trim();
      
      if (!category) {
        alert('Выберите категорию');
        return;
      }
      if (!date) {
        alert('Выберите дату');
        return;
      }
      if (!amount || amount <= 0) {
        alert('Введите корректную сумму');
        return;
      }
      
      addOperation({
        type,
        amount: Number(amount),
        category,
        date,
        desc: description
      });
      
      refreshTransactions();
      form.reset();
      
      const dateField = document.getElementById(type === 'income' ? 'incomeDate' : 'expenseDate');
      if (dateField) {
        dateField.value = nowDateInput();
      }
    });
    
    // Обработчики для таблицы
    tableBody.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      
      const action = button.dataset.action;
      const operationId = button.dataset.id;
      
      if (action === 'delete') {
        if (confirm('Удалить запись?')) {
          deleteOperation(operationId);
          refreshTransactions();
        }
      }
      
      if (action === 'edit') {
        const data = ensureData();
        const operation = data.operations.find(op => op.id === operationId);
        if (!operation) return;
        
        if (confirm('Редактировать запись? (форма заполнится значениями, после сохранения будет добавлена новая)')) {
          if (type === 'income') {
            $('#incomeAmount').value = operation.amount;
            $('#incomeCategory').value = operation.category;
            $('#incomeDate').value = operation.date;
            $('#incomeDesc').value = operation.desc || '';
          } else {
            $('#expenseAmount').value = operation.amount;
            $('#expenseCategory').value = operation.category;
            $('#expenseDate').value = operation.date;
            $('#expenseDesc').value = operation.desc || '';
          }
          deleteOperation(operationId);
          refreshTransactions();
        }
      }
    });
    
    refreshTransactions();
  }

  function clearIncomeForm() {
    const form = $('#incomeForm');
    if (form) form.reset();
  }

  function clearExpenseForm() {
    const form = $('#expenseForm');
    if (form) form.reset();
  }

  // --- Настройки ---
  function initSettings() {
    const categoryForm = document.getElementById('categoryForm');
    const categoryList = document.getElementById('categoryList');
    
    if (!categoryForm) return;
    
    function renderCategories() {
      const data = ensureData();
      categoryList.innerHTML = '';
      
      ['income', 'expense'].forEach(type => {
        const header = document.createElement('li');
        header.innerHTML = `<strong>${type === 'income' ? 'Доходы' : 'Расходы'}</strong>`;
        categoryList.appendChild(header);
        
        (data.categories[type] || []).forEach(category => {
          const item = document.createElement('li');
          item.innerHTML = `
            <span>${category}</span>
            <div>
              <button class="btn" data-type="${type}" data-action="delete" data-name="${category}">Удалить</button>
            </div>
          `;
          categoryList.appendChild(item);
        });
      });
    }
    
    categoryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#newCategory').value.trim();
      if (!name) return;
      
      let type = 'expense';
      let realName = name;
      
      if (name.includes(':')) {
        const parts = name.split(':');
        type = parts[0].trim();
        realName = parts.slice(1).join(':').trim();
        if (!['income', 'expense'].includes(type)) {
          type = 'expense';
        }
      }
      
      addCategory(type, realName);
      $('#newCategory').value = '';
      renderCategories();
    });
    
    categoryList.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      
      if (button.dataset.action === 'delete') {
        if (confirm('Удалить категорию?')) {
          deleteCategory(button.dataset.type, button.dataset.name);
          renderCategories();
        }
      }
    });
    
    // Глобальные функции для кнопок
    window.exportJSON = exportJSON;
    window.exportCSVAll = exportCSVAll;
    window.importFile = () => {
      const fileInput = document.getElementById('importFile');
      if (fileInput.files.length === 0) {
        alert('Выберите файл');
        return;
      }
      importFile(fileInput.files[0]);
    };
    
    window.resetData = () => {
      if (!confirm('Полный сброс данных пользователя?')) return;
      
      const id = getCurrentUser();
      if (!id) {
        alert('Неавторизован');
        return;
      }
      
      localStorage.removeItem(STORAGE_KEYS.data(id));
      const users = readUsers().filter(user => user.id !== id);
      writeUsers(users);
      clearCurrentUser();
      alert('Данные удалены');
      location.href = 'index.html';
    };
    
    renderCategories();
  }

  // --- Графики ---
  function drawPieChart(canvas, operations) {
    const context = canvas.getContext('2d');
    const categories = {};
    
    operations.forEach(operation => {
      categories[operation.category] = (categories[operation.category] || 0) + Number(operation.amount);
    });
    
    const labels = Object.keys(categories);
    const values = labels.map(label => categories[label]);
    const total = values.reduce((sum, value) => sum + value, 0) || 1;
    
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;
    let startAngle = 0;
    
    labels.forEach((label, index) => {
      const sliceAngle = (values[index] / total) * Math.PI * 2;
      
      context.beginPath();
      context.moveTo(centerX, centerY);
      context.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      context.closePath();
      context.fillStyle = `hsl(${(index * 70) % 360}, 70%, 60%)`;
      context.fill();
      
      const midAngle = startAngle + sliceAngle / 2;
      const labelX = centerX + (radius + 20) * Math.cos(midAngle);
      const labelY = centerY + (radius + 20) * Math.sin(midAngle);
      
      context.fillStyle = '#111';
      context.font = '12px sans-serif';
      context.fillText(`${label} — ${Math.round(values[index])}`, labelX, labelY);
      
      startAngle += sliceAngle;
    });
  }

  function drawLineChart(canvas, operations) {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    // Группировка по датам
    const datesData = {};
    operations.forEach(operation => {
      if (!datesData[operation.date]) {
        datesData[operation.date] = { income: 0, expense: 0 };
      }
      datesData[operation.date][operation.type] += Number(operation.amount);
    });
    
    const dates = Object.keys(datesData).sort();
    if (dates.length === 0) {
      context.fillStyle = '#999';
      context.font = '16px sans-serif';
      context.fillText('Нет данных для отображения', 20, 40);
      return;
    }
    
    const incomes = dates.map(date => datesData[date].income);
    const expenses = dates.map(date => datesData[date].expense);
    const maxValue = Math.max(...incomes, ...expenses) || 1;
    
    const padding = 50;
    const width = canvas.width - padding * 2;
    const height = canvas.height - padding * 2;
    
    // Оси
    context.strokeStyle = '#ccc';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(padding, padding);
    context.lineTo(padding, padding + height);
    context.lineTo(padding + width, padding + height);
    context.stroke();
    
    // Сетка и подписи по Y
    context.fillStyle = '#444';
    context.font = '12px sans-serif';
    const yStep = maxValue / 5;
    
    for (let i = 0; i <= 5; i++) {
      const value = i * yStep;
      const y = padding + height - (value / maxValue) * height;
      
      context.beginPath();
      context.moveTo(padding - 4, y);
      context.lineTo(padding + width, y);
      context.strokeStyle = '#eee';
      context.stroke();
      context.fillText(Math.round(value), 5, y + 4);
    }
    
    // Функция отрисовки линии
    function drawLine(values, color) {
      context.beginPath();
      values.forEach((value, index) => {
        const x = padding + (index / (dates.length - 1 || 1)) * width;
        const y = padding + height - (value / maxValue) * height;
        
        if (index === 0) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
      });
      
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.stroke();
      
      // Точки
      values.forEach((value, index) => {
        const x = padding + (index / (dates.length - 1 || 1)) * width;
        const y = padding + height - (value / maxValue) * height;
        
        context.beginPath();
        context.arc(x, y, 4, 0, Math.PI * 2);
        context.fillStyle = color;
        context.fill();
      });
    }
    
    // Доходы и расходы
    drawLine(incomes, '#16a34a');
    drawLine(expenses, '#ef4444');
    
    // Подписи по X
    context.fillStyle = '#444';
    context.font = '11px sans-serif';
    dates.forEach((date, index) => {
      const x = padding + (index / (dates.length - 1 || 1)) * width;
      context.fillText(date, x - 20, padding + height + 15);
    });
    
    // Легенда
    const legendX = canvas.width - 160;
    const legendY = 20;
    
    context.fillStyle = '#16a34a';
    context.fillRect(legendX, legendY, 14, 14);
    context.fillStyle = '#111';
    context.fillText('Доходы', legendX + 20, legendY + 12);
    
    context.fillStyle = '#ef4444';
    context.fillRect(legendX, legendY + 22, 14, 14);
    context.fillStyle = '#111';
    context.fillText('Расходы', legendX + 20, legendY + 34);
  }

  function initStats() {
    const fromDate = $('#statsFrom');
    const toDate = $('#statsTo');
    const generateButton = $('#generateStats');
    
    if (fromDate) fromDate.value = nowDateInput();
    if (toDate) toDate.value = nowDateInput();
    
    if (generateButton) {
      generateButton.addEventListener('click', () => {
        const from = fromDate.value || '1970-01-01';
        const to = toDate.value || nowDateInput();
        const data = ensureData();
        
        const filteredOperations = (data.operations || [])
          .filter(operation => operation.date >= from && operation.date <= to);
        
        const lineCanvas = document.getElementById('lineCanvas');
        const pieCanvas = document.getElementById('pieCanvasStats');
        
        if (lineCanvas) drawLineChart(lineCanvas, filteredOperations);
        if (pieCanvas) drawPieChart(pieCanvas, filteredOperations.filter(op => op.type === 'expense'));
      });
    }
  }

  // --- Мобильная навигация ---
  window.toggleMobileNav = function() {
    const nav = document.querySelector('.nav');
    if (!nav) return;
    
    nav.style.display = (nav.style.display === 'flex') ? 'none' : 'flex';
    nav.style.flexDirection = 'column';
  };

  // --- Инициализация при загрузке DOM ---
  document.addEventListener('DOMContentLoaded', () => {
    initCommon();
    initAuthForms();
    initSettings();
    initThemeToggle();
    
    // Инициализация страниц
    if (document.getElementById('balance')) renderDashboard();
    if (document.getElementById('incomeForm')) initTransactionsPage('income');
    if (document.getElementById('expenseForm')) initTransactionsPage('expense');
    if (document.getElementById('generateStats')) initStats();
  });

  // --- Глобальные функции для отладки ---
  window._fo = {
    readUsers,
    readData,
    addOperation,
    deleteOperation,
    updateOperation,
    addCategory
  };
})();