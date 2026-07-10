import { readFile } from "node:fs/promises";
import { AUSTRALIA_CUP_FIXTURES, COMPETITIONS } from "../src/football-catalog.js";
import { buildFootballIcs } from "../src/football-calendar.js";

const [html, js, css, main, portal, portalCss, data, highlights, timelines] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("src/app.js", "utf8"),
  readFile("src/styles.css", "utf8"),
  readFile("src/main.js", "utf8"),
  readFile("src/portal.js", "utf8"),
  readFile("src/portal.css", "utf8"),
  readFile("src/data/worldCupData.json", "utf8"),
  readFile("src/data/youtubeHighlights.json", "utf8"),
  readFile("src/data/matchTimelines.json", "utf8")
]);

const parsed = JSON.parse(data);
const parsedHighlights = JSON.parse(highlights);
const parsedTimelines = JSON.parse(timelines);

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

const roundOf16 = parsed.matches.filter((match) => match.stage === "round-of-16");
const quarterfinals = parsed.matches.filter((match) => match.stage === "quarterfinals");
const mixedQuarterfinals = quarterfinals.filter(
  (match) =>
    match.competitors.some((team) => team.placeholder) &&
    match.competitors.some((team) => !team.placeholder)
);
const quarterfinalFeederRefs = quarterfinals.map((match) => feederRefsForNextMatch(match, roundOf16, "round-of-16"));
const mixedQuarterfinalRefs = mixedQuarterfinals.map((match) => feederRefsForNextMatch(match, roundOf16, "round-of-16"));
const clubCalendar = buildFootballIcs(
  AUSTRALIA_CUP_FIXTURES.slice(0, 1),
  "Football 2026 Test",
  new Date("2026-07-10T00:00:00Z")
);

const checks = [
  ["index references shared app entry", html.includes("/src/main.js")],
  ["shared entry routes home, world cup, and leagues", main.includes('"world-cup"') && main.includes('"leagues"')],
  ["portal renders home and league dashboard", portal.includes("renderHome") && portal.includes("renderLeagueDashboard")],
  ["portal includes official Australian watch links", portal.includes("Watch in Australia")],
  ["portal includes followed competition calendar", portal.includes("downloadCalendar")],
  ["club calendar emits a valid event", clubCalendar.includes("BEGIN:VEVENT") && clubCalendar.includes("APIA Leichhardt FC vs Peninsula Power FC")],
  ["portal includes live refresh", portal.includes("refreshIntervalMs")],
  ["league catalog covers major regions", new Set(COMPETITIONS.map((item) => item.region)).size === 4],
  [
    "league catalog entries include format and viewing guidance",
    COMPETITIONS.every(
      (item) => item.format && item.cricket && item.watchName && item.watchUrl && item.officialUrl && item.calendar
    )
  ],
  [
    "live league slugs are unique",
    new Set(COMPETITIONS.filter((item) => item.espnSlug).map((item) => item.espnSlug)).size ===
      COMPETITIONS.filter((item) => item.espnSlug).length
  ],
  ["league catalog includes current Australia Cup fixtures", AUSTRALIA_CUP_FIXTURES.length === 16],
  ["portal styles include mobile layout", portalCss.includes("@media (max-width: 700px)")],
  ["app renders bracket", js.includes("renderBracket")],
  ["app orders bracket by feeder slots", js.includes("buildBracketOrder")],
  ["app resolves mixed real-plus-placeholder feeders", js.includes("feederRefsForNextMatch")],
  ["app labels cards by tournament slot", js.includes("bracketSlotLabel")],
  ["app renders official highlights", js.includes("renderHighlightLink")],
  ["app includes spoiler-free mode", js.includes("spoilerFree")],
  ["app includes followed-team calendar", js.includes("calendar-followed")],
  ["app includes auto refresh alerts", js.includes("scheduleAutoRefresh")],
  ["app includes timeline panel", js.includes("renderTimelinePanel")],
  ["app includes today and tomorrow schedule", js.includes("renderTodayTomorrowSchedule")],
  ["app includes PNG export", js.includes("exportBracketPng")],
  ["app includes timezone switcher", js.includes("data-time-mode")],
  ["app refresh falls back to public ESPN APIs", js.includes("fetchLiveWorldCupData") && js.includes("SCOREBOARD_URL")],
  ["styles include responsive query", css.includes("@media")],
  ["seed data includes matches", Array.isArray(parsed.matches) && parsed.matches.length > 0],
  ["seed data includes groups", Array.isArray(parsed.groups) && parsed.groups.length === 12],
  [
    "quarterfinals resolve two round-of-16 feeder slots",
    quarterfinalFeederRefs.every((refs) => refs.length === 2)
  ],
  [
    "mixed quarterfinals keep real and placeholder feeder slots",
    mixedQuarterfinalRefs.every((refs) => refs.length === 2)
  ],
  [
    "official FIFA highlights data exists",
    Array.isArray(parsedHighlights.highlights) && parsedHighlights.highlights.length > 0
  ],
  ["match timeline data exists", Object.keys(parsedTimelines.timelines || {}).length > 0]
];

const failed = checks.filter(([, ok]) => !ok);
if (failed.length) {
  for (const [name] of failed) console.error(`FAIL ${name}`);
  process.exit(1);
}

for (const [name] of checks) console.log(`PASS ${name}`);
