(() => {
  const CFG = window.PORTAL_CONFIG;
  const SESSION_KEY = "vihan_preboard_session_v1";

  const state = {
    username: "",
    password: "",
    user: null,
    subjectMeta: CFG.SUBJECT_META,
    entryStudents: [],
    entryClass: "X",
    entrySection: "ALL",
    entrySubject: "",
    dirtyMap: new Map(), // regNo -> newValue
    masterData: null,
    masterClass: "X",
    masterSection: "ALL"
  };

  // DOM Elements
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

  // ================= INIT =================
  function init() {
    // Populate teacher dropdown
    const sel = el("teacherSelect");
    CFG.TEACHER_DIRECTORY.forEach(t => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = `${t.label} (${t.tag})`;
      sel.appendChild(opt);
    });

    if (!isConfigured()) {
      el("configWarning").classList.remove("hidden");
    }

    // Bind Login Events
    el("togglePwdBtn").addEventListener("click", () => {
      const inp = el("passwordInput");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      el("togglePwdBtn").textContent = show ? "Hide" : "Show";
    });

    el("loginForm").addEventListener("submit", handleLoginSubmit);
    el("logoutBtn").addEventListener("click", logout);

    // Tab switching
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Entry Controls
    el("entryClass").addEventListener("change", () => {
      if (!confirmDiscardDirty()) {
        el("entryClass").value = state.entryClass;
        return;
      }
      state.entryClass = el("entryClass").value;
      state.entrySection = "ALL";
      populateSubjectDropdown();
      loadEntryStudents();
    });

    el("entrySection").addEventListener("change", () => {
      state.entrySection = el("entrySection").value;
      renderEntryTable();
    });

    el("entrySubject").addEventListener("change", () => {
      if (!confirmDiscardDirty()) {
        el("entrySubject").value = state.entrySubject;
        return;
      }
      state.entrySubject = el("entrySubject").value;
      renderEntryTable();
    });

    el("entrySearch").addEventListener("input", renderEntryTable);
    el("refreshEntryBtn").addEventListener("click", () => {
      if (confirmDiscardDirty()) loadEntryStudents();
    });
    el("saveMarksBtn").addEventListener("click", saveMarks);
    el("stickySaveBtn").addEventListener("click", saveMarks);

    // Master Controls
    el("masterClass").addEventListener("change", () => {
      state.masterClass = el("masterClass").value;
      state.masterSection = "ALL";
      loadMasterResult();
    });
    el("masterSection").addEventListener("change", () => {
      state.masterSection = el("masterSection").value;
      renderMasterTable();
    });
    el("masterSort").addEventListener("change", renderMasterTable);
    el("masterSearch").addEventListener("input", renderMasterTable);
    el("refreshMasterBtn").addEventListener("click", loadMasterResult);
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
    state.dirtyMap.clear();
    el("passwordInput").value = "";
    el("appView").classList.add("hidden");
    el("loginView").classList.remove("hidden");
  }

  function enterApp() {
    el("loginView").classList.add("hidden");
    el("appView").classList.remove("hidden");

    const u = state.user;
    el("userNameDisplay").textContent = u.name;
    el("userRoleDisplay").textContent =
      u.role === "ADMIN" ? `ADMIN • ${u.subjectLabel}` : u.subjectLabel;
    el("userAvatar").textContent = (u.name.replace(/^(Mr|Ms|Mrs)\s+/i, "")[0] || "U").toUpperCase();

    const isAdmin = u.role === "ADMIN";
    el("masterTabBtn").classList.toggle("hidden", !isAdmin);
    el("auditTabBtn").classList.toggle("hidden", !isAdmin);

    // Populate Allowed Classes
    const clsSel = el("entryClass");
    clsSel.innerHTML = "";
    u.allowedClasses.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = `Class ${c}`;
      clsSel.appendChild(opt);
    });
    state.entryClass = u.allowedClasses[0] || "X";
    clsSel.value = state.entryClass;

    populateSubjectDropdown();
    switchTab("entry");
    loadEntryStudents();
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach(b => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach(p => {
      p.classList.toggle("hidden", p.id !== `tab-${tabName}`);
    });
    if (tabName === "master" && !state.masterData) {
      loadMasterResult();
    }
    if (tabName === "audit") {
      loadAuditLog();
    }
  }

  // ================= MARKS ENTRY =================
  function getAllowedSubjectsForClass(className) {
    const allKeys = Object.keys(state.subjectMeta[className] || {});
    if (state.user.role === "ADMIN" || state.user.allowedSubjects.includes("ALL")) {
      return allKeys;
    }
    return allKeys.filter(k => state.user.allowedSubjects.includes(k));
  }

  function populateSubjectDropdown() {
    const subjSel = el("entrySubject");
    subjSel.innerHTML = "";
    const list = getAllowedSubjectsForClass(state.entryClass);
    list.forEach(key => {
      const meta = state.subjectMeta[state.entryClass][key];
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = `${meta.label} (${meta.code}) — Max ${meta.max}`;
      subjSel.appendChild(opt);
    });
    state.entrySubject = list[0] || "";
    subjSel.value = state.entrySubject;
  }

  async function loadEntryStudents() {
    state.dirtyMap.clear();
    updateDirtyUI();
    el("entryLoader").classList.remove("hidden");
    el("entryTableBody").innerHTML = "";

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
      secSel.innerHTML = '<option value="ALL">All Sections</option>';
      (res.sections || []).forEach(sec => {
        const opt = document.createElement("option");
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSel.appendChild(opt);
      });
      secSel.value = state.entrySection;

      renderEntryTable();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("entryLoader").classList.add("hidden");
    }
  }

  function renderEntryTable() {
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

    // Attach input listeners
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

      // Sync local state
      updates.forEach(u => {
        const stu = state.entryStudents.find(s => s.regNo === u.regNo);
        if (stu) stu.marks[state.entrySubject] = u.marks;
      });
      state.dirtyMap.clear();
      state.masterData = null; // invalidate master cache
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

  // ================= ADMIN MASTER RESULT =================
  async function loadMasterResult() {
    el("masterLoader").classList.remove("hidden");
    el("masterTableBody").innerHTML = "";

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
      secSel.innerHTML = '<option value="ALL">All Sections</option>';
      (res.sections || []).forEach(sec => {
        const opt = document.createElement("option");
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSel.appendChild(opt);
      });
      secSel.value = state.masterSection;

      renderMasterTable();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      el("masterLoader").classList.add("hidden");
    }
  }

  function renderMasterTable() {
    const data = state.masterData;
    if (!data) return;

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

    // KPIs
    const pcts = rows.map(r => Number(r.percentage)).filter(v => !isNaN(v) && v > 0);
    el("kpiMasterTotal").textContent = rows.length;
    el("kpiMasterStarted").textContent = pcts.length;
    el("kpiMasterAvg").textContent = pcts.length
      ? `${(pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1)}%`
      : "—";
    el("kpiMasterTop").textContent = pcts.length ? `${Math.max(...pcts).toFixed(1)}%` : "—";

    // Progress Bars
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

    // Table Header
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

    // Table Body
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
    if (!state.masterData) return;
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
