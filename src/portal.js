import {
  AUSTRALIA_CUP_FIXTURES,
  AUSTRALIA_ZONE,
  COMPETITIONS,
  REGIONS,
  competitionById
} from "./football-catalog.js";
import { buildFootballIcs } from "./football-calendar.js";

const app = document.querySelector("#app");
const portalPreferenceKey = "football2026PortalPrefs";
const viewerPreferenceKey = "worldCupLiveMapPrefs";
const refreshIntervalMs = 60000;
const worldCupCompetition = {
  id: "world-cup",
  name: "FIFA World Cup 2026",
  shortName: "World Cup",
  region: "International",
  mark: "WC",
  type: "National-team tournament",
  watchName: "SBS and SBS On Demand",
  watchUrl: "https://www.sbs.com.au/sport/fifa-world-cup-2026/how-to-watch",
  officialUrl: "https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026",
  highlightsUrl: "https://www.youtube.com/@fifa",
  accent: "#d39a2f"
};

const state = {
  view: "home",
  loading: true,
  refreshing: false,
  error: "",
  fixtures: [],
  worldCupFixtures: [],
  selectedCompetitionId: "premier-league",
  selectedEventId: "",
  region: "All",
  dateWindow: "week",
  followedCompetitionIds: [],
  standings: {},
  standingsLoadingId: "",
  calendarMessage: "",
  lastUpdated: null,
  refreshTimer: null
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function icon(name, size = 18) {
  const attrs = `viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  const paths = {
    arrow: '<path d="m9 18 6-6-6-6"/>',
    bell: '<path d="M10 21h4"/><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>',
    calendar:
      '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    external: '<path d="M15 3h6v6"/><path d="m10 14 11-11"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    refresh:
      '<path d="M21 12a9 9 0 0 1-15.3 6.4"/><path d="M3 12A9 9 0 0 1 18.3 5.6"/><path d="M3 17v4h4"/><path d="M21 7V3h-4"/>',
    radio:
      '<path d="M4.9 19.1a10 10 0 0 1 14.2 0"/><path d="M7.8 16.2a6 6 0 0 1 8.4 0"/><path d="M10.6 13.4a2 2 0 0 1 2.8 0"/><path d="M12 20h.01"/>',
    star:
      '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1Z"/>',
    trophy:
      '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M5 5H3v2a4 4 0 0 0 4 4"/><path d="M19 5h2v2a4 4 0 0 1-4 4"/>',
    youtube:
      '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="m10 9 5 3-5 3Z"/>'
  };
  return `<svg ${attrs}>${paths[name] || ""}</svg>`;
}

function loadJsonPreference(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

function loadPortalPreferences() {
  const saved = loadJsonPreference(portalPreferenceKey);
  state.followedCompetitionIds = Array.isArray(saved.followedCompetitionIds)
    ? saved.followedCompetitionIds.filter((id) => COMPETITIONS.some((competition) => competition.id === id))
    : [];
  state.selectedCompetitionId = COMPETITIONS.some((competition) => competition.id === saved.selectedCompetitionId)
    ? saved.selectedCompetitionId
    : "premier-league";
}

function savePortalPreferences() {
  localStorage.setItem(
    portalPreferenceKey,
    JSON.stringify({
      followedCompetitionIds: state.followedCompetitionIds,
      selectedCompetitionId: state.selectedCompetitionId
    })
  );
}

function viewerPreferences() {
  return loadJsonPreference(viewerPreferenceKey);
}

function activeTimeZone() {
  if (viewerPreferences().timeMode === "local") {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || AUSTRALIA_ZONE;
  }
  return AUSTRALIA_ZONE;
}

function timeZoneLabel(value = new Date()) {
  const part = new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(),
    timeZoneName: "short",
    hour: "numeric"
  })
    .formatToParts(new Date(value))
    .find((item) => item.type === "timeZoneName");
  return part?.value || "AEST";
}

function formatDateTime(value) {
  if (!value) return "Time TBA";
  const text = new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(),
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
  return `${text} ${timeZoneLabel(value)}`;
}

function formatTime(value) {
  if (!value) return "TBA";
  const text = new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(),
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
  return `${text} ${timeZoneLabel(value)}`;
}

function formatDayHeading(value) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(),
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(new Date(value));
}

function dateKey(value, timeZone = activeTimeZone()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function apiDate(value) {
  return dateKey(value, "UTC").replaceAll("-", "");
}

function addDays(value, days) {
  return new Date(new Date(value).getTime() + days * 86400000);
}

function competitionBadge(competition, className = "") {
  return `<span class="competition-badge ${className}" style="--badge-color:${competition.accent || "#0f766e"}">${escapeHtml(
    competition.mark || competition.shortName.slice(0, 3).toUpperCase()
  )}</span>`;
}

function teamLogo(team) {
  if (team?.logo) {
    return `<img src="${escapeHtml(team.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  const initials = (team?.abbreviation || team?.shortName || "TBA").slice(0, 3);
  return `<span>${escapeHtml(initials)}</span>`;
}

function eventCompetition(event) {
  if (event.competitionId === "world-cup") return worldCupCompetition;
  return competitionById(event.competitionId);
}

function normalizeEspnEvent(event, competition) {
  const game = event.competitions?.[0] || {};
  const homeEntry = game.competitors?.find((entry) => entry.homeAway === "home") || game.competitors?.[0] || {};
  const awayEntry = game.competitors?.find((entry) => entry.homeAway === "away") || game.competitors?.[1] || {};
  const normalizeTeam = (entry) => ({
    id: entry.team?.id || "",
    name: entry.team?.displayName || entry.team?.name || "TBA",
    shortName: entry.team?.shortDisplayName || entry.team?.displayName || "TBA",
    abbreviation: entry.team?.abbreviation || "TBA",
    logo: entry.team?.logo || entry.team?.logos?.[0]?.href || ""
  });
  const stateName = event.status?.type?.state || "pre";
  const statusKind = stateName === "in" ? "live" : stateName === "post" ? "complete" : "scheduled";
  const stage = game.type?.abbreviation || game.type?.text || event.seasonType?.name || event.season?.slug || "Fixture";
  return {
    id: `${competition.id}-${event.id}`,
    competitionId: competition.id,
    competition: competition.name,
    date: event.date,
    home: normalizeTeam(homeEntry),
    away: normalizeTeam(awayEntry),
    venue: game.venue?.fullName || "Venue TBA",
    city: game.venue?.address?.city || "",
    statusKind,
    statusText: event.status?.type?.shortDetail || event.status?.type?.detail || "Scheduled",
    stage,
    homeScore: homeEntry.score ?? null,
    awayScore: awayEntry.score ?? null,
    sourceUrl: event.links?.[0]?.href || game.links?.[0]?.href || competition.officialUrl
  };
}

async function fetchCompetitionFixtures(competition, start, end, limit = 100) {
  if (!competition.espnSlug) return [];
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${competition.espnSlug}/scoreboard?dates=${apiDate(
    start
  )}-${apiDate(end)}&limit=${limit}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${competition.name} feed returned ${response.status}`);
  const data = await response.json();
  return (data.events || []).map((event) => normalizeEspnEvent(event, competition));
}

async function fetchWorldCupFixtures() {
  const url =
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates=20260611-20260720&limit=200";
  const response = await fetch(url);
  if (!response.ok) throw new Error(`World Cup feed returned ${response.status}`);
  const data = await response.json();
  return (data.events || []).map((event) => normalizeEspnEvent(event, worldCupCompetition));
}

function uniqueFixtures(fixtures) {
  const seen = new Set();
  return fixtures
    .filter((event) => {
      if (seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}

async function loadFixtures({ quiet = false } = {}) {
  if (state.refreshing) return;
  state.refreshing = true;
  if (!quiet) state.loading = true;
  state.error = "";
  render();

  const now = new Date();
  const start = addDays(now, -2);
  const end = addDays(now, 16);
  const results = await Promise.allSettled(
    COMPETITIONS.filter((competition) => competition.espnSlug).map((competition) =>
      fetchCompetitionFixtures(competition, start, end)
    )
  );
  const successful = results.filter((result) => result.status === "fulfilled");
  state.fixtures = uniqueFixtures([
    ...AUSTRALIA_CUP_FIXTURES,
    ...successful.flatMap((result) => result.value)
  ]);

  if (state.view === "home") {
    try {
      state.worldCupFixtures = await fetchWorldCupFixtures();
    } catch {
      try {
        const response = await fetch("./src/data/worldCupData.json");
        const seed = await response.json();
        state.worldCupFixtures = (seed.matches || []).map((match) => ({
          id: `world-cup-${match.id}`,
          competitionId: "world-cup",
          competition: worldCupCompetition.name,
          date: match.date,
          home: match.competitors?.[0] || { name: "TBA", abbreviation: "TBA", logo: "" },
          away: match.competitors?.[1] || { name: "TBA", abbreviation: "TBA", logo: "" },
          venue: match.venue || "Venue TBA",
          city: match.city || "",
          statusKind: match.statusKind,
          statusText: match.statusText,
          stage: match.stageLabel,
          homeScore: match.competitors?.[0]?.score ?? null,
          awayScore: match.competitors?.[1]?.score ?? null,
          sourceUrl: match.summaryUrl || worldCupCompetition.officialUrl
        }));
      } catch {
        state.worldCupFixtures = [];
      }
    }
  }

  if (!successful.length && !AUSTRALIA_CUP_FIXTURES.length) {
    state.error = "Live club feeds are temporarily unavailable.";
  } else if (successful.length < results.length) {
    state.error = "Some competitions have not published a current fixture feed yet.";
  }

  state.loading = false;
  state.refreshing = false;
  state.lastUpdated = new Date();
  render();
  if (state.view === "leagues") loadStandings(state.selectedCompetitionId);
}

function findStandingsNode(node) {
  if (!node) return null;
  if (Array.isArray(node.standings?.entries)) return node.standings;
  for (const child of node.children || []) {
    const found = findStandingsNode(child);
    if (found) return found;
  }
  return null;
}

function statValue(entry, names) {
  const stat = (entry.stats || []).find((item) => names.includes(item.name));
  return stat?.displayValue ?? stat?.value ?? "0";
}

async function loadStandings(competitionId) {
  const competition = competitionById(competitionId);
  if (!competition.espnSlug || state.standings[competitionId] || state.standingsLoadingId === competitionId) return;
  state.standingsLoadingId = competitionId;
  render();
  try {
    const response = await fetch(
      `https://site.api.espn.com/apis/v2/sports/soccer/${competition.espnSlug}/standings`
    );
    if (!response.ok) throw new Error("No standings");
    const data = await response.json();
    const standings = findStandingsNode(data);
    state.standings[competitionId] = (standings?.entries || []).map((entry, index) => ({
      rank: Number(statValue(entry, ["rank"])) || index + 1,
      team: entry.team?.shortDisplayName || entry.team?.displayName || "Team",
      logo: entry.team?.logos?.[0]?.href || "",
      played: Number(statValue(entry, ["gamesPlayed"])) || 0,
      points: Number(statValue(entry, ["points"])) || 0
    }));
  } catch {
    state.standings[competitionId] = [];
  } finally {
    state.standingsLoadingId = "";
    render();
  }
}

function isScoreHidden() {
  return Boolean(viewerPreferences().spoilerFree);
}

function scoreForEvent(event) {
  if (event.statusKind === "scheduled") return "";
  if (isScoreHidden()) return "Score hidden";
  const home = event.homeScore ?? "-";
  const away = event.awayScore ?? "-";
  return `${home} - ${away}`;
}

function eventImportance(event) {
  const competition = eventCompetition(event);
  if (event.statusKind === "live") return "Live now";
  if (event.statusKind === "complete") return "Final result";
  if (competition.type.toLowerCase().includes("knockout")) return "Knockout tie";
  if (/round|final|play-off|qualif/i.test(event.stage || "")) return "Knockout tie";
  if (competition.type.toLowerCase().includes("continental")) return "Continental match";
  if (/playoff/i.test(event.stage || "")) return "Playoff path";
  return "League fixture";
}

function isFollowed(competitionId) {
  return state.followedCompetitionIds.includes(competitionId);
}

function renderTeam(team, score = null) {
  return `
    <span class="fixture-team">
      <span class="team-crest">${teamLogo(team)}</span>
      <strong>${escapeHtml(team?.shortName || team?.name || "TBA")}</strong>
      ${score !== null && !isScoreHidden() ? `<b>${escapeHtml(score)}</b>` : ""}
    </span>
  `;
}

function selectedCompetition() {
  return competitionById(state.selectedCompetitionId);
}

function fixturesForWindow() {
  const now = new Date();
  const today = dateKey(now);
  const tomorrow = dateKey(addDays(now, 1));
  const weekEnd = addDays(now, 7);
  return state.fixtures.filter((event) => {
    const competition = eventCompetition(event);
    if (state.region !== "All" && competition.region !== state.region) return false;
    const eventKey = dateKey(event.date);
    if (state.dateWindow === "today") return eventKey === today;
    if (state.dateWindow === "tomorrow") return eventKey === tomorrow;
    return new Date(event.date) >= addDays(now, -1) && new Date(event.date) <= weekEnd;
  });
}

function groupFixtures(fixtures) {
  return fixtures.reduce((groups, event) => {
    const key = dateKey(event.date);
    if (!groups[key]) groups[key] = [];
    groups[key].push(event);
    return groups;
  }, {});
}

function renderFixtureRow(event, compact = false) {
  const competition = eventCompetition(event);
  const followed = isFollowed(competition.id);
  const score = scoreForEvent(event);
  const actionUrl = event.statusKind === "complete" ? competition.highlightsUrl : competition.watchUrl;
  const actionLabel = event.statusKind === "complete" ? "Highlights" : "Watch";
  return `
    <article class="fixture-row ${compact ? "is-compact" : ""} status-${event.statusKind} ${
      state.selectedEventId === event.id ? "is-selected" : ""
    }" data-event-id="${escapeHtml(event.id)}" data-competition-id="${escapeHtml(competition.id)}" tabindex="0">
      <button class="fixture-star ${followed ? "is-followed" : ""}" type="button" data-follow-competition="${escapeHtml(
        competition.id
      )}" aria-pressed="${followed}" title="${followed ? "Unfollow" : "Follow"} ${escapeHtml(competition.name)}">
        ${icon("star", 16)}
      </button>
      <div class="fixture-competition">
        ${competitionBadge(competition)}
        <span><strong>${escapeHtml(competition.shortName)}</strong><small>${escapeHtml(event.stage || competition.type)}</small></span>
      </div>
      <div class="fixture-matchup">
        ${renderTeam(event.home, event.statusKind === "scheduled" ? null : event.homeScore)}
        <span class="fixture-versus">${score ? escapeHtml(score) : "vs"}</span>
        ${renderTeam(event.away, event.statusKind === "scheduled" ? null : event.awayScore)}
      </div>
      <div class="fixture-time">
        <strong>${escapeHtml(formatTime(event.date))}</strong>
        <span>${escapeHtml(event.statusKind === "scheduled" ? "Scheduled" : event.statusText)}</span>
      </div>
      <span class="fixture-importance">${escapeHtml(eventImportance(event))}</span>
      <div class="fixture-actions">
        <a href="${escapeHtml(actionUrl || competition.officialUrl)}" target="_blank" rel="noreferrer">
          ${event.statusKind === "complete" ? icon("youtube", 15) : icon("external", 15)} ${escapeHtml(actionLabel)}
        </a>
      </div>
    </article>
  `;
}

function renderLoadingRows() {
  return Array.from(
    { length: 6 },
    (_, index) => `<div class="fixture-skeleton" style="--delay:${index * 70}ms"></div>`
  ).join("");
}

function renderCompetitionRail() {
  const groups = ["Australia", "Europe", "Americas", "Asia"];
  return `
    <aside class="competition-rail" aria-label="Competition directory">
      <div class="rail-primary">
        <button type="button" data-region="All" class="${state.region === "All" ? "is-active" : ""}">
          ${icon("star")} My football
        </button>
        <button type="button" data-region="All" class="${state.region === "All" ? "is-active" : ""}">
          ${icon("trophy")} Competitions
        </button>
      </div>
      ${groups
        .map(
          (region) => `
            <section class="rail-group">
              <h2>${escapeHtml(region)}</h2>
              ${COMPETITIONS.filter((competition) => competition.region === region)
                .map(
                  (competition) => `
                    <button
                      type="button"
                      class="rail-competition ${state.selectedCompetitionId === competition.id ? "is-selected" : ""}"
                      data-select-competition="${escapeHtml(competition.id)}"
                    >
                      ${competitionBadge(competition, "is-small")}
                      <span>${escapeHtml(competition.shortName)}</span>
                      ${isFollowed(competition.id) ? `<b>${icon("star", 13)}</b>` : ""}
                    </button>
                  `
                )
                .join("")}
            </section>
          `
        )
        .join("")}
    </aside>
  `;
}

function renderStandings(competition) {
  if (state.standingsLoadingId === competition.id) {
    return `<div class="standing-empty">Loading the current table...</div>`;
  }
  const rows = state.standings[competition.id] || [];
  const playedRows = rows.filter((row) => row.played > 0 || row.points > 0);
  if (!playedRows.length) {
    return `<div class="standing-empty">The ${escapeHtml(competition.season)} table will populate once matches begin.</div>`;
  }
  return `
    <div class="mini-standings">
      <div class="standing-head"><span>Team</span><b>P</b><b>Pts</b></div>
      ${playedRows
        .slice(0, 6)
        .map(
          (row) => `
            <div class="standing-row">
              <span><em>${row.rank}</em>${row.logo ? `<img src="${escapeHtml(row.logo)}" alt="" />` : ""}${escapeHtml(
                row.team
              )}</span>
              <b>${row.played}</b>
              <strong>${row.points}</strong>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function renderCompetitionContext() {
  const competition = selectedCompetition();
  const followed = isFollowed(competition.id);
  const nextEvent = state.fixtures.find(
    (event) => event.competitionId === competition.id && new Date(event.date) >= new Date()
  );
  return `
    <aside class="competition-context" style="--context-accent:${competition.accent}">
      <header>
        ${competitionBadge(competition)}
        <div><span>${escapeHtml(competition.region)} - ${escapeHtml(competition.season)}</span><h2>${escapeHtml(
          competition.name
        )}</h2></div>
        <button type="button" class="context-star ${followed ? "is-followed" : ""}" data-follow-competition="${escapeHtml(
          competition.id
        )}" aria-pressed="${followed}" title="Follow competition">${icon("star")}</button>
      </header>
      ${renderStandings(competition)}
      <section>
        <h3>How it works</h3>
        <p>${escapeHtml(competition.format)}</p>
      </section>
      <section class="cricket-translation">
        <h3>Cricket translation</h3>
        <p>${escapeHtml(competition.cricket)}</p>
      </section>
      <section>
        <h3>Watch in Australia</h3>
        <a class="watch-provider" href="${escapeHtml(competition.watchUrl)}" target="_blank" rel="noreferrer">
          <span>${competition.verifiedWatch ? icon("check") : icon("external")}</span>
          <strong>${escapeHtml(competition.watchName)}</strong>
          ${icon("external", 15)}
        </a>
        <p>${escapeHtml(competition.watchNote)}</p>
      </section>
      ${
        nextEvent
          ? `<section class="next-fixture"><h3>Next fixture</h3><strong>${escapeHtml(
              `${nextEvent.home.shortName} vs ${nextEvent.away.shortName}`
            )}</strong><span>${escapeHtml(formatDateTime(nextEvent.date))}</span></section>`
          : `<section class="next-fixture"><h3>Season calendar</h3><strong>${escapeHtml(
              competition.calendar
            )}</strong><a href="${escapeHtml(competition.officialUrl)}" target="_blank" rel="noreferrer">Full schedule ${icon(
              "external",
              14
            )}</a></section>`
      }
      <button class="follow-primary ${followed ? "is-followed" : ""}" type="button" data-follow-competition="${escapeHtml(
        competition.id
      )}" aria-pressed="${followed}">
        ${icon("star")} ${followed ? "Following competition" : "Follow competition"}
      </button>
    </aside>
  `;
}

function renderCompetitionTimeline() {
  return `
    <section class="competition-timeline" aria-labelledby="competition-timeline-heading">
      <div><h2 id="competition-timeline-heading">How 2026 fits together</h2><p>One calendar year contains parts of several football seasons.</p></div>
      <div class="timeline-track">
        <span class="timeline-europe"><b>2025/26</b><small>European season ends in May</small></span>
        <span class="timeline-world"><b>Jun-Jul 2026</b><small>World Cup break</small></span>
        <span class="timeline-next"><b>2026/27</b><small>European season starts in August</small></span>
        <span class="timeline-calendar"><b>2026</b><small>MLS, Brazil and cups use the calendar year</small></span>
      </div>
    </section>
  `;
}

function renderLeagueDashboard() {
  const visible = fixturesForWindow();
  const groups = groupFixtures(visible);
  const selectedLabel = state.region === "All" ? "All competitions" : state.region;
  return `
    <div class="league-layout">
      ${renderCompetitionRail()}
      <main class="league-main">
        <header class="league-heading">
          <div><h1>Club Football</h1><p>2025/26 | 2026 | 2026/27</p></div>
          <div class="league-status">
            <span>${state.lastUpdated ? `Updated ${escapeHtml(formatTime(state.lastUpdated))}` : "Loading current fixtures"}</span>
            ${state.calendarMessage ? `<strong class="calendar-confirmation">${escapeHtml(state.calendarMessage)}</strong>` : ""}
            <button type="button" data-refresh title="Refresh fixtures" ${state.refreshing ? "disabled" : ""}>${icon(
              "refresh"
            )}</button>
            <button type="button" data-calendar title="Download visible fixtures">${icon("calendar")}</button>
          </div>
        </header>
        <div class="league-filters">
          <div class="date-tabs" role="group" aria-label="Date range">
            ${[
              ["today", "Today"],
              ["tomorrow", "Tomorrow"],
              ["week", "This week"]
            ]
              .map(
                ([id, label]) => `<button type="button" class="${state.dateWindow === id ? "is-active" : ""}" data-date-window="${id}">${label}</button>`
              )
              .join("")}
          </div>
          <div class="region-tabs" role="group" aria-label="Region">
            ${REGIONS.map(
              (region) => `<button type="button" class="${state.region === region ? "is-active" : ""}" data-region="${region}">${region}</button>`
            ).join("")}
          </div>
        </div>
        <div class="fixture-list" aria-label="${escapeHtml(selectedLabel)} fixtures">
          ${
            state.loading
              ? renderLoadingRows()
              : visible.length
                ? Object.values(groups)
                    .map(
                      (events) => `
                        <section class="fixture-day">
                          <h2>${escapeHtml(formatDayHeading(events[0].date))}<span>${events.length}</span></h2>
                          ${events.map((event) => renderFixtureRow(event)).join("")}
                        </section>
                      `
                    )
                    .join("")
                : `<div class="fixture-empty">
                    ${icon("calendar", 28)}
                    <h2>No matches in this window</h2>
                    <p>Try This week or another region. Full-season links remain available in the competition panel.</p>
                  </div>`
          }
        </div>
        ${state.error ? `<p class="feed-notice">${escapeHtml(state.error)}</p>` : ""}
        ${renderCompetitionTimeline()}
      </main>
      ${renderCompetitionContext()}
    </div>
  `;
}

function worldCupSummary() {
  const fixtures = state.worldCupFixtures;
  const live = fixtures.find((event) => event.statusKind === "live");
  const next = live || fixtures.find((event) => event.statusKind === "scheduled" && new Date(event.date) >= new Date());
  const completed = fixtures.filter((event) => event.statusKind === "complete").length;
  return { fixtures, next, completed, progress: fixtures.length ? Math.round((completed / fixtures.length) * 100) : 0 };
}

function currentFootballEvents() {
  const now = new Date();
  const today = dateKey(now);
  const tomorrow = dateKey(addDays(now, 1));
  const combined = uniqueFixtures([...state.worldCupFixtures, ...state.fixtures]);
  const immediate = combined.filter((event) => [today, tomorrow].includes(dateKey(event.date)));
  if (immediate.length) return immediate.slice(0, 6);
  return combined.filter((event) => new Date(event.date) >= now).slice(0, 6);
}

function renderPortalEvent(event) {
  const competition = eventCompetition(event);
  const score = scoreForEvent(event);
  const homeScore = event.statusKind === "scheduled" ? null : event.homeScore;
  const awayScore = event.statusKind === "scheduled" ? null : event.awayScore;
  return `
    <a class="portal-match status-${event.statusKind}" href="${escapeHtml(
      event.competitionId === "world-cup" ? "./?view=world-cup" : "./?view=leagues"
    )}">
      <span class="portal-match-top"><b>${escapeHtml(event.statusKind === "live" ? event.statusText : competition.shortName)}</b><em>${escapeHtml(
        formatTime(event.date)
      )}</em></span>
      ${renderTeam(event.home, homeScore)}
      ${renderTeam(event.away, awayScore)}
      <small>${escapeHtml(score || eventImportance(event))}</small>
    </a>
  `;
}

function renderWorldCupPortalCard(summary) {
  const next = summary.next;
  const homeScore = next?.statusKind === "scheduled" ? null : next?.homeScore;
  const awayScore = next?.statusKind === "scheduled" ? null : next?.awayScore;
  return `
    <a class="portal-destination world-cup-destination" href="./?view=world-cup">
      <div class="destination-visual world-cup-visual">
        ${icon("trophy", 52)}
        <div class="mini-bracket" aria-hidden="true"><span></span><span></span><b></b><span></span><span></span></div>
      </div>
      <div class="destination-content">
        <span>National teams - knockout tournament</span>
        <h2>World Cup 2026</h2>
        <p>${next ? `${escapeHtml(next.stage)} - ${escapeHtml(formatDateTime(next.date))}` : "Live bracket, results and match paths"}</p>
        ${
          next
            ? `<div class="destination-match">${renderTeam(next.home, homeScore)}<em>${escapeHtml(
                scoreForEvent(next) || "vs"
              )}</em>${renderTeam(next.away, awayScore)}</div>`
            : ""
        }
        <div class="destination-progress"><span style="width:${summary.progress}%"></span></div>
        <strong class="destination-action">Open live bracket ${icon("arrow")}</strong>
      </div>
    </a>
  `;
}

function renderClubPortalCard() {
  const featured = COMPETITIONS.filter((competition) =>
    ["premier-league", "a-league-men", "champions-league", "mls", "laliga"].includes(competition.id)
  );
  return `
    <a class="portal-destination club-destination" href="./?view=leagues">
      <div class="destination-visual club-visual">
        ${featured.map((competition) => competitionBadge(competition)).join("")}
      </div>
      <div class="destination-content">
        <span>Clubs - leagues, cups and continental football</span>
        <h2>Club Football</h2>
        <p>Follow the competitions that continue after the World Cup.</p>
        <div class="club-preview">
          ${featured
            .map(
              (competition) => `
                <span>${competitionBadge(competition, "is-small")}<strong>${escapeHtml(
                  competition.shortName
                )}</strong><small>${escapeHtml(competition.calendar)}</small></span>
              `
            )
            .join("")}
        </div>
        <strong class="destination-action">Explore leagues ${icon("arrow")}</strong>
      </div>
    </a>
  `;
}

function renderFootballMap() {
  const lanes = [
    ["National teams", "World Cup, Asian Cup, Euros", "Like ICC tournaments: players represent countries."],
    ["Domestic leagues", "Premier League, A-League, LaLiga", "Clubs earn points across a season; most European leagues have no finals."],
    ["Domestic cups", "FA Cup, Australia Cup", "Knockout competitions played alongside the league season."],
    ["Continental clubs", "Champions League, Libertadores, AFC", "The best domestic clubs qualify for a second competition."]
  ];
  return `
    <section class="football-map" aria-labelledby="football-map-heading">
      <header><h2 id="football-map-heading">The football map</h2><p>Four competition types explain almost everything.</p></header>
      <div>
        ${lanes
          .map(
            ([title, examples, description], index) => `
              <article><span>${index + 1}</span><h3>${title}</h3><strong>${examples}</strong><p>${description}</p></article>
            `
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderHome() {
  const summary = worldCupSummary();
  const events = currentFootballEvents();
  return `
    <main class="portal-shell">
      <header class="portal-heading"><h1>Choose what to follow</h1><p>One place for national-team tournaments and the club game.</p></header>
      <section class="portal-destinations" aria-label="Football destinations">
        ${renderWorldCupPortalCard(summary)}
        ${renderClubPortalCard()}
      </section>
      <section class="today-rail" aria-labelledby="today-rail-heading">
        <header><div><h2 id="today-rail-heading">Today in football</h2><p>Live and next matches shown in ${escapeHtml(
          timeZoneLabel()
        )}.</p></div><a href="./?view=leagues">View all matches ${icon("arrow", 15)}</a></header>
        <div class="portal-match-list">
          ${state.loading ? renderLoadingRows() : events.length ? events.map(renderPortalEvent).join("") : '<p class="portal-empty">No immediate fixtures are published yet.</p>'}
        </div>
      </section>
      ${renderFootballMap()}
      <footer class="portal-footer">
        <span>${icon("radio")} Live scores refresh every 60 seconds.</span>
        <span>Viewing links are for Australian services and official competition pages.</span>
      </footer>
    </main>
  `;
}

function render() {
  app.innerHTML = state.view === "leagues" ? renderLeagueDashboard() : renderHome();
}

function toggleCompetitionFollow(id) {
  state.followedCompetitionIds = isFollowed(id)
    ? state.followedCompetitionIds.filter((competitionId) => competitionId !== id)
    : [...state.followedCompetitionIds, id];
  savePortalPreferences();
  render();
}

function downloadCalendar() {
  const followed = state.fixtures.filter((event) => isFollowed(event.competitionId));
  const fixtures = followed.length ? followed : fixturesForWindow();
  if (!fixtures.length) return;
  const calendarName = followed.length ? "My Football 2026" : "Football 2026 Fixtures";
  const blob = new Blob([buildFootballIcs(fixtures, calendarName)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = followed.length ? "my-football-2026.ics" : "football-2026-fixtures.ics";
  state.calendarMessage = `${fixtures.length} fixtures exported`;
  render();
  window.setTimeout(() => {
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 0);
  window.setTimeout(() => {
    state.calendarMessage = "";
    render();
  }, 15000);
}

function handleInteraction(event) {
  const follow = event.target.closest("[data-follow-competition]");
  if (follow) {
    event.preventDefault();
    event.stopPropagation();
    toggleCompetitionFollow(follow.dataset.followCompetition);
    return;
  }
  const competition = event.target.closest("[data-select-competition]");
  if (competition) {
    state.selectedCompetitionId = competition.dataset.selectCompetition;
    savePortalPreferences();
    render();
    loadStandings(state.selectedCompetitionId);
    return;
  }
  const region = event.target.closest("[data-region]");
  if (region) {
    state.region = region.dataset.region;
    render();
    return;
  }
  const windowButton = event.target.closest("[data-date-window]");
  if (windowButton) {
    state.dateWindow = windowButton.dataset.dateWindow;
    render();
    return;
  }
  if (event.target.closest("[data-refresh]")) {
    loadFixtures();
    return;
  }
  if (event.target.closest("[data-calendar]")) {
    downloadCalendar();
    return;
  }
  const row = event.target.closest("[data-event-id]");
  if (row && !event.target.closest("a,button")) {
    state.selectedEventId = row.dataset.eventId;
    state.selectedCompetitionId = row.dataset.competitionId;
    savePortalPreferences();
    render();
    loadStandings(state.selectedCompetitionId);
  }
}

export function initPortal(view) {
  state.view = view;
  loadPortalPreferences();
  render();
  app.addEventListener("click", handleInteraction);
  app.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const row = event.target.closest("[data-event-id]");
    if (!row) return;
    event.preventDefault();
    row.click();
  });
  window.addEventListener("football-preferences-changed", render);
  loadFixtures();
  state.refreshTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") loadFixtures({ quiet: true });
  }, refreshIntervalMs);
}
