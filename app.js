(() => {
  const STORAGE_KEY = "team_progress_tracker_v3";
  const THEME_KEY = "team_pulse_theme";
  const STATUSES = ["To Do", "In Progress", "In Review", "Done"];
  const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_FULL = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

  function getWeekdayIndex(iso) {
    const [y, m, d] = String(iso || "").split("-").map(Number);
    if (!y || !m || !d) return -1;
    return new Date(y, m - 1, d).getDay();
  }

  function isWeekendISO(iso) {
    const wd = getWeekdayIndex(iso);
    return wd === 0 || wd === 6;
  }

  function getWeekdayShort(iso) {
    const wd = getWeekdayIndex(iso);
    return wd >= 0 ? WEEKDAY_SHORT[wd] : "";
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

  // ---- Date-wise Status History Helpers ----
  function ensureSubtaskStatusHistory(sub, fallbackDate) {
    if (!sub.statusHistory || typeof sub.statusHistory !== "object" || Array.isArray(sub.statusHistory)) {
      sub.statusHistory = {};
    }
    const status = STATUSES.includes(sub.status) ? sub.status : "To Do";
    if (Object.keys(sub.statusHistory).length === 0) {
      const seedDate = fallbackDate || sub.startDate || getTodayISO();
      sub.statusHistory[seedDate] = status;
    }
    return sub.statusHistory;
  }

  function recordSubtaskStatus(sub, newStatus, dateIso = getTodayISO()) {
    const resolved = STATUSES.includes(newStatus) ? newStatus : "To Do";
    if (!sub.statusHistory || typeof sub.statusHistory !== "object" || Array.isArray(sub.statusHistory)) {
      sub.statusHistory = {};
    }
    sub.status = resolved;
    sub.statusHistory[dateIso] = resolved;
  }

  function getSubtaskStatusForDate(sub, dateIso) {
    const hist = sub.statusHistory;
    if (!hist || typeof hist !== "object") {
      return sub.status || "To Do";
    }
    if (hist[dateIso]) return hist[dateIso];

    const dates = Object.keys(hist)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort((a, b) => a.localeCompare(b));
    if (dates.length === 0) return sub.status || "To Do";

    // Find the latest recorded status on or before dateIso
    let matched = null;
    for (let i = 0; i < dates.length; i++) {
      if (dates[i] <= dateIso) matched = hist[dates[i]];
      else break;
    }
    return matched || hist[dates[0]] || sub.status || "To Do";
  }

  function serializeStatusHistory(hist) {
    if (!hist || typeof hist !== "object") return "";
    return Object.keys(hist)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && hist[d])
      .sort((a, b) => a.localeCompare(b))
      .map((d) => `${d}: ${hist[d]}`)
      .join(" | ");
  }

  function parseStatusHistoryString(str) {
    const map = {};
    if (!str) return map;
    String(str)
      .split("|")
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((part) => {
        const idx = part.indexOf(":");
        if (idx === -1) return;
        const dt = part.slice(0, idx).trim();
        const st = part.slice(idx + 1).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dt) && STATUSES.includes(st)) {
          map[dt] = st;
        }
      });
    return map;
  }

  function normalizeTasksStatusHistory(tasks) {
    (tasks || []).forEach((task) => {
      (task.subtasks || []).forEach((sub) => {
        ensureSubtaskStatusHistory(sub, task.entryDate || sub.startDate || getTodayISO());
      });
    });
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
          normalizeTasksStatusHistory(parsed.tasks);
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

  // ---- Supabase Shared Cloud Persistence ----
  const SUPABASE_URL = "https://vvwirjrckheiidurswwd.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_GKFO7tE2y8flxwTAxePMOQ_GgLhsqOg";
  let supabaseClient = null;
  let cloudSyncTimer = null;
  let cloudSyncInFlight = false;
  let cloudSyncPending = false;
  let cloudReady = false;
  let syncedCloudIds = {
    members: new Set(),
    tasks: new Set(),
    subtasks: new Set(),
  };

  function getSupabaseClient() {
    if (supabaseClient) return supabaseClient;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    }
    return supabaseClient;
  }

  function snapshotCloudIdsFromState() {
    syncedCloudIds.members = new Set((state.members || []).map((m) => m.id));
    syncedCloudIds.tasks = new Set((state.tasks || []).map((t) => t.id));
    syncedCloudIds.subtasks = new Set(
      (state.tasks || []).flatMap((t) => (t.subtasks || []).map((s) => s.id))
    );
  }

  async function loadFromSupabase(showToastOnSuccess = false) {
    const sb = getSupabaseClient();
    if (!sb) {
      updateSyncBadge("Local only (offline)", false);
      return false;
    }

    updateSyncBadge("Loading cloud...", false);
    try {
      const [memRes, taskRes, subRes, notesRes, histRes] = await Promise.all([
        sb.from("team_members").select("*").order("sort_order", { ascending: true }),
        sb.from("tasks").select("*").order("entry_date", { ascending: false }),
        sb.from("subtasks").select("*").order("sort_order", { ascending: true }),
        sb.from("manager_notes").select("*"),
        sb.from("submission_history").select("*"),
      ]);

      const firstErr = memRes.error || taskRes.error || subRes.error || notesRes.error || histRes.error;
      if (firstErr) throw firstErr;

      const members = (memRes.data || []).map((m) => ({
        id: m.id,
        name: m.name,
        location: m.location || "Offshore",
        role: m.role || "",
        project: m.project || "",
      }));

      const subsByTask = new Map();
      (subRes.data || []).forEach((s) => {
        if (!subsByTask.has(s.task_id)) subsByTask.set(s.task_id, []);
        subsByTask.get(s.task_id).push({
          id: s.id,
          name: s.name,
          startDate: s.start_date || "",
          endDate: s.end_date || "",
          status: STATUSES.includes(s.status) ? s.status : "To Do",
          statusHistory: (s.status_history && typeof s.status_history === "object") ? s.status_history : {},
          remarks: s.remarks || "",
        });
      });

      const tasks = (taskRes.data || []).map((t) => ({
        id: t.id,
        memberId: t.member_id,
        entryDate: t.entry_date || getTodayISO(),
        taskName: t.task_name,
        subtasks: subsByTask.get(t.id) || [],
      }));
      normalizeTasksStatusHistory(tasks);

      const managerNotes = {};
      (notesRes.data || []).forEach((n) => {
        if (!n.note_date) return;
        managerNotes[n.note_date] = {
          priorities: n.priorities || "",
          blockers: n.blockers || "",
          followups: n.followups || "",
        };
      });

      const submissionHistory = {};
      (histRes.data || []).forEach((h) => {
        if (!h.submission_date || !h.member_id) return;
        if (!Array.isArray(submissionHistory[h.submission_date])) {
          submissionHistory[h.submission_date] = [];
        }
        if (!submissionHistory[h.submission_date].includes(h.member_id)) {
          submissionHistory[h.submission_date].push(h.member_id);
        }
      });

      if (members.length > 0) {
        state.members = members;
      }
      state.tasks = tasks;
      state.managerNotes = managerNotes;
      state.submissionHistory = submissionHistory;

      cloudReady = true;
      snapshotCloudIdsFromState();
      saveState(false, false);
      populateMemberAndPodDropdowns();
      renderCurrentView();
      updateSyncBadge("Cloud synced", true);
      if (showToastOnSuccess) showToast("Synced latest data from Supabase.");
      return true;
    } catch (err) {
      console.error("Failed to load from Supabase:", err);
      updateSyncBadge("Offline (local cache)", false);
      if (showToastOnSuccess) showToast("Could not reach Supabase. Showing local cache.");
      return false;
    }
  }

  function scheduleCloudSync() {
    if (!getSupabaseClient()) return;
    clearTimeout(cloudSyncTimer);
    if (!linkedFileHandle) updateSyncBadge("Syncing...", false);
    cloudSyncTimer = setTimeout(() => {
      syncStateToSupabase();
    }, 500);
  }

  async function syncStateToSupabase() {
    const sb = getSupabaseClient();
    if (!sb) return;
    if (cloudSyncInFlight) {
      cloudSyncPending = true;
      return;
    }
    cloudSyncInFlight = true;
    cloudSyncPending = false;

    try {
      const nowIso = new Date().toISOString();

      // 1. Upsert members
      const memberRows = (state.members || []).map((m, idx) => ({
        id: m.id,
        name: m.name,
        location: m.location || "Offshore",
        role: m.role || "",
        project: m.project || "",
        sort_order: idx,
        updated_at: nowIso,
      }));
      if (memberRows.length > 0) {
        const { error } = await sb.from("team_members").upsert(memberRows, { onConflict: "id" });
        if (error) throw error;
      }

      // 2. Upsert tasks
      const taskRows = (state.tasks || []).map((t) => ({
        id: t.id,
        member_id: t.memberId,
        entry_date: t.entryDate || getTodayISO(),
        task_name: t.taskName || "Untitled Task",
        updated_at: nowIso,
      }));
      if (taskRows.length > 0) {
        const { error } = await sb.from("tasks").upsert(taskRows, { onConflict: "id" });
        if (error) throw error;
      }

      // 3. Upsert subtasks
      const subtaskRows = [];
      (state.tasks || []).forEach((t) => {
        (t.subtasks || []).forEach((s, idx) => {
          ensureSubtaskStatusHistory(s, t.entryDate || s.startDate || getTodayISO());
          subtaskRows.push({
            id: s.id,
            task_id: t.id,
            name: s.name || "",
            start_date: s.startDate || null,
            end_date: s.endDate || null,
            status: STATUSES.includes(s.status) ? s.status : "To Do",
            status_history: s.statusHistory || {},
            remarks: s.remarks || "",
            sort_order: idx,
            updated_at: nowIso,
          });
        });
      });
      if (subtaskRows.length > 0) {
        const { error } = await sb.from("subtasks").upsert(subtaskRows, { onConflict: "id" });
        if (error) throw error;
      }

      // 4. Upsert manager_notes
      const noteRows = Object.entries(state.managerNotes || {})
        .filter(([dt]) => /^\d{4}-\d{2}-\d{2}$/.test(dt))
        .map(([dt, n]) => ({
          note_date: dt,
          priorities: n.priorities || "",
          blockers: n.blockers || "",
          followups: n.followups || "",
          updated_at: nowIso,
        }));
      if (noteRows.length > 0) {
        const { error } = await sb.from("manager_notes").upsert(noteRows, { onConflict: "note_date" });
        if (error) throw error;
      }

      // 5. Upsert submission_history
      const validMemberIds = new Set((state.members || []).map((m) => m.id));
      const subHistRows = [];
      Object.entries(state.submissionHistory || {}).forEach(([dt, ids]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || !Array.isArray(ids)) return;
        ids.forEach((mId) => {
          if (validMemberIds.has(mId)) {
            subHistRows.push({ submission_date: dt, member_id: mId });
          }
        });
      });
      if (subHistRows.length > 0) {
        const { error } = await sb.from("submission_history").upsert(subHistRows, {
          onConflict: "submission_date,member_id",
          ignoreDuplicates: true,
        });
        if (error) throw error;
      }

      // 6. Delete removed rows (child -> parent order) only after initial cloud load
      if (cloudReady) {
        const currentSubIds = new Set(subtaskRows.map((s) => s.id));
        const deletedSubIds = [...syncedCloudIds.subtasks].filter((id) => !currentSubIds.has(id));
        if (deletedSubIds.length > 0) {
          const { error } = await sb.from("subtasks").delete().in("id", deletedSubIds);
          if (error) throw error;
        }

        const currentTaskIds = new Set(taskRows.map((t) => t.id));
        const deletedTaskIds = [...syncedCloudIds.tasks].filter((id) => !currentTaskIds.has(id));
        if (deletedTaskIds.length > 0) {
          const { error } = await sb.from("tasks").delete().in("id", deletedTaskIds);
          if (error) throw error;
        }

        const currentMemberIds = new Set(memberRows.map((m) => m.id));
        const deletedMemberIds = [...syncedCloudIds.members].filter((id) => !currentMemberIds.has(id));
        if (deletedMemberIds.length > 0) {
          const { error } = await sb.from("team_members").delete().in("id", deletedMemberIds);
          if (error) throw error;
        }
      }

      snapshotCloudIdsFromState();
      if (!linkedFileHandle) updateSyncBadge("Cloud synced", true);
    } catch (err) {
      console.error("Failed to sync to Supabase:", err);
      if (!linkedFileHandle) updateSyncBadge("Saved locally (sync retry)", false);
    } finally {
      cloudSyncInFlight = false;
      if (cloudSyncPending) {
        syncStateToSupabase();
      }
    }
  }

  function saveState(showSavedBadge = true, syncCloud = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error("Failed to save state to localStorage:", e);
    }
    if (syncCloud) {
      scheduleCloudSync();
    } else if (showSavedBadge && !linkedFileHandle) {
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
    const updatedSet = getSubmittedMemberIdsForDate(today);
    if (summaryEl) {
      summaryEl.textContent = `${updatedSet.size} / ${state.members.length} updated today`;
    }
    updateAttendanceTabBadge();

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
    if (viewName === "sheet") {
      renderSheetView();
      setTimeout(() => scrollSheetToToday(false), 30);
    }
    if (viewName === "manager") renderManagerView();
    if (viewName === "attendance") renderAttendanceView();
  }

  // ---- Populate Dropdowns ----
  function populateMemberAndPodDropdowns() {
    const entrySelect = document.getElementById("entryMemberSelect");
    const boardMemberSelect = document.getElementById("boardMemberFilter");
    const standupPodSelect = document.getElementById("standupPodFilter");
    const boardPodSelect = document.getElementById("boardPodFilter");
    const sheetPodSelect = document.getElementById("sheetPodFilter");
    const attendancePodSelect = document.getElementById("attendancePodFilter");

    const prevEntry = entrySelect.value;
    const prevBoardMember = boardMemberSelect.value;
    const prevStandupPod = standupPodSelect.value;
    const prevBoardPod = boardPodSelect.value;
    const prevSheetPod = sheetPodSelect ? sheetPodSelect.value : "ALL";
    const prevAttendancePod = attendancePodSelect ? attendancePodSelect.value : "ALL";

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
    if (sheetPodSelect) sheetPodSelect.innerHTML = groupOpts;
    if (attendancePodSelect) attendancePodSelect.innerHTML = groupOpts;
    if (prevStandupPod) standupPodSelect.value = prevStandupPod;
    if (prevBoardPod) boardPodSelect.value = prevBoardPod;
    if (attendancePodSelect && prevAttendancePod) attendancePodSelect.value = prevAttendancePod;
    if (sheetPodSelect && prevSheetPod) sheetPodSelect.value = prevSheetPod;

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
          const prevStatus = subObj.status;
          const nextStatus = tr.querySelector(".edit-sub-status").value;
          const todayIso = getTodayISO();
          subObj.name = tr.querySelector(".edit-sub-name").value.trim() || subObj.name;
          subObj.startDate = tr.querySelector(".edit-sub-start").value;
          subObj.endDate = tr.querySelector(".edit-sub-end").value;
          subObj.remarks = tr.querySelector(".edit-sub-remarks").value.trim();
          ensureSubtaskStatusHistory(subObj, task.entryDate || subObj.startDate || todayIso);
          if (nextStatus !== prevStatus || !subObj.statusHistory[todayIso]) {
            recordSubtaskStatus(subObj, nextStatus, todayIso);
          } else {
            subObj.status = nextStatus;
          }
          task.entryDate = todayIso;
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
    const todayIso = getTodayISO();
    ensureSubtaskStatusHistory(sub, task.entryDate || sub.startDate || todayIso);
    recordSubtaskStatus(sub, newStatus, todayIso);
    task.entryDate = todayIso;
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

  // ---- VIEW 3.5: MONTHLY SHEET (EXCEL-STYLE MONTH TABS & DAY COLUMNS) ----
  const initNow = new Date();
  let sheetSelectedYear = initNow.getFullYear();
  let sheetSelectedMonth = initNow.getMonth(); // 0..11
  let sheetActiveCellMemberId = null;

  function getDaysInMonth(year, monthIndex) {
    const daysCount = new Date(year, monthIndex + 1, 0).getDate();
    const mm = String(monthIndex + 1).padStart(2, "0");
    const list = [];
    for (let d = 1; d <= daysCount; d++) {
      const dd = String(d).padStart(2, "0");
      const dt = new Date(year, monthIndex, d);
      const wdIdx = dt.getDay();
      const weekday = WEEKDAY_SHORT[wdIdx];
      list.push({
        day: d,
        dd,
        iso: `${year}-${mm}-${dd}`,
        weekday,
        isWeekend: wdIdx === 0 || wdIdx === 6,
        headerLabel: `${dd} ${weekday}`,
      });
    }
    return list;
  }

  function getSheetDisplayMode() {
    const sel = document.getElementById("sheetModeSelect");
    return sel ? sel.value : "active";
  }

  function getMemberDayEntries(memberId, dateIso, mode = "active") {
    const entries = [];
    state.tasks.forEach((task) => {
      if (task.memberId !== memberId) return;
      const isEntryDay = task.entryDate === dateIso;
      if (!task.subtasks || task.subtasks.length === 0) {
        if (isEntryDay) {
          entries.push({
            taskId: task.id,
            taskName: task.taskName,
            subtaskId: "",
            subtaskName: "",
            status: "To Do",
            remarks: "",
            startDate: task.entryDate,
            endDate: task.entryDate,
            entryDate: task.entryDate,
          });
        }
        return;
      }

      task.subtasks.forEach((sub) => {
        const hasHistoryOnDate = Boolean(
          sub.statusHistory && Object.prototype.hasOwnProperty.call(sub.statusHistory, dateIso)
        );
        let matches = false;
        if (mode === "logged") {
          matches = isEntryDay || hasHistoryOnDate;
        } else {
          const inSpan = Boolean(sub.startDate && sub.endDate && sub.startDate <= dateIso && dateIso <= sub.endDate);
          const onStart = Boolean(sub.startDate && sub.startDate === dateIso);
          matches = isEntryDay || hasHistoryOnDate || inSpan || onStart;
        }
        if (matches) {
          entries.push({
            taskId: task.id,
            taskName: task.taskName,
            subtaskId: sub.id,
            subtaskName: sub.name,
            status: getSubtaskStatusForDate(sub, dateIso),
            statusHistory: sub.statusHistory || {},
            remarks: sub.remarks || "",
            startDate: sub.startDate || "",
            endDate: sub.endDate || "",
            entryDate: task.entryDate || "",
          });
        }
      });
    });
    return entries;
  }

  function formatDayEntriesForExcel(entries, isSubmitted) {
    if (entries.length === 0) {
      return isSubmitted ? "Submitted" : "";
    }
    return entries
      .map((e) => {
        const label = e.subtaskName ? `${e.taskName}: ${e.subtaskName}` : e.taskName;
        return `${label} [${e.status}]`;
      })
      .join("\n");
  }

  function getMonthActivityCount(year, monthIndex, mode) {
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    let count = 0;
    const days = getDaysInMonth(year, monthIndex);
    const firstIso = days[0].iso;
    const lastIso = days[days.length - 1].iso;

    state.tasks.forEach((task) => {
      if (mode === "logged") {
        const entryInMonth = task.entryDate && task.entryDate.startsWith(prefix);
        if (!task.subtasks || task.subtasks.length === 0) {
          if (entryInMonth) count += 1;
          return;
        }
        task.subtasks.forEach((sub) => {
          const histInMonth = Object.keys(sub.statusHistory || {}).some((d) => d.startsWith(prefix));
          if (entryInMonth || histInMonth) count += 1;
        });
      } else {
        const entryInMonth = task.entryDate && task.entryDate.startsWith(prefix);
        if (!task.subtasks || task.subtasks.length === 0) {
          if (entryInMonth) count += 1;
          return;
        }
        task.subtasks.forEach((sub) => {
          const histInMonth = Object.keys(sub.statusHistory || {}).some((d) => d.startsWith(prefix));
          const overlaps =
            entryInMonth ||
            histInMonth ||
            (sub.startDate && sub.startDate.startsWith(prefix)) ||
            (sub.endDate && sub.endDate.startsWith(prefix)) ||
            (sub.startDate && sub.endDate && sub.startDate <= lastIso && sub.endDate >= firstIso);
          if (overlaps) count += 1;
        });
      }
    });
    return count;
  }

  function collectWorkbookMonths() {
    const monthSet = new Set();
    const today = getTodayISO();
    monthSet.add(today.slice(0, 7));
    monthSet.add(`${sheetSelectedYear}-${String(sheetSelectedMonth + 1).padStart(2, "0")}`);

    const addIsoMonth = (iso) => {
      if (typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        monthSet.add(iso.slice(0, 7));
      }
    };

    state.tasks.forEach((task) => {
      addIsoMonth(task.entryDate);
      (task.subtasks || []).forEach((sub) => {
        addIsoMonth(sub.startDate);
        addIsoMonth(sub.endDate);
        Object.keys(sub.statusHistory || {}).forEach(addIsoMonth);
        if (
          sub.startDate &&
          sub.endDate &&
          /^\d{4}-\d{2}-\d{2}$/.test(sub.startDate) &&
          /^\d{4}-\d{2}-\d{2}$/.test(sub.endDate) &&
          sub.startDate <= sub.endDate
        ) {
          let [sy, sm] = sub.startDate.split("-").map(Number);
          const [ey, em] = sub.endDate.split("-").map(Number);
          let guard = 0;
          while ((sy < ey || (sy === ey && sm <= em)) && guard < 12) {
            monthSet.add(`${sy}-${String(sm).padStart(2, "0")}`);
            sm += 1;
            if (sm > 12) {
              sm = 1;
              sy += 1;
            }
            guard += 1;
          }
        }
      });
    });

    Object.keys(state.submissionHistory || {}).forEach(addIsoMonth);
    Object.keys(state.managerNotes || {}).forEach(addIsoMonth);

    return [...monthSet].sort((a, b) => a.localeCompare(b));
  }

  function openSheetCellModal(memberId, dateIso) {
    const member = getMemberById(memberId);
    const mode = getSheetDisplayMode();
    const entries = getMemberDayEntries(memberId, dateIso, mode);
    const submitted = getSubmittedMemberIdsForDate(dateIso).has(memberId);
    sheetActiveCellMemberId = memberId;

    const [y, m, d] = dateIso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const prettyDate = `${WEEKDAY_SHORT[dt.getDay()]}, ${String(d).padStart(2, "0")} ${MONTH_FULL[m - 1]} ${y}`;

    document.getElementById("sheetCellModalTitle").textContent = `${member.name} — ${prettyDate}`;
    document.getElementById("sheetCellModalSubtitle").textContent = `${getMemberProjectOrRole(member)} · ${member.location || "Offshore"}`;

    const body = document.getElementById("sheetCellModalBody");
    if (entries.length === 0) {
      body.innerHTML = `
        <div class="empty-state">
          ${submitted
            ? "Marked as submitted on this day, with no specific task rows matched."
            : "No tasks or sub-tasks logged for this employee on this day."}
        </div>
      `;
    } else {
      body.innerHTML = entries
        .map((e) => {
          const histEntries = Object.keys(e.statusHistory || {})
            .filter((dt) => /^\d{4}-\d{2}-\d{2}$/.test(dt))
            .sort((a, b) => a.localeCompare(b));
          const timelineHtml = histEntries.length
            ? `
              <div class="sheet-status-timeline">
                <span class="timeline-label">Status History:</span>
                ${histEntries
                  .map((dt) => `
                    <span class="timeline-chip ${dt === dateIso ? "is-selected-day" : ""}">
                      <strong>${escapeHtml(dt)}</strong>: ${escapeHtml(e.statusHistory[dt])}
                    </span>
                  `)
                  .join('<span class="timeline-arrow">&rarr;</span>')}
              </div>
            `
            : "";
          return `
            <div class="sheet-detail-item">
              <div class="sheet-detail-top">
                <div>
                  <div class="sheet-detail-task">${escapeHtml(e.taskName)}</div>
                  ${e.subtaskName ? `<div class="sheet-detail-sub">${escapeHtml(e.subtaskName)}</div>` : ""}
                </div>
                <span class="status-pill ${statusClass(e.status)}">${escapeHtml(e.status)}</span>
              </div>
              <div class="sheet-detail-meta">
                ${e.startDate || e.endDate ? `<span>Schedule: ${escapeHtml(e.startDate || "—")} → ${escapeHtml(e.endDate || "—")}</span>` : ""}
                ${e.entryDate ? `<span>Last Updated: ${escapeHtml(e.entryDate)}</span>` : ""}
              </div>
              ${timelineHtml}
              ${e.remarks ? `<div class="subtask-remarks">${escapeHtml(e.remarks)}</div>` : ""}
            </div>
          `;
        })
        .join("");
    }

    document.getElementById("sheetCellModal").classList.remove("hidden");
  }

  function closeSheetCellModal() {
    document.getElementById("sheetCellModal").classList.add("hidden");
  }

  function scrollSheetToToday(smooth = true) {
    const container = document.getElementById("sheetGridScroll");
    if (!container) return;
    const todayTh = container.querySelector("th.is-today");
    if (!todayTh) return;
    const targetLeft = Math.max(0, todayTh.offsetLeft - 340);
    container.scrollTo({ left: targetLeft, behavior: smooth ? "smooth" : "auto" });
  }

  function renderSheetMonthTabs() {
    const tabsEl = document.getElementById("sheetMonthTabs");
    if (!tabsEl) return;
    const mode = getSheetDisplayMode();
    const todayIso = getTodayISO();
    const todayYm = todayIso.slice(0, 7);

    tabsEl.innerHTML = MONTH_SHORT.map((shortName, idx) => {
      const ym = `${sheetSelectedYear}-${String(idx + 1).padStart(2, "0")}`;
      const isActive = idx === sheetSelectedMonth;
      const isCurrent = ym === todayYm;
      const actCount = getMonthActivityCount(sheetSelectedYear, idx, mode);
      return `
        <button
          type="button"
          class="excel-month-tab ${isActive ? "active" : ""} ${isCurrent ? "is-current-month" : ""}"
          data-month-index="${idx}"
          role="tab"
          aria-selected="${isActive}"
          title="${MONTH_FULL[idx]} ${sheetSelectedYear}${actCount ? ` (${actCount} active items)` : ""}"
        >
          <span>${shortName} ${sheetSelectedYear}</span>
          ${actCount > 0 ? `<span class="sheet-tab-dot" title="${actCount} items">${actCount}</span>` : ""}
        </button>
      `;
    }).join("");

    tabsEl.querySelectorAll(".excel-month-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        sheetSelectedMonth = Number(btn.dataset.monthIndex);
        renderSheetView();
      });
    });
  }

  function renderSheetView() {
    const table = document.getElementById("monthlySheetTable");
    if (!table) return;

    const today = getTodayISO();
    const mode = getSheetDisplayMode();
    const podFilter = document.getElementById("sheetPodFilter")?.value || "ALL";
    const query = (document.getElementById("sheetSearch")?.value || "").trim().toLowerCase();

    const titleEl = document.getElementById("sheetTitleHeading");
    const yearEl = document.getElementById("sheetYearLabel");
    if (titleEl) titleEl.textContent = `Monthly Sheet — ${MONTH_FULL[sheetSelectedMonth]} ${sheetSelectedYear}`;
    if (yearEl) yearEl.textContent = String(sheetSelectedYear);

    renderSheetMonthTabs();

    const days = getDaysInMonth(sheetSelectedYear, sheetSelectedMonth);
    const daySubmittedSets = days.map((d) => getSubmittedMemberIdsForDate(d.iso));

    // Filter members by project/role and search query
    const filteredMembers = state.members.filter((m) => {
      const group = getMemberProjectOrRole(m);
      if (podFilter !== "ALL" && group !== podFilter) return false;
      if (!query) return true;
      if (
        m.name.toLowerCase().includes(query) ||
        group.toLowerCase().includes(query) ||
        (m.location || "").toLowerCase().includes(query)
      ) {
        return true;
      }
      // Also match if any entry in this month matches search
      return days.some((d) => {
        const entries = getMemberDayEntries(m.id, d.iso, mode);
        return entries.some(
          (e) =>
            e.taskName.toLowerCase().includes(query) ||
            e.subtaskName.toLowerCase().includes(query) ||
            e.status.toLowerCase().includes(query) ||
            e.remarks.toLowerCase().includes(query)
        );
      });
    });

    const headerCells = days
      .map((d) => {
        const isToday = d.iso === today;
        const cls = [
          "excel-day-th",
          d.isWeekend ? "is-weekend" : "",
          isToday ? "is-today" : "",
        ].filter(Boolean).join(" ");
        return `
          <th class="${cls}" data-date="${d.iso}" title="${d.iso}">
            <div class="day-th-num">${d.dd}</div>
            <div class="day-th-wd">${d.weekday}</div>
          </th>
        `;
      })
      .join("");

    const bodyRows = filteredMembers.length === 0
      ? `<tr><td colspan="${days.length + 3}" class="excel-empty-row">No matching employees for this filter.</td></tr>`
      : filteredMembers
          .map((m, rowIdx) => {
            const group = getMemberProjectOrRole(m);
            const dayCells = days
              .map((d, dIdx) => {
                const isToday = d.iso === today;
                const entries = getMemberDayEntries(m.id, d.iso, mode);
                const submitted = daySubmittedSets[dIdx].has(m.id);
                const tdCls = [
                  "excel-day-cell",
                  d.isWeekend ? "is-weekend" : "",
                  isToday ? "is-today" : "",
                  entries.length > 0 ? "has-entries" : "",
                ].filter(Boolean).join(" ");

                let cellContent = `<span class="excel-empty-dash">—</span>`;
                if (entries.length > 0) {
                  const maxVisible = 3;
                  const visible = entries.slice(0, maxVisible);
                  const moreCount = entries.length - visible.length;
                  cellContent =
                    `<div class="excel-cell-items">` +
                    visible
                      .map((e) => {
                        const label = e.subtaskName ? `${e.taskName}: ${e.subtaskName}` : e.taskName;
                        return `
                          <div class="excel-entry-chip ${statusClass(e.status)}" title="${escapeHtml(`${label} [${e.status}]`)}">
                            <span class="excel-entry-text">${escapeHtml(label)}</span>
                            <span class="excel-entry-status">${escapeHtml(e.status)}</span>
                          </div>
                        `;
                      })
                      .join("") +
                    (moreCount > 0 ? `<div class="excel-more-tag">+${moreCount} more</div>` : "") +
                    `</div>`;
                } else if (submitted) {
                  cellContent = `<span class="excel-submitted-tag">✓ Submitted</span>`;
                }

                return `<td class="${tdCls}" data-member-id="${escapeHtml(m.id)}" data-date="${d.iso}" title="Click to view details">${cellContent}</td>`;
              })
              .join("");

            return `
              <tr>
                <td class="excel-sticky-col col-idx">${rowIdx + 1}</td>
                <td class="excel-sticky-col col-emp">
                  <div class="excel-emp-cell">
                    <span class="avatar avatar-sm" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
                    <span class="excel-emp-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</span>
                  </div>
                </td>
                <td class="excel-sticky-col col-proj">
                  <span class="project-pill" title="${escapeHtml(group)}">${escapeHtml(group)}</span>
                </td>
                ${dayCells}
              </tr>
            `;
          })
          .join("");

    table.innerHTML = `
      <thead>
        <tr>
          <th class="excel-sticky-col col-idx">#</th>
          <th class="excel-sticky-col col-emp">Employee</th>
          <th class="excel-sticky-col col-proj">Project / Role</th>
          ${headerCells}
        </tr>
      </thead>
      <tbody>
        ${bodyRows}
      </tbody>
    `;

    table.querySelectorAll("td.excel-day-cell").forEach((td) => {
      td.addEventListener("click", () => {
        openSheetCellModal(td.dataset.memberId, td.dataset.date);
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

    const updatedSet = getSubmittedMemberIdsForDate(today);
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

    const selectedIsWeekend = isWeekendISO(selectedDate);
    const selectedWd = getWeekdayShort(selectedDate);

    if (summaryBar) {
      summaryBar.innerHTML = `
        <span class="today-chip ${selectedIsWeekend ? "weekend-chip" : ""}">Date: ${escapeHtml(selectedDate)} (${escapeHtml(selectedWd)})</span>
        ${selectedIsWeekend ? `<span class="weekend-badge">Weekend</span>` : ""}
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
      .map((d) => {
        const wknd = isWeekendISO(d);
        const wd = getWeekdayShort(d);
        return `
        <th class="${wknd ? "is-weekend" : ""}">
          <button type="button" class="matrix-date-btn ${d === selectedDate ? "selected" : ""} ${wknd ? "is-weekend" : ""}" data-date="${d}" title="${d} (${wd})${wknd ? " — Weekend" : ""}">
            <span class="matrix-date-num">${escapeHtml(formatShortDate(d))}</span>
            <span class="matrix-date-wd">${escapeHtml(wd)}</span>
          </button>
        </th>
      `;
      })
      .join("");

    const bodyRows = state.members
      .map((m) => {
        const marks = daySets
          .map((set, idx) => {
            const d = days[idx];
            const wknd = isWeekendISO(d);
            const ok = set.has(m.id);
            return `<td class="${wknd ? "is-weekend" : ""}"><span class="matrix-mark ${ok ? "yes" : "no"}" title="${escapeHtml(m.name)} on ${d} (${getWeekdayShort(d)}): ${ok ? "Submitted" : "Not Submitted"}">${ok ? "✓" : "—"}</span></td>`;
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

  // ---- VIEW 5: MISSED TODAY / DAILY ATTENDANCE ----
  function updateAttendanceTabBadge() {
    const badge = document.getElementById("tabMissedBadge");
    if (!badge) return;
    const today = getTodayISO();
    if (isWeekendISO(today)) {
      badge.classList.add("hidden");
      return;
    }
    const submittedToday = getSubmittedMemberIdsForDate(today);
    const missedCount = state.members.filter((m) => !submittedToday.has(m.id)).length;
    badge.textContent = String(missedCount);
    badge.classList.toggle("hidden", missedCount === 0);
  }

  function getMemberLastSubmittedDate(memberId, upToDateIso = getTodayISO()) {
    let latest = "";
    Object.entries(state.submissionHistory || {}).forEach(([dt, ids]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt > upToDateIso) return;
      if (Array.isArray(ids) && ids.includes(memberId) && dt > latest) {
        latest = dt;
      }
    });
    state.tasks.forEach((t) => {
      if (t.memberId === memberId && t.entryDate && t.entryDate <= upToDateIso && t.entryDate > latest) {
        latest = t.entryDate;
      }
    });
    return latest;
  }

  function getMemberConsecutiveMissedWorkdays(memberId, endDateIso) {
    let streak = 0;
    let cursor = endDateIso;
    for (let i = 0; i < 45; i++) {
      if (!isWeekendISO(cursor)) {
        const subSet = getSubmittedMemberIdsForDate(cursor);
        if (subSet.has(memberId)) break;
        streak++;
      }
      cursor = addDaysISO(cursor, -1);
    }
    return streak;
  }

  function getAttendanceDateRange(endDateIso, rangeVal, hideWeekends) {
    const count = Number(rangeVal) || 14;
    const dates = [];
    let cursor = endDateIso;
    if (hideWeekends) {
      let guard = 0;
      while (dates.length < count && guard < 90) {
        if (!isWeekendISO(cursor)) dates.unshift(cursor);
        cursor = addDaysISO(cursor, -1);
        guard++;
      }
      // If selected date itself is a weekend, keep it visible at the end so user sees what they selected
      if (isWeekendISO(endDateIso) && !dates.includes(endDateIso)) {
        dates.push(endDateIso);
      }
    } else {
      for (let i = 0; i < count; i++) {
        dates.unshift(addDaysISO(endDateIso, -i));
      }
    }
    return dates;
  }

  function renderAttendanceView() {
    const dateInput = document.getElementById("attendanceDateInput");
    const rangeSelect = document.getElementById("attendanceRangeSelect");
    const podFilterEl = document.getElementById("attendancePodFilter");
    const statusFilterEl = document.getElementById("attendanceStatusFilter");
    const searchEl = document.getElementById("attendanceSearch");
    const hideWeekendsEl = document.getElementById("attendanceHideWeekends");

    const kpisEl = document.getElementById("attendanceKpis");
    const subtitleEl = document.getElementById("attendanceSubtitle");
    const missedHeadingEl = document.getElementById("attendanceMissedHeading");
    const missedSubtextEl = document.getElementById("attendanceMissedSubtext");
    const missedCountBadgeEl = document.getElementById("attendanceMissedCountBadge");
    const weekendTagEl = document.getElementById("attendanceWeekendTag");
    const spotlightCard = document.querySelector("#view-attendance .attendance-spotlight");
    const missedGridEl = document.getElementById("attendanceMissedGrid");
    const matrixTableEl = document.getElementById("attendanceMatrixTable");
    if (!dateInput || !matrixTableEl) return;

    const today = getTodayISO();
    if (!dateInput.value) dateInput.value = today;
    const selectedDate = dateInput.value;
    const selectedWd = getWeekdayShort(selectedDate);
    const selectedIsWeekend = isWeekendISO(selectedDate);
    const rangeVal = rangeSelect ? rangeSelect.value : "14";
    const podFilter = podFilterEl ? podFilterEl.value : "ALL";
    const statusFilter = statusFilterEl ? statusFilterEl.value : "ALL";
    const query = (searchEl ? searchEl.value : "").trim().toLowerCase();
    const hideWeekends = hideWeekendsEl ? hideWeekendsEl.checked : true;

    const dates = getAttendanceDateRange(selectedDate, rangeVal, hideWeekends);
    const workdaysInRange = dates.filter((d) => !isWeekendISO(d));
    const dateSubmittedMap = new Map(dates.map((d) => [d, getSubmittedMemberIdsForDate(d)]));
    const selectedSubmittedSet = getSubmittedMemberIdsForDate(selectedDate);

    // Filter members by project + search (for both KPIs/spotlight and matrix)
    const baseMembers = state.members.filter((m) => {
      const group = getMemberProjectOrRole(m);
      if (podFilter !== "ALL" && group !== podFilter) return false;
      if (query) {
        const hay = `${m.name} ${group} ${m.role || ""} ${m.location || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const missedOnSelected = baseMembers.filter((m) => !selectedSubmittedSet.has(m.id));
    const submittedOnSelected = baseMembers.filter((m) => selectedSubmittedSet.has(m.id));

    // Compute attendance stats across workdaysInRange
    let totalWorkdaySlots = 0;
    let totalWorkdaySubmitted = 0;
    let repeatMissCount = 0;
    const memberStats = new Map();

    baseMembers.forEach((m) => {
      let mSub = 0;
      let mMissed = 0;
      workdaysInRange.forEach((d) => {
        totalWorkdaySlots++;
        if (dateSubmittedMap.get(d).has(m.id)) {
          mSub++;
          totalWorkdaySubmitted++;
        } else {
          mMissed++;
        }
      });
      const rate = workdaysInRange.length ? Math.round((mSub / workdaysInRange.length) * 100) : 100;
      const streak = getMemberConsecutiveMissedWorkdays(m.id, selectedDate);
      const lastSub = getMemberLastSubmittedDate(m.id, selectedDate);
      if (mMissed >= 2) repeatMissCount++;
      memberStats.set(m.id, { submitted: mSub, missed: mMissed, rate, streak, lastSub });
    });

    const selectedRate = baseMembers.length ? Math.round((submittedOnSelected.length / baseMembers.length) * 100) : 0;
    const avgRate = totalWorkdaySlots ? Math.round((totalWorkdaySubmitted / totalWorkdaySlots) * 100) : 100;

    if (subtitleEl) {
      subtitleEl.textContent = `${selectedDate} (${selectedWd}) — ${submittedOnSelected.length} submitted, ${missedOnSelected.length} missed out of ${baseMembers.length} member(s)`;
    }

    if (kpisEl) {
      kpisEl.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Missed on ${escapeHtml(formatShortDate(selectedDate))}</div>
          <div class="kpi-value ${missedOnSelected.length && !selectedIsWeekend ? "danger" : "success"}">${missedOnSelected.length} / ${baseMembers.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Submitted on ${escapeHtml(formatShortDate(selectedDate))}</div>
          <div class="kpi-value primary">${submittedOnSelected.length} / ${baseMembers.length} <span style="font-size:13px;font-weight:600;color:var(--muted);">(${selectedRate}%)</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Avg Workday Attendance</div>
          <div class="kpi-value ${avgRate >= 80 ? "success" : "primary"}">${avgRate}% <span style="font-size:12px;font-weight:600;color:var(--muted);">(${workdaysInRange.length}d)</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">2+ Missed Workdays</div>
          <div class="kpi-value ${repeatMissCount ? "danger" : "success"}">${repeatMissCount}</div>
        </div>
      `;
    }

    // Missed Spotlight Card
    if (missedHeadingEl) {
      missedHeadingEl.textContent =
        selectedDate === today
          ? `Missed Today (${selectedDate}, ${selectedWd})`
          : `Missed on ${selectedDate} (${selectedWd})`;
    }
    if (missedSubtextEl) {
      missedSubtextEl.textContent = selectedIsWeekend
        ? "This date falls on a weekend — no daily check-in expected."
        : "Members with no submission recorded in Supabase / local history for this date.";
    }
    if (weekendTagEl) weekendTagEl.classList.toggle("hidden", !selectedIsWeekend);
    if (missedCountBadgeEl) {
      missedCountBadgeEl.textContent = `${missedOnSelected.length} missed`;
      missedCountBadgeEl.className = `update-badge ${missedOnSelected.length === 0 || selectedIsWeekend ? "yes" : "no"}`;
    }
    if (spotlightCard) {
      spotlightCard.classList.toggle("all-clear", missedOnSelected.length === 0 && !selectedIsWeekend);
      spotlightCard.classList.toggle("is-weekend-day", selectedIsWeekend);
    }

    if (missedGridEl) {
      if (baseMembers.length === 0) {
        missedGridEl.innerHTML = `<div class="empty-state">No team members match the current filter.</div>`;
      } else if (missedOnSelected.length === 0) {
        missedGridEl.innerHTML = `<div class="hint" style="color:var(--success);font-weight:600;">All ${baseMembers.length} matching team members submitted on ${escapeHtml(selectedDate)}!</div>`;
      } else {
        // Sort missed members by longest missed streak first
        const sortedMissed = [...missedOnSelected].sort((a, b) => {
          const sa = memberStats.get(a.id)?.streak || 0;
          const sb = memberStats.get(b.id)?.streak || 0;
          return sb - sa;
        });

        missedGridEl.innerHTML = sortedMissed
          .map((m) => {
            const st = memberStats.get(m.id) || { streak: 0, lastSub: "" };
            const lastText = st.lastSub ? `Last: ${st.lastSub}` : "No prior submission";
            return `
              <div class="missed-member-card ${selectedIsWeekend ? "is-weekend-card" : ""}">
                <div class="missed-member-left">
                  <span class="avatar avatar-sm" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
                  <div class="missed-member-info">
                    <div class="missed-member-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</div>
                    <div class="missed-member-meta">
                      <span>${escapeHtml(getMemberProjectOrRole(m))}</span>
                      <span>&bull;</span>
                      <span>${escapeHtml(lastText)}</span>
                      ${!selectedIsWeekend && st.streak >= 2 ? `<span class="missed-streak-tag">${st.streak}d streak</span>` : ""}
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm btn-att-open" data-member-id="${escapeHtml(m.id)}">Open</button>
              </div>
            `;
          })
          .join("");
      }
    }

    // Apply Selected Day Status filter for the matrix rows
    const matrixMembers = baseMembers.filter((m) => {
      const didSubmit = selectedSubmittedSet.has(m.id);
      if (statusFilter === "MISSED" && didSubmit) return false;
      if (statusFilter === "SUBMITTED" && !didSubmit) return false;
      return true;
    });

    const dateHeaders = dates
      .map((d) => {
        const wknd = isWeekendISO(d);
        const wd = getWeekdayShort(d);
        const isSel = d === selectedDate;
        return `
          <th class="${wknd ? "is-weekend" : ""} ${isSel ? "is-selected-col" : ""}">
            <button type="button" class="matrix-date-btn ${isSel ? "selected" : ""} ${wknd ? "is-weekend" : ""}" data-date="${d}" title="${d} (${wd})${wknd ? " — Weekend" : ""}">
              <span class="matrix-date-num">${escapeHtml(formatShortDate(d))}</span>
              <span class="matrix-date-wd">${escapeHtml(wd)}</span>
            </button>
          </th>
        `;
      })
      .join("");

    const matrixRowsHtml =
      matrixMembers.length === 0
        ? `<tr><td colspan="${dates.length + 4}" class="empty-state">No members match this filter for ${escapeHtml(selectedDate)}.</td></tr>`
        : matrixMembers
            .map((m) => {
              const st = memberStats.get(m.id) || { submitted: 0, missed: 0, rate: 0, lastSub: "" };
              const rateCls = st.rate >= 85 ? "good" : st.rate >= 60 ? "warn" : "bad";
              const dayCells = dates
                .map((d) => {
                  const wknd = isWeekendISO(d);
                  const isSel = d === selectedDate;
                  const ok = dateSubmittedMap.get(d).has(m.id);
                  const markCls = ok ? "yes" : wknd ? "weekend" : "missed";
                  const markTxt = ok ? "✓" : wknd ? "—" : "✕";
                  const tip = `${m.name} on ${d} (${getWeekdayShort(d)}): ${ok ? "Submitted" : wknd ? "Weekend" : "Missed"} — click for details`;
                  return `
                    <td class="${wknd ? "is-weekend" : ""} ${isSel ? "is-selected-col" : ""}">
                      <button type="button" class="att-cell-btn" data-member-id="${escapeHtml(m.id)}" data-date="${d}" title="${escapeHtml(tip)}">
                        <span class="att-mark ${markCls}">${markTxt}</span>
                      </button>
                    </td>
                  `;
                })
                .join("");

              return `
                <tr>
                  <td class="att-sticky-member">
                    <div class="att-member-cell">
                      <span class="avatar avatar-sm" style="${getAvatarStyle(m.name)}">${escapeHtml(getInitials(m.name))}</span>
                      <div>
                        <div>${escapeHtml(m.name)}</div>
                        <div class="att-member-sub">${escapeHtml(getMemberProjectOrRole(m))}</div>
                      </div>
                    </div>
                  </td>
                  <td><span class="att-rate-pill ${rateCls}">${st.rate}%</span></td>
                  <td><strong style="color:${st.missed ? "var(--danger)" : "var(--success)"};">${st.missed}</strong></td>
                  <td style="color:var(--muted);font-size:11.5px;">${escapeHtml(st.lastSub || "—")}</td>
                  ${dayCells}
                </tr>
              `;
            })
            .join("");

    matrixTableEl.innerHTML = `
      <thead>
        <tr>
          <th class="att-sticky-member">Team Member</th>
          <th title="Workday attendance rate in window">Rate</th>
          <th title="Missed workdays in window">Missed</th>
          <th title="Most recent submission on or before selected date">Last Update</th>
          ${dateHeaders}
        </tr>
      </thead>
      <tbody>${matrixRowsHtml}</tbody>
    `;

    // Wire interactions
    document.querySelectorAll("#view-attendance .btn-att-open").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("entryMemberSelect").value = btn.dataset.memberId;
        switchView("entry");
      });
    });

    matrixTableEl.querySelectorAll(".matrix-date-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        dateInput.value = btn.dataset.date;
        renderAttendanceView();
      });
    });

    matrixTableEl.querySelectorAll(".att-cell-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        openSheetCellModal(btn.dataset.memberId, btn.dataset.date);
      });
    });
  }

  function copyMissedMembersToClipboard() {
    const dateInput = document.getElementById("attendanceDateInput");
    const podFilter = document.getElementById("attendancePodFilter")?.value || "ALL";
    const selectedDate = (dateInput && dateInput.value) || getTodayISO();
    const submittedSet = getSubmittedMemberIdsForDate(selectedDate);

    const missed = state.members.filter((m) => {
      if (podFilter !== "ALL" && getMemberProjectOrRole(m) !== podFilter) return false;
      return !submittedSet.has(m.id);
    });

    const lines = [];
    lines.push(`Daily Update Check — ${selectedDate} (${getWeekdayShort(selectedDate)})`);
    if (missed.length === 0) {
      lines.push("All team members have submitted their daily update!");
    } else {
      lines.push(`Pending / Missed (${missed.length}):`);
      missed.forEach((m) => {
        const lastSub = getMemberLastSubmittedDate(m.id, selectedDate);
        lines.push(`- ${m.name} (${getMemberProjectOrRole(m)})${lastSub ? ` — last update: ${lastSub}` : ""}`);
      });
    }

    const text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`Copied ${missed.length} missed member(s) to clipboard!`),
        () => showToast("Could not copy automatically.")
      );
    } else {
      prompt("Copy missed list:", text);
    }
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
    const mode = getSheetDisplayMode();

    // Month-wise sheets FIRST (e.g., "Dec 2026"): day-wise columns, one row per employee
    const workbookMonths = collectWorkbookMonths();
    workbookMonths.forEach((ym) => {
      const [yearStr, monthStr] = ym.split("-");
      const year = Number(yearStr);
      const monthIdx = Number(monthStr) - 1;
      const days = getDaysInMonth(year, monthIdx);
      const daySubmittedSets = days.map((d) => getSubmittedMemberIdsForDate(d.iso));

      const monthRows = state.members.map((m) => {
        const row = {
          "Employee": m.name,
          "Project / Role": getMemberProjectOrRole(m),
          "Location": m.location || "",
        };
        days.forEach((d, idx) => {
          const entries = getMemberDayEntries(m.id, d.iso, mode);
          row[d.headerLabel] = formatDayEntriesForExcel(entries, daySubmittedSets[idx].has(m.id));
        });
        return row;
      });

      const emptyFallback = [{
        "Employee": "",
        "Project / Role": "",
        "Location": "",
        ...Object.fromEntries(days.map((d) => [d.headerLabel, ""])),
      }];

      const wsMonth = XLSX.utils.json_to_sheet(monthRows.length ? monthRows : emptyFallback);
      wsMonth["!cols"] = [
        { wch: 22 },
        { wch: 18 },
        { wch: 11 },
        ...days.map(() => ({ wch: 26 })),
      ];

      // Adjust row heights so multiline task/sub-task entries are readable
      const rowHeights = [{ hpt: 22 }];
      monthRows.forEach((r) => {
        let maxLines = 1;
        days.forEach((d) => {
          const val = String(r[d.headerLabel] || "");
          if (val) {
            const lines = val.split("\n").length;
            if (lines > maxLines) maxLines = lines;
          }
        });
        rowHeights.push({ hpt: Math.min(120, Math.max(20, maxLines * 16 + 4)) });
      });
      wsMonth["!rows"] = rowHeights;

      const sheetName = `${MONTH_SHORT[monthIdx]} ${year}`;
      XLSX.utils.book_append_sheet(wb, wsMonth, sheetName);
    });

    // Sheet: Team_Progress (1 row per sub-task)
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
          "Status History": serializeStatusHistory(sub.statusHistory),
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
        "Status History": "",
        "Remarks": "",
        "Task ID": "",
        "Sub-task ID": "",
      }]
    );
    wsProgress["!cols"] = [
      { wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 11 }, { wch: 20 }, { wch: 18 }, { wch: 20 },
      { wch: 28 }, { wch: 30 }, { wch: 12 }, { wch: 12 },
      { wch: 14 }, { wch: 38 }, { wch: 32 }, { wch: 18 }, { wch: 18 },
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

    // Sheet: Status_History (date-wise status audit trail per sub-task)
    const statusAuditRows = [];
    state.tasks.forEach((task) => {
      const member = getMemberById(task.memberId);
      (task.subtasks || []).forEach((sub) => {
        const hist = ensureSubtaskStatusHistory(sub, task.entryDate || sub.startDate || today);
        Object.keys(hist)
          .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          .sort((a, b) => a.localeCompare(b))
          .forEach((dt) => {
            statusAuditRows.push({
              "Date": dt,
              "Member ID": member.id,
              "Member Name": member.name,
              "Project / Role": getMemberProjectOrRole(member),
              "Task Name": task.taskName,
              "Sub-task Name": sub.name,
              "Status": hist[dt],
              "Task ID": task.id,
              "Sub-task ID": sub.id,
            });
          });
      });
    });
    statusAuditRows.sort((a, b) => b["Date"].localeCompare(a["Date"]) || a["Member Name"].localeCompare(b["Member Name"]));
    const wsStatusHist = XLSX.utils.json_to_sheet(
      statusAuditRows.length ? statusAuditRows : [{
        "Date": today,
        "Member ID": "",
        "Member Name": "",
        "Project / Role": "",
        "Task Name": "",
        "Sub-task Name": "",
        "Status": "",
        "Task ID": "",
        "Sub-task ID": "",
      }]
    );
    wsStatusHist["!cols"] = [
      { wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 20 },
      { wch: 28 }, { wch: 30 }, { wch: 14 }, { wch: 18 }, { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, wsStatusHist, "Status_History");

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
        const resolvedStatus = STATUSES.includes(rawStatus) ? rawStatus : "To Do";
        const parsedStatusHist = parseStatusHistoryString(row["Status History"] || "");
        if (Object.keys(parsedStatusHist).length === 0) {
          parsedStatusHist[entryDate] = resolvedStatus;
        }
        taskMap.get(taskId).subtasks.push({
          id: String(row["Sub-task ID"] || uid("sub")).trim(),
          name: subName,
          startDate: String(row["Start Date"] || entryDate).trim(),
          endDate: String(row["End Date"] || entryDate).trim(),
          status: resolvedStatus,
          statusHistory: parsedStatusHist,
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

    // 5. Merge Status_History sheet if present
    if (wb.SheetNames.includes("Status_History")) {
      const stJson = XLSX.utils.sheet_to_json(wb.Sheets["Status_History"], { defval: "" });
      const allTasks = Array.from(taskMap.values());
      stJson.forEach((r) => {
        const dt = String(r["Date"] || "").trim();
        const st = String(r["Status"] || "").trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || !STATUSES.includes(st)) return;
        const tId = String(r["Task ID"] || "").trim();
        const sId = String(r["Sub-task ID"] || "").trim();
        const tName = String(r["Task Name"] || "").trim();
        const sName = String(r["Sub-task Name"] || "").trim();
        const taskObj =
          allTasks.find((t) => tId && t.id === tId) ||
          allTasks.find((t) => tName && t.taskName === tName);
        if (!taskObj) return;
        const subObj =
          taskObj.subtasks.find((s) => sId && s.id === sId) ||
          taskObj.subtasks.find((s) => sName && s.name === sName);
        if (!subObj) return;
        if (!subObj.statusHistory || typeof subObj.statusHistory !== "object") {
          subObj.statusHistory = {};
        }
        subObj.statusHistory[dt] = st;
      });
    }

    state.members = members;
    state.tasks = Array.from(taskMap.values());
    normalizeTasksStatusHistory(state.tasks);
    saveState(true, true);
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
    if (view === "sheet") renderSheetView();
    if (view === "manager") renderManagerView();
    if (view === "attendance") renderAttendanceView();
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

      const todayIso = getTodayISO();
      const subRows = [...document.querySelectorAll("#subtaskRowsContainer .subtask-row")];
      const subtasks = subRows
        .map((row) => {
          const st = row.querySelector(".st-status").value;
          return {
            id: uid("sub"),
            name: row.querySelector(".st-name").value.trim(),
            startDate: row.querySelector(".st-start").value || todayIso,
            endDate: row.querySelector(".st-end").value || todayIso,
            status: st,
            statusHistory: { [todayIso]: st },
            remarks: row.querySelector(".st-remarks").value.trim(),
          };
        })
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
    const btnOpenAttFromMgr = document.getElementById("btnOpenAttendanceFromManager");
    if (btnOpenAttFromMgr) {
      btnOpenAttFromMgr.addEventListener("click", () => switchView("attendance"));
    }

    // Missed Today / Daily Attendance view controls
    const attDateInput = document.getElementById("attendanceDateInput");
    const attRangeSelect = document.getElementById("attendanceRangeSelect");
    const attPodFilter = document.getElementById("attendancePodFilter");
    const attStatusFilter = document.getElementById("attendanceStatusFilter");
    const attSearch = document.getElementById("attendanceSearch");
    const attHideWeekends = document.getElementById("attendanceHideWeekends");

    if (attDateInput) {
      attDateInput.value = getTodayISO();
      attDateInput.addEventListener("change", renderAttendanceView);
    }
    if (attRangeSelect) attRangeSelect.addEventListener("change", renderAttendanceView);
    if (attPodFilter) attPodFilter.addEventListener("change", renderAttendanceView);
    if (attStatusFilter) attStatusFilter.addEventListener("change", renderAttendanceView);
    if (attSearch) attSearch.addEventListener("input", renderAttendanceView);
    if (attHideWeekends) attHideWeekends.addEventListener("change", renderAttendanceView);

    const btnAttPrev = document.getElementById("btnAttPrevDay");
    const btnAttNext = document.getElementById("btnAttNextDay");
    const btnAttToday = document.getElementById("btnAttToday");
    const btnCopyMissed = document.getElementById("btnCopyMissedList");
    const btnAttExport = document.getElementById("btnAttendanceExport");

    if (btnAttPrev) {
      btnAttPrev.addEventListener("click", () => {
        attDateInput.value = addDaysISO(attDateInput.value || getTodayISO(), -1);
        renderAttendanceView();
      });
    }
    if (btnAttNext) {
      btnAttNext.addEventListener("click", () => {
        attDateInput.value = addDaysISO(attDateInput.value || getTodayISO(), 1);
        renderAttendanceView();
      });
    }
    if (btnAttToday) {
      btnAttToday.addEventListener("click", () => {
        attDateInput.value = getTodayISO();
        renderAttendanceView();
      });
    }
    if (btnCopyMissed) btnCopyMissed.addEventListener("click", copyMissedMembersToClipboard);
    if (btnAttExport) btnAttExport.addEventListener("click", exportExcelDownload);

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

    // Monthly Sheet view controls
    const btnSheetPrevYear = document.getElementById("btnSheetPrevYear");
    const btnSheetNextYear = document.getElementById("btnSheetNextYear");
    const sheetPodFilter = document.getElementById("sheetPodFilter");
    const sheetModeSelect = document.getElementById("sheetModeSelect");
    const sheetSearch = document.getElementById("sheetSearch");
    const btnSheetJumpToday = document.getElementById("btnSheetJumpToday");
    const btnSheetExportExcel = document.getElementById("btnSheetExportExcel");

    if (btnSheetPrevYear) {
      btnSheetPrevYear.addEventListener("click", () => {
        sheetSelectedYear -= 1;
        renderSheetView();
      });
    }
    if (btnSheetNextYear) {
      btnSheetNextYear.addEventListener("click", () => {
        sheetSelectedYear += 1;
        renderSheetView();
      });
    }
    if (sheetPodFilter) sheetPodFilter.addEventListener("change", renderSheetView);
    if (sheetModeSelect) sheetModeSelect.addEventListener("change", renderSheetView);
    if (sheetSearch) sheetSearch.addEventListener("input", renderSheetView);
    if (btnSheetJumpToday) {
      btnSheetJumpToday.addEventListener("click", () => {
        const now = new Date();
        sheetSelectedYear = now.getFullYear();
        sheetSelectedMonth = now.getMonth();
        renderSheetView();
        setTimeout(() => scrollSheetToToday(true), 40);
      });
    }
    if (btnSheetExportExcel) {
      btnSheetExportExcel.addEventListener("click", exportExcelDownload);
    }

    // Sheet cell detail modal listeners
    const btnCloseSheetCellModal = document.getElementById("btnCloseSheetCellModal");
    const btnSheetCellCloseBtn = document.getElementById("btnSheetCellCloseBtn");
    const btnSheetCellOpenMember = document.getElementById("btnSheetCellOpenMember");
    const sheetCellBackdrop = document.querySelector("#sheetCellModal .modal-backdrop");
    if (btnCloseSheetCellModal) btnCloseSheetCellModal.addEventListener("click", closeSheetCellModal);
    if (btnSheetCellCloseBtn) btnSheetCellCloseBtn.addEventListener("click", closeSheetCellModal);
    if (sheetCellBackdrop) sheetCellBackdrop.addEventListener("click", closeSheetCellModal);
    if (btnSheetCellOpenMember) {
      btnSheetCellOpenMember.addEventListener("click", () => {
        if (sheetActiveCellMemberId) {
          document.getElementById("entryMemberSelect").value = sheetActiveCellMemberId;
          closeSheetCellModal();
          switchView("entry");
        }
      });
    }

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
      normalizeTasksStatusHistory(state.tasks);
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
      if (e.key === "Escape") {
        if (!document.getElementById("confirmModal").classList.contains("hidden")) {
          closeConfirm(false);
        } else if (!document.getElementById("sheetCellModal").classList.contains("hidden")) {
          closeSheetCellModal();
        }
      }
    });

    // Cloud refresh button
    const btnSyncCloud = document.getElementById("btnSyncCloud");
    if (btnSyncCloud) {
      btnSyncCloud.addEventListener("click", () => loadFromSupabase(true));
    }

    renderEntryView();
    loadFromSupabase(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
