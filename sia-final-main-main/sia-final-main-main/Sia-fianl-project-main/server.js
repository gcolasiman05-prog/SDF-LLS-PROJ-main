//==========================================
// SETUP & IMPORTS
//==========================================
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

//==========================================
// CONSTANTS
//==========================================
const PORT = 3000;

//==========================================
// DATA STORAGE
//==========================================
let tasks = [];
let taskId = 1;

//==========================================
// HOME
//==========================================
app.get("/", (req, res) => {
    res.send("ZenTask API Running");
});

//==========================================
// GET - RETRIEVE TASKS
//==========================================
// GET all tasks
app.get("/tasks", (req, res) => {
    res.json(tasks);
});

// GET one task by ID
app.get("/tasks/:id", (req, res) => {
    const task = tasks.find(t => t.id == req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json(task);
});

//==========================================
// POST - CREATE TASK
//==========================================
app.post("/tasks", (req, res) => {
    const { title, description, assignee, status, priority, deadline, subtasks, remarks, isRecurring, recurringInterval } = req.body;

    // Validation
    if (!title) {
        return res.status(400).json({ message: "Title is required" });
    }

    if (!status || !["todo", "in-progress", "done"].includes(status)) {
        return res.status(400).json({ message: "Status must be: todo, in-progress, or done" });
    }

    if (!priority || !["low", "medium", "high"].includes(priority)) {
        return res.status(400).json({ message: "Priority must be: low, medium, or high" });
    }

    const newTask = {
        id: taskId++,
        title,
        description: description || "",
        assignee: assignee || "Unassigned",
        status,
        priority,
        deadline: deadline || new Date().toISOString(),
        subtasks: subtasks || [],
        remarks: remarks || "",
        isRecurring: isRecurring || false,
        recurringInterval: recurringInterval || "none",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    tasks.push(newTask);
    res.status(201).json({ message: "Task created", task: newTask });
});

//==========================================
// PUT - UPDATE TASK
//==========================================
app.put("/tasks/:id", (req, res) => {
    const task = tasks.find(t => t.id == req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const { title, description, assignee, status, priority, deadline, subtasks, remarks, isRecurring, recurringInterval } = req.body;

    // Validation
    if (status && !["todo", "in-progress", "done"].includes(status)) {
        return res.status(400).json({ message: "Status must be: todo, in-progress, or done" });
    }

    if (priority && !["low", "medium", "high"].includes(priority)) {
        return res.status(400).json({ message: "Priority must be: low, medium, or high" });
    }

    // Update fields
    task.title = title ?? task.title;
    task.description = description ?? task.description;
    task.assignee = assignee ?? task.assignee;
    task.status = status ?? task.status;
    task.priority = priority ?? task.priority;
    task.deadline = deadline ?? task.deadline;
    task.subtasks = subtasks ?? task.subtasks;
    task.remarks = remarks ?? task.remarks;
    task.isRecurring = isRecurring ?? task.isRecurring;
    task.recurringInterval = recurringInterval ?? task.recurringInterval;
    task.updatedAt = new Date().toISOString();

    res.json({ message: "Task updated", task });
});

//==========================================
// DELETE - REMOVE TASK
//==========================================
app.delete("/tasks/:id", (req, res) => {
    const index = tasks.findIndex(t => t.id == req.params.id);
    if (index === -1) return res.status(404).json({ message: "Task not found" });

    const deletedTask = tasks.splice(index, 1);
    res.json({ message: "Task deleted", task: deletedTask[0] });
});

//==========================================
// SUMMARY STATS
//==========================================
app.get("/tasks-summary/stats", (req, res) => {
    const totalTasks = tasks.length;
    const todoCount = tasks.filter(t => t.status === "todo").length;
    const inProgressCount = tasks.filter(t => t.status === "in-progress").length;
    const doneCount = tasks.filter(t => t.status === "done").length;
    const highPriorityCount = tasks.filter(t => t.priority === "high").length;
    const recurringCount = tasks.filter(t => t.isRecurring).length;

    res.json({
        totalTasks,
        todoCount,
        inProgressCount,
        doneCount,
        highPriorityCount,
        recurringCount,
        completionRate: totalTasks > 0 ? ((doneCount / totalTasks) * 100).toFixed(2) : 0,
    });
});

//==========================================
// SUBTASK OPERATIONS
//==========================================
// Add subtask to a task
app.post("/tasks/:id/subtasks", (req, res) => {
    const task = tasks.find(t => t.id == req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const { title, remarks } = req.body;
    if (!title) return res.status(400).json({ message: "Subtask title is required" });

    const subtaskId = Date.now().toString();
    const newSubtask = {
        id: subtaskId,
        title,
        isCompleted: false,
        remarks: remarks || "",
    };

    task.subtasks.push(newSubtask);
    task.updatedAt = new Date().toISOString();

    res.status(201).json({ message: "Subtask added", subtask: newSubtask });
});

// Update subtask
app.put("/tasks/:taskId/subtasks/:subtaskId", (req, res) => {
    const task = tasks.find(t => t.id == req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const subtask = task.subtasks.find(s => s.id == req.params.subtaskId);
    if (!subtask) return res.status(404).json({ message: "Subtask not found" });

    const { title, isCompleted, remarks } = req.body;

    subtask.title = title ?? subtask.title;
    subtask.isCompleted = isCompleted ?? subtask.isCompleted;
    subtask.remarks = remarks ?? subtask.remarks;
    task.updatedAt = new Date().toISOString();

    res.json({ message: "Subtask updated", subtask });
});

// Delete subtask
app.delete("/tasks/:taskId/subtasks/:subtaskId", (req, res) => {
    const task = tasks.find(t => t.id == req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const index = task.subtasks.findIndex(s => s.id == req.params.subtaskId);
    if (index === -1) return res.status(404).json({ message: "Subtask not found" });

    const deletedSubtask = task.subtasks.splice(index, 1);
    task.updatedAt = new Date().toISOString();

    res.json({ message: "Subtask deleted", subtask: deletedSubtask[0] });
});

//==========================================
// SERVER START
//==========================================
app.listen(PORT, () => {
    console.log(`ZenTask API running on http://localhost:${PORT}`);
});
