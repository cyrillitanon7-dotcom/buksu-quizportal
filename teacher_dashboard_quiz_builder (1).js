/* ==========================================================================
   teacher.js — Teacher Dashboard, Quiz Builder, Delete, Share Links & Results
   ========================================================================== */

// Teacher sub-navigation tabs (My Quizzes, Results & Analytics, Settings)
document.querySelectorAll('.t-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tTab;
    document.querySelectorAll('.t-tab').forEach(b => {
      const active = b.dataset.tTab === tab;
      b.className = active
        ? 't-tab px-4 py-2 rounded-lg text-sm font-semibold bg-white dark:bg-navy-800 text-navy-900 dark:text-white shadow-sm transition'
        : 't-tab px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 transition';
    });
    document.getElementById('tTabQuizzes')?.classList.toggle('hidden', tab !== 'quizzes');
    document.getElementById('tTabBuilder')?.classList.add('hidden');
    document.getElementById('tTabResults')?.classList.toggle('hidden', tab !== 'results');
    document.getElementById('tTabSettings')?.classList.toggle('hidden', tab !== 'settings');
    if (tab === 'results') renderResultsTab();
    if (tab === 'settings') renderSettingsTab();
  });
});

// Render all teacher quiz cards with Edit, Copy Link, Results, Publish/Unpublish, and Delete
function renderTeacherQuizzes() {
  const grid = document.getElementById('teacherQuizzesGrid');
  if (!grid) return;
  grid.innerHTML = '';
  if (state.quizzes.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 text-slate-400">No quizzes yet. Click <strong>Create New Quiz</strong> to start.</div>`;
    return;
  }
  state.quizzes.forEach(quiz => {
    const subCount = state.submissions.filter(s => s.quizId === quiz.id).length;
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-5 shadow-sm flex flex-col justify-between gap-4';
    card.innerHTML = `
      <div>
        <div class="flex items-start justify-between gap-2 mb-2">
          <span class="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${quiz.published ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-400'}">${quiz.published ? 'Published' : 'Draft'}</span>
          <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-navy-50 dark:bg-navy-800 text-navy-800 dark:text-gold-300 border border-navy-200 dark:border-navy-700">${quiz.code}</span>
        </div>
        <h3 class="font-bold text-navy-900 dark:text-white text-base leading-snug">${quiz.title}</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${quiz.course || 'General'} • ${quiz.questions.length} question(s) • ${subCount} submission(s)</p>
      </div>
      <div class="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-navy-800 flex-wrap">
        <button data-action="edit" class="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-navy-800 dark:hover:bg-navy-700 text-slate-700 dark:text-slate-200 transition">Edit</button>
        <button data-action="link" class="px-3 py-2 rounded-xl text-xs font-semibold border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 transition">Copy Link</button>
        <button data-action="results" class="flex-1 py-2 rounded-xl text-xs font-semibold bg-navy-800 hover:bg-navy-700 dark:bg-gold-500 dark:hover:bg-gold-400 text-white dark:text-navy-950 transition">Results</button>
        <button data-action="toggle" class="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800 transition">${quiz.published ? 'Unpublish' : 'Publish'}</button>
        <button data-action="delete" class="px-3 py-2 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 hover:bg-red-100 transition">Delete</button>
    card.querySelector('[data-action="edit"]').addEventListener('click', (e) => {
      e.preventDefault();
      openQuizBuilder(quiz, false);
    });

    card.querySelector('[data-action="link"]').addEventListener('click', () => {
      const shareUrl = `${window.location.href.split('?')[0]}?quiz=${encodeURIComponent(quiz.code)}`;
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      ta.remove();
      showToast(`Copied quiz link: ?quiz=${quiz.code}`, 'success');
    });

    card.querySelector('[data-action="results"]').addEventListener('click', () => {
      document.querySelector('.t-tab[data-t-tab="results"]')?.click();
      document.getElementById('resultsQuizSelect').value = quiz.id;
      renderResultsTab();
    });

    card.querySelector('[data-action="toggle"]').addEventListener('click', () => {
      quiz.published = !quiz.published;
      if (typeof saveQuizzesToStorage === 'function') saveQuizzesToStorage();
      renderTeacherQuizzes();
      showToast(quiz.published ? 'Quiz published.' : 'Quiz set to draft.', 'info');
    });

    card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      const ok = await askConfirm('Delete Quiz', `Delete "${quiz.title}" and all its student submissions?`);
      if (!ok) return;
      state.quizzes = state.quizzes.filter(q => q.id !== quiz.id);
      state.submissions = state.submissions.filter(s => s.quizId !== quiz.id);
      if (typeof saveQuizzesToStorage === 'function') saveQuizzesToStorage();
      renderTeacherQuizzes();
      showToast('Quiz deleted.', 'info');
    });

    grid.appendChild(card);
  });
}

// Create New Quiz opens the Quiz Builder immediately
document.getElementById('createQuizBtn')?.addEventListener('click', () => {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  const newQuiz = {
    id: 'quiz-' + Date.now(),
    title: 'New Institutional Quiz',
    course: 'General Course',
    code,
    allowedDomain: state.settings.allowedDomain || '@student.buksu.edu.ph',
    timeLimit: 20,
    maxAttempts: 1,
    shuffleQuestions: false,
    showScoreImmediately: true,
    published: true,
    createdAt: Date.now(),
    questions: [
      { id: 'q-' + Date.now(), type: 'mcq', points: 1, prompt: 'Sample multiple choice question?', options: ['Option A', 'Option B', 'Option C', 'Option D'], correctIndex: 0 }
    ]
  };
  openQuizBuilder(newQuiz, true);
});

// Open Quiz Builder with a deep copy of the quiz
function openQuizBuilder(quiz, isNew = false) {
  if (!quiz) return;
  state.editingQuiz = JSON.parse(JSON.stringify(quiz));
  state.editingQuiz._isNew = isNew;

  // Hide all other teacher tabs and show the Quiz Builder
  ['tTabQuizzes', 'tTabResults', 'tTabSettings'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });
  const builderEl = document.getElementById('tTabBuilder');
  if (builderEl) {
    builderEl.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.getElementById('qTitleInput').value = state.editingQuiz.title || '';
  document.getElementById('qCourseInput').value = state.editingQuiz.course || '';
  document.getElementById('qCodeInput').value = state.editingQuiz.code || '';
  document.getElementById('qTimeInput').value = state.editingQuiz.timeLimit ?? 20;
  document.getElementById('qAttemptsInput').value = state.editingQuiz.maxAttempts ?? 1;
  document.getElementById('qDomainInput').value = state.editingQuiz.allowedDomain || state.settings.allowedDomain;
  document.getElementById('qPublishedInput').checked = !!state.editingQuiz.published;
  document.getElementById('qShuffleInput').checked = !!state.editingQuiz.shuffleQuestions;
  document.getElementById('qShowScoreInput').checked = state.editingQuiz.showScoreImmediately !== false;

  renderAddQuestionButtons();
  renderBuilderQuestions();
}

// Render "+ Multiple Choice", "+ True / False", etc. buttons
function renderAddQuestionButtons() {
  const wrap = document.getElementById('addQuestionButtons');
  if (!wrap) return;
  wrap.innerHTML = '';
  Object.entries(QUESTION_TYPES).forEach(([type, meta]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 hover:bg-navy-800 hover:text-white dark:hover:bg-gold-500 dark:hover:text-navy-950 transition';
    btn.textContent = `+ ${meta.label}`;
    btn.addEventListener('click', () => {
      const base = { id: 'q-' + Date.now() + '-' + Math.floor(Math.random() * 1000), type, points: 1, prompt: '' };
      if (type === 'mcq') { base.options = ['Option A', 'Option B', 'Option C', 'Option D']; base.correctIndex = 0; }
      if (type === 'tf') { base.correctBool = true; }
      if (type === 'short' || type === 'fillblank') { base.correctText = ''; }
      state.editingQuiz.questions.push(base);
      renderBuilderQuestions();
    });
    wrap.appendChild(btn);
  });
}

// Render editable question cards inside Quiz Builder
function renderBuilderQuestions() {
  const list = document.getElementById('builderQuestionsList');
  if (!list || !state.editingQuiz) return;
  list.innerHTML = '';
  state.editingQuiz.questions.forEach((q, idx) => {
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-5 shadow-sm space-y-3';
    const meta = QUESTION_TYPES[q.type] || { label: q.type, badge: 'bg-slate-100 text-slate-700' };

    let answerHtml = '';
    if (q.type === 'mcq') {
      answerHtml = `<div class="space-y-2">` + (q.options || []).map((opt, oi) => `
        <div class="flex items-center gap-2">
          <input type="radio" name="correct-${q.id}" data-correct-idx="${oi}" ${q.correctIndex === oi ? 'checked' : ''} class="accent-navy-800 dark:accent-gold-400 w-4 h-4 shrink-0" />
          <input type="text" data-opt-idx="${oi}" value="${String(opt).replace(/"/g, '&quot;')}" class="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm" />
        </div>
      `).join('') + `</div>`;
    } else if (q.type === 'tf') {
      answerHtml = `
        <div class="flex items-center gap-4 text-sm">
          <label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name="tf-${q.id}" value="true" ${q.correctBool === true ? 'checked' : ''} /> <span>True</span></label>
          <label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name="tf-${q.id}" value="false" ${q.correctBool === false ? 'checked' : ''} /> <span>False</span></label>
        </div>
      `;
    } else if (q.type === 'short' || q.type === 'fillblank') {
      answerHtml = `<input type="text" data-field="correctText" value="${String(q.correctText || '').replace(/"/g, '&quot;')}" placeholder="Exact expected answer (auto-graded)" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm" />`;
    } else {
      answerHtml = `<p class="text-xs text-amber-600 dark:text-amber-400">Essay questions are graded manually in Results &amp; Analytics.</p>`;
    }

    card.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="font-bold text-sm text-navy-900 dark:text-white">Q${idx + 1}</span>
          <span class="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${meta.badge}">${meta.label}</span>
        </div>
        <div class="flex items-center gap-2">
          <label class="text-xs text-slate-500">Pts:</label>
          <input type="number" min="1" data-field="points" value="${q.points || 1}" class="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-xs font-bold" />
          <button type="button" data-action="remove-q" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition">Delete Q</button>
        </div>
      </div>
      <input type="text" data-field="prompt" value="${String(q.prompt || '').replace(/"/g, '&quot;')}" placeholder="Enter question prompt..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 text-sm font-medium" />
      ${answerHtml}
    `;

    card.querySelector('[data-field="prompt"]').addEventListener('input', e => { q.prompt = e.target.value; });
    card.querySelector('[data-field="points"]').addEventListener('input', e => { q.points = Math.max(1, parseInt(e.target.value, 10) || 1); });
    card.querySelector('[data-action="remove-q"]').addEventListener('click', () => {
      state.editingQuiz.questions.splice(idx, 1);
      renderBuilderQuestions();
    });

    if (q.type === 'mcq') {
      card.querySelectorAll('[data-opt-idx]').forEach(inp => inp.addEventListener('input', e => { q.options[parseInt(e.target.dataset.optIdx, 10)] = e.target.value; }));
      card.querySelectorAll('[data-correct-idx]').forEach(rad => rad.addEventListener('change', e => { q.correctIndex = parseInt(e.target.dataset.correctIdx, 10); }));
    } else if (q.type === 'tf') {
      card.querySelectorAll(`input[name="tf-${q.id}"]`).forEach(rad => rad.addEventListener('change', e => { q.correctBool = e.target.value === 'true'; }));
    } else if (q.type === 'short' || q.type === 'fillblank') {
      card.querySelector('[data-field="correctText"]').addEventListener('input', e => { q.correctText = e.target.value; });
    }
    list.appendChild(card);
  });
}

// Cancel / Back from Quiz Builder
document.getElementById('builderBackBtn')?.addEventListener('click', () => {
  document.getElementById('tTabBuilder')?.classList.add('hidden');
  document.getElementById('tTabQuizzes')?.classList.remove('hidden');
  state.editingQuiz = null;
});

// Save Quiz from Quiz Builder
document.getElementById('saveQuizBtn')?.addEventListener('click', () => {
  if (!state.editingQuiz) return;
  const q = state.editingQuiz;
  q.title = document.getElementById('qTitleInput').value.trim() || 'Untitled Quiz';
  q.course = document.getElementById('qCourseInput').value.trim() || 'General';
  q.code = (document.getElementById('qCodeInput').value.trim() || Math.random().toString(36).substring(2, 8)).toUpperCase();
  q.timeLimit = Math.max(0, parseInt(document.getElementById('qTimeInput').value, 10) || 0);
  q.maxAttempts = Math.max(1, parseInt(document.getElementById('qAttemptsInput').value, 10) || 1);
  q.allowedDomain = document.getElementById('qDomainInput').value.trim() || state.settings.allowedDomain;
  q.published = document.getElementById('qPublishedInput').checked;
  q.shuffleQuestions = document.getElementById('qShuffleInput').checked;
  q.showScoreImmediately = document.getElementById('qShowScoreInput').checked;

  const isNew = q._isNew;
  delete q._isNew;
  if (isNew) state.quizzes.unshift(q);
  else {
    const i = state.quizzes.findIndex(item => item.id === q.id);
    if (i !== -1) state.quizzes[i] = q;
  }
  state.editingQuiz = null;
  if (typeof saveQuizzesToStorage === 'function') saveQuizzesToStorage();
  document.getElementById('tTabBuilder')?.classList.add('hidden');
  document.getElementById('tTabQuizzes')?.classList.remove('hidden');
  renderTeacherQuizzes();
  showToast(`Saved "${q.title}" (${q.code}).`, 'success');
});

// Render Results & Analytics Tab
function renderResultsTab() {
  const select = document.getElementById('resultsQuizSelect');
  if (!select) return;
  const currentVal = select.value;
  select.innerHTML = state.quizzes.map(q => `<option value="${q.id}">${q.title} (${q.code})</option>`).join('');
  if (currentVal && state.quizzes.some(q => q.id === currentVal)) select.value = currentVal;

  const selectedId = select.value;
  const quiz = state.quizzes.find(q => q.id === selectedId);
  const subs = state.submissions.filter(s => s.quizId === selectedId);
  const tbody = document.getElementById('submissionsTableBody');
  const statsGrid = document.getElementById('resultsStatsGrid');

  const avgPct = subs.length
    ? Math.round(subs.reduce((sum, s) => sum + ((s.totalScore / (s.maxScore || 1)) * 100), 0) / subs.length)
    : 0;

  statsGrid.innerHTML = `
    <div class="bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-4"><p class="text-xs text-slate-500">Submissions</p><p class="text-2xl font-extrabold text-navy-900 dark:text-white mt-1">${subs.length}</p></div>
    <div class="bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-4"><p class="text-xs text-slate-500">Average Score</p><p class="text-2xl font-extrabold text-navy-900 dark:text-gold-400 mt-1">${avgPct}%</p></div>
    <div class="bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-4"><p class="text-xs text-slate-500">Graded</p><p class="text-2xl font-extrabold text-emerald-600 mt-1">${subs.filter(s => s.status === 'Graded').length}</p></div>
    <div class="bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-4"><p class="text-xs text-slate-500">Pending Essay</p><p class="text-2xl font-extrabold text-amber-600 mt-1">${subs.filter(s => s.status !== 'Graded').length}</p></div>
    <div class="bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800 p-4"><p class="text-xs text-slate-500">Max Possible</p><p class="text-2xl font-extrabold text-navy-900 dark:text-white mt-1">${subs[0]?.maxScore ?? '—'}</p></div>
  `;

  if (subs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">No student submissions yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = '';
  subs.forEach(s => {
    const pct = Math.round((s.totalScore / (s.maxScore || 1)) * 100);
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50 dark:hover:bg-navy-800/60 transition cursor-pointer';
    tr.innerHTML = `
      <td class="px-4 py-3 font-semibold">${s.lastName}</td>
      <td class="px-4 py-3">${s.firstName}</td>
      <td class="px-4 py-3 text-xs font-mono text-slate-500">${s.email}</td>
      <td class="px-4 py-3 text-xs">${s.section}</td>
      <td class="px-4 py-3 font-bold">${s.totalScore} / ${s.maxScore}</td>
      <td class="px-4 py-3 font-bold text-navy-800 dark:text-gold-400">${pct}%</td>
      <td class="px-4 py-3"><span class="text-xs font-bold px-2 py-0.5 rounded-full ${s.status === 'Graded' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">${s.status}</span></td>
      <td class="px-4 py-3 text-xs text-slate-500">${new Date(s.submittedAt).toLocaleString()}</td>
    `;
    tr.addEventListener('click', () => openGradeModal(s, quiz));
    tbody.appendChild(tr);
  });
}

// Open Student Answer Review / Essay Grading Modal
function openGradeModal(sub, quiz) {
  state.gradingSub = { sub, quiz };
  const modal = document.getElementById('gradeModal');
  document.getElementById('gradeModalTitle').textContent = `${sub.firstName} ${sub.lastName}`;
  document.getElementById('gradeModalSubtitle').textContent = `${sub.email} • Score: ${sub.totalScore} / ${sub.maxScore}`;
  const body = document.getElementById('gradeModalBody');
  body.innerHTML = '';

  (quiz?.questions || []).forEach((q, idx) => {
    const ans = sub.answers[q.id];
    const row = document.createElement('div');
    row.className = 'p-4 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 space-y-2';
    let displayAns = ans === undefined || ans === '' ? '(No answer)' : String(ans);
    if (q.type === 'mcq' && q.options && ans !== undefined) displayAns = q.options[ans] ?? displayAns;
    if (q.type === 'tf' && ans !== undefined) displayAns = ans ? 'True' : 'False';

    let correctHint = '';
    if (q.type === 'mcq') correctHint = `Correct: ${q.options?.[q.correctIndex] ?? ''}`;
    if (q.type === 'tf') correctHint = `Correct: ${q.correctBool ? 'True' : 'False'}`;
    if (q.type === 'short' || q.type === 'fillblank') correctHint = `Correct: ${q.correctText || ''}`;

    row.innerHTML = `
      <div class="flex justify-between gap-2 text-xs font-bold text-slate-500"><span>Q${idx + 1} (${QUESTION_TYPES[q.type]?.label || q.type})</span><span>${q.points || 1} pt(s)</span></div>
      <p class="text-sm font-semibold text-navy-900 dark:text-white">${q.prompt}</p>
      <p class="text-xs text-slate-700 dark:text-slate-200"><strong>Student Answer:</strong> ${displayAns}</p>
      ${correctHint ? `<p class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">${correctHint}</p>` : ''}
      ${q.type === 'essay' ? `<div class="pt-1 flex items-center gap-2"><label class="text-xs font-semibold">Essay Score:</label><input type="number" min="0" max="${q.points || 1}" data-essay-q="${q.id}" value="0" class="w-20 px-2 py-1 rounded-lg border border-slate-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs font-bold" /></div>` : ''}
    `;
    body.appendChild(row);
  });

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

document.getElementById('closeGradeModalBtn')?.addEventListener('click', () => {
  document.getElementById('gradeModal')?.classList.add('hidden');
  document.getElementById('gradeModal')?.classList.remove('flex');
});

document.getElementById('cancelGradeBtn')?.addEventListener('click', () => {
  document.getElementById('gradeModal')?.classList.add('hidden');
  document.getElementById('gradeModal')?.classList.remove('flex');
});

document.getElementById('saveGradeBtn')?.addEventListener('click', () => {
  if (!state.gradingSub) return;
  const { sub } = state.gradingSub;
  let essayTotal = 0;
  document.querySelectorAll('[data-essay-q]').forEach(inp => {
    essayTotal += parseFloat(inp.value) || 0;
  });
  sub.totalScore = (sub.autoScore || 0) + essayTotal;
  sub.status = 'Graded';
  document.getElementById('gradeModal')?.classList.add('hidden');
  document.getElementById('gradeModal')?.classList.remove('flex');
  renderResultsTab();
  showToast('Updated student grade.', 'success');
});

document.getElementById('resultsQuizSelect')?.addEventListener('change', renderResultsTab);

// Export quiz results as CSV
document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
  const selectedId = document.getElementById('resultsQuizSelect').value;
  const subs = state.submissions.filter(s => s.quizId === selectedId);
  const rows = [['Last Name', 'First Name', 'Email', 'Section', 'Score', 'Max Score', 'Status', 'Submitted']];
  subs.forEach(s => rows.push([s.lastName, s.firstName, s.email, s.section, s.totalScore, s.maxScore, s.status, new Date(s.submittedAt).toISOString()]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quizernspasar-results-${selectedId}.csv`;
  a.click();
  showToast('CSV results exported!', 'success');
});

// Teacher Settings tab
function renderSettingsTab() {
  document.getElementById('settingDomainInput').value = state.settings.allowedDomain;
  document.getElementById('settingTeachersInput').value = state.settings.teacherEmails.join(', ');
}

document.getElementById('saveSettingsBtn')?.addEventListener('click', () => {
  state.settings.allowedDomain = document.getElementById('settingDomainInput').value.trim() || '@student.buksu.edu.ph';
  state.settings.teacherEmails = document.getElementById('settingTeachersInput').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  saveSettingsToStorage();
  updateAuthRoleUI();
  showToast('Institutional access settings saved.', 'success');
});

document.getElementById('downloadJsonBackupBtn')?.addEventListener('click', () => {
  const payload = JSON.stringify({ exportedAt: new Date().toISOString(), settings: state.settings, quizzes: state.quizzes, submissions: state.submissions }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'quizernspasar-backup.json';
  a.click();
  showToast('JSON backup downloaded.', 'success');
});