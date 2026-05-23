# ZenTask Supabase Schema Setup Guide

## Overview
This guide explains how to set up your Supabase database with the complete ZenTask schema.

## 📊 Database Schema Summary

### Core Tables (Essential)

#### 1. **tasks** - Main task storage
```
Columns:
- id (UUID, Primary Key)
- title (VARCHAR 255, NOT NULL)
- description (TEXT)
- assignee (VARCHAR 255)
- status (VARCHAR 20) - Values: 'todo', 'in-progress', 'done'
- priority (VARCHAR 20) - Values: 'low', 'medium', 'high'
- deadline (TIMESTAMP)
- is_recurring (BOOLEAN)
- recurring_interval (VARCHAR 50) - Values: 'none', 'daily', 'weekly', 'monthly', etc.
- remarks (TEXT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)

Indexes: status, priority, assignee, deadline, created_at, is_recurring
```

#### 2. **subtasks** - Subtasks linked to parent tasks
```
Columns:
- id (UUID, Primary Key)
- task_id (UUID, Foreign Key → tasks.id)
- title (VARCHAR 255, NOT NULL)
- is_completed (BOOLEAN)
- remarks (TEXT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)

Indexes: task_id, is_completed
```

### Optional Enhancement Tables

#### 3. **profiles** - User profile management
- username, email, avatar_url, theme preference, timestamps

#### 4. **task_history** - Audit trail for task changes
- Tracks who changed what and when

#### 5. **team_members** - Team member directory
- Store assignee information

#### 6. **recurring_rules** - Advanced recurring task logic
- Define complex recurring patterns

#### 7. **tags** - Task categorization
- Flexible tagging system

#### 8. **task_tags** - Junction table for many-to-many relationship
- Link multiple tags to tasks

#### 9. **attachments** - File attachments
- Store file references for tasks

#### 10. **comments** - Task discussions
- Comments and notes on tasks

#### 11. **user_settings** - User preferences
- Theme, notifications, default view, pagination

### Views (Pre-built Queries)

- **tasks_with_subtask_count** - Get tasks with completion stats
- **overdue_tasks** - List all overdue tasks
- **recurring_tasks_view** - List active recurring tasks

---

## 🚀 Setup Instructions

### Step 1: Access Supabase SQL Editor
1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to **SQL Editor** in the left sidebar
4. Click **New Query**

### Step 2: Copy and Run the Schema
1. Open the file: `supabase_schema.sql`
2. Copy all the SQL code
3. Paste it into the Supabase SQL Editor
4. Click **Run** (or press Ctrl+Enter)

✅ **All tables, indexes, and views will be created automatically!**

### Step 3: Enable Row-Level Security (Optional but Recommended)
If you want to restrict data access by user:

1. Go to **Authentication** in Supabase
2. Create authentication policies for your tables
3. Uncomment the RLS section at the bottom of the SQL file

---

## 📝 Data Structure Examples

### Creating a Task
```json
{
  "title": "Build new feature",
  "description": "Create user dashboard",
  "assignee": "Alex Rivera",
  "status": "in-progress",
  "priority": "high",
  "deadline": "2026-06-15T23:59:59Z",
  "is_recurring": false,
  "recurring_interval": "none",
  "remarks": "Design is ready"
}
```

### Task with Subtasks
```json
{
  "id": "uuid-here",
  "title": "Project Launch",
  "assignee": "Team Lead",
  "status": "in-progress",
  "priority": "high",
  "subtasks": [
    {
      "id": "uuid-here",
      "title": "Finalize design",
      "is_completed": true,
      "remarks": "Approved by stakeholders"
    },
    {
      "id": "uuid-here",
      "title": "Deploy to production",
      "is_completed": false,
      "remarks": "Scheduled for Friday"
    }
  ]
}
```

### Recurring Task
```json
{
  "title": "Weekly Team Meeting",
  "assignee": "Team",
  "is_recurring": true,
  "recurring_interval": "weekly",
  "deadline": "2026-05-30T10:00:00Z"
}
```

---

## 🔄 API Integration with Your App

### Update supabaseClient.js to use new schema

The tables are already compatible. Your app expects:
- `tasks` table with all the fields you're using ✅
- `subtasks` table with nested relationship ✅

### Example Queries You Can Run

#### Get all tasks with subtask count
```sql
SELECT * FROM public.tasks_with_subtask_count;
```

#### Get overdue tasks
```sql
SELECT * FROM public.overdue_tasks;
```

#### Get tasks by assignee
```sql
SELECT * FROM public.tasks WHERE assignee = 'Alex Rivera' ORDER BY deadline;
```

#### Get completed subtasks for a task
```sql
SELECT * FROM public.subtasks 
WHERE task_id = 'task-uuid' AND is_completed = true;
```

#### Get recurring tasks
```sql
SELECT * FROM public.recurring_tasks_view;
```

---

## 🛡️ Data Validation Rules

### Status Values
- `todo` - Task not started
- `in-progress` - Task is being worked on
- `done` - Task is completed

### Priority Values
- `low` - Low priority
- `medium` - Medium priority
- `high` - High priority/Urgent

### Recurring Intervals
- `none` - Non-recurring task
- `daily` - Every day
- `weekly` - Every week
- `monthly` - Every month
- `yearly` - Every year

---

## 📌 Important Notes

1. **IDs are UUIDs** - Your app should use UUIDs (already configured in supabaseClient.js)
2. **Automatic Timestamps** - `created_at` and `updated_at` are set automatically
3. **Foreign Keys** - Deleting a task automatically deletes all related subtasks
4. **Indexes** - Created for performance on common queries
5. **Optional Tables** - You can add more tables as your system grows

---

## 🔐 Security Considerations

- **Row Level Security (RLS)** - Disabled by default for testing, enable for production
- **Anon Key** - Current setup uses public access (fine for MVP)
- **Service Role** - Use only on backend for sensitive operations

---

## ✅ Verification

After running the SQL:

1. Go to **Table Editor** in Supabase
2. You should see these tables:
   - ✅ tasks
   - ✅ subtasks
   - ✅ profiles
   - ✅ task_history
   - ✅ team_members
   - ✅ recurring_rules
   - ✅ tags
   - ✅ task_tags
   - ✅ attachments
   - ✅ comments
   - ✅ user_settings

3. Click each table to verify columns and data types

---

## 🎯 Next Steps

1. ✅ Run the SQL schema
2. ✅ Test creating a task via your app
3. ✅ Verify data appears in Supabase Table Editor
4. ✅ Test search, filter, and update operations
5. ✅ Enable RLS when ready for production

---

## 💡 Tips

- Use `supabase-test.js` to verify connection
- Check browser console for any error messages
- Make sure your Anon Key has the correct permissions
- Use Supabase Studio to browse and test queries

---

Happy task managing! 🚀📋
