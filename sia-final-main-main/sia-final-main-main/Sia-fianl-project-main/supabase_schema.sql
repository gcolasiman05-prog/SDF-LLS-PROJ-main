-- ========================================
-- ZenTask Harmony - Supabase Schema
-- ========================================
-- This schema defines all tables required for the ZenTask task management system
-- Run this in your Supabase SQL Editor to set up your database

-- ========================================
-- 1. TASKS TABLE
-- ========================================
-- Stores all tasks with their properties
CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assignee VARCHAR(255) DEFAULT 'Unassigned',
    status VARCHAR(20) CHECK (status IN ('todo', 'in-progress', 'done')) DEFAULT 'todo',
    priority VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
    deadline TIMESTAMP,
    is_recurring BOOLEAN DEFAULT FALSE,
    recurring_interval VARCHAR(50) DEFAULT 'none',
    remarks TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT tasks_id_notnull CHECK (id IS NOT NULL)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON public.tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON public.tasks(assignee);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON public.tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON public.tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_is_recurring ON public.tasks(is_recurring);

-- ========================================
-- 2. SUBTASKS TABLE
-- ========================================
-- Stores subtasks linked to parent tasks
CREATE TABLE IF NOT EXISTS public.subtasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    is_completed BOOLEAN DEFAULT FALSE,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT subtasks_title_notnull CHECK (title IS NOT NULL)
);

-- Create indexes for subtasks
CREATE INDEX IF NOT EXISTS idx_subtasks_task_id ON public.subtasks(task_id);
CREATE INDEX IF NOT EXISTS idx_subtasks_is_completed ON public.subtasks(is_completed);

-- ========================================
-- 3. PROFILES TABLE (Optional - for user management)
-- ========================================
-- Store user profile information
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    avatar_url TEXT,
    theme VARCHAR(20) DEFAULT 'dark',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ========================================
-- 4. TASK HISTORY TABLE (Optional - for audit trail)
-- ========================================
-- Track changes to tasks for audit purposes
CREATE TABLE IF NOT EXISTS public.task_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    changed_by VARCHAR(255),
    changed_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_history_task_id ON public.task_history(task_id);
CREATE INDEX IF NOT EXISTS idx_task_history_changed_at ON public.task_history(changed_at);

-- ========================================
-- 5. TEAM MEMBERS TABLE (Optional - for team management)
-- ========================================
-- Store team member information for assignees
CREATE TABLE IF NOT EXISTS public.team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    role VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_members_name ON public.team_members(name);

-- ========================================
-- 6. RECURRING TASK RULES TABLE (Optional - for advanced recurring logic)
-- ========================================
-- Define recurring task rules and patterns
CREATE TABLE IF NOT EXISTS public.recurring_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    interval VARCHAR(50) NOT NULL,
    frequency INT DEFAULT 1,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recurring_rules_task_id ON public.recurring_rules(task_id);
CREATE INDEX IF NOT EXISTS idx_recurring_rules_is_active ON public.recurring_rules(is_active);

-- ========================================
-- 7. TAGS TABLE (Optional - for categorization)
-- ========================================
-- Store tags for task categorization
CREATE TABLE IF NOT EXISTS public.tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    color VARCHAR(10),
    created_at TIMESTAMP DEFAULT NOW()
);

-- ========================================
-- 8. TASK TAGS TABLE (Optional - junction table)
-- ========================================
-- Link tags to tasks (many-to-many relationship)
CREATE TABLE IF NOT EXISTS public.task_tags (
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_task_tags_tag_id ON public.task_tags(tag_id);

-- ========================================
-- 9. ATTACHMENTS TABLE (Optional - for file storage)
-- ========================================
-- Store file attachments linked to tasks
CREATE TABLE IF NOT EXISTS public.attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_size INT,
    file_type VARCHAR(50),
    uploaded_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attachments_task_id ON public.attachments(task_id);

-- ========================================
-- 10. COMMENTS TABLE (Optional - for task discussions)
-- ========================================
-- Store comments on tasks
CREATE TABLE IF NOT EXISTS public.comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    author VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_task_id ON public.comments(task_id);
CREATE INDEX IF NOT EXISTS idx_comments_created_at ON public.comments(created_at);

-- ========================================
-- 11. SETTINGS TABLE (Optional - for user preferences)
-- ========================================
-- Store user-specific settings
CREATE TABLE IF NOT EXISTS public.user_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    theme VARCHAR(20) DEFAULT 'dark',
    notifications_enabled BOOLEAN DEFAULT TRUE,
    default_view VARCHAR(50) DEFAULT 'board',
    items_per_page INT DEFAULT 10,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ========================================
-- VIEWS FOR COMMON QUERIES
-- ========================================

-- View: All tasks with subtask count
CREATE OR REPLACE VIEW public.tasks_with_subtask_count AS
SELECT 
    t.id,
    t.title,
    t.description,
    t.assignee,
    t.status,
    t.priority,
    t.deadline,
    t.is_recurring,
    t.recurring_interval,
    t.remarks,
    t.created_at,
    t.updated_at,
    COUNT(s.id) as subtask_count,
    SUM(CASE WHEN s.is_completed THEN 1 ELSE 0 END) as completed_subtask_count
FROM public.tasks t
LEFT JOIN public.subtasks s ON t.id = s.task_id
GROUP BY t.id;

-- View: Overdue tasks
CREATE OR REPLACE VIEW public.overdue_tasks AS
SELECT 
    id,
    title,
    assignee,
    priority,
    deadline,
    status
FROM public.tasks
WHERE deadline < NOW() AND status != 'done';

-- View: Recurring tasks
CREATE OR REPLACE VIEW public.recurring_tasks_view AS
SELECT 
    id,
    title,
    assignee,
    recurring_interval,
    deadline,
    status
FROM public.tasks
WHERE is_recurring = TRUE AND status != 'done';

-- ========================================
-- SAMPLE DATA (Optional - for testing)
-- ========================================
-- Uncomment and run if you want sample data

/*
INSERT INTO public.tasks (title, description, assignee, status, priority, deadline, remarks, is_recurring, recurring_interval)
VALUES 
    ('Welcome to ZenTask! 🚀', 'Explore the board, create new tasks, and try switching to Calendar view.', 'ZenBot', 'todo', 'high', NOW() + INTERVAL '2 days', 'We hope you enjoy this clean interface!', FALSE, 'none'),
    ('Weekly Team Sync', 'Review progress and discuss next steps.', 'Design Team', 'in-progress', 'medium', NOW() + INTERVAL '5 days', '', TRUE, 'weekly'),
    ('Project Kickoff', 'Start planning the new feature rollout.', 'Alex Rivera', 'todo', 'high', NOW() + INTERVAL '7 days', 'Agenda: Goals, timeline, resources', FALSE, 'none');

-- Insert sample subtasks
INSERT INTO public.subtasks (task_id, title, is_completed, remarks)
SELECT id, 'Create your first task', FALSE, 'Click the New Task button'
FROM public.tasks
WHERE title = 'Welcome to ZenTask! 🚀'
LIMIT 1;

INSERT INTO public.subtasks (task_id, title, is_completed, remarks)
SELECT id, 'Toggle Dark Mode', FALSE, 'Check the sidebar moon icon'
FROM public.tasks
WHERE title = 'Welcome to ZenTask! 🚀'
LIMIT 1;
*/

-- ========================================
-- ROW LEVEL SECURITY (RLS) - Optional
-- ========================================
-- Enable RLS for security
-- ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;

-- Create policy for tasks (allow all for now - adjust as needed)
-- CREATE POLICY "Allow all access to tasks" ON public.tasks
--     FOR ALL USING (true);

-- CREATE POLICY "Allow all access to subtasks" ON public.subtasks
--     FOR ALL USING (true);
