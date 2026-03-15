// Глобальные переменные
let tasks = []; // задачи для текущей даты
let taskDates = []; // список дат (YYYY-MM-DD), на которые есть задачи
let currentDate = new Date();
let selectedDateStr = formatDate(currentDate);
let currentFilter = 'all';
let authToken = localStorage.getItem('token');
let username = localStorage.getItem('username') || '';

// Элементы DOM
const currentDateDisplay = document.getElementById('currentDateDisplay');
const selectedDateTitle = document.getElementById('selectedDateTitle');
const miniCalendarEl = document.getElementById('miniCalendar');
const tasksListEl = document.getElementById('tasksList');
const prevDayBtn = document.getElementById('prevDayBtn');
const nextDayBtn = document.getElementById('nextDayBtn');
const todayBtn = document.getElementById('todayBtn');
const newTaskInput = document.getElementById('newTaskInput');
const addTaskBtn = document.getElementById('addTaskBtn');
const filterButtons = document.querySelectorAll('.filter-btn');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const logoutBtn = document.getElementById('logoutBtn');
const usernameDisplay = document.getElementById('usernameDisplay');
const authModal = document.getElementById('authModal');
const modalTitle = document.getElementById('modalTitle');
const authForm = document.getElementById('authForm');
const authUsername = document.getElementById('authUsername');
const authPassword = document.getElementById('authPassword');
const authError = document.getElementById('authError');
const closeModal = document.querySelector('.close');

// Элементы модального окна подтверждения удаления
const confirmDeleteModal = document.getElementById('confirmDeleteModal');
const confirmDeleteMessage = document.getElementById('confirmDeleteMessage');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const closeConfirmDelete = document.getElementById('closeConfirmDelete');
let pendingDeleteTaskId = null; // хранение ID задачи на удаление

// Состояние модалки (login или register)
let authMode = 'login';

// При загрузке страницы проверяем токен
if (authToken && username) {
    showAuthenticatedUI(username);
    loadTaskDates(); // загружаем даты с задачами
    loadTasksForDate(selectedDateStr);
} else {
    showUnauthenticatedUI();
}

// Форматирование даты в YYYY-MM-DD
function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Форматирование для отображения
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

// Обновление UI после аутентификации
function showAuthenticatedUI(username) {
    loginBtn.style.display = 'none';
    registerBtn.style.display = 'none';
    logoutBtn.style.display = 'inline-block';
    usernameDisplay.textContent = `Пользователь: ${username}`;
}

function showUnauthenticatedUI() {
    loginBtn.style.display = 'inline-block';
    registerBtn.style.display = 'inline-block';
    logoutBtn.style.display = 'none';
    usernameDisplay.textContent = '';
    tasks = [];
    taskDates = [];
    renderTasksList();
    renderMiniCalendar(); // без маркеров
}

// Загрузка списка дат, на которых есть задачи
async function loadTaskDates() {
    if (!authToken) return;
    try {
        const response = await fetch('/api/tasks/dates', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        if (response.status === 401) {
            logout();
            return;
        }
        if (!response.ok) throw new Error('Ошибка загрузки дат');
        taskDates = await response.json();
        renderMiniCalendar(); // обновим календарь с маркерами
    } catch (error) {
        console.error('loadTaskDates error:', error);
    }
}

// Загрузка задач с сервера для указанной даты
async function loadTasksForDate(date) {
    if (!authToken) return;
    try {
        const response = await fetch(`/api/tasks?date=${date}`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        if (response.status === 401) {
            logout();
            return;
        }
        if (!response.ok) throw new Error('Ошибка загрузки');
        tasks = await response.json();
        renderTasksList();
        renderMiniCalendar(); // обновим маркеры (на случай, если дата появилась/исчезла)
    } catch (error) {
        console.error('loadTasksForDate error:', error);
    }
}

// Сохранение задачи на сервере (новая)
async function addTaskOnServer(text) {
    if (!authToken) return;
    try {
        const response = await fetch('/api/tasks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                date: selectedDateStr,
                text: text,
                completed: false
            })
        });
        if (response.status === 401) {
            logout();
            return;
        }
        if (!response.ok) throw new Error('Ошибка добавления');
        const newTask = await response.json();
        tasks.push(newTask);
        // Обновляем список дат с задачами (если этой даты ещё не было)
        if (!taskDates.includes(selectedDateStr)) {
            taskDates.push(selectedDateStr);
        }
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('addTaskOnServer error:', error);
    }
}

// Обновление задачи на сервере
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
        if (response.status === 401) {
            logout();
            return;
        }
        if (!response.ok) throw new Error('Ошибка обновления');
        const updatedTask = await response.json();
        const index = tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) tasks[index] = updatedTask;
        renderTasksList();
        renderMiniCalendar(); // если изменился completed, маркеры не меняются, но пусть обновится
    } catch (error) {
        console.error('updateTaskOnServer error:', error);
    }
}

// Удаление задачи на сервере
async function deleteTaskOnServer(taskId) {
    if (!authToken) return;
    try {
        const response = await fetch(`/api/tasks/${taskId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        if (response.status === 401) {
            logout();
            return;
        }
        if (!response.ok) throw new Error('Ошибка удаления');
        tasks = tasks.filter(t => t.id !== taskId);
        // Если на текущую дату больше не осталось задач, удалим дату из taskDates
        if (tasks.length === 0) {
            taskDates = taskDates.filter(d => d !== selectedDateStr);
        }
        renderTasksList();
        renderMiniCalendar();
    } catch (error) {
        console.error('deleteTaskOnServer error:', error);
    }
}

// Обновление UI (календарь и задачи)
function updateUI() {
    currentDateDisplay.textContent = formatDisplayDate(selectedDateStr);
    selectedDateTitle.textContent = formatDisplayDate(selectedDateStr);
    renderMiniCalendar();
    if (authToken) {
        loadTasksForDate(selectedDateStr);
    } else {
        tasks = [];
        renderTasksList();
    }
}

// Рендер мини-календаря с выделением дат, на которых есть задачи
function renderMiniCalendar() {
    const [year, month] = selectedDateStr.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const startDayOfWeek = firstDay.getDay() || 7; // 1 = понедельник, 7 = воскресенье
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

// Рендер списка задач с учётом фильтра
function renderTasksList() {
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
        
        checkbox.addEventListener('change', (e) => {
            updateTaskOnServer(taskId, { completed: e.target.checked });
        });
        
        taskTextSpan.addEventListener('dblclick', (e) => {
            enableEditing(taskId, taskTextSpan);
        });
        
        deleteBtn.addEventListener('click', () => {
            showConfirmDelete(taskId); // вместо confirm
        });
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
            // возвращаем span без сохранения
            const newSpan = document.createElement('span');
            newSpan.classList.add('task-text');
            newSpan.textContent = task.text;
            input.replaceWith(newSpan);
        }
        // updateTaskOnServer уже перерисует список
    };
    
    input.addEventListener('blur', saveEdit);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
        }
    });
}

// Аутентификация
async function authenticate(mode) {
    const usernameVal = authUsername.value.trim();
    const passwordVal = authPassword.value.trim();
    if (!usernameVal || !passwordVal) {
        authError.textContent = 'Заполните все поля';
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
            authError.textContent = data.message || 'Ошибка';
            return;
        }
        // Сохраняем токен и имя пользователя
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        authToken = data.token;
        username = data.username;
        showAuthenticatedUI(username);
        closeModal.click();
        // Загружаем даты и задачи
        await loadTaskDates();
        await loadTasksForDate(selectedDateStr);
    } catch (error) {
        console.error('Authenticate error:', error);
        authError.textContent = 'Сетевая ошибка. Проверьте соединение.';
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    authToken = null;
    username = '';
    showUnauthenticatedUI();
    updateUI(); // перерисует календарь без задач
}

// Функции для модалки подтверждения удаления
function showConfirmDelete(taskId) {
    pendingDeleteTaskId = taskId;
    confirmDeleteModal.style.display = 'flex';
}

function closeConfirmDeleteModal() {
    confirmDeleteModal.style.display = 'none';
    pendingDeleteTaskId = null;
}

// Обработчики событий для кнопок аутентификации
loginBtn.addEventListener('click', () => {
    authMode = 'login';
    modalTitle.textContent = 'Вход';
    authForm.onsubmit = (e) => {
        e.preventDefault();
        authenticate('login');
    };
    authModal.style.display = 'flex'; // было block
});

registerBtn.addEventListener('click', () => {
    authMode = 'register';
    modalTitle.textContent = 'Регистрация';
    authForm.onsubmit = (e) => {
        e.preventDefault();
        authenticate('register');
    };
    authModal.style.display = 'flex'; // было block
});

closeModal.addEventListener('click', () => {
    authModal.style.display = 'none';
    authError.textContent = '';
    authForm.reset();
});

window.addEventListener('click', (e) => {
    if (e.target === authModal) {
        closeModal.click();
    }
});

// Обработчики модалки подтверждения удаления
confirmDeleteBtn.addEventListener('click', () => {
    if (pendingDeleteTaskId) {
        deleteTaskOnServer(pendingDeleteTaskId);
        closeConfirmDeleteModal();
    }
});

cancelDeleteBtn.addEventListener('click', closeConfirmDeleteModal);
closeConfirmDelete.addEventListener('click', closeConfirmDeleteModal);
window.addEventListener('click', (e) => {
    if (e.target === confirmDeleteModal) {
        closeConfirmDeleteModal();
    }
});

logoutBtn.addEventListener('click', logout);

prevDayBtn.addEventListener('click', () => {
    const date = new Date(selectedDateStr + 'T12:00:00');
    date.setDate(date.getDate() - 1);
    selectedDateStr = formatDate(date);
    updateUI();
});

nextDayBtn.addEventListener('click', () => {
    const date = new Date(selectedDateStr + 'T12:00:00');
    date.setDate(date.getDate() + 1);
    selectedDateStr = formatDate(date);
    updateUI();
});

todayBtn.addEventListener('click', () => {
    selectedDateStr = formatDate(new Date());
    updateUI();
});

addTaskBtn.addEventListener('click', () => {
    if (!authToken) {
        alert('Сначала войдите в систему');
        return;
    }
    const text = newTaskInput.value.trim();
    if (!text) {
        alert('Введите текст задачи');
        return;
    }
    addTaskOnServer(text);
    newTaskInput.value = '';
});

newTaskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTaskBtn.click();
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
