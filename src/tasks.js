import supabase from './supabase-client.js';

// Global state for tasks
let allTasks = [];
const LOCAL_STATUS_KEY = 'taskflow_status_map_v1';
const LOCAL_FILE_KEY = 'taskflow_file_map_v1';
const memoryFileMap = {};
let storageUploadEnabled = true;
let remoteTaskUpdateEnabled = true;
// Your current tasks table doesn't include file columns, so keep DB attach off by default.
let supportsFileColumns = false;

// Storage bucket name - change if needed
const CONFIGURED_BUCKET = import.meta.env.VITE_SUPABASE_BUCKET || '';
const STORAGE_BUCKETS = [CONFIGURED_BUCKET, 'faizan storage', 'faizan'].filter(Boolean);

function readLocalMap(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}

function writeLocalMap(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getTaskStatus(task) {
  const localStatus = readLocalMap(LOCAL_STATUS_KEY)[task.id];
  if (localStatus) return localStatus;
  return task.completed ? 'completed' : 'pending';
}

function setLocalTaskStatus(taskId, status) {
  const map = readLocalMap(LOCAL_STATUS_KEY);
  map[taskId] = status;
  writeLocalMap(LOCAL_STATUS_KEY, map);
}

function setLocalTaskFile(taskId, filePayload) {
  memoryFileMap[taskId] = filePayload;
  const fileUrl = typeof filePayload.file_url === 'string' ? filePayload.file_url : '';
  if (!fileUrl) return;

  // Persist both remote URLs and data URLs so refresh keeps image preview.
  // Skip blob URLs because they become invalid after page reload.
  if (fileUrl.startsWith('blob:')) return;

  const map = readLocalMap(LOCAL_FILE_KEY);
  map[taskId] = filePayload;
  try {
    writeLocalMap(LOCAL_FILE_KEY, map);
  } catch {
    // Storage quota can fail for very large base64 images.
    // Keep in-memory fallback so current session still works.
  }
}

function getTaskFile(task) {
  const fromDb = {
    file_url: task.file_url || task.image_url || null,
    file_name: task.file_name || task.image_name || null,
    file_type: task.file_type || task.mime_type || null
  };
  if (fromDb.file_url && fromDb.file_name) return fromDb;
  if (memoryFileMap[task.id]) return memoryFileMap[task.id];
  const localFile = readLocalMap(LOCAL_FILE_KEY)[task.id];
  if (localFile?.file_url?.startsWith('blob:')) return fromDb;
  return localFile || fromDb;
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function uploadTaskFile(file) {
  if (!storageUploadEnabled) {
    throw new Error('Storage upload disabled due to permission policy.');
  }
  const safeName = sanitizeFileName(file.name);
  const path = `tasks/${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;

  let lastError = null;
  for (const bucketName of STORAGE_BUCKETS) {
    const { error: uploadError } = await supabase
      .storage
      .from(bucketName)
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      const msg = uploadError.message || '';
      if (msg.toLowerCase().includes('row-level security')) {
        storageUploadEnabled = false;
        throw new Error(msg);
      }
      lastError = uploadError;
      continue;
    }

    const { data: publicData } = supabase
      .storage
      .from(bucketName)
      .getPublicUrl(path);

    return {
      file_url: publicData.publicUrl,
      file_name: file.name,
      file_type: file.type || 'application/octet-stream'
    };
  }

  throw new Error(lastError?.message || 'Upload failed. Check bucket name and storage policies.');
}

async function withTimeout(promise, ms, message) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

async function uploadAndAttachInBackground(taskId, file) {
  try {
    if (!storageUploadEnabled) {
      window.showToast?.('Image preview saved locally. Storage permission missing.', 'info');
      return;
    }
    window.showToast?.('Uploading image in background...', 'info');
    const filePayload = await withTimeout(
      uploadTaskFile(file),
      20000,
      'Upload timeout. Please check your network or storage settings.'
    );
    if (!supportsFileColumns || !remoteTaskUpdateEnabled) {
      setLocalTaskFile(taskId, filePayload);
      window.showToast?.('Image preview saved (DB column/policy missing)', 'info');
      return;
    }

    const { error: attachError } = await supabase
      .from('tasks')
      .update(filePayload)
      .eq('id', taskId);

    if (attachError) {
      const msg = (attachError.message || '').toLowerCase();
      if (msg.includes('column')) {
        supportsFileColumns = false;
      }
      if (msg.includes('row-level security')) {
        remoteTaskUpdateEnabled = false;
      }
      setLocalTaskFile(taskId, filePayload);
    } else {
      setLocalTaskFile(taskId, filePayload);
    }

    window.showToast?.('Image uploaded successfully', 'success');
    loadTasks();
  } catch (error) {
    if ((error?.message || '').toLowerCase().includes('row-level security')) {
      storageUploadEnabled = false;
    }
    window.showToast?.(`Task added, image failed: ${error.message}`, 'error');
  }
}

async function updateTaskStatus(taskId, status) {
  setLocalTaskStatus(taskId, status);
  if (!remoteTaskUpdateEnabled) {
    if (status === 'completed') window.showCongratsModal?.();
    return;
  }

  const payload = {
    completed: status === 'completed'
  };
  const { error } = await supabase.from('tasks').update(payload).eq('id', taskId);
  if (error) {
    const msg = (error.message || '').toLowerCase();
    if (msg.includes('row-level security')) {
      remoteTaskUpdateEnabled = false;
    } else {
      console.error('Status update failed:', error.message);
    }
  }
  if (status === 'completed') {
    window.showCongratsModal?.();
  }
}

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
    
    const selectedFile = window.getSelectedFile ? window.getSelectedFile() : null;
    const selectedFilePreviewUrl = window.getSelectedFilePreviewUrl ? window.getSelectedFilePreviewUrl() : null;

    // Save task first so user flow never blocks on upload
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
    if (window.clearFile) window.clearFile();
    
    // Restore button
    submitBtn.innerHTML = originalText;
    submitBtn.disabled = false;
    
    window.showToast?.('Task added successfully', 'success');
    if (selectedFile && taskData?.[0]?.id) {
      setLocalTaskFile(taskData[0].id, {
        file_url: selectedFilePreviewUrl || '',
        file_name: selectedFile.name,
        file_type: selectedFile.type || 'application/octet-stream'
      });
    }
    loadTasks();

    // Upload file in background so task creation never feels stuck
    if (selectedFile && taskData?.[0]?.id) {
      uploadAndAttachInBackground(taskData[0].id, selectedFile);
    }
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
  await updateTaskStatus(id, 'completed');
  loadTasks();
};

// Move task back to pending
window.moveToPending = async (id) => {
  await updateTaskStatus(id, 'pending');
  loadTasks();
};

window.moveToProgress = async (id) => {
  await updateTaskStatus(id, 'progress');
  loadTasks();
};

window.completeAllTasks = async () => {
  const pendingOrProgress = allTasks.filter((task) => getTaskStatus(task) !== 'completed');
  if (!pendingOrProgress.length) {
    window.showToast?.('No task or progress items to complete', 'info');
    return;
  }

  const ids = pendingOrProgress.map((task) => task.id);
  await supabase.from('tasks').update({ completed: true }).in('id', ids);
  ids.forEach((id) => setLocalTaskStatus(id, 'completed'));
  window.showCongratsModal?.();
  window.showToast?.('All tasks moved to complete', 'success');
  loadTasks();
};

window.deleteMyRecords = async () => {
  if (!allTasks.length) {
    window.showToast?.('No records to delete', 'info');
    return;
  }
  const list = document.getElementById('records-list');
  if (!list) return;
  list.innerHTML = allTasks.map((task) => `
    <label class="flex items-start gap-3 p-3 rounded-lg border border-white/10 bg-white/5">
      <input type="checkbox" class="record-check mt-1" value="${task.id}" />
      <div class="min-w-0">
        <p class="text-white text-sm font-semibold truncate">${escapeHtml(task.title)}</p>
        <p class="text-xs text-gray-400 truncate">${escapeHtml(task.description || 'No description')}</p>
      </div>
    </label>
  `).join('');
  window.openRecordsModal?.();
};

window.toggleAllRecords = function(checked) {
  document.querySelectorAll('.record-check').forEach((item) => {
    item.checked = checked;
  });
};

window.deleteSelectedRecords = async () => {
  const checked = [...document.querySelectorAll('.record-check:checked')];
  if (!checked.length) {
    window.showToast?.('Select at least one record', 'info');
    return;
  }

  const ids = checked.map((item) => Number(item.value));
  const { error } = await supabase.from('tasks').delete().in('id', ids);
  if (error) {
    window.showToast?.(`Delete failed: ${error.message}`, 'error');
    return;
  }
  window.showToast?.('Selected records deleted', 'success');
  window.closeRecordsModal?.();
  loadTasks();
};

// Update task counts
function updateCounts() {
  const pending = allTasks.filter(t => getTaskStatus(t) === 'pending');
  const progress = allTasks.filter(t => getTaskStatus(t) === 'progress');
  const completed = allTasks.filter(t => getTaskStatus(t) === 'completed');
  
  const pendingCount = document.getElementById('pending-count');
  const progressCount = document.getElementById('progress-count');
  const completedCount = document.getElementById('completed-count');
  const pendingBadge = document.getElementById('pending-badge');
  const progressBadge = document.getElementById('progress-badge');
  const completedBadge = document.getElementById('completed-badge');
  
  if (pendingCount) pendingCount.textContent = pending.length;
  if (progressCount) progressCount.textContent = progress.length;
  if (completedCount) completedCount.textContent = completed.length;
  if (pendingBadge) pendingBadge.textContent = pending.length;
  if (progressBadge) progressBadge.textContent = progress.length;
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
  const status = getTaskStatus(task);
  const isCompleted = status === 'completed';
  const isProgress = status === 'progress';
  const statusClass = isCompleted
    ? 'bg-completed-500/20 border-completed-500/30 hover:border-completed-500/50'
    : isProgress
      ? 'bg-primary-500/10 border-primary-500/30 hover:border-primary-500/50'
      : 'bg-white/5 border-white/10 hover:border-pending-500/50';
  
  const icon = isCompleted ? '✓' : isProgress ? '🚀' : '⏳';
  const iconBg = isCompleted ? 'bg-completed-500' : isProgress ? 'bg-primary-500' : 'bg-pending-500';
  const iconColor = isCompleted ? 'text-completed-500' : isProgress ? 'text-primary-500' : 'text-pending-500';
  
  const badge = isCompleted
    ? '<span class="text-xs bg-completed-500/20 text-completed-500 px-2 py-1 rounded-full">Completed</span>'
    : isProgress
      ? '<span class="text-xs bg-primary-500/20 text-primary-500 px-2 py-1 rounded-full">Progress</span>'
      : '<span class="text-xs bg-pending-500/20 text-pending-500 px-2 py-1 rounded-full">Task</span>';
  
  const actionButton = isCompleted
    ? `<button onclick="moveToProgress(${task.id})" class="text-xs text-primary-500 hover:text-primary-100 transition-colors">← Move to Progress</button>`
    : isProgress
      ? `<button onclick="approveTask(${task.id})" class="text-xs text-completed-500 hover:text-completed-400 transition-colors">✓ Move to Complete</button>`
      : `<button onclick="moveToProgress(${task.id})" class="text-xs text-primary-500 hover:text-primary-100 transition-colors">→ Move to Progress</button>`;
  
  // File attachment section
  const taskFile = getTaskFile(task);
  let fileSection = '';
  if (taskFile.file_url && taskFile.file_name) {
    const isImage = taskFile.file_type?.startsWith('image/');
    const isPdf = taskFile.file_type === 'application/pdf' || taskFile.file_name.toLowerCase().endsWith('.pdf');
    const canPreviewInModal = isImage || isPdf;
    const encodedUrl = encodeURIComponent(taskFile.file_url);
    const encodedType = encodeURIComponent(taskFile.file_type || '');
    const encodedName = encodeURIComponent(taskFile.file_name || '');
    fileSection = `
      <div class="mt-3 pt-3 border-t border-white/10">
        <div class="flex items-center gap-2">
          ${getFileIcon(taskFile.file_type)}
          <span class="text-sm text-gray-400 truncate flex-1">${taskFile.file_name}</span>
          ${canPreviewInModal ? `
            <button onclick="openImageModal(decodeURIComponent('${encodedUrl}'), decodeURIComponent('${encodedType}'), decodeURIComponent('${encodedName}'))" class="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
              ${isPdf ? 'See PDF' : 'See My Pic'}
            </button>
          ` : ''}
          <a href="${taskFile.file_url}" download="${taskFile.file_name}" class="text-xs text-gray-400 hover:text-white transition-colors">
            Download File
          </a>
        </div>
        ${isImage ? `
          <div class="mt-2 rounded-lg overflow-hidden border border-white/10 bg-black/20 p-2">
            <img src="${taskFile.file_url}" alt="${taskFile.file_name}" class="w-full max-h-72 object-contain rounded-md cursor-pointer" onclick="openImageModal(decodeURIComponent('${encodedUrl}'), decodeURIComponent('${encodedType}'), decodeURIComponent('${encodedName}'))">
          </div>
        ` : isPdf ? `
          <div class="mt-2 rounded-lg overflow-hidden border border-white/10 bg-black/20 p-2">
            <button onclick="openImageModal(decodeURIComponent('${encodedUrl}'), decodeURIComponent('${encodedType}'), decodeURIComponent('${encodedName}'))" class="w-full py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm transition-all">
              Preview PDF
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }
  
  return `
    <div class="task-card bg-white/5 backdrop-blur-xl rounded-xl border ${statusClass} p-4 cursor-grab active:cursor-grabbing transition-all hover:shadow-lg hover:shadow-black/20 group" 
         draggable="true" 
         data-id="${task.id}"
         data-status="${status}">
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
  const progressList = document.getElementById('progress-list');
  const completedList = document.getElementById('completed-list');
  
  if (!pendingList || !progressList || !completedList) return;
  
  const pending = allTasks.filter(t => getTaskStatus(t) === 'pending');
  const progress = allTasks.filter(t => getTaskStatus(t) === 'progress');
  const completed = allTasks.filter(t => getTaskStatus(t) === 'completed');
  
  pendingList.innerHTML = pending.length > 0 
    ? pending.map(createTaskCard).join('') 
    : '<div class="text-center py-8 text-gray-500">No tasks yet. Add one and start moving forward.</div>';

  progressList.innerHTML = progress.length > 0
    ? progress.map(createTaskCard).join('')
    : '<div class="text-center py-8 text-gray-500">No tasks in progress. Drag a task from the Task column here.</div>';
  
  completedList.innerHTML = completed.length > 0 
    ? completed.map(createTaskCard).join('') 
    : '<div class="text-center py-8 text-gray-500">No completed tasks yet. Finish one to celebrate.</div>';
  
  // Setup drag and drop
  setupDragAndDrop();
}

// Setup drag and drop functionality
function setupDragAndDrop() {
  const pendingList = document.getElementById('pending-list');
  const progressList = document.getElementById('progress-list');
  const completedList = document.getElementById('completed-list');
  
  [pendingList, progressList, completedList].forEach(list => {
    if (!list) return;
    
    list.addEventListener('dragstart', handleDragStart);
    list.addEventListener('dragover', handleDragOver);
    list.addEventListener('drop', handleDrop);
    list.addEventListener('dragend', handleDragEnd);
  });
}

let draggedItem = null;

function handleDragStart(e) {
  draggedItem = e.target.closest('.task-card');
  if (!draggedItem) return;
  draggedItem.classList.add('opacity-50');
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
  const currentStatus = draggedItem.dataset.status;
  
  // Only update if status actually changed
  if (currentStatus !== targetStatus) {
    await updateTaskStatus(taskId, targetStatus);
    loadTasks();
  }
  
  draggedItem = null;
}

function handleDragEnd(e) {
  const card = e.target.closest('.task-card');
  if (card) card.classList.remove('opacity-50');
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
document.addEventListener('DOMContentLoaded', loadTasks);
