const STORAGE_KEY = "taskmate_tasks_v1";
const THEME_KEY = "taskmate_theme_v1";
let tasks = loadTasks();
let editingId = null;
let currentView = "dashboard";
let currentFilter = "all";
let toastTimer;

const $ = (id) => document.getElementById(id);
const todayISO = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
function loadTasks() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function formatDate(value) {
  if (!value) return "No due date";
  const d = new Date(value + "T00:00:00");
  return d.toLocaleDateString(undefined, {day:"numeric", month:"short", year:"numeric"});
}
function isDueToday(task) { return task.dueDate === todayISO() && task.status !== "completed"; }
function isOverdue(task) { return task.dueDate && task.dueDate < todayISO() && task.status !== "completed"; }
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}
function taskMarkup(task) {
  const completed = task.status === "completed";
  const dateText = task.dueDate ? formatDate(task.dueDate) : "No due date";
  const dueClass = isOverdue(task) ? " style='color:#df6b5c'" : "";
  return `<article class="task-item ${completed ? "is-complete" : ""}">
    <button class="task-check ${completed ? "checked" : ""}" data-action="toggle" data-id="${task.id}" aria-label="${completed ? "Mark pending" : "Mark completed"}">${completed ? "✓" : ""}</button>
    <div class="task-main"><div class="task-title">${escapeHTML(task.title)}</div>
      <div class="task-meta"><span class="task-tag">${escapeHTML(task.subject || "General")}</span><span${dueClass}>▦ ${dateText}${isOverdue(task) ? " · Overdue" : ""}</span></div>
      ${task.description ? `<div class="task-meta">${escapeHTML(task.description)}</div>` : ""}
    </div>
    <span class="priority ${task.priority}">${task.priority}</span>
    <div class="task-actions"><button class="small-action" data-action="edit" data-id="${task.id}" title="Edit task" aria-label="Edit task">✎</button><button class="small-action" data-action="delete" data-id="${task.id}" title="Delete task" aria-label="Delete task">⌫</button></div>
  </article>`;
}
function filteredTasks() {
  const query = $("searchInput").value.trim().toLowerCase();
  const priority = $("priorityFilter").value;
  return tasks.filter(task => {
    const matchesFilter = currentFilter === "all" || task.status === currentFilter;
    const matchesPriority = priority === "all" || task.priority === priority;
    const haystack = `${task.title} ${task.description} ${task.subject}`.toLowerCase();
    return matchesFilter && matchesPriority && haystack.includes(query);
  }).sort((a,b) => {
    if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}
function renderDashboard() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === "completed").length;
  const pending = total - completed;
  const due = tasks.filter(isDueToday).length;
  const percent = total ? Math.round(completed / total * 100) : 0;
  $("totalTasks").textContent = total;
  $("pendingTasks").textContent = pending;
  $("completedTasks").textContent = completed;
  $("dueToday").textContent = due;
  $("navTaskCount").textContent = total;
  $("progressPercent").textContent = percent + "%";
  $("progressFraction").textContent = `${completed} of ${total} tasks`;
  $("progressBar").style.width = percent + "%";
  $("progressRing").style.background = `conic-gradient(var(--purple) ${percent * 3.6}deg, #eeeafc 0deg)`;
  const latest = [...tasks].sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0,5);
  $("dashboardTaskList").innerHTML = latest.map(taskMarkup).join("");
  $("dashboardEmpty").classList.toggle("hidden", total !== 0);
  $("dashboardTaskList").classList.toggle("hidden", total === 0);
  $("motivationText").textContent = percent === 100 && total ? "Amazing! You completed every task. Keep that momentum going." : pending ? "Focus on one task at a time. Progress is built one step at a time." : "Start where you are. Use what you have. Do what you can.";
}
function renderTasks() {
  const list = filteredTasks();
  $("allTaskList").innerHTML = list.map(taskMarkup).join("");
  $("tasksEmpty").classList.toggle("hidden", list.length !== 0);
  $("allTaskList").classList.toggle("hidden", list.length === 0);
}
function renderSchedule() {
  const upcoming = tasks.filter(t => t.status !== "completed" && t.dueDate).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  $("scheduleList").innerHTML = upcoming.map(task => {
    const d = new Date(task.dueDate + "T00:00:00");
    return `<div class="schedule-item"><div class="schedule-date"><small>${d.toLocaleDateString(undefined,{month:"short"})}</small><strong>${d.getDate()}</strong><small>${d.toLocaleDateString(undefined,{weekday:"short"})}</small></div><div class="schedule-info"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(task.subject || "General")} · ${task.priority} priority</small></div><span class="priority ${task.priority}">${isOverdue(task) ? "Overdue" : "Upcoming"}</span></div>`;
  }).join("");
  $("scheduleEmpty").classList.toggle("hidden", upcoming.length !== 0);
  $("scheduleList").classList.toggle("hidden", upcoming.length === 0);
}
function render() {
  renderDashboard(); renderTasks(); renderSchedule();
}
function setView(view) {
  currentView = view;
  ["dashboard","tasks","schedule"].forEach(name => $(name + "View").classList.toggle("hidden", name !== view));
  $("breadcrumbTitle").textContent = view === "dashboard" ? "Dashboard" : view === "tasks" ? "My Tasks" : "Study Schedule";
  document.querySelectorAll(".nav-item[data-view]").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  if (view === "tasks") renderTasks();
}
function openModal(task = null) {
  editingId = task ? task.id : null;
  $("modalTitle").textContent = task ? "Edit task" : "Create a task";
  $("saveTaskButton").innerHTML = task ? "Update task <span>→</span>" : "Save task <span>→</span>";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskSubject").value = task?.subject || "";
  $("taskDueDate").value = task?.dueDate || "";
  $("taskPriority").value = task?.priority || "Medium";
  $("taskStatus").value = task?.status || "pending";
  $("taskModal").classList.remove("hidden");
  setTimeout(() => $("taskTitle").focus(), 30);
}
function closeModal() {
  $("taskModal").classList.add("hidden");
  $("taskForm").reset();
  editingId = null;
}
function saveTask(event) {
  event.preventDefault();
  const title = $("taskTitle").value.trim();
  if (!title) { $("taskTitle").focus(); return; }
  const data = {
    title, description: $("taskDescription").value.trim(),
    subject: $("taskSubject").value.trim(), dueDate: $("taskDueDate").value,
    priority: $("taskPriority").value, status: $("taskStatus").value
  };
  if (editingId) {
    tasks = tasks.map(t => t.id === editingId ? {...t, ...data} : t);
    showToast("Task updated successfully");
  } else {
    tasks.unshift({id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), ...data, createdAt: Date.now()});
    showToast("New task added");
  }
  persist(); render(); closeModal();
}
function handleTaskAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const {action,id} = button.dataset;
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  if (action === "toggle") {
    task.status = task.status === "completed" ? "pending" : "completed";
    persist(); render(); showToast(task.status === "completed" ? "Task completed. Well done!" : "Task moved to pending");
  } else if (action === "edit") openModal(task);
  else if (action === "delete") {
    if (confirm(`Delete "${task.title}"?`)) {
      tasks = tasks.filter(t => t.id !== id); persist(); render(); showToast("Task deleted");
    }
  }
}
function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll("[data-task-filter]").forEach(btn => btn.classList.toggle("active", btn.dataset.taskFilter === filter));
  renderTasks();
}
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark") document.body.classList.add("dark");
  $("themeToggle").textContent = document.body.classList.contains("dark") ? "☀" : "☾";
}
function init() {
  $("todayLabel").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  initTheme(); render();
  document.querySelectorAll("[data-view]").forEach(btn => btn.addEventListener("click", () => setView(btn.dataset.view)));
  document.querySelectorAll("[data-filter]").forEach(btn => btn.addEventListener("click", () => { setFilter(btn.dataset.filter); setView("tasks"); }));
  document.querySelectorAll("[data-task-filter]").forEach(btn => btn.addEventListener("click", () => setFilter(btn.dataset.taskFilter)));
  $("openTaskModal").addEventListener("click", () => openModal());
  $("tasksAddButton").addEventListener("click", () => openModal());
  $("emptyAddTask").addEventListener("click", () => openModal());
  $("tasksEmptyAdd").addEventListener("click", () => openModal());
  $("closeModal").addEventListener("click", closeModal);
  $("cancelModal").addEventListener("click", closeModal);
  $("taskModal").addEventListener("click", e => { if (e.target === $("taskModal")) closeModal(); });
  $("taskForm").addEventListener("submit", saveTask);
  $("dashboardTaskList").addEventListener("click", handleTaskAction);
  $("allTaskList").addEventListener("click", handleTaskAction);
  $("searchInput").addEventListener("input", () => { renderTasks(); if (currentView !== "tasks" && $("searchInput").value) setView("tasks"); });
  $("priorityFilter").addEventListener("change", renderTasks);
  $("themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const dark = document.body.classList.contains("dark");
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    $("themeToggle").textContent = dark ? "☀" : "☾";
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
}
document.addEventListener("DOMContentLoaded", init);
