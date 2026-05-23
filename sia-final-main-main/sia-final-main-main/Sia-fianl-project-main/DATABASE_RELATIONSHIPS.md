# ZenTask Database Schema Relationships

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ZENTASK DATABASE SCHEMA                             │
└─────────────────────────────────────────────────────────────────────────────┘

                            PRIMARY ENTITIES
                            ═════════════════

                          ┌──────────────────┐
                          │      TASKS       │
                          ├──────────────────┤
                          │ id (PK)          │
                          │ title            │
                          │ description      │
                          │ assignee         │
                          │ status           │◄─────── 'todo', 'in-progress', 'done'
                          │ priority         │◄─────── 'low', 'medium', 'high'
                          │ deadline         │
                          │ is_recurring     │
                          │ recurring_interval
                          │ remarks          │
                          │ created_at       │
                          │ updated_at       │
                          └──────────────────┘
                                  │
                ┌─────────────────┼─────────────────┐
                │                 │                 │
                │ (1:N)           │ (1:N)           │ (1:N)
                ▼                 ▼                 ▼
          ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
          │  SUBTASKS    │  │  ATTACHMENTS │  │  COMMENTS    │
          ├──────────────┤  ├──────────────┤  ├──────────────┤
          │ id (PK)      │  │ id (PK)      │  │ id (PK)      │
          │ task_id (FK) │  │ task_id (FK) │  │ task_id (FK) │
          │ title        │  │ file_name    │  │ author       │
          │ is_completed │  │ file_url     │  │ content      │
          │ remarks      │  │ file_size    │  │ created_at   │
          │ created_at   │  │ file_type    │  │ updated_at   │
          │ updated_at   │  │ uploaded_by  │  └──────────────┘
          └──────────────┘  │ created_at   │
                            └──────────────┘

                       SUPPORTING ENTITIES
                       ═══════════════════

          ┌──────────────────┐           ┌──────────────────┐
          │   TEAM_MEMBERS   │           │   RECURRING_RULES│
          ├──────────────────┤           ├──────────────────┤
          │ id (PK)          │           │ id (PK)          │
          │ name             │           │ task_id (FK)     │
          │ email            │           │ interval         │
          │ role             │           │ frequency        │
          │ created_at       │           │ start_date       │
          │ updated_at       │           │ end_date         │
          └──────────────────┘           │ is_active        │
                 ▲                       │ created_at       │
                 │ (Lookup)              │ updated_at       │
                 │                       └──────────────────┘
            Referenced                        │
            by assignee                       │ (1:1)
            field in TASKS                    │
                                              ▼
                                    (Advanced recurring
                                     task patterns)

        ┌──────────────────┐      ┌──────────────────┐
        │      TAGS        │      │   TASK_HISTORY   │
        ├──────────────────┤      ├──────────────────┤
        │ id (PK)          │      │ id (PK)          │
        │ name             │      │ task_id (FK)     │
        │ color            │      │ action           │
        │ created_at       │      │ old_values       │
        └──────────────────┘      │ new_values       │
               │                  │ changed_by       │
               │ (M:N via         │ changed_at       │
               │  TASK_TAGS)      └──────────────────┘
               │
        ┌──────────────────┐      ┌──────────────────┐
        │   TASK_TAGS      │      │    PROFILES      │
        ├──────────────────┤      ├──────────────────┤
        │ task_id (FK)     │      │ id (PK)          │
        │ tag_id (FK)      │      │ username         │
        └──────────────────┘      │ email            │
                                  │ avatar_url       │
                                  │ theme            │
                                  │ created_at       │
                                  │ updated_at       │
                                  └──────────────────┘

        ┌──────────────────┐
        │  USER_SETTINGS   │
        ├──────────────────┤
        │ id (PK)          │
        │ user_id          │
        │ theme            │
        │ notifications_en │
        │ default_view     │
        │ items_per_page   │
        │ created_at       │
        │ updated_at       │
        └──────────────────┘
```

## Data Relationships Summary

### One-to-Many (1:N) Relationships
```
TASKS (1) ──── (N) SUBTASKS
    │ One task has many subtasks
    └─ Deleting a task cascades to delete all its subtasks

TASKS (1) ──── (N) ATTACHMENTS
    │ One task can have multiple file attachments
    └─ Deleting a task cascades to delete all attachments

TASKS (1) ──── (N) COMMENTS
    │ One task can have multiple comments/discussions
    └─ Deleting a task cascades to delete all comments

TASKS (1) ──── (N) TASK_HISTORY
    │ One task can have many history records
    └─ Deleting a task cascades to delete history

TASKS (1) ──── (N) RECURRING_RULES
    │ One task can have recurring rules defined
    └─ Deleting a task cascades to delete rules
```

### Many-to-Many (M:N) Relationships
```
TASKS (M) ─── TAGS (N) via TASK_TAGS
    │ One task can have many tags
    └─ One tag can be applied to many tasks
```

### Lookup References
```
tasks.assignee ──────→ team_members.name
    │ Assignee field references team member (not strict FK)
    └─ Allows flexibility for "Unassigned" or custom names
```

---

## Data Flow Diagram

```
┌──────────────┐
│   Frontend   │
│   (app.js)   │
└──────┬───────┘
       │
       │ CREATE, READ, UPDATE, DELETE
       ▼
┌──────────────────────────────────────┐
│     Supabase Client (JS SDK)         │
│  (supabaseClient.js)                 │
└──────┬───────────────────────────────┘
       │
       │ REST API / Realtime
       ▼
┌──────────────────────────────────────┐
│   Supabase Backend                   │
│   ├─ PostgreSQL Database             │
│   │  ├─ tasks table                  │
│   │  ├─ subtasks table               │
│   │  ├─ profiles table               │
│   │  └─ ... other tables             │
│   │                                  │
│   ├─ Auth (JWT tokens)               │
│   ├─ Row Level Security (RLS)        │
│   └─ Realtime subscriptions          │
└──────────────────────────────────────┘
       ▲
       │
       │ Updated Anon Key
       │ New Project URL
       └──────────────────────────────────┘
              (hfkktvqufnrqvhezolgr.supabase.co)
```

---

## Query Examples by Use Case

### Use Case 1: Display All Tasks on Board
```sql
SELECT * FROM public.tasks_with_subtask_count
ORDER BY priority DESC, deadline ASC;
```

### Use Case 2: Get Task with All Subtasks
```sql
SELECT 
    t.id, t.title, t.description, t.status, t.priority,
    json_agg(
        json_build_object(
            'id', s.id,
            'title', s.title,
            'is_completed', s.is_completed
        )
    ) as subtasks
FROM public.tasks t
LEFT JOIN public.subtasks s ON t.id = s.task_id
WHERE t.id = 'task-uuid'
GROUP BY t.id;
```

### Use Case 3: Get Overdue Tasks by Assignee
```sql
SELECT * FROM public.overdue_tasks
WHERE assignee = 'Alex Rivera'
ORDER BY deadline ASC;
```

### Use Case 4: Get Recurring Tasks Schedule
```sql
SELECT t.id, t.title, t.deadline, r.interval, r.frequency
FROM public.tasks t
JOIN public.recurring_rules r ON t.id = r.task_id
WHERE r.is_active = true
ORDER BY t.deadline;
```

### Use Case 5: Get Task Completion Stats
```sql
SELECT 
    status,
    COUNT(*) as task_count,
    AVG(EXTRACT(DAY FROM (updated_at - created_at))) as avg_days_to_complete
FROM public.tasks
GROUP BY status;
```

---

## Cascade Delete Behavior

When you delete a task, all related records are automatically deleted:

```
DELETE FROM tasks WHERE id = 'task-uuid'
    ↓
    ├─ Subtasks deleted (via CASCADE)
    ├─ Attachments deleted (via CASCADE)
    ├─ Comments deleted (via CASCADE)
    ├─ Task History records deleted (via CASCADE)
    ├─ Recurring Rules deleted (via CASCADE)
    └─ Task Tags deleted (via CASCADE)
```

---

## Performance Indexes

All tables have indexes on frequently queried columns:

```
tasks:
  ├─ idx_tasks_status
  ├─ idx_tasks_priority
  ├─ idx_tasks_assignee
  ├─ idx_tasks_deadline
  ├─ idx_tasks_created_at
  └─ idx_tasks_is_recurring

subtasks:
  ├─ idx_subtasks_task_id
  └─ idx_subtasks_is_completed

profiles:
  ├─ idx_profiles_username
  └─ idx_profiles_email

[And more...]
```

These indexes dramatically speed up filtering and sorting operations.

---

## Table Size Estimates

```
For 1,000 tasks with average 3 subtasks each:

tasks:              ~500 KB
subtasks:           ~300 KB
task_tags:          ~150 KB
task_history:       ~1.5 MB (depends on change frequency)
comments:           ~500 KB (depends on usage)
attachments:        ~100 KB (metadata only)
subtotal:           ~3 MB
```

Supabase free tier provides 500 MB of storage, easily accommodating thousands of tasks.

---

