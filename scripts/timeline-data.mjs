const SUMMARY_URL = (eventId) =>
  `https://site.web.api.espn.com/apis/site/v2/sports/soccer/fifa.world/summary?event=${encodeURIComponent(eventId)}`;

const IMPORTANT_TYPES = new Set([
  "goal",
  "goal---header",
  "own-goal",
  "penalty---scored",
  "penalty---missed",
  "penalty---saved",
  "yellow-card",
  "red-card",
  "second-yellow-card",
  "substitution",
  "start-shootout",
  "end-match",
  "end-regular-time",
  "end-extra-time",
  "start-extra-time",
  "halftime",
  "halftime-extra-time"
]);

async function fetchJson(url, allowTlsFallback = true) {
  try {
    const response = await fetch(url, {
      headers: {
        "accept-language": "en-AU,en;q=0.9",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
      }
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${url}`);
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

function kindFromType(type = "", text = "") {
  const haystack = `${type} ${text}`.toLowerCase();
  if (haystack.includes("goal")) return "goal";
  if (haystack.includes("penalty") || haystack.includes("shootout")) return "penalty";
  if (haystack.includes("red-card") || haystack.includes("red card")) return "red-card";
  if (haystack.includes("yellow-card") || haystack.includes("yellow card")) return "yellow-card";
  if (haystack.includes("substitution")) return "substitution";
  if (haystack.includes("extra-time") || haystack.includes("halftime") || haystack.includes("regular-time")) {
    return "period";
  }
  return "event";
}

function shouldKeepEvent(event = {}) {
  const type = event.type?.type || "";
  if (IMPORTANT_TYPES.has(type)) return true;
  return /goal|card|penalty|shootout/i.test(`${event.type?.text || ""} ${event.text || ""}`);
}

function normalizeEvent(event = {}) {
  const type = event.type?.type || "";
  const text = event.text || event.shortText || event.type?.text || "Match event";
  return {
    id: event.id || `${event.period?.number || 0}-${event.clock?.value || 0}-${type}`,
    kind: kindFromType(type, text),
    type,
    label: event.type?.text || type || "Event",
    time: event.clock?.displayValue || "",
    period: event.period?.number || 0,
    clockValue: event.clock?.value || 0,
    teamId: event.team?.id || "",
    teamName: event.team?.displayName || "",
    text,
    participants:
      event.participants
        ?.map((participant) => participant.athlete?.displayName)
        .filter(Boolean) || []
  };
}

function normalizeFromCommentary(commentary = []) {
  return commentary
    .filter((item) => /goal|card|penalty|shootout/i.test(item.text || ""))
    .map((item, index) => ({
      id: `commentary-${index}`,
      kind: kindFromType("", item.text),
      type: "commentary",
      label: "Commentary",
      time: item.time?.displayValue || item.time || "",
      period: 0,
      clockValue: index,
      teamId: "",
      teamName: "",
      text: item.text || "Match event",
      participants: []
    }));
}

export function normalizeMatchTimeline(summary = {}, eventId = "") {
  const keyEvents = summary.keyEvents || [];
  const events = keyEvents.filter(shouldKeepEvent).map(normalizeEvent);
  const fallbackEvents = events.length ? events : normalizeFromCommentary(summary.commentary || []);

  return {
    id: String(eventId || summary.header?.id || ""),
    fetchedAt: new Date().toISOString(),
    sourceUrl: SUMMARY_URL(eventId || summary.header?.id || ""),
    status: summary.header?.competitions?.[0]?.status?.type?.description || "",
    events: fallbackEvents.sort((a, b) => {
      if (a.period !== b.period) return a.period - b.period;
      return a.clockValue - b.clockValue;
    })
  };
}

export async function fetchMatchTimeline(eventId) {
  const summary = await fetchJson(SUMMARY_URL(eventId));
  return normalizeMatchTimeline(summary, eventId);
}
