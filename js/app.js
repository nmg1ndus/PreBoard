(() => {
  const CFG = window.PORTAL_CONFIG;
  const SESSION_KEY = "vihan_preboard_session_v1";
  const CLASS_TEACHER_IDS = ["shashikant", "alok", "jitendra", "umesh"];

  const state = {
    username: "",
    password: "",
    user: null,
    subjectMeta: CFG.SUBJECT_META,
    activeTab: "entry",
    lastWorkspaceTab: "entry",
    entryStudents: [],
    entryClass: "",
    entrySection: "",
    entrySubject: "",
    dirtyMap: new Map(),
    masterData: null,
    masterClass: "",
    masterSection: "",
    reportClass: "",
    reportSection: "",
    reportRoster: [],
    reportSelectedReg: "",
    reportCards: []
  };

  const el = id => document.getElementById(id);

  function showToast(msg, type = "info") {
    const t = el("toast");
    t.textContent = msg;
    t.className = `toast ${type}`;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add("hidden"), 3400);
  }

  function isConfigured() {
    return (
      CFG.APPS_SCRIPT_URL &&
      CFG.APPS_SCRIPT_URL.startsWith("https://script.google.com/")
    );
  }

  async function apiPost(payload) {
    if (!isConfigured()) {
      throw new Error("Apps Script URL is not configured in js/config.js.");
    }
    const res = await fetch(CFG.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  function getShortTagName(user) {
    if (!user) return "User";
    if (String(user.id).toLowerCase() === "admin") return "Admin";
    return user.name || "Teacher";
  }

  function isClassTeacherUser(user) {
    if (!user) return false;
    return Boolean(
      user.isClassTeacher ||
      CLASS_TEACHER_IDS.includes(String(user.id || "").toLowerCase())
    );
  }

  function canAccessReports(user) {
    if (!user) return false;
    return user.role === "ADMIN" || isClassTeacherUser(user);
  }

  // ================= INIT =================
  function init() {
    const sel = el("teacherSelect");
    CFG.TEACHER_DIRECTORY.forEach(t => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = t.label;
      sel.appendChild(opt);
    });

    if (!isConfigured()) {
      el("configWarning").classList.remove("hidden");
    }

    el("togglePwdBtn").addEventListener("click", () => {
      const inp = el("passwordInput");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      el("togglePwdBtn").textContent = show ? "Hide" : "Show";
    });

    el("loginForm").addEventListener("submit", handleLoginSubmit);
    el("logoutIconBtn").addEventListener("click", logout);
    el("profileLogoutBtn").addEventListener("click", logout);

    // Header Profile Tag & Back Button
    el("profileTagBtn").addEventListener("click", () => {
      if (state.activeTab !== "profile") {
        state.lastWorkspaceTab = state.activeTab;
      }
      switchTab("profile");
    });
    el("profileBackBtn").addEventListener("click", () => {
      switchTab(state.lastWorkspaceTab || "entry");
    });

    // Bottom Sheet Menu Controls
    el("menuSheetBtn").addEventListener("click", openBottomSheet);
    el("bottomSheetBackdrop").addEventListener("click", e => {
      if (e.target === el("bottomSheetBackdrop")) closeBottomSheet();
    });
    document.querySelectorAll(".sheet-item").forEach(btn => {
      btn.addEventListener("click", () => {
        closeBottomSheet();
        switchTab(btn.dataset.tab);
      });
    });

    // Entry Controls (Gated)
    el("entryClass").addEventListener("change", () => {
      if (!confirmDiscardDirty()) {
        el("entryClass").value = state.entryClass;
        return;
      }
      state.entryClass = el("entryClass").value;
      state.entrySection = "";
      state.entrySubject = "";
      state.entryStudents = [];
      state.dirtyMap.clear();
      updateDirtyUI();
      resetEntrySectionsAndSubjects();

      if (state.entryClass) {
        populateSubjectDropdown();
        loadEntryStudents();
      } else {
        updateEntryVisibility();
      }
    });

    el("entrySection").addEventListener("change", () => {
      state.entrySection = el("entrySection").value;
      updateEntryVisibility();
    });

    el("entrySubject").addEventListener("change", () => {
      if (!confirmDiscardDirty()) {
        el("entrySubject").value = state.entrySubject;
        return;
      }
      state.entrySubject = el("entrySubject").value;
      updateEntryVisibility();
    });

    el("entrySearch").addEventListener("input", renderEntryTable);
    el("refreshEntryBtn").addEventListener("click", () => {
      if (state.entryClass && confirmDiscardDirty()) loadEntryStudents();
    });
    el("saveMarksBtn").addEventListener("click", saveMarks);
    el("stickySaveBtn").addEventListener("click", saveMarks);

    // Report Cards Controls (Gated)
    el("reportClass").addEventListener("change", () => {
      state.reportClass = el("reportClass").value;
      state.reportSection = "";
      state.reportSelectedReg = "";
      state.reportRoster = [];
      state.reportCards = [];
      resetReportFilters();
      clearReportCardsUI();

      if (state.reportClass) {
        loadReportRoster();
      }
    });

    el("reportSection").addEventListener("change", () => {
      state.reportSection = el("reportSection").value;
      state.reportSelectedReg = "";
      state.reportCards = [];
      populateReportStudentDropdown();
      clearReportCardsUI();
      updateBulkBtnState();
    });

    el("reportStudent").addEventListener("change", () => {
      state.reportSelectedReg = el("reportStudent").value;
      if (state.reportSelectedReg) {
        loadSingleReportCard(state.reportSelectedReg);
      } else {
        state.reportCards = [];
        clearReportCardsUI();
      }
    });

    el("bulkReportBtn").addEventListener("click", loadBulkReportCards);
    el("printReportBtn").addEventListener("click", () => window.print());

    // Master Controls (Gated)
    el("masterClass").addEventListener("change", () => {
      state.masterClass = el("masterClass").value;
      state.masterSection = "";
      state.masterData = null;
      resetMasterSections();

      if (state.masterClass) {
        loadMasterResult();
      } else {
        updateMasterVisibility();
      }
    });

    el("masterSection").addEventListener("change", () => {
      state.masterSection = el("masterSection").value;
      updateMasterVisibility();
    });

    el("masterSort").addEventListener("change", renderMasterTable);
    el("masterSearch").addEventListener("input", renderMasterTable);
    el("refreshMasterBtn").addEventListener("click", () => {
      if (state.masterClass) loadMasterResult();
    });
    el("exportCsvBtn").addEventListener("click", exportMasterCsv);
    el("printMasterBtn").addEventListener("click", () => window.print());
    el("refreshAuditBtn").addEventListener("click", loadAuditLog);

    // Restore session if present
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (saved && saved.username && saved.password && saved.user) {
        state.username = saved.username;
        state.password = saved.password;
        state.user = saved.user;
        if (saved.subjectMeta) state.subjectMeta = saved.subjectMeta;
        enterApp();
      }
    } catch (_) {}
  }

  // ================= BOTTOM SHEET =================
  function openBottomSheet() {
    el("bottomSheetBackdrop").classList.remove("hidden");
  }

  function closeBottomSheet() {
    el("bottomSheetBackdrop").classList.add("hidden");
  }

  // ================= AUTH =================
  async function handleLoginSubmit(e) {
    e.preventDefault();
    const username = el("teacherSelect").value.trim();
    const password = el("passwordInput").value.trim();
    const errBox = el("loginError");
    errBox.classList.add("hidden");

    if (!username || !password) return;

    const btn = el("loginBtn");
    btn.disabled = true;
    btn.textContent = "Signing in...";

    try {
      const res = await apiPost({ action: "login", username, password });
      state.username = username;
      state.password = password;
      state.user = res.user;
      if (res.subjectMeta) state.subjectMeta = res.subjectMeta;

      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          username,
          password,
          user: res.user,
          subjectMeta: state.subjectMeta
        })
      );
      enterApp();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove("hidden");
    } finally {
      btn.disabled = false;
      btn.textContent = "Sign In to Portal";
    }
  }

  function logout() {
    if (!confirmDiscardDirty()) return;
    sessionStorage.removeItem(SESSION_KEY);
    state.user = null;
    state.username = "";
    state.password = "";
    state.entryClass = "";
    state.entrySection = "";
    state.entrySubject = "";
    state.entryStudents = [];
    state.masterClass = "";
    state.masterSection = "";
    state.masterData = null;
    state.reportClass = "";
    state.reportSection = "";
    state.reportRoster = [];
    state.reportCards = [];
    state.dirtyMap.clear();
    el("passwordInput").value = "";
    el("appView").classList.add("hidden");
    el("loginView").classList.remove("hidden");
  }

  function enterApp() {
    el("loginView").classList.add("hidden");
    el("appView").classList.remove("hidden");

    const u = state.user;
    const isAdmin = u.role === "ADMIN";
    const isCT = isClassTeacherUser(u);
    const hasReports = canAccessReports(u);
    const tagText = getShortTagName(u);

    el("userTagText").textContent = tagText;

    // Profile Detail Page
    el("profileFullName").textContent = u.name;
    el("profileSubjectLabel").textContent = u.subjectLabel || "Faculty";
    el("profileRoleBadge").textContent = isAdmin ? "ADMIN" : isCT ? "CLASS TEACHER" : "TEACHER";
    el("profileAvatarLg").textContent = (tagText.replace(/^(Mr|Ms|Mrs)\s+/i, "")[0] || "U").toUpperCase();
    el("profileIdVal").textContent = u.id;
    el("profileRoleVal").textContent = isAdmin
      ? "Administrator (Full Access)"
      : isCT
      ? "Class Teacher (Marks + Single Report Card)"
      : "Subject Teacher";
    el("profileClassesVal").textContent = (u.allowedClasses || []).map(c => `Class ${c}`).join(", ");
    el("profileSubjectsVal").textContent =
      isAdmin || (u.allowedSubjects || []).includes("ALL")
        ? "All Subjects"
        : (u.allowedSubjects || []).map(s => s.replace(/_/g, " ")).join(", ");

    // Bottom Sheet Menu Visibility
    el("sheetTabReports").classList.toggle("hidden", !hasReports);
    el("sheetTabMaster").classList.toggle("hidden", !isAdmin);
    el("sheetTabAudit").classList.toggle("hidden", !isAdmin);

    // Report Cards Mode (Single-only for Class Teachers, Single + Bulk for Admin & Mr Gaurav)
    el("bulkReportBtn").classList.toggle("hidden", !isAdmin);
    el("sheetReportsDesc").textContent = isAdmin
      ? "Single & bulk printable Pre-Board Report Cards"
      : "View & print single student Pre-Board Report Card";
    el("reportSubtitle").textContent = isAdmin
      ? "Select a Student for single preview, or click Load All (Bulk) to print the whole section."
      : "Select Class, Section, and a Student to view or print their official Pre-Board Report Card.";
    el("reportPromptDesc").textContent = isAdmin
      ? "Choose Class and Section above — then pick one student or click Load All (Bulk) for bulk printing."
      : "Choose Class, Section, and a Student above to preview and print their modern Pre-Board Report Card.";

    // Populate Marks Entry Class dropdown (empty default)
    const clsSel = el("entryClass");
    clsSel.innerHTML = '<option value="">-- Select Class --</option>';
    (u.allowedClasses || []).forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = `Class ${c}`;
      clsSel.appendChild(opt);
    });
    state.entryClass = "";
    state.entrySection = "";
    state.entrySubject = "";
    state.entryStudents = [];
    clsSel.value = "";
    resetEntrySectionsAndSubjects();
    updateEntryVisibility();

    // Populate Report Cards Class dropdown (empty default)
    const repClsSel = el("reportClass");
    repClsSel.innerHTML = '<option value="">-- Select Class --</option>';
    const reportClasses = isAdmin ? ["X", "XII"] : (u.allowedClasses || []);
    reportClasses.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = `Class ${c}`;
      repClsSel.appendChild(opt);
    });
    state.reportClass = "";
    state.reportSection = "";
    state.reportRoster = [];
    state.reportCards = [];
    repClsSel.value = "";
    resetReportFilters();
    clearReportCardsUI();

    // Reset Master filters
    state.masterClass = "";
    state.masterSection = "";
    state.masterData = null;
    el("masterClass").value = "";
    resetMasterSections();
    updateMasterVisibility();

    switchTab("entry");
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    if (tabName !== "profile") {
      state.lastWorkspaceTab = tabName;
    }

    document.querySelectorAll(".sheet-item").forEach(b => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach(p => {
      p.classList.toggle("hidden", p.id !== `tab-${tabName}`);
    });

    if (tabName === "audit") {
      loadAuditLog();
    }
  }

  // ================= MARKS ENTRY =================
  function resetEntrySectionsAndSubjects() {
    const secSel = el("entrySection");
    secSel.innerHTML = '<option value="">-- Select Section --</option>';
    secSel.value = "";
    secSel.disabled = true;

    const subjSel = el("entrySubject");
    subjSel.innerHTML = '<option value="">-- Select Subject --</option>';
    subjSel.value = "";
    subjSel.disabled = true;

    el("entrySearch").value = "";
    el("entrySearch").disabled = true;
    el("refreshEntryBtn").disabled = !state.entryClass;
  }

  function getAllowedSubjectsForClass(className) {
    const allKeys = Object.keys(state.subjectMeta[className] || {});
    if (state.user.role === "ADMIN" || state.user.allowedSubjects.includes("ALL")) {
      return allKeys;
    }
    return allKeys.filter(k => state.user.allowedSubjects.includes(k));
  }

  function populateSubjectDropdown() {
    const subjSel = el("entrySubject");
    subjSel.innerHTML = '<option value="">-- Select Subject --</option>';
    const list = getAllowedSubjectsForClass(state.entryClass);
    list.forEach(key => {
      const meta = state.subjectMeta[state.entryClass][key];
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = `${meta.label} (${meta.code}) — Max ${meta.max}`;
      subjSel.appendChild(opt);
    });
    subjSel.disabled = list.length === 0;
  }

  async function loadEntryStudents() {
    state.dirtyMap.clear();
    updateDirtyUI();
    el("refreshEntryBtn").disabled = true;

    try {
      const res = await apiPost({
        action: "getStudents",
        username: state.username,
        password: state.password,
        className: state.entryClass,
        section: "ALL"
      });
      state.entryStudents = res.students || [];

      const secSel = el("entrySection");
      secSel.innerHTML = '<option value="">-- Select Section --</option><option value="ALL">All Sections</option>';
      (res.sections || []).forEach(sec => {
        const opt = document.createElement("option");
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSel.appendChild(opt);
      });
      secSel.disabled = false;
      if (state.entrySection) secSel.value = state.entrySection;

      updateEntryVisibility();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("refreshEntryBtn").disabled = !state.entryClass;
    }
  }

  function updateEntryVisibility() {
    const ready = Boolean(state.entryClass && state.entrySection && state.entrySubject);
    el("entryEmptyPrompt").classList.toggle("hidden", ready);
    el("entryKpiRow").classList.toggle("hidden", !ready);
    el("entryTableCard").classList.toggle("hidden", !ready);
    el("entrySearch").disabled = !ready;

    if (ready) {
      renderEntryTable();
    } else {
      el("entryTableBody").innerHTML = "";
    }
  }

  function renderEntryTable() {
    if (!state.entryClass || !state.entrySection || !state.entrySubject) return;

    const tbody = el("entryTableBody");
    tbody.innerHTML = "";

    const subjKey = state.entrySubject;
    const meta = (state.subjectMeta[state.entryClass] || {})[subjKey] || { label: subjKey, max: 80 };
    el("entrySubjectTh").textContent = `${meta.label} (Max ${meta.max})`;
    el("kpiEntryMax").textContent = meta.max;

    const q = el("entrySearch").value.trim().toLowerCase();
    const filtered = state.entryStudents.filter(s => {
      if (state.entrySection !== "ALL" && s.section !== state.entrySection) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        String(s.regNo).toLowerCase().includes(q) ||
        String(s.rollNo).toLowerCase().includes(q)
      );
    });

    let filled = 0;
    filtered.forEach((stu, idx) => {
      const origVal = stu.marks[subjKey] ?? "";
      const curVal = state.dirtyMap.has(stu.regNo) ? state.dirtyMap.get(stu.regNo) : origVal;
      if (String(curVal).trim() !== "") filled++;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><span class="roll-pill">${stu.section}-${stu.rollNo}</span></td>
        <td><code>${stu.regNo}</code></td>
        <td>
          <div class="stu-name">${escapeHtml(stu.name)}</div>
          <div class="stu-father">S/D of ${escapeHtml(stu.fatherName)}</div>
        </td>
        <td>
          <input
            type="text"
            inputmode="decimal"
            class="mark-input ${state.dirtyMap.has(stu.regNo) ? "dirty" : ""}"
            data-reg="${stu.regNo}"
            data-orig="${escapeHtml(String(origVal))}"
            data-idx="${idx}"
            value="${escapeHtml(String(curVal))}"
            placeholder="0–${meta.max} / AB"
          />
        </td>
        <td class="text-center">
          <button type="button" class="ab-btn" data-ab-reg="${stu.regNo}">AB</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    el("kpiEntryTotal").textContent = filtered.length;
    el("kpiEntryFilled").textContent = filled;
    el("kpiEntryPending").textContent = Math.max(0, filtered.length - filled);

    tbody.querySelectorAll(".mark-input").forEach(inp => {
      inp.addEventListener("input", () => handleMarkChange(inp, meta.max));
      inp.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = tbody.querySelector(`.mark-input[data-idx="${Number(inp.dataset.idx) + 1}"]`);
          if (next) { next.focus(); next.select(); }
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          const prev = tbody.querySelector(`.mark-input[data-idx="${Number(inp.dataset.idx) - 1}"]`);
          if (prev) { prev.focus(); prev.select(); }
        }
      });
    });

    tbody.querySelectorAll(".ab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const reg = btn.dataset.abReg;
        const inp = tbody.querySelector(`.mark-input[data-reg="${reg}"]`);
        if (inp) {
          inp.value = "AB";
          handleMarkChange(inp, meta.max);
        }
      });
    });
  }

  function handleMarkChange(inp, maxMarks) {
    const reg = inp.dataset.reg;
    const orig = inp.dataset.orig;
    let raw = inp.value.trim();

    if (raw.toUpperCase() === "AB") {
      raw = "AB";
      inp.classList.remove("invalid");
    } else if (raw === "") {
      inp.classList.remove("invalid");
    } else {
      const n = Number(raw);
      if (isNaN(n) || n < 0 || n > maxMarks) {
        inp.classList.add("invalid");
      } else {
        inp.classList.remove("invalid");
      }
    }

    if (String(raw) !== String(orig)) {
      state.dirtyMap.set(reg, raw);
      inp.classList.add("dirty");
    } else {
      state.dirtyMap.delete(reg);
      inp.classList.remove("dirty");
    }
    updateDirtyUI();
  }

  function updateDirtyUI() {
    const count = state.dirtyMap.size;
    el("saveMarksBtn").disabled = count === 0;
    el("dirtyBadge").textContent = count;
    el("dirtyBadge").classList.toggle("hidden", count === 0);
    el("stickySaveBar").classList.toggle("hidden", count === 0);
    el("stickySaveText").textContent = `${count} unsaved mark${count === 1 ? "" : "s"}`;
  }

  function confirmDiscardDirty() {
    if (state.dirtyMap.size === 0) return true;
    return window.confirm(`You have ${state.dirtyMap.size} unsaved change(s). Discard them?`);
  }

  async function saveMarks() {
    if (state.dirtyMap.size === 0) return;

    const invalid = document.querySelector(".mark-input.invalid");
    if (invalid) {
      invalid.focus();
      showToast("Fix highlighted invalid marks before saving.", "error");
      return;
    }

    const updates = [];
    state.dirtyMap.forEach((marks, regNo) => updates.push({ regNo, marks }));

    el("saveMarksBtn").disabled = true;
    el("stickySaveBtn").disabled = true;

    try {
      const res = await apiPost({
        action: "saveMarks",
        username: state.username,
        password: state.password,
        className: state.entryClass,
        subject: state.entrySubject,
        updates
      });

      updates.forEach(u => {
        const stu = state.entryStudents.find(s => s.regNo === u.regNo);
        if (stu) stu.marks[state.entrySubject] = u.marks;
      });
      state.dirtyMap.clear();
      state.masterData = null;
      updateDirtyUI();
      renderEntryTable();
      showToast(res.message || "Marks saved to Google Sheet!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("stickySaveBtn").disabled = false;
      updateDirtyUI();
    }
  }

  // ================= REPORT CARDS =================
  function resetReportFilters() {
    const secSel = el("reportSection");
    secSel.innerHTML = '<option value="">-- Select Section --</option>';
    secSel.value = "";
    secSel.disabled = true;

    const stuSel = el("reportStudent");
    stuSel.innerHTML = '<option value="">-- Select Student --</option>';
    stuSel.value = "";
    stuSel.disabled = true;

    updateBulkBtnState();
  }

  function updateBulkBtnState() {
    const isAdmin = state.user && state.user.role === "ADMIN";
    el("bulkReportBtn").disabled = !(isAdmin && state.reportClass && state.reportSection);
  }

  function clearReportCardsUI() {
    el("reportCardContainer").innerHTML = "";
    el("reportCardContainer").classList.add("hidden");
    el("reportEmptyPrompt").classList.remove("hidden");
    el("printReportBtn").disabled = true;
  }

  async function loadReportRoster() {
    el("reportLoader").classList.remove("hidden");
    try {
      const res = await apiPost({
        action: "getReportCardRoster",
        username: state.username,
        password: state.password,
        className: state.reportClass
      });
      state.reportRoster = res.roster || [];

      const isAdmin = state.user && state.user.role === "ADMIN";
      const secSel = el("reportSection");
      secSel.innerHTML = isAdmin
        ? '<option value="">-- Select Section --</option><option value="ALL">All Sections</option>'
        : '<option value="">-- Select Section --</option>';

      (res.sections || []).forEach(sec => {
        const opt = document.createElement("option");
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSel.appendChild(opt);
      });
      secSel.disabled = false;
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("reportLoader").classList.add("hidden");
    }
  }

  function populateReportStudentDropdown() {
    const stuSel = el("reportStudent");
    stuSel.innerHTML = '<option value="">-- Select Student --</option>';

    if (!state.reportSection) {
      stuSel.disabled = true;
      return;
    }

    const list = state.reportRoster.filter(
      s => state.reportSection === "ALL" || s.section === state.reportSection
    );
    list.forEach(s => {
      const opt = document.createElement("option");
      opt.value = s.regNo;
      opt.textContent = `${s.section}-${s.rollNo} | ${s.name} (${s.regNo})`;
      stuSel.appendChild(opt);
    });
    stuSel.disabled = list.length === 0;
  }

  async function loadSingleReportCard(regNo) {
    el("reportEmptyPrompt").classList.add("hidden");
    el("reportCardContainer").classList.add("hidden");
    el("reportLoader").classList.remove("hidden");
    el("printReportBtn").disabled = true;

    try {
      const res = await apiPost({
        action: "getSingleReportCard",
        username: state.username,
        password: state.password,
        className: state.reportClass,
        regNo: regNo
      });
      state.reportCards = res.students || [];
      renderReportCards(res.className, res.subjects || [], state.reportCards);
    } catch (err) {
      showToast(err.message, "error");
      clearReportCardsUI();
    } finally {
      el("reportLoader").classList.add("hidden");
    }
  }

  async function loadBulkReportCards() {
    if (!state.reportClass || !state.reportSection) return;
    el("reportStudent").value = "";
    state.reportSelectedReg = "";
    el("reportEmptyPrompt").classList.add("hidden");
    el("reportCardContainer").classList.add("hidden");
    el("reportLoader").classList.remove("hidden");
    el("printReportBtn").disabled = true;

    try {
      const res = await apiPost({
        action: "getBulkReportCards",
        username: state.username,
        password: state.password,
        className: state.reportClass,
        section: state.reportSection
      });
      state.reportCards = res.students || [];
      renderReportCards(res.className, res.subjects || [], state.reportCards);
      showToast(`Loaded ${state.reportCards.length} Report Cards for bulk print.`, "success");
    } catch (err) {
      showToast(err.message, "error");
      clearReportCardsUI();
    } finally {
      el("reportLoader").classList.add("hidden");
    }
  }

  function getGradeInfo(pct) {
    if (pct === null || isNaN(pct)) return { grade: "—", cls: "g-avg" };
    if (pct >= 91) return { grade: "A1", cls: "g-top" };
    if (pct >= 81) return { grade: "A2", cls: "g-top" };
    if (pct >= 71) return { grade: "B1", cls: "g-mid" };
    if (pct >= 61) return { grade: "B2", cls: "g-mid" };
    if (pct >= 51) return { grade: "C1", cls: "g-avg" };
    if (pct >= 41) return { grade: "C2", cls: "g-avg" };
    if (pct >= 33) return { grade: "D", cls: "g-avg" };
    return { grade: "E", cls: "g-low" };
  }

  function getRemark(pct) {
    if (pct === null || isNaN(pct)) return "Result Pending";
    if (pct >= 90) return "Outstanding. Keep it up!";
    if (pct >= 80) return "Excellent Performance";
    if (pct >= 70) return "Very Good";
    if (pct >= 60) return "Good";
    if (pct >= 50) return "Fair — Can Score Higher";
    if (pct >= 40) return "Average — More Practice Needed";
    if (pct >= 33) return "Needs Improvement";
    return "Unsatisfactory — Focus Required Before Board Exams";
  }

  function computeBestOfFive(subjectKeys, marks, clsMeta) {
    const entered = [];
    subjectKeys.forEach((key, idx) => {
      const raw = marks[key];
      if (raw === "" || raw === null || raw === undefined) return;
      const str = String(raw).trim();
      if (!str) return;
      const max = (clsMeta[key] && clsMeta[key].max) || 80;
      const isAb = str.toUpperCase() === "AB";
      const num = isAb ? 0 : Number(str);
      if (!isAb && isNaN(num)) return;
      entered.push({
        key,
        max,
        isAb,
        num,
        pct: isAb ? -1 : (num / max) * 100,
        origIdx: idx
      });
    });

    if (entered.length === 0) {
      return { anyEntered: false, total: 0, max: 0, pct: null, topSet: new Set(), enteredCount: 0 };
    }

    const ranked = entered.slice().sort((a, b) => {
      if (b.pct !== a.pct) return b.pct - a.pct;
      if (b.num !== a.num) return b.num - a.num;
      return a.origIdx - b.origIdx;
    });

    const topFive = ranked.slice(0, 5);
    const topSet = new Set(topFive.map(item => item.key));
    const total = topFive.reduce((sum, item) => sum + item.num, 0);
    const max = topFive.reduce((sum, item) => sum + item.max, 0);
    const pct = max > 0 ? (total / max) * 100 : null;

    return { anyEntered: true, total, max, pct, topSet, enteredCount: entered.length };
  }

  function renderReportCards(className, subjectKeys, students) {
    const container = el("reportCardContainer");
    if (!students || students.length === 0) {
      clearReportCardsUI();
      return;
    }

    const clsMeta = state.subjectMeta[className] || {};

    container.innerHTML = students
      .map(stu => {
        const best = computeBestOfFive(subjectKeys, stu.marks, clsMeta);
        const isBestOfFiveApplied = className === "X" && best.enteredCount > 5;

        // Class XII: show at most 5 subjects (top 5 by marks if >5 entered; entered subjects if 1-5; first 5 if none entered)
        // Class X: show all 6 subjects, calculate totals/grades on Best of 5
        let activeSubjects = subjectKeys;
        if (className === "XII") {
          if (best.anyEntered) {
            activeSubjects = subjectKeys.filter(k => best.topSet.has(k));
          } else {
            activeSubjects = subjectKeys.slice(0, 5);
          }
        }

        const rowsHtml = activeSubjects
          .map((key, idx) => {
            const meta = clsMeta[key] || { label: key.replace(/_/g, " "), code: "—", max: 80 };
            const rawVal = stu.marks[key];
            const isEmpty = rawVal === "" || rawVal === null || rawVal === undefined;
            const isAb = String(rawVal).trim().toUpperCase() === "AB";
            const isExcludedAdditional = isBestOfFiveApplied && !best.topSet.has(key);

            let markDisplay = "—";
            let gradeBadge = '<span class="grade-pill g-avg">—</span>';
            let statusText = "Pending";

            if (isAb) {
              markDisplay = "AB";
              gradeBadge = '<span class="grade-pill g-low">AB</span>';
              statusText = isExcludedAdditional ? "Additional" : "Absent";
            } else if (!isEmpty && !isNaN(Number(rawVal))) {
              const num = Number(rawVal);
              const subPct = (num / meta.max) * 100;
              const g = getGradeInfo(subPct);
              markDisplay = String(num);
              gradeBadge = `<span class="grade-pill ${g.cls}">${g.grade}</span>`;
              statusText = isExcludedAdditional ? "Additional" : subPct >= 33 ? "Pass" : "Focus";
            }

            return `
              <tr class="${isExcludedAdditional ? "rc-row-additional" : ""}">
                <td>${idx + 1}</td>
                <td>${escapeHtml(meta.label)}</td>
                <td>${escapeHtml(meta.code)}</td>
                <td>${meta.max}</td>
                <td><strong>${markDisplay}</strong></td>
                <td>${gradeBadge}</td>
                <td>${statusText}</td>
              </tr>
            `;
          })
          .join("");

        const anyEntered = best.anyEntered;
        const calcTotal = best.total;
        const calcMax = best.max;
        const pctNum = best.pct;
        const overallGrade = getGradeInfo(pctNum);
        const remark = getRemark(pctNum);
        const posDisplay = stu.position ? `#${stu.position}` : "—";
        const totalLabel = isBestOfFiveApplied ? "Grand Total (Best of 5)" : "Grand Total";
        const pctLabel = isBestOfFiveApplied ? "Percentage (Best of 5)" : "Percentage";

        return `
          <article class="rc-sheet">
            <div class="rc-top-accent"></div>
            <div class="rc-inner">
              <div class="rc-header">
                <img src="assets/vihan.png" alt="Vihan Vidyapeeth" class="rc-logo" />
                <div class="rc-school-block">
                  <div class="rc-affil">Affiliated to CBSE, New Delhi • Affiliation No. 2134827</div>
                  <div class="rc-school-name">Vihan Vidyapeeth</div>
                  <div class="rc-school-addr">Pakari, Vaina, Sagarpali, Ballia (U.P.)</div>
                  <div class="rc-exam-badge">Pre-Board Examination Report Card • 2026–27</div>
                </div>
                <img src="assets/cbsc.png" alt="CBSE" class="rc-logo rc-logo-right" />
              </div>

              <div class="rc-profile-grid">
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Student's Name</span>
                  <span class="rc-pf-val">${escapeHtml(stu.name)}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Father's Name</span>
                  <span class="rc-pf-val">${escapeHtml(stu.fatherName)}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Mother's Name</span>
                  <span class="rc-pf-val">${escapeHtml(stu.motherName || "—")}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Date of Birth</span>
                  <span class="rc-pf-val">${escapeHtml(stu.dob || "—")}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Class</span>
                  <span class="rc-pf-val">Class ${escapeHtml(className)}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Section</span>
                  <span class="rc-pf-val">Section ${escapeHtml(stu.section)}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Roll Number</span>
                  <span class="rc-pf-val">${escapeHtml(String(stu.rollNo))}</span>
                </div>
                <div class="rc-pf-item">
                  <span class="rc-pf-label">Registration No.</span>
                  <span class="rc-pf-val">${escapeHtml(stu.regNo)}</span>
                </div>
              </div>

              <div class="rc-table-wrap">
                <table class="rc-table">
                  <thead>
                    <tr>
                      <th style="width: 48px;">S.No.</th>
                      <th>Subject</th>
                      <th style="width: 72px;">Code</th>
                      <th style="width: 90px;">Max Marks</th>
                      <th style="width: 105px;">Obtained</th>
                      <th style="width: 78px;">Grade</th>
                      <th style="width: 82px;">Status</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                  <tfoot>
                    <tr>
                      <td></td>
                      <td>${totalLabel}</td>
                      <td>—</td>
                      <td>${anyEntered ? calcMax : "—"}</td>
                      <td>${anyEntered ? calcTotal : "—"}</td>
                      <td><span class="grade-pill ${overallGrade.cls}">${overallGrade.grade}</span></td>
                      <td>${pctNum === null ? "—" : pctNum >= 33 ? "PASS" : "FOCUS"}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div class="rc-summary-strip">
                <div class="rc-stat-box">
                  <span>${totalLabel}</span>
                  <strong>${anyEntered ? `${calcTotal} / ${calcMax}` : "—"}</strong>
                </div>
                <div class="rc-stat-box accent">
                  <span>${pctLabel}</span>
                  <strong>${pctNum !== null ? `${pctNum.toFixed(2)}%` : "—"}</strong>
                </div>
                <div class="rc-stat-box">
                  <span>Overall Grade</span>
                  <strong>${overallGrade.grade}</strong>
                </div>
                <div class="rc-stat-box">
                  <span>Section Position</span>
                  <strong>${posDisplay}</strong>
                </div>
              </div>

              <div class="rc-remark-box">
                <div><strong>Teacher's Remark:</strong> ${escapeHtml(remark)}</div>
                <div><strong>Exam Dates:</strong> 07 Dec – 12 Dec 2026</div>
              </div>

              <div class="rc-signatures">
                <div class="rc-sign-col">
                  <div class="rc-sign-spacer"></div>
                  <div class="rc-sign-line"></div>
                  <div class="rc-sign-label">Class Teacher's Sign</div>
                </div>
                <div class="rc-sign-col">
                  <div class="rc-sign-spacer"></div>
                  <div class="rc-sign-line"></div>
                  <div class="rc-sign-label">Parent's Sign</div>
                </div>
                <div class="rc-sign-col">
                  <img src="assets/signature.png" alt="Principal Signature" class="rc-sign-img" />
                  <div class="rc-sign-line"></div>
                  <div class="rc-sign-label">Principal's Sign</div>
                </div>
              </div>
              <div class="rc-card-footer">
                Generated via Vihan Vidyapeeth Portal • Powered by <span>Vyut Notes</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    el("reportEmptyPrompt").classList.add("hidden");
    container.classList.remove("hidden");
    el("printReportBtn").disabled = false;
  }

  // ================= ADMIN MASTER RESULT =================
  function resetMasterSections() {
    const secSel = el("masterSection");
    secSel.innerHTML = '<option value="">-- Select Section --</option>';
    secSel.value = "";
    secSel.disabled = true;
    el("masterSort").disabled = true;
    el("masterSearch").value = "";
    el("masterSearch").disabled = true;
    el("refreshMasterBtn").disabled = !state.masterClass;
    el("exportCsvBtn").disabled = true;
    el("printMasterBtn").disabled = true;
  }

  async function loadMasterResult() {
    el("refreshMasterBtn").disabled = true;
    try {
      const res = await apiPost({
        action: "getMasterResult",
        username: state.username,
        password: state.password,
        className: state.masterClass,
        section: "ALL"
      });
      state.masterData = res;

      const secSel = el("masterSection");
      secSel.innerHTML = '<option value="">-- Select Section --</option><option value="ALL">All Sections</option>';
      (res.sections || []).forEach(sec => {
        const opt = document.createElement("option");
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSel.appendChild(opt);
      });
      secSel.disabled = false;
      if (state.masterSection) secSel.value = state.masterSection;

      updateMasterVisibility();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("refreshMasterBtn").disabled = !state.masterClass;
    }
  }

  function updateMasterVisibility() {
    const ready = Boolean(state.masterClass && state.masterSection && state.masterData);
    el("masterEmptyPrompt").classList.toggle("hidden", ready);
    el("masterKpiRow").classList.toggle("hidden", !ready);
    el("masterProgressCard").classList.toggle("hidden", !ready);
    el("masterTableCard").classList.toggle("hidden", !ready);
    el("masterSort").disabled = !ready;
    el("masterSearch").disabled = !ready;
    el("exportCsvBtn").disabled = !ready;
    el("printMasterBtn").disabled = !ready;

    if (ready) {
      renderMasterTable();
    } else {
      el("masterTableBody").innerHTML = "";
    }
  }

  function renderMasterTable() {
    const data = state.masterData;
    if (!data || !state.masterClass || !state.masterSection) return;

    const subjects = data.subjects || [];
    const clsMeta = state.subjectMeta[state.masterClass] || {};
    el("printMasterTitle").textContent =
      `PRE-BOARD EXAMINATION 2026–27 — CLASS ${state.masterClass} ${
        state.masterSection === "ALL" ? "(ALL SECTIONS)" : `(SECTION ${state.masterSection})`
      } MASTER RESULT`;

    const q = el("masterSearch").value.trim().toLowerCase();
    let rows = (data.students || []).filter(s => {
      if (state.masterSection !== "ALL" && s.section !== state.masterSection) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        String(s.regNo).toLowerCase().includes(q) ||
        String(s.rollNo).toLowerCase().includes(q)
      );
    });

    const sortBy = el("masterSort").value;
    rows = [...rows].sort((a, b) => {
      if (sortBy === "pct_desc") return (Number(b.percentage) || -1) - (Number(a.percentage) || -1);
      if (sortBy === "pct_asc") return (Number(a.percentage) || 999) - (Number(b.percentage) || 999);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return a.section.localeCompare(b.section) || Number(a.rollNo) - Number(b.rollNo);
    });

    const pcts = rows.map(r => Number(r.percentage)).filter(v => !isNaN(v) && v > 0);
    el("kpiMasterTotal").textContent = rows.length;
    el("kpiMasterStarted").textContent = pcts.length;
    el("kpiMasterAvg").textContent = pcts.length
      ? `${(pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1)}%`
      : "—";
    el("kpiMasterTop").textContent = pcts.length ? `${Math.max(...pcts).toFixed(1)}%` : "—";

    const progGrid = el("subjectProgressGrid");
    progGrid.innerHTML = "";
    subjects.forEach(subj => {
      const done = rows.filter(r => String(r.marks[subj] ?? "").trim() !== "").length;
      const pct = rows.length ? Math.round((done / rows.length) * 100) : 0;
      const label = (clsMeta[subj] && clsMeta[subj].label) || subj.replace(/_/g, " ");
      const div = document.createElement("div");
      div.className = "prog-item";
      div.innerHTML = `
        <div class="prog-head"><span>${escapeHtml(label)}</span><span>${done}/${rows.length}</span></div>
        <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>
      `;
      progGrid.appendChild(div);
    });

    const thead = el("masterTableHead");
    thead.innerHTML = `
      <tr>
        <th>Sec-Roll</th>
        <th>Reg. No.</th>
        <th>Student Name</th>
        ${subjects
          .map(s => `<th class="text-center">${escapeHtml((clsMeta[s] && clsMeta[s].label) || s)}</th>`)
          .join("")}
        <th class="text-center">Total</th>
        <th class="text-center">%</th>
      </tr>
    `;

    const tbody = el("masterTableBody");
    tbody.innerHTML = rows
      .map(stu => {
        const pctNum = Number(stu.percentage);
        let pctHtml = "—";
        if (stu.percentage !== "" && !isNaN(pctNum)) {
          const cls = pctNum >= 75 ? "pct-high" : pctNum >= 40 ? "pct-mid" : "pct-low";
          pctHtml = `<span class="pct-pill ${cls}">${pctNum.toFixed(1)}%</span>`;
        }
        return `
          <tr>
            <td><span class="roll-pill">${stu.section}-${stu.rollNo}</span></td>
            <td><code>${stu.regNo}</code></td>
            <td><strong>${escapeHtml(stu.name)}</strong></td>
            ${subjects
              .map(s => `<td class="text-center">${stu.marks[s] === "" ? "—" : escapeHtml(String(stu.marks[s]))}</td>`)
              .join("")}
            <td class="text-center"><strong>${stu.total === "" ? "—" : `${stu.total}/${stu.maxMarks}`}</strong></td>
            <td class="text-center">${pctHtml}</td>
          </tr>
        `;
      })
      .join("");
  }

  function exportMasterCsv() {
    if (!state.masterData || !state.masterClass || !state.masterSection) return;
    const subjects = state.masterData.subjects || [];
    const rows = (state.masterData.students || []).filter(
      s => state.masterSection === "ALL" || s.section === state.masterSection
    );
    const header = ["Reg_No", "Section", "Roll_No", "Student_Name", "Father_Name", ...subjects, "Total", "Max_Marks", "Percentage"];
    const lines = [header.join(",")];
    rows.forEach(s => {
      const vals = [
        s.regNo,
        s.section,
        s.rollNo,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.fatherName.replace(/"/g, '""')}"`,
        ...subjects.map(k => s.marks[k] ?? ""),
        s.total ?? "",
        s.maxMarks ?? "",
        s.percentage ?? ""
      ];
      lines.push(vals.join(","));
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Vihan_PreBoard_2026_Class_${state.masterClass}_${state.masterSection}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ================= AUDIT LOG =================
  async function loadAuditLog() {
    el("auditLoader").classList.remove("hidden");
    el("auditTableBody").innerHTML = "";
    try {
      const res = await apiPost({
        action: "getAuditLog",
        username: state.username,
        password: state.password
      });
      const logs = res.logs || [];
      if (logs.length === 0) {
        el("auditTableBody").innerHTML = '<tr><td colspan="7" class="text-center muted">No marks submitted yet.</td></tr>';
      } else {
        el("auditTableBody").innerHTML = logs
          .map(
            l => `
            <tr>
              <td>${escapeHtml(l.timestamp)}</td>
              <td><strong>${escapeHtml(l.teacher)}</strong></td>
              <td>${escapeHtml(l.role)}</td>
              <td>Class ${escapeHtml(l.className)}</td>
              <td>${escapeHtml(l.section)}</td>
              <td>${escapeHtml(l.subject.replace(/_/g, " "))}</td>
              <td><strong>${escapeHtml(String(l.count))}</strong></td>
            </tr>
          `
          )
          .join("");
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("auditLoader").classList.add("hidden");
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
