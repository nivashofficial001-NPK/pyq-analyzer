(function () {
  const root = document.getElementById("app");
  const state = {
    view: "home", // home | subject | settings
    subjectId: null,
    tab: "results", // results | papers
    showCreate: false,
    filter: "all", // all | repeated | must
    marksFilter: "all",
    sort: "importance",
    search: "",
    expandedId: null,
    mergeSourceId: null,
    showHidden: false,
    busy: false,
    notice: "",
    error: "",
    progressText: "",
    progressPct: 0,
    viewerPaper: null,
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    localStorage.setItem("pyq_theme", dark ? "dark" : "light");
  }
  applyTheme(localStorage.getItem("pyq_theme") === "dark");

  function fmtBytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${Math.round(n / 1024)} KB`;
    return `${(n / 1048576).toFixed(1)} MB`;
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(",")[1]);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(file);
    });
  }

  function renderHeader() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return `
      <header class="topbar">
        <div class="topbar-inner">
          <button class="brand" id="nav-home">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
            <span>Question Paper Analyzer</span>
          </button>
          <div class="topbar-actions">
            <button class="icon-btn" id="nav-settings" aria-label="Settings" title="Settings">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
            <button class="icon-btn" id="toggle-theme" aria-label="Toggle dark mode">
              ${isDark
                ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`
                : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`}
            </button>
          </div>
        </div>
      </header>`;
  }

  function bindHeader() {
    document.getElementById("nav-home")?.addEventListener("click", () => {
      state.view = "home";
      state.notice = "";
      state.error = "";
      render();
    });
    document.getElementById("nav-settings")?.addEventListener("click", () => {
      state.view = "settings";
      state.notice = "";
      state.error = "";
      render();
    });
    document.getElementById("toggle-theme")?.addEventListener("click", () => {
      const dark = document.documentElement.getAttribute("data-theme") !== "dark";
      applyTheme(dark);
      render();
    });
  }

  async function renderHome() {
    const subjects = (await PyqDB.getAll("subjects")).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    const papers = await PyqDB.getAll("papers");
    const settings = PyqPipeline.loadSettings();

    const rowsHtml = subjects
      .map((s, idx) => {
        const sp = papers.filter((p) => p.subjectId === s.id);
        const yrs = sp.map((p) => p.year).filter((y) => y !== null);
        const yrText = yrs.length
          ? Math.min(...yrs) === Math.max(...yrs)
            ? ` · ${Math.min(...yrs)}`
            : ` · ${Math.min(...yrs)}–${Math.max(...yrs)}`
          : "";
        return `
          <li>
            <button class="subject-row" data-open-subject="${esc(s.id)}">
              <span class="subject-idx">${String(idx + 1).padStart(2, "0")}</span>
              <div>
                <div>
                  <span class="subject-name">${esc(s.name)}</span>
                  ${s.code ? ` <span class="badge">${esc(s.code)}</span>` : ""}
                </div>
                <div class="subject-sub">${sp.length} ${sp.length === 1 ? "paper" : "papers"}${yrText}</div>
              </div>
              <span style="color:var(--ink-tertiary)">→</span>
            </button>
          </li>`;
      })
      .join("");

    root.innerHTML = `
      ${renderHeader()}
      <main class="container">
        ${!settings.apiKey ? `
          <div class="notice" style="margin-top:0;margin-bottom:14px">
            Add your Gemini API key in <button class="link-btn" id="open-key-cta">Settings</button> to analyze papers directly on your phone.
          </div>` : ""}
        <div class="masthead">
          <p class="eyebrow">Standalone Mobile Edition</p>
          <h1 class="title">Subjects</h1>
          <div class="btn-row">
            <button class="btn btn-primary btn-full" id="toggle-create">${state.showCreate ? "Close form" : "+ New subject"}</button>
          </div>
        </div>
        ${state.showCreate ? `
          <form class="panel" id="create-subject-form">
            <div class="field"><label for="s-name">Subject name</label><input class="input" id="s-name" required placeholder="Computer Networks" /></div>
            <div class="field"><label for="s-code">Subject code (optional)</label><input class="input" id="s-code" placeholder="CS3591" /></div>
            <div class="btn-row" style="margin-top:0">
              <button type="submit" class="btn btn-primary">Create subject</button>
              <button type="button" class="btn" id="cancel-create">Cancel</button>
            </div>
          </form>` : ""}
        ${subjects.length === 0
          ? `<div class="empty"><h2>No subjects yet</h2><p>Create a subject, scan or upload previous year papers, and export a repeated-questions PDF directly on your phone.</p></div>`
          : `<ul class="list">${rowsHtml}</ul>`}
      </main>`;

    bindHeader();
    document.getElementById("open-key-cta")?.addEventListener("click", () => { state.view = "settings"; render(); });
    document.getElementById("toggle-create")?.addEventListener("click", () => { state.showCreate = !state.showCreate; render(); });
    document.getElementById("cancel-create")?.addEventListener("click", () => { state.showCreate = false; render(); });
    document.getElementById("create-subject-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("s-name").value.trim();
      const code = document.getElementById("s-code").value.trim();
      if (name.length < 2) return;
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      await PyqDB.put("subjects", { id, name, code: code || null, createdAt: now, updatedAt: now });
      state.showCreate = false;
      state.subjectId = id;
      state.tab = "papers";
      state.view = "subject";
      render();
    });
    root.querySelectorAll("[data-open-subject]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.subjectId = btn.getAttribute("data-open-subject");
        const groups = await PyqDB.getByIndex("groups", "by_subject", state.subjectId);
        state.tab = groups.length > 0 ? "results" : "papers";
        state.view = "subject";
        state.notice = "";
        state.error = "";
        render();
      });
    });
  }

  async function renderSettings() {
    const s = PyqPipeline.loadSettings();
    root.innerHTML = `
      ${renderHeader()}
      <main class="container">
        <button class="back-link" id="back-home">← All subjects</button>
        <div class="masthead">
          <p class="eyebrow">On-Device Configuration</p>
          <h1 class="title">Settings</h1>
        </div>
        <form class="panel" id="settings-form">
          <div class="field">
            <label for="api-key">Gemini API key (stored privately on this phone)</label>
            <input class="input" id="api-key" type="password" value="${esc(s.apiKey)}" placeholder="Paste your Gemini API key" />
          </div>
          <div class="field">
            <label for="ext-model">Extraction model</label>
            <input class="input" id="ext-model" value="${esc(s.extractModel)}" />
          </div>
          <div class="field">
            <label for="judge-model">Pair judge model</label>
            <input class="input" id="judge-model" value="${esc(s.judgeModel)}" />
          </div>
          <div class="field">
            <label for="embed-model">Embedding model</label>
            <input class="input" id="embed-model" value="${esc(s.embedModel)}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
            <div class="field"><label for="wf">Freq weight</label><input class="input" id="wf" type="number" step="0.05" value="${s.weightFrequency}" /></div>
            <div class="field"><label for="wr">Recency</label><input class="input" id="wr" type="number" step="0.05" value="${s.weightRecency}" /></div>
            <div class="field"><label for="wm">Marks</label><input class="input" id="wm" type="number" step="0.05" value="${s.weightMarks}" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-full">Save settings</button>
        </form>
        ${state.notice ? `<div class="notice">${esc(state.notice)}</div>` : ""}
      </main>`;

    bindHeader();
    document.getElementById("back-home")?.addEventListener("click", () => { state.view = "home"; state.notice = ""; render(); });
    document.getElementById("settings-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      PyqPipeline.saveSettings({
        apiKey: document.getElementById("api-key").value.trim(),
        extractModel: document.getElementById("ext-model").value.trim() || "gemini-3.5-flash",
        judgeModel: document.getElementById("judge-model").value.trim() || "gemini-3.5-flash-lite",
        embedModel: document.getElementById("embed-model").value.trim() || "gemini-embedding-2",
        weightFrequency: Number(document.getElementById("wf").value) || 0.5,
        weightRecency: Number(document.getElementById("wr").value) || 0.25,
        weightMarks: Number(document.getElementById("wm").value) || 0.25,
      });
      state.notice = "Saved on this device.";
      render();
    });
  }

  async function renderSubject() {
    const subject = await PyqDB.getById("subjects", state.subjectId);
    if (!subject) { state.view = "home"; return render(); }

    const papers = (await PyqDB.getByIndex("papers", "by_subject", subject.id)).sort((a, b) => (a.year || 0) - (b.year || 0));
    const groups = await PyqDB.getByIndex("groups", "by_subject", subject.id);
    const overrides = await PyqDB.getByIndex("overrides", "by_subject", subject.id);
    const canUndo = overrides.some((o) => !o.undone);
    const years = papers.map((p) => p.year).filter((y) => y !== null);
    const yrSpan = years.length ? (Math.min(...years) === Math.max(...years) ? `${Math.min(...years)}` : `${Math.min(...years)}–${Math.max(...years)}`) : "";
    const repeatedCount = groups.filter((g) => !g.isNotImportant && g.timesAsked >= 2).length;
    const mustCount = groups.filter((g) => !g.isNotImportant && g.priorityLabel === "Must study").length;
    const marksSet = Array.from(new Set(groups.map((g) => g.maxMarks).filter((m) => m !== null))).sort((a, b) => a - b);

    const filtered = groups
      .filter((g) => {
        if (!state.showHidden && g.isNotImportant) return false;
        if (state.filter === "repeated" && g.timesAsked < 2) return false;
        if (state.filter === "must" && g.priorityLabel !== "Must study") return false;
        if (state.marksFilter !== "all" && String(g.maxMarks ?? "") !== state.marksFilter) return false;
        if (state.search.trim()) {
          const hay = `${g.displayText} ${(g.occurrences || []).map((o) => o.textOriginal).join(" ")}`.toLowerCase();
          if (!hay.includes(state.search.trim().toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.sort === "frequency") return b.timesAsked - a.timesAsked || b.score - a.score;
        if (state.sort === "recent") return (b.latestYear || 0) - (a.latestYear || 0) || b.timesAsked - a.timesAsked;
        return b.score - a.score || b.timesAsked - a.timesAsked;
      });

    root.innerHTML = `
      ${renderHeader()}
      <main class="container">
        <button class="back-link" id="back-home">← All subjects</button>
        <div class="masthead">
          <div class="masthead-top">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                ${subject.code ? `<span class="badge">${esc(subject.code)}</span>` : ""}
                <span class="eyebrow">Question Index</span>
              </div>
              <h1 class="title">${esc(subject.name)}</h1>
              <p class="meta-line">
                ${papers.length} ${papers.length === 1 ? "paper" : "papers"}${yrSpan ? ` (${yrSpan})` : ""}
                ${groups.length ? ` | ${repeatedCount} repeated | ${mustCount} must study` : ""}
              </p>
            </div>
            <button class="icon-btn" id="del-subject" aria-label="Delete subject">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            </button>
          </div>
          <div class="btn-row">
            <input type="file" id="camera-input" accept="image/jpeg,image/png" capture="environment" hidden />
            <input type="file" id="file-input" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple hidden />
            <button class="btn" id="btn-camera" ${state.busy ? "disabled" : ""}>Scan photo</button>
            <button class="btn" id="btn-upload" ${state.busy ? "disabled" : ""}>Upload papers</button>
            ${papers.length ? `<button class="btn btn-primary" id="btn-analyze" ${state.busy ? "disabled" : ""}>${state.busy ? "Analyzing..." : groups.length ? "Re-analyze" : "Analyze & build PDF"}</button>` : ""}
          </div>
        </div>

        ${state.busy ? `<div class="panel"><div style="display:flex;justify-content:space-between;font-size:12px"><span>${esc(state.progressText || "Working...")}</span><span>${state.progressPct}%</span></div><div class="progress-bar"><div class="progress-fill" style="width:${state.progressPct}%"></div></div></div>` : ""}
        ${state.notice ? `<div class="notice">${esc(state.notice)}</div>` : ""}
        ${state.error ? `<div class="notice notice-error">${esc(state.error)}</div>` : ""}

        <div class="tabs">
          <button class="tab ${state.tab === "results" ? "active" : ""}" id="tab-results">Results ${groups.length ? `(${groups.filter((g) => !g.isNotImportant).length})` : ""}</button>
          <button class="tab ${state.tab === "papers" ? "active" : ""}" id="tab-papers">Papers (${papers.length})</button>
        </div>

        ${state.tab === "results" ? `
          ${groups.length === 0 ? `
            <div class="empty">
              <h2>No ranked results yet</h2>
              <p>Scan or upload previous year papers, then tap <strong>Analyze &amp; build PDF</strong> to count repeated questions.</p>
            </div>` : `
            <div class="toolbar">
              <div class="seg">
                <button data-flt="all" class="${state.filter === "all" ? "active" : ""}">All</button>
                <button data-flt="repeated" class="${state.filter === "repeated" ? "active" : ""}">Repeated (${repeatedCount})</button>
                <button data-flt="must" class="${state.filter === "must" ? "active" : ""}">Must (${mustCount})</button>
              </div>
              <select class="select" id="marks-flt" style="width:auto;height:32px;font-size:12px">
                <option value="all">All marks</option>
                ${marksSet.map((m) => `<option value="${m}" ${state.marksFilter === String(m) ? "selected" : ""}>${m} marks</option>`).join("")}
              </select>
              <select class="select" id="sort-flt" style="width:auto;height:32px;font-size:12px">
                <option value="importance" ${state.sort === "importance" ? "selected" : ""}>Importance</option>
                <option value="frequency" ${state.sort === "frequency" ? "selected" : ""}>Most repeated</option>
                <option value="recent" ${state.sort === "recent" ? "selected" : ""}>Most recent</option>
              </select>
              <input class="input" id="search-box" style="height:32px;font-size:12px" type="search" placeholder="Search wording..." value="${esc(state.search)}" />
              ${canUndo ? `<button class="btn btn-sm" id="btn-undo">Undo</button>` : ""}
            </div>
            ${state.mergeSourceId ? `<div class="notice" style="display:flex;justify-content:space-between;align-items:center"><span>Tap another question to merge into it.</span><button class="link-btn" id="cancel-merge">Cancel</button></div>` : ""}
            <ul class="list">
              ${filtered.map((g) => {
                const isExp = state.expandedId === g.id;
                const badgeCls = g.priorityLabel === "Must study" ? "must" : g.priorityLabel === "Should study" ? "should" : "";
                return `
                  <li style="${g.isNotImportant ? "opacity:0.5" : ""}">
                    <div class="result-row ${isExp ? "expanded" : ""}" data-row="${esc(g.id)}">
                      <div class="count-col">
                        <span class="count-badge ${badgeCls}">${g.timesAsked}×</span>
                        ${g.priorityLabel === "Must study" ? `<span class="must-label">Must</span>` : ""}
                      </div>
                      <div class="q-col">
                        <p class="q-text">${esc(g.displayText)}</p>
                        <div class="q-meta">
                          ${(g.distinctYears || []).map((y) => `<span class="year-chip">${y}</span>`).join("")}
                          ${g.maxMarks !== null ? `<span>${g.maxMarks} marks</span>` : ""}
                          <span>${isExp ? "▾" : "▸"} ${(g.occurrences || []).length} source${(g.occurrences || []).length === 1 ? "" : "s"}</span>
                        </div>
                      </div>
                    </div>
                    ${isExp ? `
                      <div class="proof-drawer">
                        <div style="font-size:12px;color:var(--ink-secondary)"><strong>Why ranked:</strong> ${esc(g.rankReason)}</div>
                        ${(g.occurrences || []).map((o) => `
                          <div class="proof-item">
                            <div class="proof-meta">
                              <span><strong>${o.year || "?"}${o.session ? " · " + esc(o.session) : ""}</strong> · p.${o.page}${o.marks !== null ? ` · ${o.marks}m` : ""}</span>
                              <span style="display:flex;gap:10px">
                                <button class="link-btn" data-view-paper="${esc(o.paperId)}">View</button>
                                ${g.occurrences.length > 1 ? `<button class="link-btn" data-split="${esc(o.questionId)}">Split</button>` : ""}
                              </span>
                            </div>
                            <p class="proof-text">${esc(o.textOriginal)}</p>
                          </div>`).join("")}
                        <div style="margin-top:12px;display:flex;gap:14px;border-top:1px solid var(--rule);padding-top:10px">
                          <button class="link-btn" data-merge-start="${esc(g.id)}">Merge with another</button>
                          <button class="link-btn" style="color:var(--ink-secondary)" data-toggle-hide="${esc(g.id)}" data-hide-action="${g.isNotImportant ? "restore" : "not_important"}">${g.isNotImportant ? "Restore" : "Not important"}</button>
                        </div>
                      </div>` : ""}
                  </li>`;
              }).join("")}
            </ul>
            <div class="bottom-bar">
              <button class="btn btn-primary" style="flex:1" id="dl-repeated-pdf">↓ Repeated PDF</button>
              <button class="btn" id="dl-full-pdf">Full PDF</button>
            </div>
          `}
        ` : `
          <div class="dropzone">
            <p style="margin:0;font-size:14px;font-weight:500">Add PDF, JPG, or PNG papers</p>
            <p style="margin:6px 0 0;font-size:12px;color:var(--ink-secondary)">Stored privately on this phone. Duplicates blocked automatically.</p>
          </div>
          ${papers.length === 0 ? `<div class="empty"><p>No papers added yet.</p></div>` : `
            <ul class="list" style="margin-top:14px">
              ${papers.map((p) => `
                <li class="paper-item">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                    <div>
                      <div class="paper-title">${esc(p.originalName)}</div>
                      <div class="paper-sub">${fmtBytes(p.fileSize)} · <span class="badge ${p.status === "failed" ? "badge-danger" : ""}">${esc(p.status)}</span></div>
                      ${p.errorMessage ? `<div style="margin-top:4px;font-size:12px;color:var(--danger)">${esc(p.errorMessage)}</div>` : ""}
                    </div>
                    <button class="icon-btn" data-del-paper="${esc(p.id)}" aria-label="Delete paper">×</button>
                  </div>
                  <div class="paper-controls">
                    <input class="input" style="width:78px;height:32px;font-size:12px" type="number" data-yr="${esc(p.id)}" value="${p.year || ""}" placeholder="Year" />
                    <select class="select" style="width:auto;height:32px;font-size:12px" data-sess="${esc(p.id)}">
                      ${["April/May","Nov/Dec","Annual","Internal","Model","Supplementary"].map((x) => `<option value="${x}" ${(p.session || "April/May") === x ? "selected" : ""}>${x}</option>`).join("")}
                    </select>
                    <button class="btn btn-sm" data-save-meta="${esc(p.id)}">Save</button>
                    <button class="btn btn-sm" data-view-paper="${esc(p.id)}">View</button>
                  </div>
                </li>`).join("")}
            </ul>`}
        `}
      </main>
      ${state.viewerPaper ? `
        <div class="modal-backdrop" id="viewer-close">
          <div class="modal" onclick="event.stopPropagation()">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
              <strong style="font-size:13px">${esc(state.viewerPaper.originalName)}</strong>
              <button class="btn btn-sm" id="viewer-btn-close">Close</button>
            </div>
            ${state.viewerPaper.mimeType.startsWith("image/")
              ? `<img src="data:${esc(state.viewerPaper.mimeType)};base64,${state.viewerPaper.base64Data}" style="max-width:100%;display:block;margin:0 auto" />`
              : `<p style="font-size:13px;color:var(--ink-secondary)">PDF saved on device (${fmtBytes(state.viewerPaper.fileSize)}). Open your exported report or re-analyze anytime.</p>`}
          </div>
        </div>` : ""}`;

    bindHeader();
    document.getElementById("back-home")?.addEventListener("click", () => { state.view = "home"; state.notice = ""; state.error = ""; render(); });
    document.getElementById("del-subject")?.addEventListener("click", async () => {
      if (!confirm("Delete this subject and all saved papers?")) return;
      await PyqDB.deleteSubjectCascade(subject.id);
      state.view = "home";
      render();
    });
    document.getElementById("tab-results")?.addEventListener("click", () => { state.tab = "results"; render(); });
    document.getElementById("tab-papers")?.addEventListener("click", () => { state.tab = "papers"; render(); });
    document.getElementById("btn-camera")?.addEventListener("click", () => document.getElementById("camera-input")?.click());
    document.getElementById("btn-upload")?.addEventListener("click", () => document.getElementById("file-input")?.click());

    async function handleFiles(files) {
      state.notice = "";
      state.error = "";
      const existing = await PyqDB.getByIndex("papers", "by_subject", subject.id);
      let added = 0;
      let skipped = 0;
      for (const file of Array.from(files || [])) {
        if (!file.size) continue;
        const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
        if (!["application/pdf", "image/jpeg", "image/png"].includes(mime)) { skipped++; continue; }
        const buf = await file.arrayBuffer();
        const hash = await PyqPipeline.sha256Hex(buf);
        if (existing.some((p) => p.fileHash === hash)) { skipped++; continue; }
        const b64 = await readFileAsBase64(file);
        const det = PyqPipeline.detectYearAndSession(file.name);
        const record = {
          id: crypto.randomUUID(),
          subjectId: subject.id,
          originalName: file.name || `paper-${Date.now()}.jpg`,
          mimeType: mime,
          fileSize: file.size,
          fileHash: hash,
          base64Data: b64,
          year: det.year,
          session: det.session || "April/May",
          status: "uploaded",
          rawAiCache: null,
          errorMessage: null,
          createdAt: new Date().toISOString(),
        };
        await PyqDB.put("papers", record);
        existing.push(record);
        added++;
      }
      state.tab = "papers";
      state.notice = `Added ${added} paper${added === 1 ? "" : "s"}${skipped ? ` (${skipped} skipped/duplicate)` : ""}.`;
      render();
    }

    document.getElementById("camera-input")?.addEventListener("change", (e) => handleFiles(e.target.files));
    document.getElementById("file-input")?.addEventListener("change", (e) => handleFiles(e.target.files));

    document.getElementById("btn-analyze")?.addEventListener("click", async () => {
      const settings = PyqPipeline.loadSettings();
      if (!settings.apiKey) {
        state.error = "Add your Gemini API key in Settings (top-right gear icon) first.";
        render();
        return;
      }
      state.busy = true;
      state.error = "";
      state.notice = "";
      state.progressPct = 10;
      state.progressText = "Preparing papers...";
      render();
      try {
        const list = await PyqDB.getByIndex("papers", "by_subject", subject.id);
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p.status !== "done") {
            state.progressText = `Extracting ${i + 1}/${list.length}: ${p.originalName.slice(0, 26)}`;
            state.progressPct = Math.round(15 + (i / Math.max(1, list.length)) * 60);
            render();
            await PyqPipeline.extractPaper(p);
          }
        }
        state.progressText = "Grouping repeated questions & ranking...";
        state.progressPct = 85;
        render();
        await PyqPipeline.groupCountRank(subject.id);
        state.progressPct = 100;
        state.tab = "results";
        state.notice = "Analysis complete. Tap 'Repeated PDF' below to save or share.";
      } catch (err) {
        state.error = err.message || "Analysis failed.";
      } finally {
        state.busy = false;
        render();
      }
    });

    root.querySelectorAll("[data-flt]").forEach((b) => b.addEventListener("click", () => { state.filter = b.getAttribute("data-flt"); render(); }));
    document.getElementById("marks-flt")?.addEventListener("change", (e) => { state.marksFilter = e.target.value; render(); });
    document.getElementById("sort-flt")?.addEventListener("change", (e) => { state.sort = e.target.value; render(); });
    document.getElementById("search-box")?.addEventListener("input", (e) => { state.search = e.target.value; });
    document.getElementById("search-box")?.addEventListener("keydown", (e) => { if (e.key === "Enter") render(); });
    document.getElementById("cancel-merge")?.addEventListener("click", () => { state.mergeSourceId = null; render(); });

    root.querySelectorAll("[data-row]").forEach((row) => {
      row.addEventListener("click", async () => {
        const id = row.getAttribute("data-row");
        if (state.mergeSourceId && state.mergeSourceId !== id) {
          const src = groups.find((g) => g.id === state.mergeSourceId);
          const tgt = groups.find((g) => g.id === id);
          if (src && tgt) {
            await PyqDB.put("overrides", {
              id: crypto.randomUUID(),
              subjectId: subject.id,
              action: "merge",
              sourceRepId: src.repId,
              targetRepId: tgt.repId,
              undone: false,
              createdAt: new Date().toISOString(),
            });
            state.mergeSourceId = null;
            await PyqPipeline.groupCountRank(subject.id);
          }
          render();
          return;
        }
        state.expandedId = state.expandedId === id ? null : id;
        render();
      });
    });

    root.querySelectorAll("[data-merge-start]").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      state.mergeSourceId = b.getAttribute("data-merge-start");
      render();
    }));

    root.querySelectorAll("[data-split]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      await PyqDB.put("overrides", {
        id: crypto.randomUUID(),
        subjectId: subject.id,
        action: "split",
        questionId: b.getAttribute("data-split"),
        undone: false,
        createdAt: new Date().toISOString(),
      });
      await PyqPipeline.groupCountRank(subject.id);
      render();
    }));

    root.querySelectorAll("[data-toggle-hide]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      const g = groups.find((x) => x.id === b.getAttribute("data-toggle-hide"));
      if (!g) return;
      await PyqDB.put("overrides", {
        id: crypto.randomUUID(),
        subjectId: subject.id,
        action: b.getAttribute("data-hide-action"),
        repId: g.repId,
        undone: false,
        createdAt: new Date().toISOString(),
      });
      await PyqPipeline.groupCountRank(subject.id);
      render();
    }));

    document.getElementById("btn-undo")?.addEventListener("click", async () => {
      const active = overrides.filter((o) => !o.undone).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (!active.length) return;
      active[0].undone = true;
      await PyqDB.put("overrides", active[0]);
      await PyqPipeline.groupCountRank(subject.id);
      render();
    });

    root.querySelectorAll("[data-del-paper]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Remove this paper?")) return;
      await PyqDB.deletePaperCascade(b.getAttribute("data-del-paper"));
      render();
    }));

    root.querySelectorAll("[data-save-meta]").forEach((b) => b.addEventListener("click", async () => {
      const id = b.getAttribute("data-save-meta");
      const p = await PyqDB.getById("papers", id);
      if (!p) return;
      const yrVal = document.querySelector(`[data-yr="${id}"]`).value;
      p.year = yrVal ? Number(yrVal) : null;
      p.session = document.querySelector(`[data-sess="${id}"]`).value;
      await PyqDB.put("papers", p);
      state.notice = "Year and session saved.";
      render();
    }));

    root.querySelectorAll("[data-view-paper]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      state.viewerPaper = await PyqDB.getById("papers", b.getAttribute("data-view-paper"));
      render();
    }));

    document.getElementById("viewer-close")?.addEventListener("click", () => { state.viewerPaper = null; render(); });
    document.getElementById("viewer-btn-close")?.addEventListener("click", () => { state.viewerPaper = null; render(); });

    document.getElementById("dl-repeated-pdf")?.addEventListener("click", async () => {
      try {
        const fn = await PyqPipeline.exportPdf(subject, groups, true);
        state.notice = `Exported ${fn}`;
      } catch (err) {
        state.error = err.message || "PDF export failed.";
      }
      render();
    });
    document.getElementById("dl-full-pdf")?.addEventListener("click", async () => {
      try {
        const fn = await PyqPipeline.exportPdf(subject, groups, false);
        state.notice = `Exported ${fn}`;
      } catch (err) {
        state.error = err.message || "PDF export failed.";
      }
      render();
    });
  }

  function render() {
    if (state.view === "settings") return renderSettings();
    if (state.view === "subject") return renderSubject();
    return renderHome();
  }

  render();
})();
