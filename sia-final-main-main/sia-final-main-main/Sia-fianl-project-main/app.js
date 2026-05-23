import { initSupabase, fetchTasks, createTask as createTaskInDB, updateTask as updateTaskInDB, deleteTaskFromDB } from './supabaseClient.js';

//==========================================
// CONSTANTS & CONFIG
//==========================================
const THEME_KEY = 'zentask_theme';
const STORAGE_KEY = 'zentask_harmony_data';

//==========================================
// STATE
//==========================================
let tasks = [];
let currentView = 'board';
let searchQuery = '';
let currentMonth = new Date();
let editingTaskId = null;
let currentSubtasks = [];

//==========================================
// UI ELEMENTS
//==========================================
const elements = {
    pageTitle: document.getElementById('pageTitle'),
    pageSubtitle: document.getElementById('pageSubtitle'),
    supabaseStatus: document.getElementById('supabaseStatus'),
    newTaskButton: document.getElementById('newTaskButton'),
    themeToggle: document.getElementById('themeToggle'),
    searchInput: document.getElementById('searchInput'),
    boardButton: document.querySelector('[data-view="board"]'),
    calendarButton: document.querySelector('[data-view="calendar"]'),
    content: document.getElementById('content'),
    taskModal: document.getElementById('taskModal'),
    modalTitle: document.getElementById('modalTitle'),
    modalClose: document.getElementById('modalClose'),
    titleInput: document.getElementById('titleInput'),
    assigneeInput: document.getElementById('assigneeInput'),
    deadlineInput: document.getElementById('deadlineInput'),
    prioritySelect: document.getElementById('prioritySelect'),
    statusSelect: document.getElementById('statusSelect'),
    recurringSelect: document.getElementById('recurringSelect'),
    descriptionInput: document.getElementById('descriptionInput'),
    remarksInput: document.getElementById('remarksInput'),
    subtaskInput: document.getElementById('subtaskInput'),
    addSubtaskButton: document.getElementById('addSubtaskButton'),
    subtaskList: document.getElementById('subtaskList'),
    modalSaveButton: document.getElementById('modalSaveButton'),
    modalCancelButton: document.getElementById('modalCancelButton'),
};

//==========================================
// UTILITIES
//==========================================
function generateId() {
    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(string) {
    return String(string)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

//==========================================
// DEFAULT DATA
//==========================================
const defaultTasks = [{
        id: generateId(),
        title: 'Welcome to ZenTask! 🚀',
        description: 'Explore the board, create new tasks, and try switching to Calendar view.',
        assignee: 'ZenBot',
        status: 'todo',
        priority: 'high',
        deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        subtasks: [
            { id: generateId(), title: 'Create your first task', isCompleted: false, remarks: 'Click the New Task button' },
            { id: generateId(), title: 'Toggle Dark Mode', isCompleted: false, remarks: 'Check the sidebar moon icon' }
        ],
        remarks: 'We hope you enjoy this clean interface!',
        isRecurring: false,
        recurringInterval: 'none',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: generateId(),
        title: 'Weekly Team Sync',
        description: 'Review progress and discuss next steps.',
        assignee: 'Design Team',
        status: 'in-progress',
        priority: 'medium',
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        subtasks: [],
        remarks: '',
        isRecurring: true,
        recurringInterval: 'weekly',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    }
];


//==========================================
// STORAGE (Load & Save)
//==========================================
function loadTasks() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                return parsed;
            }
        } catch (parseError) {
            console.warn('Failed to parse saved tasks:', parseError);
        }
    }
    return defaultTasks;
}

function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

async function setSupabaseStatus(message, isError = false) {
    if (!elements.supabaseStatus) return;
    elements.supabaseStatus.textContent = message;
    elements.supabaseStatus.style.color = isError ? '#ffb3b3' : '#d1f7d8';
}

async function loadSupabaseTasks() {
    try {
        const dbTasks = await fetchTasks();
        if (dbTasks === null) {
            setSupabaseStatus('Supabase fetch failed. Check console for details.', true);
            return;
        }

        if (Array.isArray(dbTasks)) {
            if (dbTasks.length > 0) {
                tasks = dbTasks;
                saveTasks();
                setSupabaseStatus(`Supabase fetch succeeded: ${dbTasks.length} task(s) received.`);
            } else {
                setSupabaseStatus('Supabase fetch succeeded: 0 tasks returned.');
            }
        } else {
            setSupabaseStatus('Supabase fetch completed: no task array returned.', true);
        }
    } catch (error) {
        console.warn('Supabase load failed:', error);
        setSupabaseStatus('Supabase fetch failed. Check console for details.', true);
    }
}

//==========================================
// THEME
//==========================================
function getTheme() {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const label = theme === 'dark' ? 'Glass Theme' : 'Light Theme';
    elements.themeToggle.querySelector('span').textContent = label;
    localStorage.setItem(THEME_KEY, theme);
}

function toggleTheme() {
    applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

//==========================================
// DATE HELPERS
//==========================================
function formatDate(date) {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' }).format(date);
}

function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && 
           a.getMonth() === b.getMonth() && 
           a.getDate() === b.getDate();
}

function getStartOfWeek(date) {
    const copy = new Date(date);
    const day = copy.getDay();
    copy.setDate(copy.getDate() - day);
    copy.setHours(0, 0, 0, 0);
    return copy;
}

function getEndOfWeek(date) {
    const copy = new Date(date);
    const day = copy.getDay();
    copy.setDate(copy.getDate() + (6 - day));
    copy.setHours(23, 59, 59, 999);
    return copy;
}

function getCalendarDays() {
    const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const endOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const start = getStartOfWeek(startOfMonth);
    const end = getEndOfWeek(endOfMonth);

    const days = [];
    const day = new Date(start);
    while (day <= end) {
        days.push(new Date(day));
        day.setDate(day.getDate() + 1);
    }
    return days;
}

//==========================================
// SEARCH & FILTER
//==========================================
function getFilteredTasks() {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return tasks;
    return tasks.filter(task => {
        return task.title.toLowerCase().includes(query) || 
               task.assignee.toLowerCase().includes(query);
    });
}

//==========================================
// TASK OPERATIONS (CREATE, READ, UPDATE, DELETE)
//==========================================
async function createTask(taskData) {
    const timestamp = new Date().toISOString();
    const taskPayload = {
        ...taskData,
        createdAt: timestamp,
        updatedAt: timestamp,
    };

    console.log('Saving task through app to Supabase:', taskPayload);
    const createdTask = await createTaskInDB(taskPayload);
    if (createdTask) {
        console.log('Task saved to Supabase:', createdTask);
        tasks.push(createdTask);
        saveTasks();
        return createdTask;
    }

    console.warn('Supabase save failed; saving task locally only.');
    alert('Warning: task could not be saved to Supabase. It was saved locally only.');

    const newTask = {
        id: generateId(),
        ...taskPayload,
    };
    tasks.push(newTask);
    saveTasks();
    return newTask;
}

async function updateTask(taskId, taskData) {
    const timestamp = new Date().toISOString();
    const taskPayload = {
        ...taskData,
        updatedAt: timestamp,
    };

    console.log('Updating task through app to Supabase:', taskId, taskPayload);
    const updatedTask = await updateTaskInDB(taskId, taskPayload);
    if (updatedTask) {
        console.log('Task updated in Supabase:', updatedTask);
        tasks = tasks.map(task => (task.id === taskId ? updatedTask : task));
        saveTasks();
        return;
    }

    console.warn('Supabase update failed; updating task locally only.');
    alert('Warning: task update could not be saved to Supabase. It was updated locally only.');

    tasks = tasks.map(task => {
        if (task.id === taskId) {
            return {
                ...task,
                ...taskData,
                updatedAt: timestamp,
            };
        }
        return task;
    });
    saveTasks();
}

async function deleteTask(taskId) {
    const deleted = await deleteTaskFromDB(taskId);
    if (!deleted) {
        console.warn('Supabase delete failed; deleting task locally only.');
        alert('Warning: task delete could not be removed from Supabase. It was removed locally only.');
    }

    tasks = tasks.filter(task => task.id !== taskId);
    saveTasks();
    return deleted;
}

async function saveTask() {
    const title = elements.titleInput.value.trim();
    if (!title) {
        alert('Please give the task a title.');
        return;
    }

    const deadlineValue = elements.deadlineInput.value;
    const deadline = deadlineValue ? new Date(`${deadlineValue}T23:59:59`) : new Date();

    const taskData = {
        title,
        description: elements.descriptionInput.value.trim(),
        assignee: elements.assigneeInput.value.trim() || 'Unassigned',
        status: elements.statusSelect.value,
        priority: elements.prioritySelect.value,
        deadline: deadline.toISOString(),
        subtasks: currentSubtasks,
        remarks: elements.remarksInput.value.trim(),
        isRecurring: elements.recurringSelect.value !== 'none',
        recurringInterval: elements.recurringSelect.value,
    };

    if (editingTaskId) {
        await updateTask(editingTaskId, taskData);
    } else {
        await createTask(taskData);
    }

    closeModal();
    searchQuery = '';
    if (elements.searchInput) {
        elements.searchInput.value = '';
    }
    currentView = 'board';
    render();
}

function checkRecurringTasks() {
    const now = new Date();
    const newTasks = [];

    tasks.forEach(task => {
        if (!task.isRecurring || task.status !== 'done' || !task.deadline) return;
        const deadline = new Date(task.deadline);
        if (now <= deadline) return;

        const nextDeadline = new Date(deadline);
        if (task.recurringInterval === 'daily') nextDeadline.setDate(nextDeadline.getDate() + 1);
        if (task.recurringInterval === 'weekly') nextDeadline.setDate(nextDeadline.getDate() + 7);
        if (task.recurringInterval === 'monthly') nextDeadline.setMonth(nextDeadline.getMonth() + 1);

        newTasks.push({
            ...task,
            id: generateId(),
            status: 'todo',
            deadline: nextDeadline.toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            subtasks: task.subtasks.map(sub => ({ ...sub, isCompleted: false }))
        });
    });

    if (newTasks.length) {
        tasks = tasks.concat(newTasks);
        saveTasks();
        render();
    }
}


//==========================================
// MODAL & SUBTASK OPERATIONS
//==========================================
function openModal(taskId = null) {
    editingTaskId = taskId;
    const task = tasks.find(item => item.id === taskId) || null;
    elements.modalTitle.textContent = task ? 'Edit Task' : 'New Task';
    elements.modalSaveButton.textContent = task ? 'Save Task' : 'Add Task';
    elements.taskModal.classList.remove('hidden');
    elements.titleInput.value = task ? task.title : '';
    elements.assigneeInput.value = task ? task.assignee : '';
    elements.deadlineInput.value = task ? task.deadline.slice(0, 10) : new Date().toISOString().slice(0, 10);
    elements.prioritySelect.value = task ? task.priority : 'medium';
    elements.statusSelect.value = task ? task.status : 'todo';
    elements.recurringSelect.value = task ? task.recurringInterval : 'none';
    elements.descriptionInput.value = task ? task.description : '';
    elements.remarksInput.value = task ? task.remarks : '';
    currentSubtasks = task ? task.subtasks.map(sub => ({ ...sub })) : [];
    renderSubtasks();
}

function closeModal() {
    elements.taskModal.classList.add('hidden');
    editingTaskId = null;
    currentSubtasks = [];
    elements.subtaskInput.value = '';
}

function addSubtask() {
    const title = elements.subtaskInput.value.trim();
    if (!title) return;
    currentSubtasks.push({ id: generateId(), title, isCompleted: false, remarks: '' });
    elements.subtaskInput.value = '';
    renderSubtasks();
}

function renderSubtasks() {
    if (!elements.subtaskList) return;
    if (!currentSubtasks.length) {
        elements.subtaskList.innerHTML = '<div class="board-empty">No subtasks yet. Use the field above to add one.</div>';
        return;
    }

    elements.subtaskList.innerHTML = currentSubtasks.map(sub => `
        <div class="subtask-row">
            <div class="subtask-actions">
                <button type="button" class="subtask-checkbox" data-toggle-subtask="${sub.id}">${sub.isCompleted ? '✓' : ''}</button>
                <div class="subtask-keyword">${escapeHtml(sub.title)}</div>
                <button type="button" class="subtask-remove" data-remove-subtask="${sub.id}">✕</button>
            </div>
            <input type="text" class="input" data-subtask-remark="${sub.id}" value="${escapeHtml(sub.remarks)}" placeholder="Add a remark..." />
        </div>
    `).join('');
}

function handleModalClick(event) {
    const target = event.target;
    const toggleButton = target.closest('[data-toggle-subtask]');
    const removeButton = target.closest('[data-remove-subtask]');

    if (toggleButton) {
        const subtaskId = toggleButton.dataset.toggleSubtask;
        currentSubtasks = currentSubtasks.map(sub => sub.id === subtaskId ? { ...sub, isCompleted: !sub.isCompleted } : sub);
        renderSubtasks();
        return;
    }

    if (removeButton) {
        const subtaskId = removeButton.dataset.removeSubtask;
        currentSubtasks = currentSubtasks.filter(sub => sub.id !== subtaskId);
        renderSubtasks();
        return;
    }

    const remarkInput = target.closest('[data-subtask-remark]');
    if (remarkInput && remarkInput.matches('input')) {
        const id = remarkInput.dataset.subtaskRemark;
        currentSubtasks = currentSubtasks.map(sub => sub.id === id ? { ...sub, remarks: remarkInput.value } : sub);
    }
}

//==========================================
// RENDERING
//==========================================
function updateHeader() {
    elements.pageTitle.textContent = currentView === 'board' ? 'Task Board' : 'Calendar View';
    const pendingCount = tasks.filter(task => task.status !== 'done').length;
    elements.pageSubtitle.textContent = `Ready to be productive? You have ${pendingCount} tasks pending.`;
    elements.boardButton.classList.toggle('active', currentView === 'board');
    elements.calendarButton.classList.toggle('active', currentView === 'calendar');
}

function render() {
    updateHeader();
    if (currentView === 'board') {
        renderBoard();
    } else {
        renderCalendar();
    }
}

function renderBoard() {
    const filtered = getFilteredTasks();
    const columns = [
        { id: 'todo', label: 'To Do' },
        { id: 'in-progress', label: 'In Progress' },
        { id: 'done', label: 'Completed' },
    ];

    const html = columns.map(column => {
        const columnTasks = filtered.filter(task => task.status === column.id);
        return `
            <section class="board-column">
                <div class="column-header">
                    <h3>${column.label}</h3>
                    <span class="column-count">${columnTasks.length}</span>
                </div>
                <div class="column-body">
                    ${columnTasks.length > 0 ? columnTasks.map(taskCardHtml).join('') : `<div class="board-empty">No tasks in this column yet.</div>`}
                </div>
            </section>
        `;
    }).join('');

    elements.content.innerHTML = `<div class="board-grid">${html}</div>`;
}

function taskCardHtml(task) {
    const deadline = new Date(task.deadline);
    const progress = task.subtasks.length ? Math.round((task.subtasks.filter(sub => sub.isCompleted).length / task.subtasks.length) * 100) : 0;
    const progressHtml = task.subtasks.length ? `
        <div class="task-progress">
            <div class="progress-track"><div class="progress-fill" style="width: ${progress}%"></div></div>
            <div class="task-date">${progress}% complete</div>
        </div>
    ` : '';

    return `
        <article class="task-card" data-task-id="${task.id}">
            <div class="task-card-top">
                <span class="priority-chip priority-${task.priority}">${task.priority}</span>
                <button type="button" class="delete-task" data-delete-task="${task.id}" title="Delete task">✕</button>
            </div>
            <div>
                <h3>${escapeHtml(task.title)}</h3>
                <p>${escapeHtml(task.description)}</p>
            </div>
            ${progressHtml}
            <div class="task-footer">
                <div class="assignee-badge">
                    <span class="assignee-avatar">${escapeHtml(task.assignee.slice(0, 2).toUpperCase())}</span>
                    <span class="assignee-name">${escapeHtml(task.assignee || 'Unassigned')}</span>
                </div>
                <div class="task-date"><span></span>${formatDate(deadline)}</div>
            </div>
        </article>
    `;
}

function renderCalendar() {
    const filtered = getFilteredTasks();
    const days = getCalendarDays();
    const currentMonthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(currentMonth);

    const html = `<section class="calendar-card">
        <div class="calendar-header">
            <h2 class="calendar-title">${currentMonthLabel}</h2>
            <div class="calendar-controls">
                <button type="button" id="calendarPrev">←</button>
                <button type="button" id="calendarToday">Today</button>
                <button type="button" id="calendarNext">→</button>
            </div>
        </div>
        <div class="calendar-grid">
            ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => `<div class="calendar-weekday">${day}</div>`).join('')}
            ${days.map(date => renderCalendarDay(date, filtered)).join('')}
        </div>
    </section>`;

    elements.content.innerHTML = html;

    document.getElementById('calendarPrev').addEventListener('click', () => {
        currentMonth.setMonth(currentMonth.getMonth() - 1);
        render();
    });
    document.getElementById('calendarNext').addEventListener('click', () => {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
        render();
    });
    document.getElementById('calendarToday').addEventListener('click', () => {
        currentMonth = new Date();
        render();
    });
}

function renderCalendarDay(date, filteredTasks) {
    const dayTasks = filteredTasks.filter(task => isSameDay(new Date(task.deadline), date));
    const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
    const isToday = isSameDay(date, new Date());
    const taskItems = dayTasks.slice(0, 3).map(task => `
        <button type="button" class="calendar-task ${task.status === 'done' ? 'done' : ''}" data-task-id="${task.id}">${escapeHtml(task.title)}</button>
    `).join('');
    const extra = dayTasks.length > 3 ? `<div class="calendar-more">+ ${dayTasks.length - 3} more</div>` : '';

    return `
        <div class="calendar-day ${isCurrentMonth ? '' : 'calendar-day-muted'}">
            <div class="calendar-day-top">
                <span class="calendar-day-number ${isToday ? 'today' : ''}">${date.getDate()}</span>
            </div>
            <div class="calendar-day-tasks">
                ${taskItems}${extra}
            </div>
        </div>
    `;
}


//==========================================
// EVENT HANDLERS
//==========================================
function handleContentClick(event) {
    const taskButton = event.target.closest('[data-task-id]');
    const deleteButton = event.target.closest('[data-delete-task]');

    if (deleteButton) {
        const taskId = deleteButton.dataset.deleteTask;
        deleteTask(taskId);
        render();
        return;
    }

    if (taskButton) {
        const taskId = taskButton.dataset.taskId;
        openModal(taskId);
    }
}

async function configureSupabase() {
    const url = prompt('Paste your Supabase URL (example: https://your-ref.supabase.co):', localStorage.getItem('supabase_url') || '');
    if (!url) return alert('Supabase URL is required to test connectivity.');
    const key = prompt('Paste your Supabase anon key (from Supabase dashboard):', localStorage.getItem('supabase_anon_key') || '');
    if (!key) return alert('Supabase anon key is required.');
    localStorage.setItem('supabase_url', url.trim());
    localStorage.setItem('supabase_anon_key', key.trim());
    try {
        await initSupabase();
        setSupabaseStatus('Supabase configured; attempting fetch...');
        await loadSupabaseTasks();
    } catch (err) {
        console.error('Error re-initializing Supabase:', err);
        setSupabaseStatus('Failed to initialize Supabase. See console.', true);
    }
}

function setupEventListeners() {
    elements.newTaskButton.addEventListener('click', () => openModal());
    elements.themeToggle.addEventListener('click', toggleTheme);
    elements.searchInput.addEventListener('input', event => {
        searchQuery = event.target.value;
        render();
    });
    elements.boardButton.addEventListener('click', () => {
        currentView = 'board';
        render();
    });
    elements.calendarButton.addEventListener('click', () => {
        currentView = 'calendar';
        render();
    });
    elements.modalClose.addEventListener('click', closeModal);
    elements.modalCancelButton.addEventListener('click', closeModal);
    elements.taskModal.addEventListener('click', event => {
        if (event.target === elements.taskModal || event.target.classList.contains('modal-backdrop')) {
            closeModal();
        }
    });
    elements.modalSaveButton.addEventListener('click', saveTask);
    elements.addSubtaskButton.addEventListener('click', addSubtask);
    elements.subtaskInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            addSubtask();
        }
    });
    elements.subtaskList.addEventListener('click', handleModalClick);
    elements.subtaskList.addEventListener('input', event => {
        if (!event.target.matches('[data-subtask-remark]')) return;
        const id = event.target.dataset.subtaskRemark;
        currentSubtasks = currentSubtasks.map(sub => sub.id === id ? { ...sub, remarks: event.target.value } : sub);
    });
    elements.content.addEventListener('click', handleContentClick);
    // Add Supabase config button for runtime testing
    const headerActions = document.querySelector('.header-actions');
    if (headerActions && !document.getElementById('supabaseConfigButton')) {
        const supBtn = document.createElement('button');
        supBtn.id = 'supabaseConfigButton';
        supBtn.type = 'button';
        supBtn.className = 'secondary-button';
        supBtn.textContent = 'Supabase';
        supBtn.style.marginLeft = '8px';
        headerActions.appendChild(supBtn);
        supBtn.addEventListener('click', configureSupabase);

        // Local API toggle
        const localBtn = document.createElement('button');
        localBtn.id = 'localApiToggle';
        localBtn.type = 'button';
        localBtn.className = 'secondary-button';
        const isLocal = localStorage.getItem('use_local_api') === '1';
        localBtn.textContent = isLocal ? 'Using Local API' : 'Use Local API';
        localBtn.style.marginLeft = '8px';
        headerActions.appendChild(localBtn);
        localBtn.addEventListener('click', async () => {
            const currently = localStorage.getItem('use_local_api') === '1';
            if (currently) {
                localStorage.removeItem('use_local_api');
                localBtn.textContent = 'Use Local API';
                setSupabaseStatus('Local API disabled; using Supabase (if configured).');
            } else {
                localStorage.setItem('use_local_api', '1');
                localBtn.textContent = 'Using Local API';
                setSupabaseStatus('Local API enabled; using browser storage for tasks.');
            }
            await loadSupabaseTasks();
            render();
        });
    }
}

//==========================================
// INITIALIZATION
//==========================================
async function initialize() {
    tasks = loadTasks() instanceof Promise ? defaultTasks : (loadTasks() || defaultTasks);
    applyTheme(getTheme());
    await loadSupabaseTasks();
    checkRecurringTasks();
    setupEventListeners();
    render();
    setInterval(checkRecurringTasks, 1000 * 60 * 60);
}

initialize();