let fullData = [];
let sortMode = "sacred";
let sortDirection = "asc";
let viewMode = "comfortable";
let sharedView = null; // { code, ids: Set<string> } when viewing someone else's shared progress
let pendingSharedCode = null;
let pendingSharedProgress = null;
let pendingCatchupItem = null;
let pendingCatchupEpisodes = [];
let lastEpisodeWatchAction = null; // { id, show, season, time } - used for rapid-click detection
let pendingWatchUndo = null;
let pendingHideUndo = null; // { ids: string[], restore: boolean } - undo for hide/restore actions
let hiddenIds = loadHiddenIds();
let selectMode = false;
const selectedIds = new Set();
let watchUndoTimer = null;
const WATCH_UNDO_DURATION_MS = 10000;
const RAPID_WATCH_WINDOW_MS = 5000;
const expandedGroups = new Set();
const VIEW_MODES = new Set(["comfortable", "compact", "list"]);
const FILTER_URL_KEYS = ["q", "sort", "direction", "type", "canon", "universe", "hide", "view"];
const SORT_MODE_LABELS = {
  release: "Release",
  sacred: "Sacred Timeline",
  "timeline": "Timeline"
};

const MULTIVERSE_LABELS = {
  "0":  "Earth-616 (MCU)",
  "1":  "Earth-688 (SSU)",
  "2":  "Earth-26320 (Blade)",
  "3":  "Earth-10005 (X-Men)",
  "4":  "Earth-96283 (Spider-Man, 2002)",
  "5":  "Earth-120703 (The Amazing Spider-Man)",
  "6":  "Earth-701306 (Daredevil - Fox)",
  "7":  "Earth-121698 (Fantastic Four 2005)",
  "8":  "Earth-TRN554 (Fantastic Four 2015)",
  "9":  "What If...? - An Immersive Story",
  "10": "Earth-1610 (Spiderverse)",
  "11": "Loki",
  "12": "Earth-828 (Fantastic Four: First Steps)",
  "13": "Earth-TRN414 (X-Men Days Of Future Past)",
  "14": "Earth-82111 (Super Soldier Peggy Carter)",
  "15": "Earth-21818 (Ravager T'Challa)",
  "16": "Earth-51825 (Avengers Assassinated)",
  "17": "Earth-91233 (Corrupted Doctor Strange)",
  "18": "Earth-89521 (Zombie Outbreak)",
  "19": "Earth-32938 (Killmonger's War)",
  "20": "Earth-72124 (Party Prince Thor)",
  "21": "Earth-29929 (Age of Ultron)",
  "22": "Barren Wasteland",
  "23": "Earth-625 (Nova Corps Nebula)",
  "24": "Celestial Invader Ego Universe",
  "25": "Gamma Enhanced Happy Hogan Universe",
  "26": "Sakaarian Iron Man Universe",
  "27": "Earth-43166 (Tesseract Powered Kahhori)",
  "28": "Merciful Hela Universe",
  "29": "Forerunner Steve Rogers Universe",
  "30": "Reforged Universe",
  "31": "Invading Gamma Beasts Universe",
  "32": "Cosmic Queen Agatha Harkness Universe",
  "33": "Stark Assassination Prevented Universe",
  "34": "Emergence Destroyed Earth Universe",
  "35": "Wild West Heroes Universe",
  "36": "Reflective Infinity Ultron Universe",
  "37": "Earth-86445 (Your Friendly Neighborhood Spider-Man)",
  "38": "Earth-92131 (X-Men TAS / Spider-Man / X-Men '97)",
  "39": "Earth-17372 (The Gifted)",
  "40": "Earth-90214 (Spider-Noir)",
  "41": "Earth-534834 (Iron Man TAS / The Incredible Hulk / Fantastic Four TAS)",
  "42": "Earth-17040 (Legion)"
};

function multiverseName(val) {
  return MULTIVERSE_LABELS[String(val)] || `Multiverse ${val}`;
}

function createMultiverseChip(mv) {
  const label = document.createElement("label");
  label.className = "filter-chip mv-chip";
  const color = MV_TINTS[String(mv)];
  if (color) label.style.setProperty("--chip-color", color);

  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.value = mv;

  const span = document.createElement("span");
  span.textContent = multiverseName(mv);

  label.appendChild(cb);
  label.appendChild(span);
  return label;
}

function multiverseFilterInputs(selector = "") {
  return document.querySelectorAll(`#multiverseFilter input:not(.filter-group-toggle)${selector}`);
}

function syncFilterSubmenus() {
  document.querySelectorAll(".filter-submenu").forEach(menu => {
    const groupToggle = menu.querySelector(".filter-group-toggle");
    const childInputs = Array.from(menu.querySelectorAll(".filter-submenu-options input"));
    if (!groupToggle || childInputs.length === 0) return;

    const checkedCount = childInputs.filter(input => input.checked).length;
    groupToggle.checked = checkedCount === childInputs.length;
    groupToggle.indeterminate = checkedCount > 0 && checkedCount < childInputs.length;
  });
}

const STUDIO_TINTS = {
  "Marvel Studios":   "#e71912",
  "Disney+":          "#7b7cf8",
  "ABC":              "#0ea36a",
  "Netflix":          "#e87722",
  "Hulu":             "#1ce783",
  "Freeform":         "#9b5de5",
  "One Shot":         "#14b8a6",
  "Sony":             "#5b9cf6",
  "Fox":              "#f4a100",
  "FX":               "#0d9488",
  "New Line Cinema":  "#00b4d8",
  "Spike":            "#c026d3",
  "YouTube":          "#ff2d7e",
  "WHIH":             "#607d8b",
  "Daily Bugle":      "#eab308",
  "Other":            "#8d99ae"
};

const MV_TINTS = {
  "0":  "#e71912",
  "1":  "#ff9800",
  "2":  "#a7b027",
  "3":  "#0d8c12",
  "4":  "#3643f4",
  "5":  "#a33fb5",
  "6":  "#cd795a",
  "7":  "#673ab7",
  "8":  "#607d8b",
  "9":  "#009688",
  "10": "#b8c22a",
  "11": "#ff5722",
  "12": "#e91e63",
  "13": "#73a53a",
  "14": "#2f80ed",
  "15": "#27ae60",
  "16": "#f2994a",
  "17": "#9b51e0",
  "18": "#6fcf97",
  "19": "#eb5757",
  "20": "#f2c94c",
  "21": "#56ccf2",
  "22": "#828282",
  "23": "#00a7a7",
  "24": "#8f5f2a",
  "25": "#d96c06",
  "26": "#6d5dfc",
  "27": "#0099ff",
  "28": "#b3427a",
  "29": "#795548",
  "30": "#455a64",
  "31": "#00bcd4",
  "32": "#c2185b",
  "33": "#7cb342",
  "34": "#d84315",
  "35": "#8d6e63",
  "36": "#607d8b",
  "37": "#1565c0",
  "38": "#ffb300",
  "40": "#c084fc",
  "42": "#db2777"
};

function normalizeSortMode(value) {
  return ["release", "sacred", "timeline"].includes(value) ? value : "release";
}

function normalizeSortDirection(value) {
  return value === "desc" ? "desc" : "asc";
}

function normalizeViewMode(value) {
  return VIEW_MODES.has(value) ? value : "comfortable";
}

function getUrlValues(params, key) {
  return params.getAll(key)
    .flatMap(value => value.split(","))
    .map(value => value.trim())
    .filter(Boolean);
}

function hasUrlFilterState(params = new URLSearchParams(window.location.search)) {
  return FILTER_URL_KEYS.some(key => params.has(key));
}

function setSearchValue(value) {
  const searchInput = document.getElementById("search");
  const searchClear = document.getElementById("searchClear");
  if (!searchInput) return;
  searchInput.value = value || "";
  if (searchClear) searchClear.hidden = searchInput.value === "";
}

function setPanelValues(panelSelector, values) {
  const selected = new Set(values.map(String));
  document.querySelectorAll(`${panelSelector} input:not(.filter-group-toggle)`).forEach(input => {
    input.checked = selected.has(String(input.value));
  });
}

function getFilterState() {
  return {
    search: document.getElementById("search")?.value.trim() || "",
    typeVals: Array.from(document.querySelectorAll("#typeFilter input:checked")).map(c => c.value),
    canonVals: Array.from(document.querySelectorAll("#canonFilter input:checked")).map(c => c.value),
    mvVals: Array.from(multiverseFilterInputs(":checked")).map(c => c.value),
    sortMode,
    sortDirection,
    viewMode,
    hideWatched: document.getElementById("hideWatched")?.checked === true
  };
}

function updateUrlFromState(state = getFilterState()) {
  const params = new URLSearchParams(window.location.search);
  FILTER_URL_KEYS.forEach(key => params.delete(key));

  if (state.search) params.set("q", state.search);
  if (state.sortMode !== "sacred") params.set("sort", state.sortMode);
  if (state.sortDirection !== "asc") params.set("direction", state.sortDirection);
  state.typeVals.forEach(value => params.append("type", value));
  state.canonVals.forEach(value => params.append("canon", value));
  state.mvVals.forEach(value => params.append("universe", value));
  if (state.hideWatched) params.set("hide", "1");
  if (state.viewMode !== "comfortable") params.set("view", state.viewMode);

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  try {
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Some local file previews may block replaceState; filters still work.
  }
}

function updateViewControls() {
  document.body.classList.toggle("view-compact", viewMode === "compact");
  document.body.classList.toggle("view-list",    viewMode === "list");
  document.querySelectorAll("[data-view-mode]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.viewMode === viewMode));
  });
  updateSortControls();
}

function setViewMode(mode, { save = false } = {}) {
  viewMode = normalizeViewMode(mode);
  updateViewControls();
  if (save) {
    saveFilterState();
    renderList(filteredData());
  }
}

function saveFilterState({ updateUrl = true } = {}) {
  const state = getFilterState();
  localStorage.setItem("filter_type",       JSON.stringify(state.typeVals));
  localStorage.setItem("filter_canon",      JSON.stringify(state.canonVals));
  localStorage.setItem("filter_multiverse", JSON.stringify(state.mvVals));
  localStorage.setItem("filter_sort",       state.sortMode);
  localStorage.setItem("filter_sortDirection", state.sortDirection);
  localStorage.setItem("filter_hideWatched", state.hideWatched);
  localStorage.setItem("filter_viewMode",   state.viewMode);
  if (updateUrl) updateUrlFromState(state);
}

function getSortModeLabel() {
  return SORT_MODE_LABELS[sortMode] || SORT_MODE_LABELS.release;
}

function updateSortControls() {
  const btn = document.getElementById("sortFilterBtn");
  if (!btn) return;

  const isAscending = sortDirection === "asc";
  const directionLabel = isAscending ? "Old → New" : "New → Old";
  const ariaDirectionLabel = isAscending ? "Old to New" : "New to Old";
  const summary = btn.querySelector(".sort-summary");
  const hideWatched = document.getElementById("hideWatched")?.checked === true;
  const hasActiveOption =
    sortDirection !== "asc"
    || hideWatched
    || viewMode !== "comfortable";
  const sortSummaryText = sortMode === "release"
    ? directionLabel
    : `${directionLabel} · ${getSortModeLabel()}`;

  btn.setAttribute(
    "aria-label",
    sortMode === "release"
      ? `View: ${ariaDirectionLabel}`
      : `View: ${ariaDirectionLabel}, ${getSortModeLabel()}`
  );
  btn.classList.toggle("has-active", hasActiveOption);
  if (summary) summary.textContent = sortSummaryText;

  document.querySelectorAll("[data-sort-mode]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.sortMode === sortMode));
  });
  document.querySelectorAll("[data-sort-direction]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.sortDirection === sortDirection));
  });
}

function restoreFilterState() {
  const restore = (storageKey, panelSelector) => {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    saved.forEach(val => {
      const cb = document.querySelector(`${panelSelector} input[value=${CSS.escape(val)}]`);
      if (cb) cb.checked = true;
    });
  };
  restore("filter_type",       "#typeFilter");
  // Default: both canon and non-canon checked if no saved preference exists
  if (!localStorage.getItem("filter_canon")) {
    document.querySelectorAll("#canonFilter input").forEach(cb => cb.checked = true);
  } else {
    restore("filter_canon", "#canonFilter");
  }
  restore("filter_multiverse", "#multiverseFilter");
  setSearchValue("");

  const savedSort = localStorage.getItem("filter_sort");
  if (savedSort) {
    sortMode = normalizeSortMode(savedSort);
  }
  sortDirection = normalizeSortDirection(localStorage.getItem("filter_sortDirection") || "asc");

  const savedHide = localStorage.getItem("filter_hideWatched");
  if (savedHide !== null) {
    document.getElementById("hideWatched").checked = savedHide === "true";
  }
  updateSeasonCatchupMenuVisibility();
  setViewMode(localStorage.getItem("filter_viewMode") || "comfortable");

  const params = new URLSearchParams(window.location.search);
  if (hasUrlFilterState(params)) {
    if (params.has("q")) setSearchValue(params.get("q") || "");
    if (params.has("sort")) sortMode = normalizeSortMode(params.get("sort"));
    if (params.has("direction")) sortDirection = normalizeSortDirection(params.get("direction"));
    if (params.has("hide")) {
      document.getElementById("hideWatched").checked =
        params.get("hide") === "1" || params.get("hide") === "true";
    }
    if (params.has("type")) setPanelValues("#typeFilter", getUrlValues(params, "type"));
    if (params.has("canon")) setPanelValues("#canonFilter", getUrlValues(params, "canon"));
    if (params.has("universe")) setPanelValues("#multiverseFilter", getUrlValues(params, "universe"));
    if (params.has("view")) setViewMode(params.get("view"));
    saveFilterState({ updateUrl: false });
  }

  updateSortControls();
  updateViewControls();

  document.querySelectorAll(".filter-submenu").forEach(menu => {
    menu.open = menu.querySelector(".filter-submenu-options input:checked") !== null;
  });
  syncFilterSubmenus();
}

function setFilterPanelChecked(panelSelector, checked) {
  document.querySelectorAll(`${panelSelector} input:not(.filter-group-toggle)`).forEach(cb => {
    cb.checked = checked;
  });
  syncFilterSubmenus();
  saveFilterState();
  renderList(filteredData());
}

function selectFilterPanel(panelSelector) {
  setFilterPanelChecked(panelSelector, true);
}

function clearFilterPanel(panelSelector) {
  setFilterPanelChecked(panelSelector, false);
}


// ─── Hidden items (removed from the visible tracker and from all stats) ───
function loadHiddenIds() {
  try {
    const saved = JSON.parse(localStorage.getItem("hidden_ids") || "[]");
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function saveHiddenIds() {
  localStorage.setItem("hidden_ids", JSON.stringify([...hiddenIds]));
}

function isHidden(id) {
  // A shared link carries the sender's hidden list, so a shared view mirrors their tracker.
  if (sharedView) return sharedView.hidden ? sharedView.hidden.has(id) : false;
  return hiddenIds.has(id);
}

function setHiddenIds(ids) {
  hiddenIds = new Set(ids);
  saveHiddenIds();
}

function visibleData() {
  return fullData.filter(item => !isHidden(item.id));
}

function setSelectMode(on) {
  selectMode = !!on && !sharedView;
  selectedIds.clear();
  document.body.classList.toggle("select-mode", selectMode);
  const btn = document.getElementById("selectModeBtn");
  if (btn) {
    btn.setAttribute("aria-pressed", String(selectMode));
    btn.querySelector(".btn-label").textContent = selectMode ? "Done" : "Select";
  }
  updateSelectionBar();
  renderList(filteredData());
}

function toggleSelected(id) {
  if (selectedIds.has(id)) selectedIds.delete(id);
  else selectedIds.add(id);
  updateSelectionBar();
}

// Add every title of the shows that already have a selected episode.
function selectWholeShows() {
  const shows = new Set(fullData.filter(item => selectedIds.has(item.id) && isEpisode(item)).map(item => item.show));
  visibleData().forEach(item => {
    if (isEpisode(item) && shows.has(item.show)) selectedIds.add(item.id);
  });
  updateSelectionBar();
}

function updateSelectionBar() {
  const bar = document.getElementById("selectionBar");
  if (!bar) return;
  bar.hidden = !selectMode;
  const n = selectedIds.size;
  document.getElementById("selectionCount").textContent = `${n} selected`;
  document.getElementById("hideSelectedBtn").disabled = n === 0;
  document.getElementById("selectShowBtn").disabled =
    !fullData.some(item => selectedIds.has(item.id) && isEpisode(item));
  document.querySelectorAll("[data-select-id]").forEach(el => {
    const on = selectedIds.has(el.dataset.selectId);
    el.classList.toggle("is-selected", on);
    el.setAttribute("aria-selected", String(on));
  });
}

function updateHiddenButton() {
  const btn = document.getElementById("hiddenItemsBtn");
  if (!btn) return;
  btn.hidden = hiddenIds.size === 0 || !!sharedView;
  const count = btn.querySelector(".filter-count");
  if (count) count.textContent = hiddenIds.size;
}

function hideItems(ids) {
  const toHide = ids.filter(id => !isHidden(id));
  if (!toHide.length) return;
  clearWatchUndo();
  toHide.forEach(id => hiddenIds.add(id));
  saveHiddenIds();
  pendingHideUndo = { ids: toHide, restore: false };
  showUndoToast(`${toHide.length === 1 ? "1 item" : `${toHide.length} items`} hidden.`);
}

function restoreItems(ids, { withUndo = true } = {}) {
  const toRestore = ids.filter(id => isHidden(id));
  if (!toRestore.length) return;
  clearWatchUndo();
  toRestore.forEach(id => hiddenIds.delete(id));
  saveHiddenIds();
  if (withUndo) {
    pendingHideUndo = { ids: toRestore, restore: true };
    showUndoToast(`${toRestore.length === 1 ? "1 item" : `${toRestore.length} items`} restored.`);
  }
}

function showUndoToast(message) {
  document.getElementById("watchUndoToast").hidden = false;
  document.getElementById("watchUndoMessage").textContent = message;
  startWatchUndoTimer();
}

function createHideButton(ids, label) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "hide-btn";
  btn.title = "Hide from tracker";
  btn.setAttribute("aria-label", `Hide ${label}`);
  btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
  btn.addEventListener("click", event => {
    event.stopPropagation();
    hideItems(ids);
    updateHiddenButton();
    renderList(filteredData());
  });
  return btn;
}

function hideSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  hideItems(ids);
  setSelectMode(false);
  updateHiddenButton();
}

function renderHiddenList() {
  const list = document.getElementById("hiddenItemsList");
  list.innerHTML = "";
  const items = fullData.filter(item => isHidden(item.id));
  document.getElementById("restoreAllHiddenBtn").hidden = items.length === 0;
  document.getElementById("hiddenItemsEmpty").hidden = items.length !== 0;
  items.forEach(item => {
    const row = document.createElement("div");
    row.className = "hidden-item-row";
    const label = document.createElement("span");
    label.className = "hidden-item-title";
    label.textContent = getDisplayTitle(item);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hidden-item-restore";
    btn.textContent = "Restore";
    btn.addEventListener("click", () => {
      restoreItems([item.id], { withUndo: false });
      renderHiddenList();
      updateHiddenButton();
      renderList(filteredData());
    });
    row.append(label, btn);
    list.appendChild(row);
  });
}

function isMarkedWatched(id) {
  if (sharedView) return sharedView.ids.has(id);
  return localStorage.getItem(`watched_${id}`) === "true";
}

function todayDateString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function getWatchedDate(id) {
  return localStorage.getItem(`watched_date_${id}`) || "";
}

function setWatchedDate(id, dateStr) {
  if (dateStr) {
    localStorage.setItem(`watched_date_${id}`, dateStr);
  } else {
    localStorage.removeItem(`watched_date_${id}`);
  }
}

function markWatched(id, watched) {
  localStorage.setItem(`watched_${id}`, watched);
  if (watched) {
    if (!getWatchedDate(id)) setWatchedDate(id, todayDateString());
  } else {
    setWatchedDate(id, "");
  }
}

function pauseWatchUndoTimer() {
  clearTimeout(watchUndoTimer);
  watchUndoTimer = null;
}

function clearWatchUndo() {
  pauseWatchUndoTimer();
  pendingWatchUndo = null;
  pendingHideUndo = null;
  document.getElementById("watchUndoToast").hidden = true;
  document.getElementById("watchUndoMessage").textContent = "";
}

function startWatchUndoTimer() {
  pauseWatchUndoTimer();
  const toast = document.getElementById("watchUndoToast");
  const modalOpen = !document.getElementById("progressModal").classList.contains("hidden");
  if ((!pendingWatchUndo && !pendingHideUndo) || document.hidden || modalOpen || toast.contains(document.activeElement)) return;
  watchUndoTimer = setTimeout(clearWatchUndo, WATCH_UNDO_DURATION_MS);
}

function markWatchedWithUndo(items, watched) {
  if (!items.length || sharedView) return;
  // Preserve the actual stored values, including a missing date, before marking.
  pendingWatchUndo = items.map(item => ({
    id: item.id,
    watched: localStorage.getItem(`watched_${item.id}`),
    date: localStorage.getItem(`watched_date_${item.id}`)
  }));
  items.forEach(item => markWatched(item.id, watched));
  const title = items.length === 1 ? getDisplayTitle(items[0]) : `${items.length} episodes`;
  document.getElementById("watchUndoToast").hidden = false;
  document.getElementById("watchUndoMessage").textContent = `${title} marked ${watched ? "watched" : "unwatched"}.`;
  startWatchUndoTimer();
}

function undoWatchChange() {
  if (pendingHideUndo) {
    const { ids, restore } = pendingHideUndo;
    clearWatchUndo();
    ids.forEach(id => (restore ? hiddenIds.add(id) : hiddenIds.delete(id)));
    saveHiddenIds();
    updateHiddenButton();
    renderList(filteredData());
    return;
  }
  if (!pendingWatchUndo || sharedView) return;
  const previous = pendingWatchUndo;
  const restoreFocus = document.getElementById("watchUndoToast").contains(document.activeElement);
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  clearWatchUndo();
  previous.forEach(item => {
    for (const [key, value] of [[`watched_${item.id}`, item.watched], [`watched_date_${item.id}`, item.date]]) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  });
  lastEpisodeWatchAction = null;
  renderList(filteredData());
  if (restoreFocus) {
    const toggle = Array.from(document.querySelectorAll(".watched-toggle"))
      .find(input => input.dataset.id === previous[0].id);
    (toggle || document.getElementById("search")).focus({ preventScroll: true });
  }
  window.scrollTo(scrollX, scrollY);
}

function formatWatchedDateShort(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Mobile browsers open the native date picker on any tap of the field, but
// desktop Safari has no clickable calendar icon of its own and relies on
// showPicker() (or the keyboard) to open it - call it as a supplementary
// trigger; harmless if the picker is already opening on its own.
function tryShowPicker(input) {
  if (typeof input.showPicker === "function") {
    try {
      input.showPicker();
    } catch {
      // Already open, or blocked for lack of transient user activation.
    }
  }
}

async function loadData() {
  fullData = await fetch("mcu.json").then(r => r.json());
  populateFilters();
  restoreFilterState();
  renderList(filteredData());
  handleSharedProgressParam();

  document.querySelectorAll("[data-sort-mode]").forEach(button => {
    button.addEventListener("click", () => {
      sortMode = normalizeSortMode(button.dataset.sortMode);
      updateSortControls();
      saveFilterState();
      renderList(filteredData());
    });
  });

  document.querySelectorAll("[data-sort-direction]").forEach(button => {
    button.addEventListener("click", () => {
      sortDirection = normalizeSortDirection(button.dataset.sortDirection);
      updateSortControls();
      saveFilterState();
      renderList(filteredData());
    });
  });

  document.getElementById("printBtn")?.addEventListener("click", () => {
    closeAllDropdowns();
    const dropdown = document.getElementById("dropdown");
    const hamburger = document.getElementById("hamburger");
    const hamburgerIcon = document.getElementById("hamburger-icon");
    dropdown?.classList.add("hidden");
    hamburger?.setAttribute("aria-expanded", "false");
    hamburgerIcon?.classList.remove("open");
    preparePrintView();
    window.print();
  });

  ["typeFilter", "canonFilter", "multiverseFilter"].forEach(id => {
    document.getElementById(id).addEventListener("change", event => {
      if (event.target.classList.contains("filter-group-toggle")) return;
      syncFilterSubmenus();
      saveFilterState();
      renderList(filteredData());
    });
  });

  const searchInput = document.getElementById("search");
  const searchClear = document.getElementById("searchClear");
  searchInput.addEventListener("input", () => {
    searchClear.hidden = searchInput.value === "";
    saveFilterState();
    renderList(filteredData());
  });
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    searchClear.hidden = true;
    searchInput.focus();
    saveFilterState();
    renderList(filteredData());
  });

  document.getElementById("hideWatched").addEventListener("change", () => {
    updateSortControls();
    saveFilterState();
    renderList(filteredData());
  });

  document.querySelectorAll("[data-view-mode]").forEach(button => {
    button.addEventListener("click", () => {
      setViewMode(button.dataset.viewMode, { save: true });
    });
  });

initFilterDropdowns();

  document.getElementById("clearAllBtn").addEventListener("click", () => {
    document.querySelectorAll(
      "#typeFilter input, #canonFilter input, #multiverseFilter input:not(.filter-group-toggle)"
    ).forEach(cb => cb.checked = false);
    syncFilterSubmenus();
    saveFilterState();
    renderList(filteredData());
  });
}

function populateFilters() {
  const preferredOrder = [
    "Marvel Studios", "Disney+", "ABC", "Netflix", "Hulu", "Freeform",
    "One Shot", "Sony", "Fox", "New Line Cinema", "Spike", "YouTube", "WHIH",
    "Daily Bugle", "Other"
  ];

  const types = [...new Set(fullData.map(item => item.type))]
    .filter(Boolean)
    .sort((a, b) => {
      const ia = preferredOrder.indexOf(a), ib = preferredOrder.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

  const multiverses = [...new Set(fullData.map(item => item.multiverse))]
    .filter(v => v !== undefined && v !== null)
    .sort((a, b) => a - b);

  const typeChips = document.querySelector("#typeFilter .type-checkboxes");
  types.forEach(type => {
    const label = document.createElement("label");
    label.className = "filter-chip studio-chip";
    const color = STUDIO_TINTS[type];
    if (color) label.style.setProperty("--chip-color", color);
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = type;
    const span = document.createElement("span");
    span.textContent = type;
    label.appendChild(cb);
    label.appendChild(span);
    typeChips.appendChild(label);
  });

  const mvChips = document.querySelector("#multiverseFilter .multiverse-checkboxes");
  const whatIfMultiverseIds = new Set(
    fullData
      .filter(item => item.show === "What If...?" || item.id === "what_if_an_immersive_story")
      .map(item => item.multiverse)
  );
  const mainMultiverses = multiverses.filter(mv => !whatIfMultiverseIds.has(mv));
  const whatIfMultiverses = multiverses.filter(mv => whatIfMultiverseIds.has(mv));

  mainMultiverses.forEach(mv => mvChips.appendChild(createMultiverseChip(mv)));

  if (whatIfMultiverses.length > 0) {
    const whatIfMenu = document.createElement("details");
    whatIfMenu.className = "filter-submenu";

    const summary = document.createElement("summary");
    const title = document.createElement("span");
    title.textContent = "What If...?";

    const groupLabel = document.createElement("label");
    groupLabel.className = "filter-submenu-toggle";
    groupLabel.addEventListener("click", event => event.stopPropagation());

    const groupToggle = document.createElement("input");
    groupToggle.type = "checkbox";
    groupToggle.className = "filter-group-toggle";
    groupToggle.setAttribute("aria-label", "Select all What If...? universes");

    const groupMark = document.createElement("span");
    groupMark.className = "filter-submenu-check";

    groupLabel.appendChild(groupToggle);
    groupLabel.appendChild(groupMark);

    const count = document.createElement("span");
    count.className = "filter-submenu-count";
    count.textContent = whatIfMultiverses.length;

    const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chevron.classList.add("submenu-chevron");
    chevron.setAttribute("width", "10");
    chevron.setAttribute("height", "10");
    chevron.setAttribute("viewBox", "0 0 10 10");
    chevron.setAttribute("fill", "none");
    chevron.setAttribute("stroke", "currentColor");
    chevron.setAttribute("stroke-width", "2");
    chevron.setAttribute("stroke-linecap", "round");
    chevron.setAttribute("stroke-linejoin", "round");
    const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("points", "2,3 5,7 8,3");
    chevron.appendChild(polyline);

    const options = document.createElement("div");
    options.className = "filter-submenu-options";
    whatIfMultiverses.forEach(mv => options.appendChild(createMultiverseChip(mv)));

    groupToggle.addEventListener("change", () => {
      options.querySelectorAll("input").forEach(input => {
        input.checked = groupToggle.checked;
      });
      syncFilterSubmenus();
      saveFilterState();
      renderList(filteredData());
    });

    summary.appendChild(title);
    summary.appendChild(groupLabel);
    summary.appendChild(count);
    summary.appendChild(chevron);
    whatIfMenu.appendChild(summary);
    whatIfMenu.appendChild(options);
    mvChips.appendChild(whatIfMenu);
  }

}

function isEpisode(item) {
  return typeof item.show === "string" && item.show.trim() !== ""
    && item.season != null && !Number.isNaN(Number(item.season))
    && item.episode != null && !Number.isNaN(Number(item.episode));
}

// Episodes from the same show + season, ordered by release date.
function getSeasonEpisodes(item) {
  const season = Math.trunc(Number(item.season));
  return visibleData().filter(it =>
    isEpisode(it)
    && it.id !== item.id
    && it.show === item.show
    && Math.trunc(Number(it.season)) === season
  );
}

// Earlier, unwatched episodes from the same show + season, ordered by release date.
function getEarlierUnwatchedSeasonEpisodes(item) {
  const itemDate = new Date(item.release_date);
  return getSeasonEpisodes(item)
    .filter(it => new Date(it.release_date) < itemDate && !isMarkedWatched(it.id))
    .sort((a, b) => new Date(a.release_date) - new Date(b.release_date));
}

// All other unwatched episodes from the same show + season, regardless of order.
function getOtherUnwatchedSeasonEpisodes(item) {
  return getSeasonEpisodes(item)
    .filter(it => !isMarkedWatched(it.id))
    .sort((a, b) => new Date(a.release_date) - new Date(b.release_date));
}

// Tracks the last episode marked watched so back-to-back clicks can be
// detected as a "binge" and offered a season catch-up prompt instead.
function recordEpisodeWatchAndCheckRapid(item) {
  const prev = lastEpisodeWatchAction;
  const isRapid = !!prev
    && prev.id !== item.id
    && prev.show === item.show
    && Math.trunc(Number(prev.season)) === Math.trunc(Number(item.season))
    && (Date.now() - prev.time) <= RAPID_WATCH_WINDOW_MS;
  lastEpisodeWatchAction = { id: item.id, show: item.show, season: item.season, time: Date.now() };
  return isRapid;
}

// Only relevant in Release order: offers to backfill earlier unwatched
// episodes in the same season, or - if two episodes were just marked watched
// in quick succession - offers to finish the whole season.
function isSeasonCatchupEnabled() {
  return localStorage.getItem("setting_seasonCatchup") !== "false";
}

function setSeasonCatchupEnabled(enabled) {
  localStorage.setItem("setting_seasonCatchup", String(enabled));
  updateSeasonCatchupMenuVisibility();
}

function updateSeasonCatchupMenuVisibility() {
  const menuBtn = document.getElementById("seasonCatchupMenuBtn");
  if (menuBtn) menuBtn.hidden = isSeasonCatchupEnabled();
}

function checkSeasonCatchup(item) {
  if (sortMode !== "release" || !isEpisode(item) || !isSeasonCatchupEnabled()) return;
  const isRapid = recordEpisodeWatchAndCheckRapid(item);

  if (isRapid) {
    const rest = getOtherUnwatchedSeasonEpisodes(item);
    if (rest.length > 0) {
      openSeasonCatchupModal(item, rest, true);
      return;
    }
  }

  const earlier = getEarlierUnwatchedSeasonEpisodes(item);
  if (earlier.length === 0) return;
  openSeasonCatchupModal(item, earlier, false);
}

function openSeasonCatchupModal(item, episodesToMark, isRapid) {
  pendingCatchupItem = item;
  pendingCatchupEpisodes = episodesToMark;
  const seasonNum = Math.trunc(Number(item.season));
  const count = episodesToMark.length;
  const episodeWord = count === 1 ? "episode" : "episodes";
  const desc = isRapid
    ? `Looks like you're catching up on ${item.show} - mark the other ${count} unwatched ${episodeWord} in Season ${seasonNum} as watched too?`
    : `Mark the ${count} unwatched ${episodeWord} before this one in ${item.show} Season ${seasonNum} as watched too?`;
  document.getElementById("seasonCatchupDesc").textContent = desc;
  openProgressModal("seasonCatchup");
}

function buildRenderGroups(data) {
  const result = [];
  let i = 0;
  while (i < data.length) {
    const item = data[i];
    if (isEpisode(item)) {
      let j = i + 1;
      while (j < data.length && isEpisode(data[j]) && data[j].show === item.show) j++;
      const run = data.slice(i, j);
      if (run.length >= 2) {
        result.push({ type: "group", show: item.show, items: run });
      } else {
        result.push({ type: "single", item: run[0] });
      }
      i = j;
    } else {
      result.push({ type: "single", item });
      i++;
    }
  }
  return result;
}

function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeExternalUrl(url) {
  if (typeof url !== "string" || url.trim() === "") return "";
  try {
    const parsed = new URL(url, window.location.href);
    return /^https?:$/.test(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

function externalLinkIcon() {
  return `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 3h6v6"/>
      <path d="M10 14 21 3"/>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    </svg>
  `;
}

function createSourceLinkHtml(url, label) {
  const normalizedUrl = normalizeExternalUrl(url);
  if (!normalizedUrl) return "";
  return `
    <a class="source-link card-source-link" href="${escapeAttribute(normalizedUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeAttribute(label)}" title="${escapeAttribute(label)}">
      ${externalLinkIcon()}
      <span class="source-link-label">View</span>
    </a>
  `;
}

function createSourceLinkElement(url, label) {
  const normalizedUrl = normalizeExternalUrl(url);
  if (!normalizedUrl) return null;

  const link = document.createElement("a");
  link.className = "source-link episode-source-link";
  link.href = normalizedUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", label);
  link.title = label;
  link.innerHTML = `${externalLinkIcon()}<span class="source-link-label">View</span>`;
  link.addEventListener("click", event => event.stopPropagation());
  return link;
}

function createSingleCard(item) {
  const card = document.createElement("div");
  card.classList.add("mcu-card");

  const checked = isMarkedWatched(item.id);
  if (checked) card.classList.add("is-watched");

  const color = MV_TINTS[String(item.multiverse)];
  if (color) card.style.setProperty("--mv-color", color);

  const studioColor = STUDIO_TINTS[item.type];
  if (studioColor) card.style.setProperty("--studio-color", studioColor);

  const releaseDate = new Date(item.release_date);
  const formattedDate = releaseDate.toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC"
  });
  const formattedRuntime = formatRuntimeLong(item.runtime);

  const mvLabelFull = multiverseName(item.multiverse);
  const earthMatch  = mvLabelFull.match(/(Earth-[^\s(]+)/);
  const mvLabel     = earthMatch ? earthMatch[1] : mvLabelFull;

  const nonCanonBadge = item.canon === false
    ? `<span class="non-canon-badge">Non-Canon</span>`
    : "";

  const isShow = isEpisode(item);

  const epBadge = isShow
    ? `<span class="card-ep-badge">S${Math.trunc(Number(item.season))} - E${Math.trunc(Number(item.episode))}</span>`
    : "";

  const titleBlock = isShow
    ? `<div class="card-show">${item.show}</div><div class="card-ep-title">${item.title}</div>`
    : `<div class="card-title">${item.title}</div>`;
  const sourceLink = createSourceLinkHtml(item.url, `Open ${getDisplayTitle(item)}`);

  card.innerHTML = `
    <div class="card-top">
      <div class="card-top-left">
        <span class="card-type">${item.type}</span>
        ${nonCanonBadge}
      </div>
      ${epBadge}
    </div>
    ${titleBlock}
    <div class="card-bottom">
      <div class="card-info">
        <span class="card-meta">${formattedDate} · ${formattedRuntime}</span>
        <span class="card-universe"><span class="card-universe-label">${mvLabel}</span></span>
      </div>
      <div class="card-actions">
        ${sourceLink}
        <input type="checkbox" class="watched-toggle" ${checked ? "checked" : ""} ${sharedView ? "disabled" : ""} data-id="${item.id}" aria-label="${escapeAttribute(`Mark ${getDisplayTitle(item)} as watched`)}">
      </div>
    </div>
    <div class="card-watched-date" ${checked ? "" : "hidden"}>
      <span class="watched-date-label" aria-hidden="true">${escapeAttribute(formatWatchedDateShort(getWatchedDate(item.id)))}</span>
      <input type="date" class="watched-date-input" data-id="${item.id}" value="${escapeAttribute(getWatchedDate(item.id))}" ${sharedView ? "disabled" : ""} aria-label="${escapeAttribute(`Date watched for ${getDisplayTitle(item)}`)}">
    </div>
  `;

  card.querySelectorAll(".source-link").forEach(link => {
    link.addEventListener("click", event => event.stopPropagation());
  });

  if (!sharedView && !selectMode) {
    const actions = card.querySelector(".card-actions");
    actions.insertBefore(createHideButton([item.id], getDisplayTitle(item)), actions.querySelector(".watched-toggle"));
  }

  const dateLabel = card.querySelector(".watched-date-label");
  const dateInput = card.querySelector(".watched-date-input");
  dateInput.addEventListener("click", event => {
    event.stopPropagation();
    tryShowPicker(dateInput);
  });
  dateInput.addEventListener("change", event => {
    event.stopPropagation();
    setWatchedDate(item.id, dateInput.value);
    dateLabel.textContent = formatWatchedDateShort(dateInput.value);
  });

  if (selectMode) {
    card.dataset.selectId = item.id;
    card.setAttribute("role", "option");
    card.setAttribute("aria-selected", String(selectedIds.has(item.id)));
    card.classList.toggle("is-selected", selectedIds.has(item.id));
  }

  card.addEventListener("click", () => {
    if (sharedView) return;
    if (selectMode) { toggleSelected(item.id); return; }
    const isWatched = localStorage.getItem(`watched_${item.id}`) === "true";
    const willWatch = !isWatched;
    markWatchedWithUndo([item], willWatch);
    renderList(filteredData());
    if (willWatch) checkSeasonCatchup(item);
  });

  return card;
}

function createGroupCard(group) {
  const key = `${group.show}|${group.items[0].id}`;
  const expanded = expandedGroups.has(key) || selectMode;
  const items = group.items;
  const type = items[0].type;

  const studioColor = STUDIO_TINTS[type];
  const color = MV_TINTS[String(items[0].multiverse)];

  const seasons = [...new Set(items.map(it => Math.trunc(Number(it.season))))].sort((a, b) => a - b);
  const seasonLabel = seasons.length === 1
    ? `Season ${seasons[0]}`
    : `S${seasons[0]}–S${seasons[seasons.length - 1]}`;

  const totalRuntime = items.reduce((s, it) => s + (Number(it.runtime) || 0), 0);
  const firstDate = new Date(items[0].release_date);
  const lastDate  = new Date(items[items.length - 1].release_date);
  const fmtShort  = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
  const fmtFull   = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const sameYear  = firstDate.getUTCFullYear() === lastDate.getUTCFullYear();
  const dateRange = `${sameYear ? fmtShort(firstDate) : fmtFull(firstDate)} – ${fmtFull(lastDate)}`;

  const universes = [...new Set(items.map(it => String(it.multiverse)))];
  let mvLabel;
  if (universes.length === 1) {
    const full = multiverseName(items[0].multiverse);
    const m = full.match(/(Earth-[^\s(]+)/);
    mvLabel = m ? m[1] : full;
  } else {
    mvLabel = `${universes.length} Universes`;
  }

  const watchedCount = () =>
    items.filter(it => isMarkedWatched(it.id)).length;

  const card = document.createElement("div");
  card.className = `mcu-card group-card${expanded ? " is-expanded" : ""}`;
  if (color) card.style.setProperty("--mv-color", color);
  if (studioColor) card.style.setProperty("--studio-color", studioColor);

  const renderBadge = () => {
    const wc = watchedCount();
    const badge = card.querySelector(".group-watched-badge");
    if (!badge) return;
    badge.className = `group-watched-badge${wc === items.length ? " is-complete" : ""}`;
    badge.innerHTML = `${wc}<span class="group-watched-sep">/</span>${items.length}`;
  };

  const allNonCanon = items.every(it => it.canon === false);
  const groupNonCanonBadge = allNonCanon ? `<span class="non-canon-badge">Non-Canon</span>` : "";

  const wc0 = watchedCount();
  card.innerHTML = `
    <div class="card-top">
      <div class="card-top-left">
        <span class="card-type">${type}</span>
        ${groupNonCanonBadge}
      </div>
      <span class="group-ep-count">${items.length} episodes</span>
    </div>
    <div class="card-show">${group.show}</div>
    <div class="group-season-label">${seasonLabel}</div>
    <div class="card-bottom">
      <div class="card-info">
        <span class="card-meta">${dateRange} · ${formatRuntimeLong(totalRuntime)}</span>
        <span class="card-universe"><span class="card-universe-label">${mvLabel}</span></span>
      </div>
      <div class="group-right">
        <span class="group-watched-badge${wc0 === items.length ? " is-complete" : ""}">${wc0}<span class="group-watched-sep">/</span>${items.length}</span>
        <span class="group-chevron">
          <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="2,3 5,7 8,3"/>
          </svg>
        </span>
      </div>
    </div>
  `;

  if (!sharedView && !selectMode) {
    const right = card.querySelector(".group-right");
    right.insertBefore(createHideButton(items.map(it => it.id), `all ${items.length} episodes of ${group.show} ${seasonLabel}`), right.firstChild);
  }

  // Episode list
  const epList = document.createElement("div");
  epList.className = "episode-list";
  if (!expanded) epList.hidden = true;

  items.forEach(it => {
    const isWatched = isMarkedWatched(it.id);
    const row = document.createElement("div");
    row.className = `episode-row${isWatched ? " is-watched" : ""}`;

    const badge    = document.createElement("span");
    badge.className = "ep-badge";
    badge.textContent = `S${Math.trunc(Number(it.season))}E${Math.trunc(Number(it.episode))}`;

    const titleSpan = document.createElement("span");
    titleSpan.className = "ep-title";
    titleSpan.textContent = it.title;

    const runtime = document.createElement("span");
    runtime.className = "ep-runtime";
    runtime.textContent = formatRuntimeLong(it.runtime);

    const sourceLink = createSourceLinkElement(it.url, `Open ${getDisplayTitle(it)}`);

    const dateWrap = document.createElement("span");
    dateWrap.className = "ep-date-wrap";
    dateWrap.hidden = !isWatched;

    const dateLabel = document.createElement("span");
    dateLabel.className = "watched-date-label";
    dateLabel.setAttribute("aria-hidden", "true");
    dateLabel.textContent = formatWatchedDateShort(getWatchedDate(it.id));

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.className = "watched-date-input";
    dateInput.dataset.id = it.id;
    dateInput.value = getWatchedDate(it.id);
    dateInput.disabled = !!sharedView;
    dateInput.setAttribute("aria-label", `Date watched for ${getDisplayTitle(it)}`);
    dateInput.addEventListener("click", e => {
      e.stopPropagation();
      tryShowPicker(dateInput);
    });
    dateInput.addEventListener("change", e => {
      e.stopPropagation();
      setWatchedDate(it.id, dateInput.value);
      dateLabel.textContent = formatWatchedDateShort(dateInput.value);
    });

    dateWrap.append(dateLabel, dateInput);

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.className = "watched-toggle ep-toggle";
    toggle.dataset.id = it.id;
    toggle.checked = isWatched;
    toggle.disabled = !!sharedView;
    toggle.setAttribute("aria-label", `Mark ${getDisplayTitle(it)} as watched`);

    row.append(badge, titleSpan, runtime);
    if (sourceLink) row.appendChild(sourceLink);
    row.appendChild(dateWrap);
    if (!sharedView && !selectMode) row.appendChild(createHideButton([it.id], getDisplayTitle(it)));
    row.appendChild(toggle);

    if (selectMode) {
      row.dataset.selectId = it.id;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(selectedIds.has(it.id)));
      row.classList.toggle("is-selected", selectedIds.has(it.id));
    }

    row.addEventListener("click", e => {
      e.stopPropagation();
      if (sharedView) return;
      if (selectMode) { toggleSelected(it.id); return; }
      const nowWatched = localStorage.getItem(`watched_${it.id}`) === "true";
      const willWatch = !nowWatched;
      markWatchedWithUndo([it], willWatch);
      row.classList.toggle("is-watched", willWatch);
      toggle.checked = willWatch;
      dateInput.value = getWatchedDate(it.id);
      dateLabel.textContent = formatWatchedDateShort(dateInput.value);
      dateWrap.hidden = !willWatch;
      renderBadge();
      updateStats(filteredData({ ignoreSearch: true, ignoreHideWatched: true }));
      if (willWatch) checkSeasonCatchup(it);
    });

    epList.appendChild(row);
  });

  epList.addEventListener("click", e => e.stopPropagation());

  card.addEventListener("click", () => {
    if (selectMode) return;
    if (expandedGroups.has(key)) {
      expandedGroups.delete(key);
      card.classList.remove("is-expanded");
      epList.hidden = true;
    } else {
      expandedGroups.add(key);
      card.classList.add("is-expanded");
      epList.hidden = false;
    }
  });

  card.appendChild(epList);
  return card;
}

const mobileQuery = window.matchMedia("(max-width: 820px)");
mobileQuery.addEventListener("change", () => renderList(filteredData()));

function renderList(data) {
  const list = document.getElementById("list");
  list.innerHTML = "";

  const groups = (mobileQuery.matches && viewMode !== "list")
    ? buildRenderGroups(data)
    : data.map(item => ({ type: "single", item }));
  let singles = [];

  const flushSingles = () => {
    if (singles.length === 0) return;
    const grid = document.createElement("div");
    grid.className = "card-grid";
    singles.forEach(item => grid.appendChild(createSingleCard(item)));
    list.appendChild(grid);
    singles = [];
  };

  groups.forEach(entry => {
    if (entry.type === "single") {
      singles.push(entry.item);
    } else {
      flushSingles();
      list.appendChild(createGroupCard(entry));
    }
  });
  flushSingles();

  updateStats(filteredData({ ignoreSearch: true, ignoreHideWatched: true }));
  updateFilterButtons();
  updateHiddenButton();
  updateSelectionBar();
}

function formatRuntime(minutes) {
  const totalSeconds = Math.round(minutes * 60);
  const days  = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins  = Math.floor((totalSeconds % 3600) / 60);
  const secs  = totalSeconds % 60;
  const parts = [];
  if (days)  parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (mins)  parts.push(`${mins}m`);
  if (secs)  parts.push(`${secs}s`);
  return parts.join(" ");
}

function formatRuntimeLong(minutes) {
  const mins = Math.round(Number(minutes) || 0);
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getDisplayTitle(item) {
  const hasShow    = typeof item.show === "string" && item.show.trim() !== "";
  const hasSeason  = item.season  != null && !Number.isNaN(Number(item.season));
  const hasEpisode = item.episode != null && !Number.isNaN(Number(item.episode));
  if (hasShow && hasSeason && hasEpisode) {
    return `${item.show} S${Math.trunc(Number(item.season))}E${Math.trunc(Number(item.episode))}: ${item.title}`;
  }
  return item.title;
}

function updateStats(data) {
  const items          = data || filteredData();
  const watchedItems   = items.filter(item => isMarkedWatched(item.id));
  const totalRuntime   = items.reduce((s, item) => s + item.runtime, 0);
  const watchedRuntime = watchedItems.reduce((s, item) => s + item.runtime, 0);
  const percent        = totalRuntime ? Math.round((watchedRuntime / totalRuntime) * 100) : 0;

  const el = id => document.getElementById(id);
  el("stat-percent").textContent        = `${percent}%`;
  el("stat-time").textContent           = formatRuntimeShort(watchedRuntime);
  el("stat-time-remaining").textContent = formatRuntimeShort(totalRuntime - watchedRuntime);
  el("progressBar").style.width         = `${percent}%`;
  updateNextUp();
  updateStudioProgress();
}

// ─── Next up ───
function getNextUpItem() {
  const items = filteredData({ ignoreSearch: true, ignoreHideWatched: true });
  const ordered = sortDirection === "desc" ? items.slice().reverse() : items;
  return ordered.find(item => !isMarkedWatched(item.id)) || null;
}

function updateNextUp(data) {
  const panel = document.getElementById("nextUp");
  if (!panel) return;
  const items = data || filteredData({ ignoreSearch: true, ignoreHideWatched: true });
  if (sharedView || items.length === 0) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  const ordered = sortDirection === "desc" ? items.slice().reverse() : items;
  const next = ordered.find(item => !isMarkedWatched(item.id));
  const title = document.getElementById("nextUpTitle");
  const meta = document.getElementById("nextUpMeta");
  panel.dataset.id = next ? next.id : "";
  panel.classList.toggle("is-done", !next);
  document.getElementById("nextUpWatchBtn").hidden = !next;
  document.getElementById("nextUpShowBtn").hidden = !next;
  if (!next) {
    title.textContent = "You're all caught up";
    meta.textContent = "Nothing left in the current view.";
    return;
  }
  title.textContent = getDisplayTitle(next);
  const left = ordered.filter(item => !isMarkedWatched(item.id)).length;
  meta.textContent = `${formatRuntimeLong(next.runtime)} · ${left} left`;
}

function revealItem(id) {
  const find = () => document.querySelector(`.watched-toggle[data-id="${CSS.escape(id)}"]`);
  let toggle = find();
  if (!toggle) {
    // The search box may be filtering it out.
    const search = document.getElementById("search");
    if (search.value) {
      search.value = "";
      document.getElementById("searchClear").hidden = true;
      saveFilterState();
      renderList(filteredData());
      toggle = find();
    }
  }
  if (!toggle) return;
  const list = toggle.closest(".episode-list");
  if (list && list.hidden) list.closest(".group-card").click();
  const target = toggle.closest(".episode-row, .mcu-card");
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.classList.remove("flash-highlight");
  void target.offsetWidth;
  target.classList.add("flash-highlight");
  setTimeout(() => target.classList.remove("flash-highlight"), 2000);
}

document.getElementById("nextUpWatchBtn")?.addEventListener("click", () => {
  const next = fullData.find(item => item.id === document.getElementById("nextUp").dataset.id);
  if (!next || sharedView) return;
  markWatchedWithUndo([next], true);
  renderList(filteredData());
  checkSeasonCatchup(next);
});
document.getElementById("nextUpShowBtn")?.addEventListener("click", () => {
  const id = document.getElementById("nextUp").dataset.id;
  if (id) revealItem(id);
});

// ─── Progress by studio ───
function updateStudioProgress() {
  const wrap = document.getElementById("studioProgress");
  if (!wrap) return;
  const groups = new Map();
  visibleData().forEach(item => {
    const key = item.type || "Other";
    const g = groups.get(key) || { total: 0, watched: 0, totalRuntime: 0, watchedRuntime: 0 };
    const runtime = Number(item.runtime) || 0;
    g.total += 1;
    g.totalRuntime += runtime;
    if (isMarkedWatched(item.id)) { g.watched += 1; g.watchedRuntime += runtime; }
    groups.set(key, g);
  });
  wrap.hidden = groups.size === 0;
  const list = document.getElementById("studioProgressList");
  list.innerHTML = "";
  [...groups.entries()].sort((a, b) => b[1].totalRuntime - a[1].totalRuntime).forEach(([name, g]) => {
    const percent = g.totalRuntime ? Math.round((g.watchedRuntime / g.totalRuntime) * 100) : 0;
    const row = document.createElement("div");
    row.className = "studio-row";
    row.style.setProperty("--studio-color", STUDIO_TINTS[name] || STUDIO_TINTS.Other);
    row.innerHTML = `
      <div class="studio-row-head">
        <span class="studio-row-name"></span>
        <span class="studio-row-stat"></span>
      </div>
      <div class="studio-row-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>`;
    row.querySelector(".studio-row-name").textContent = name;
    row.querySelector(".studio-row-stat").textContent =
      `${percent}% · ${g.watched}/${g.total} · ${formatRuntimeShort(g.totalRuntime - g.watchedRuntime)} left`;
    list.appendChild(row);
  });
}

(() => {
  const details = document.getElementById("studioProgress");
  if (!details) return;
  try { details.open = localStorage.getItem("studio_progress_open") === "true"; } catch {}
  details.addEventListener("toggle", () => {
    try { localStorage.setItem("studio_progress_open", String(details.open)); } catch {}
  });
})();

function formatRuntimeShort(minutes) {
  const totalSeconds = Math.round(minutes * 60);
  const days  = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins  = Math.floor((totalSeconds % 3600) / 60);
  const parts = [];
  if (days)  parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (mins)  parts.push(`${mins}m`);
  return parts.join(" ") || "0m";
}

function getProgressStats(items = fullData) {
  const watchedItems = items.filter(item => isMarkedWatched(item.id));
  const totalRuntime = items.reduce((s, item) => s + (Number(item.runtime) || 0), 0);
  const watchedRuntime = watchedItems.reduce((s, item) => s + (Number(item.runtime) || 0), 0);

  return {
    totalCount: items.length,
    watchedCount: watchedItems.length,
    totalRuntime,
    watchedRuntime,
    remainingRuntime: Math.max(totalRuntime - watchedRuntime, 0),
    percent: totalRuntime ? Math.round((watchedRuntime / totalRuntime) * 100) : 0
  };
}

function filteredData({ ignoreSearch = false, ignoreHideWatched = false } = {}) {
  const query       = ignoreSearch ? "" : document.getElementById("search").value.toLowerCase();
  const hideWatched = !ignoreHideWatched && document.getElementById("hideWatched")?.checked;
  const typeVals    = Array.from(document.querySelectorAll("#typeFilter input:checked")).map(c => c.value);
  const canonVals   = Array.from(document.querySelectorAll("#canonFilter input:checked")).map(c => c.value);
  const mvVals      = Array.from(multiverseFilterInputs(":checked")).map(c => c.value);

  return visibleData().filter(item => {
    const isWatched  = isMarkedWatched(item.id);
    const typeMatch  = typeVals.length  === 0 || typeVals.includes(item.type);
    const canonMatch = canonVals.length === 0 || canonVals.includes(String(item.canon));
    const mvMatch    = mvVals.length    === 0 || mvVals.includes(String(item.multiverse));
    return getDisplayTitle(item).toLowerCase().includes(query)
      && (!hideWatched || !isWatched)
      && typeMatch && canonMatch && mvMatch;
  }).sort((a, b) => {
    let result;
    if (sortMode !== "release") {
      result = getChronologyValue(a) - getChronologyValue(b);
    } else {
      result = new Date(a.release_date) - new Date(b.release_date);
    }
    return sortDirection === "desc" ? -result : result;
  });
}

function getChronologyValue(item) {
  if (sortMode === "timeline") {
    return item.timeline_order ?? item.sacred_timeline ?? Infinity;
  }
  return item.sacred_timeline ?? Infinity;
}

function appendPrintText(parent, tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

function formatPrintDate(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC"
  });
}

function summarizePrintValues(label, values) {
  if (values.length === 0) return "";
  if (values.length > 4) return `${label}: ${values.length} selected`;
  return `${label}: ${values.join(", ")}`;
}

function getPrintFilterSummary(dataCount) {
  const details = [
    `Order: ${getSortModeLabel()} (${sortDirection === "asc" ? "Old → New" : "New → Old"})`,
    `Showing: ${dataCount} of ${visibleData().length}`
  ];

  const query = document.getElementById("search")?.value.trim();
  if (query) details.push(`Search: "${query}"`);
  if (document.getElementById("hideWatched")?.checked) details.push("Hide watched: on");

  const typeVals = Array.from(document.querySelectorAll("#typeFilter input:checked"))
    .map(input => input.closest("label")?.querySelector("span")?.textContent || input.value);
  const canonVals = Array.from(document.querySelectorAll("#canonFilter input:checked"))
    .map(input => input.closest("label")?.querySelector("span")?.textContent || input.value);
  const mvVals = Array.from(multiverseFilterInputs(":checked"))
    .map(input => multiverseName(input.value));

  [summarizePrintValues("Studio", typeVals),
   summarizePrintValues("Canon", canonVals),
   summarizePrintValues("Multiverse", mvVals)]
    .filter(Boolean)
    .forEach(detail => details.push(detail));

  return details.join(" | ");
}

function createPrintSummaryCard(label, value) {
  const card = document.createElement("div");
  card.className = "print-summary-card";
  appendPrintText(card, "span", "print-summary-value", value);
  appendPrintText(card, "span", "print-summary-label", label);
  return card;
}

function createPrintRow(item, index) {
  const watched = isMarkedWatched(item.id);
  const row = document.createElement("div");
  row.className = `print-row${watched ? " is-watched" : ""}`;
  row.style.setProperty(
    "--print-row-color",
    MV_TINTS[String(item.multiverse)] || STUDIO_TINTS[item.type] || "#6b7280"
  );

  appendPrintText(row, "span", "print-row-number", String(index + 1));

  const check = appendPrintText(row, "span", "print-check", watched ? "✓" : "");
  check.setAttribute("aria-label", watched ? "Watched" : "Not watched");

  const content = document.createElement("div");
  content.className = "print-row-content";
  appendPrintText(content, "span", "print-row-title", getDisplayTitle(item));

  const metaParts = [
    item.type,
    item.canon === false ? "Non-Canon" : "",
    multiverseName(item.multiverse),
    formatPrintDate(item.release_date)
  ].filter(Boolean);
  appendPrintText(content, "span", "print-row-meta", metaParts.join(" | "));
  row.appendChild(content);

  appendPrintText(row, "span", "print-row-runtime", formatRuntimeLong(item.runtime));
  appendPrintText(row, "span", "print-row-status", watched ? "Watched" : "To watch");

  return row;
}

function preparePrintView() {
  const printView = document.getElementById("printView");
  if (!printView || fullData.length === 0) return;

  document.body.classList.add("print-mode");

  const data = filteredData();
  const stats = getProgressStats(filteredData({ ignoreSearch: true, ignoreHideWatched: true }));
  const printedAt = new Date().toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });

  printView.innerHTML = "";
  printView.setAttribute("aria-hidden", "false");

  const header = document.createElement("div");
  header.className = "print-header";
  appendPrintText(header, "p", "print-kicker", "MCU Viewing Order");
  appendPrintText(header, "h1", "", "Watch Order Checklist");
  appendPrintText(header, "p", "print-meta", `${getPrintFilterSummary(data.length)} | Generated: ${printedAt}`);
  printView.appendChild(header);

  const summary = document.createElement("div");
  summary.className = "print-summary";
  summary.appendChild(createPrintSummaryCard("Complete", `${stats.percent}%`));
  summary.appendChild(createPrintSummaryCard("Watched", `${stats.watchedCount}/${stats.totalCount}`));
  summary.appendChild(createPrintSummaryCard("Time Watched", formatRuntimeShort(stats.watchedRuntime)));
  summary.appendChild(createPrintSummaryCard("Time Remaining", formatRuntimeShort(stats.remainingRuntime)));
  printView.appendChild(summary);

  const progressTrack = document.createElement("div");
  progressTrack.className = "print-progress-track";
  const progressBar = document.createElement("div");
  progressBar.className = "print-progress-bar";
  progressBar.style.width = `${stats.percent}%`;
  progressTrack.appendChild(progressBar);
  printView.appendChild(progressTrack);

  const listHeader = document.createElement("div");
  listHeader.className = "print-list-header";
  appendPrintText(listHeader, "h2", "", "Watch Order");
  appendPrintText(listHeader, "span", "", `${data.length} titles`);
  printView.appendChild(listHeader);

  const list = document.createElement("div");
  list.className = "print-list";
  if (data.length === 0) {
    appendPrintText(list, "p", "print-empty", "No titles match the current filters.");
  } else {
    data.forEach((item, index) => list.appendChild(createPrintRow(item, index)));
  }
  printView.appendChild(list);
}

// ─── Filter button count badges ───
function updateFilterButtons() {
  syncFilterSubmenus();

  const filterCount = document.querySelectorAll(
    "#typeFilter input:checked, #canonFilter input:checked"
  ).length + multiverseFilterInputs(":checked").length;
  const filtersBtn = document.getElementById("filtersBtn");
  if (filtersBtn) {
    const badge = filtersBtn.querySelector(".filter-count");
    if (badge) {
      badge.textContent = filterCount;
      badge.hidden = filterCount === 0;
    }
    filtersBtn.classList.toggle("has-active", filterCount > 0);
  }

  const anyActive = filterCount > 0;
  const clearAll = document.getElementById("clearAllBtn");
  if (clearAll) clearAll.hidden = !anyActive;
}

// ─── Filter dropdown toggle ───
function initFilterDropdowns() {
  document.querySelectorAll(".filter-pill").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const panel   = btn.nextElementSibling;
      const isOpen  = !panel.classList.contains("hidden");
      closeAllDropdowns();
      if (!isOpen) {
        panel.classList.remove("hidden");
        btn.classList.add("open");
        if (panel.id === "filtersPanel") setTimeout(matchMultiverseHeight, 0);
      }
    });
  });

  // Clicking inside a panel shouldn't close it
  document.querySelectorAll(".filter-dropdown-panel").forEach(panel => {
    panel.addEventListener("click", e => e.stopPropagation());
  });

  // Click outside closes all
  document.addEventListener("click", closeAllDropdowns);
}

function closeAllDropdowns() {
  document.querySelectorAll(".filter-dropdown-panel").forEach(p => p.classList.add("hidden"));
  document.querySelectorAll(".filter-pill").forEach(b => b.classList.remove("open"));
}

function matchMultiverseHeight() {
  if (mobileQuery.matches) return;
  const studio = document.getElementById("typeFilter");
  const mv     = document.getElementById("multiverseFilter");
  if (!studio || !mv) return;
  mv.style.height = studio.offsetHeight + "px";
}

// ─── Progress export / import / share ───
const legacyShareMessage = "This older progress code can’t be matched safely to the current catalog. Ask for a new Share link or use an Export Progress backup.";

function encodeProgress() {
  const watched = new Set(fullData.filter(item => localStorage.getItem(`watched_${item.id}`) === "true").map(item => item.id));
  const hidden = new Set(fullData.filter(item => hiddenIds.has(item.id)).map(item => item.id));
  return ShareProgress.encode(watched, hidden);
}

function parseShareProgress(code) {
  const progress = ShareProgress.decode(code);
  if (!progress) return null;
  const known = new Set(fullData.map(item => item.id));
  return {
    ids: progress.watched,
    hidden: progress.hidden,
    canImport: [...progress.watched, ...progress.hidden].every(id => known.has(id))
  };
}

function decodeProgress(code) {
  const progress = parseShareProgress(code);
  if (!progress?.canImport) return false;
  clearWatchUndo();
  fullData.forEach(item => {
    if (progress.ids.has(item.id)) {
      localStorage.setItem(`watched_${item.id}`, "true");
    } else {
      localStorage.removeItem(`watched_${item.id}`);
      setWatchedDate(item.id, "");
    }
  });
  setHiddenIds(progress.hidden);
  return true;
}

// Personal backup codes (Export/Import) carry watched dates; the compact
// versioned codes used for Share links intentionally don't.
function encodeProgressWithDates() {
  const watched = {};
  fullData.forEach(item => {
    if (localStorage.getItem(`watched_${item.id}`) === "true") {
      watched[item.id] = getWatchedDate(item.id) || null;
    }
  });
  return btoa(JSON.stringify({ v: 3, watched, hidden: [...hiddenIds] }));
}

function decodeProgressWithDates(code) {
  let parsed;
  try {
    parsed = JSON.parse(atob(code.trim()));
  } catch {
    return false;
  }
  if (!parsed || typeof parsed !== "object" || !parsed.watched || typeof parsed.watched !== "object") {
    return false;
  }
  clearWatchUndo();
  fullData.forEach(item => {
    if (Object.prototype.hasOwnProperty.call(parsed.watched, item.id)) {
      localStorage.setItem(`watched_${item.id}`, "true");
      const date = parsed.watched[item.id];
      setWatchedDate(item.id, typeof date === "string" ? date : "");
    } else {
      localStorage.removeItem(`watched_${item.id}`);
      setWatchedDate(item.id, "");
    }
  });
  // Backups made before hiding existed have no "hidden" list: keep the current one.
  if (Array.isArray(parsed.hidden)) {
    const known = new Set(fullData.map(item => item.id));
    setHiddenIds(parsed.hidden.filter(id => known.has(id)));
  }
  return true;
}

function resetProgress() {
  clearWatchUndo();
  fullData.forEach(item => {
    localStorage.removeItem(`watched_${item.id}`);
    setWatchedDate(item.id, "");
  });
}

function statsForIds(ids, hidden = null) {
  const items          = hidden ? fullData.filter(item => !hidden.has(item.id)) : fullData;
  const totalRuntime   = items.reduce((s, item) => s + (Number(item.runtime) || 0), 0);
  const watchedItems   = items.filter(item => ids.has(item.id));
  const watchedRuntime = watchedItems.reduce((s, item) => s + (Number(item.runtime) || 0), 0);
  return {
    watchedCount: watchedItems.length,
    totalCount: items.length,
    percent: totalRuntime ? Math.round((watchedRuntime / totalRuntime) * 100) : 0
  };
}

function buildShareLink(code) {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set("progress", code);
  return url.toString();
}

let shareTooltipTimeout;
function showShareTooltip(message) {
  const tooltip = document.getElementById("shareTooltip");
  if (!tooltip) return;
  tooltip.textContent = message;
  tooltip.classList.add("visible");
  clearTimeout(shareTooltipTimeout);
  shareTooltipTimeout = setTimeout(() => tooltip.classList.remove("visible"), 1800);
}

function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  // Fallback for browsers (mostly mobile) without Clipboard API access
  return new Promise((resolve, reject) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      document.execCommand("copy") ? resolve() : reject(new Error("copy command failed"));
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(textarea);
    }
  });
}

function stripProgressParam() {
  const params = new URLSearchParams(window.location.search);
  params.delete("progress");
  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  try {
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Some local file previews may block replaceState.
  }
}

function updateSharedBanner() {
  const banner = document.getElementById("sharedProgressBanner");
  if (!banner) return;
  banner.classList.toggle("hidden", !sharedView);
  if (sharedView) {
    const stats = statsForIds(sharedView.ids, sharedView.hidden);
    document.getElementById("sharedProgressMeta").textContent = `${stats.percent}% complete, ${stats.watchedCount} of ${stats.totalCount} titles`;
    document.getElementById("sharedProgressImportBtn").disabled = !sharedView.canImport;
  }
}

function exitSharedView({ stripParam = true } = {}) {
  if (!sharedView) return;
  sessionStorage.removeItem(`progress_view_${sharedView.code}`);
  sharedView = null;
  if (stripParam) stripProgressParam();
  updateSharedBanner();
}

function enterSharedView(code, progress) {
  clearWatchUndo();
  sharedView = { code, ...progress };
  if (selectMode) { selectMode = false; selectedIds.clear(); document.body.classList.remove("select-mode"); updateSelectionBar(); }
  sessionStorage.setItem(`progress_view_${code}`, "1");
  updateSharedBanner();
  renderList(filteredData());
}

function importSharedProgress(code) {
  if (!decodeProgress(code)) return;
  exitSharedView({ stripParam: true });
  renderList(filteredData());
}

function openSharedProgressModal(code, progress) {
  pendingSharedCode = code;
  pendingSharedProgress = progress;
  const description = document.getElementById("sharedProgressDesc");
  document.getElementById("viewSharedBtn").disabled = !progress;
  document.getElementById("importSharedBtn").disabled = !progress?.canImport;
  if (!progress) {
    description.textContent = ShareProgress.isLegacy(code) ? legacyShareMessage : "This Share link is invalid or uses an unsupported format.";
  } else {
    const stats = statsForIds(progress.ids, progress.hidden);
    description.textContent = `This link contains someone's watch progress - ${stats.percent}% complete (${stats.watchedCount} of ${stats.totalCount} titles watched).`;
    description.textContent += progress.canImport
      ? " You can view it without touching your own progress, or import it to overwrite what you have now."
      : " Some titles are missing from this catalog. You can view the available titles, but can’t import this link.";
  }
  openProgressModal("shared");
}

function handleSharedProgressParam() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("progress");
  if (!code) return;

  const progress = parseShareProgress(code);
  if (progress && sessionStorage.getItem(`progress_view_${code}`) === "1") {
    enterSharedView(code, progress);
    return;
  }

  openSharedProgressModal(code, progress);
}

function openProgressModal(mode) {
  pauseWatchUndoTimer();
  const modal = document.getElementById("progressModal");
  const title = document.getElementById("progressModalTitle");
  const exportContent = document.getElementById("exportContent");
  const importContent = document.getElementById("importContent");
  const resetContent = document.getElementById("resetContent");
  const sharedContent = document.getElementById("sharedContent");
  const seasonCatchupContent = document.getElementById("seasonCatchupContent");
  const hiddenContent = document.getElementById("hiddenContent");

  const titles = {
    export: "Export Progress",
    import: "Import Progress",
    reset: "Reset Progress",
    shared: "Shared Progress",
    seasonCatchup: "Catch Up Season?",
    hidden: "Hidden Items"
  };
  title.textContent = titles[mode] || titles.export;
  exportContent.classList.toggle("hidden", mode !== "export");
  importContent.classList.toggle("hidden", mode !== "import");
  resetContent.classList.toggle("hidden", mode !== "reset");
  sharedContent.classList.toggle("hidden", mode !== "shared");
  seasonCatchupContent.classList.toggle("hidden", mode !== "seasonCatchup");
  hiddenContent.classList.toggle("hidden", mode !== "hidden");
  if (mode === "hidden") renderHiddenList();

  if (mode === "export") {
    document.getElementById("progressCode").value = encodeProgressWithDates();
  } else if (mode === "import") {
    const input = document.getElementById("importCode");
    input.value = "";
    input.setCustomValidity("");
  }

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeProgressModal() {
  document.getElementById("progressModal").classList.add("hidden");
  document.body.style.overflow = "";
  if (pendingSharedCode && !sharedView) {
    stripProgressParam();
  }
  pendingSharedCode = null;
  pendingSharedProgress = null;
  pendingCatchupItem = null;
  pendingCatchupEpisodes = [];
  startWatchUndoTimer();
}

const watchUndoToast = document.getElementById("watchUndoToast");
document.getElementById("undoWatchBtn").addEventListener("click", undoWatchChange);
document.getElementById("dismissWatchUndoBtn").addEventListener("click", clearWatchUndo);
watchUndoToast.addEventListener("mouseenter", pauseWatchUndoTimer);
watchUndoToast.addEventListener("mouseleave", startWatchUndoTimer);
watchUndoToast.addEventListener("focusin", pauseWatchUndoTimer);
watchUndoToast.addEventListener("focusout", () => requestAnimationFrame(startWatchUndoTimer));
document.addEventListener("visibilitychange", startWatchUndoTimer);

document.getElementById("selectModeBtn")?.addEventListener("click", () => setSelectMode(!selectMode));
document.getElementById("cancelSelectBtn")?.addEventListener("click", () => setSelectMode(false));
document.getElementById("hideSelectedBtn")?.addEventListener("click", hideSelected);
document.getElementById("selectShowBtn")?.addEventListener("click", selectWholeShows);
document.getElementById("selectAllBtn")?.addEventListener("click", () => {
  const shown = filteredData();
  const allSelected = shown.length > 0 && shown.every(item => selectedIds.has(item.id));
  shown.forEach(item => (allSelected ? selectedIds.delete(item.id) : selectedIds.add(item.id)));
  updateSelectionBar();
});
document.getElementById("hiddenItemsBtn")?.addEventListener("click", () => {
  closeAllDropdowns();
  openProgressModal("hidden");
});
document.getElementById("restoreAllHiddenBtn")?.addEventListener("click", () => {
  restoreItems([...hiddenIds]);
  closeProgressModal();
  updateHiddenButton();
  renderList(filteredData());
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && selectMode && document.getElementById("progressModal").classList.contains("hidden")) setSelectMode(false);
});

document.getElementById("exportProgressBtn")?.addEventListener("click", () => {
  closeAllDropdowns();
  openProgressModal("export");
});

document.getElementById("importProgressBtn")?.addEventListener("click", () => {
  closeAllDropdowns();
  openProgressModal("import");
});

document.getElementById("resetProgressBtn")?.addEventListener("click", () => {
  closeAllDropdowns();
  openProgressModal("reset");
});

document.getElementById("shareProgressBtn")?.addEventListener("click", () => {
  closeAllDropdowns();
  copyToClipboard(buildShareLink(encodeProgress()))
    .then(() => showShareTooltip("Link copied!"))
    .catch(() => showShareTooltip("Couldn't copy link"));
});

document.getElementById("cancelResetBtn")?.addEventListener("click", closeProgressModal);

document.getElementById("confirmResetBtn")?.addEventListener("click", () => {
  resetProgress();
  exitSharedView();
  closeProgressModal();
  renderList(filteredData());
});

document.getElementById("viewSharedBtn")?.addEventListener("click", () => {
  if (pendingSharedProgress) enterSharedView(pendingSharedCode, pendingSharedProgress);
  closeProgressModal();
});

document.getElementById("importSharedBtn")?.addEventListener("click", () => {
  if (pendingSharedProgress?.canImport) importSharedProgress(pendingSharedCode);
  closeProgressModal();
});

document.querySelector(".progress-modal-close")?.addEventListener("click", closeProgressModal);

document.getElementById("progressModal")?.querySelector(".progress-modal-backdrop")?.addEventListener("click", closeProgressModal);

document.getElementById("copyCodeBtn")?.addEventListener("click", () => {
  const textarea = document.getElementById("progressCode");
  copyToClipboard(textarea.value).then(() => {
    const btn = document.getElementById("copyCodeBtn");
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = "Copy Code"; }, 2000);
  });
});

document.getElementById("copyLinkBtn")?.addEventListener("click", () => {
  const link = buildShareLink(encodeProgress());
  copyToClipboard(link).then(() => {
    const btn = document.getElementById("copyLinkBtn");
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = "Copy Link"; }, 2000);
  });
});

document.getElementById("importCode")?.addEventListener("input", event => event.target.setCustomValidity(""));
document.getElementById("applyCodeBtn")?.addEventListener("click", () => {
  const input = document.getElementById("importCode");
  const code = input.value;
  if (!decodeProgressWithDates(code) && !decodeProgress(code)) {
    const message = ShareProgress.isLegacy(code) ? legacyShareMessage
      : parseShareProgress(code) ? "This code includes titles missing from the current catalog."
      : "Invalid progress code";
    input.setCustomValidity(message);
    input.reportValidity();
    return;
  }
  exitSharedView();
  closeProgressModal();
  renderList(filteredData());
});

document.getElementById("sharedProgressImportBtn")?.addEventListener("click", () => {
  if (sharedView) importSharedProgress(sharedView.code);
});

document.getElementById("sharedProgressExitBtn")?.addEventListener("click", () => {
  exitSharedView();
  renderList(filteredData());
});

document.getElementById("confirmSeasonCatchupBtn")?.addEventListener("click", () => {
  markWatchedWithUndo(pendingCatchupEpisodes, true);
  closeProgressModal();
  renderList(filteredData());
});

document.getElementById("cancelSeasonCatchupBtn")?.addEventListener("click", closeProgressModal);

document.getElementById("disableSeasonCatchupBtn")?.addEventListener("click", () => {
  setSeasonCatchupEnabled(false);
  closeProgressModal();
});

document.getElementById("seasonCatchupMenuBtn")?.addEventListener("click", () => {
  setSeasonCatchupEnabled(true);
  closeAllDropdowns();
});

window.addEventListener("beforeprint", preparePrintView);
window.addEventListener("afterprint", () => {
  document.body.classList.remove("print-mode");
  document.getElementById("printView")?.setAttribute("aria-hidden", "true");
});

loadData();
