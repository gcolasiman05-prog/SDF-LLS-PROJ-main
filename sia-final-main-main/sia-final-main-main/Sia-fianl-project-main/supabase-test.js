import { fetchTasks } from './supabaseClient.js';

const resultBox = document.createElement('div');
resultBox.id = 'supabase-test-result';
resultBox.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:9999;padding:12px 16px;background:rgba(18,18,18,0.95);color:#fff;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,0.25);font-family:system-ui,sans-serif;font-size:14px;max-width:320px;line-height:1.4;';
resultBox.textContent = 'Supabase test: retrieving tasks...';
document.body.appendChild(resultBox);

async function runSupabaseTest() {
  try {
    const tasks = await fetchTasks();
    if (tasks === null) {
      resultBox.textContent = 'Supabase test failed: network or auth error. See console.';
      console.error('Supabase fetchTasks returned no result');
      return;
    }

    if (tasks.length === 0) {
      resultBox.textContent = 'Supabase test completed: 0 tasks returned. Check if table is empty or schema is different.';
    } else {
      resultBox.textContent = `Supabase test succeeded: ${tasks.length} task(s) retrieved.`;
    }
    console.log('Supabase test tasks:', tasks);
  } catch (error) {
    resultBox.textContent = `Supabase test error: ${error.message}`;
    console.error('Supabase test error:', error);
  }
}

runSupabaseTest();
