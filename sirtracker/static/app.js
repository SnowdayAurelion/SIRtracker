(() => {
  const THEME_KEY = "sirtracker-theme";
  const STATUS_LABELS = {
    authenticated: "Connected",
    needs_login: "Sign-in required",
    expired: "Session expired",
    missing_credentials: "Missing credentials.json",
    error: "Auth error",
  };

  let currentSettings = null;
  let currentDashboard = null;
  let selectedEventId = null;
  let eventIndex = new Map();
  let lastFocusedBeforeModal = null;
  let hasScrolledOnce = false;
  let activeTab = "timeline";

  const authBadge = document.getElementById("auth-badge");
  const authCard = document.getElementById("auth-card");
  const authCardMessage = document.getElementById("auth-card-message");
  const authError = document.getElementById("auth-error");
  const loginBtn = document.getElementById("login-btn");
  const authCardLoginBtn = document.getElementById("auth-card-login-btn");

  const tabTimeline = document.getElementById("tab-timeline");
  const tabHeatmap = document.getElementById("tab-heatmap");
  const panelTimeline = document.getElementById("panel-timeline");
  const panelHeatmap = document.getElementById("panel-heatmap");
  const tabList = document.querySelector('[role="tablist"]');

  const ganttSubtitle = document.getElementById("gantt-subtitle");
  const ganttMeta = document.getElementById("gantt-meta");
  const ganttContent = document.getElementById("gantt-content");
  const detailBar = document.getElementById("detail-bar");

  const heatmapSubtitle = document.getElementById("heatmap-subtitle");
  const heatmapMeta = document.getElementById("heatmap-meta");
  const heatmapContent = document.getElementById("heatmap-content");

  const subjectFilter = document.getElementById("subject-filter");
  const refreshBtn = document.getElementById("refresh-btn");
  const jumpLatestBtn = document.getElementById("jump-latest-btn");
  const fetchedAtEl = document.getElementById("fetched-at");

  const settingsLoadingMsg = document.getElementById("settings-loading-msg");
  const settingsLoadError = document.getElementById("settings-load-error");
  const settingsSummaryList = document.getElementById("settings-summary-list");

  const settingsBtn = document.getElementById("settings-btn");
  const summarySettingsBtn = document.getElementById("summary-settings-btn");
  const settingsModal = document.getElementById("settings-modal");
  const settingsForm = document.getElementById("settings-form");
  const settingsCloseBtn = document.getElementById("settings-close-btn");
  const settingsCancelBtn = document.getElementById("settings-cancel-btn");
  const settingsSaveBtn = document.getElementById("settings-save-btn");
  const settingsFormError = document.getElementById("settings-form-error");

  const inputStartDate = document.getElementById("input-start-date");
  const inputCalendarId = document.getElementById("input-calendar-id");
  const inputLeSheetId = document.getElementById("input-le-sheet-id");
  const inputPrioSheetId = document.getElementById("input-prio-sheet-id");
  const inputColorMode = document.getElementById("input-color-mode");
  const inputHideIgnored = document.getElementById("input-hide-ignored");

  const themeToggle = document.getElementById("theme-toggle");

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseISO(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  function fmtTick(iso) {
    return parseISO(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }

  function fmtHoverDate(iso) {
    return parseISO(iso).toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }

  function applyTheme(theme) {
    const valid = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", valid);
    themeToggle.textContent = valid === "dark" ? "Switch to Light" : "Switch to Dark";
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch (_) {
      // Ignore storage errors in restricted browser contexts.
    }
  }

  function renderAuthStatus(auth) {
    const label = STATUS_LABELS[auth.status] || "Unknown";
    authBadge.textContent = `Google: ${label}`;
    authCardMessage.textContent = auth.message;
    const isConnected = auth.status === "authenticated";
    const missingCreds = auth.status === "missing_credentials";

    authCard.hidden = isConnected;
    loginBtn.hidden = isConnected;
    loginBtn.disabled = missingCreds;
    authCardLoginBtn.disabled = missingCreds;

    if (auth.status === "error") {
      authError.textContent = auth.message;
      authError.hidden = false;
    } else {
      authError.hidden = true;
      authError.textContent = "";
    }
    return isConnected;
  }

  function renderSettingsSummary(settings) {
    document.getElementById("sum-start-date").textContent = settings.startDate;
    document.getElementById("sum-color-mode").textContent =
      settings.defaultColorMode === "importance"
        ? "Importance % (Col J)"
        : "Learning Efficiency %";
    document.getElementById("sum-hide-ignored").textContent = settings.defaultHideIgnored
      ? "Yes"
      : "No";
    document.getElementById("sum-calendar-id").textContent = settings.calendarId;
    document.getElementById("sum-le-sheet-id").textContent = settings.learningEfficiencySheetId;
    document.getElementById("sum-prio-sheet-id").textContent = settings.prioritizerSheetId;

    settingsLoadingMsg.hidden = true;
    settingsLoadError.hidden = true;
    settingsSummaryList.hidden = false;
  }

  function showDetail(evt, pinned) {
    if (!evt) {
      detailBar.innerHTML =
        `<span class="muted">Hover, click, or focus and press Enter on any bar to inspect session details.</span>`;
      return;
    }
    const effDisplay = evt.learningEfficiency === null ? "N/A" : `${evt.learningEfficiency}%`;
    const intervalDisplay = evt.interval === null ? "None" : `${evt.interval} days`;
    detailBar.innerHTML = `
      <span><strong>Subject:</strong> ${escapeHtml(evt.subject)}</span>
      <span><strong>Topic:</strong> ${escapeHtml(evt.topic)}</span>
      <span><strong>Date:</strong> ${escapeHtml(fmtHoverDate(evt.date))}</span>
      <span><strong>Status:</strong> ${escapeHtml(evt.status)}</span>
      <span><strong>Learning Efficiency:</strong> ${escapeHtml(effDisplay)}</span>
      <span><strong>Interval:</strong> ${escapeHtml(intervalDisplay)}</span>
      <span class="muted">${pinned ? "Pinned (Esc to clear)" : "Hover preview"}</span>
    `;
  }

  function updateSubjectOptions(subjects) {
    const previous = subjectFilter.value || "ALL";
    const options = [`<option value="ALL">All subjects</option>`].concat(
      subjects.map((subj) => `<option value="${escapeHtml(subj)}">${escapeHtml(subj)}</option>`)
    );
    subjectFilter.innerHTML = options.join("");
    subjectFilter.value = subjects.includes(previous) ? previous : "ALL";
  }

  function scrollToLatest() {
    const scroller = document.getElementById("gantt-scroll");
    if (scroller) {
      scroller.scrollLeft = scroller.scrollWidth;
    }
  }

  function renderGantt() {
    if (!currentDashboard) return;
    const { gantt } = currentDashboard;
    const chosenSubject = subjectFilter.value || "ALL";
    const visibleTasks =
      chosenSubject === "ALL"
        ? gantt.tasks
        : gantt.tasks.filter((t) => t.subject === chosenSubject);

    eventIndex = new Map();
    ganttSubtitle.textContent = `${fmtTick(gantt.startDate)} to ${fmtTick(gantt.endDate)} (${gantt.days.length} days)`;
    ganttMeta.textContent = `${visibleTasks.length} topic${visibleTasks.length === 1 ? "" : "s"} shown`;

    if (visibleTasks.length === 0) {
      ganttContent.innerHTML = `
        <div class="state-banner">
          <h3>No SIR events match the current filter</h3>
          <p>Check your semester start date in Settings, confirm events use SIR colorIds, or reset the Subject filter.</p>
          <button type="button" class="btn-accent" data-reset-subject="true">Show all subjects</button>
        </div>
      `;
      showDetail(null, false);
      return;
    }

    const bodyRows = visibleTasks
      .map((task) => {
        const byDate = new Map();
        task.events.forEach((evt) => {
          byDate.set(evt.date, evt);
          eventIndex.set(evt.id, evt);
        });

        const cells = gantt.days
          .map((iso) => {
            const cls = iso === gantt.today ? "day-cell is-today" : "day-cell";
            const evt = byDate.get(iso);
            if (!evt) return `<td class="${cls}"></td>`;
            const effText = evt.learningEfficiency === null ? "N/A" : `${evt.learningEfficiency}%`;
            const intervalText = evt.interval === null ? "None" : `${evt.interval}`;
            const selectedCls = evt.id === selectedEventId ? "is-selected" : "";
            const aria = `${evt.subject} ${evt.topic}, ${fmtHoverDate(evt.date)}, ${evt.status}, Learning Efficiency ${effText}, Interval ${evt.interval === null ? "None" : evt.interval + " days"}`;
            return `
              <td class="${cls}">
                <button
                  type="button"
                  class="gantt-bar ${selectedCls}"
                  data-evt-id="${escapeHtml(evt.id)}"
                  aria-label="${escapeHtml(aria)}"
                  title="${escapeHtml(aria)}"
                  style="background:${escapeHtml(evt.bgColor)};color:${escapeHtml(evt.textColor)};"
                >
                  <span>${escapeHtml(effText)}</span>
                  <span class="bar-sub">${escapeHtml(intervalText)}</span>
                </button>
              </td>
            `;
          })
          .join("");

        return `
          <tr>
            <th scope="row" class="task-cell" title="${escapeHtml(task.taskLabel)}">${escapeHtml(task.taskLabel)}</th>
            ${cells}
          </tr>
        `;
      })
      .join("");

    const tickCells = gantt.days
      .map((iso) => {
        const cls = iso === gantt.today ? "date-tick is-today" : "date-tick";
        return `<th scope="col" class="${cls}"><span class="tick-label">${escapeHtml(fmtTick(iso))}</span></th>`;
      })
      .join("");

    ganttContent.innerHTML = `
      <div class="gantt-scroll" id="gantt-scroll" role="region" aria-label="Scrollable SIR Gantt chart" tabindex="0">
        <table class="gantt-table">
          <tbody>${bodyRows}</tbody>
          <tfoot>
            <tr>
              <th scope="row" class="axis-corner">Topic [days since studied]</th>
              ${tickCells}
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    const pinned = selectedEventId ? eventIndex.get(selectedEventId) : null;
    if (!pinned) selectedEventId = null;
    showDetail(pinned, Boolean(pinned));

    if (!hasScrolledOnce) {
      hasScrolledOnce = true;
      scrollToLatest();
    }
  }

  function formatRating(val) {
    if (val === null || val === undefined) return "N/A";
    const num = Number(val);
    if (Number.isNaN(num)) return "N/A";
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  }

  function setActiveTab(tabName) {
    activeTab = tabName === "heatmap" ? "heatmap" : "timeline";
    const isTimeline = activeTab === "timeline";
    tabTimeline.setAttribute("aria-selected", String(isTimeline));
    tabHeatmap.setAttribute("aria-selected", String(!isTimeline));
    panelTimeline.hidden = !isTimeline;
    panelHeatmap.hidden = isTimeline;
    jumpLatestBtn.hidden = !isTimeline;
  }

  function renderHeatmap() {
    if (!currentDashboard || !currentDashboard.heatmap) return;
    const { heatmap } = currentDashboard;
    const chosenSubject = subjectFilter.value || "ALL";
    const visibleGroups =
      chosenSubject === "ALL"
        ? heatmap.subjects
        : heatmap.subjects.filter((g) => g.subject === chosenSubject);

    const topicCount = visibleGroups.reduce((sum, g) => sum + g.rows.length, 0);
    heatmapSubtitle.textContent = `Latest ratings on or before ${fmtTick(heatmap.asOfDate)}`;
    heatmapMeta.textContent = `${topicCount} topic${topicCount === 1 ? "" : "s"} across ${visibleGroups.length} subject${visibleGroups.length === 1 ? "" : "s"}`;

    if (visibleGroups.length === 0) {
      heatmapContent.innerHTML = `
        <div class="state-banner">
          <h3>No mastery ratings match the current filter</h3>
          <p>Verify your Learning Efficiency sheet has rows on or before today, or reset the Subject filter.</p>
          <button type="button" class="btn-accent" data-reset-subject="true">Show all subjects</button>
        </div>
      `;
      return;
    }

    const groupsHtml = visibleGroups
      .map((group) => {
        const avgLabel =
          group.averageEfficiency === null ? "N/A" : `${group.averageEfficiency}%`;
        const rowsHtml = group.rows
          .map((row) => {
            const cellsHtml = row.cells
              .map((cell) => {
                const pctText = cell.partialPct === null ? "N/A" : `${cell.partialPct}%`;
                const ratioText = `${formatRating(cell.current)}/${formatRating(cell.required)}`;
                return `
                  <td>
                    <span class="score-chip" style="background:${escapeHtml(cell.bgColor)};color:${escapeHtml(cell.textColor)};">${escapeHtml(pctText)}</span>
                    <span class="rating-ratio">${escapeHtml(ratioText)}</span>
                  </td>
                `;
              })
              .join("");
            const effText =
              row.learningEfficiency === null ? "N/A" : `${row.learningEfficiency}%`;
            return `
              <tr>
                <th scope="row">${escapeHtml(row.topic)}</th>
                <td>${escapeHtml(row.latestDate)}</td>
                ${cellsHtml}
                <td>
                  <span class="score-chip" style="background:${escapeHtml(row.efficiencyBgColor)};color:${escapeHtml(row.efficiencyTextColor)};">${escapeHtml(effText)}</span>
                </td>
              </tr>
            `;
          })
          .join("");

        return `
          <article class="heatmap-group">
            <div class="heatmap-group-header">
              <h3>${escapeHtml(group.subject)}</h3>
              <span class="heatmap-group-avg">Average Efficiency: ${escapeHtml(avgLabel)}</span>
            </div>
            <div class="heatmap-table-wrap" role="region" aria-label="${escapeHtml(group.subject)} mastery heatmap table" tabindex="0">
              <table class="heatmap-table">
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col">Latest Date</th>
                    <th scope="col">Mastery 1</th>
                    <th scope="col">Mastery 2</th>
                    <th scope="col">Mastery 3</th>
                    <th scope="col">Mastery 4</th>
                    <th scope="col">Learning Efficiency</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </article>
        `;
      })
      .join("");

    heatmapContent.innerHTML = `<div class="heatmap-groups">${groupsHtml}</div>`;
  }

  async function loadDashboard() {
    refreshBtn.disabled = true;
    ganttSubtitle.textContent = "Fetching live data...";
    heatmapSubtitle.textContent = "Fetching live data...";
    ganttContent.innerHTML = `
      <div class="state-banner">
        <h3>Loading study sessions...</h3>
        <p>Fetching events from Google Calendar and ratings from Learning Efficiency.</p>
      </div>
    `;
    heatmapContent.innerHTML = `
      <div class="state-banner">
        <h3>Loading mastery ratings...</h3>
        <p>Fetching ratings from Learning Efficiency.</p>
      </div>
    `;
    try {
      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (res.status === 401) {
        ganttSubtitle.textContent = "Sign-in required";
        heatmapSubtitle.textContent = "Sign-in required";
        ganttMeta.textContent = "";
        heatmapMeta.textContent = "";
        const signInBanner = `
          <div class="state-banner">
            <h3>Sign in to load your study data</h3>
            <p>${escapeHtml(data.detail || "Please authorize Google Calendar and Sheets access.")}</p>
          </div>
        `;
        ganttContent.innerHTML = signInBanner;
        heatmapContent.innerHTML = signInBanner;
        await loadAuthStatus();
        return;
      }
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      currentDashboard = data;
      updateSubjectOptions(data.subjects || []);
      const fetchedDate = new Date(data.fetchedAt);
      fetchedAtEl.textContent = Number.isNaN(fetchedDate.getTime())
        ? ""
        : `Updated ${fetchedDate.toLocaleTimeString()}`;
      renderGantt();
      renderHeatmap();
    } catch (err) {
      ganttSubtitle.textContent = "Load failed";
      heatmapSubtitle.textContent = "Load failed";
      ganttMeta.textContent = "";
      heatmapMeta.textContent = "";
      const errBanner = `
        <div class="state-banner">
          <h3>Could not load study data</h3>
          <p>${escapeHtml(err.message)}</p>
          <button type="button" class="btn-accent" data-retry-dashboard="true">Retry</button>
        </div>
      `;
      ganttContent.innerHTML = errBanner;
      heatmapContent.innerHTML = errBanner;
    } finally {
      refreshBtn.disabled = false;
    }
  }

  async function loadAuthStatus() {
    try {
      const res = await fetch("/api/auth/status");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return renderAuthStatus(data);
    } catch (err) {
      authBadge.textContent = "Google: Auth error";
      authCard.hidden = false;
      authCardMessage.textContent = "Could not load authentication status.";
      authError.textContent = `Failed to reach /api/auth/status: ${err.message}`;
      authError.hidden = false;
      return false;
    }
  }

  async function loadSettings() {
    settingsLoadingMsg.hidden = false;
    settingsSummaryList.hidden = true;
    settingsLoadError.hidden = true;
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      currentSettings = await res.json();
      renderSettingsSummary(currentSettings);
    } catch (err) {
      settingsLoadingMsg.hidden = true;
      settingsLoadError.textContent = `Failed to load settings: ${err.message}`;
      settingsLoadError.hidden = false;
    }
  }

  async function handleLogin() {
    authError.hidden = true;
    authError.textContent = "";
    loginBtn.disabled = true;
    authCardLoginBtn.disabled = true;
    authBadge.textContent = "Google: Signing in...";
    authCardMessage.textContent = "Waiting for Google sign-in in your browser window...";

    try {
      const res = await fetch("/api/auth/login", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      const connected = renderAuthStatus(data);
      if (connected) {
        await loadDashboard();
      }
    } catch (err) {
      authBadge.textContent = "Google: Auth error";
      authCard.hidden = false;
      authCardMessage.textContent = "Google sign-in did not complete.";
      authError.textContent = err.message;
      authError.hidden = false;
      loginBtn.disabled = false;
      authCardLoginBtn.disabled = false;
    }
  }

  function openSettingsModal() {
    lastFocusedBeforeModal = document.activeElement;
    settingsFormError.hidden = true;
    settingsFormError.textContent = "";

    if (currentSettings) {
      inputStartDate.value = currentSettings.startDate;
      inputCalendarId.value = currentSettings.calendarId;
      inputLeSheetId.value = currentSettings.learningEfficiencySheetId;
      inputPrioSheetId.value = currentSettings.prioritizerSheetId;
      inputColorMode.value = currentSettings.defaultColorMode;
      inputHideIgnored.checked = Boolean(currentSettings.defaultHideIgnored);
    }

    settingsModal.hidden = false;
    inputStartDate.focus();
  }

  function closeSettingsModal() {
    if (settingsModal.hidden) return;
    settingsModal.hidden = true;
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault();
    settingsFormError.hidden = true;
    settingsFormError.textContent = "";

    const payload = {
      startDate: inputStartDate.value,
      calendarId: inputCalendarId.value.trim(),
      learningEfficiencySheetId: inputLeSheetId.value.trim(),
      prioritizerSheetId: inputPrioSheetId.value.trim(),
      defaultColorMode: inputColorMode.value,
      defaultHideIgnored: inputHideIgnored.checked,
    };

    if (!payload.startDate || !payload.calendarId || !payload.learningEfficiencySheetId || !payload.prioritizerSheetId) {
      settingsFormError.textContent = "All date and ID fields are required.";
      settingsFormError.hidden = false;
      return;
    }

    settingsSaveBtn.disabled = true;
    settingsSaveBtn.textContent = "Saving...";
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg).join(" ")
          : data.detail || `HTTP ${res.status}`;
        throw new Error(msg);
      }
      currentSettings = data;
      renderSettingsSummary(currentSettings);
      closeSettingsModal();
      hasScrolledOnce = false;
      await loadDashboard();
    } catch (err) {
      settingsFormError.textContent = `Could not save settings: ${err.message}`;
      settingsFormError.hidden = false;
    } finally {
      settingsSaveBtn.disabled = false;
      settingsSaveBtn.textContent = "Save settings";
    }
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  tabTimeline.addEventListener("click", () => setActiveTab("timeline"));
  tabHeatmap.addEventListener("click", () => setActiveTab("heatmap"));
  tabList.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = activeTab === "timeline" ? "heatmap" : "timeline";
    setActiveTab(next);
    (next === "timeline" ? tabTimeline : tabHeatmap).focus();
  });

  loginBtn.addEventListener("click", handleLogin);
  authCardLoginBtn.addEventListener("click", handleLogin);
  refreshBtn.addEventListener("click", loadDashboard);
  jumpLatestBtn.addEventListener("click", scrollToLatest);
  subjectFilter.addEventListener("change", () => {
    selectedEventId = null;
    renderGantt();
    renderHeatmap();
  });

  heatmapContent.addEventListener("click", (event) => {
    if (event.target.closest("[data-retry-dashboard]")) {
      loadDashboard();
      return;
    }
    if (event.target.closest("[data-reset-subject]")) {
      subjectFilter.value = "ALL";
      selectedEventId = null;
      renderGantt();
      renderHeatmap();
    }
  });

  ganttContent.addEventListener("mouseover", (event) => {
    const btn = event.target.closest("[data-evt-id]");
    if (!btn || selectedEventId) return;
    showDetail(eventIndex.get(btn.getAttribute("data-evt-id")), false);
  });

  ganttContent.addEventListener("mouseout", (event) => {
    const btn = event.target.closest("[data-evt-id]");
    if (!btn || selectedEventId) return;
    showDetail(null, false);
  });

  ganttContent.addEventListener("click", (event) => {
    if (event.target.closest("[data-retry-dashboard]")) {
      loadDashboard();
      return;
    }
    if (event.target.closest("[data-reset-subject]")) {
      subjectFilter.value = "ALL";
      selectedEventId = null;
      renderGantt();
      renderHeatmap();
      return;
    }
    const btn = event.target.closest("[data-evt-id]");
    if (!btn) return;
    const id = btn.getAttribute("data-evt-id");
    selectedEventId = selectedEventId === id ? null : id;
    renderGantt();
  });

  settingsBtn.addEventListener("click", openSettingsModal);
  summarySettingsBtn.addEventListener("click", openSettingsModal);
  settingsCloseBtn.addEventListener("click", closeSettingsModal);
  settingsCancelBtn.addEventListener("click", closeSettingsModal);
  settingsModal.addEventListener("click", (event) => {
    if (event.target === settingsModal) {
      closeSettingsModal();
    }
  });
  settingsForm.addEventListener("submit", handleSettingsSubmit);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!settingsModal.hidden) {
        closeSettingsModal();
      } else if (selectedEventId) {
        selectedEventId = null;
        renderGantt();
      }
    }
  });

  let savedTheme = "dark";
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || "dark";
  } catch (_) {
    savedTheme = "dark";
  }
  applyTheme(savedTheme);

  (async () => {
    await loadSettings();
    const connected = await loadAuthStatus();
    if (connected) {
      await loadDashboard();
    } else {
      ganttSubtitle.textContent = "Sign-in required";
      heatmapSubtitle.textContent = "Sign-in required";
      const signInMsg = `
        <div class="state-banner">
          <h3>Connect your Google account to view your study data</h3>
          <p>Use the Sign in with Google button above to authorize Calendar and Sheets access.</p>
        </div>
      `;
      ganttContent.innerHTML = signInMsg;
      heatmapContent.innerHTML = signInMsg;
    }
  })();
})();
