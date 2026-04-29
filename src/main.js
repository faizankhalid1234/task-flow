import './style.css'
import supabase from './supabase-client.js'
import './tasks.js'

document.querySelector('#app').innerHTML = `
  <div class="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
    <!-- Header -->
    <header class="bg-white/5 backdrop-blur-xl border-b border-white/10">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 bg-gradient-to-br from-cyan-400 to-purple-500 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <span class="text-2xl">⚡</span>
            </div>
            <div>
              <h1 class="text-2xl font-bold text-white">TaskFlow</h1>
              <p class="text-sm text-gray-400">Drag tasks between columns</p>
            </div>
          </div>
          <div class="flex items-center gap-4">
            <div class="bg-white/10 rounded-full px-4 py-2 flex items-center gap-3">
              <span class="text-pending-500">⏳ <span id="pending-count">0</span></span>
              <span class="text-gray-600">|</span>
              <span class="text-completed-500">✓ <span id="completed-count">0</span></span>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Add Task Form -->
      <div class="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/10 p-6 mb-8">
        <h2 class="text-lg font-semibold text-white mb-4">Add New Task</h2>
        <form id="task-form" class="space-y-4">
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div class="lg:col-span-2 space-y-4">
              <input 
                id="task-title" 
                type="text" 
                placeholder="What needs to be done?" 
                required 
                class="w-full px-5 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
              />
              <textarea 
                id="task-desc" 
                placeholder="Add some details (optional)"
                class="w-full px-5 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all resize-none"
                rows="2"
              ></textarea>
            </div>
            <div class="space-y-4">
              <!-- File Upload -->
              <div class="relative">
                <input 
                  type="file" 
                  id="task-file" 
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  class="hidden"
                  onchange="handleFileSelect(event)"
                />
                <label for="task-file" class="flex flex-col items-center justify-center w-full h-full min-h-[120px] border-2 border-dashed border-white/20 rounded-xl cursor-pointer bg-white/5 hover:bg-white/10 transition-all group">
                  <div class="flex flex-col items-center justify-center pt-5 pb-6">
                    <svg class="w-8 h-8 mb-2 text-gray-400 group-hover:text-cyan-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                    </svg>
                    <p class="text-sm text-gray-400"><span class="font-semibold">Click to upload</span></p>
                    <p class="text-xs text-gray-500 mt-1">Max 5MB</p>
                  </div>
                </label>
                <div id="file-preview" class="hidden mt-2">
                  <div class="flex items-center gap-2 bg-white/10 rounded-lg p-2">
                    <svg class="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/>
                    </svg>
                    <span id="file-name" class="text-sm text-white truncate flex-1"></span>
                    <button type="button" onclick="clearFile()" class="text-gray-400 hover:text-red-500 transition-colors">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
              <button type="submit" class="w-full px-8 py-3.5 bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2">
                <span class="text-xl">+</span>
                Add Task
              </button>
            </div>
          </div>
        </form>
      </div>

      <!-- Kanban Board -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Pending Column -->
        <div class="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-5">
          <div class="flex items-center justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="w-3 h-3 rounded-full bg-pending-500"></div>
              <h2 class="text-lg font-semibold text-white">Pending</h2>
              <span id="pending-badge" class="bg-pending-500/20 text-pending-500 text-sm px-3 py-1 rounded-full">0</span>
            </div>
          </div>
          <div id="pending-list" class="space-y-3 min-h-[200px]" data-status="pending">
            <!-- Pending tasks will be rendered here -->
          </div>
        </div>

        <!-- Completed Column -->
        <div class="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-5">
          <div class="flex items-center justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="w-3 h-3 rounded-full bg-completed-500"></div>
              <h2 class="text-lg font-semibold text-white">Completed</h2>
              <span id="completed-badge" class="bg-completed-500/20 text-completed-500 text-sm px-3 py-1 rounded-full">0</span>
            </div>
          </div>
          <div id="completed-list" class="space-y-3 min-h-[200px]" data-status="completed">
            <!-- Completed tasks will be rendered here -->
          </div>
        </div>
      </div>
    </main>

    <!-- Footer -->
    <footer class="border-t border-white/10 py-6 mt-12">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p class="text-gray-400">Powered by <span class="text-cyan-400 font-semibold">Supabase</span></p>
      </div>
    </footer>

    <!-- Delete Confirmation Modal -->
    <div id="delete-modal" class="fixed inset-0 z-50 hidden">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" onclick="closeDeleteModal()"></div>
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="relative bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl border border-white/10 p-8 max-w-md w-full shadow-2xl transform animate-modal">
          <div class="text-center">
            <div class="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg class="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </div>
            <h3 class="text-xl font-bold text-white mb-2">Delete Task?</h3>
            <p class="text-gray-400 mb-6">Are you sure you want to delete this task? This action cannot be undone.</p>
            <div class="flex gap-3">
              <button onclick="closeDeleteModal()" class="flex-1 px-6 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all">
                Cancel
              </button>
              <button id="confirm-delete-btn" class="flex-1 px-6 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-all">
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Image Viewer Modal -->
    <div id="image-modal" class="fixed inset-0 z-50 hidden">
      <div class="absolute inset-0 bg-black/90" onclick="closeImageModal()"></div>
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="relative max-w-4xl w-full">
          <button onclick="closeImageModal()" class="absolute -top-12 right-0 text-white/70 hover:text-white transition-colors">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
          <img id="modal-image" src="" alt="Uploaded file" class="max-h-[80vh] mx-auto rounded-xl shadow-2xl">
          <div class="flex justify-center gap-4 mt-6">
            <button onclick="viewImage()" class="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 text-white rounded-xl hover:opacity-90 transition-all flex items-center gap-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
              </svg>
              View My Pic
            </button>
            <button onclick="downloadImage()" class="px-6 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all flex items-center gap-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

// Global variables for file handling
let selectedFile = null;
let currentImageUrl = null;
let taskToDelete = null;

// File selection handler
window.handleFileSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  // Check file size (5MB = 5 * 1024 * 1024 bytes)
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    alert('File size must be less than 5MB');
    event.target.value = '';
    return;
  }
  
  selectedFile = file;
  document.getElementById('file-name').textContent = file.name;
  document.getElementById('file-preview').classList.remove('hidden');
};

// Clear selected file
window.clearFile = function() {
  selectedFile = null;
  document.getElementById('task-file').value = '';
  document.getElementById('file-preview').classList.add('hidden');
};

// Delete modal functions
window.openDeleteModal = function(taskId) {
  taskToDelete = taskId;
  document.getElementById('delete-modal').classList.remove('hidden');
};

window.closeDeleteModal = function() {
  taskToDelete = null;
  document.getElementById('delete-modal').classList.add('hidden');
};

// Image modal functions
window.openImageModal = function(url) {
  currentImageUrl = url;
  document.getElementById('modal-image').src = url;
  document.getElementById('image-modal').classList.remove('hidden');
};

window.closeImageModal = function() {
  document.getElementById('image-modal').classList.add('hidden');
};

window.viewImage = function() {
  if (currentImageUrl) {
    window.open(currentImageUrl);
  }
};

window.downloadImage = function() {
  if (currentImageUrl) {
    const link = document.createElement('a');
    link.href = currentImageUrl;
    link.download = currentImageUrl.split('/').pop();
    link.click();
  }
};

// Override deleteTask to use modal
window.deleteTask = function(id) {
  openDeleteModal(id);
};

// Override confirm delete
window.confirmDelete = async function() {
  if (taskToDelete) {
    await supabase.from('tasks').delete().eq('id', taskToDelete);
    closeDeleteModal();
    loadTasks();
  }
};

// Set up confirm delete button
document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('confirm-delete-btn').onclick = confirmDelete;
});
