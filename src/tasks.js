import supabase from './supabase-client.js';

// Global state for tasks
let allTasks = [];

// Storage bucket name - change if needed
const STORAGE_BUCKET = 'faizan';

// Add Task
document.addEventListener('submit', async (e) => {
  if (e.target.matches('#task-form')) {
    e.preventDefault();
    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    if (!title) return;
    
    // Show loading state
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Saving...';
    submitBtn.disabled = true;
    
    // Save task - only title and description
    const { data: taskData, error: taskError } = await supabase
      .from('tasks')
      .insert([{ 
        title, 
        description
      }])
      .select();
    
    if (taskError) {
      console.error('Task save error:', taskError);
      alert('Error: ' + taskError.message);
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
      return;
    }
    
    console.log('Task saved:', taskData);
    
    e.target.reset();
    clearFile();
    
    // Restore button
    submitBtn.innerHTML = originalText;
    submitBtn.disabled = false;
    
    loadTasks();
  }
});

// Delete Task
window.deleteTask = async (id) => {
  openDeleteModal(id);
};

// Confirm delete
window.confirmDelete = async function() {
  if (taskToDelete) {
    await supabase.from('tasks').delete().eq('id', taskToDelete);
    closeDeleteModal();
    loadTasks();
  }
};

// Approve Task (mark as complete)
window.approveTask = async (id) => {
  await supabase.from('tasks').update({ completed: true }).eq('id', id);
  loadTasks();
};

// Move task back to pending
window.moveToPending = async (id) => {
  await supabase.from('tasks').update({ completed: false }).eq('id', id);
  loadTasks();
};

// Update task counts
function updateCounts() {
  const pending = allTasks.filter(t => !t.completed);
  const completed = allTasks.filter(t => t.completed);
  
  const pendingCount = document.getElementById('pending-count');
  const completedCount = document.getElementById('completed-count');
  const pendingBadge = document.getElementById('pending-badge');
  const completedBadge = document.getElementById('completed-badge');
  
  if (pendingCount) pendingCount.textContent = pending.length;
  if (completedCount) completedCount.textContent = completed.length;
  if (pendingBadge) pendingBadge.textContent = pending.length;
  if (completedBadge) completedBadge.textContent = completed.length;
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Get file icon based on type
function getFileIcon(fileType) {
  if (fileType?.startsWith('image/')) {
    return `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`;
  }
  return `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>`;
}

// Create task card HTML
function createTaskCard(task) {
  const isCompleted = task.completed;
  const statusClass = isCompleted 
    ? 'bg-completed-500/20 border-completed-500/30 hover:border-completed-500/50' 
    : 'bg-white/5 border-white/10 hover:border-pending-500/50';
  
  const icon = isCompleted ? '✓' : '⏳';
  const iconBg = isCompleted ? 'bg-completed-500' : 'bg-pending-500';
  const iconColor = isCompleted ? 'text-completed-500' : 'text-pending-500';
  
  const badge = isCompleted
    ? '<span class="text-xs bg-completed-500/20 text-completed-500 px-2 py-1 rounded-full">Completed</span>'
    : '<span class="text-xs bg-pending-500/20 text-pending-500 px-2 py-1 rounded-full">Pending</span>';
  
  const actionButton = isCompleted
    ? `<button onclick="moveToPending(${task.id})" class="text-xs text-gray-400 hover:text-pending-500 transition-colors">← Move to Pending</button>`
    : `<button onclick="approveTask(${task.id})" class="text-xs text-completed-500 hover:text-completed-400 transition-colors">✓ Approve</button>`;
  
  // File attachment section
  let fileSection = '';
  if (task.file_url && task.file_name) {
    const isImage = task.file_type?.startsWith('image/');
    fileSection = `
      <div class="mt-3 pt-3 border-t border-white/10">
        <div class="flex items-center gap-2">
          ${getFileIcon(task.file_type)}
          <span class="text-sm text-gray-400 truncate flex-1">${task.file_name}</span>
          ${isImage ? `
            <button onclick="openImageModal('${task.file_url}')" class="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
              View
            </button>
          ` : ''}
          <a href="${task.file_url}" download="${task.file_name}" class="text-xs text-gray-400 hover:text-white transition-colors">
            Download
          </a>
        </div>
        ${isImage ? `
          <div class="mt-2 rounded-lg overflow-hidden border border-white/10">
            <img src="${task.file_url}" alt="${task.file_name}" class="w-full h-32 object-cover cursor-pointer" onclick="openImageModal('${task.file_url}')">
          </div>
        ` : ''}
      </div>
    `;
  }
  
  return `
    <div class="task-card bg-white/5 backdrop-blur-xl rounded-xl border ${statusClass} p-4 cursor-grab active:cursor-grabbing transition-all hover:shadow-lg hover:shadow-black/20 group" 
         draggable="true" 
         data-id="${task.id}"
         data-completed="${isCompleted}">
      <div class="flex items-start gap-3">
        <div class="w-8 h-8 ${iconBg} rounded-lg flex items-center justify-center flex-shrink-0 ${iconColor} font-bold">
          ${icon}
        </div>
        <div class="flex-1 min-w-0">
          <h3 class="font-semibold text-white truncate ${isCompleted ? 'line-through opacity-60' : ''}">${escapeHtml(task.title)}</h3>
          ${task.description ? `<p class="text-sm text-gray-400 mt-1 line-clamp-2">${escapeHtml(task.description)}</p>` : ''}
          <div class="flex items-center gap-3 mt-3">
            ${badge}
            ${actionButton}
            <button onclick="deleteTask(${task.id})" class="ml-auto text-gray-500 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100" title="Delete">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </button>
          </div>
          ${fileSection}
        </div>
      </div>
    </div>
  `;
}

// Render tasks in columns
function renderTasks() {
  const pendingList = document.getElementById('pending-list');
  const completedList = document.getElementById('completed-list');
  
  if (!pendingList || !completedList) return;
  
  const pending = allTasks.filter(t => !t.completed);
  const completed = allTasks.filter(t => t.completed);
  
  pendingList.innerHTML = pending.length > 0 
    ? pending.map(createTaskCard).join('') 
    : '<div class="text-center py-8 text-gray-500">No pending tasks</div>';
  
  completedList.innerHTML = completed.length > 0 
    ? completed.map(createTaskCard).join('') 
    : '<div class="text-center py-8 text-gray-500">No completed tasks</div>';
  
  // Setup drag and drop
  setupDragAndDrop();
}

// Setup drag and drop functionality
function setupDragAndDrop() {
  const pendingList = document.getElementById('pending-list');
  const completedList = document.getElementById('completed-list');
  
  [pendingList, completedList].forEach(list => {
    if (!list) return;
    
    list.addEventListener('dragstart', handleDragStart);
    list.addEventListener('dragover', handleDragOver);
    list.addEventListener('drop', handleDrop);
    list.addEventListener('dragend', handleDragEnd);
  });
}

let draggedItem = null;

function handleDragStart(e) {
  draggedItem = e.target;
  e.target.classList.add('opacity-50');
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

async function handleDrop(e) {
  e.preventDefault();
  
  const list = e.currentTarget;
  const targetStatus = list.dataset.status;
  
  if (!draggedItem) return;
  
  const taskId = parseInt(draggedItem.dataset.id);
  const currentCompleted = draggedItem.dataset.completed === 'true';
  const shouldBeCompleted = targetStatus === 'completed';
  
  // Only update if status actually changed
  if (currentCompleted !== shouldBeCompleted) {
    await supabase.from('tasks').update({ completed: shouldBeCompleted }).eq('id', taskId);
    loadTasks();
  }
  
  draggedItem = null;
}

function handleDragEnd(e) {
  e.target.classList.remove('opacity-50');
  draggedItem = null;
}

// Load Tasks
async function loadTasks() {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('id', { ascending: false });
  
  if (error) {
    console.error('Error loading tasks:', error);
    return;
  }
  
  allTasks = data || [];
  updateCounts();
  renderTasks();
}

// Initial load
document.addEventListener('DOMContentLoaded', loadTasks)