function escapeIcs(value = "") {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r?\n/g, "\\n");
}

function icsTimestamp(value) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildFootballIcs(fixtures, calendarName = "Football 2026 Fixtures", generatedAt = new Date()) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Football 2026//Club Fixtures//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(calendarName)}`
  ];

  fixtures.forEach((event) => {
    const end = new Date(new Date(event.date).getTime() + 2 * 60 * 60 * 1000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcs(event.id)}@football-2026`,
      `DTSTAMP:${icsTimestamp(generatedAt)}`,
      `DTSTART:${icsTimestamp(event.date)}`,
      `DTEND:${icsTimestamp(end)}`,
      `SUMMARY:${escapeIcs(`${event.home.name} vs ${event.away.name}`)}`,
      `DESCRIPTION:${escapeIcs(`${event.competition} - ${event.stage}`)}`,
      `LOCATION:${escapeIcs(event.venue || "Venue TBA")}`,
      `URL:${escapeIcs(event.sourceUrl || "")}`,
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
