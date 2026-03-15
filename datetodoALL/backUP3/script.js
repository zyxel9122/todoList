// Глобальные переменные
let tasks = [];
let taskDates = [];
let currentDate = new Date();
let selectedDateStr = formatDate(currentDate);
let currentFilter = 'all';
let authToken = localStorage.getItem('token');
let username = localStorage.getItem('username') || '';

// Функция для безопасного получения элемента
function getElement(id) {
    const el = document.getElementById(id);
    if (!el) console.warn(`Element with id '${id}' not found`);
    return el;
}

// Элементы DOM
const currentDateDisplay = getElement('currentDateDisplay');
const selectedDateTitle = getElement('selectedDateTitle');
const miniCalendarEl = getElement('miniCalendar');
const tasksListEl = getElement('tasksList');
const prevDayBtn = getElement('prevDayBtn');
const nextDayBtn = getElement('nextDayBtn');
const todayBtn = getElement('todayBtn');
const newTaskInput = getElement('newTaskInput');
const addTaskBtn = getElement('addTaskBtn');
const filterButtons = document.querySelectorAll('.filter-btn');
const loginBtn = getElement('loginBtn');
const registerBtn = getElement('registerBtn');
const logoutBtn = getElement('logoutBtn');
const usernameDisplay = getElement('usernameDisplay');
const authModal = getElement('authModal');
const modalTitle = getElement('modalTitle');
const authForm = getElement('authForm');
const authUsername = getElement('authUsername');
const authPassword = getElement('authPassword');
const authError = getElement('authError');
const closeModal = document.querySelector('.close'); // это может быть не уникально, но для authModal ок

// Элементы модального окна подтверждения удаления
const confirmDeleteModal = getElement('confirmDeleteModal');
const confirmDeleteMessage = getElement('confirmDeleteMessage');
const confirmDeleteBtn = getElement('confirmDeleteBtn');
const cancelDeleteBtn = getElement('cancelDeleteBtn');
const closeConfirmDelete = getElement('closeConfirmDelete');
let pendingDeleteTaskId = null;

// Элементы модального окна сообщений
const messageModal = getElement('messageModal');
const messageModalText = getElement('messageModalText');
const messageModalOk = getElement('messageModalOk');
const closeMessageModal = getElement('closeMessageModal');

let authMode = 'login';

// При загрузке проверяем токен
if (authToken && username) {
    showAuthenticatedUI(username);
    loadTaskDates();
    loadTasksForDate(selectedDateStr);
} else {
    showUnauthenticatedUI();
}

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
    });
}

function showAuthenticatedUI(username) {
    if (loginBtn) loginBtn.style.display = 'none';
    if (registerBtn) registerBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'inline-block';
    if (usernameDisplay) usernameDisplay.textContent = `Пользователь: ${username}`;
}

function showUnauthenticatedUI() {
    if (loginBtn) loginBtn.style.display = 'inline-block';
    if (registerBtn) registerBtn.style.display = 'inline-block';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (usernameDisplay) usernameDisplay.textContent = '';
    tasks = [];
    taskDates = [];
    renderTasksList();
    renderMiniCalendar();
}

async function loadTaskDates() {
    if (!authToken) return;
    try {
        const response = await fetch('/api/tasks/dates', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Ошибка загрузки дат');
        taskDates = await response.json();
        renderMiniCalendar();
    } catch (error) {
        console.error('loadTaskDates error:', error);
    }
}

async function loadTasksForDate(date) {
    if (!authToken) return;
    try {
        const response = await fetch(`/api/tasks?date=${date}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Ошибка загрузки');
        tasks = await response.json();
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('loadTasksForDate error:', error);
    }
}

async function addTaskOnServer(text) {
    if (!authToken) return;
    try {
        const response = await fetch('/api/tasks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ date: selectedDateStr, text, completed: false })
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Ошибка добавления');
        const newTask = await response.json();
        tasks.push(newTask);
        if (!taskDates.includes(selectedDateStr)) taskDates.push(selectedDateStr);
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('addTaskOnServer error:', error);
    }
}

async function updateTaskOnServer(taskId, updates) {
    if (!authToken) return;
    try {
        const response = await fetch(`/api/tasks/${taskId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(updates)
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Ошибка обновления');
        const updatedTask = await response.json();
        const index = tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) tasks[index] = updatedTask;
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('updateTaskOnServer error:', error);
    }
}

async function deleteTaskOnServer(taskId) {
    if (!authToken) return;
    try {
        const response = await fetch(`/api/tasks/${taskId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Ошибка удаления');
        tasks = tasks.filter(t => t.id !== taskId);
        if (tasks.length === 0) {
            taskDates = taskDates.filter(d => d !== selectedDateStr);
        }
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('deleteTaskOnServer error:', error);
    }
}

function updateUI() {
    if (currentDateDisplay) currentDateDisplay.textContent = formatDisplayDate(selectedDateStr);
    if (selectedDateTitle) selectedDateTitle.textContent = formatDisplayDate(selectedDateStr);
    renderMiniCalendar();
    if (authToken) loadTasksForDate(selectedDateStr);
    else { tasks = []; renderTasksList(); }
}

function renderMiniCalendar() {
    if (!miniCalendarEl) return;
    const [year, month] = selectedDateStr.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const startDayOfWeek = firstDay.getDay() || 7;
    const totalDays = lastDay.getDate();
    
    let html = '';
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    weekdays.forEach(day => html += `<div class="weekday">${day}</div>`);
    
    for (let i = 1; i < startDayOfWeek; i++) html += `<div class="calendar-day empty"></div>`;
    
    for (let d = 1; d <= totalDays; d++) {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const hasTasks = taskDates.includes(dateStr);
        const isSelected = dateStr === selectedDateStr;
        let classes = 'calendar-day';
        if (hasTasks) classes += ' has-tasks';
        if (isSelected) classes += ' selected';
        html += `<div class="${classes}" data-date="${dateStr}">${d}</div>`;
    }
    miniCalendarEl.innerHTML = html;
    
    document.querySelectorAll('.calendar-day[data-date]').forEach(dayEl => {
        dayEl.addEventListener('click', () => {
            selectedDateStr = dayEl.dataset.date;
            updateUI();
        });
    });
}

function renderTasksList() {
    if (!tasksListEl) return;
    let filteredTasks = tasks;
    if (currentFilter === 'active') filteredTasks = tasks.filter(t => !t.completed);
    else if (currentFilter === 'completed') filteredTasks = tasks.filter(t => t.completed);
    
    if (filteredTasks.length === 0) {
        tasksListEl.innerHTML = '<li class="empty-message">На этот день задач нет. Отдыхайте или добавьте новую</li>';
        return;
    }
    
    let html = '';
    filteredTasks.forEach(task => {
        html += `
            <li class="task-item ${task.completed ? 'completed' : ''}" data-task-id="${task.id}">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                <span class="task-text">${escapeHtml(task.text)}</span>
                <button class="delete-task">🗑️</button>
            </li>
        `;
    });
    tasksListEl.innerHTML = html;
    
    document.querySelectorAll('.task-item').forEach(item => {
        const taskId = parseInt(item.dataset.taskId);
        const checkbox = item.querySelector('.task-checkbox');
        const taskTextSpan = item.querySelector('.task-text');
        const deleteBtn = item.querySelector('.delete-task');
        
        if (checkbox) checkbox.addEventListener('change', (e) => updateTaskOnServer(taskId, { completed: e.target.checked }));
        if (taskTextSpan) taskTextSpan.addEventListener('dblclick', () => enableEditing(taskId, taskTextSpan));
        if (deleteBtn) deleteBtn.addEventListener('click', () => showConfirmDelete(taskId));
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function enableEditing(taskId, spanElement) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = task.text;
    input.classList.add('task-text', 'editing');
    spanElement.replaceWith(input);
    input.focus();
    
    const saveEdit = async () => {
        const newText = input.value.trim();
        if (newText && newText !== task.text) {
            await updateTaskOnServer(taskId, { text: newText });
        } else {
            const newSpan = document.createElement('span');
            newSpan.classList.add('task-text');
            newSpan.textContent = task.text;
            input.replaceWith(newSpan);
        }
    };
    
    input.addEventListener('blur', saveEdit);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); saveEdit(); }
    });
}

// Модальные окна
function showMessageModal(text) {
    if (messageModal && messageModalText) {
        messageModalText.textContent = text;
        messageModal.style.display = 'flex';
    } else {
        alert(text); // fallback
    }
}

function closeMessageModalFunc() {
    if (messageModal) messageModal.style.display = 'none';
}

function showConfirmDelete(taskId) {
    if (confirmDeleteModal) {
        pendingDeleteTaskId = taskId;
        confirmDeleteModal.style.display = 'flex';
    } else {
        if (confirm('Удалить задачу?')) deleteTaskOnServer(taskId);
    }
}

function closeConfirmDeleteModal() {
    if (confirmDeleteModal) confirmDeleteModal.style.display = 'none';
    pendingDeleteTaskId = null;
}

// Аутентификация
async function authenticate(mode) {
    const usernameVal = authUsername ? authUsername.value.trim() : '';
    const passwordVal = authPassword ? authPassword.value.trim() : '';
    if (!usernameVal || !passwordVal) {
        showMessageModal('Заполните все поля');
        return;
    }
    try {
        const response = await fetch(`/api/${mode}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameVal, password: passwordVal })
        });
        const data = await response.json();
        if (!response.ok) {
            showMessageModal(data.message || 'Ошибка');
            return;
        }
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        authToken = data.token;
        username = data.username;
        showAuthenticatedUI(username);
        if (authModal) authModal.style.display = 'none';
        await loadTaskDates();
        await loadTasksForDate(selectedDateStr);
    } catch (error) {
        console.error('Authenticate error:', error);
        showMessageModal('Сетевая ошибка. Проверьте соединение.');
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    authToken = null;
    username = '';
    showUnauthenticatedUI();
    updateUI();
}

// Обработчики событий
if (loginBtn) loginBtn.addEventListener('click', () => {
    if (authModal) {
        if (modalTitle) modalTitle.textContent = 'Вход';
        if (authForm) authForm.onsubmit = (e) => { e.preventDefault(); authenticate('login'); };
        authModal.style.display = 'flex';
    }
});

if (registerBtn) registerBtn.addEventListener('click', () => {
    if (authModal) {
        if (modalTitle) modalTitle.textContent = 'Регистрация';
        if (authForm) authForm.onsubmit = (e) => { e.preventDefault(); authenticate('register'); };
        authModal.style.display = 'flex';
    }
});

if (closeModal) closeModal.addEventListener('click', () => {
    if (authModal) authModal.style.display = 'none';
    if (authForm) authForm.reset();
    if (authError) authError.textContent = '';
});

window.addEventListener('click', (e) => {
    if (e.target === authModal && authModal) authModal.style.display = 'none';
    if (e.target === confirmDeleteModal && confirmDeleteModal) closeConfirmDeleteModal();
    if (e.target === messageModal && messageModal) closeMessageModalFunc();
});

if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', () => {
    if (pendingDeleteTaskId) {
        deleteTaskOnServer(pendingDeleteTaskId);
        closeConfirmDeleteModal();
    }
});
if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', closeConfirmDeleteModal);
if (closeConfirmDelete) closeConfirmDelete.addEventListener('click', closeConfirmDeleteModal);

if (messageModalOk) messageModalOk.addEventListener('click', closeMessageModalFunc);
if (closeMessageModal) closeMessageModal.addEventListener('click', closeMessageModalFunc);

if (logoutBtn) logoutBtn.addEventListener('click', logout);

if (prevDayBtn) prevDayBtn.addEventListener('click', () => {
    const date = new Date(selectedDateStr + 'T12:00:00');
    date.setDate(date.getDate() - 1);
    selectedDateStr = formatDate(date);
    updateUI();
});

if (nextDayBtn) nextDayBtn.addEventListener('click', () => {
    const date = new Date(selectedDateStr + 'T12:00:00');
    date.setDate(date.getDate() + 1);
    selectedDateStr = formatDate(date);
    updateUI();
});

if (todayBtn) todayBtn.addEventListener('click', () => {
    selectedDateStr = formatDate(new Date());
    updateUI();
});

if (addTaskBtn) addTaskBtn.addEventListener('click', () => {
    if (!authToken) {
        showMessageModal('Сначала войдите в систему');
        return;
    }
    const text = newTaskInput ? newTaskInput.value.trim() : '';
    if (!text) {
        showMessageModal('Введите текст задачи');
        return;
    }
    addTaskOnServer(text);
    if (newTaskInput) newTaskInput.value = '';
});

if (newTaskInput) newTaskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && addTaskBtn) addTaskBtn.click();
});

filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderTasksList();
    });
});

// Инициализация
updateUI();
