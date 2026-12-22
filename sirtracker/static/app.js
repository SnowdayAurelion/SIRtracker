(() => {
  const THEME_KEY = "sirtracker-theme";
  const ZOOM_KEY = "sirtracker-day-width";
  const DEFAULT_DAY_W = 48;
  const MIN_DAY_W = 6;
  const MAX_DAY_W = 72;
  const TABS = ["timeline", "heatmap", "priority"];
  const STATUS_LABELS = {
    authenticated: "Connected",
    needs_login: "Sign-in required",
    expired: "Session expired",
    missing_credentials: "Missing credentials.json",
    error: "Auth error",
  };

  let currentSettings = null;
  let currentDashboard = null;
  let lastFocusedBeforeModal = null;
  let hasScrolledOnce = false;
  let savedGanttScrollLeft = null;
  let dayWidth = DEFAULT_DAY_W;
  let activeTab = "timeline";
  let colorMode = "importance";
  let hideIgnored = true;

  const authBadge = document.getElementById("auth-badge");
  const authCard = document.getElementById("auth-card");
  const authCardMessage = document.getElementById("auth-card-message");
  const authError = document.getElementById("auth-error");
  const loginBtn = document.getElementById("login-btn");
  const authCardLoginBtn = document.getElementById("auth-card-login-btn");

  const tabTimeline = document.getElementById("tab-timeline");
  const tabHeatmap = document.getElementById("tab-heatmap");
  const tabPriority = document.getElementById("tab-priority");
  const panelTimeline = document.getElementById("panel-timeline");
  const panelHeatmap = document.getElementById("panel-heatmap");
  const panelPriority = document.getElementById("panel-priority");
  const tabList = document.querySelector('[role="tablist"]');

  const colorModeToggle = document.getElementById("color-mode-toggle");
  const hideIgnoredToggle = document.getElementById("hide-ignored-toggle");
  const subjectFilter = document.getElementById("subject-filter");
  const refreshBtn = document.getElementById("refresh-btn");
  const syncBtn = document.getElementById("sync-btn");
  const jumpLatestBtn = document.getElementById("jump-latest-btn");
  const fetchedAtEl = document.getElementById("fetched-at");

  const syncModal = document.getElementById("sync-modal");
  const syncModalBody = document.getElementById("sync-modal-body");
  const syncModalError = document.getElementById("sync-modal-error");
  const syncCloseBtn = document.getElementById("sync-close-btn");
  const syncCancelBtn = document.getElementById("sync-cancel-btn");
  const syncApplyBtn = document.getElementById("sync-apply-btn");
  let syncInFlight = false;

  const ganttSubtitle = document.getElementById("gantt-subtitle");
  const ganttMeta = document.getElementById("gantt-meta");
  const ganttContent = document.getElementById("gantt-content");
  const ganttGradientSwatch = document.getElementById("gantt-gradient-swatch");
  const ganttGradientLabel = document.getElementById("gantt-gradient-label");
  const zoomOutBtn = document.getElementById("zoom-out-btn");
  const zoomResetBtn = document.getElementById("zoom-reset-btn");
  const zoomInBtn = document.getElementById("zoom-in-btn");

  const heatmapSubtitle = document.getElementById("heatmap-subtitle");
  const heatmapMeta = document.getElementById("heatmap-meta");
  const heatmapContent = document.getElementById("heatmap-content");

  const prioritySubtitle = document.getElementById("priority-subtitle");
  const priorityMeta = document.getElementById("priority-meta");
  const priorityContent = document.getElementById("priority-content");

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

  function formatRating(val) {
    if (val === null || val === undefined) return "N/A";
    const num = Number(val);
    if (Number.isNaN(num)) return "N/A";
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  }

  function formatPercent(val, decimals) {
    if (val === null || val === undefined) return "N/A";
    const num = Number(val);
    if (Number.isNaN(num)) return "N/A";
    return decimals ? `${num.toFixed(1)}%` : `${Math.round(num)}%`;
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

  function updateColorModeButton() {
    const isImportance = colorMode === "importance";
    colorModeToggle.textContent = isImportance
      ? "Color: Importance %"
      : "Color: Efficiency %";
    colorModeToggle.setAttribute("aria-pressed", String(isImportance));
  }

  function setActiveTab(tabName) {
    activeTab = TABS.includes(tabName) ? tabName : "timeline";
    const tabMap = {
      timeline: [tabTimeline, panelTimeline],
      heatmap: [tabHeatmap, panelHeatmap],
      priority: [tabPriority, panelPriority],
    };
    TABS.forEach((name) => {
      const [btn, panel] = tabMap[name];
      const active = name === activeTab;
      btn.setAttribute("aria-selected", String(active));
      panel.hidden = !active;
    });
    const isTimeline = activeTab === "timeline";
    jumpLatestBtn.hidden = !isTimeline;
    colorModeToggle.hidden = !isTimeline;
  }

  function renderAuthStatus(auth) {
    const label = STATUS_LABELS[auth.status] || "Unknown";
    authBadge.dataset.status = auth.status || "error";
    authBadge.textContent = `Google: ${label}`;
    authCardMessage.textContent = auth.message;
    const isConnected = auth.status === "authenticated";
    const missingCreds = auth.status === "missing_credentials";

    authCard.hidden = isConnected;
    loginBtn.hidden = isConnected;
    loginBtn.disabled = missingCreds;
    authCardLoginBtn.disabled = missingCreds;
    syncBtn.disabled = !isConnected;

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
        ? "Importance %"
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

  function updateSubjectOptions(subjects) {
    const previous = subjectFilter.value || "ALL";
    const options = [`<option value="ALL">All subjects</option>`].concat(
      subjects.map((subj) => `<option value="${escapeHtml(subj)}">${escapeHtml(subj)}</option>`)
    );
    subjectFilter.innerHTML = options.join("");
    subjectFilter.value = subjects.includes(previous) ? previous : "ALL";
  }

  function clampDayWidth(width) {
    const num = Number(width);
    if (!Number.isFinite(num)) return DEFAULT_DAY_W;
    return Math.max(MIN_DAY_W, Math.min(MAX_DAY_W, num));
  }

  function getZoomTier(width) {
    if (width >= 56) return "expanded";
    if (width >= 44) return "normal";
    if (width >= 32) return "compact";
    if (width >= 12) return "overview";
    return "macro";
  }

  function updateZoomControls() {
    const pct = Math.round((dayWidth / DEFAULT_DAY_W) * 100);
    zoomResetBtn.textContent = `${pct}%`;
    zoomOutBtn.disabled = dayWidth <= MIN_DAY_W + 0.01;
    zoomInBtn.disabled = dayWidth >= MAX_DAY_W - 0.01;
  }

  function applyGanttZoom(newWidth, anchorClientX = null) {
    const nextWidth = clampDayWidth(newWidth);
    const scroller = document.getElementById("gantt-scroll");

    if (scroller) {
      const stickyEl = scroller.querySelector(".task-cell");
      const stickyW = stickyEl ? stickyEl.getBoundingClientRect().width : 0;
      const trackRect = scroller.getBoundingClientRect();
      const visibleTrackW = Math.max(0, scroller.clientWidth - stickyW);
      const pointerInTrack =
        anchorClientX !== null
          ? Math.max(0, anchorClientX - trackRect.left - stickyW)
          : visibleTrackW / 2;
      const dayUnderPointer = (scroller.scrollLeft + pointerInTrack) / dayWidth;

      dayWidth = nextWidth;
      scroller.style.setProperty("--day-w", `${dayWidth.toFixed(2)}px`);
      scroller.setAttribute("data-zoom", getZoomTier(dayWidth));
      scroller.scrollLeft = Math.max(0, dayUnderPointer * dayWidth - pointerInTrack);
      savedGanttScrollLeft = scroller.scrollLeft;
    } else {
      dayWidth = nextWidth;
    }

    updateZoomControls();
    try {
      localStorage.setItem(ZOOM_KEY, String(dayWidth.toFixed(2)));
    } catch (_) {
      // Ignore storage errors in restricted browser contexts.
    }
  }

  function buildDayMeta(days, todayIso) {
    return days.map((iso, idx) => {
      const dt = parseISO(iso);
      const classes = [];
      if (iso === todayIso) classes.push("is-today");
      if (dt.getUTCDate() === 1) classes.push("is-month-start");
      if (dt.getUTCDay() === 1) classes.push("is-week-start");
      if (idx % 3 === 0) classes.push("is-step-3");
      if (idx % 14 === 0) classes.push("is-step-14");
      return { iso, cls: classes.join(" ") };
    });
  }

  function captureGanttScroll() {
    const scroller = document.getElementById("gantt-scroll");
    if (scroller) {
      savedGanttScrollLeft = scroller.scrollLeft;
    }
  }

  function scrollToLatest() {
    const scroller = document.getElementById("gantt-scroll");
    if (scroller) {
      scroller.scrollLeft = scroller.scrollWidth;
      savedGanttScrollLeft = scroller.scrollLeft;
    }
  }

  function renderGantt() {
    if (!currentDashboard) return;
    captureGanttScroll();
    const { gantt } = currentDashboard;
    const chosenSubject = subjectFilter.value || "ALL";
    const isImportance = colorMode === "importance";

    ganttGradientSwatch.classList.toggle("is-importance", isImportance);
    ganttGradientLabel.textContent = isImportance
      ? "Studied: 0% low to 100% urgent"
      : "Studied: 0% low to 100% target met";

    const visibleTasks = gantt.tasks.filter((t) => {
      if (hideIgnored && t.ignored) return false;
      if (chosenSubject !== "ALL" && t.subject !== chosenSubject) return false;
      return true;
    });

    ganttSubtitle.textContent = `${fmtTick(gantt.startDate)} to ${fmtTick(gantt.endDate)} (${gantt.days.length} days)`;
    ganttMeta.textContent = `${visibleTasks.length} topic${visibleTasks.length === 1 ? "" : "s"} shown`;

    if (visibleTasks.length === 0) {
      ganttContent.innerHTML = `
        <div class="state-banner">
          <h3>No SIR events match the current filters</h3>
          <p>Check your semester start date in Settings, uncheck Hide Ignored, or reset the Subject filter.</p>
          <button type="button" class="btn-accent" data-reset-filters="true">Reset filters</button>
        </div>
      `;
      return;
    }

    const dayMeta = buildDayMeta(gantt.days, gantt.today);

    const bodyRows = visibleTasks
      .map((task) => {
        const byDate = new Map();
        task.events.forEach((evt) => byDate.set(evt.date, evt));

        const cells = dayMeta
          .map(({ iso, cls }) => {
            const cellCls = cls ? `day-cell ${cls}` : "day-cell";
            const evt = byDate.get(iso);
            if (!evt) return `<td class="${cellCls}"></td>`;
            const pctValue = isImportance ? evt.importancePct : evt.learningEfficiency;
            const bgColor = isImportance ? evt.importanceBgColor : evt.bgColor;
            const textColor = isImportance ? evt.importanceTextColor : evt.textColor;
            const pctText = formatPercent(pctValue, false);
            const intervalText = evt.interval === null ? "-" : `${evt.interval}`;
            const aria = `${evt.subject} ${evt.topic}, ${iso}, ${pctText}`;
            return `
              <td class="${cellCls}">
                <div
                  class="gantt-bar"
                  role="img"
                  aria-label="${escapeHtml(aria)}"
                  style="background:${escapeHtml(bgColor)};color:${escapeHtml(textColor)};"
                >
                  <span>${escapeHtml(pctText)}</span>
                  <span class="bar-sub">${escapeHtml(intervalText)}</span>
                </div>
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

    const tickCells = dayMeta
      .map(({ iso, cls }) => {
        const tickCls = cls ? `date-tick ${cls}` : "date-tick";
        return `<th scope="col" class="${tickCls}"><span class="tick-label">${escapeHtml(fmtTick(iso))}</span></th>`;
      })
      .join("");

    ganttContent.innerHTML = `
      <div class="gantt-scroll" id="gantt-scroll" role="region" aria-label="Scrollable SIR Gantt chart" tabindex="0" data-zoom="${getZoomTier(dayWidth)}" style="--day-w:${dayWidth.toFixed(2)}px">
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

    const scroller = document.getElementById("gantt-scroll");
    if (scroller) {
      scroller.addEventListener(
        "scroll",
        () => {
          savedGanttScrollLeft = scroller.scrollLeft;
        },
        { passive: true }
      );
      scroller.addEventListener(
        "wheel",
        (event) => {
          if (!event.ctrlKey && !event.metaKey) return;
          event.preventDefault();
          const factor = Math.exp(-event.deltaY * 0.0022);
          applyGanttZoom(dayWidth * factor, event.clientX);
        },
        { passive: false }
      );
      scroller.addEventListener("keydown", (event) => {
        if (!event.ctrlKey && !event.metaKey) return;
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          applyGanttZoom(dayWidth * 1.25);
        } else if (event.key === "-") {
          event.preventDefault();
          applyGanttZoom(dayWidth / 1.25);
        } else if (event.key === "0") {
          event.preventDefault();
          applyGanttZoom(DEFAULT_DAY_W);
        }
      });
      if (!hasScrolledOnce) {
        hasScrolledOnce = true;
        scrollToLatest();
      } else if (savedGanttScrollLeft !== null) {
        scroller.scrollLeft = savedGanttScrollLeft;
      }
    }
    updateZoomControls();
  }

  function renderHeatmap() {
    if (!currentDashboard || !currentDashboard.heatmap) return;
    const { heatmap } = currentDashboard;
    const chosenSubject = subjectFilter.value || "ALL";

    const visibleGroups = heatmap.subjects
      .filter((g) => chosenSubject === "ALL" || g.subject === chosenSubject)
      .map((g) => ({
        ...g,
        rows: hideIgnored ? g.rows.filter((r) => !r.ignored) : g.rows,
      }))
      .filter((g) => g.rows.length > 0);

    const topicCount = visibleGroups.reduce((sum, g) => sum + g.rows.length, 0);
    heatmapSubtitle.textContent = `Latest ratings on or before ${fmtTick(heatmap.asOfDate)}`;
    heatmapMeta.textContent = `${topicCount} topic${topicCount === 1 ? "" : "s"} across ${visibleGroups.length} subject${visibleGroups.length === 1 ? "" : "s"}`;

    if (visibleGroups.length === 0) {
      heatmapContent.innerHTML = `
        <div class="state-banner">
          <h3>No mastery ratings match the current filters</h3>
          <p>Uncheck Hide Ignored, verify your Learning Efficiency sheet has rows on or before today, or reset the Subject filter.</p>
          <button type="button" class="btn-accent" data-reset-filters="true">Reset filters</button>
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

  function renderPriority() {
    if (!currentDashboard || !currentDashboard.priority) return;
    const chosenSubject = subjectFilter.value || "ALL";
    const visibleRows = currentDashboard.priority.rows.filter((row) => {
      if (hideIgnored && row.ignored) return false;
      if (chosenSubject !== "ALL" && row.subject !== chosenSubject) return false;
      return true;
    });

    prioritySubtitle.textContent = "Ranked by Importance % from the Prioritizer sheet";
    priorityMeta.textContent = `${visibleRows.length} topic${visibleRows.length === 1 ? "" : "s"} shown`;

    if (visibleRows.length === 0) {
      priorityContent.innerHTML = `
        <div class="state-banner">
          <h3>No topics match the current filters</h3>
          <p>Uncheck Hide Ignored or reset the Subject filter to inspect ranked topics.</p>
          <button type="button" class="btn-accent" data-reset-filters="true">Reset filters</button>
        </div>
      `;
      return;
    }

    const rowsHtml = visibleRows
      .map((row) => {
        const impText = formatPercent(row.importancePct, true);
        const effText = formatPercent(row.learningEfficiency, false);
        const daysText =
          row.daysSinceLastStudied === null ? "N/A" : `${row.daysSinceLastStudied} days`;
        const dueText = row.dueDate || "N/A";
        const subjText = row.subject || "N/A";
        const statusCls = row.ignored ? "status-pill is-ignored" : "status-pill";
        const statusText = row.ignored ? "Ignored" : "Active";
        return `
          <tr>
            <td>${escapeHtml(subjText)}</td>
            <th scope="row">${escapeHtml(row.topic)}</th>
            <td>
              <span class="score-chip" style="background:${escapeHtml(row.importanceBgColor)};color:${escapeHtml(row.importanceTextColor)};">${escapeHtml(impText)}</span>
            </td>
            <td>
              <span class="score-chip" style="background:${escapeHtml(row.efficiencyBgColor)};color:${escapeHtml(row.efficiencyTextColor)};">${escapeHtml(effText)}</span>
            </td>
            <td>${escapeHtml(daysText)}</td>
            <td>${escapeHtml(dueText)}</td>
            <td><span class="${statusCls}">${statusText}</span></td>
          </tr>
        `;
      })
      .join("");

    priorityContent.innerHTML = `
      <div class="priority-table-wrap" role="region" aria-label="Priority ranking table" tabindex="0">
        <table class="heatmap-table">
          <thead>
            <tr>
              <th scope="col">Subject</th>
              <th scope="col">Topic</th>
              <th scope="col">Importance %</th>
              <th scope="col">Learning Efficiency %</th>
              <th scope="col">Days since studied</th>
              <th scope="col">Due Date</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function renderAllViews() {
    renderGantt();
    renderHeatmap();
    renderPriority();
  }

  function setAllViewBanners(subtitleText, html) {
    ganttSubtitle.textContent = subtitleText;
    heatmapSubtitle.textContent = subtitleText;
    prioritySubtitle.textContent = subtitleText;
    ganttMeta.textContent = "";
    heatmapMeta.textContent = "";
    priorityMeta.textContent = "";
    ganttContent.innerHTML = html;
    heatmapContent.innerHTML = html;
    priorityContent.innerHTML = html;
  }

  async function loadDashboard() {
    captureGanttScroll();
    refreshBtn.disabled = true;
    refreshBtn.textContent = "Refreshing...";
    if (!currentDashboard) {
      setAllViewBanners(
        "Fetching live data...",
        `
          <div class="state-banner">
            <h3>Loading study data...</h3>
            <p>Fetching events from Google Calendar and rows from both sheets.</p>
          </div>
        `
      );
    } else {
      ganttSubtitle.textContent = "Refreshing...";
      heatmapSubtitle.textContent = "Refreshing...";
      prioritySubtitle.textContent = "Refreshing...";
    }
    try {
      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (res.status === 401) {
        setAllViewBanners(
          "Sign-in required",
          `
            <div class="state-banner">
              <h3>Sign in to load your study data</h3>
              <p>${escapeHtml(data.detail || "Please authorize Google Calendar and Sheets access.")}</p>
            </div>
          `
        );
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
      renderAllViews();
    } catch (err) {
      setAllViewBanners(
        "Load failed",
        `
          <div class="state-banner">
            <h3>Could not load study data</h3>
            <p>${escapeHtml(err.message)}</p>
            <button type="button" class="btn-accent" data-retry-dashboard="true">Retry</button>
          </div>
        `
      );
    } finally {
      refreshBtn.disabled = false;
      refreshBtn.textContent = "Refresh";
    }
  }

  async function loadAuthStatus() {
    try {
      const res = await fetch("/api/auth/status");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return renderAuthStatus(data);
    } catch (err) {
      authBadge.dataset.status = "error";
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
      colorMode = currentSettings.defaultColorMode;
      hideIgnored = Boolean(currentSettings.defaultHideIgnored);
      updateColorModeButton();
      hideIgnoredToggle.checked = hideIgnored;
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
      authBadge.dataset.status = "error";
      authBadge.textContent = "Google: Auth error";
      authCard.hidden = false;
      authCardMessage.textContent = "Google sign-in did not complete.";
      authError.textContent = err.message;
      authError.hidden = false;
      loginBtn.disabled = false;
      authCardLoginBtn.disabled = false;
    }
  }

  function formatDiffCell(oldVal, newVal, changed) {
    const oldStr = oldVal === null || oldVal === undefined ? "empty" : String(oldVal);
    if (!changed) {
      return `<span class="sync-diff-unchanged">${escapeHtml(oldStr)}</span>`;
    }
    const newStr = newVal === null || newVal === undefined ? "empty" : String(newVal);
    return `<span class="sync-diff-changed">${escapeHtml(oldStr)} -&gt; ${escapeHtml(newStr)}</span>`;
  }

  async function openSyncModal() {
    lastFocusedBeforeModal = document.activeElement;
    syncModalError.hidden = true;
    syncModalError.textContent = "";
    syncApplyBtn.hidden = true;
    syncApplyBtn.disabled = true;
    syncModalBody.innerHTML = `<p class="muted">Checking pending changes against Calendar and Learning Efficiency...</p>`;
    syncModal.hidden = false;
    syncCloseBtn.focus();

    try {
      const res = await fetch("/api/sync/preview", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      if (!data.changes || data.changes.length === 0) {
        syncModalBody.innerHTML = `
          <p><strong>Already up to date.</strong></p>
          <p class="muted">${escapeHtml(data.unchangedCount)} matched topic row${data.unchangedCount === 1 ? "" : "s"} checked with no changes needed.</p>
        `;
        return;
      }

      const rowsHtml = data.changes
        .map(
          (row) => `
            <tr>
              <td>${escapeHtml(row.rowNumber)}</td>
              <th scope="row">${escapeHtml(row.topic)}</th>
              <td>${formatDiffCell(row.oldStudiedDate, row.newStudiedDate, row.studiedDateChanged)}</td>
              <td>${formatDiffCell(row.oldLowMastery, row.newLowMastery, row.lowMasteryChanged)}</td>
            </tr>
          `
        )
        .join("");

      const count = data.changes.length;
      syncModalBody.innerHTML = `
        <p>${escapeHtml(count)} row${count === 1 ? "" : "s"} will be updated in Overly Complicated SIR Prioritizer (${escapeHtml(data.unchangedCount)} unchanged).</p>
        <div class="sync-table-wrap" role="region" aria-label="Pending sheet updates" tabindex="0">
          <table class="heatmap-table">
            <thead>
              <tr>
                <th scope="col">Row</th>
                <th scope="col">Topic</th>
                <th scope="col">Studied Date</th>
                <th scope="col">Low Mastery</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
      syncApplyBtn.textContent = `Apply ${count} row update${count === 1 ? "" : "s"}`;
      syncApplyBtn.hidden = false;
      syncApplyBtn.disabled = false;
    } catch (err) {
      syncModalBody.innerHTML = `<p class="muted">Could not preview sheet updates.</p>`;
      syncModalError.textContent = err.message;
      syncModalError.hidden = false;
    }
  }

  function closeSyncModal() {
    if (syncModal.hidden || syncInFlight) return;
    syncModal.hidden = true;
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
  }

  async function handleSyncApply() {
    syncInFlight = true;
    syncModalError.hidden = true;
    syncModalError.textContent = "";
    syncApplyBtn.disabled = true;
    syncCancelBtn.disabled = true;
    syncCloseBtn.disabled = true;
    syncApplyBtn.textContent = "Syncing...";

    try {
      const res = await fetch("/api/sync/apply", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `HTTP ${res.status}`);
      }
      captureGanttScroll();
      currentDashboard = data.dashboard;
      updateSubjectOptions(data.dashboard.subjects || []);
      renderAllViews();
      const fetchedDate = new Date(data.dashboard.fetchedAt);
      const timeLabel = Number.isNaN(fetchedDate.getTime())
        ? ""
        : ` at ${fetchedDate.toLocaleTimeString()}`;
      fetchedAtEl.textContent = `Synced ${data.updatedRows} row${data.updatedRows === 1 ? "" : "s"}${timeLabel}`;
      syncInFlight = false;
      closeSyncModal();
    } catch (err) {
      syncModalError.textContent = `Sync failed: ${err.message}`;
      syncModalError.hidden = false;
      syncApplyBtn.disabled = false;
      syncApplyBtn.textContent = "Retry apply";
    } finally {
      syncInFlight = false;
      syncCancelBtn.disabled = false;
      syncCloseBtn.disabled = false;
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
      colorMode = data.defaultColorMode;
      hideIgnored = Boolean(data.defaultHideIgnored);
      updateColorModeButton();
      hideIgnoredToggle.checked = hideIgnored;
      renderSettingsSummary(currentSettings);
      closeSettingsModal();
      hasScrolledOnce = false;
      savedGanttScrollLeft = null;
      await loadDashboard();
    } catch (err) {
      settingsFormError.textContent = `Could not save settings: ${err.message}`;
      settingsFormError.hidden = false;
    } finally {
      settingsSaveBtn.disabled = false;
      settingsSaveBtn.textContent = "Save settings";
    }
  }

  function handleViewContainerClick(event) {
    if (event.target.closest("[data-retry-dashboard]")) {
      loadDashboard();
      return;
    }
    if (event.target.closest("[data-reset-filters]")) {
      subjectFilter.value = "ALL";
      hideIgnored = false;
      hideIgnoredToggle.checked = false;
      renderAllViews();
    }
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  tabTimeline.addEventListener("click", () => setActiveTab("timeline"));
  tabHeatmap.addEventListener("click", () => setActiveTab("heatmap"));
  tabPriority.addEventListener("click", () => setActiveTab("priority"));
  tabList.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const idx = TABS.indexOf(activeTab);
    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    const next = TABS[nextIdx];
    setActiveTab(next);
    ({ timeline: tabTimeline, heatmap: tabHeatmap, priority: tabPriority })[next].focus();
  });

  colorModeToggle.addEventListener("click", () => {
    colorMode = colorMode === "importance" ? "efficiency" : "importance";
    updateColorModeButton();
    renderGantt();
  });

  hideIgnoredToggle.addEventListener("change", () => {
    hideIgnored = hideIgnoredToggle.checked;
    renderAllViews();
  });

  loginBtn.addEventListener("click", handleLogin);
  authCardLoginBtn.addEventListener("click", handleLogin);
  refreshBtn.addEventListener("click", loadDashboard);
  syncBtn.addEventListener("click", openSyncModal);
  syncCloseBtn.addEventListener("click", closeSyncModal);
  syncCancelBtn.addEventListener("click", closeSyncModal);
  syncApplyBtn.addEventListener("click", handleSyncApply);
  syncModal.addEventListener("click", (event) => {
    if (event.target === syncModal) {
      closeSyncModal();
    }
  });
  jumpLatestBtn.addEventListener("click", scrollToLatest);
  zoomOutBtn.addEventListener("click", () => applyGanttZoom(dayWidth / 1.25));
  zoomInBtn.addEventListener("click", () => applyGanttZoom(dayWidth * 1.25));
  zoomResetBtn.addEventListener("click", () => applyGanttZoom(DEFAULT_DAY_W));
  subjectFilter.addEventListener("change", renderAllViews);

  ganttContent.addEventListener("click", handleViewContainerClick);
  heatmapContent.addEventListener("click", handleViewContainerClick);
  priorityContent.addEventListener("click", handleViewContainerClick);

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
      if (!syncModal.hidden) {
        closeSyncModal();
      } else if (!settingsModal.hidden) {
        closeSettingsModal();
      }
    }
  });

  let savedTheme = "dark";
  let savedZoom = DEFAULT_DAY_W;
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || "dark";
    const storedZoom = localStorage.getItem(ZOOM_KEY);
    if (storedZoom !== null) {
      savedZoom = clampDayWidth(parseFloat(storedZoom));
    }
  } catch (_) {
    savedTheme = "dark";
    savedZoom = DEFAULT_DAY_W;
  }
  dayWidth = savedZoom;
  updateZoomControls();
  applyTheme(savedTheme);
  setActiveTab("timeline");

  (async () => {
    await loadSettings();
    const connected = await loadAuthStatus();
    if (connected) {
      await loadDashboard();
    } else {
      setAllViewBanners(
        "Sign-in required",
        `
          <div class="state-banner">
            <h3>Connect your Google account to view your study data</h3>
            <p>Use the Sign in with Google button above to authorize Calendar and Sheets access.</p>
          </div>
        `
      );
    }
  })();
})();
