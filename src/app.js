import { normalizeWorldCupData } from "../scripts/worldcup-data.mjs";

const app = document.querySelector("#app");

const GRID = {
  colWidth: 230,
  colGap: 32,
  rowHeight: 164,
  rowGap: 18,
  headerHeight: 50,
  columns: 5,
  rows: 16
};

const FIFA_HIGHLIGHTS_PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLBRLtDhTHh5o";
const FIFA_CHANNEL_URL = "https://www.youtube.com/@fifa";
const SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates=20260611-20260720&limit=200";
const STANDINGS_URL = "https://site.api.espn.com/apis/v2/sports/soccer/fifa.world/standings";
const PREF_KEY = "worldCupLiveMapPrefs";
const AUTO_REFRESH_MS = 60000;

const TEAM_ALIASES = {
  BIH: ["Bosnia-Herzegovina", "Bosnia and Herzegovina"],
  CPV: ["Cape Verde", "Cabo Verde"],
  CIV: ["Ivory Coast", "Cote d'Ivoire", "Cote d Ivoire"],
  CUW: ["Curacao"],
  KOR: ["South Korea", "Korea Republic"],
  RSA: ["South Africa"],
  TUR: ["Turkiye", "Turkey"],
  USA: ["USA", "United States", "United States of America"]
};

const TIME_MODES = [
  { id: "aest", label: "AEST" },
  { id: "local", label: "Local" },
  { id: "venue", label: "Venue" }
];

const VENUE_TIME_ZONES = {
  Arlington: "America/Chicago",
  Atlanta: "America/New_York",
  Dallas: "America/Chicago",
  "East Rutherford": "America/New_York",
  Foxborough: "America/New_York",
  Guadalupe: "America/Monterrey",
  Houston: "America/Chicago",
  Inglewood: "America/Los_Angeles",
  "Kansas City": "America/Chicago",
  "Los Angeles": "America/Los_Angeles",
  "Mexico City": "America/Mexico_City",
  "Miami Gardens": "America/New_York",
  Philadelphia: "America/New_York",
  Seattle: "America/Los_Angeles",
  Toronto: "America/Toronto",
  Vancouver: "America/Vancouver"
};

const TIME_ZONE_LABELS = {
  "America/Chicago": "CT",
  "America/Los_Angeles": "PT",
  "America/Mexico_City": "CDT",
  "America/Monterrey": "CDT",
  "America/New_York": "ET",
  "America/Toronto": "ET",
  "America/Vancouver": "PT",
  "Australia/Sydney": "AEST"
};

GRID.width = GRID.columns * GRID.colWidth + (GRID.columns - 1) * GRID.colGap;
GRID.height = GRID.rows * GRID.rowHeight + (GRID.rows - 1) * GRID.rowGap;

const STAGE_COLUMNS = [
  { slug: "round-of-32", label: "Round of 32", short: "R32", col: 1, span: 1 },
  { slug: "round-of-16", label: "Round of 16", short: "R16", col: 2, span: 2 },
  { slug: "quarterfinals", label: "Quarterfinals", short: "QF", col: 3, span: 4 },
  { slug: "semifinals", label: "Semifinals", short: "SF", col: 4, span: 8 },
  { slug: "final", label: "Final", short: "Final", col: 5, span: 16 }
];

const FILTERS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "scheduled", label: "Upcoming" },
  { id: "complete", label: "Completed" }
];

const state = {
  data: null,
  highlights: null,
  timelines: null,
  timelineCache: {},
  timelineLoadingId: "",
  selectedId: "",
  filter: "all",
  query: "",
  tour: true,
  spoilerFree: false,
  timeMode: "aest",
  followedTeams: [],
  followPickerOpen: false,
  autoRefresh: false,
  refreshing: false,
  alert: "",
  lastLiveSignature: "",
  message: ""
};

let tourTimer = null;
let autoRefreshTimer = null;

function icon(name) {
  const attrs =
    'viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const paths = {
    refresh:
      '<path d="M21 12a9 9 0 0 1-15.3 6.4"/><path d="M3 12A9 9 0 0 1 18.3 5.6"/><path d="M3 17v4h4"/><path d="M21 7V3h-4"/>',
    play: '<path d="m8 5 11 7-11 7Z"/>',
    pause: '<path d="M10 4v16"/><path d="M14 4v16"/>',
    trophy:
      '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M5 5H3v2a4 4 0 0 0 4 4"/><path d="M19 5h2v2a4 4 0 0 1-4 4"/>',
    radio:
      '<path d="M4.9 19.1a10 10 0 0 1 14.2 0"/><path d="M7.8 16.2a6 6 0 0 1 8.4 0"/><path d="M10.6 13.4a2 2 0 0 1 2.8 0"/><path d="M12 20h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    external: '<path d="M15 3h6v6"/><path d="m10 14 11-11"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar:
      '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/>',
    youtube:
      '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="m10 9 5 3-5 3Z"/>',
    eyeOff:
      '<path d="m2 2 20 20"/><path d="M10.6 10.6A2 2 0 0 0 13.4 13.4"/><path d="M17.9 17.9A10.7 10.7 0 0 1 12 20C7 20 3.3 16.8 2 12c.5-1.8 1.5-3.4 2.8-4.7"/><path d="M9.9 4.2A11.1 11.1 0 0 1 12 4c5 0 8.7 3.2 10 8a11.5 11.5 0 0 1-2 3.8"/>',
    bell:
      '<path d="M10 21h4"/><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13.8 13.8 0 0 1 0 18"/><path d="M12 3a13.8 13.8 0 0 0 0 18"/>'
  };
  return `<svg ${attrs}>${paths[name] || ""}</svg>`;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
    state.spoilerFree = Boolean(saved.spoilerFree);
    state.timeMode = TIME_MODES.some((mode) => mode.id === saved.timeMode) ? saved.timeMode : "aest";
    state.followedTeams = Array.isArray(saved.followedTeams) ? saved.followedTeams.map(String) : [];
    state.autoRefresh = Boolean(saved.autoRefresh);
  } catch {
    state.spoilerFree = false;
  }
}

function savePreferences() {
  localStorage.setItem(
    PREF_KEY,
    JSON.stringify({
      spoilerFree: state.spoilerFree,
      timeMode: state.timeMode,
      followedTeams: state.followedTeams,
      autoRefresh: state.autoRefresh
    })
  );
}

function venueTimeZone(match) {
  if (!match) return "Australia/Sydney";
  const city = Object.keys(VENUE_TIME_ZONES).find((name) => match.city?.includes(name) || match.venue?.includes(name));
  if (city) return VENUE_TIME_ZONES[city];
  if (match.country === "Canada") return "America/Toronto";
  if (match.country === "Mexico") return "America/Mexico_City";
  if (match.country === "USA") return "America/New_York";
  return "Australia/Sydney";
}

function activeTimeZone(match) {
  if (state.timeMode === "local") return Intl.DateTimeFormat().resolvedOptions().timeZone || "Australia/Sydney";
  if (state.timeMode === "venue") return venueTimeZone(match);
  return "Australia/Sydney";
}

function timeZoneLabel(match) {
  const zone = activeTimeZone(match);
  if (TIME_ZONE_LABELS[zone]) return TIME_ZONE_LABELS[zone];
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: zone,
    timeZoneName: "short",
    hour: "numeric"
  }).formatToParts(new Date());
  return parts.find((part) => part.type === "timeZoneName")?.value || "Local";
}

function timeModeLabel(match) {
  return state.timeMode === "venue" ? "Venue time" : `${timeZoneLabel(match)} time`;
}

function formatDate(value, options = {}, match = null) {
  if (!value) return "";
  const formatted = new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(match),
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    ...options
  }).format(new Date(value));
  return `${formatted} ${timeZoneLabel(match)}`;
}

function formatShortDate(value, match = null) {
  if (!value) return "";
  const formatted = new Intl.DateTimeFormat("en-AU", {
    timeZone: activeTimeZone(match),
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
  return `${formatted} ${timeZoneLabel(match)}`;
}

function addDays(value, days) {
  return new Date(new Date(value).getTime() + days * 24 * 60 * 60 * 1000);
}

function dateKeyForZone(value, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(value));
  const dayParts = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${dayParts.year}-${dayParts.month}-${dayParts.day}`;
}

function scheduleWindowLabel() {
  if (state.timeMode === "venue") return "Venue dates";
  return `${timeZoneLabel()} window`;
}

function matchTitle(match) {
  if (!match) return "No match selected";
  const names = match.competitors.map((team) => team.shortName || team.name);
  return names.length === 2 ? `${names[0]} vs ${names[1]}` : match.name;
}

function shouldHideScores(match) {
  return state.spoilerFree && match?.statusKind !== "scheduled";
}

function displayScore(team, match) {
  if (shouldHideScores(match)) return "Hidden";
  if (match?.statusKind === "scheduled") return "-";
  return team.score !== "" ? String(team.score) : "-";
}

function displayWinner(match) {
  if (shouldHideScores(match)) return "Hidden";
  return match.winnerName || "Not decided";
}

function normalizeForSearch(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .toLowerCase();
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function teamNameOptions(team) {
  const aliases = TEAM_ALIASES[team.abbreviation] || [];
  return uniqueValues([team.name, team.shortName, team.abbreviation, ...aliases]).map(normalizeForSearch);
}

function highlightIncludesTeam(highlight, team) {
  const title = normalizeForSearch(highlight.title);
  return teamNameOptions(team).some((option) => option && title.includes(option));
}

function findOfficialHighlight(match) {
  if (!match?.completed || !Array.isArray(state.highlights?.highlights)) return null;
  if (match.competitors.some((team) => team.placeholder)) return null;
  return (
    state.highlights.highlights.find((highlight) =>
      match.competitors.every((team) => highlightIncludesTeam(highlight, team))
    ) || null
  );
}

function officialHighlightQuery(match) {
  const teams = match?.competitors
    ?.filter((team) => !team.placeholder)
    .map((team) => team.shortName || team.name)
    .join(" ");
  return `${teams || match?.name || "World Cup"} highlights FIFA World Cup 2026`;
}

function getHighlightLink(match) {
  const verified = findOfficialHighlight(match);
  if (verified) {
    return {
      url: verified.url,
      label: "Highlights",
      title: state.spoilerFree ? "Official FIFA highlights" : `Official FIFA highlights: ${verified.title}`,
      verified: true
    };
  }

  return {
    url: `${FIFA_CHANNEL_URL}/search?query=${encodeURIComponent(officialHighlightQuery(match))}`,
    label: "Find highlights",
    title: "Search the official FIFA YouTube channel for this match",
    verified: false
  };
}

function renderHighlightLink(match, context = "card") {
  const highlight = getHighlightLink(match);
  const verifiedText = highlight.verified ? "Official FIFA video" : "Official FIFA search";
  return `
    <a
      class="highlight-link ${highlight.verified ? "is-verified" : ""} ${context === "detail" ? "detail-highlight" : ""}"
      href="${escapeHtml(highlight.url)}"
      target="_blank"
      rel="noreferrer"
      title="${escapeHtml(highlight.title)}"
      data-highlight-link
    >
      ${icon("youtube")}
      <span>${escapeHtml(context === "detail" ? verifiedText : highlight.label)}</span>
    </a>
  `;
}

function teamSearchText(match) {
  return `${match.name} ${match.stageLabel} ${match.venue} ${match.competitors
    .map((team) => `${team.name} ${team.abbreviation}`)
    .join(" ")}`.toLowerCase();
}

function matchIsDimmed(match) {
  if (state.filter !== "all" && match.statusKind !== state.filter) return true;
  if (state.query.trim() && !teamSearchText(match).includes(state.query.trim().toLowerCase())) return true;
  return false;
}

function getAllTeams() {
  const teams = new Map();
  state.data.groups.forEach((group) => {
    group.teams.forEach((team) => teams.set(team.id, team));
  });
  state.data.matches.forEach((match) => {
    match.competitors
      .filter((team) => !team.placeholder)
      .forEach((team) => {
        if (!teams.has(team.id)) teams.set(team.id, team);
      });
  });
  return [...teams.values()].sort((a, b) => (a.shortName || a.name).localeCompare(b.shortName || b.name));
}

function isFollowingTeam(team) {
  return state.followedTeams.includes(String(team.id));
}

function matchHasFollowedTeam(match) {
  return match.competitors.some((team) => isFollowingTeam(team));
}

function followedMatches() {
  return state.data.matches.filter(matchHasFollowedTeam);
}

function sameTeam(teamA = {}, teamB = {}) {
  if (!teamA || !teamB) return false;
  if (teamA.id && teamB.id && teamA.id === teamB.id) return true;
  const optionsA = teamNameOptions(teamA);
  const optionsB = teamNameOptions(teamB);
  return optionsA.some((option) => optionsB.includes(option));
}

function matchWinnerMatchesTeam(match, team) {
  if (!match || !team || team.placeholder) return false;
  if (match.winnerId && team.id && match.winnerId === team.id) return true;
  const winner = match.competitors.find((competitor) => competitor.winner);
  return winner ? sameTeam(winner, team) : false;
}

function matchContainsTeam(match, team) {
  if (!match || !team || team.placeholder) return false;
  return match.competitors.some((competitor) => sameTeam(competitor, team));
}

function feederIndexForTeam(currentMatches, team) {
  const winnerIndex = currentMatches.findIndex((candidate) => matchWinnerMatchesTeam(candidate, team));
  if (winnerIndex >= 0) return winnerIndex;

  const containingMatches = currentMatches.filter((candidate) => matchContainsTeam(candidate, team));
  return containingMatches.length === 1 ? currentMatches.findIndex((candidate) => candidate.id === containingMatches[0].id) : -1;
}

function parseFeederRefs(match, feederStage) {
  const text = [
    match.name,
    match.shortName,
    ...match.competitors.flatMap((team) => [team.name, team.shortName, team.abbreviation])
  ].join(" ");
  const refs = new Set();
  const patterns =
    feederStage === "round-of-16"
      ? [/RD16\s*W(\d+)/gi, /Round of 16\s+(\d+)\s+Winner/gi]
      : feederStage === "quarterfinals"
        ? [/QF\s*W(\d+)/gi, /QFW(\d+)/gi, /Quarterfinal\s+(\d+)\s+Winner/gi]
        : feederStage === "semifinals"
          ? [/SF\s*W(\d+)/gi, /SFW(\d+)/gi, /Semifinal\s+(\d+)\s+Winner/gi]
          : [];

  for (const pattern of patterns) {
    for (const ref of text.matchAll(pattern)) refs.add(Number(ref[1]));
  }

  return [...refs].sort((a, b) => a - b);
}

function feederRefsForNextMatch(nextMatch, currentMatches, feederStage) {
  const refs = new Set(parseFeederRefs(nextMatch, feederStage));

  nextMatch.competitors
    .filter((team) => !team.placeholder)
    .forEach((team) => {
      const feederIndex = feederIndexForTeam(currentMatches, team);
      if (feederIndex >= 0) refs.add(feederIndex + 1);
    });

  return [...refs].filter((ref) => ref >= 1 && ref <= currentMatches.length).sort((a, b) => a - b);
}

function pushUnique(list, match) {
  if (match && !list.some((item) => item.id === match.id)) list.push(match);
}

function orderStageByNextStage(currentMatches, nextMatches, feederStage) {
  const ordered = [];

  for (const nextMatch of nextMatches) {
    const refs = feederRefsForNextMatch(nextMatch, currentMatches, feederStage);
    if (refs.length) {
      refs.forEach((ref) => pushUnique(ordered, currentMatches[ref - 1]));
      continue;
    }

    const feeders = currentMatches.filter((candidate) =>
      nextMatch.competitors.some((team) => matchWinnerMatchesTeam(candidate, team))
    );
    feeders.forEach((match) => pushUnique(ordered, match));
  }

  currentMatches.forEach((match) => pushUnique(ordered, match));
  return ordered;
}

function orderRoundOf32ByRoundOf16(roundOf32Matches, roundOf16Matches) {
  const ordered = [];

  for (const roundOf16 of roundOf16Matches) {
    for (const team of roundOf16.competitors.filter((competitor) => !competitor.placeholder)) {
      const feeder =
        roundOf32Matches.find(
          (candidate) =>
            !ordered.some((match) => match.id === candidate.id) && matchWinnerMatchesTeam(candidate, team)
        ) ||
        roundOf32Matches.find(
          (candidate) =>
            !ordered.some((match) => match.id === candidate.id) &&
            candidate.competitors.some((competitor) => sameTeam(competitor, team))
        );
      pushUnique(ordered, feeder);
    }
  }

  roundOf32Matches.forEach((match) => pushUnique(ordered, match));
  return ordered;
}

function buildBracketOrder() {
  const roundOf32 = state.data.matches.filter((match) => match.stage === "round-of-32");
  const roundOf16 = state.data.matches.filter((match) => match.stage === "round-of-16");
  const quarterfinals = state.data.matches.filter((match) => match.stage === "quarterfinals");
  const semifinals = state.data.matches.filter((match) => match.stage === "semifinals");
  const final = state.data.matches.filter((match) => match.stage === "final");

  const orderedSemifinals = final.length
    ? orderStageByNextStage(semifinals, final, "semifinals")
    : semifinals;
  const orderedQuarterfinals = orderedSemifinals.length
    ? orderStageByNextStage(quarterfinals, orderedSemifinals, "quarterfinals")
    : quarterfinals;
  const orderedRoundOf16 = orderedQuarterfinals.length
    ? orderStageByNextStage(roundOf16, orderedQuarterfinals, "round-of-16")
    : roundOf16;

  return {
    "round-of-32": orderRoundOf32ByRoundOf16(roundOf32, orderedRoundOf16),
    "round-of-16": orderedRoundOf16,
    quarterfinals: orderedQuarterfinals,
    semifinals: orderedSemifinals,
    final
  };
}

function getSelectedMatch() {
  if (!state.data) return null;
  return (
    state.data.matches.find((match) => match.id === state.selectedId) ||
    state.data.matches.find((match) => match.id === state.data.meta.focusMatchId) ||
    state.data.matches.find((match) => match.statusKind === "live") ||
    state.data.matches[0]
  );
}

function getStageMatches(slug) {
  if (slug === "group-stage" || slug === "3rd-place-match") {
    return state.data.matches.filter((match) => match.stage === slug);
  }
  return buildBracketOrder()[slug] || state.data.matches.filter((match) => match.stage === slug);
}

function rowStartFor(index, span) {
  return index * span + 1;
}

function bracketSlotLabel(match, index, stage) {
  if (!state.data || !stage.short) return `${stage.short}-${index + 1}`;
  const stageMatches = state.data.matches.filter((candidate) => candidate.stage === stage.slug);
  const slot = stageMatches.findIndex((candidate) => candidate.id === match.id);
  if (stageMatches.length <= 1) return stage.short;
  return `${stage.short}-${slot >= 0 ? slot + 1 : index + 1}`;
}

function yCenter(index, span) {
  const start = rowStartFor(index, span);
  const top = (start - 1) * (GRID.rowHeight + GRID.rowGap);
  const height = span * GRID.rowHeight + (span - 1) * GRID.rowGap;
  return top + height / 2;
}

function xLeft(col) {
  return (col - 1) * (GRID.colWidth + GRID.colGap);
}

function xRight(col) {
  return xLeft(col) + GRID.colWidth;
}

function renderConnectors() {
  const connectorPairs = [
    { fromCol: 1, toCol: 2, fromSpan: 1, toSpan: 2, count: 8 },
    { fromCol: 2, toCol: 3, fromSpan: 2, toSpan: 4, count: 4 },
    { fromCol: 3, toCol: 4, fromSpan: 4, toSpan: 8, count: 2 },
    { fromCol: 4, toCol: 5, fromSpan: 8, toSpan: 16, count: 1 }
  ];

  const paths = connectorPairs
    .flatMap((pair) =>
      Array.from({ length: pair.count }, (_, i) => {
        const fromA = yCenter(i * 2, pair.fromSpan);
        const fromB = yCenter(i * 2 + 1, pair.fromSpan);
        const to = yCenter(i, pair.toSpan);
        const startX = xRight(pair.fromCol) + 8;
        const endX = xLeft(pair.toCol) - 8;
        const elbowX = startX + (endX - startX) * 0.5;
        const className = pair.fromCol <= 2 ? "connector connector-hot" : "connector";
        return [
          `<path class="${className}" d="M ${startX} ${fromA} C ${elbowX} ${fromA}, ${elbowX} ${to}, ${endX} ${to}" />`,
          `<path class="${className}" d="M ${startX} ${fromB} C ${elbowX} ${fromB}, ${elbowX} ${to}, ${endX} ${to}" />`
        ].join("");
      })
    )
    .join("");

  return `
    <svg class="connector-field" viewBox="0 0 ${GRID.width} ${GRID.height}" preserveAspectRatio="none">
      ${paths}
    </svg>
  `;
}

function renderLogo(team) {
  if (team.logo) {
    return `<img src="${escapeHtml(team.logo)}" alt="" loading="lazy" />`;
  }
  return `<span>${escapeHtml(team.abbreviation || team.name.slice(0, 3))}</span>`;
}

function renderTeamLine(team, match) {
  const hidden = shouldHideScores(match);
  const score =
    match.statusKind === "scheduled"
      ? ""
      : `<strong class="${hidden ? "score-hidden" : team.score === "" ? "score-empty" : ""}">${escapeHtml(displayScore(team, match))}</strong>`;
  return `
    <div class="team-line ${team.winner && !hidden ? "is-winner" : ""}" style="--team-color:${escapeHtml(team.color || "#0f172a")}">
      <span class="team-logo">${renderLogo(team)}</span>
      <span class="team-name">${escapeHtml(team.shortName || team.name)}</span>
      ${score}
    </div>
  `;
}

function statusLabel(match) {
  if (match.statusKind === "live") return match.clock ? `Live ${match.clock}` : "Live";
  if (match.completed) return shouldHideScores(match) ? "Result hidden" : match.statusText || "Full Time";
  return formatDate(match.date, {}, match);
}

function renderMatchCard(match, index, stage) {
  const selected = state.selectedId === match.id;
  const classes = [
    "match-card",
    `status-${match.statusKind}`,
    selected ? "is-selected" : "",
    matchIsDimmed(match) ? "is-dimmed" : ""
  ]
    .filter(Boolean)
    .join(" ");
  const gridRow = `${rowStartFor(index, stage.span) + 1} / span ${stage.span}`;
  const venue = match.city || match.venue;

  return `
    <article
      class="${classes}"
      data-match-id="${escapeHtml(match.id)}"
      style="grid-column:${stage.col}; grid-row:${gridRow};"
      tabindex="0"
      aria-label="${escapeHtml(matchTitle(match))}"
    >
      <div class="match-topline">
        <span class="status-pill">${escapeHtml(statusLabel(match))}</span>
        <span>${escapeHtml(bracketSlotLabel(match, index, stage))}</span>
      </div>
      <div class="match-teams">
        ${match.competitors.map((team) => renderTeamLine(team, match)).join("")}
      </div>
      <div class="match-meta">
        <span>${icon("clock")}${escapeHtml(formatShortDate(match.date, match))}</span>
        ${venue ? `<span>${icon("mapPin")}${escapeHtml(venue)}</span>` : ""}
      </div>
      <div class="match-actions">
        ${renderHighlightLink(match)}
      </div>
    </article>
  `;
}

function renderBracket() {
  const headers = STAGE_COLUMNS.map(
    (stage) => `
      <div class="stage-header" style="grid-column:${stage.col}; grid-row:1;">
        <span>${escapeHtml(stage.label)}</span>
        <strong>${getStageMatches(stage.slug).length}</strong>
      </div>
    `
  ).join("");

  const matchCards = STAGE_COLUMNS.map((stage) =>
    getStageMatches(stage.slug)
      .map((match, index) => renderMatchCard(match, index, stage))
      .join("")
  ).join("");

  const thirdPlace = state.data.matches.find((match) => match.stage === "3rd-place-match");
  const thirdPlaceCard = thirdPlace
    ? `
      <article
        class="match-card third-place ${state.selectedId === thirdPlace.id ? "is-selected" : ""} ${matchIsDimmed(thirdPlace) ? "is-dimmed" : ""}"
        data-match-id="${escapeHtml(thirdPlace.id)}"
        style="grid-column:5; grid-row:14 / span 3;"
        tabindex="0"
        aria-label="${escapeHtml(matchTitle(thirdPlace))}"
      >
        <div class="match-topline">
          <span class="status-pill">${escapeHtml(statusLabel(thirdPlace))}</span>
          <span>3rd</span>
        </div>
        <div class="match-teams">
          ${thirdPlace.competitors.map((team) => renderTeamLine(team, thirdPlace)).join("")}
        </div>
        <div class="match-actions">
          ${renderHighlightLink(thirdPlace)}
        </div>
      </article>
    `
    : "";

  return `
    <div class="bracket-scroll" style="--grid-width:${GRID.width}px; --grid-height:${GRID.height}px; --row-height:${GRID.rowHeight}px; --row-gap:${GRID.rowGap}px;">
      ${renderConnectors()}
      <div class="bracket-grid">
        ${headers}
        ${matchCards}
        ${thirdPlaceCard}
      </div>
    </div>
  `;
}

function renderGroupCard(group) {
  const advanced = group.teams.filter((team) => team.status === "advanced").length;
  return `
    <article class="group-card">
      <header>
        <h3>${escapeHtml(group.name)}</h3>
        <span>${advanced} advanced</span>
      </header>
      <div class="group-table" role="table" aria-label="${escapeHtml(group.name)} standings">
        <div class="group-row group-head" role="row">
          <span>Team</span><span>Pts</span><span>GD</span>
        </div>
        ${group.teams
          .map(
            (team) => `
              <div class="group-row status-${team.status}" role="row">
                <span>
                  <strong>${team.rank}</strong>
                  <span class="mini-logo">${renderLogo(team)}</span>
                  ${escapeHtml(team.abbreviation)}
                </span>
                <span>${team.points}</span>
                <span>${escapeHtml(team.goalDifference)}</span>
              </div>
            `
          )
          .join("")}
      </div>
    </article>
  `;
}

function renderGroups() {
  return `
    <section class="groups-pane" aria-labelledby="groups-heading">
      <div class="pane-heading">
        <div>
          <span>Groups</span>
          <h2 id="groups-heading">12 launch pads</h2>
        </div>
        <strong>${state.data.groups.length}</strong>
      </div>
      <div class="legend">
        <span><i class="legend-dot advanced"></i>Advanced</span>
        <span><i class="legend-dot best-third"></i>Best third</span>
        <span><i class="legend-dot eliminated"></i>Eliminated</span>
      </div>
      <div class="groups-grid">
        ${state.data.groups.map(renderGroupCard).join("")}
      </div>
    </section>
  `;
}

function renderMetric(label, value, tone = "") {
  return `
    <div class="metric ${tone}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `;
}

function renderHeader() {
  const { meta } = state.data;
  const progress = meta.totalMatches
    ? Math.round((meta.completedMatches / meta.totalMatches) * 100)
    : 0;
  const fetched = state.data.fetchedAt ? formatShortDate(state.data.fetchedAt) : "Not refreshed";

  return `
    <header class="app-header">
      <div class="brand-lockup">
        <div class="brand-mark">${icon("trophy")}</div>
        <div>
          <h1>World Cup Live Map</h1>
          <p>${escapeHtml(meta.competition)} - ${escapeHtml(meta.currentStage || "Tournament map")}</p>
        </div>
      </div>
      <div class="header-tools">
        <div class="last-refresh">
          <span>Last refreshed</span>
          <strong>${escapeHtml(fetched)}</strong>
        </div>
        <button class="tool-button" type="button" data-action="tour" title="Toggle animated tour" aria-pressed="${state.tour}">
          ${state.tour ? icon("pause") : icon("play")}
          <span>${state.tour ? "Tour on" : "Tour off"}</span>
        </button>
        <button class="tool-button" type="button" data-action="calendar" title="Download fixture calendar">
          ${icon("calendar")}
          <span>All ICS</span>
        </button>
        <button class="tool-button" type="button" data-action="refresh" title="Refresh live data" ${state.refreshing ? "disabled" : ""}>
          ${icon("refresh")}
          <span>${state.refreshing ? "Refreshing" : "Refresh"}</span>
        </button>
      </div>
      <div class="progress-rail" aria-label="Tournament completion">
        <span style="width:${progress}%"></span>
      </div>
    </header>
  `;
}

function renderFocusStrip() {
  const match = getSelectedMatch();
  const liveCount = state.data.meta.liveMatches;
  const selectedStage = match?.stageLabel || "";
  const focusLabel =
    match?.statusKind === "live" && liveCount
      ? `${liveCount} live now`
      : match?.statusKind === "complete"
        ? "Result locked"
        : selectedStage;

  return `
    <section class="focus-strip status-${match?.statusKind || "scheduled"}">
      <div class="focus-main">
        <span>${escapeHtml(focusLabel)}</span>
        <h2>${escapeHtml(matchTitle(match))}</h2>
        <p>${escapeHtml(match?.venue || "Venue TBA")} ${match?.city ? `- ${escapeHtml(match.city)}` : ""}</p>
      </div>
      <div class="focus-score">
        ${match?.competitors
          .map(
            (team) => `
              <div>
                <span>${escapeHtml(team.abbreviation)}</span>
                <strong class="${shouldHideScores(match) ? "score-hidden" : ""}">${escapeHtml(displayScore(team, match))}</strong>
              </div>
            `
          )
          .join("")}
      </div>
      <div class="focus-status">
        <span>${match?.statusKind === "live" ? icon("radio") : icon("clock")}</span>
        <strong>${escapeHtml(statusLabel(match))}</strong>
      </div>
    </section>
  `;
}

function todayTomorrowSchedule(baseDate = new Date()) {
  const buckets = [
    { id: "today", label: "Today", matches: [] },
    { id: "tomorrow", label: "Tomorrow", matches: [] }
  ];

  state.data.matches.forEach((match) => {
    if (!match.date) return;
    const zone = activeTimeZone(match);
    const matchKey = dateKeyForZone(match.date, zone);
    const todayKey = dateKeyForZone(baseDate, zone);
    const tomorrowKey = dateKeyForZone(addDays(baseDate, 1), zone);

    if (matchKey === todayKey) buckets[0].matches.push(match);
    if (matchKey === tomorrowKey) buckets[1].matches.push(match);
  });

  buckets.forEach((bucket) => {
    bucket.matches.sort((a, b) => new Date(a.date) - new Date(b.date));
  });

  return buckets;
}

function scheduleScore(match) {
  if (match.statusKind === "scheduled") return "Kickoff set";
  if (shouldHideScores(match)) return "Score hidden";
  return match.competitors.map((team) => `${team.abbreviation} ${displayScore(team, match)}`).join(" - ");
}

function renderTodayTomorrowMatch(match) {
  const selected = state.selectedId === match.id;
  const venue = [match.city, match.country].filter(Boolean).join(", ");
  return `
    <article
      class="schedule-match status-${match.statusKind} ${selected ? "is-selected" : ""}"
      data-match-id="${escapeHtml(match.id)}"
      tabindex="0"
      aria-label="${escapeHtml(matchTitle(match))}"
    >
      <div class="schedule-match-main">
        <span>${escapeHtml(match.stageLabel)}</span>
        <strong>${escapeHtml(matchTitle(match))}</strong>
      </div>
      <div class="schedule-match-meta">
        <span>${icon("clock")}${escapeHtml(formatShortDate(match.date, match))}</span>
        ${venue ? `<span>${icon("mapPin")}${escapeHtml(venue)}</span>` : ""}
      </div>
      <b>${escapeHtml(scheduleScore(match))}</b>
    </article>
  `;
}

function renderTodayTomorrowSchedule() {
  const buckets = todayTomorrowSchedule();
  const total = buckets.reduce((sum, bucket) => sum + bucket.matches.length, 0);
  return `
    <section class="today-window" aria-labelledby="today-window-heading">
      <div class="today-window-head">
        <div>
          <span>${escapeHtml(scheduleWindowLabel())}</span>
          <h3 id="today-window-heading">Today & tomorrow</h3>
        </div>
        <strong>${total}</strong>
      </div>
      <div class="today-window-grid">
        ${buckets
          .map(
            (bucket) => `
              <section class="day-column" aria-label="${escapeHtml(bucket.label)} matches">
                <header>
                  <span>${escapeHtml(bucket.label)}</span>
                  <strong>${bucket.matches.length}</strong>
                </header>
                <div class="day-match-list">
                  ${
                    bucket.matches.length
                      ? bucket.matches.map(renderTodayTomorrowMatch).join("")
                      : `<p class="empty-day">No matches</p>`
                  }
                </div>
              </section>
            `
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderAlertBanner() {
  const text =
    state.alert ||
    (state.autoRefresh
      ? `Auto-refresh checks live matches every ${Math.round(AUTO_REFRESH_MS / 1000)} seconds.`
      : "");
  if (!text) return "";
  return `
    <div class="live-alert ${state.autoRefresh ? "is-on" : ""}">
      ${icon("bell")}
      <span>${escapeHtml(text)}</span>
    </div>
  `;
}

function renderFeatureControls() {
  const followedCount = state.followedTeams.length;
  return `
    <section class="feature-controls" aria-label="Viewer controls">
      <div class="control-cluster">
        <button class="tool-button ${state.spoilerFree ? "is-active" : ""}" type="button" data-action="spoilers" aria-pressed="${state.spoilerFree}">
          ${icon("eyeOff")}
          <span>${state.spoilerFree ? "Spoilers hidden" : "Hide scores"}</span>
        </button>
        <button class="tool-button ${state.autoRefresh ? "is-active" : ""}" type="button" data-action="auto-refresh" aria-pressed="${state.autoRefresh}">
          ${icon("bell")}
          <span>${state.autoRefresh ? "Auto on" : "Auto refresh"}</span>
        </button>
        <button class="tool-button" type="button" data-action="export-png" title="Export the bracket as PNG">
          ${icon("image")}
          <span>PNG</span>
        </button>
        <button class="tool-button" type="button" data-action="calendar-followed" title="Download calendar for followed teams">
          ${icon("download")}
          <span>Followed ICS</span>
        </button>
      </div>
      <div class="timezone-control" role="group" aria-label="Timezone">
        <span>${icon("globe")} Time</span>
        ${TIME_MODES.map(
          (mode) => `
            <button type="button" class="${state.timeMode === mode.id ? "is-active" : ""}" data-time-mode="${mode.id}">
              ${escapeHtml(mode.label)}
            </button>
          `
        ).join("")}
      </div>
      <details class="follow-teams" ${state.followPickerOpen ? "open" : ""}>
        <summary>${icon("users")} Follow teams <strong>${followedCount}</strong></summary>
        <div class="team-follow-grid">
          ${getAllTeams()
            .map(
              (team) => `
                <button
                  type="button"
                  class="${isFollowingTeam(team) ? "is-following" : ""}"
                  data-follow-team-id="${escapeHtml(team.id)}"
                  aria-pressed="${isFollowingTeam(team)}"
                >
                  <span class="mini-logo">${renderLogo(team)}</span>
                  ${escapeHtml(team.abbreviation)}
                </button>
              `
            )
            .join("")}
        </div>
      </details>
    </section>
  `;
}

function renderControls() {
  return `
    <div class="map-controls">
      <div class="filter-set" role="group" aria-label="Match filter">
        ${FILTERS.map(
          (filter) => `
            <button type="button" class="${state.filter === filter.id ? "is-active" : ""}" data-filter="${filter.id}">
              ${escapeHtml(filter.label)}
            </button>
          `
        ).join("")}
      </div>
      <label class="search-box">
        ${icon("search")}
        <input type="search" placeholder="Find a team or venue" value="${escapeHtml(state.query)}" data-search />
      </label>
    </div>
  `;
}

function timelineForMatch(match) {
  if (!match) return null;
  return state.timelineCache[match.id] || state.timelines?.timelines?.[match.id] || null;
}

function timelineIcon(kind) {
  const labels = {
    goal: "G",
    penalty: "P",
    "yellow-card": "Y",
    "red-card": "R",
    substitution: "S",
    period: "T",
    event: "i"
  };
  return labels[kind] || "i";
}

function renderTimelinePanel(match) {
  if (shouldHideScores(match)) {
    return `
      <div class="timeline-panel is-locked">
        <div class="timeline-head">
          <span>Timeline</span>
          <strong>Hidden</strong>
        </div>
        <p>Turn off spoiler-free mode to reveal goals, cards, penalties, and shootout notes.</p>
      </div>
    `;
  }

  const timeline = timelineForMatch(match);
  const loading = state.timelineLoadingId === match.id;
  const events = timeline?.events || [];

  return `
    <div class="timeline-panel">
      <div class="timeline-head">
        <span>Timeline</span>
        <strong>${loading ? "Loading" : events.length ? `${events.length} events` : "No feed yet"}</strong>
      </div>
      ${
        events.length
          ? `<div class="timeline-list">
              ${events
                .map(
                  (event) => `
                    <div class="timeline-event kind-${escapeHtml(event.kind)}">
                      <span class="event-minute">${escapeHtml(event.time || "-")}</span>
                      <span class="event-dot">${escapeHtml(timelineIcon(event.kind))}</span>
                      <div>
                        <strong>${escapeHtml(event.teamName || event.label)}</strong>
                        <p>${escapeHtml(event.text)}</p>
                      </div>
                    </div>
                  `
                )
                .join("")}
            </div>`
          : `<p>${loading ? "Fetching match events from ESPN." : "Goals, cards, penalties, and shootout notes will appear when the feed publishes them."}</p>`
      }
    </div>
  `;
}

function renderSelectedPanel() {
  const match = getSelectedMatch();
  if (!match) return "";
  const sourceLink = match.summaryUrl || state.data.source.bracketUrl;
  const followed = matchHasFollowedTeam(match);

  return `
    <section class="detail-panel">
      <div class="panel-title">
        <span>${escapeHtml(match.stageLabel)}</span>
        <h2>${escapeHtml(matchTitle(match))}</h2>
      </div>
      <div class="detail-grid">
        <div>
          <span>Status</span>
          <strong>${escapeHtml(statusLabel(match))}</strong>
        </div>
        <div>
          <span>Venue</span>
          <strong>${escapeHtml(match.venue || "TBA")}</strong>
        </div>
        <div>
          <span>${escapeHtml(timeModeLabel(match))}</span>
          <strong>${escapeHtml(formatShortDate(match.date, match))}</strong>
        </div>
        <div>
          <span>Winner</span>
          <strong>${escapeHtml(displayWinner(match))}</strong>
        </div>
      </div>
      <div class="detail-flags">
        <span class="${followed ? "is-followed" : ""}">${followed ? "Followed team match" : "Not in followed calendar"}</span>
        <span>${escapeHtml(timeModeLabel(match))}</span>
      </div>
      <a class="source-link" href="${escapeHtml(sourceLink)}" target="_blank" rel="noreferrer">
        ${icon("external")} Match source
      </a>
      ${renderHighlightLink(match, "detail")}
      ${renderTimelinePanel(match)}
    </section>
  `;
}

function renderThirdPlaceTable() {
  const rows = state.data.thirdPlaceTable || [];
  return `
    <section class="third-table">
      <div class="panel-title">
        <span>Third-place cutline</span>
        <h2>Eight moved through</h2>
      </div>
      <div class="third-rows">
        ${rows
          .map(
            (team, index) => `
              <div class="third-row ${index < 8 ? "safe" : "out"}">
                <span>${index + 1}</span>
                <strong>${escapeHtml(team.abbreviation)}</strong>
                <em>${escapeHtml(team.group.replace("Group ", ""))}</em>
                <b>${team.points} pts</b>
                <small>${escapeHtml(team.goalDifference)}</small>
              </div>
            `
          )
          .join("")}
      </div>
    </section>
  `;
}

function scoreSummary(match) {
  if (shouldHideScores(match)) return "Hidden";
  if (match.statusKind === "scheduled") return "Upcoming";
  return match.competitors.map((team) => `${team.abbreviation} ${displayScore(team, match)}`).join(" - ");
}

function renderHighlightRow(match) {
  const verified = Boolean(findOfficialHighlight(match));
  return `
    <div class="highlight-row ${verified ? "has-video" : ""}">
      <span class="stage-chip">${escapeHtml(match.stageLabel)}</span>
      <strong>${escapeHtml(matchTitle(match))}</strong>
      <span>${escapeHtml(scoreSummary(match))}</span>
      <span>${escapeHtml(formatShortDate(match.date, match))}</span>
      ${renderHighlightLink(match, "library")}
    </div>
  `;
}

function renderHighlightsPanel() {
  const verifiedCount = state.data.matches.filter((match) => findOfficialHighlight(match)).length;
  return `
    <section class="highlights-panel">
      <div class="panel-title">
        <span>Official FIFA YouTube</span>
        <h2>Every match video link</h2>
      </div>
      <div class="highlights-summary">
        ${renderMetric("Direct FIFA videos", String(verifiedCount), "good")}
        ${renderMetric("Official search fallbacks", String(state.data.matches.length - verifiedCount), "warn")}
        ${renderMetric("Total fixtures", String(state.data.matches.length))}
      </div>
      <div class="highlight-list">
        ${state.data.matches.map(renderHighlightRow).join("")}
      </div>
    </section>
  `;
}

function renderMap() {
  return `
    <section class="map-pane" aria-labelledby="map-heading">
      <div class="pane-heading map-title">
        <div>
          <span>Knockout Path</span>
          <h2 id="map-heading">From 32 to the final</h2>
        </div>
        <div class="path-legend">
          <span><i class="line-sample live"></i>Live pulse</span>
          <span><i class="line-sample route"></i>Route lines</span>
        </div>
      </div>
      ${renderAlertBanner()}
      ${renderFocusStrip()}
      ${renderTodayTomorrowSchedule()}
      ${renderFeatureControls()}
      ${renderControls()}
      ${renderBracket()}
    </section>
  `;
}

function renderFooter() {
  return `
    <footer class="app-footer">
      <span>${escapeHtml(state.message || "Data seed and live refresh use ESPN; format reference uses FIFA.")}</span>
      <a href="${escapeHtml(state.data.source.bracketUrl)}" target="_blank" rel="noreferrer">ESPN bracket</a>
      <a href="${escapeHtml(state.data.source.formatUrl)}" target="_blank" rel="noreferrer">FIFA format</a>
      <a href="${escapeHtml(FIFA_HIGHLIGHTS_PLAYLIST_URL)}" target="_blank" rel="noreferrer">FIFA highlights</a>
    </footer>
  `;
}

function renderLoading() {
  app.innerHTML = `
    <main class="loading-screen">
      <div class="brand-mark">${icon("trophy")}</div>
      <h1>World Cup Live Map</h1>
      <p>Loading the tournament flow.</p>
    </main>
  `;
}

function renderError(message) {
  app.innerHTML = `
    <main class="loading-screen">
      <div class="brand-mark danger">${icon("radio")}</div>
      <h1>Could not load the map</h1>
      <p>${escapeHtml(message)}</p>
    </main>
  `;
}

function render() {
  if (!state.data) {
    renderLoading();
    return;
  }

  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      <main class="dashboard">
        ${renderGroups()}
        ${renderMap()}
      </main>
      <section class="lower-panels">
        ${renderSelectedPanel()}
        ${renderThirdPlaceTable()}
      </section>
      ${renderHighlightsPanel()}
      ${renderFooter()}
    </div>
  `;
}

function setSelected(id) {
  state.selectedId = id;
  render();
  loadTimeline(id);
}

function tourMatches() {
  const candidates = state.data.matches.filter((match) => match.stage !== "group-stage");
  return candidates.length ? candidates : state.data.matches;
}

function toggleTour(force) {
  state.tour = typeof force === "boolean" ? force : !state.tour;
  if (tourTimer) clearInterval(tourTimer);
  tourTimer = null;

  if (state.tour) {
    tourTimer = setInterval(() => {
      if (!state.data) return;
      const matches = tourMatches();
      const index = Math.max(0, matches.findIndex((match) => match.id === state.selectedId));
      const next = matches[(index + 1) % matches.length];
      state.selectedId = next.id;
      render();
    }, 2800);
  }
}

function icsEscape(value = "") {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll(/\r?\n/g, "\\n");
}

function icsDate(value) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsFold(line) {
  const chunks = [];
  let rest = line;
  while (rest.length > 74) {
    chunks.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  chunks.push(rest);
  return chunks.join("\r\n");
}

function calendarDurationMinutes(match) {
  return match.stage === "group-stage" ? 120 : 180;
}

function buildIcsCalendar(matches = state.data.matches, calendarName = "World Cup Live Map") {
  const generatedAt = icsDate(new Date());
  const events = matches
    .filter((match) => match.date)
    .map((match) => {
      const start = new Date(match.date);
      const end = new Date(start.getTime() + calendarDurationMinutes(match) * 60 * 1000);
      const teams = match.competitors.map((team) => team.name).join(" vs ");
      const score =
        match.statusKind === "scheduled" || shouldHideScores(match)
          ? "Score not decided"
          : match.competitors.map((team) => `${team.abbreviation} ${displayScore(team, match)}`).join(", ");
      const location = [match.venue, match.city, match.country].filter(Boolean).join(", ");
      const description = [
        match.stageLabel,
        statusLabel(match),
        score,
        `Times in the app are currently displayed as ${timeModeLabel(match)}.`,
        match.summaryUrl || state.data.source.bracketUrl
      ]
        .filter(Boolean)
        .join("\n");

      return [
        "BEGIN:VEVENT",
        `UID:world-cup-live-map-${match.id}@local`,
        `DTSTAMP:${generatedAt}`,
        `DTSTART:${icsDate(start)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${icsEscape(`${teams || match.name} - ${match.stageLabel}`)}`,
        `DESCRIPTION:${icsEscape(description)}`,
        `LOCATION:${icsEscape(location)}`,
        "END:VEVENT"
      ]
        .map(icsFold)
        .join("\r\n");
    })
    .join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//World Cup Live Map//Fixtures//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(calendarName)}`,
    `X-WR-TIMEZONE:${state.timeMode === "venue" ? "Australia/Sydney" : activeTimeZone()}`,
    events,
    "END:VCALENDAR"
  ].join("\r\n");
}

function downloadCalendar(scope = "all") {
  const matches = scope === "followed" ? followedMatches() : state.data.matches;
  if (!matches.length) {
    state.message = "Pick at least one team before downloading a followed-team calendar.";
    render();
    return;
  }

  const title = scope === "followed" ? "World Cup Followed Teams" : "World Cup Live Map";
  const ics = buildIcsCalendar(matches, title);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = scope === "followed" ? "world-cup-followed-teams.ics" : "world-cup-live-map.ics";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  state.message =
    scope === "followed"
      ? `Calendar downloaded for ${state.followedTeams.length} followed team${state.followedTeams.length === 1 ? "" : "s"}.`
      : "Calendar downloaded as an ICS file.";
  render();
}

function liveSignature(data = state.data) {
  return data.matches
    .filter((match) => match.statusKind === "live")
    .map((match) => `${match.id}:${match.clock}:${match.competitors.map((team) => team.score).join("-")}`)
    .join("|");
}

function liveAlertFrom(previous, next) {
  const previousLive = liveSignature(previous);
  const nextLive = liveSignature(next);
  if (previousLive !== nextLive && nextLive) {
    const live = next.matches.find((match) => match.statusKind === "live");
    return `Live update: ${matchTitle(live)} ${scoreSummary(live)} ${live.clock || ""}`.trim();
  }
  if (previous.meta?.completedMatches !== next.meta?.completedMatches) {
    return "Result update: a match has been completed.";
  }
  return `Checked ${formatShortDate(new Date())}`;
}

function scheduleAutoRefresh() {
  if (autoRefreshTimer) clearInterval(autoRefreshTimer);
  autoRefreshTimer = null;
  if (!state.autoRefresh) return;
  autoRefreshTimer = setInterval(() => refreshLiveData({ silent: true, auto: true }), AUTO_REFRESH_MS);
}

async function loadTimeline(matchId) {
  if (!matchId || state.timelineCache[matchId] || state.timelines?.timelines?.[matchId]) return;
  state.timelineLoadingId = matchId;
  render();

  try {
    const response = await fetch(`/api/match-summary?id=${encodeURIComponent(matchId)}&ts=${Date.now()}`);
    if (!response.ok) throw new Error(`Timeline failed with ${response.status}`);
    state.timelineCache[matchId] = await response.json();
  } catch (error) {
    state.timelineCache[matchId] = {
      id: matchId,
      events: [],
      error: error instanceof Error ? error.message : "Timeline unavailable"
    };
  } finally {
    state.timelineLoadingId = "";
    render();
  }
}

async function fetchLiveWorldCupData() {
  try {
    const response = await fetch(`/api/world-cup?ts=${Date.now()}`);
    if (!response.ok) throw new Error(`Local refresh failed with ${response.status}`);
    return response.json();
  } catch (localError) {
    const [scoreboardResponse, standingsResponse] = await Promise.all([
      fetch(`${SCOREBOARD_URL}&ts=${Date.now()}`),
      fetch(`${STANDINGS_URL}?ts=${Date.now()}`)
    ]);
    if (!scoreboardResponse.ok) throw new Error(`ESPN scoreboard failed with ${scoreboardResponse.status}`);
    if (!standingsResponse.ok) throw new Error(`ESPN standings failed with ${standingsResponse.status}`);
    const [scoreboard, standings] = await Promise.all([scoreboardResponse.json(), standingsResponse.json()]);
    return normalizeWorldCupData({ scoreboard, standings });
  }
}

function drawRoundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function exportBracketPng() {
  const margin = 34;
  const header = 92;
  const width = GRID.width + margin * 2;
  const height = GRID.height + header + margin * 2;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#111827";
  ctx.font = "800 28px Segoe UI, sans-serif";
  ctx.fillText("World Cup Live Map", margin, 46);
  ctx.font = "600 13px Segoe UI, sans-serif";
  ctx.fillStyle = "#64748b";
  ctx.fillText(`${state.data.meta.competition} - ${state.data.meta.currentStage || "Tournament map"}`, margin, 70);

  const topOffset = header + margin;
  ctx.strokeStyle = "rgba(211,154,47,0.55)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  [
    { fromCol: 1, toCol: 2, fromSpan: 1, toSpan: 2, count: 8 },
    { fromCol: 2, toCol: 3, fromSpan: 2, toSpan: 4, count: 4 },
    { fromCol: 3, toCol: 4, fromSpan: 4, toSpan: 8, count: 2 },
    { fromCol: 4, toCol: 5, fromSpan: 8, toSpan: 16, count: 1 }
  ].forEach((pair) => {
    Array.from({ length: pair.count }, (_, i) => {
      const ys = [yCenter(i * 2, pair.fromSpan), yCenter(i * 2 + 1, pair.fromSpan)];
      const to = yCenter(i, pair.toSpan);
      ys.forEach((from) => {
        const startX = margin + xRight(pair.fromCol) + 8;
        const endX = margin + xLeft(pair.toCol) - 8;
        const elbowX = startX + (endX - startX) * 0.5;
        ctx.beginPath();
        ctx.moveTo(startX, topOffset + from);
        ctx.bezierCurveTo(elbowX, topOffset + from, elbowX, topOffset + to, endX, topOffset + to);
        ctx.stroke();
      });
    });
  });
  ctx.setLineDash([]);

  STAGE_COLUMNS.forEach((stage) => {
    const x = margin + xLeft(stage.col);
    drawRoundRect(ctx, x, topOffset - 50, GRID.colWidth, 36, 8);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#d7dee8";
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.font = "800 13px Segoe UI, sans-serif";
    ctx.fillText(stage.label, x + 10, topOffset - 27);
    getStageMatches(stage.slug).forEach((match, index) => {
      const y = topOffset + (rowStartFor(index, stage.span) - 1) * (GRID.rowHeight + GRID.rowGap) + 12;
      const cardHeight = Math.min(138, stage.span * GRID.rowHeight + (stage.span - 1) * GRID.rowGap - 24);
      drawRoundRect(ctx, x, y, GRID.colWidth, cardHeight, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = match.statusKind === "live" ? "#d43f4a" : match.statusKind === "complete" ? "#0f9f8f" : "#d39a2f";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.fillText(statusLabel(match), x + 10, y + 22);
      ctx.fillStyle = "#111827";
      ctx.font = "700 14px Segoe UI, sans-serif";
      match.competitors.forEach((team, teamIndex) => {
        const lineY = y + 52 + teamIndex * 28;
        ctx.fillText(team.shortName || team.name, x + 14, lineY);
        ctx.textAlign = "right";
        ctx.fillText(displayScore(team, match), x + GRID.colWidth - 14, lineY);
        ctx.textAlign = "left";
      });
      ctx.fillStyle = "#64748b";
      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.fillText(formatShortDate(match.date, match), x + 10, y + cardHeight - 12);
    });
  });

  const anchor = document.createElement("a");
  anchor.href = canvas.toDataURL("image/png");
  anchor.download = "world-cup-bracket.png";
  anchor.click();
  state.message = "Bracket exported as a PNG.";
  render();
}

async function refreshLiveData(options = {}) {
  const previousData = state.data;
  state.refreshing = true;
  if (!options.silent) state.message = "Refreshing from ESPN now.";
  render();

  try {
    const data = await fetchLiveWorldCupData();
    const previousSelected = state.selectedId;
    state.data = data;
    state.selectedId = data.matches.some((match) => match.id === previousSelected)
      ? previousSelected
      : data.meta.focusMatchId || data.matches[0]?.id || "";
    state.alert = options.auto ? liveAlertFrom(previousData, data) : state.alert;
    state.message = options.silent ? state.message : "Live data refreshed from ESPN.";
    state.lastLiveSignature = liveSignature(data);
    loadTimeline(state.selectedId);
  } catch (error) {
    const text = `Live refresh unavailable. Showing seeded data. ${error.message}`;
    if (options.auto) state.alert = text;
    else state.message = text;
  } finally {
    state.refreshing = false;
    render();
  }
}

app.addEventListener("click", (event) => {
  if (event.target.closest("[data-highlight-link]")) return;

  const action = event.target.closest("[data-action]");
  if (action?.dataset.action === "refresh") {
    refreshLiveData();
    return;
  }
  if (action?.dataset.action === "tour") {
    toggleTour();
    render();
    return;
  }
  if (action?.dataset.action === "calendar") {
    downloadCalendar();
    return;
  }
  if (action?.dataset.action === "calendar-followed") {
    downloadCalendar("followed");
    return;
  }
  if (action?.dataset.action === "spoilers") {
    state.spoilerFree = !state.spoilerFree;
    state.message = state.spoilerFree ? "Spoiler-free mode is hiding scores and timeline details." : "Scores are visible again.";
    savePreferences();
    render();
    return;
  }
  if (action?.dataset.action === "auto-refresh") {
    state.autoRefresh = !state.autoRefresh;
    state.alert = state.autoRefresh
      ? `Auto-refresh checks live matches every ${Math.round(AUTO_REFRESH_MS / 1000)} seconds.`
      : "Auto-refresh paused.";
    savePreferences();
    scheduleAutoRefresh();
    render();
    if (state.autoRefresh) refreshLiveData({ silent: true, auto: true });
    return;
  }
  if (action?.dataset.action === "export-png") {
    exportBracketPng();
    return;
  }

  const timeMode = event.target.closest("[data-time-mode]");
  if (timeMode) {
    state.timeMode = timeMode.dataset.timeMode;
    state.message = `Times switched to ${TIME_MODES.find((mode) => mode.id === state.timeMode)?.label || "selected"} mode.`;
    savePreferences();
    render();
    return;
  }

  const teamFollow = event.target.closest("[data-follow-team-id]");
  if (teamFollow) {
    const id = String(teamFollow.dataset.followTeamId);
    state.followPickerOpen = true;
    state.followedTeams = state.followedTeams.includes(id)
      ? state.followedTeams.filter((teamId) => teamId !== id)
      : [...state.followedTeams, id];
    state.message = `${state.followedTeams.length} team${state.followedTeams.length === 1 ? "" : "s"} followed.`;
    savePreferences();
    render();
    return;
  }

  const filter = event.target.closest("[data-filter]");
  if (filter) {
    state.filter = filter.dataset.filter;
    render();
    return;
  }

  const matchCard = event.target.closest("[data-match-id]");
  if (matchCard) {
    setSelected(matchCard.dataset.matchId);
  }
});

app.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  if (event.target.closest("[data-highlight-link]")) return;

  const matchCard = event.target.closest("[data-match-id]");
  if (matchCard) {
    event.preventDefault();
    setSelected(matchCard.dataset.matchId);
  }
});

app.addEventListener("input", (event) => {
  if (!event.target.matches("[data-search]")) return;
  state.query = event.target.value;
  render();
  const input = app.querySelector("[data-search]");
  input?.focus();
});

async function init() {
  renderLoading();
  try {
    loadPreferences();
    const [response, highlightsResponse, timelinesResponse] = await Promise.all([
      fetch(new URL("./data/worldCupData.json", import.meta.url), { cache: "no-store" }),
      fetch(new URL("./data/youtubeHighlights.json", import.meta.url), { cache: "no-store" }).catch(() => null),
      fetch(new URL("./data/matchTimelines.json", import.meta.url), { cache: "no-store" }).catch(() => null)
    ]);
    if (!response.ok) throw new Error(`Seed data failed with ${response.status}`);
    state.data = await response.json();
    state.highlights = highlightsResponse?.ok ? await highlightsResponse.json() : { highlights: [] };
    state.timelines = timelinesResponse?.ok ? await timelinesResponse.json() : { timelines: {} };
    state.selectedId = state.data.meta.focusMatchId || state.data.matches[0]?.id || "";
    state.lastLiveSignature = liveSignature(state.data);
    render();
    toggleTour(true);
    scheduleAutoRefresh();
    loadTimeline(state.selectedId);
    refreshLiveData({ silent: true });
  } catch (error) {
    renderError(error.message);
  }
}

init();
