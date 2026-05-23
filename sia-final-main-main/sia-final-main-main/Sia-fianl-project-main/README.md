# ZenTask (local)

This project contains a frontend (`app.js`, `index.html`) and a simple Node/Express backend (`server.js`).

## Quick setup

1. Install project dependencies:

```bash
npm install
```

2. (Optional) Configure Git on your machine and set your user name/email:

```bash
# replace email@example.com with your email
git config --global user.name "aaron5k1"
git config --global user.email "email@example.com"
```

3. Initialize git, add files, and commit:

```bash
cd "C:\\Users\\Administrator\\Downloads\\sia-final-main\\Sia-fianl-project-main"
git init
git add .
git commit -m "Add backend server and reorganize frontend app.js; add package.json"
```

4. Run the server:

```bash
npm start
# or for development auto-reload
npm run dev
```

API will run at `http://localhost:3000`.

## Supabase data test

Open `index.html` in a browser and look for a small status box in the bottom-right corner. It will show whether Supabase was able to retrieve tasks.

If the test succeeds, the box will say how many tasks were returned. If it fails, check the browser console for error details.

## Endpoints

- `GET /tasks` - list all tasks
- `GET /tasks/:id` - get a task
- `POST /tasks` - create a task
- `PUT /tasks/:id` - update a task
- `DELETE /tasks/:id` - delete a task

Subtask endpoints and summary stats are also available (see `server.js`).
