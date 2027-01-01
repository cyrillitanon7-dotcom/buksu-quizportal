/* ==========================================================================
   auth.js — Shared State, Persistent Storage, UI Helpers & Authentication
   ========================================================================== */

// Storage keys for browser persistence
const LOCAL_USERS_KEY = 'buksu_quizportal_registered_users_v1';
const SETTINGS_KEY = 'buksu_quizportal_settings_v1';

// Supported question type metadata
const QUESTION_TYPES = {
  mcq: { label: 'Multiple Choice', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  tf: { label: 'True / False', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  short: { label: 'Short Answer', badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  fillblank: { label: 'Fill in Blank', badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' },
  essay: { label: 'Essay (Manual)', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' }
};

// Global application state shared across auth.js, teacher.js, and student.js
const state = {
  user: null,
  settings: {
    teacherDomain: '@buksu.edu.ph',
    allowedDomain: '@student.buksu.edu.ph',
    teacherEmails: ['instructor@buksu.edu.ph']
  },
  quizzes: [
    {
      id: 'quiz-sample-1',
      title: 'Sample Quiz: Ethics Fundamentals',
      course: 'GE 102',
      code: 'ETH102',
      allowedDomain: '@student.buksu.edu.ph',
      timeLimit: 15,
      maxAttempts: 1,
      shuffleQuestions: false,
      showScoreImmediately: true,
      published: true,
      createdAt: Date.now(),
      questions: [
        {
          id: 'q1',
          type: 'mcq',
          points: 2,
          prompt: 'Which branch of philosophy deals with moral principles?',
          options: ['Metaphysics', 'Ethics', 'Epistemology', 'Logic'],
          correctIndex: 1
        },
        {
          id: 'q2',
          type: 'tf',
          points: 1,
          prompt: 'Ethical standards only apply in legal courtrooms.',
          correctBool: false
        }
      ]
    }
  ],
  submissions: [],
  editingQuiz: null,
  activeQuiz: null,
  activeQuestions: [],
  takerIndex: 0,
  takerAnswers: {},
  gradingSub: null
};

// Display temporary toast notifications
function showToast(msg, type = 'info') {
  const wrap = document.getElementById('toastContainer');
  if (!wrap) return;
  const el = document.createElement('div');
  const colors = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-red-600 text-white',
    info: 'bg-navy-800 dark:bg-gold-500 text-white dark:text-navy-950'
  };
  el.className = `pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-semibold fade-in ${colors[type] || colors.info}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// Custom Promise-based confirmation modal
function askConfirm(title, message) {
  return new Promise(resolve => {
    const modal = document.getElementById('confirmModal');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const cleanup = (val) => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(val);
    };

    const okBtn = document.getElementById('confirmOkBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
  });
}

// Switch visible top-level screen
function showScreen(id) {
  ['authScreen', 'teacherScreen', 'studentScreen', 'quizTakerScreen', 'submittedScreen'].forEach(s => {
    const el = document.getElementById(s);
    if (el) el.classList.toggle('hidden', s !== id);
  });
  const header = document.getElementById('appHeader');
  if (header) header.classList.toggle('hidden', id === 'authScreen');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Light / Dark theme toggle
document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
  const isDark = document.documentElement.classList.toggle('dark');
  document.getElementById('sunIcon')?.classList.toggle('hidden', !isDark);
  document.getElementById('moonIcon')?.classList.toggle('hidden', isDark);
});

// Safe persistence wrappers (localStorage with window.name fallback)
function readPersistStore(key) {
  try {
    const val = localStorage.getItem(key);
    if (val) return val;
  } catch (_) {}
  try {
    if (window.name && window.name.startsWith('BUKSU_STORE:')) {
      const bag = JSON.parse(window.name.slice('BUKSU_STORE:'.length));
      if (bag && bag[key]) return bag[key];
    }
  } catch (_) {}
  return null;
}

function writePersistStore(key, value) {
  try { localStorage.setItem(key, value); } catch (_) {}
  try {
    let bag = {};
    if (window.name && window.name.startsWith('BUKSU_STORE:')) {
      bag = JSON.parse(window.name.slice('BUKSU_STORE:'.length)) || {};
    }
    bag[key] = value;
    window.name = 'BUKSU_STORE:' + JSON.stringify(bag);
  } catch (_) {}
}

// Load / save institutional domain & teacher email settings
function loadSettings() {
  try {
    const raw = readPersistStore(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.teacherDomain) state.settings.teacherDomain = parsed.teacherDomain;
      if (parsed.allowedDomain) state.settings.allowedDomain = parsed.allowedDomain;
      if (Array.isArray(parsed.teacherEmails)) state.settings.teacherEmails = parsed.teacherEmails;
    }
  } catch (_) {}
}

function saveSettingsToStorage() {
  writePersistStore(SETTINGS_KEY, JSON.stringify(state.settings));
}

// Load / save registered user accounts (includes default demo teacher & student)
function loadLocalUsers() {
  const defaults = [
    { uid: 'seed-teacher-1', email: 'instructor@buksu.edu.ph', password: 'password123', firstName: 'Prof.', lastName: 'Instructor', section: 'Faculty', role: 'teacher' },
    { uid: 'seed-student-1', email: 'juan.delacruz@student.buksu.edu.ph', password: 'password123', firstName: 'Juan', lastName: 'Dela Cruz', section: 'GE 102 - Sec A', role: 'student' }
  ];
  try {
    const raw = readPersistStore(LOCAL_USERS_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved) && saved.length > 0) {
        const merged = [...saved];
        defaults.forEach(def => {
          if (!merged.some(u => (u.email || '').toLowerCase() === def.email.toLowerCase())) merged.push(def);
        });
        return merged;
      }
    }
  } catch (_) {}
  return defaults;
}

function saveLocalUsers(users) {
  writePersistStore(LOCAL_USERS_KEY, JSON.stringify(users));
}

// Auth UI State
let authTab = 'signin';
let selectedPortalRole = 'student';

function showAuthError(msg) {
  const box = document.getElementById('authErrorBox');
  if (!box) return;
  if (!msg) {
    box.classList.add('hidden');
    box.textContent = '';
    return;
  }
  box.textContent = msg;
  box.classList.remove('hidden');
}

function updateAuthRoleUI() {
  const tBtn = document.getElementById('selectRoleTeacherBtn');
  const sBtn = document.getElementById('selectRoleStudentBtn');
  const activeCls = 'role-select-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border-2 border-navy-800 dark:border-gold-400 bg-navy-50 dark:bg-navy-800 text-navy-900 dark:text-gold-300 transition flex items-center justify-center gap-1.5';
  const inactiveCls = 'role-select-btn py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border-2 border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-slate-600 dark:text-slate-300 transition flex items-center justify-center gap-1.5';
  if (tBtn) tBtn.className = selectedPortalRole === 'teacher' ? activeCls : inactiveCls;
  if (sBtn) sBtn.className = selectedPortalRole === 'student' ? activeCls : inactiveCls;

  const requiredDomain = selectedPortalRole === 'teacher'
    ? (state.settings.teacherDomain || '@buksu.edu.ph')
    : (state.settings.allowedDomain || '@student.buksu.edu.ph');

  const emailInput = document.getElementById('emailInput');
  if (emailInput) emailInput.placeholder = `name${requiredDomain}`;
  const hint = document.getElementById('allowedDomainHint');
  if (hint) hint.textContent = requiredDomain;

  const submitBtn = document.getElementById('authSubmitBtn');
  if (submitBtn) {
    submitBtn.textContent = authTab === 'signin'
      ? (selectedPortalRole === 'teacher' ? 'Sign In as Teacher' : 'Sign In as Student')
      : (selectedPortalRole === 'teacher' ? 'Register Teacher Account' : 'Register Student Account');
  }
  showAuthError('');
}

// Role selection button listeners
document.getElementById('selectRoleTeacherBtn')?.addEventListener('click', () => {
  selectedPortalRole = 'teacher';
  updateAuthRoleUI();
});

document.getElementById('selectRoleStudentBtn')?.addEventListener('click', () => {
  selectedPortalRole = 'student';
  updateAuthRoleUI();
});

// Sign In / Register tab switcher
document.querySelectorAll('.auth-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    authTab = btn.dataset.authTab;
    document.querySelectorAll('.auth-tab').forEach(b => {
      const active = b.dataset.authTab === authTab;
      b.className = active
        ? 'auth-tab py-2 rounded-lg text-sm font-semibold bg-white dark:bg-navy-700 text-navy-900 dark:text-white shadow-sm transition'
        : 'auth-tab py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 transition';
    });
    const isReg = authTab === 'register';
    document.getElementById('registerNameFields')?.classList.toggle('hidden', !isReg);
    document.getElementById('registerSectionField')?.classList.toggle('hidden', !isReg || selectedPortalRole !== 'student');
    updateAuthRoleUI();
  });
});

// Route authenticated user to Teacher or Student dashboard
function enterPortal(userObj) {
  state.user = userObj;
  document.getElementById('headerUserEmail').textContent = userObj.email;
  const badge = document.getElementById('roleBadge');
  if (userObj.role === 'teacher') {
    badge.textContent = 'Teacher';
    showScreen('teacherScreen');
    if (typeof renderTeacherQuizzes === 'function') renderTeacherQuizzes();
  } else {
    badge.textContent = 'Student';
    showScreen('studentScreen');
    if (typeof renderStudentQuizzes === 'function') renderStudentQuizzes();
    // Auto-fill quiz code if student opened a direct ?quiz=CODE link
    const params = new URLSearchParams(window.location.search);
    const quizCode = params.get('quiz');
    if (quizCode && document.getElementById('joinCodeInput')) {
      document.getElementById('joinCodeInput').value = quizCode.toUpperCase();
    }
  }
}

// Handle Sign In / Register form submission
document.getElementById('authForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  showAuthError('');

  const email = document.getElementById('emailInput').value.trim().toLowerCase();
  const password = document.getElementById('passwordInput').value;
  const requiredDomain = selectedPortalRole === 'teacher'
    ? (state.settings.teacherDomain || '@buksu.edu.ph')
    : (state.settings.allowedDomain || '@student.buksu.edu.ph');

  if (!email.endsWith(requiredDomain.toLowerCase())) {
    showAuthError(`Invalid email domain. ${selectedPortalRole === 'teacher' ? 'Teachers' : 'Students'} must use ${requiredDomain}`);
    return;
  }

  const users = loadLocalUsers();
  if (authTab === 'register') {
    const firstName = document.getElementById('firstNameInput').value.trim();
    const lastName = document.getElementById('lastNameInput').value.trim();
    const section = document.getElementById('sectionInput').value.trim() || (selectedPortalRole === 'teacher' ? 'Faculty' : 'General');
    if (!firstName || !lastName) {
      showAuthError('Please enter your first and last name.');
      return;
    }
    if (users.some(u => u.email.toLowerCase() === email)) {
      showAuthError('An account with this email is already registered. Please sign in.');
      return;
    }
    const newUser = { uid: 'local-' + Date.now(), email, password, firstName, lastName, section, role: selectedPortalRole };
    users.push(newUser);
    saveLocalUsers(users);
    if (selectedPortalRole === 'teacher' && !state.settings.teacherEmails.includes(email)) {
      state.settings.teacherEmails.push(email);
      saveSettingsToStorage();
    }
    showToast(`Account registered! Welcome, ${firstName}.`, 'success');
    enterPortal(newUser);
  } else {
    const found = users.find(u => u.email.toLowerCase() === email);
    if (!found) {
      showAuthError('No registered account found for this email. Please register first.');
      return;
    }
    if (found.password !== password) {
      showAuthError('Incorrect password. Please try again.');
      return;
    }
    if (found.role !== selectedPortalRole) {
      showAuthError(`This email is registered as a ${found.role}. Please switch your portal role above.`);
      return;
    }
    showToast(`Signed in as ${found.firstName} ${found.lastName}.`, 'success');
    enterPortal(found);
  }
});

// Sign Out
document.getElementById('signOutBtn')?.addEventListener('click', () => {
  state.user = null;
  document.getElementById('authForm')?.reset();
  showAuthError('');
  showScreen('authScreen');
  showToast('You have been signed out.', 'info');
});

// Initialize on page load
loadSettings();
updateAuthRoleUI();