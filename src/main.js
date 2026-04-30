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
            <button
              id="sound-toggle-btn"
              onclick="togglePartySound()"
              class="px-3 py-2 rounded-xl bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all text-xs font-semibold"
              title="Toggle party sound"
            >
              🔊 Sound On
            </button>
            <div class="bg-white/10 rounded-full px-4 py-2 flex items-center gap-3">
              <span class="text-pending-500">⏳ <span id="pending-count">0</span></span>
              <span class="text-gray-600">|</span>
              <span class="text-primary-500">🚀 <span id="progress-count">0</span></span>
              <span class="text-gray-600">|</span>
              <span class="text-completed-500">✓ <span id="completed-count">0</span></span>
            </div>
            <div class="flex items-center gap-2">
              <button
                onclick="completeAllTasks()"
                class="px-4 py-2 rounded-xl bg-completed-500/20 text-completed-500 border border-completed-500/30 hover:bg-completed-500/30 transition-all text-sm font-semibold"
              >
                Complete All
              </button>
              <button
                onclick="deleteMyRecords()"
                class="px-4 py-2 rounded-xl bg-red-500/20 text-red-300 border border-red-400/30 hover:bg-red-500/30 transition-all text-sm font-semibold"
              >
                Delete Records
              </button>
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
                    <p class="text-xs text-gray-500 mt-1">Any image size supported</p>
                  </div>
                </label>
                <div id="file-preview" class="hidden mt-2">
                  <img id="file-preview-image" class="hidden w-full h-28 object-cover rounded-lg border border-white/10 mb-2" alt="Selected preview" />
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
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <!-- Task column (new tasks land here) -->
        <div class="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-5">
          <div class="flex items-center justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="w-3 h-3 rounded-full bg-pending-500"></div>
              <h2 class="text-lg font-semibold text-white">Task</h2>
              <span id="pending-badge" class="bg-pending-500/20 text-pending-500 text-sm px-3 py-1 rounded-full">0</span>
            </div>
          </div>
          <div id="pending-list" class="space-y-3 min-h-[200px]" data-status="pending">
            <!-- Pending tasks will be rendered here -->
          </div>
        </div>

        <!-- Progress Column -->
        <div class="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-5">
          <div class="flex items-center justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="w-3 h-3 rounded-full bg-primary-500"></div>
              <h2 class="text-lg font-semibold text-white">Progress</h2>
              <span id="progress-badge" class="bg-primary-500/20 text-primary-500 text-sm px-3 py-1 rounded-full">0</span>
            </div>
          </div>
          <div id="progress-list" class="space-y-3 min-h-[200px]" data-status="progress">
            <!-- Progress tasks will be rendered here -->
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
    <footer class="border-t border-white/10 py-10 mt-12 bg-gradient-to-r from-fuchsia-900/40 via-violet-900/40 to-cyan-900/40 backdrop-blur-md">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="rounded-2xl border border-white/15 bg-white/5 p-6 shadow-2xl">
          <div class="flex flex-col md:flex-row items-center justify-between gap-5">
            <div class="text-center md:text-left">
              <p class="text-gray-200 text-sm">Created by</p>
              <h3 class="text-xl font-bold text-white tracking-wide">Faizan Khalid</h3>
              <div class="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20">
                <span class="text-purple-300">📞</span>
                <span class="text-white font-medium">03029655325</span>
              </div>
            </div>

            <div class="flex flex-wrap justify-center gap-3">
              <a
                href="https://portfolio-faizan-topaz.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                class="px-4 py-2 rounded-xl bg-cyan-500/20 text-cyan-200 border border-cyan-300/30 hover:bg-cyan-500/30 transition-all text-sm font-semibold"
              >
                Portfolio
              </a>
              <a
                href="https://github.com/faizankhalid1234"
                target="_blank"
                rel="noopener noreferrer"
                class="px-4 py-2 rounded-xl bg-slate-500/20 text-slate-100 border border-slate-300/30 hover:bg-slate-500/30 transition-all text-sm font-semibold"
              >
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/faizan-khalid-developerp/"
                target="_blank"
                rel="noopener noreferrer"
                class="px-4 py-2 rounded-xl bg-blue-500/20 text-blue-100 border border-blue-300/30 hover:bg-blue-500/30 transition-all text-sm font-semibold"
              >
                LinkedIn
              </a>
            </div>
          </div>
          <div class="mt-5 border-t border-white/10 pt-4">
            <p class="text-sm text-white/80 text-center md:text-left">
              What I develop:
              <span class="text-cyan-200">Websites</span>,
              <span class="text-violet-200">Web Apps</span>,
              <span class="text-emerald-200">Admin Dashboards</span>,
              <span class="text-amber-200">REST APIs</span> and
              <span class="text-pink-200">Business Solutions</span>.
            </p>
          </div>
          <div class="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            <a
              href="mailto:fk5095129@gmail.com"
              class="text-center px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white text-sm hover:bg-white/20 transition-all"
            >
              📧 fk5095129@gmail.com
            </a>
            <a
              href="tel:03029655325"
              class="text-center px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white text-sm hover:bg-white/20 transition-all"
            >
              📱 Call Now
            </a>
            <a
              href="https://portfolio-faizan-topaz.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              class="text-center px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white text-sm hover:bg-white/20 transition-all"
            >
              🚀 Hire Me
            </a>
          </div>
          <div class="mt-4 flex flex-wrap items-center justify-center md:justify-between gap-2 text-xs text-white/70 border-t border-white/10 pt-4">
            <span>Available for freelance projects</span>
            <span>Built with Supabase + Vite + Tailwind</span>
            <span>© 2026 Faizan Khalid</span>
          </div>
        </div>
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

    <div id="toast-container" class="fixed top-4 right-4 z-[60] space-y-3"></div>

    <div id="congrats-modal" class="fixed inset-0 z-[70] hidden">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" onclick="closeCongratsModal()"></div>
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="relative w-full max-w-md rounded-3xl border border-white/20 bg-gradient-to-br from-emerald-500/30 via-cyan-500/20 to-purple-500/30 p-8 text-center shadow-2xl animate-modal">
          <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/20 text-3xl">
            🎉
          </div>
          <h3 class="text-2xl font-bold text-white">Congratulations!</h3>
          <p class="mt-2 text-sm text-white/80">Amazing work. Your task is now completed successfully.</p>
          <button
            onclick="closeCongratsModal()"
            class="mt-6 w-full rounded-xl bg-white/20 px-5 py-3 font-semibold text-white transition-all hover:bg-white/30"
          >
            Awesome
          </button>
        </div>
      </div>
    </div>

    <div id="records-modal" class="fixed inset-0 z-[80] hidden">
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" onclick="closeRecordsModal()"></div>
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-slate-900/95 p-6 shadow-2xl animate-modal">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-xl font-bold text-white">Delete Records</h3>
            <button onclick="closeRecordsModal()" class="text-gray-300 hover:text-white">✕</button>
          </div>
          <p class="text-sm text-gray-300 mb-4">Select tasks you want to delete.</p>
          <div id="records-list" class="max-h-[45vh] overflow-auto space-y-2 pr-1"></div>
          <div class="flex items-center justify-between mt-5">
            <button onclick="toggleAllRecords(true)" class="text-xs px-3 py-2 rounded-lg bg-white/10 text-white hover:bg-white/20">Select All</button>
            <div class="flex gap-2">
              <button onclick="closeRecordsModal()" class="px-4 py-2 rounded-lg bg-white/10 text-white hover:bg-white/20">Cancel</button>
              <button onclick="deleteSelectedRecords()" class="px-4 py-2 rounded-lg bg-red-500/80 text-white hover:bg-red-600">Delete Selected</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- File Viewer Modal -->
    <div id="image-modal" class="fixed inset-0 z-50 hidden">
      <div class="absolute inset-0 bg-black/90" onclick="closeImageModal()"></div>
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="relative max-w-4xl w-full">
          <button onclick="closeImageModal()" class="absolute -top-12 right-0 text-white/70 hover:text-white transition-colors">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
          <p id="modal-file-name" class="text-center text-white/90 mb-3 font-medium"></p>
          <img id="modal-image" src="" alt="Uploaded file" class="max-h-[80vh] mx-auto rounded-xl shadow-2xl">
          <iframe id="modal-pdf" title="PDF preview" class="hidden w-full h-[75vh] rounded-xl bg-white"></iframe>
          <div class="flex justify-center gap-4 mt-6">
            <button onclick="viewImage()" class="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 text-white rounded-xl hover:opacity-90 transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/30">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
              </svg>
              See My Pic
            </button>
            <button onclick="downloadImage()" class="px-6 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all flex items-center gap-2 border border-white/20">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              Download My Pic
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

// Global variables for file handling
let selectedFile = null;
let selectedFilePreviewUrl = null;
let currentImageUrl = null;
let currentFileName = '';
let currentFileType = '';
let taskToDelete = null;
let partySoundEnabled = true;

window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const baseClass = 'px-4 py-3 rounded-xl text-sm text-white shadow-lg border backdrop-blur-md animate-modal';
  const typeClass = {
    success: 'bg-emerald-500/20 border-emerald-300/40',
    error: 'bg-red-500/20 border-red-300/40',
    info: 'bg-cyan-500/20 border-cyan-300/40'
  }[type] || 'bg-cyan-500/20 border-cyan-300/40';

  const toast = document.createElement('div');
  toast.className = `${baseClass} ${typeClass}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3200);
};

window.getSelectedFile = function() {
  return selectedFile;
};

window.getSelectedFilePreviewUrl = function() {
  return selectedFilePreviewUrl;
};

// File selection handler
window.handleFileSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  selectedFile = file;
  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = () => {
      selectedFilePreviewUrl = typeof reader.result === 'string' ? reader.result : null;
      const previewImage = document.getElementById('file-preview-image');
      if (previewImage && selectedFilePreviewUrl) {
        previewImage.src = selectedFilePreviewUrl;
        previewImage.classList.remove('hidden');
      }
    };
    reader.readAsDataURL(file);
  } else {
    selectedFilePreviewUrl = null;
  }
  document.getElementById('file-name').textContent = file.name;
  const previewImage = document.getElementById('file-preview-image');
  if (previewImage) {
    previewImage.classList.add('hidden');
    previewImage.src = '';
  }
  document.getElementById('file-preview').classList.remove('hidden');
};

// Clear selected file
window.clearFile = function() {
  selectedFile = null;
  selectedFilePreviewUrl = null;
  document.getElementById('task-file').value = '';
  const previewImage = document.getElementById('file-preview-image');
  if (previewImage) {
    previewImage.classList.add('hidden');
    previewImage.src = '';
  }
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
window.openImageModal = function(url, fileType = '', fileName = '') {
  currentImageUrl = url;
  currentFileType = fileType || '';
  currentFileName = fileName || '';
  const isPdf = currentFileType === 'application/pdf' || currentImageUrl.toLowerCase().endsWith('.pdf');

  const modalFileName = document.getElementById('modal-file-name');
  const modalImage = document.getElementById('modal-image');
  const modalPdf = document.getElementById('modal-pdf');
  if (modalFileName) modalFileName.textContent = currentFileName || 'Preview';

  if (modalImage && modalPdf) {
    if (isPdf) {
      modalImage.classList.add('hidden');
      modalPdf.classList.remove('hidden');
      modalPdf.src = `${currentImageUrl}#view=FitH`;
    } else {
      modalPdf.classList.add('hidden');
      modalPdf.src = '';
      modalImage.classList.remove('hidden');
      modalImage.src = currentImageUrl;
    }
  }
  document.getElementById('image-modal').classList.remove('hidden');
};

window.closeImageModal = function() {
  const modalPdf = document.getElementById('modal-pdf');
  if (modalPdf) modalPdf.src = '';
  document.getElementById('image-modal').classList.add('hidden');
};

window.showCongratsModal = function() {
  const modal = document.getElementById('congrats-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  clearTimeout(window._congratsTimerId);
  window._congratsTimerId = setTimeout(() => {
    window.closeCongratsModal?.();
  }, 3200);
  window.launchParty?.();
};

window.closeCongratsModal = function() {
  const modal = document.getElementById('congrats-modal');
  if (!modal) return;
  modal.classList.add('hidden');
};

window.openRecordsModal = function() {
  const modal = document.getElementById('records-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
};

window.closeRecordsModal = function() {
  const modal = document.getElementById('records-modal');
  if (!modal) return;
  modal.classList.add('hidden');
};

window.togglePartySound = function() {
  partySoundEnabled = !partySoundEnabled;
  const btn = document.getElementById('sound-toggle-btn');
  if (btn) {
    btn.textContent = partySoundEnabled ? '🔊 Sound On' : '🔇 Sound Off';
  }
  window.showToast?.(partySoundEnabled ? 'Party sound enabled' : 'Party sound muted', 'info');
};

window.launchParty = function() {
  const colors = ['#22c55e', '#06b6d4', '#a855f7', '#eab308', '#f43f5e'];
  const totalPieces = 90;

  for (let i = 0; i < totalPieces; i += 1) {
    const piece = document.createElement('span');
    piece.style.position = 'fixed';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.top = '-20px';
    piece.style.width = `${6 + Math.random() * 8}px`;
    piece.style.height = `${8 + Math.random() * 10}px`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.borderRadius = '2px';
    piece.style.opacity = '0.95';
    piece.style.pointerEvents = 'none';
    piece.style.zIndex = '90';

    const duration = 1500 + Math.random() * 1400;
    const drift = (Math.random() - 0.5) * 220;
    const rotate = Math.random() * 600;
    piece.animate(
      [
        { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate3d(${drift}px, 105vh, 0) rotate(${rotate}deg)`, opacity: 0.85 },
        { transform: `translate3d(${drift * 1.2}px, 110vh, 0) rotate(${rotate + 180}deg)`, opacity: 0 }
      ],
      { duration, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );

    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), duration + 120);
  }

  if (!partySoundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + index * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + index * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + index * 0.11 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + index * 0.11);
      osc.stop(ctx.currentTime + index * 0.11 + 0.2);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1400);
  } catch {
    // ignore audio failures on restricted browsers
  }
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
    link.download = currentFileName || currentImageUrl.split('/').pop();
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
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    window.closeImageModal?.();
    window.closeDeleteModal?.();
    window.closeCongratsModal?.();
  });
});
