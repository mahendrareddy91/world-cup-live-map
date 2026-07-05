const SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?dates=20260611-20260720&limit=200";
const STANDINGS_URL =
  "https://site.api.espn.com/apis/v2/sports/soccer/fifa.world/standings";

const STAGE_LABELS = {
  "group-stage": "Group Stage",
  "round-of-32": "Round of 32",
  "round-of-16": "Round of 16",
  quarterfinals: "Quarterfinals",
  semifinals: "Semifinals",
  "3rd-place-match": "3rd Place",
  final: "Final"
};

const STAGE_ORDER = [
  "group-stage",
  "round-of-32",
  "round-of-16",
  "quarterfinals",
  "semifinals",
  "3rd-place-match",
  "final"
];

async function fetchJson(url, allowTlsFallback = true) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText} from ${url}`);
    }
    return response.json();
  } catch (error) {
    const reason = error?.cause?.code || error?.code || "";
    if (allowTlsFallback && reason === "SELF_SIGNED_CERT_IN_CHAIN") {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
      return fetchJson(url, false);
    }
    throw error;
  }
}

function statValue(entry, name, fallback = 0) {
  const stat = entry?.stats?.find((item) => item.name === name);
  return stat ? stat.value : fallback;
}

function statDisplay(entry, name, fallback = "") {
  const stat = entry?.stats?.find((item) => item.name === name);
  return stat ? stat.displayValue : fallback;
}

function logoFrom(team = {}) {
  if (team.logo) return team.logo;
  if (Array.isArray(team.logos) && team.logos[0]?.href) return team.logos[0].href;
  return "";
}

function colorFrom(team = {}, fallback = "0f172a") {
  const color = team.color || team.alternateColor || fallback;
  return color.startsWith("#") ? color : `#${color}`;
}

function normalizeGroups(standings) {
  return (standings.children || []).slice(0, 12).map((group) => {
    const teams = (group.standings?.entries || [])
      .map((entry) => {
        const rank = statValue(entry, "rank", entry.note?.rank || 99);
        const note = entry.note?.description || "";
        return {
          id: entry.team?.id || `${group.name}-${rank}`,
          name: entry.team?.displayName || entry.team?.name || "TBD",
          shortName: entry.team?.shortDisplayName || entry.team?.displayName || "TBD",
          abbreviation: entry.team?.abbreviation || "TBD",
          logo: logoFrom(entry.team),
          rank,
          note,
          status:
            note.includes("Advance") || note.includes("Best 8")
              ? "advanced"
              : note.includes("Eliminated")
                ? "eliminated"
                : "pending",
          record: statDisplay(entry, "total"),
          played: statValue(entry, "gamesPlayed"),
          wins: statValue(entry, "wins"),
          draws: statValue(entry, "ties"),
          losses: statValue(entry, "losses"),
          points: statValue(entry, "points"),
          goalDifference: statDisplay(entry, "pointDifferential"),
          goalsFor: statValue(entry, "pointsFor")
        };
      })
      .sort((a, b) => a.rank - b.rank);

    return {
      id: group.id || group.name,
      name: group.name,
      abbreviation: group.abbreviation || group.name,
      teams
    };
  });
}

function normalizeCompetitor(competitor = {}, statusKind) {
  const team = competitor.team || {};
  const placeholder =
    /winner|loser|tbd|round of/i.test(team.displayName || "") ||
    /winner|loser|tbd|round of/i.test(team.name || "");

  return {
    id: team.id || team.uid || `${team.displayName}-${competitor.order}`,
    name: team.displayName || team.name || "TBD",
    shortName: team.shortDisplayName || team.displayName || team.name || "TBD",
    abbreviation: team.abbreviation || "TBD",
    logo: logoFrom(team),
    color: colorFrom(team),
    score:
      statusKind === "scheduled" && placeholder
        ? ""
        : competitor.score === undefined
          ? ""
          : String(competitor.score),
    winner: Boolean(competitor.winner),
    homeAway: competitor.homeAway || "",
    placeholder
  };
}

function normalizeMatch(event) {
  const competition = event.competitions?.[0] || {};
  const status = competition.status || event.status || {};
  const state = status.type?.state || "pre";
  const completed = Boolean(status.type?.completed);
  const statusKind = completed ? "complete" : state === "in" ? "live" : "scheduled";
  const competitors = [...(competition.competitors || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((competitor) => normalizeCompetitor(competitor, statusKind));
  const winner = competitors.find((competitor) => competitor.winner);
  const slug = event.season?.slug || "group-stage";
  const links = event.links || [];

  return {
    id: event.id,
    name: event.name,
    shortName: event.shortName || event.name,
    stage: slug,
    stageLabel: STAGE_LABELS[slug] || slug,
    stageOrder: STAGE_ORDER.indexOf(slug),
    date: event.date,
    statusKind,
    statusText: status.type?.description || "Scheduled",
    shortStatus: status.type?.shortDetail || status.type?.detail || "",
    clock: status.displayClock || "",
    period: status.period || 0,
    completed,
    winnerId: winner?.id || "",
    winnerName: winner?.name || "",
    venue: competition.venue?.fullName || event.venue?.displayName || "",
    city: competition.venue?.address?.city || "",
    country: competition.venue?.address?.country || "",
    competitors,
    summaryUrl:
      links.find((link) => link.rel?.includes("summary"))?.href ||
      links.find((link) => link.rel?.includes("live"))?.href ||
      ""
  };
}

function buildThirdPlaceTable(groups) {
  return groups
    .map((group) => {
      const third = group.teams.find((team) => team.rank === 3);
      return third ? { group: group.name, ...third } : null;
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      const gdA = Number(String(a.goalDifference).replace("+", ""));
      const gdB = Number(String(b.goalDifference).replace("+", ""));
      if (gdB !== gdA) return gdB - gdA;
      return b.goalsFor - a.goalsFor;
    });
}

function pickFocus(matches) {
  const live = matches.find((match) => match.statusKind === "live");
  if (live) return live;

  const now = Date.now();
  const upcoming = matches.find(
    (match) => match.statusKind === "scheduled" && Date.parse(match.date) >= now
  );
  if (upcoming) return upcoming;

  return [...matches].reverse().find((match) => match.completed) || matches[0];
}

export function normalizeWorldCupData({ scoreboard, standings, fetchedAt = new Date().toISOString() }) {
  const groups = normalizeGroups(standings);
  const matches = (scoreboard.events || [])
    .map(normalizeMatch)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const stageCounts = STAGE_ORDER.reduce((acc, stage) => {
    acc[stage] = matches.filter((match) => match.stage === stage).length;
    return acc;
  }, {});
  const liveMatches = matches.filter((match) => match.statusKind === "live");
  const completedMatches = matches.filter((match) => match.completed);
  const scheduledMatches = matches.filter((match) => match.statusKind === "scheduled");
  const focusMatch = pickFocus(matches);

  return {
    fetchedAt,
    source: {
      scoreboardUrl: SCOREBOARD_URL,
      standingsUrl: STANDINGS_URL,
      bracketUrl: "https://www.espn.com/soccer/bracket/_/season/2026/league/fifa.world",
      formatUrl:
        "https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/fifa-world-cup-2026-hosts-cities-dates-usa-mexico-canada"
    },
    meta: {
      competition: scoreboard.leagues?.[0]?.season?.displayName || "2026 FIFA World Cup",
      currentStage: scoreboard.leagues?.[0]?.season?.type?.name || "",
      totalMatches: matches.length,
      completedMatches: completedMatches.length,
      liveMatches: liveMatches.length,
      scheduledMatches: scheduledMatches.length,
      stageCounts,
      focusMatchId: focusMatch?.id || "",
      calendar:
        scoreboard.leagues?.[0]?.calendar?.[0]?.entries?.map((entry) => ({
          label: entry.label,
          detail: entry.detail,
          startDate: entry.startDate,
          endDate: entry.endDate
        })) || []
    },
    groups,
    thirdPlaceTable: buildThirdPlaceTable(groups),
    matches
  };
}

export async function fetchCurrentWorldCupData() {
  const [scoreboard, standings] = await Promise.all([fetchJson(SCOREBOARD_URL), fetchJson(STANDINGS_URL)]);
  return normalizeWorldCupData({ scoreboard, standings });
}
