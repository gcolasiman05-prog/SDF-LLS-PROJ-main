// Wait for Supabase to load from CDN
let supabase = null;

// Local in-browser mock API (fallback when Node or Supabase are unavailable)
function isLocalApi() {
    try { return localStorage.getItem('use_local_api') === '1'; } catch (e) { return false; }
}

function readLocalTasks() {
    try {
        const raw = localStorage.getItem('local_api_tasks');
        if (!raw) return [];
        return JSON.parse(raw);
    } catch (e) { return []; }
}

function writeLocalTasks(tasks) {
    try { localStorage.setItem('local_api_tasks', JSON.stringify(tasks)); } catch (e) {}
}

function localGenerateId() {
    return `local-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
}

async function localFetchTasks() {
    return readLocalTasks();
}

async function localCreateTask(task) {
    const tasks = readLocalTasks();
    const newTask = {
        id: localGenerateId(),
        title: task.title || '',
        description: task.description || '',
        assignee: task.assignee || 'Unassigned',
        status: task.status || 'todo',
        priority: task.priority || 'medium',
        deadline: task.deadline || new Date().toISOString(),
        is_recurring: !!task.isRecurring,
        recurring_interval: task.recurringInterval || 'none',
        remarks: task.remarks || '',
        created_at: task.createdAt || new Date().toISOString(),
        updated_at: task.updatedAt || new Date().toISOString(),
        subtasks: Array.isArray(task.subtasks) ? task.subtasks.map(sub => ({ id: localGenerateId(), title: sub.title, is_completed: !!sub.isCompleted, remarks: sub.remarks || '' })) : []
    };
    tasks.push(newTask);
    writeLocalTasks(tasks);
    return newTask;
}

async function localUpdateTask(taskId, task) {
    const tasks = readLocalTasks();
    const idx = tasks.findIndex(t => String(t.id) === String(taskId));
    if (idx === -1) return null;
    const existing = tasks[idx];
    const updated = {
        ...existing,
        title: task.title ?? existing.title,
        description: task.description ?? existing.description,
        assignee: task.assignee ?? existing.assignee,
        status: task.status ?? existing.status,
        priority: task.priority ?? existing.priority,
        deadline: task.deadline ?? existing.deadline,
        is_recurring: task.isRecurring ?? existing.is_recurring,
        recurring_interval: task.recurringInterval ?? existing.recurring_interval,
        remarks: task.remarks ?? existing.remarks,
        updated_at: task.updatedAt || new Date().toISOString(),
        subtasks: Array.isArray(task.subtasks) ? task.subtasks.map(sub => ({ id: sub.id || localGenerateId(), title: sub.title, is_completed: !!sub.isCompleted, remarks: sub.remarks || '' })) : existing.subtasks
    };
    tasks[idx] = updated;
    writeLocalTasks(tasks);
    return updated;
}

async function localDeleteTask(taskId) {
    let tasks = readLocalTasks();
    const before = tasks.length;
    tasks = tasks.filter(t => String(t.id) !== String(taskId));
    writeLocalTasks(tasks);
    return tasks.length !== before;
}

async function localUpdateSubtask(subtaskId, isCompleted, remarks) {
    const tasks = readLocalTasks();
    for (let t of tasks) {
        if (!Array.isArray(t.subtasks)) continue;
        const s = t.subtasks.find(s => String(s.id) === String(subtaskId));
        if (s) {
            s.is_completed = !!isCompleted;
            s.remarks = remarks ?? s.remarks;
            writeLocalTasks(tasks);
            return s;
        }
    }
    return null;
}

async function initSupabase() {
  if (supabase) return supabase;
  
  // Wait for Supabase to be available on window
  let attempts = 0;
  while (!window.supabase && attempts < 50) {
    await new Promise(r => setTimeout(r, 100));
    attempts++;
  }
  
    if (!window.supabase) {
        console.warn('Supabase library did not load');
        return null;
    }

    const { createClient } = window.supabase;

    // Allow runtime override via localStorage so you can paste dashboard values without editing code.
    const overrideUrl = (typeof localStorage !== 'undefined') ? localStorage.getItem('supabase_url') : null;
    const overrideKey = (typeof localStorage !== 'undefined') ? localStorage.getItem('supabase_anon_key') : null;

    const SUPABASE_URL = overrideUrl || 'https://hfkktvqufnrqvhezolgr.supabase.co'; // replace if needed
    const SUPABASE_ANON_KEY = overrideKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhma2t0dnF1Zm5ycXZoZXpvbGdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1MzU2MjksImV4cCI6MjA5NTExMTYyOX0._fDsMVxH9rs5bQ2Mpv49Isl1X1xbJIcDo20NGK_osoI';

    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return supabase;
}

function reportSupabaseError(message, error) {
  const text = error?.message || (typeof error === 'string' ? error : JSON.stringify(error));
  console.error(message, error);
  const bannerId = 'supabase-error-banner';
  let banner = document.getElementById(bannerId);
  if (!banner) {
    banner = document.createElement('div');
    banner.id = bannerId;
    banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;padding:14px 18px;background:#b22222;color:#fff;z-index:9999;font-family:system-ui,sans-serif;font-size:13px;text-align:center;box-shadow:0 -4px 18px rgba(0,0,0,0.25);';
    document.body.appendChild(banner);
  }
  banner.textContent = `${message}: ${text}`;
}

function buildTaskPayload(task) {
  const payload = {
    title: task.title,
    description: task.description,
    assignee: task.assignee,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
  };

  if (task.isRecurring !== undefined) payload.is_recurring = task.isRecurring;
  if (task.recurringInterval !== undefined) payload.recurring_interval = task.recurringInterval;
  if (task.remarks !== undefined) payload.remarks = task.remarks;
  if (task.createdAt !== undefined) payload.created_at = task.createdAt;
  if (task.updatedAt !== undefined) payload.updated_at = task.updatedAt;

  return payload;
}

function shouldRetryWrite(error) {
  const message = (error?.message || '').toLowerCase();
  return /column .* does not exist|invalid input syntax|cannot cast|relation .* does not exist/.test(message);
}

function mapTaskRecord(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    assignee: task.assignee,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
    isRecurring: task.is_recurring,
    recurringInterval: task.recurring_interval,
    remarks: task.remarks,
    createdAt: task.created_at,
    updatedAt: task.updated_at,
    subtasks: Array.isArray(task.subtasks) ? task.subtasks.map(sub => ({
      id: sub.id,
      title: sub.title,
      isCompleted: sub.is_completed,
      remarks: sub.remarks
    })) : []
  };
}

export { initSupabase };

// Fetch all tasks with their subtasks
export async function fetchTasks() {
    try {
        if (isLocalApi()) {
            const local = await localFetchTasks();
            return Array.isArray(local) ? local.map(mapTaskRecord) : [];
        }

        const client = await initSupabase();
        if (!client) throw new Error('Supabase not initialized');

        // Fetch tasks without nested query
        const { data: tasks, error: tasksError } = await client
            .from('tasks')
            .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at');

        if (tasksError) {
            console.error('Error fetching tasks:', tasksError);
            return null;
        }

        // Fetch all subtasks separately
        const { data: allSubtasks, error: subtasksError } = await client
            .from('subtasks')
            .select('id, task_id, title, is_completed, remarks');

        if (subtasksError) {
            console.error('Error fetching subtasks:', subtasksError);
            // Continue anyway, just with empty subtasks
        }

        // Map subtasks to their parent tasks
        const subtaskMap = {};
        if (allSubtasks) {
            allSubtasks.forEach(subtask => {
                if (!subtaskMap[subtask.task_id]) {
                    subtaskMap[subtask.task_id] = [];
                }
                subtaskMap[subtask.task_id].push(subtask);
            });
        }

        // Attach subtasks to tasks
        const tasksWithSubtasks = tasks.map(task => ({
            ...task,
            subtasks: subtaskMap[task.id] || []
        }));

        return tasksWithSubtasks.map(mapTaskRecord);
    } catch (error) {
        console.error('Error in fetchTasks:', error);
        return null;
    }
}

// Create a new task
export async function createTask(task) {
    try {

        if (isLocalApi()) {
            const created = await localCreateTask(task);
            return mapTaskRecord(created);
        }

        await initSupabase();
        const payload = buildTaskPayload(task);
        let { data: newTask, error } = await supabase
            .from('tasks')
            .insert(payload)
            .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
            .single();

        if (error && shouldRetryWrite(error)) {
            reportSupabaseError('Primary task create failed', error);
            const fallbackPayload = buildTaskPayload({
                ...task,
                isRecurring: undefined,
                recurringInterval: undefined,
                remarks: undefined,
                createdAt: undefined,
                updatedAt: undefined
            });
            const fallbackResult = await supabase
                .from('tasks')
                .insert(fallbackPayload)
                .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
                .single();
            newTask = fallbackResult.data;
            error = fallbackResult.error;
        }

        if (error) {
            reportSupabaseError('Error creating task', error);
            return null;
        }

        console.log('Supabase created task:', newTask);

        // Create subtasks if any
        if (task.subtasks && task.subtasks.length > 0) {
            const subtasksData = task.subtasks.map(sub => ({
                task_id: newTask.id,
                title: sub.title,
                is_completed: sub.isCompleted,
                remarks: sub.remarks
            }));

            const { error: subtaskError } = await supabase
                .from('subtasks')
                .insert(subtasksData);

            if (subtaskError) {
                console.error('Error creating subtasks:', subtaskError);
            }
        }

        const { data: fullTask, error: fullTaskError } = await supabase
            .from('tasks')
            .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
            .eq('id', newTask.id)
            .single();

        if (fullTaskError) {
            console.error('Error fetching full created task:', fullTaskError);
            return mapTaskRecord(newTask);
        }

        // Fetch subtasks separately
        const { data: subtasks, error: subtasksError } = await supabase
            .from('subtasks')
            .select('id, title, is_completed, remarks')
            .eq('task_id', newTask.id);

        if (!subtasksError && subtasks) {
            fullTask.subtasks = subtasks;
        }

        return mapTaskRecord(fullTask);
    } catch (error) {
        console.error('Error in createTask:', error);
        return null;
    }
}

// Update an existing task
export async function updateTask(taskId, task) {
    try {
        if (isLocalApi()) {
            const updated = await localUpdateTask(taskId, task);
            return mapTaskRecord(updated);
        }

        await initSupabase();
        const payload = buildTaskPayload(task);
        let { data: updatedTask, error } = await supabase
            .from('tasks')
            .update(payload)
            .eq('id', taskId)
            .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
            .single();

        if (error && shouldRetryWrite(error)) {
            reportSupabaseError('Primary task update failed', error);
            const fallbackPayload = buildTaskPayload({
                ...task,
                isRecurring: undefined,
                recurringInterval: undefined,
                remarks: undefined,
                updatedAt: undefined
            });
            const fallbackResult = await supabase
                .from('tasks')
                .update(fallbackPayload)
                .eq('id', taskId)
                .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
                .single();
            updatedTask = fallbackResult.data;
            error = fallbackResult.error;
        }

        if (error) {
            reportSupabaseError('Error updating task', error);
            return null;
        }

        console.log('Supabase updated task:', updatedTask);

        // Delete old subtasks
        const { error: deleteError } = await supabase
            .from('subtasks')
            .delete()
            .eq('task_id', taskId);

        if (deleteError) {
            console.error('Error deleting old subtasks:', deleteError);
        }

        // Create new subtasks if any
        if (task.subtasks && task.subtasks.length > 0) {
            const subtasksData = task.subtasks.map(sub => ({
                task_id: taskId,
                title: sub.title,
                is_completed: sub.isCompleted,
                remarks: sub.remarks
            }));

            const { error: subtaskError } = await supabase
                .from('subtasks')
                .insert(subtasksData);

            if (subtaskError) {
                console.error('Error creating subtasks:', subtaskError);
            }
        }

        const { data: fullTask, error: fullTaskError } = await supabase
            .from('tasks')
            .select('id, title, description, assignee, status, priority, deadline, is_recurring, recurring_interval, remarks, created_at, updated_at')
            .eq('id', taskId)
            .single();

        if (fullTaskError) {
            console.error('Error fetching full updated task:', fullTaskError);
            return mapTaskRecord(updatedTask);
        }

        // Fetch subtasks separately
        const { data: subtasks, error: subtasksError } = await supabase
            .from('subtasks')
            .select('id, title, is_completed, remarks')
            .eq('task_id', taskId);

        if (!subtasksError && subtasks) {
            fullTask.subtasks = subtasks;
        }

        return mapTaskRecord(fullTask);
    } catch (error) {
        console.error('Error in updateTask:', error);
        return null;
    }
}

// Delete a task (and its subtasks via cascade)
export async function deleteTaskFromDB(taskId) {
    try {
        if (isLocalApi()) {
            return await localDeleteTask(taskId);
        }

        await initSupabase();
        const { error } = await supabase
            .from('tasks')
            .delete()
            .eq('id', taskId);

        if (error) {
            reportSupabaseError('Error deleting task', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in deleteTaskFromDB:', error);
        return false;
    }
}

// Update a single subtask
export async function updateSubtask(subtaskId, isCompleted, remarks) {
    try {
        if (isLocalApi()) {
            return await localUpdateSubtask(subtaskId, isCompleted, remarks);
        }

        await initSupabase();
        const { data, error } = await supabase
            .from('subtasks')
            .update({
                is_completed: isCompleted,
                remarks: remarks
            })
            .eq('id', subtaskId)
            .select('id, title, is_completed, remarks')
            .single();

        if (error) {
            console.error('Error updating subtask:', error);
            return null;
        }

        return data;
    } catch (error) {
        console.error('Error in updateSubtask:', error);
        return null;
    }
}
