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
  let lastFocusedBeforeModal = null;

  const authBadge = document.getElementById("auth-badge");
  const authCard = document.getElementById("auth-card");
  const authCardMessage = document.getElementById("auth-card-message");
  const authError = document.getElementById("auth-error");
  const loginBtn = document.getElementById("login-btn");
  const authCardLoginBtn = document.getElementById("auth-card-login-btn");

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

  function applyTheme(theme) {
    const valid = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", valid);
    themeToggle.textContent = valid === "dark" ? "Switch to Light" : "Switch to Dark";
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch (_) {
      // Ignore storage failures in restricted browser modes.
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

  async function loadAuthStatus() {
    try {
      const res = await fetch("/api/auth/status");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      renderAuthStatus(data);
    } catch (err) {
      authBadge.textContent = "Google: Auth error";
      authCard.hidden = false;
      authCardMessage.textContent = "Could not load authentication status.";
      authError.textContent = `Failed to reach /api/auth/status: ${err.message}`;
      authError.hidden = false;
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
      renderAuthStatus(data);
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

  loginBtn.addEventListener("click", handleLogin);
  authCardLoginBtn.addEventListener("click", handleLogin);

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
    if (event.key === "Escape" && !settingsModal.hidden) {
      closeSettingsModal();
    }
  });

  let savedTheme = "dark";
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || "dark";
  } catch (_) {
    savedTheme = "dark";
  }
  applyTheme(savedTheme);
  loadAuthStatus();
  loadSettings();
})();
