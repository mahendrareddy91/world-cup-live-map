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
  selectedId: "",
  filter: "all",
  query: "",
  tour: true,
  refreshing: false,
  message: ""
};

let tourTimer = null;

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
      '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="m10 9 5 3-5 3Z"/>'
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

function formatDate(value, options = {}) {
  if (!value) return "";
  const formatted = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    ...options
  }).format(new Date(value));
  return `${formatted} AEST`;
}

function formatShortDate(value) {
  if (!value) return "";
  const formatted = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
  return `${formatted} AEST`;
}

function matchTitle(match) {
  if (!match) return "No match selected";
  const names = match.competitors.map((team) => team.shortName || team.name);
  return names.length === 2 ? `${names[0]} vs ${names[1]}` : match.name;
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
      title: `Official FIFA highlights: ${verified.title}`,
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

function pushUnique(list, match) {
  if (match && !list.some((item) => item.id === match.id)) list.push(match);
}

function orderStageByNextStage(currentMatches, nextMatches, feederStage) {
  const ordered = [];

  for (const nextMatch of nextMatches) {
    const refs = parseFeederRefs(nextMatch, feederStage);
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
  const score = team.score !== "" ? `<strong>${escapeHtml(team.score)}</strong>` : "<strong class=\"score-empty\">-</strong>";
  return `
    <div class="team-line ${team.winner ? "is-winner" : ""}" style="--team-color:${escapeHtml(team.color || "#0f172a")}">
      <span class="team-logo">${renderLogo(team)}</span>
      <span class="team-name">${escapeHtml(team.shortName || team.name)}</span>
      ${match.statusKind === "scheduled" ? "" : score}
    </div>
  `;
}

function statusLabel(match) {
  if (match.statusKind === "live") return match.clock ? `Live ${match.clock}` : "Live";
  if (match.completed) return match.statusText || "Full Time";
  return formatDate(match.date);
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
        <span>${escapeHtml(stage.short)}-${index + 1}</span>
      </div>
      <div class="match-teams">
        ${match.competitors.map((team) => renderTeamLine(team, match)).join("")}
      </div>
      <div class="match-meta">
        <span>${icon("clock")}${escapeHtml(formatShortDate(match.date))}</span>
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
          <span>Download ICS</span>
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
                <strong>${match.statusKind === "scheduled" ? "-" : escapeHtml(team.score)}</strong>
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

function renderSelectedPanel() {
  const match = getSelectedMatch();
  if (!match) return "";
  const sourceLink = match.summaryUrl || state.data.source.bracketUrl;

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
          <span>AEST time</span>
          <strong>${escapeHtml(formatShortDate(match.date))}</strong>
        </div>
        <div>
          <span>Winner</span>
          <strong>${escapeHtml(match.winnerName || "Not decided")}</strong>
        </div>
      </div>
      <a class="source-link" href="${escapeHtml(sourceLink)}" target="_blank" rel="noreferrer">
        ${icon("external")} Match source
      </a>
      ${renderHighlightLink(match, "detail")}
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
  if (match.statusKind === "scheduled") return "Upcoming";
  return match.competitors.map((team) => `${team.abbreviation} ${team.score || "-"}`).join(" - ");
}

function renderHighlightRow(match) {
  const verified = Boolean(findOfficialHighlight(match));
  return `
    <div class="highlight-row ${verified ? "has-video" : ""}">
      <span class="stage-chip">${escapeHtml(match.stageLabel)}</span>
      <strong>${escapeHtml(matchTitle(match))}</strong>
      <span>${escapeHtml(scoreSummary(match))}</span>
      <span>${escapeHtml(formatShortDate(match.date))}</span>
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
      ${renderFocusStrip()}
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

function buildIcsCalendar() {
  const generatedAt = icsDate(new Date());
  const events = state.data.matches
    .filter((match) => match.date)
    .map((match) => {
      const start = new Date(match.date);
      const end = new Date(start.getTime() + calendarDurationMinutes(match) * 60 * 1000);
      const teams = match.competitors.map((team) => team.name).join(" vs ");
      const score =
        match.statusKind === "scheduled"
          ? "Score not decided"
          : match.competitors.map((team) => `${team.abbreviation} ${team.score}`).join(", ");
      const location = [match.venue, match.city, match.country].filter(Boolean).join(", ");
      const description = [
        match.stageLabel,
        statusLabel(match),
        score,
        "Times in the app are displayed as AEST.",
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
    "X-WR-CALNAME:World Cup Live Map",
    "X-WR-TIMEZONE:Australia/Sydney",
    events,
    "END:VCALENDAR"
  ].join("\r\n");
}

function downloadCalendar() {
  const ics = buildIcsCalendar();
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "world-cup-live-map-aest.ics";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  state.message = "Calendar downloaded as an ICS file with AEST-labelled match details.";
  render();
}

async function refreshLiveData() {
  state.refreshing = true;
  state.message = "Refreshing from ESPN now.";
  render();

  try {
    const response = await fetch(`/api/world-cup?ts=${Date.now()}`);
    if (!response.ok) throw new Error(`Refresh failed with ${response.status}`);
    const data = await response.json();
    state.data = data;
    state.selectedId = data.meta.focusMatchId || data.matches[0]?.id || "";
    state.message = "Live data refreshed from ESPN.";
  } catch (error) {
    state.message = `Live refresh unavailable. Showing seeded data. ${error.message}`;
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
    const [response, highlightsResponse] = await Promise.all([
      fetch(new URL("./data/worldCupData.json", import.meta.url), { cache: "no-store" }),
      fetch(new URL("./data/youtubeHighlights.json", import.meta.url), { cache: "no-store" }).catch(() => null)
    ]);
    if (!response.ok) throw new Error(`Seed data failed with ${response.status}`);
    state.data = await response.json();
    state.highlights = highlightsResponse?.ok ? await highlightsResponse.json() : { highlights: [] };
    state.selectedId = state.data.meta.focusMatchId || state.data.matches[0]?.id || "";
    render();
    toggleTour(true);
  } catch (error) {
    renderError(error.message);
  }
}

init();
