(() => {
  const STORAGE_KEY = "team_progress_tracker_v3";
  const STATUSES = ["To Do", "In Progress", "In Review", "Done"];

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

  function statusClass(status) {
    switch (status) {
      case "In Progress": return "status-progress";
      case "In Review": return "status-review";
      case "Done": return "status-done";
      default: return "status-todo";
    }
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
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Failed to load saved state:", e);
    }
    return {
      members: defaultMembers(),
      tasks: [],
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
    badge.textContent = text;
    badge.classList.toggle("linked", Boolean(isLinked));
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function getMemberById(id) {
    return state.members.find((m) => m.id === id) || { id, name: "Unknown", location: "", role: "", project: "" };
  }

  function getUniqueGroups() {
    return [...new Set(state.members.map((m) => getMemberProjectOrRole(m)).filter(Boolean))].sort();
  }

  // ---- Navigation ----
  function switchView(viewName) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === viewName);
    });
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.toggle("active", v.id === `view-${viewName}`);
    });
    if (viewName === "entry") renderEntryView();
    if (viewName === "standup") renderStandupView();
    if (viewName === "board") renderBoardView();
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
    if (standupTab) standupTab.textContent = `Daily Stand-up (${state.members.length})`;
  }

  // ---- VIEW 1: DAILY ENTRY ----
  function addSubtaskFormRow(initial = {}) {
    const today = getTodayISO();
    const container = document.getElementById("subtaskRowsContainer");
    const row = document.createElement("div");
    row.className = "subtask-row";
    row.innerHTML = `
      <input type="text" class="st-name" placeholder="Sub-task name" value="${escapeHtml(initial.name || "")}" required />
      <input type="date" class="st-start" title="Start Date" value="${escapeHtml(initial.startDate || today)}" required />
      <input type="date" class="st-end" title="End Date" value="${escapeHtml(initial.endDate || today)}" required />
      <select class="st-status" title="Status">
        ${STATUSES.map((s) => `<option value="${s}" ${initial.status === s ? "selected" : ""}>${s}</option>`).join("")}
      </select>
      <input type="text" class="st-remarks" placeholder="Remarks (optional)" value="${escapeHtml(initial.remarks || "")}" />
      <button type="button" class="btn btn-ghost btn-sm btn-remove-row" title="Remove sub-task">&times;</button>
    `;
    row.querySelector(".btn-remove-row").addEventListener("click", () => {
      if (container.children.length > 1) {
        row.remove();
      } else {
        showToast("At least one sub-task is required.");
      }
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
              <td>
                <input type="text" class="inline-input edit-sub-name" value="${escapeHtml(sub.name)}" />
                ${overdueHtml}
              </td>
              <td><input type="date" class="inline-input edit-sub-start" value="${escapeHtml(sub.startDate)}" /></td>
              <td><input type="date" class="inline-input edit-sub-end" value="${escapeHtml(sub.endDate)}" /></td>
              <td>
                <select class="inline-input edit-sub-status">
                  ${STATUSES.map((s) => `<option value="${s}" ${sub.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </td>
              <td><input type="text" class="inline-input edit-sub-remarks" placeholder="Remarks..." value="${escapeHtml(sub.remarks || "")}" /></td>
              <td>
                <button type="button" class="btn btn-ghost btn-sm btn-del-sub" title="Delete sub-task">&times;</button>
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
          saveState();
        };

        tr.querySelector(".edit-sub-name").addEventListener("change", commitEdit);
        tr.querySelector(".edit-sub-start").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-end").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-status").addEventListener("change", () => { commitEdit(); renderEntryView(); });
        tr.querySelector(".edit-sub-remarks").addEventListener("change", commitEdit);

        tr.querySelector(".btn-del-sub").addEventListener("click", () => {
          task.subtasks = task.subtasks.filter((s) => s.id !== subId);
          task.entryDate = getTodayISO();
          saveState();
          renderEntryView();
          showToast("Sub-task removed.");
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
        saveState();
        renderEntryView();
        showToast("Sub-task added.");
      });

      card.querySelector(".btn-del-task").addEventListener("click", () => {
        if (!confirm(`Delete task "${task.taskName}" and all its sub-tasks?`)) return;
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
          <div>
            <div class="member-name">${escapeHtml(member.name)}</div>
            <span class="pod-pill" style="margin-top:3px;">${escapeHtml(getMemberProjectOrRole(member))}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="update-badge ${hasUpdated ? "yes" : "no"}">${hasUpdated ? "Updated Today" : "Pending"}</span>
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
            <span><strong>${escapeHtml(member.name)}</strong></span>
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
    row.querySelector(".btn-del-member").addEventListener("click", () => {
      const dataRows = editor.querySelectorAll(".roster-row:not(.roster-header)");
      if (dataRows.length <= 1) {
        showToast("Team must have at least 1 member.");
        return;
      }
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
    const activeTab = document.querySelector(".tab-btn.active");
    const view = activeTab ? activeTab.dataset.view : "entry";
    if (view === "entry") renderEntryView();
    if (view === "standup") renderStandupView();
    if (view === "board") renderBoardView();
  }

  // ---- INIT & EVENT LISTENERS ----
  function init() {
    populateMemberAndPodDropdowns();
    resetTaskForm();
    setupKanbanDragAndDrop();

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
        saveState();
        resetTaskForm();
        renderEntryView();
        showToast(`Added ${subtasks.length} sub-task(s) to "${existingTask.taskName}".`);
      } else {
        state.tasks.unshift({
          id: uid("task"),
          memberId,
          entryDate: getTodayISO(),
          taskName,
          subtasks,
        });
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

    // Excel controls
    document.getElementById("btnExportExcel").addEventListener("click", exportExcelDownload);
    document.getElementById("btnLinkExcel").addEventListener("click", linkLocalExcelFile);
    document.getElementById("btnSaveLinked").addEventListener("click", saveToLinkedExcel);

    document.getElementById("inputImportExcel").addEventListener("change", async (e) => {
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

    document.getElementById("btnClearData").addEventListener("click", () => {
      if (!confirm("Clear all tasks and sub-tasks? Your 14-member roster will be kept.")) return;
      state.tasks = [];
      saveState();
      document.getElementById("teamModal").classList.add("hidden");
      renderCurrentView();
      showToast("All tasks cleared.");
    });

    renderEntryView();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
