// WebCal fx-50FH: theme, mobile sidebar, global quick-jump search, program copy, example tabs, FAQ controls.

const THEME_KEY = "webcal_theme";
const SIDEBAR_KEY = "webcal_sidebar";
const SIDEBAR_WIDTH_KEY = "webcal_sidebar_w";
const SIDEBAR_DEFAULT_WIDTH = 256;
const SIDEBAR_MIN_WIDTH = 200;
const SIDEBAR_MAX_WIDTH = 480;
const SIDEBAR_KEYBOARD_STEP = 16;
const MOBILE_QUERY = "(max-width: 960px)";
const CATEGORY_DIR_MAP = {
  guides: "guides",
  "cat-A": "equations",
  "cat-B": "algebra",
  "cat-C": "matrices-vectors",
  "cat-D": "geometry",
  "cat-E": "coordinate-geometry",
  "cat-F": "numerical-methods",
  "cat-G": "statistics",
  "cat-H": "finance",
  "cat-I": "science-engineering",
  "cat-J": "number-theory",
  "cat-K": "dates-time",
  "cat-L": "games",
  "cat-M": "others",
  "cat-N": "built-in-functions",
  "cat-O": "built-in-formulas",
};
const UI_LABELS = {
  zh: {
    toDark: "切換至深色模式",
    toLight: "切換至淺色模式",
    collapseMenu: "收合選單",
    expandMenu: "展開選單",
    resizeSidebar: "拖曳以調整側欄寬度，雙擊重設",
    toggleCategoryPrefix: "展開或收合",
    copy: "複製",
    copied: "已複製",
    noResults: "找不到相符程式或指南",
    examplePrefix: "例 ",
    expandAll: "全部展開",
    collapseAll: "全部收合",
  },
  en: {
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    collapseMenu: "Collapse menu",
    expandMenu: "Expand menu",
    resizeSidebar: "Drag to resize sidebar, double-click to reset",
    toggleCategoryPrefix: "Toggle ",
    copy: "Copy",
    copied: "Copied",
    noResults: "No matching programs or guides",
    examplePrefix: "Ex ",
    expandAll: "Expand all",
    collapseAll: "Collapse all",
  },
};

/**
 * Return the active page language key.
 *
 * Returns:
 *     string: "en" or "zh".
 */
function pageLanguage() {
  if (document.body.dataset.lang === "en") {
    return "en";
  }

  return "zh";
}

/**
 * Update the theme button's accessible label to match the current theme.
 */
function updateThemeButton() {
  const themeButton = document.getElementById("theme-toggle");

  if (!themeButton) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  let label = labels.toDark;

  if (document.documentElement.dataset.theme === "dark") {
    label = labels.toLight;
  }

  themeButton.setAttribute("aria-label", label);
  themeButton.title = label;
}

/**
 * Toggle between light and dark theme and persist to localStorage.
 */
function toggleTheme() {
  const rootElement = document.documentElement;
  let nextTheme = "dark";

  if (rootElement.dataset.theme === "dark") {
    nextTheme = "light";
  }

  rootElement.dataset.theme = nextTheme;
  updateThemeButton();

  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch {
    // Storage unavailable in private mode or restricted file preview.
  }
}

/**
 * Return whether the current viewport uses the compact mobile drawer layout.
 *
 * Returns:
 *     boolean: True when viewport width is at most 960px.
 */
function isMobileViewport() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

/**
 * Sync the top-bar menu button's aria-expanded, label, and title with the active sidebar state.
 */
function syncMenuButtonState() {
  const menuButton = document.getElementById("menu-btn");
  const sidebar = document.getElementById("sidebar");

  if (!menuButton || !sidebar) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  let isExpanded = false;

  if (isMobileViewport()) {
    isExpanded = sidebar.classList.contains("is-open");
  } else {
    isExpanded = document.documentElement.dataset.sidebar !== "collapsed";
  }

  menuButton.setAttribute("aria-expanded", String(isExpanded));

  if (isExpanded) {
    menuButton.setAttribute("aria-label", labels.collapseMenu);
    menuButton.title = labels.collapseMenu;
  } else {
    menuButton.setAttribute("aria-label", labels.expandMenu);
    menuButton.title = labels.expandMenu;
  }
}

/**
 * Open or close the mobile sidebar drawer and its backdrop scrim.
 *
 * Parameters:
 *     Mandatory:
 *         - isOpen (boolean): Whether the drawer should be open.
 */
function setSidebarOpen(isOpen) {
  const sidebar = document.getElementById("sidebar");
  const scrim = document.getElementById("sidebar-scrim");

  if (!sidebar || !scrim) {
    return;
  }

  if (isOpen) {
    sidebar.classList.add("is-open");
    scrim.hidden = false;
  } else {
    sidebar.classList.remove("is-open");
    scrim.hidden = true;
  }

  syncMenuButtonState();
}

/**
 * Collapse or expand the desktop sidebar and persist the preference.
 *
 * Parameters:
 *     Mandatory:
 *         - isCollapsed (boolean): Whether the desktop sidebar should be collapsed.
 */
function setDesktopSidebarCollapsed(isCollapsed) {
  if (isCollapsed) {
    document.documentElement.dataset.sidebar = "collapsed";
  } else {
    delete document.documentElement.dataset.sidebar;
  }

  try {
    if (isCollapsed) {
      localStorage.setItem(SIDEBAR_KEY, "collapsed");
    } else {
      localStorage.removeItem(SIDEBAR_KEY);
    }
  } catch {
    // Storage unavailable in private mode or restricted file preview.
  }

  syncMenuButtonState();
}

/**
 * Group window.WEBCAL_INDEX entries by top-level directory key.
 *
 * Returns:
 *     Map<string, Array<object>>: Entries keyed by directory name.
 */
function groupIndexByDirectory() {
  const grouped = new Map();
  const indexItems = window.WEBCAL_INDEX || [];

  for (const eachEntry of indexItems) {
    const slashPos = eachEntry.k.indexOf("/");
    if (slashPos < 1) {
      continue;
    }

    const dirKey = eachEntry.k.slice(0, slashPos);
    let bucket = grouped.get(dirKey);

    if (!bucket) {
      bucket = [];
      grouped.set(dirKey, bucket);
    }

    bucket.push(eachEntry);
  }

  return grouped;
}

/**
 * Build collapsible category accordions in the sidebar and auto-expand the active category.
 *
 * Returns:
 *     Function: Helper expandSidebarCategory(sectionId) to open a section or collapse all.
 */
function initSidebarMenu() {
  const sidebar = document.getElementById("sidebar");

  if (!sidebar) {
    return function noopExpand() {};
  }

  const lang = pageLanguage();
  const labels = UI_LABELS[lang];
  const isHomePage = Boolean(document.getElementById("dir-grid"));
  const currentPageKey = document.body.dataset.page || "";
  const entriesByDir = groupIndexByDirectory();
  const sideLinks = sidebar.querySelectorAll(".side-link");
  const categoryItems = new Map();
  let currentDirKey = "";

  if (currentPageKey.includes("/")) {
    currentDirKey = currentPageKey.slice(0, currentPageKey.indexOf("/"));
  }

  function populateCategoryPanel(sectionId, listElement) {
    if (listElement.dataset.built === "1") {
      return;
    }

    const dirKey = CATEGORY_DIR_MAP[sectionId];
    const entries = entriesByDir.get(dirKey) || [];

    for (const eachEntry of entries) {
      const itemLi = document.createElement("li");
      const itemAnchor = document.createElement("a");
      itemAnchor.className = "side-sublink";
      itemAnchor.href = resolveSearchHref(eachEntry.k);

      if (eachEntry.k === currentPageKey) {
        itemAnchor.setAttribute("aria-current", "page");
      }

      const badgeSpan = document.createElement("span");
      badgeSpan.className = "side-no";

      if (eachEntry.no) {
        badgeSpan.textContent = eachEntry.no;
      } else {
        badgeSpan.textContent = "·";
      }

      const textSpan = document.createElement("span");
      textSpan.className = "side-subtext";

      if (lang === "en") {
        textSpan.textContent = eachEntry.et;
      } else {
        textSpan.textContent = eachEntry.zt;
      }

      itemAnchor.appendChild(badgeSpan);
      itemAnchor.appendChild(textSpan);
      itemLi.appendChild(itemAnchor);
      listElement.appendChild(itemLi);
    }

    listElement.dataset.built = "1";
  }

  function setCategoryExpanded(sectionId, shouldOpen) {
    if (shouldOpen) {
      for (const [otherId, otherControls] of categoryItems.entries()) {
        if (otherId !== sectionId) {
          otherControls.panel.classList.remove("is-open");
          otherControls.toggle.setAttribute("aria-expanded", "false");
        }
      }
    }

    const controls = categoryItems.get(sectionId);

    if (!controls) {
      return;
    }

    if (shouldOpen) {
      populateCategoryPanel(sectionId, controls.sublist);
      controls.panel.classList.add("is-open");
      controls.toggle.setAttribute("aria-expanded", "true");
    } else {
      controls.panel.classList.remove("is-open");
      controls.toggle.setAttribute("aria-expanded", "false");
    }
  }

  let activeSectionId = "";

  for (const eachLink of sideLinks) {
    const rawHref = eachLink.getAttribute("href") || "";
    const hashPos = rawHref.indexOf("#");

    if (hashPos < 0) {
      continue;
    }

    const sectionId = rawHref.slice(hashPos + 1);
    const dirKey = CATEGORY_DIR_MAP[sectionId];

    if (!dirKey) {
      continue;
    }

    const parentLi = eachLink.parentElement;

    if (!parentLi || parentLi.tagName !== "LI") {
      continue;
    }

    const panelId = `side-panel-${sectionId}`;
    const rowDiv = document.createElement("div");
    rowDiv.className = "side-row";

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "side-toggle";
    toggleButton.setAttribute("aria-expanded", "false");
    toggleButton.setAttribute("aria-controls", panelId);
    toggleButton.setAttribute("aria-label", `${labels.toggleCategoryPrefix}${eachLink.textContent.trim()}`);

    parentLi.insertBefore(rowDiv, eachLink);
    rowDiv.appendChild(eachLink);
    rowDiv.appendChild(toggleButton);

    const panelDiv = document.createElement("div");
    panelDiv.className = "side-panel";
    panelDiv.id = panelId;

    const panelInner = document.createElement("div");
    panelInner.className = "side-panel-inner";

    const sublist = document.createElement("ul");
    sublist.className = "side-sublist";

    panelInner.appendChild(sublist);
    panelDiv.appendChild(panelInner);
    parentLi.appendChild(panelDiv);

    categoryItems.set(sectionId, {
      toggle: toggleButton,
      panel: panelDiv,
      sublist,
    });

    if (dirKey === currentDirKey) {
      activeSectionId = sectionId;
    }

    toggleButton.addEventListener("click", () => {
      const isCurrentlyOpen = panelDiv.classList.contains("is-open");
      setCategoryExpanded(sectionId, !isCurrentlyOpen);
    });

    if (!isHomePage) {
      eachLink.addEventListener("click", (event) => {
        event.preventDefault();
        const isCurrentlyOpen = panelDiv.classList.contains("is-open");
        setCategoryExpanded(sectionId, !isCurrentlyOpen);
      });
    }
  }

  if (activeSectionId) {
    setCategoryExpanded(activeSectionId, true);
    const activeSublink = sidebar.querySelector('.side-sublink[aria-current="page"]');
    if (activeSublink) {
      activeSublink.scrollIntoView({ block: "nearest" });
    }
  }

  return function expandSidebarCategory(sectionId) {
    if (!sectionId) {
      for (const eachSectionId of categoryItems.keys()) {
        setCategoryExpanded(eachSectionId, false);
      }
      return;
    }

    setCategoryExpanded(sectionId, true);
  };
}

/**
 * Clamp a candidate sidebar width in pixels within allowed bounds.
 *
 * Parameters:
 *     Mandatory:
 *         - rawWidth (number): Candidate width in pixels.
 * Returns:
 *     number: Clamped integer width in pixels.
 */
function clampSidebarWidth(rawWidth) {
  const maxByViewport = Math.floor(window.innerWidth * 0.45);
  const maxWidth = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, maxByViewport));
  const rounded = Math.round(rawWidth);

  if (rounded < SIDEBAR_MIN_WIDTH) {
    return SIDEBAR_MIN_WIDTH;
  }

  if (rounded > maxWidth) {
    return maxWidth;
  }

  return rounded;
}

/**
 * Apply a sidebar width to --sidebar-w and optionally persist it to localStorage.
 *
 * Parameters:
 *     Mandatory:
 *         - widthPx (number): Target width in pixels.
 *         - shouldPersist (boolean): Whether to store the width in localStorage.
 * Returns:
 *     number: The clamped width that was applied.
 */
function applySidebarWidth(widthPx, shouldPersist) {
  const clamped = clampSidebarWidth(widthPx);
  document.documentElement.style.setProperty("--sidebar-w", `${clamped}px`);

  if (shouldPersist) {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
    } catch {
      // Storage unavailable in private mode or restricted file preview.
    }
  }

  return clamped;
}

/**
 * Reset the sidebar width to its default value and clear any stored width preference.
 *
 * Returns:
 *     number: The default sidebar width in pixels.
 */
function resetSidebarWidth() {
  document.documentElement.style.setProperty("--sidebar-w", `${SIDEBAR_DEFAULT_WIDTH}px`);

  try {
    localStorage.removeItem(SIDEBAR_WIDTH_KEY);
  } catch {
    // Storage unavailable in private mode or restricted file preview.
  }

  return SIDEBAR_DEFAULT_WIDTH;
}

/**
 * Insert and wire a draggable desktop resize handle on the right edge of the sidebar.
 */
function initSidebarResizer() {
  const sidebar = document.getElementById("sidebar");

  if (!sidebar || !sidebar.parentNode) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  const resizer = document.createElement("div");
  resizer.className = "sidebar-resizer";
  resizer.setAttribute("role", "separator");
  resizer.setAttribute("aria-orientation", "vertical");
  resizer.setAttribute("tabindex", "0");
  resizer.setAttribute("aria-label", labels.resizeSidebar);
  resizer.title = labels.resizeSidebar;
  resizer.setAttribute("aria-valuemin", String(SIDEBAR_MIN_WIDTH));
  resizer.setAttribute("aria-valuemax", String(SIDEBAR_MAX_WIDTH));

  sidebar.parentNode.insertBefore(resizer, sidebar.nextSibling);

  let currentWidth = SIDEBAR_DEFAULT_WIDTH;

  try {
    const savedRaw = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(savedRaw) && savedRaw >= SIDEBAR_MIN_WIDTH && savedRaw <= SIDEBAR_MAX_WIDTH) {
      currentWidth = applySidebarWidth(savedRaw, false);
    }
  } catch {
    // Storage unavailable in private mode or restricted file preview.
  }

  resizer.setAttribute("aria-valuenow", String(currentWidth));

  let isDragging = false;

  resizer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || isMobileViewport()) {
      return;
    }

    event.preventDefault();
    isDragging = true;
    document.documentElement.classList.add("is-resizing-sidebar");
    resizer.setPointerCapture(event.pointerId);
    currentWidth = Math.round(sidebar.getBoundingClientRect().width);
  });

  resizer.addEventListener("pointermove", (event) => {
    if (!isDragging) {
      return;
    }

    const nextWidth = event.clientX - sidebar.getBoundingClientRect().left;
    currentWidth = applySidebarWidth(nextWidth, false);
    resizer.setAttribute("aria-valuenow", String(currentWidth));
  });

  function finishDrag(event) {
    if (!isDragging) {
      return;
    }

    isDragging = false;
    document.documentElement.classList.remove("is-resizing-sidebar");

    if (resizer.hasPointerCapture(event.pointerId)) {
      resizer.releasePointerCapture(event.pointerId);
    }

    currentWidth = applySidebarWidth(currentWidth, true);
    resizer.setAttribute("aria-valuenow", String(currentWidth));
  }

  resizer.addEventListener("pointerup", finishDrag);
  resizer.addEventListener("pointercancel", finishDrag);

  resizer.addEventListener("dblclick", () => {
    currentWidth = resetSidebarWidth();
    resizer.setAttribute("aria-valuenow", String(currentWidth));
  });

  resizer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      currentWidth = applySidebarWidth(currentWidth - SIDEBAR_KEYBOARD_STEP, true);
      resizer.setAttribute("aria-valuenow", String(currentWidth));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      currentWidth = applySidebarWidth(currentWidth + SIDEBAR_KEYBOARD_STEP, true);
      resizer.setAttribute("aria-valuenow", String(currentWidth));
    } else if (event.key === "Home") {
      event.preventDefault();
      currentWidth = resetSidebarWidth();
      resizer.setAttribute("aria-valuenow", String(currentWidth));
    }
  });
}

/**
 * Resolve a relative URL from the current page to a target page key.
 *
 * Parameters:
 *     Mandatory:
 *         - pageKey (string): Target key like "equations/quadratic1" or "index".
 * Returns:
 *     string: Relative href matching current directory depth and language.
 */
function resolveSearchHref(pageKey) {
  const rootPrefix = document.body.dataset.root || "";
  let langPrefix = "";

  if (pageLanguage() === "en") {
    langPrefix = "en/";
  }

  return `${rootPrefix}${langPrefix}${pageKey}.html`;
}

/**
 * Initialize global quick-jump search across window.WEBCAL_INDEX.
 */
function initGlobalSearch() {
  const searchInput = document.getElementById("global-search");
  const resultsBox = document.getElementById("search-results");

  if (!searchInput || !resultsBox) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  const lang = pageLanguage();
  let activeIndex = -1;

  function hideResults() {
    resultsBox.hidden = true;
    activeIndex = -1;
  }

  function renderResults(queryText) {
    const needle = queryText.trim().toLowerCase();

    if (!needle) {
      hideResults();
      return;
    }

    const indexItems = window.WEBCAL_INDEX || [];
    const matches = [];

    for (const eachEntry of indexItems) {
      let title = eachEntry.zt;
      let sub = eachEntry.zs;

      if (lang === "en") {
        title = eachEntry.et;
        sub = eachEntry.es;
      }

      const haystack = `${eachEntry.no} ${eachEntry.zt} ${eachEntry.zs} ${eachEntry.et} ${eachEntry.es}`.toLowerCase();

      if (haystack.includes(needle)) {
        matches.push({ no: eachEntry.no, key: eachEntry.k, title, sub });
      }

      if (matches.length >= 24) {
        break;
      }
    }

    resultsBox.innerHTML = "";
    activeIndex = -1;

    if (matches.length === 0) {
      const emptyDiv = document.createElement("div");
      emptyDiv.className = "search-empty";
      emptyDiv.textContent = labels.noResults;
      resultsBox.appendChild(emptyDiv);
      resultsBox.hidden = false;
      return;
    }

    for (const eachMatch of matches) {
      const anchor = document.createElement("a");
      anchor.className = "search-item";
      anchor.href = resolveSearchHref(eachMatch.key);

      if (eachMatch.no) {
        const noSpan = document.createElement("span");
        noSpan.className = "search-no";
        noSpan.textContent = eachMatch.no;
        anchor.appendChild(noSpan);
      }

      const titleSpan = document.createElement("span");
      titleSpan.className = "search-title";
      titleSpan.textContent = eachMatch.title;
      anchor.appendChild(titleSpan);

      if (eachMatch.sub) {
        const subSpan = document.createElement("span");
        subSpan.className = "search-sub";
        subSpan.textContent = eachMatch.sub;
        anchor.appendChild(subSpan);
      }

      resultsBox.appendChild(anchor);
    }

    resultsBox.hidden = false;
  }

  function highlightOption(nextIndex) {
    const items = resultsBox.querySelectorAll(".search-item");

    if (items.length === 0) {
      return;
    }

    for (const eachItem of items) {
      eachItem.removeAttribute("aria-selected");
    }

    if (nextIndex < 0) {
      nextIndex = items.length - 1;
    } else if (nextIndex >= items.length) {
      nextIndex = 0;
    }

    activeIndex = nextIndex;
    items[activeIndex].setAttribute("aria-selected", "true");
    items[activeIndex].scrollIntoView({ block: "nearest" });
  }

  searchInput.addEventListener("input", () => {
    renderResults(searchInput.value);
  });

  searchInput.addEventListener("keydown", (event) => {
    const items = resultsBox.querySelectorAll(".search-item");

    if (event.key === "Escape") {
      hideResults();
      searchInput.blur();
      return;
    }

    if (event.key === "ArrowDown" && !resultsBox.hidden) {
      event.preventDefault();
      highlightOption(activeIndex + 1);
      return;
    }

    if (event.key === "ArrowUp" && !resultsBox.hidden) {
      event.preventDefault();
      highlightOption(activeIndex - 1);
      return;
    }

    if (event.key === "Enter" && !resultsBox.hidden && items.length > 0) {
      event.preventDefault();
      let chosen = items[0];

      if (activeIndex >= 0) {
        chosen = items[activeIndex];
      }

      window.location.href = chosen.href;
    }
  });

  document.addEventListener("keydown", (event) => {
    const activeTag = document.activeElement.tagName;
    const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";

    if ((event.key === "/" && !isTyping) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".search-wrap")) {
      hideResults();
    }
  });
}

/**
 * Mark a Copy button as copied and reset it after a short delay.
 *
 * Parameters:
 *     Mandatory:
 *         - button (HTMLButtonElement): The Copy button inside .program-head.
 *         - labels (object): Localized UI labels for copy and copied states.
 */
function showCopyFeedback(button, labels) {
  button.textContent = labels.copied;
  button.setAttribute("aria-label", labels.copied);
  button.classList.add("is-copied");

  window.setTimeout(() => {
    button.textContent = labels.copy;
    button.setAttribute("aria-label", labels.copy);
    button.classList.remove("is-copied");
  }, 1400);
}

/**
 * Copy program text using a temporary textarea when Clipboard API is unavailable.
 *
 * Parameters:
 *     Mandatory:
 *         - codeText (string): Plain-text program lines to copy.
 * Returns:
 *     boolean: True when execCommand("copy") succeeded.
 */
function fallbackCopyText(codeText) {
  const textarea = document.createElement("textarea");
  textarea.value = codeText;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let didCopy = false;

  try {
    didCopy = document.execCommand("copy");
  } catch {
    didCopy = false;
  }

  document.body.removeChild(textarea);
  return didCopy;
}

/**
 * Copy program lines to the clipboard with indentation preserved and without line numbers.
 *
 * Parameters:
 *     Mandatory:
 *         - button (HTMLButtonElement): The Copy button inside .program-head.
 */
function copyProgramCode(button) {
  const figure = button.closest(".program");

  if (!figure) {
    return;
  }

  const lineNodes = figure.querySelectorAll(".program-line");
  const lines = [];

  for (const eachLine of lineNodes) {
    const rawLevel = eachLine.style.getPropertyValue("--level").trim();
    const indentLevel = Number.parseInt(rawLevel, 10);
    let prefix = "";

    if (Number.isFinite(indentLevel) && indentLevel > 0) {
      prefix = "  ".repeat(indentLevel);
    }

    lines.push(`${prefix}${eachLine.textContent}`);
  }

  const codeText = lines.join("\n");
  const labels = UI_LABELS[pageLanguage()];

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(codeText).then(() => {
      showCopyFeedback(button, labels);
    }).catch(() => {
      if (fallbackCopyText(codeText)) {
        showCopyFeedback(button, labels);
      }
    });
    return;
  }

  if (fallbackCopyText(codeText)) {
    showCopyFeedback(button, labels);
  }
}

/**
 * Initialize 1-click copy buttons on all program cards.
 */
function initProgramCopy() {
  const buttons = document.querySelectorAll(".copy-btn");

  for (const eachButton of buttons) {
    eachButton.addEventListener("click", () => {
      copyProgramCode(eachButton);
    });
  }
}

/**
 * Render every LaTeX source element (.tex, or .tex-block for display maths) with KaTeX.
 *
 * KaTeX loads from the CDN before this script; when it is unreachable the source stays visible.
 */
function renderMath() {
  if (!window.katex) {
    return;
  }

  const mathNodes = document.querySelectorAll(".tex:not([data-rendered])");

  for (const eachNode of mathNodes) {
    const source = eachNode.textContent;
    eachNode.dataset.tex = source;
    window.katex.render(source, eachNode, {
      displayMode: eachNode.classList.contains("tex-block"),
      throwOnError: false,
      output: "htmlAndMathml",
      strict: "ignore",
    });
    eachNode.dataset.rendered = "";
  }
}

/**
 * Return an element's visible text, each rendered formula counted by its glyphs rather than its LaTeX source.
 *
 * Parameters:
 *     Mandatory:
 *         - element (Element): The element to read.
 * Returns:
 *     string: Visible text, trimmed.
 */
function plainText(element) {
  const copy = element.cloneNode(true);

  for (const eachMathml of copy.querySelectorAll(".katex-mathml")) {
    eachMathml.remove();
  }

  return copy.textContent.replaceAll("​", "").trim();
}

/**
 * Group consecutive .example blocks into compact pill tabs.
 */
function initExampleTabs() {
  const prose = document.querySelector(".prose");

  if (!prose) {
    return;
  }

  const examples = prose.querySelectorAll(":scope > .example");

  if (examples.length < 2) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  const tabBar = document.createElement("div");
  tabBar.className = "example-tabs";
  tabBar.setAttribute("role", "tablist");

  const firstExample = examples[0];
  firstExample.parentNode.insertBefore(tabBar, firstExample);

  function selectExample(selectedIndex) {
    const tabs = tabBar.querySelectorAll(".example-tab");

    for (let idx = 0; idx < examples.length; idx += 1) {
      const isSelected = idx === selectedIndex;
      examples[idx].hidden = !isSelected;
      tabs[idx].setAttribute("aria-selected", String(isSelected));
    }
  }

  for (let idx = 0; idx < examples.length; idx += 1) {
    const eachExample = examples[idx];
    const heading = eachExample.querySelector("h3");
    const tabButton = document.createElement("button");
    tabButton.type = "button";
    tabButton.className = "example-tab";
    tabButton.setAttribute("role", "tab");
    tabButton.textContent = `${labels.examplePrefix}${idx + 1}`;

    if (heading && plainText(heading).length <= 26) {
      tabButton.replaceChildren(...heading.cloneNode(true).childNodes);
    }

    tabButton.addEventListener("click", () => {
      selectExample(idx);
    });
    tabBar.appendChild(tabButton);
  }

  selectExample(0);
}

/**
 * Add an Expand/Collapse All button when FAQ .qa accordions are present.
 */
function initFaqControls() {
  const qaItems = document.querySelectorAll("details.qa");

  if (qaItems.length < 3) {
    return;
  }

  const labels = UI_LABELS[pageLanguage()];
  const toolbar = document.createElement("div");
  toolbar.className = "faq-bar";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "faq-toggle-btn";
  toggleButton.textContent = labels.expandAll;
  let allExpanded = false;

  toggleButton.addEventListener("click", () => {
    allExpanded = !allExpanded;

    for (const eachQa of qaItems) {
      eachQa.open = allExpanded;
    }

    if (allExpanded) {
      toggleButton.textContent = labels.collapseAll;
    } else {
      toggleButton.textContent = labels.expandAll;
    }
  });

  toolbar.appendChild(toggleButton);
  qaItems[0].parentNode.insertBefore(toolbar, qaItems[0]);
}

/**
 * Filter home page view between Directory Overview and a single Category table based on URL hash.
 *
 * Parameters:
 *     Mandatory:
 *         - expandSidebarCategory (Function): Callback to sync the sidebar category accordion.
 */
function initHomeCategoryFilter(expandSidebarCategory) {
  const dirGrid = document.getElementById("dir-grid");

  if (!dirGrid) {
    return;
  }

  const sections = document.querySelectorAll(".cat-section");
  const sideLinks = document.querySelectorAll(".sidebar .side-link");

  function applyHashView() {
    const hash = window.location.hash;
    let targetId = "";

    if (hash && hash.length > 1) {
      targetId = hash.slice(1);
    }

    let matchedSection = false;

    for (const eachSection of sections) {
      if (eachSection.id === targetId) {
        matchedSection = true;
      }
    }

    if (matchedSection) {
      dirGrid.hidden = true;

      for (const eachSection of sections) {
        eachSection.hidden = eachSection.id !== targetId;
      }

      if (expandSidebarCategory) {
        expandSidebarCategory(targetId);
      }
    } else {
      dirGrid.hidden = false;

      for (const eachSection of sections) {
        eachSection.hidden = true;
      }

      if (expandSidebarCategory) {
        expandSidebarCategory("");
      }
    }

    for (const eachLink of sideLinks) {
      const linkHash = eachLink.getAttribute("href");
      const isOverview = linkHash === "#top" || linkHash === "index.html";

      if (matchedSection) {
        if (linkHash === `#${targetId}`) {
          eachLink.classList.add("is-active");
        } else {
          eachLink.classList.remove("is-active");
        }
      } else if (isOverview) {
        eachLink.classList.add("is-active");
      } else {
        eachLink.classList.remove("is-active");
      }
    }

    setSidebarOpen(false);
  }

  window.addEventListener("hashchange", applyHashView);
  applyHashView();
}

updateThemeButton();
const themeToggleButton = document.getElementById("theme-toggle");

if (themeToggleButton) {
  themeToggleButton.addEventListener("click", toggleTheme);
}

const menuButton = document.getElementById("menu-btn");
const scrim = document.getElementById("sidebar-scrim");

if (menuButton && scrim) {
  menuButton.addEventListener("click", () => {
    if (isMobileViewport()) {
      const sidebar = document.getElementById("sidebar");
      const isCurrentlyOpen = Boolean(sidebar && sidebar.classList.contains("is-open"));
      setSidebarOpen(!isCurrentlyOpen);
      return;
    }

    const isCurrentlyCollapsed = document.documentElement.dataset.sidebar === "collapsed";
    setDesktopSidebarCollapsed(!isCurrentlyCollapsed);
  });

  scrim.addEventListener("click", () => {
    setSidebarOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setSidebarOpen(false);
    }
  });

  const mobileMedia = window.matchMedia(MOBILE_QUERY);
  mobileMedia.addEventListener("change", () => {
    if (!mobileMedia.matches) {
      setSidebarOpen(false);
    }
    syncMenuButtonState();
  });

  syncMenuButtonState();
}

renderMath();
initGlobalSearch();
initProgramCopy();
initExampleTabs();
initFaqControls();
const expandSidebarCategory = initSidebarMenu();
initSidebarResizer();
initHomeCategoryFilter(expandSidebarCategory);
