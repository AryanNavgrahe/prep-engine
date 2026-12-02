const STORAGE_SOLVED_KEY = "prepengine_solved_v1";
const STORAGE_THEME_KEY = "prepengine_theme_v1";

let state = {
  subjects: [],
  questions: [],
  activeSubject: "BT12",
  activeUnit: "All",
  activeYear: "All",
  solvedIds: new Set(JSON.parse(localStorage.getItem(STORAGE_SOLVED_KEY) || "[]")),
  activeTabs: {}, // { [questionId]: "hint" | "steps" | "answer" }
  elapsedSeconds: 0,
  timerInterval: null
};

function initTheme() {
  if (localStorage.getItem(STORAGE_THEME_KEY) === "light") {
    document.body.classList.add("light-theme");
  }
  document.getElementById("theme-toggle").addEventListener("click", () => {
    document.body.classList.toggle("light-theme");
    const isLight = document.body.classList.contains("light-theme");
    localStorage.setItem(STORAGE_THEME_KEY, isLight ? "light" : "dark");
  });
}

function formatTime(totalSec) {
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

function initTimer() {
  const display = document.getElementById("timer-display");
  document.getElementById("timer-start").addEventListener("click", () => {
    if (state.timerInterval) return;
    state.timerInterval = setInterval(() => {
      state.elapsedSeconds += 1;
      display.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  });

  document.getElementById("timer-pause").addEventListener("click", () => {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  });

  document.getElementById("timer-reset").addEventListener("click", () => {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
    state.elapsedSeconds = 0;
    display.textContent = "00:00:00";
  });
}

function getCurrentSubjectObj() {
  return state.subjects.find((s) => s.code === state.activeSubject) || state.subjects[0];
}

function renderSidebarAndCards() {
  const sidebarEl = document.getElementById("sidebar-subjects");
  const cardsEl = document.getElementById("subject-cards");
  sidebarEl.innerHTML = "";
  cardsEl.innerHTML = "";

  state.subjects.forEach((subj) => {
    const isSelected = subj.code === state.activeSubject;

    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.className = `nav-btn ${isSelected ? "active" : ""}`;
    navBtn.textContent = `${subj.code} · ${subj.name}`;
    navBtn.addEventListener("click", () => selectSubject(subj.code));
    sidebarEl.appendChild(navBtn);

    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `subject-tile ${isSelected ? "active" : ""}`;
    tile.innerHTML = `
      <div class="subject-code">${subj.code} · ${subj.credits} Credits</div>
      <div class="subject-name">${subj.name}</div>
    `;
    tile.addEventListener("click", () => selectSubject(subj.code));
    cardsEl.appendChild(tile);
  });

  const currentSubj = getCurrentSubjectObj();
  if (currentSubj) {
    document.getElementById("active-subject-title").textContent = `${currentSubj.name} (${currentSubj.code})`;
    document.getElementById("active-subject-meta").textContent =
      `End Sem: ${currentSubj.endSemMarks}M · Mid Sem: ${currentSubj.midSemMarks}M · Modules: ${currentSubj.modules.length}`;
  }
}

function selectSubject(code) {
  state.activeSubject = code;
  state.activeUnit = "All";
  state.activeYear = "All";
  renderAll();
}

function renderFilters() {
  const unitPills = document.getElementById("unit-pills");
  const yearPills = document.getElementById("year-pills");
  const currentSubj = getCurrentSubjectObj();

  const modules = currentSubj ? ["All", ...currentSubj.modules] : ["All"];
  unitPills.innerHTML = "";
  modules.forEach((mod) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill ${state.activeUnit === mod ? "active" : ""}`;
    btn.textContent = mod === "All" ? "All Modules" : mod;
    btn.addEventListener("click", () => {
      state.activeUnit = mod;
      renderQuestionsAndProgress();
      renderFilters();
    });
    unitPills.appendChild(btn);
  });

  const subjQuestions = state.questions.filter((q) => q.subjectCode === state.activeSubject);
  const years = ["All", ...new Set(subjQuestions.map((q) => String(q.year)))];
  yearPills.innerHTML = "";
  years.forEach((yr) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill ${state.activeYear === yr ? "active" : ""}`;
    btn.textContent = yr === "All" ? "All Years" : yr;
    btn.addEventListener("click", () => {
      state.activeYear = yr;
      renderQuestionsAndProgress();
      renderFilters();
    });
    yearPills.appendChild(btn);
  });
}

function toggleSolved(questionId) {
  if (state.solvedIds.has(questionId)) {
    state.solvedIds.delete(questionId);
  } else {
    state.solvedIds.add(questionId);
  }
  localStorage.setItem(STORAGE_SOLVED_KEY, JSON.stringify([...state.solvedIds]));
  renderQuestionsAndProgress();
}

function renderQuestionsAndProgress() {
  const listEl = document.getElementById("question-list");
  const subjQuestions = state.questions.filter((q) => q.subjectCode === state.activeSubject);

  const filtered = subjQuestions.filter((q) => {
    const unitOk = state.activeUnit === "All" || q.unit === state.activeUnit;
    const yearOk = state.activeYear === "All" || String(q.year) === state.activeYear;
    return unitOk && yearOk;
  });

  document.getElementById("visible-count").textContent = `${filtered.length} question(s) shown`;

  const solvedInSubject = subjQuestions.filter((q) => state.solvedIds.has(q.id)).length;
  const totalInSubject = subjQuestions.length;
  const currentSubj = getCurrentSubjectObj();

  document.getElementById("progress-subject-label").textContent = currentSubj ? currentSubj.name : "";
  document.getElementById("progress-count").textContent = `${solvedInSubject} / ${totalInSubject} Solved`;
  const pct = totalInSubject ? Math.round((solvedInSubject / totalInSubject) * 100) : 0;
  document.getElementById("progress-fill").style.width = `${pct}%`;

  listEl.innerHTML = "";
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="card"><p class="muted">No questions match this filter yet. Add more items to data.json.</p></div>`;
    return;
  }

  filtered.forEach((q, idx) => {
    const isSolved = state.solvedIds.has(q.id);
    const activeTab = state.activeTabs[q.id] || "steps";
    const tabText = q[activeTab] || q.steps || q.answer;

    const card = document.createElement("article");
    card.className = `q-card ${idx === 0 ? "featured" : ""}`;
    card.innerHTML = `
      <div class="q-badges">
        <span class="badge">${q.year}</span>
        <span class="badge">${q.unit}</span>
        <span class="badge">${q.marks}</span>
        ${isSolved ? `<span class="badge solved">Solved</span>` : ""}
      </div>
      <div class="q-text">${q.question}</div>
      <div class="sol-box">
        <div class="sol-tabs">
          <button type="button" class="tab-btn ${activeTab === "hint" ? "active" : ""}" data-tab="hint">Hint</button>
          <button type="button" class="tab-btn ${activeTab === "steps" ? "active" : ""}" data-tab="steps">Step-by-Step</button>
          <button type="button" class="tab-btn ${activeTab === "answer" ? "active" : ""}" data-tab="answer">Complete Answer</button>
        </div>
        <div class="sol-content">${tabText}</div>
      </div>
      <div class="q-footer">
        <button type="button" class="${isSolved ? "btn-outline" : "btn-orange"} mark-btn">
          ${isSolved ? "Marked Solved" : "Got It"}
        </button>
      </div>
    `;

    card.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTabs[q.id] = btn.dataset.tab;
        renderQuestionsAndProgress();
      });
    });

    card.querySelector(".mark-btn").addEventListener("click", () => toggleSolved(q.id));
    listEl.appendChild(card);
  });

  if (window.MathJax && typeof window.MathJax.typesetPromise === "function") {
    window.MathJax.typesetPromise([listEl]).catch(() => {});
  }
}

function renderAll() {
  renderSidebarAndCards();
  renderFilters();
  renderQuestionsAndProgress();
}

async function loadData() {
  try {
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.subjects = data.subjects || [];
    state.questions = data.questions || [];
    if (state.subjects.length > 0 && !state.subjects.some((s) => s.code === state.activeSubject)) {
      state.activeSubject = state.subjects[0].code;
    }
    renderAll();
  } catch (err) {
    document.getElementById("question-list").innerHTML = `
      <div class="card">
        <p>Could not load <strong>data.json</strong> (${err.message}). Run this folder through <strong>Live Server</strong> in VS Code instead of opening index.html directly.</p>
      </div>
    `;
  }
}

document.getElementById("lab-notes-btn").addEventListener("click", () => {
  alert("Sem 1 Labs included in your syllabus: BT21 Physics Lab, BT23 Programming Lab, BT24 Basic Mech Lab, BT25 Basic Civil Lab, and BT26 Language Lab.");
});

initTheme();
initTimer();
loadData();