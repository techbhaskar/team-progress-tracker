(() => {
  const STORAGE_KEY = "team_progress_tracker_v3";
  const THEME_KEY = "team_pulse_theme";
  const STATUSES = ["To Do", "In Progress", "In Review", "Done"];

  // ---- Theme Toggle (Dark / Light) ----
  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);
    const sun = document.getElementById("iconSun");
    const moon = document.getElementById("iconMoon");
    if (sun && moon) {
      sun.classList.toggle("hidden", resolved !== "dark");
      moon.classList.toggle("hidden", resolved === "dark");
    }
    try {
      localStorage.setItem(THEME_KEY, resolved);
    } catch (_) {}
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_) {}
    if (!saved) {
      saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    applyTheme(saved);
  }

  // ---- Date Helpers (always local timezone) ----
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function addDaysISO(baseIso, days) {
    const [y, m, d] = baseIso.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getAvatarStyle(name) {
    const palettes = [
      ["#eef2ff", "#4338ca"],
      ["#ecfeff", "#0e7490"],
      ["#f0fdf4", "#15803d"],
      ["#fef3c7", "#b45309"],
      ["#fce7f3", "#be185d"],
      ["#f3e8ff", "#7e22ce"],
    ];
    let hash = 0;
    const str = String(name || "");
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    const [bg, fg] = palettes[hash % palettes.length];
    return `background:${bg};color:${fg};`;
  }

  function statusClass(status) {
    switch (status) {
      case "In Progress": return "status-progress";
      case "In Review": return "status-review";
      case "Done": return "status-done";
      default: return "status-todo";
    }
  }

  function daysOverdue(endDateIso) {
    if (!endDateIso) return 0;
    const [y1, m1, d1] = endDateIso.split("-").map(Number);
    const [y2, m2, d2] = getTodayISO().split("-").map(Number);
    const diffMs = new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1);
    return Math.max(0, Math.round(diffMs / 86400000));
  }

  function isOverdue(subtask) {
    if (!subtask.endDate || subtask.status === "Done") return false;
    return subtask.endDate < getTodayISO();
  }

  // ---- Display Project if present, otherwise Role ----
  function getMemberProjectOrRole(member) {
    if (!member) return "Unassigned";
    const proj = String(member.project || "").trim();
    if (proj) return proj;
    const role = String(member.role || "").trim();
    if (role) return role;
    return String(member.pod || "Unassigned").trim() || "Unassigned";
  }

  // ---- Default 13-Member Roster ----
  function defaultMembers() {
    return [
      { id: "m4", name: "Shiva Prasad", location: "Offshore", role: "Full stack Engineer", project: "FleetNet" },
      { id: "m5", name: "Anil Kumar Bhima", location: "Offshore", role: "Full stack Engineer", project: "FleetNet" },
      { id: "m6", name: "Eaknadh Annamraju", location: "Offshore", role: "Full stack Engineer", project: "PCMS" },
      { id: "m7", name: "Eswar Malisetty", location: "Offshore", role: "Full stack Engineer", project: "PCMS" },
      { id: "m8", name: "Mamatha Kothakota", location: "Offshore", role: "Full stack Engineer", project: "Onsite Pricing" },
      { id: "m9", name: "SaiChandu Aleti", location: "Offshore", role: "Full stack Engineer", project: "Onsite Pricing" },
      { id: "m10", name: "Sidhartha Allala", location: "Offshore", role: "Full stack Engineer", project: "FleetNet" },
      { id: "m11", name: "Nitin Dey", location: "Offshore", role: "Full stack Engineer", project: "Consumer eRental" },
      { id: "m12", name: "Shivasai Kandula", location: "Offshore", role: "Full stack Engineer", project: "Onsite Pricing" },
      { id: "m13", name: "Praneeth Maramreddy", location: "Offshore", role: "Full stack Engineer", project: "FleetNet" },
      { id: "m14", name: "Rishith Appala", location: "Offshore", role: "Full stack Engineer", project: "FleetNet" },
      { id: "m15", name: "Surya Saketh", location: "Offshore", role: "Full stack Engineer", project: "Intern" },
      { id: "m16", name: "Varsha Nimmakayala", location: "Offshore", role: "Full stack Engineer", project: "Internal Project" },
    ];
  }

  function createSampleTasks(members) {
    const today = getTodayISO();
    const yesterday = addDaysISO(today, -1);
    const tomorrow = addDaysISO(today, 1);
    const in2Days = addDaysISO(today, 2);
    const pick = (idx) => (members[idx] ? members[idx].id : members[0].id);

    return [
      {
        id: uid("task"),
        memberId: pick(0),
        entryDate: today,
        taskName: "Auth Service v2 Migration",
        subtasks: [
          { id: uid("sub"), name: "Token rotation endpoint", startDate: yesterday, endDate: today, status: "In Review", remarks: "PR #412 ready for review" },
          { id: uid("sub"), name: "Unit tests for expired sessions", startDate: today, endDate: tomorrow, status: "In Progress", remarks: "" },
        ],
      },
      {
        id: uid("task"),
        memberId: pick(1),
        entryDate: today,
        taskName: "Order Checkout API",
        subtasks: [
          { id: uid("sub"), name: "Idempotency key middleware", startDate: yesterday, endDate: yesterday, status: "In Progress", remarks: "Waiting on Redis staging config" },
          { id: uid("sub"), name: "Webhook retry queue", startDate: today, endDate: in2Days, status: "To Do", remarks: "" },
        ],
      },
      {
        id: uid("task"),
        memberId: pick(5),
        entryDate: today,
        taskName: "CI/CD Pipeline Optimization",
        subtasks: [
          { id: uid("sub"), name: "Cache Docker layers in build", startDate: yesterday, endDate: today, status: "Done", remarks: "Build time cut from 12m to 4m" },
        ],
      },
      {
        id: uid("task"),
        memberId: pick(10),
        entryDate: today,
        taskName: "Dashboard Performance Fix",
        subtasks: [
          { id: uid("sub"), name: "Virtualize 10k row table", startDate: today, endDate: tomorrow, status: "In Progress", remarks: "Testing with staging dataset" },
          { id: uid("sub"), name: "Remove duplicate API calls", startDate: yesterday, endDate: today, status: "In Review", remarks: "" },
        ],
      },
    ];
  }

  // ---- App State ----
  let state = loadState();
  let linkedFileHandle = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.members) && Array.isArray(parsed.tasks)) {
          if (!parsed.managerNotes || typeof parsed.managerNotes !== "object") {
            parsed.managerNotes = {};
          }
          if (!parsed.submissionHistory || typeof parsed.submissionHistory !== "object") {
            parsed.submissionHistory = {};
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Failed to load saved state:", e);
    }
    return {
      members: defaultMembers(),
      tasks: [],
      managerNotes: {},
      submissionHistory: {},
    };
  }

  function saveState(showSavedBadge = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error("Failed to save state to localStorage:", e);
    }
    if (showSavedBadge && !linkedFileHandle) {
      updateSyncBadge("Auto-saved locally", false);
    } else if (linkedFileHandle) {
      updateSyncBadge(`Linked: ${linkedFileHandle.name} (unsaved)`, true);
    }
  }

  function updateSyncBadge(text, isLinked) {
    const badge = document.getElementById("excelStatusBadge");
    if (!badge) return;
    const textEl = badge.querySelector(".sync-text");
    if (textEl) textEl.textContent = text;
    else badge.textContent = text;
    badge.classList.toggle("linked", Boolean(isLinked));
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  // ---- Custom Confirm Popup ----
  let confirmResolver = null;

  function showConfirm({ title = "Confirm Delete", message = "Are you sure?", confirmText = "Delete" }) {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      document.getElementById("confirmModalTitle").textContent = title;
      document.getElementById("confirmModalMessage").textContent = message;
      document.getElementById("btnConfirmOk").textContent = confirmText;
      document.getElementById("confirmModal").classList.remove("hidden");
      document.getElementById("btnConfirmOk").focus();
    });
  }

  function closeConfirm(result) {
    document.getElementById("confirmModal").classList.add("hidden");
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(Boolean(result));
    }
  }

  function getMemberById(id) {
    return state.members.find((m) => m.id === id) || { id, name: "Unknown", location: "", role: "", project: "" };
  }

  function getUniqueGroups() {
    return [...new Set(state.members.map((m) => getMemberProjectOrRole(m)).filter(Boolean))].sort();
  }

  function recordSubmission(memberId, dateIso = getTodayISO()) {
    if (!memberId || !dateIso) return;
    if (!state.submissionHistory) state.submissionHistory = {};
    if (!Array.isArray(state.submissionHistory[dateIso])) {
      state.submissionHistory[dateIso] = [];
    }
    if (!state.submissionHistory[dateIso].includes(memberId)) {
      state.submissionHistory[dateIso].push(memberId);
    }
  }

  function getSubmittedMemberIdsForDate(dateIso) {
    const set = new Set(
      state.submissionHistory && Array.isArray(state.submissionHistory[dateIso])
        ? state.submissionHistory[dateIso]
        : []
    );
    state.tasks.forEach((t) => {
      if (t.entryDate === dateIso) set.add(t.memberId);
    });
    return set;
  }

  function formatShortDate(iso) {
    const [, m, d] = iso.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${Number(d)} ${months[Number(m) - 1] || m}`;
  }

  // ---- Left Team Sidebar ----
  function closeMobileSidebar() {
    const sb = document.getElementById("teamSidebar");
    const bd = document.getElementById("sidebarBackdrop");
    if (sb) sb.classList.remove("open");
    if (bd) bd.classList.add("hidden");
  }

  function openMobileSidebar() {
    const sb = document.getElementById("teamSidebar");
    const bd = document.getElementById("sidebarBackdrop");
    if (sb) sb.classList.add("open");
    if (bd) bd.classList.remove("hidden");
  }

  function renderSidebar() {
    const listEl = document.getElementById("sidebarMemberList");
    const summaryEl = document.getElementById("sidebarUpdatedSummary");
    const searchEl = document.getElementById("sidebarMemberSearch");
    if (!listEl) return;

    const today = getTodayISO();
    const updatedSet = new Set(state.tasks.filter((t) => t.entryDate === today).map((t) => t.memberId));
    if (summaryEl) {
      summaryEl.textContent = `${updatedSet.size} / ${state.members.length} updated today`;
    }

    const activeMemberId = document.getElementById("entryMemberSelect").value;
    const query = (searchEl ? searchEl.value : "").trim().toLowerCase();

    const filtered = state.members.filter((m) => {
      if (!query) return true;
      const hay = `${m.name} ${getMemberProjectOrRole(m)} ${m.role || ""}`.toLowerCase();
      return hay.includes(query);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No matching members</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((m) => {
        const isUpdated = updatedSet.has(m.id);
        const isActive = m.id === activeMemberId;
        return `
          <button type="button" class="sidebar-item ${isActive ? "active" : ""}" data-member-id="${escapeHtml(m.id)}">
            <span class="avatar" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
            <span class="sidebar-item-text">
              <div class="sidebar-item-name">${escapeHtml(m.name)}</div>
              <div class="sidebar-item-sub">${escapeHtml(getMemberProjectOrRole(m))}</div>
            </span>
            <span class="sidebar-status-dot ${isUpdated ? "updated" : "pending"}" title="${isUpdated ? "Updated today" : "Pending update"}"></span>
          </button>
        `;
      })
      .join("");

    listEl.querySelectorAll(".sidebar-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("entryMemberSelect").value = btn.dataset.memberId;
        closeMobileSidebar();
        switchView("entry");
      });
    });
  }

  // ---- Navigation ----
  function switchView(viewName) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const isActive = b.dataset.view === viewName;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.toggle("active", v.id === `view-${viewName}`);
    });
    if (viewName === "entry") renderEntryView();
    if (viewName === "standup") renderStandupView();
    if (viewName === "board") renderBoardView();
    if (viewName === "manager") renderManagerView();
  }

  // ---- Populate Dropdowns ----
  function populateMemberAndPodDropdowns() {
    const entrySelect = document.getElementById("entryMemberSelect");
    const boardMemberSelect = document.getElementById("boardMemberFilter");
    const standupPodSelect = document.getElementById("standupPodFilter");
    const boardPodSelect = document.getElementById("boardPodFilter");

    const prevEntry = entrySelect.value;
    const prevBoardMember = boardMemberSelect.value;
    const prevStandupPod = standupPodSelect.value;
    const prevBoardPod = boardPodSelect.value;

    entrySelect.innerHTML = state.members
      .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(getMemberProjectOrRole(m))})</option>`)
      .join("");
    if (prevEntry && state.members.some((m) => m.id === prevEntry)) {
      entrySelect.value = prevEntry;
    }

    boardMemberSelect.innerHTML =
      `<option value="ALL">All Members (${state.members.length})</option>` +
      state.members.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(getMemberProjectOrRole(m))})</option>`).join("");
    if (prevBoardMember) boardMemberSelect.value = prevBoardMember;

    const groups = getUniqueGroups();
    const groupOpts =
      `<option value="ALL">All Projects / Roles</option>` +
      groups.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
    standupPodSelect.innerHTML = groupOpts;
    boardPodSelect.innerHTML = groupOpts;
    if (prevStandupPod) standupPodSelect.value = prevStandupPod;
    if (prevBoardPod) boardPodSelect.value = prevBoardPod;

    document.getElementById("btnTeamSettings").textContent = `Team (${state.members.length})`;
    const standupTab = document.getElementById("tabStandupBtn");
    if (standupTab) standupTab.textContent = `Stand-up (${state.members.length})`;
  }

  // ---- VIEW 1: DAILY ENTRY ----
  function addSubtaskFormRow(initial = {}) {
    const today = getTodayISO();
    const container = document.getElementById("subtaskRowsContainer");
    const row = document.createElement("div");
    row.className = "subtask-row";
    row.innerHTML = `
      <div class="subtask-field subtask-field-name">
        <label>Sub-task</label>
        <input type="text" class="st-name" placeholder="Sub-task name" value="${escapeHtml(initial.name || "")}" required />
      </div>
      <div class="subtask-field">
        <label>Start Date</label>
        <input type="date" class="st-start" value="${escapeHtml(initial.startDate || today)}" required />
      </div>
      <div class="subtask-field">
        <label>End Date</label>
        <input type="date" class="st-end" value="${escapeHtml(initial.endDate || today)}" required />
      </div>
      <div class="subtask-field">
        <label>Status</label>
        <select class="st-status">
          ${STATUSES.map((s) => `<option value="${s}" ${initial.status === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </div>
      <div class="subtask-field subtask-field-remarks">
        <label>Remarks</label>
        <input type="text" class="st-remarks" placeholder="Optional remarks" value="${escapeHtml(initial.remarks || "")}" />
      </div>
      <button type="button" class="btn btn-ghost btn-icon btn-remove-row" title="Remove sub-task" aria-label="Remove sub-task">&times;</button>
    `;
    row.querySelector(".btn-remove-row").addEventListener("click", async () => {
      if (container.children.length <= 1) {
        showToast("At least one sub-task is required.");
        return;
      }
      const typedName = row.querySelector(".st-name").value.trim();
      const ok = await showConfirm({
        title: "Remove Sub-task Row",
        message: typedName
          ? `Remove sub-task "${typedName}" from the form?`
          : "Remove this sub-task row from the form?",
        confirmText: "Remove",
      });
      if (ok) row.remove();
    });
    container.appendChild(row);
  }

  function getExistingTaskOptions(memberId) {
    const seen = new Set();
    const options = [];

    // Selected member's existing tasks first
    state.tasks
      .filter((t) => t.memberId === memberId)
      .forEach((t) => {
        const name = t.taskName.trim();
        const key = name.toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          options.push({ name, meta: `${t.subtasks.length} sub-task(s)` });
        }
      });

    // Other team tasks next
    state.tasks.forEach((t) => {
      const name = t.taskName.trim();
      const key = name.toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        const owner = getMemberById(t.memberId);
        options.push({ name, meta: `Team (${owner.name})` });
      }
    });

    return options;
  }

  function renderTaskDropdown(filterText = "") {
    const menu = document.getElementById("taskDropdownMenu");
    const memberId = document.getElementById("entryMemberSelect").value;
    if (!menu) return;

    const query = filterText.trim().toLowerCase();
    const allOptions = getExistingTaskOptions(memberId);
    const matches = query
      ? allOptions.filter((o) => o.name.toLowerCase().includes(query))
      : allOptions;

    if (matches.length === 0) {
      menu.innerHTML = query
        ? `<div class="combobox-empty">No matching task — will create new task "<strong>${escapeHtml(filterText.trim())}</strong>"</div>`
        : `<div class="combobox-empty">No existing tasks yet — type a new task name above.</div>`;
      return;
    }

    menu.innerHTML = matches
      .map(
        (opt) => `
        <div class="combobox-option" data-value="${escapeHtml(opt.name)}" role="option">
          <span>${escapeHtml(opt.name)}</span>
          <span class="combobox-option-meta">${escapeHtml(opt.meta)}</span>
        </div>
      `
      )
      .join("");

    menu.querySelectorAll(".combobox-option").forEach((el) => {
      el.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const input = document.getElementById("taskNameInput");
        input.value = el.dataset.value;
        updateTaskMatchHint();
        closeTaskDropdown();
      });
    });
  }

  function openTaskDropdown() {
    const input = document.getElementById("taskNameInput");
    const menu = document.getElementById("taskDropdownMenu");
    if (!menu) return;
    renderTaskDropdown(input ? input.value : "");
    menu.classList.remove("hidden");
  }

  function closeTaskDropdown() {
    const menu = document.getElementById("taskDropdownMenu");
    if (menu) menu.classList.add("hidden");
  }

  function updateTaskMatchHint() {
    const hintEl = document.getElementById("taskMatchHint");
    const inputEl = document.getElementById("taskNameInput");
    const memberId = document.getElementById("entryMemberSelect").value;
    if (!hintEl || !inputEl) return;

    const typed = inputEl.value.trim().toLowerCase();
    if (!typed) {
      hintEl.textContent = "";
      return;
    }

    const existing = state.tasks.find(
      (t) => t.memberId === memberId && t.taskName.trim().toLowerCase() === typed
    );
    hintEl.textContent = existing
      ? "• Will add sub-tasks to existing task"
      : "• New task";
  }

  function resetTaskForm() {
    document.getElementById("taskNameInput").value = "";
    const container = document.getElementById("subtaskRowsContainer");
    container.innerHTML = "";
    addSubtaskFormRow();
    updateTaskMatchHint();
    closeTaskDropdown();
  }

  function renderEntryView() {
    const today = getTodayISO();
    document.getElementById("entryDateInput").value = today;

    const memberId = document.getElementById("entryMemberSelect").value;
    const member = getMemberById(memberId);
    document.getElementById("memberPodBadge").textContent = getMemberProjectOrRole(member);
    document.getElementById("memberTasksHeading").textContent = `Tasks for ${member.name}`;

    const avatarEl = document.getElementById("activeMemberAvatar");
    if (avatarEl) {
      avatarEl.textContent = getInitials(member.name);
      avatarEl.setAttribute("style", getAvatarStyle(member.name));
    }

    const memberTasksAll = state.tasks.filter((t) => t.memberId === memberId);
    const allSubs = memberTasksAll.flatMap((t) => t.subtasks);
    const miniStatsEl = document.getElementById("memberMiniStats");
    if (miniStatsEl) {
      const inProg = allSubs.filter((s) => s.status === "In Progress").length;
      const inRev = allSubs.filter((s) => s.status === "In Review").length;
      const done = allSubs.filter((s) => s.status === "Done").length;
      const overdue = allSubs.filter((s) => isOverdue(s)).length;
      miniStatsEl.innerHTML = `
        <div class="mini-stat"><div class="mini-stat-val">${inProg}</div><div class="mini-stat-lbl">In Progress</div></div>
        <div class="mini-stat"><div class="mini-stat-val">${inRev}</div><div class="mini-stat-lbl">In Review</div></div>
        <div class="mini-stat"><div class="mini-stat-val" style="color:var(--success);">${done}</div><div class="mini-stat-lbl">Done</div></div>
        <div class="mini-stat"><div class="mini-stat-val" style="${overdue ? "color:var(--danger);" : ""}">${overdue}</div><div class="mini-stat-lbl">Overdue</div></div>
      `;
    }

    renderSidebar();
    updateTaskMatchHint();

    const statusFilter = document.getElementById("entryStatusFilter").value;
    const listEl = document.getElementById("memberTasksList");
    const memberTasks = state.tasks.filter((t) => t.memberId === memberId);

    if (memberTasks.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No tasks logged yet for ${escapeHtml(member.name)}. Add a task and sub-tasks above.</div>`;
      return;
    }

    listEl.innerHTML = "";
    let renderedCount = 0;

    memberTasks.forEach((task) => {
      const visibleSubs = statusFilter === "ALL"
        ? task.subtasks
        : task.subtasks.filter((s) => s.status === statusFilter);

      if (visibleSubs.length === 0 && statusFilter !== "ALL") return;
      renderedCount++;

      const card = document.createElement("div");
      card.className = "task-item";

      const rowsHtml = visibleSubs
        .map((sub) => {
          const overdueHtml = isOverdue(sub) ? `<span class="overdue-tag">Overdue</span>` : "";
          return `
            <tr data-task-id="${escapeHtml(task.id)}" data-sub-id="${escapeHtml(sub.id)}">
              <td data-label="Sub-task">
                <input type="text" class="inline-input edit-sub-name" value="${escapeHtml(sub.name)}" />
                ${overdueHtml}
              </td>
              <td data-label="Start Date"><input type="date" class="inline-input edit-sub-start" value="${escapeHtml(sub.startDate)}" /></td>
              <td data-label="End Date"><input type="date" class="inline-input edit-sub-end" value="${escapeHtml(sub.endDate)}" /></td>
              <td data-label="Status">
                <select class="inline-input edit-sub-status">
                  ${STATUSES.map((s) => `<option value="${s}" ${sub.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </td>
              <td data-label="Remarks"><input type="text" class="inline-input edit-sub-remarks" placeholder="Remarks..." value="${escapeHtml(sub.remarks || "")}" /></td>
              <td data-label="">
                <button type="button" class="btn btn-ghost btn-icon btn-del-sub" title="Delete sub-task" aria-label="Delete sub-task">&times;</button>
              </td>
            </tr>
          `;
        })
        .join("");

      card.innerHTML = `
        <div class="task-item-header">
          <div class="task-title-wrap">
            <span class="task-title">${escapeHtml(task.taskName)}</span>
            <span class="date-chip">Last updated: ${escapeHtml(task.entryDate)}</span>
          </div>
          <div class="inline-controls">
            <button type="button" class="btn btn-secondary btn-sm btn-quick-add-sub">+ Sub-task</button>
            <button type="button" class="btn btn-danger-outline btn-sm btn-del-task">Delete Task</button>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table class="subtask-table">
            <thead>
              <tr>
                <th style="min-width:180px;">Sub-task</th>
                <th style="width:135px;">Start Date</th>
                <th style="width:135px;">End Date</th>
                <th style="width:130px;">Status</th>
                <th style="min-width:170px;">Remarks</th>
                <th style="width:42px;"></th>
              </tr>
            </thead>
            <tbody>${rowsHtml || `<tr><td colspan="6" class="empty-state">No sub-tasks yet.</td></tr>`}</tbody>
          </table>
        </div>
      `;

      // Bind inline edits
      card.querySelectorAll("tbody tr[data-sub-id]").forEach((tr) => {
        const subId = tr.dataset.subId;
        const subObj = task.subtasks.find((s) => s.id === subId);
        if (!subObj) return;

        const commitEdit = () => {
          subObj.name = tr.querySelector(".edit-sub-name").value.trim() || subObj.name;
          subObj.startDate = tr.querySelector(".edit-sub-start").value;
          subObj.endDate = tr.querySelector(".edit-sub-end").value;
          subObj.status = tr.querySelector(".edit-sub-status").value;
          subObj.remarks = tr.querySelector(".edit-sub-remarks").value.trim();
          task.entryDate = getTodayISO();
          recordSubmission(task.memberId, task.entryDate);
          saveState();
        };

        tr.querySelector(".edit-sub-name").addEventListener("change", commitEdit);
        tr.querySelector(".edit-sub-start").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-end").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-status").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-remarks").addEventListener("change", commitEdit);

        tr.querySelector(".btn-del-sub").addEventListener("click", async () => {
          const ok = await showConfirm({
            title: "Delete Sub-task",
            message: `Are you sure you want to delete sub-task "${subObj.name}" from "${task.taskName}"?`,
            confirmText: "Delete Sub-task",
          });
          if (!ok) return;
          task.subtasks = task.subtasks.filter((s) => s.id !== subId);
          task.entryDate = getTodayISO();
          saveState();
          renderEntryView();
          showToast("Sub-task deleted.");
        });
      });

      card.querySelector(".btn-quick-add-sub").addEventListener("click", () => {
        const name = prompt("Enter new sub-task name:");
        if (!name || !name.trim()) return;
        const todayIso = getTodayISO();
        task.subtasks.push({
          id: uid("sub"),
          name: name.trim(),
          startDate: todayIso,
          endDate: todayIso,
          status: "To Do",
          remarks: "",
        });
        task.entryDate = todayIso;
        recordSubmission(task.memberId, todayIso);
        saveState();
        renderEntryView();
        showToast("Sub-task added.");
      });

      card.querySelector(".btn-del-task").addEventListener("click", async () => {
        const ok = await showConfirm({
          title: "Delete Task",
          message: `Are you sure you want to delete task "${task.taskName}" and all ${task.subtasks.length} sub-task(s)?`,
          confirmText: "Delete Task",
        });
        if (!ok) return;
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        saveState();
        renderEntryView();
        showToast("Task deleted.");
      });

      listEl.appendChild(card);
    });

    if (renderedCount === 0) {
      listEl.innerHTML = `<div class="empty-state">No sub-tasks match status "${escapeHtml(statusFilter)}".</div>`;
    }
  }

  // ---- VIEW 2: DAILY STAND-UP (14 MEMBERS) ----
  function renderStandupView() {
    const today = getTodayISO();
    document.getElementById("standupTodayLabel").textContent = `Today: ${today}`;

    // Calculate KPIs across all 14 members
    const updatedMembersSet = new Set(
      state.tasks.filter((t) => t.entryDate === today).map((t) => t.memberId)
    );
    let todoCount = 0, progressCount = 0, reviewCount = 0, doneCount = 0, overdueCount = 0;

    state.tasks.forEach((t) => {
      t.subtasks.forEach((s) => {
        if (s.status === "To Do") todoCount++;
        else if (s.status === "In Progress") progressCount++;
        else if (s.status === "In Review") reviewCount++;
        else if (s.status === "Done") doneCount++;
        if (isOverdue(s)) overdueCount++;
      });
    });

    document.getElementById("standupKpis").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Updated Today</div>
        <div class="kpi-value primary">${updatedMembersSet.size} / ${state.members.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">In Progress</div>
        <div class="kpi-value">${progressCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">In Review</div>
        <div class="kpi-value">${reviewCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Done</div>
        <div class="kpi-value success">${doneCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Overdue Sub-tasks</div>
        <div class="kpi-value ${overdueCount > 0 ? "danger" : ""}">${overdueCount}</div>
      </div>
    `;

    const podFilter = document.getElementById("standupPodFilter").value;
    const updFilter = document.getElementById("standupUpdatedFilter").value;
    const search = document.getElementById("standupSearch").value.trim().toLowerCase();

    const grid = document.getElementById("standupGrid");
    grid.innerHTML = "";

    const filteredMembers = state.members.filter((m) => {
      const label = getMemberProjectOrRole(m);
      if (podFilter !== "ALL" && label !== podFilter) return false;
      const hasUpdated = updatedMembersSet.has(m.id);
      if (updFilter === "UPDATED" && !hasUpdated) return false;
      if (updFilter === "PENDING" && hasUpdated) return false;

      if (search) {
        const mTasks = state.tasks.filter((t) => t.memberId === m.id);
        const haystack = [
          m.name,
          m.location || "",
          m.role || "",
          m.project || "",
          label,
          ...mTasks.flatMap((t) => [t.taskName, ...t.subtasks.flatMap((s) => [s.name, s.remarks, s.status])]),
        ].join(" ").toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    if (filteredMembers.length === 0) {
      grid.innerHTML = `<div class="empty-state card" style="grid-column: 1 / -1;">No team members match the current filters.</div>`;
      return;
    }

    filteredMembers.forEach((member) => {
      const hasUpdated = updatedMembersSet.has(member.id);
      const mTasks = state.tasks.filter((t) => t.memberId === member.id);

      const card = document.createElement("div");
      card.className = `member-card ${hasUpdated ? "updated-card" : "pending-card"}`;

      const tasksHtml = mTasks.length === 0
        ? `<div class="hint">No tasks logged yet.</div>`
        : mTasks.map((t) => {
            const subsHtml = t.subtasks.map((s) => `
              <div class="standup-subtask">
                <div class="standup-subtask-top">
                  <span><strong>${escapeHtml(s.name)}</strong>${isOverdue(s) ? `<span class="overdue-tag">Overdue</span>` : ""}</span>
                  <span class="status-pill ${statusClass(s.status)}">${escapeHtml(s.status)}</span>
                </div>
                <div class="standup-subtask-meta">${escapeHtml(s.startDate)} &rarr; ${escapeHtml(s.endDate)}</div>
                ${s.remarks ? `<div class="standup-remarks">Remarks: ${escapeHtml(s.remarks)}</div>` : ""}
              </div>
            `).join("");

            return `
              <div class="standup-task-block">
                <div class="standup-task-name">
                  <span>${escapeHtml(t.taskName)}</span>
                  <span class="date-chip">${escapeHtml(t.entryDate)}</span>
                </div>
                ${subsHtml}
              </div>
            `;
          }).join("");

      card.innerHTML = `
        <div class="member-card-header">
          <div class="member-identity">
            <div class="avatar" style="${getAvatarStyle(member.name)}">${escapeHtml(getInitials(member.name))}</div>
            <div style="min-width:0;">
              <div class="member-name">${escapeHtml(member.name)}</div>
              <span class="pod-pill" style="margin-top:3px;">${escapeHtml(getMemberProjectOrRole(member))}</span>
            </div>
          </div>
          <div class="member-header-right">
            <span class="update-badge ${hasUpdated ? "yes" : "no"}">${hasUpdated ? "Updated" : "Pending"}</span>
            <button type="button" class="btn btn-secondary btn-sm btn-jump-entry">Update</button>
          </div>
        </div>
        ${tasksHtml}
      `;

      card.querySelector(".btn-jump-entry").addEventListener("click", () => {
        document.getElementById("entryMemberSelect").value = member.id;
        switchView("entry");
      });

      grid.appendChild(card);
    });
  }

  // ---- VIEW 3: SIMPLE TASK BOARD (KANBAN) ----
  function renderBoardView() {
    const memberFilter = document.getElementById("boardMemberFilter").value;
    const podFilter = document.getElementById("boardPodFilter").value;
    const search = document.getElementById("boardSearch").value.trim().toLowerCase();

    const buckets = {
      "To Do": [],
      "In Progress": [],
      "In Review": [],
      "Done": [],
    };

    state.tasks.forEach((task) => {
      const member = getMemberById(task.memberId);
      const label = getMemberProjectOrRole(member);
      if (memberFilter !== "ALL" && task.memberId !== memberFilter) return;
      if (podFilter !== "ALL" && label !== podFilter) return;

      task.subtasks.forEach((sub) => {
        if (search) {
          const text = `${task.taskName} ${sub.name} ${sub.remarks || ""} ${member.name} ${label} ${member.role || ""}`.toLowerCase();
          if (!text.includes(search)) return;
        }
        const status = STATUSES.includes(sub.status) ? sub.status : "To Do";
        buckets[status].push({ task, sub, member });
      });
    });

    document.getElementById("count-todo").textContent = buckets["To Do"].length;
    document.getElementById("count-progress").textContent = buckets["In Progress"].length;
    document.getElementById("count-review").textContent = buckets["In Review"].length;
    document.getElementById("count-done").textContent = buckets["Done"].length;

    STATUSES.forEach((status) => {
      const zone = document.querySelector(`.kanban-cards[data-dropzone="${status}"]`);
      zone.innerHTML = "";

      if (buckets[status].length === 0) {
        zone.innerHTML = `<div class="empty-state">No sub-tasks</div>`;
        return;
      }

      buckets[status].forEach(({ task, sub, member }) => {
        const card = document.createElement("div");
        card.className = "kanban-card";
        card.draggable = true;
        card.dataset.taskId = task.id;
        card.dataset.subId = sub.id;

        card.innerHTML = `
          <div class="kanban-parent-task">${escapeHtml(task.taskName)}</div>
          <div class="kanban-card-title">${escapeHtml(sub.name)}${isOverdue(sub) ? `<span class="overdue-tag">Overdue</span>` : ""}</div>
          <div class="kanban-meta">
            <span class="kanban-owner">
              <span class="avatar avatar-sm" style="${getAvatarStyle(member.name)}">${escapeHtml(getInitials(member.name))}</span>
              ${escapeHtml(member.name)}
            </span>
            <span>${escapeHtml(sub.startDate)} &rarr; ${escapeHtml(sub.endDate)}</span>
          </div>
          ${sub.remarks ? `<div class="standup-remarks">${escapeHtml(sub.remarks)}</div>` : ""}
          <div class="kanban-card-footer">
            <span class="pod-pill">${escapeHtml(getMemberProjectOrRole(member))}</span>
            <select class="select-sm board-status-select" title="Move status">
              ${STATUSES.map((s) => `<option value="${s}" ${sub.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
        `;

        card.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({ taskId: task.id, subId: sub.id }));
        });

        card.querySelector(".board-status-select").addEventListener("change", (e) => {
          moveSubtaskStatus(task.id, sub.id, e.target.value);
        });

        zone.appendChild(card);
      });
    });
  }

  function moveSubtaskStatus(taskId, subId, newStatus) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const sub = task.subtasks.find((s) => s.id === subId);
    if (!sub || sub.status === newStatus) return;
    sub.status = newStatus;
    task.entryDate = getTodayISO();
    recordSubmission(task.memberId, task.entryDate);
    saveState();
    renderBoardView();
    showToast(`Moved "${sub.name}" to ${newStatus}`);
  }

  function setupKanbanDragAndDrop() {
    document.querySelectorAll(".kanban-cards").forEach((zone) => {
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () => {
        zone.classList.remove("drag-over");
      });
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        try {
          const payload = JSON.parse(e.dataTransfer.getData("text/plain"));
          const targetStatus = zone.dataset.dropzone;
          if (payload.taskId && payload.subId && targetStatus) {
            moveSubtaskStatus(payload.taskId, payload.subId, targetStatus);
          }
        } catch (err) {
          console.warn("Invalid drag payload", err);
        }
      });
    });
  }

  // ---- VIEW 4: MANAGER DAILY VIEW ----
  function getTodayManagerNote() {
    const today = getTodayISO();
    if (!state.managerNotes) state.managerNotes = {};
    if (!state.managerNotes[today]) {
      state.managerNotes[today] = { priorities: "", blockers: "", followups: "" };
    }
    return state.managerNotes[today];
  }

  function renderManagerView() {
    const today = getTodayISO();
    const dateSub = document.getElementById("managerDateSubtitle");
    const logDate = document.getElementById("managerLogDate");
    if (dateSub) dateSub.textContent = `Daily health check for ${today} across ${state.members.length} team members`;
    if (logDate) logDate.textContent = today;

    const updatedSet = new Set(state.tasks.filter((t) => t.entryDate === today).map((t) => t.memberId));
    const pendingMembers = state.members.filter((m) => !updatedSet.has(m.id));

    const overdueItems = [];
    const reviewItems = [];
    let totalSubs = 0, inProg = 0, doneCount = 0;

    state.tasks.forEach((task) => {
      const member = getMemberById(task.memberId);
      task.subtasks.forEach((sub) => {
        totalSubs++;
        if (sub.status === "In Progress") inProg++;
        if (sub.status === "Done") doneCount++;
        if (isOverdue(sub)) overdueItems.push({ task, sub, member, lateDays: daysOverdue(sub.endDate) });
        if (sub.status === "In Review") reviewItems.push({ task, sub, member });
      });
    });

    overdueItems.sort((a, b) => b.lateDays - a.lateDays);

    const kpiEl = document.getElementById("managerKpis");
    if (kpiEl) {
      const pct = state.members.length ? Math.round((updatedSet.size / state.members.length) * 100) : 0;
      kpiEl.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Check-in Rate Today</div>
          <div class="kpi-value primary">${updatedSet.size} / ${state.members.length} <span style="font-size:13px;font-weight:600;color:var(--muted);">(${pct}%)</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Overdue Sub-tasks</div>
          <div class="kpi-value ${overdueItems.length ? "danger" : "success"}">${overdueItems.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Waiting in Review</div>
          <div class="kpi-value">${reviewItems.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active In Progress</div>
          <div class="kpi-value">${inProg}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Completed (Done)</div>
          <div class="kpi-value success">${doneCount} / ${totalSubs}</div>
        </div>
      `;
    }

    // Overdue list
    const overdueBadge = document.getElementById("managerOverdueBadge");
    const overdueList = document.getElementById("managerOverdueList");
    if (overdueBadge) overdueBadge.textContent = `${overdueItems.length} overdue`;
    if (overdueList) {
      if (overdueItems.length === 0) {
        overdueList.innerHTML = `<div class="empty-state">No overdue sub-tasks. Everything is on schedule!</div>`;
      } else {
        overdueList.innerHTML = overdueItems
          .map(
            ({ task, sub, member, lateDays }) => `
            <div class="attention-item">
              <div class="attention-item-main">
                <div class="attention-title">
                  ${escapeHtml(sub.name)}
                  <span class="overdue-tag">${lateDays}d late</span>
                </div>
                <div class="attention-meta">
                  <strong>${escapeHtml(member.name)}</strong> (${escapeHtml(getMemberProjectOrRole(member))}) &bull; ${escapeHtml(task.taskName)} &bull; Due ${escapeHtml(sub.endDate)}
                </div>
                ${sub.remarks ? `<div class="standup-remarks">${escapeHtml(sub.remarks)}</div>` : ""}
              </div>
              <button type="button" class="btn btn-secondary btn-sm btn-mgr-jump" data-member-id="${escapeHtml(member.id)}">Open</button>
            </div>
          `
          )
          .join("");
      }
    }

    // Pending updates
    const pendingBadge = document.getElementById("managerPendingBadge");
    const pendingList = document.getElementById("managerPendingList");
    if (pendingBadge) pendingBadge.textContent = `${pendingMembers.length} pending`;
    if (pendingList) {
      if (pendingMembers.length === 0) {
        pendingList.innerHTML = `<div class="hint" style="color:var(--success);font-weight:600;">All ${state.members.length} team members have updated today!</div>`;
      } else {
        pendingList.innerHTML = pendingMembers
          .map(
            (m) => `
            <button type="button" class="pending-chip btn-mgr-jump" data-member-id="${escapeHtml(m.id)}">
              <span class="avatar avatar-sm" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
              <span>${escapeHtml(m.name)}</span>
              <span style="color:var(--muted);font-weight:500;">(${escapeHtml(getMemberProjectOrRole(m))})</span>
            </button>
          `
          )
          .join("");
      }
    }

    // In Review list
    const reviewList = document.getElementById("managerReviewList");
    if (reviewList) {
      if (reviewItems.length === 0) {
        reviewList.innerHTML = `<div class="hint">No items currently waiting in review.</div>`;
      } else {
        reviewList.innerHTML = reviewItems
          .map(
            ({ task, sub, member }) => `
            <div class="attention-item">
              <div class="attention-item-main">
                <div class="attention-title">${escapeHtml(sub.name)}</div>
                <div class="attention-meta">
                  <strong>${escapeHtml(member.name)}</strong> (${escapeHtml(getMemberProjectOrRole(member))}) &bull; ${escapeHtml(task.taskName)}
                </div>
                ${sub.remarks ? `<div class="standup-remarks">${escapeHtml(sub.remarks)}</div>` : ""}
              </div>
              <button type="button" class="btn btn-secondary btn-sm btn-mgr-jump" data-member-id="${escapeHtml(member.id)}">Open</button>
            </div>
          `
          )
          .join("");
      }
    }

    // Jump buttons
    document.querySelectorAll("#view-manager .btn-mgr-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("entryMemberSelect").value = btn.dataset.memberId;
        switchView("entry");
      });
    });

    // Project-by-Project Health Grid
    const projGrid = document.getElementById("managerProjectGrid");
    if (projGrid) {
      const groups = getUniqueGroups();
      projGrid.innerHTML = groups
        .map((group) => {
          const gMembers = state.members.filter((m) => getMemberProjectOrRole(m) === group);
          const gMemberIds = new Set(gMembers.map((m) => m.id));
          const gSubs = state.tasks.filter((t) => gMemberIds.has(t.memberId)).flatMap((t) => t.subtasks);
          const gDone = gSubs.filter((s) => s.status === "Done").length;
          const gProg = gSubs.filter((s) => s.status === "In Progress").length;
          const gRev = gSubs.filter((s) => s.status === "In Review").length;
          const gOver = gSubs.filter((s) => isOverdue(s)).length;
          const pct = gSubs.length ? Math.round((gDone / gSubs.length) * 100) : 0;

          const avatarsHtml = gMembers
            .map((m) => {
              const upd = updatedSet.has(m.id);
              return `<span class="avatar avatar-sm" style="${getAvatarStyle(m.name)};border:2px solid ${upd ? "var(--success)" : "var(--warning)"};" title="${escapeHtml(m.name)} — ${upd ? "Updated today" : "Pending"}">${escapeHtml(getInitials(m.name))}</span>`;
            })
            .join("");

          return `
            <div class="project-health-card">
              <div class="project-health-top">
                <span class="project-health-name">${escapeHtml(group)}</span>
                <span class="project-pill">${pct}% done</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
              <div class="project-stats-row">
                <span>In Progress: <strong>${gProg}</strong></span>
                <span>Review: <strong>${gRev}</strong></span>
                <span>Done: <strong>${gDone}/${gSubs.length}</strong></span>
                <span style="${gOver ? "color:var(--danger);font-weight:700;" : ""}">Overdue: ${gOver}</span>
              </div>
              <div class="project-avatars">${avatarsHtml}</div>
            </div>
          `;
        })
        .join("");
    }

    // Load today's manager notes
    const note = getTodayManagerNote();
    document.getElementById("notePriorities").value = note.priorities || "";
    document.getElementById("noteBlockers").value = note.blockers || "";
    document.getElementById("noteFollowups").value = note.followups || "";

    // Render Day-by-Day Submission Tracker
    const dateInput = document.getElementById("managerHistoryDate");
    if (dateInput && !dateInput.value) dateInput.value = today;
    renderManagerDayTracker();
  }

  function renderManagerDayTracker() {
    const dateInput = document.getElementById("managerHistoryDate");
    const filterEl = document.getElementById("managerSubmissionFilter");
    const summaryBar = document.getElementById("managerDaySummaryBar");
    const tableBody = document.getElementById("managerDayTableBody");
    const matrixEl = document.getElementById("managerSevenDayMatrix");
    if (!dateInput || !tableBody || !matrixEl) return;

    const selectedDate = dateInput.value || getTodayISO();
    const filterVal = filterEl ? filterEl.value : "ALL";
    const submittedSet = getSubmittedMemberIdsForDate(selectedDate);
    const submittedCount = state.members.filter((m) => submittedSet.has(m.id)).length;
    const notSubmittedCount = state.members.length - submittedCount;

    if (summaryBar) {
      summaryBar.innerHTML = `
        <span class="today-chip">Date: ${escapeHtml(selectedDate)}</span>
        <span class="update-badge yes">Submitted: ${submittedCount} / ${state.members.length}</span>
        <span class="update-badge no">Not Submitted: ${notSubmittedCount}</span>
      `;
    }

    const filteredMembers = state.members.filter((m) => {
      const didSubmit = submittedSet.has(m.id);
      if (filterVal === "SUBMITTED" && !didSubmit) return false;
      if (filterVal === "NOT_SUBMITTED" && didSubmit) return false;
      return true;
    });

    if (filteredMembers.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="4" class="empty-state">No members match this filter for ${escapeHtml(selectedDate)}.</td></tr>`;
    } else {
      tableBody.innerHTML = filteredMembers
        .map((m) => {
          const didSubmit = submittedSet.has(m.id);
          return `
            <tr>
              <td>
                <div class="submission-member-cell">
                  <span class="avatar avatar-sm" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
                  <span>${escapeHtml(m.name)}</span>
                </div>
              </td>
              <td><span class="pod-pill">${escapeHtml(getMemberProjectOrRole(m))}</span></td>
              <td>
                <span class="update-badge ${didSubmit ? "yes" : "no"}">
                  ${didSubmit ? "Submitted" : "Not Submitted"}
                </span>
              </td>
              <td style="text-align:right;">
                <button type="button" class="btn btn-secondary btn-sm btn-day-jump" data-member-id="${escapeHtml(m.id)}">Open</button>
              </td>
            </tr>
          `;
        })
        .join("");

      tableBody.querySelectorAll(".btn-day-jump").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("entryMemberSelect").value = btn.dataset.memberId;
          switchView("entry");
        });
      });
    }

    // Build Last 7 Days Matrix ending on selectedDate
    const days = [];
    for (let offset = -6; offset <= 0; offset++) {
      days.push(addDaysISO(selectedDate, offset));
    }
    const daySets = days.map((d) => getSubmittedMemberIdsForDate(d));

    const headerCells = days
      .map(
        (d) => `
        <th>
          <button type="button" class="matrix-date-btn ${d === selectedDate ? "selected" : ""}" data-date="${d}" title="${d}">
            ${escapeHtml(formatShortDate(d))}
          </button>
        </th>
      `
      )
      .join("");

    const bodyRows = state.members
      .map((m) => {
        const marks = daySets
          .map((set, idx) => {
            const ok = set.has(m.id);
            return `<td><span class="matrix-mark ${ok ? "yes" : "no"}" title="${escapeHtml(m.name)} on ${days[idx]}: ${ok ? "Submitted" : "Not Submitted"}">${ok ? "✓" : "—"}</span></td>`;
          })
          .join("");
        return `<tr><td>${escapeHtml(m.name)}</td>${marks}</tr>`;
      })
      .join("");

    matrixEl.innerHTML = `
      <thead><tr><th>Member</th>${headerCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    `;

    matrixEl.querySelectorAll(".matrix-date-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        dateInput.value = btn.dataset.date;
        renderManagerDayTracker();
      });
    });
  }

  function copyDailySummaryToClipboard() {
    const today = getTodayISO();
    const updatedSet = new Set(state.tasks.filter((t) => t.entryDate === today).map((t) => t.memberId));
    const lines = [];
    lines.push(`Daily Team Progress Summary — ${today}`);
    lines.push(`Check-ins: ${updatedSet.size}/${state.members.length} members updated`);
    lines.push("");

    getUniqueGroups().forEach((group) => {
      const gMembers = state.members.filter((m) => getMemberProjectOrRole(m) === group);
      const gIds = new Set(gMembers.map((m) => m.id));
      const gTasks = state.tasks.filter((t) => gIds.has(t.memberId));
      lines.push(`[${group}]`);
      if (gTasks.length === 0) {
        lines.push(`  - No updates logged yet`);
      } else {
        gTasks.forEach((t) => {
          const m = getMemberById(t.memberId);
          t.subtasks.forEach((s) => {
            const late = isOverdue(s) ? " [OVERDUE]" : "";
            const rem = s.remarks ? ` — ${s.remarks}` : "";
            lines.push(`  - ${m.name}: ${t.taskName} > ${s.name} (${s.status}${late})${rem}`);
          });
        });
      }
      lines.push("");
    });

    const note = getTodayManagerNote();
    if (note.priorities) lines.push(`Top Deliverables:\n${note.priorities}\n`);
    if (note.blockers) lines.push(`Blockers / Escalations:\n${note.blockers}\n`);
    if (note.followups) lines.push(`Follow-ups:\n${note.followups}`);

    const summaryText = lines.join("\n").trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summaryText).then(
        () => showToast("Daily summary copied to clipboard!"),
        () => showToast("Could not copy automatically.")
      );
    } else {
      prompt("Copy daily summary:", summaryText);
    }
  }

  // ---- EXCEL (.xlsx) EXPORT / IMPORT / DIRECT LOCAL FILE SYNC ----
  function ensureXlsxLoaded() {
    if (typeof XLSX === "undefined") {
      alert("SheetJS (XLSX) library could not be loaded. Check your internet connection.");
      return false;
    }
    return true;
  }

  function buildWorkbook() {
    const today = getTodayISO();
    const wb = XLSX.utils.book_new();

    // Sheet 1: Team_Progress (1 row per sub-task)
    const progressRows = [];
    state.tasks.forEach((task) => {
      const member = getMemberById(task.memberId);
      task.subtasks.forEach((sub) => {
        progressRows.push({
          "Entry Date": task.entryDate,
          "Member ID": member.id,
          "Member Name": member.name,
          "Location": member.location || "",
          "Role": member.role || "",
          "Project": member.project || "",
          "Project / Role": getMemberProjectOrRole(member),
          "Task Name": task.taskName,
          "Sub-task Name": sub.name,
          "Start Date": sub.startDate,
          "End Date": sub.endDate,
          "Status": sub.status,
          "Remarks": sub.remarks || "",
          "Task ID": task.id,
          "Sub-task ID": sub.id,
        });
      });
    });

    const wsProgress = XLSX.utils.json_to_sheet(
      progressRows.length ? progressRows : [{
        "Entry Date": today,
        "Member ID": "",
        "Member Name": "",
        "Location": "",
        "Role": "",
        "Project": "",
        "Project / Role": "",
        "Task Name": "",
        "Sub-task Name": "",
        "Start Date": "",
        "End Date": "",
        "Status": "",
        "Remarks": "",
        "Task ID": "",
        "Sub-task ID": "",
      }]
    );
    wsProgress["!cols"] = [
      { wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 11 }, { wch: 20 }, { wch: 18 }, { wch: 20 },
      { wch: 28 }, { wch: 30 }, { wch: 12 }, { wch: 12 },
      { wch: 14 }, { wch: 32 }, { wch: 18 }, { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, wsProgress, "Team_Progress");

    // Sheet 2: Team_Roster
    const rosterRows = state.members.map((m) => ({
      "Member ID": m.id,
      "Member Name": m.name,
      "Location": m.location || "",
      "Role": m.role || "",
      "Project": m.project || "",
    }));
    const wsRoster = XLSX.utils.json_to_sheet(rosterRows);
    wsRoster["!cols"] = [{ wch: 12 }, { wch: 24 }, { wch: 12 }, { wch: 22 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsRoster, "Team_Roster");

    // Sheet 3: Daily_Summary
    const summaryRows = state.members.map((m) => {
      const mTasks = state.tasks.filter((t) => t.memberId === m.id);
      const updatedToday = mTasks.some((t) => t.entryDate === today) ? "Yes" : "Pending";
      const allSubs = mTasks.flatMap((t) => t.subtasks);
      return {
        "Member Name": m.name,
        "Location": m.location || "",
        "Project / Role": getMemberProjectOrRole(m),
        "Updated Today": updatedToday,
        "To Do": allSubs.filter((s) => s.status === "To Do").length,
        "In Progress": allSubs.filter((s) => s.status === "In Progress").length,
        "In Review": allSubs.filter((s) => s.status === "In Review").length,
        "Done": allSubs.filter((s) => s.status === "Done").length,
        "Overdue": allSubs.filter((s) => isOverdue(s)).length,
      };
    });
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary["!cols"] = [
      { wch: 22 }, { wch: 11 }, { wch: 20 }, { wch: 14 },
      { wch: 9 }, { wch: 12 }, { wch: 11 }, { wch: 9 }, { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Daily_Summary");

    // Sheet 4: Manager_Notes
    const noteEntries = Object.entries(state.managerNotes || {}).sort((a, b) => b[0].localeCompare(a[0]));
    const noteRows = noteEntries.length
      ? noteEntries.map(([date, n]) => ({
          "Date": date,
          "Top Deliverables": n.priorities || "",
          "Blockers & Escalations": n.blockers || "",
          "Follow-ups / 1:1 Notes": n.followups || "",
        }))
      : [{ "Date": today, "Top Deliverables": "", "Blockers & Escalations": "", "Follow-ups / 1:1 Notes": "" }];
    const wsNotes = XLSX.utils.json_to_sheet(noteRows);
    wsNotes["!cols"] = [{ wch: 12 }, { wch: 36 }, { wch: 36 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(wb, wsNotes, "Manager_Notes");

    // Sheet 5: Submission_History (day-by-day who submitted)
    const allDates = new Set(Object.keys(state.submissionHistory || {}));
    state.tasks.forEach((t) => { if (t.entryDate) allDates.add(t.entryDate); });
    const sortedDates = [...allDates].sort((a, b) => b.localeCompare(a));
    const histRows = [];
    sortedDates.forEach((dt) => {
      const subSet = getSubmittedMemberIdsForDate(dt);
      state.members.forEach((m) => {
        histRows.push({
          "Date": dt,
          "Member ID": m.id,
          "Member Name": m.name,
          "Project / Role": getMemberProjectOrRole(m),
          "Submitted": subSet.has(m.id) ? "Yes" : "No",
        });
      });
    });
    const wsHist = XLSX.utils.json_to_sheet(
      histRows.length ? histRows : [{ "Date": today, "Member ID": "", "Member Name": "", "Project / Role": "", "Submitted": "" }]
    );
    wsHist["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 20 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsHist, "Submission_History");

    return wb;
  }

  function parseWorkbookIntoState(wb) {
    // 1. Parse Roster if present
    let members = [...state.members];
    if (wb.SheetNames.includes("Team_Roster")) {
      const rosterJson = XLSX.utils.sheet_to_json(wb.Sheets["Team_Roster"], { defval: "" });
      const parsedMembers = rosterJson
        .filter((r) => String(r["Member Name"] || r["Name"] || "").trim())
        .map((r, idx) => ({
          id: String(r["Member ID"] || `m${idx + 1}`).trim(),
          name: String(r["Member Name"] || r["Name"]).trim(),
          location: String(r["Location"] || "Offshore").trim(),
          role: String(r["Role"] || "").trim(),
          project: String(r["Project"] || r["Pod"] || "").trim(),
        }));
      if (parsedMembers.length > 0) {
        members = parsedMembers;
      }
    }

    // 2. Parse Progress sheet (Team_Progress or first sheet)
    const sheetName = wb.SheetNames.includes("Team_Progress") ? "Team_Progress" : wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "" });

    const taskMap = new Map();
    rows.forEach((row) => {
      const taskName = String(row["Task Name"] || "").trim();
      const subName = String(row["Sub-task Name"] || "").trim();
      if (!taskName && !subName) return;

      const memberName = String(row["Member Name"] || "").trim();
      let memberId = String(row["Member ID"] || "").trim();
      let memberObj = members.find((m) => m.id === memberId) || members.find((m) => m.name.toLowerCase() === memberName.toLowerCase());

      if (!memberObj && memberName) {
        memberObj = {
          id: memberId || uid("m"),
          name: memberName,
          location: String(row["Location"] || "Offshore").trim(),
          role: String(row["Role"] || "").trim(),
          project: String(row["Project"] || row["Pod"] || "").trim(),
        };
        members.push(memberObj);
      }
      if (!memberObj) memberObj = members[0];

      const taskId = String(row["Task ID"] || "").trim() || `${memberObj.id}::${taskName}`;
      const entryDate = String(row["Entry Date"] || getTodayISO()).trim() || getTodayISO();

      if (!taskMap.has(taskId)) {
        taskMap.set(taskId, {
          id: String(row["Task ID"] || uid("task")).trim(),
          memberId: memberObj.id,
          entryDate,
          taskName: taskName || "Untitled Task",
          subtasks: [],
        });
      }

      if (subName) {
        const rawStatus = String(row["Status"] || "To Do").trim();
        taskMap.get(taskId).subtasks.push({
          id: String(row["Sub-task ID"] || uid("sub")).trim(),
          name: subName,
          startDate: String(row["Start Date"] || entryDate).trim(),
          endDate: String(row["End Date"] || entryDate).trim(),
          status: STATUSES.includes(rawStatus) ? rawStatus : "To Do",
          remarks: String(row["Remarks"] || "").trim(),
        });
      }
    });

    // 3. Parse Manager_Notes if present
    if (wb.SheetNames.includes("Manager_Notes")) {
      const notesJson = XLSX.utils.sheet_to_json(wb.Sheets["Manager_Notes"], { defval: "" });
      const parsedNotes = {};
      notesJson.forEach((r) => {
        const dt = String(r["Date"] || "").trim();
        if (!dt) return;
        parsedNotes[dt] = {
          priorities: String(r["Top Deliverables"] || "").trim(),
          blockers: String(r["Blockers & Escalations"] || "").trim(),
          followups: String(r["Follow-ups / 1:1 Notes"] || "").trim(),
        };
      });
      state.managerNotes = { ...(state.managerNotes || {}), ...parsedNotes };
    }

    // 4. Parse Submission_History if present
    if (wb.SheetNames.includes("Submission_History")) {
      const histJson = XLSX.utils.sheet_to_json(wb.Sheets["Submission_History"], { defval: "" });
      const parsedHist = { ...(state.submissionHistory || {}) };
      histJson.forEach((r) => {
        const dt = String(r["Date"] || "").trim();
        const isYes = String(r["Submitted"] || "").trim().toLowerCase() === "yes";
        if (!dt || !isYes) return;
        const mId = String(r["Member ID"] || "").trim();
        const mName = String(r["Member Name"] || "").trim();
        const mObj = members.find((m) => m.id === mId) || members.find((m) => m.name.toLowerCase() === mName.toLowerCase());
        if (!mObj) return;
        if (!Array.isArray(parsedHist[dt])) parsedHist[dt] = [];
        if (!parsedHist[dt].includes(mObj.id)) parsedHist[dt].push(mObj.id);
      });
      state.submissionHistory = parsedHist;
    }

    state.members = members;
    state.tasks = Array.from(taskMap.values());
    saveState(false);
    populateMemberAndPodDropdowns();
    renderCurrentView();
  }

  function exportExcelDownload() {
    if (!ensureXlsxLoaded()) return;
    const wb = buildWorkbook();
    const filename = `team-progress-${getTodayISO()}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(`Exported ${filename}`);
  }

  async function linkLocalExcelFile() {
    if (!ensureXlsxLoaded()) return;
    if (!window.showOpenFilePicker || !window.showSaveFilePicker) {
      alert("Direct local file linking works in Chrome/Edge. You can use Export .xlsx and Import .xlsx in any browser.");
      return;
    }

    const openExisting = confirm(
      "Click OK to OPEN an existing .xlsx file on your PC/OneDrive.\nClick Cancel to CREATE a new linked .xlsx file."
    );

    try {
      if (openExisting) {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: "Excel Workbook", accept: { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] } }],
        });
        linkedFileHandle = handle;
        const file = await handle.getFile();
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        parseWorkbookIntoState(wb);
        document.getElementById("btnSaveLinked").classList.remove("hidden");
        updateSyncBadge(`Linked: ${handle.name}`, true);
        showToast(`Loaded & linked ${handle.name}`);
      } else {
        const handle = await window.showSaveFilePicker({
          suggestedName: `team-progress.xlsx`,
          types: [{ description: "Excel Workbook", accept: { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] } }],
        });
        linkedFileHandle = handle;
        await saveToLinkedExcel();
        document.getElementById("btnSaveLinked").classList.remove("hidden");
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error(err);
        showToast("Could not link Excel file.");
      }
    }
  }

  async function saveToLinkedExcel() {
    if (!linkedFileHandle || !ensureXlsxLoaded()) return;
    try {
      const wb = buildWorkbook();
      const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const writable = await linkedFileHandle.createWritable();
      await writable.write(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      await writable.close();
      updateSyncBadge(`Saved: ${linkedFileHandle.name}`, true);
      showToast(`Saved directly to ${linkedFileHandle.name}`);
    } catch (err) {
      console.error(err);
      showToast("Failed to save to linked Excel file.");
    }
  }

  // ---- TEAM ROSTER MODAL ----
  function openTeamModal() {
    const editor = document.getElementById("teamRosterEditor");
    editor.innerHTML = `
      <div class="roster-row roster-header">
        <span>#</span>
        <span>Name</span>
        <span>Location</span>
        <span>Role</span>
        <span>Project (optional)</span>
        <span></span>
      </div>
    `;
    state.members.forEach((m, i) => appendRosterRow(m, i + 1));
    document.getElementById("teamModal").classList.remove("hidden");
  }

  function appendRosterRow(member, index) {
    const editor = document.getElementById("teamRosterEditor");
    const row = document.createElement("div");
    row.className = "roster-row";
    row.dataset.memberId = member.id;
    row.innerHTML = `
      <span class="roster-index">${index}</span>
      <input type="text" class="roster-name" placeholder="Member Name" value="${escapeHtml(member.name)}" />
      <input type="text" class="roster-location" placeholder="Location" value="${escapeHtml(member.location || "Offshore")}" />
      <input type="text" class="roster-role" placeholder="Role" value="${escapeHtml(member.role || "")}" />
      <input type="text" class="roster-project" placeholder="Project (blank = show Role)" value="${escapeHtml(member.project || "")}" />
      <button type="button" class="btn btn-ghost btn-sm btn-del-member" title="Remove member">&times;</button>
    `;
    row.querySelector(".btn-del-member").addEventListener("click", async () => {
      const dataRows = editor.querySelectorAll(".roster-row:not(.roster-header)");
      if (dataRows.length <= 1) {
        showToast("Team must have at least 1 member.");
        return;
      }
      const memberName = row.querySelector(".roster-name").value.trim() || "this member";
      const ok = await showConfirm({
        title: "Remove Team Member",
        message: `Are you sure you want to remove "${memberName}" from the team roster?`,
        confirmText: "Remove Member",
      });
      if (!ok) return;
      row.remove();
      editor.querySelectorAll(".roster-row:not(.roster-header)").forEach((r, idx) => {
        r.querySelector(".roster-index").textContent = idx + 1;
      });
    });
    editor.appendChild(row);
  }

  function saveTeamModal() {
    const rows = [...document.querySelectorAll("#teamRosterEditor .roster-row:not(.roster-header)")];
    const updated = [];
    rows.forEach((r, idx) => {
      const name = r.querySelector(".roster-name").value.trim();
      const location = r.querySelector(".roster-location").value.trim() || "Offshore";
      const role = r.querySelector(".roster-role").value.trim();
      const project = r.querySelector(".roster-project").value.trim();
      if (name) {
        updated.push({
          id: r.dataset.memberId || uid(`m${idx + 1}`),
          name,
          location,
          role,
          project,
        });
      }
    });
    if (updated.length === 0) {
      showToast("Please keep at least one team member.");
      return;
    }
    state.members = updated;
    saveState();
    populateMemberAndPodDropdowns();
    document.getElementById("teamModal").classList.add("hidden");
    renderCurrentView();
    showToast(`Saved ${updated.length} team members.`);
  }

  function renderCurrentView() {
    renderSidebar();
    const activeTab = document.querySelector(".tab-btn.active");
    const view = activeTab ? activeTab.dataset.view : "entry";
    if (view === "entry") renderEntryView();
    if (view === "standup") renderStandupView();
    if (view === "board") renderBoardView();
    if (view === "manager") renderManagerView();
  }

  // ---- INIT & EVENT LISTENERS ----
  function init() {
    initTheme();
    populateMemberAndPodDropdowns();
    resetTaskForm();
    setupKanbanDragAndDrop();

    // Theme toggle
    const btnTheme = document.getElementById("btnThemeToggle");
    if (btnTheme) {
      btnTheme.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "light";
        applyTheme(current === "dark" ? "light" : "dark");
      });
    }

    // Sidebar controls
    const btnMobileSidebar = document.getElementById("btnMobileSidebar");
    const btnCloseSidebar = document.getElementById("btnCloseSidebar");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");
    const sidebarSearch = document.getElementById("sidebarMemberSearch");
    if (btnMobileSidebar) btnMobileSidebar.addEventListener("click", openMobileSidebar);
    if (btnCloseSidebar) btnCloseSidebar.addEventListener("click", closeMobileSidebar);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", closeMobileSidebar);
    if (sidebarSearch) sidebarSearch.addEventListener("input", renderSidebar);

    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Entry view events
    document.getElementById("entryMemberSelect").addEventListener("change", renderEntryView);
    document.getElementById("entryStatusFilter").addEventListener("change", renderEntryView);

    const taskNameInput = document.getElementById("taskNameInput");
    const taskToggleBtn = document.getElementById("btnToggleTaskDropdown");
    const taskMenu = document.getElementById("taskDropdownMenu");

    taskNameInput.addEventListener("focus", openTaskDropdown);
    taskNameInput.addEventListener("click", openTaskDropdown);
    taskNameInput.addEventListener("input", () => {
      updateTaskMatchHint();
      openTaskDropdown();
    });
    taskNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeTaskDropdown();
    });

    taskToggleBtn.addEventListener("click", () => {
      if (taskMenu.classList.contains("hidden")) {
        openTaskDropdown();
        taskNameInput.focus();
      } else {
        closeTaskDropdown();
      }
    });

    document.addEventListener("click", (e) => {
      const combobox = document.getElementById("taskCombobox");
      if (combobox && !combobox.contains(e.target)) {
        closeTaskDropdown();
      }
    });

    document.getElementById("btnAddSubtaskRow").addEventListener("click", () => addSubtaskFormRow());
    document.getElementById("btnResetForm").addEventListener("click", resetTaskForm);

    document.getElementById("taskForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const memberId = document.getElementById("entryMemberSelect").value;
      const taskName = document.getElementById("taskNameInput").value.trim();
      if (!taskName) return;

      const subRows = [...document.querySelectorAll("#subtaskRowsContainer .subtask-row")];
      const subtasks = subRows
        .map((row) => ({
          id: uid("sub"),
          name: row.querySelector(".st-name").value.trim(),
          startDate: row.querySelector(".st-start").value || getTodayISO(),
          endDate: row.querySelector(".st-end").value || getTodayISO(),
          status: row.querySelector(".st-status").value,
          remarks: row.querySelector(".st-remarks").value.trim(),
        }))
        .filter((s) => s.name);

      if (subtasks.length === 0) {
        showToast("Add at least one sub-task name.");
        return;
      }

      const existingTask = state.tasks.find(
        (t) => t.memberId === memberId && t.taskName.trim().toLowerCase() === taskName.toLowerCase()
      );

      if (existingTask) {
        existingTask.subtasks.push(...subtasks);
        existingTask.entryDate = getTodayISO();
        recordSubmission(memberId, existingTask.entryDate);
        saveState();
        resetTaskForm();
        renderEntryView();
        showToast(`Added ${subtasks.length} sub-task(s) to "${existingTask.taskName}".`);
      } else {
        const todayIso = getTodayISO();
        state.tasks.unshift({
          id: uid("task"),
          memberId,
          entryDate: todayIso,
          taskName,
          subtasks,
        });
        recordSubmission(memberId, todayIso);
        saveState();
        resetTaskForm();
        renderEntryView();
        showToast(`Saved "${taskName}" with ${subtasks.length} sub-task(s).`);
      }
    });

    // Stand-up filters
    document.getElementById("standupPodFilter").addEventListener("change", renderStandupView);
    document.getElementById("standupUpdatedFilter").addEventListener("change", renderStandupView);
    document.getElementById("standupSearch").addEventListener("input", renderStandupView);

    // Board filters
    document.getElementById("boardMemberFilter").addEventListener("change", renderBoardView);
    document.getElementById("boardPodFilter").addEventListener("change", renderBoardView);
    document.getElementById("boardSearch").addEventListener("input", renderBoardView);

    // Manager view events
    const saveManagerNotes = () => {
      const note = getTodayManagerNote();
      note.priorities = document.getElementById("notePriorities").value;
      note.blockers = document.getElementById("noteBlockers").value;
      note.followups = document.getElementById("noteFollowups").value;
      saveState();
    };
    document.getElementById("notePriorities").addEventListener("input", saveManagerNotes);
    document.getElementById("noteBlockers").addEventListener("input", saveManagerNotes);
    document.getElementById("noteFollowups").addEventListener("input", saveManagerNotes);
    document.getElementById("btnCopyDailySummary").addEventListener("click", copyDailySummaryToClipboard);
    document.getElementById("btnManagerExport").addEventListener("click", exportExcelDownload);

    // Day-by-Day Submission Tracker controls
    const histDateInput = document.getElementById("managerHistoryDate");
    const subFilter = document.getElementById("managerSubmissionFilter");
    if (histDateInput) {
      histDateInput.value = getTodayISO();
      histDateInput.addEventListener("change", renderManagerDayTracker);
    }
    if (subFilter) subFilter.addEventListener("change", renderManagerDayTracker);
    document.getElementById("btnPrevDay").addEventListener("click", () => {
      histDateInput.value = addDaysISO(histDateInput.value || getTodayISO(), -1);
      renderManagerDayTracker();
    });
    document.getElementById("btnNextDay").addEventListener("click", () => {
      histDateInput.value = addDaysISO(histDateInput.value || getTodayISO(), 1);
      renderManagerDayTracker();
    });
    document.getElementById("btnTodayDay").addEventListener("click", () => {
      histDateInput.value = getTodayISO();
      renderManagerDayTracker();
    });

    // Excel dropdown & controls
    const btnExcelMenu = document.getElementById("btnExcelMenu");
    const excelMenu = document.getElementById("excelDropdownMenu");
    const closeExcelMenu = () => {
      if (excelMenu) excelMenu.classList.add("hidden");
      if (btnExcelMenu) btnExcelMenu.setAttribute("aria-expanded", "false");
    };

    if (btnExcelMenu && excelMenu) {
      btnExcelMenu.addEventListener("click", (e) => {
        e.stopPropagation();
        const isHidden = excelMenu.classList.contains("hidden");
        excelMenu.classList.toggle("hidden", !isHidden);
        btnExcelMenu.setAttribute("aria-expanded", String(isHidden));
      });
      document.addEventListener("click", (e) => {
        const dd = document.getElementById("excelDropdown");
        if (dd && !dd.contains(e.target)) closeExcelMenu();
      });
    }

    document.getElementById("btnExportExcel").addEventListener("click", () => {
      closeExcelMenu();
      exportExcelDownload();
    });
    document.getElementById("btnLinkExcel").addEventListener("click", () => {
      closeExcelMenu();
      linkLocalExcelFile();
    });
    document.getElementById("btnSaveLinked").addEventListener("click", saveToLinkedExcel);

    document.getElementById("inputImportExcel").addEventListener("change", async (e) => {
      closeExcelMenu();
      const file = e.target.files[0];
      if (!file || !ensureXlsxLoaded()) return;
      try {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        parseWorkbookIntoState(wb);
        showToast(`Imported ${file.name}`);
      } catch (err) {
        console.error(err);
        showToast("Failed to read Excel file.");
      }
      e.target.value = "";
    });

    // Team modal controls
    document.getElementById("btnTeamSettings").addEventListener("click", openTeamModal);
    document.getElementById("btnCloseTeamModal").addEventListener("click", () => {
      document.getElementById("teamModal").classList.add("hidden");
    });
    document.querySelector("#teamModal .modal-backdrop").addEventListener("click", () => {
      document.getElementById("teamModal").classList.add("hidden");
    });
    document.getElementById("btnAddMember").addEventListener("click", () => {
      const count = document.querySelectorAll("#teamRosterEditor .roster-row:not(.roster-header)").length + 1;
      appendRosterRow({ id: uid("m"), name: `Member ${count}`, location: "Offshore", role: "Full stack Engineer", project: "" }, count);
    });
    document.getElementById("btnSaveTeam").addEventListener("click", saveTeamModal);

    document.getElementById("btnLoadSample").addEventListener("click", () => {
      state.tasks = createSampleTasks(state.members);
      saveState();
      document.getElementById("teamModal").classList.add("hidden");
      renderCurrentView();
      showToast("Sample tasks loaded.");
    });

    document.getElementById("btnClearData").addEventListener("click", async () => {
      const ok = await showConfirm({
        title: "Clear All Tasks",
        message: "Are you sure you want to delete all tasks and sub-tasks? Your team roster will be kept.",
        confirmText: "Clear All Tasks",
      });
      if (!ok) return;
      state.tasks = [];
      saveState();
      document.getElementById("teamModal").classList.add("hidden");
      renderCurrentView();
      showToast("All tasks cleared.");
    });

    // Confirm modal listeners
    document.getElementById("btnConfirmOk").addEventListener("click", () => closeConfirm(true));
    document.getElementById("btnConfirmCancel").addEventListener("click", () => closeConfirm(false));
    document.getElementById("btnCloseConfirmModal").addEventListener("click", () => closeConfirm(false));
    document.querySelector("#confirmModal .modal-backdrop").addEventListener("click", () => closeConfirm(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.getElementById("confirmModal").classList.contains("hidden")) {
        closeConfirm(false);
      }
    });

    renderEntryView();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
