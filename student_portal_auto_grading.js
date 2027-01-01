/* ==========================================================================
   student.js — Student Portal, Quiz Taker & Automatic Checking
   ========================================================================== */

// Render all published quizzes available to students
function renderStudentQuizzes() {
  const grid = document.getElementById('studentQuizzesGrid');
  if (!grid) return;
  const published = state.quizzes.filter(q => q.published);
  if (published.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-slate-400">No active quizzes available right now.</div>`;
    return;
  }
  grid.innerHTML = '';
  published.forEach(quiz => {
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-5 shadow-sm flex flex-col justify-between gap-4';
    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">${quiz.course || 'Assessment'}</span>
          <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-navy-50 dark:bg-navy-800 text-navy-800 dark:text-gold-300">${quiz.code}</span>
        </div>
        <h3 class="font-bold text-lg text-navy-900 dark:text-white">${quiz.title}</h3>
        <p class="text-xs text-slate-500 mt-1">${quiz.questions.length} question(s) • ${quiz.timeLimit || 0} min limit</p>
      </div>
      <button class="w-full py-2.5 rounded-xl font-bold text-sm bg-navy-800 hover:bg-navy-700 dark:bg-gold-500 dark:hover:bg-gold-400 text-white dark:text-navy-950 transition">Start Quiz</button>
    `;
    card.querySelector('button').addEventListener('click', () => startQuizTaker(quiz));
    grid.appendChild(card);
  });
}

// Join quiz using quiz code form
document.getElementById('joinCodeForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  const quiz = state.quizzes.find(q => q.code.toUpperCase() === code && q.published);
  if (!quiz) {
    showToast('No published quiz found for that code.', 'error');
    return;
  }
  startQuizTaker(quiz);
});

// Initialize quiz taker session
function startQuizTaker(quiz) {
  state.activeQuiz = quiz;
  state.activeQuestions = quiz.shuffleQuestions
    ? [...quiz.questions].sort(() => Math.random() - 0.5)
    : [...quiz.questions];
  state.takerIndex = 0;
  state.takerAnswers = {};
  showScreen('quizTakerScreen');
  renderTakerQuestion();
}

// Render current question inside quiz taker
function renderTakerQuestion() {
  const q = state.activeQuestions[state.takerIndex];
  const total = state.activeQuestions.length;
  document.getElementById('takerQuizTitle').textContent = state.activeQuiz.title;
  document.getElementById('takerProgressText').textContent = `Question ${state.takerIndex + 1} of ${total}`;
  document.getElementById('takerProgressBar').style.width = `${Math.round(((state.takerIndex + 1) / total) * 100)}%`;
  document.getElementById('takerQTypeBadge').textContent = QUESTION_TYPES[q.type]?.label || q.type;
  document.getElementById('takerQPointsBadge').textContent = `${q.points || 1} pt(s)`;
  document.getElementById('takerQPrompt').textContent = q.prompt;

  const area = document.getElementById('takerQInputArea');
  area.innerHTML = '';
  const currentVal = state.takerAnswers[q.id];

  if (q.type === 'mcq') {
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition ${currentVal === i ? 'border-navy-800 bg-navy-50 dark:border-gold-400 dark:bg-navy-800' : 'border-slate-200 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800'}`;
      btn.textContent = opt;
      btn.onclick = () => { state.takerAnswers[q.id] = i; renderTakerQuestion(); };
      area.appendChild(btn);
    });
  } else if (q.type === 'tf') {
    [true, false].forEach(val => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition ${currentVal === val ? 'border-navy-800 bg-navy-50 dark:border-gold-400 dark:bg-navy-800' : 'border-slate-200 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800'}`;
      btn.textContent = val ? 'True' : 'False';
      btn.onclick = () => { state.takerAnswers[q.id] = val; renderTakerQuestion(); };
      area.appendChild(btn);
    });
  } else if (q.type === 'essay') {
    const ta = document.createElement('textarea');
    ta.rows = 4;
    ta.className = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm';
    ta.placeholder = 'Write your answer here...';
    ta.value = currentVal || '';
    ta.oninput = () => { state.takerAnswers[q.id] = ta.value; };
    area.appendChild(ta);
  } else {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm';
    inp.placeholder = 'Type your answer...';
    inp.value = currentVal || '';
    inp.oninput = () => { state.takerAnswers[q.id] = inp.value; };
    area.appendChild(inp);
  }

  document.getElementById('takerPrevBtn').disabled = state.takerIndex === 0;
  const isLast = state.takerIndex === total - 1;
  document.getElementById('takerNextBtn').classList.toggle('hidden', isLast);
  document.getElementById('takerSubmitBtn').classList.toggle('hidden', !isLast);
}

// Navigation buttons inside quiz taker
document.getElementById('takerPrevBtn')?.addEventListener('click', () => {
  if (state.takerIndex > 0) { state.takerIndex--; renderTakerQuestion(); }
});

document.getElementById('takerNextBtn')?.addEventListener('click', () => {
  if (state.takerIndex < state.activeQuestions.length - 1) { state.takerIndex++; renderTakerQuestion(); }
});

// Submit quiz and auto-check all objective questions (MCQ, True/False, Short Answer, Fill in Blank)
document.getElementById('takerSubmitBtn')?.addEventListener('click', () => {
  let autoScore = 0;
  let maxScore = 0;
  let hasEssay = false;
  state.activeQuestions.forEach(q => {
    const pts = q.points || 1;
    maxScore += pts;
    const ans = state.takerAnswers[q.id];
    if (q.type === 'essay') { hasEssay = true; return; }
    if (q.type === 'mcq' && ans === q.correctIndex) autoScore += pts;
    else if (q.type === 'tf' && ans === q.correctBool) autoScore += pts;
    else if ((q.type === 'short' || q.type === 'fillblank') && String(ans || '').trim().toLowerCase() === String(q.correctText || '').trim().toLowerCase()) autoScore += pts;
  });

  state.submissions.unshift({
    id: 'sub-' + Date.now(),
    quizId: state.activeQuiz.id,
    userId: state.user.uid,
    firstName: state.user.firstName,
    lastName: state.user.lastName,
    email: state.user.email,
    section: state.user.section || 'General',
    answers: { ...state.takerAnswers },
    autoScore,
    maxScore,
    totalScore: autoScore,
    status: hasEssay ? 'Pending Review' : 'Graded',
    submittedAt: Date.now()
  });

  const scoreBox = document.getElementById('submittedScoreBox');
  if (state.activeQuiz.showScoreImmediately) {
    scoreBox.classList.remove('hidden');
    document.getElementById('submittedScoreValue').textContent = `${autoScore} / ${maxScore}`;
    document.getElementById('submittedPendingNote').classList.toggle('hidden', !hasEssay);
  } else {
    scoreBox.classList.add('hidden');
  }
  showScreen('submittedScreen');
});

// Return to Student Portal after submitting
document.getElementById('backToPortalBtn')?.addEventListener('click', () => {
  showScreen('studentScreen');
  renderStudentQuizzes();
});