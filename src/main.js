const siteNav = document.querySelector("#site-nav");
const params = new URLSearchParams(window.location.search);
const requestedView = params.get("view") || "home";
const view = ["home", "world-cup", "leagues"].includes(requestedView) ? requestedView : "home";
const preferenceKey = "worldCupLiveMapPrefs";

document.body.dataset.view = view;

const navItems = [
  { id: "home", label: "Home", href: "./" },
  { id: "world-cup", label: "World Cup 2026", href: "./?view=world-cup" },
  { id: "leagues", label: "Club Football", href: "./?view=leagues" }
];

function icon(name) {
  const attrs =
    'viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const paths = {
    trophy:
      '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M5 5H3v2a4 4 0 0 0 4 4"/><path d="M19 5h2v2a4 4 0 0 1-4 4"/>',
    eyeOff:
      '<path d="m2 2 20 20"/><path d="M10.6 10.6A2 2 0 0 0 13.4 13.4"/><path d="M17.9 17.9A10.7 10.7 0 0 1 12 20C7 20 3.3 16.8 2 12c.5-1.8 1.5-3.4 2.8-4.7"/><path d="M9.9 4.2A11.1 11.1 0 0 1 12 4c5 0 8.7 3.2 10 8a11.5 11.5 0 0 1-2 3.8"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13.8 13.8 0 0 1 0 18"/><path d="M12 3a13.8 13.8 0 0 0 0 18"/>'
  };
  return `<svg ${attrs}>${paths[name] || ""}</svg>`;
}

function loadPreferences() {
  try {
    return JSON.parse(localStorage.getItem(preferenceKey) || "{}");
  } catch {
    return {};
  }
}

function savePreferences(next) {
  localStorage.setItem(preferenceKey, JSON.stringify(next));
}

function renderSiteNav() {
  const preferences = loadPreferences();
  const selectedTime = preferences.timeMode === "local" ? "local" : "aest";
  siteNav.innerHTML = `
    <header class="global-site-header">
      <a class="global-brand" href="./" aria-label="Football 2026 home">
        <span>${icon("trophy")}</span>
        <strong>Football 2026</strong>
      </a>
      <nav class="global-nav" aria-label="Main navigation">
        ${navItems
          .map(
            (item) => `
              <a href="${item.href}" class="${view === item.id ? "is-active" : ""}" ${
                view === item.id ? 'aria-current="page"' : ""
              }>${item.label}</a>
            `
          )
          .join("")}
      </nav>
      <div class="global-tools">
        <button
          type="button"
          class="global-tool ${preferences.spoilerFree ? "is-active" : ""}"
          data-global-spoilers
          aria-pressed="${Boolean(preferences.spoilerFree)}"
          title="Toggle spoiler-free scores"
        >
          ${icon("eyeOff")}
          <span>${preferences.spoilerFree ? "Spoilers hidden" : "Spoiler-free"}</span>
        </button>
        <label class="global-time" title="Display timezone">
          ${icon("globe")}
          <select data-global-time aria-label="Display timezone">
            <option value="aest" ${selectedTime === "aest" ? "selected" : ""}>AEST</option>
            <option value="local" ${selectedTime === "local" ? "selected" : ""}>Local</option>
          </select>
        </label>
      </div>
    </header>
  `;
}

renderSiteNav();

siteNav.addEventListener("click", (event) => {
  const button = event.target.closest("[data-global-spoilers]");
  if (!button) return;
  const preferences = loadPreferences();
  preferences.spoilerFree = !preferences.spoilerFree;
  savePreferences(preferences);
  window.dispatchEvent(new CustomEvent("football-preferences-changed", { detail: preferences }));
  if (view === "world-cup") window.location.reload();
  else window.setTimeout(renderSiteNav, 0);
});

siteNav.addEventListener("change", (event) => {
  const select = event.target.closest("[data-global-time]");
  if (!select) return;
  const preferences = loadPreferences();
  preferences.timeMode = select.value;
  savePreferences(preferences);
  window.dispatchEvent(new CustomEvent("football-preferences-changed", { detail: preferences }));
  if (view === "world-cup") window.location.reload();
  else window.setTimeout(renderSiteNav, 0);
});

if (view === "world-cup") {
  document.title = "World Cup 2026 | Football 2026";
  await import("./app.js");
} else {
  const { initPortal } = await import("./portal.js");
  document.title = view === "leagues" ? "Club Football | Football 2026" : "Football 2026";
  initPortal(view);
}
