const CALENDAR_URL = "https://www.fcbarcelona.es/es/football/primer-equipo/calendario";

const MONTHS = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
  jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11
};

function decodeHtml(value = "") {
  return String(value)
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function toPlainText(html) {
  return decodeHtml(
    String(html)
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).replace(/\s+/g, " ").trim();
}

function parseUpcomingMatch(html) {
  const text = toPlainText(html);
  const datePattern = /\b(?:lun|mar|mi[eé]|jue|vie|s[aá]b|dom)\s+(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/gi;
  const dates = [...text.matchAll(datePattern)];
  const now = new Date();
  const currentMonth = Number(new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Madrid", month: "numeric"
  }).format(now)) - 1;
  const currentYear = Number(new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Madrid", year: "numeric"
  }).format(now));
  const todayParts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now);
  const todayValues = Object.fromEntries(todayParts.map((part) => [part.type, part.value]));
  const today = `${todayValues.year}-${todayValues.month}-${todayValues.day}`;

  const venues = [
    "Spotify Camp Nou", "Stage Front Stadium", "El Sadar", "Mendizorroza",
    "Estádio José Alvalade", "Estadio José Alvalade", "Estadio de la Cerámica",
    "San Mamés", "Estadio Abanca-Balaídos", "Estadio de Vallecas",
    "Estadio Bernabéu", "Reale Arena", "Estadio Coliseum", "Chobani Stadyumu"
  ];

  for (let index = 0; index < dates.length; index += 1) {
    const dateMatch = dates[index];
    const start = dateMatch.index + dateMatch[0].length;
    const end = index + 1 < dates.length ? dates[index + 1].index : Math.min(text.length, start + 420);
    const segment = text.slice(start, end);
    if (!/FC Barcelona/i.test(segment) || !/\bvs\.?\s/i.test(segment)) continue;

    const day = Number(dateMatch[1]);
    const month = MONTHS[dateMatch[2].toLowerCase()];
    let year = currentYear;
    if (month < currentMonth) year += 1;
    const date = new Date(Date.UTC(year, month, day));
    const dateString = date.toISOString().slice(0, 10);
    if (dateString < today) continue;

    const vsIndex = segment.search(/\bvs\.?\s/i);
    const barcaIndex = segment.search(/FC Barcelona/i);
    if (vsIndex < 0 || barcaIndex < 0) continue;

    let home;
    let away;
    if (barcaIndex < vsIndex) {
      home = "FC Barcelona";
      away = segment.slice(vsIndex).replace(/^\bvs\.?\s*/i, "");
    } else {
      away = "FC Barcelona";
      home = segment.slice(0, vsIndex);
      for (const venue of venues) {
        const venuePattern = new RegExp(".*" + venue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*", "i");
        home = home.replace(venuePattern, "");
      }
    }

    const cleanTeam = (value) => String(value || "")
      .replace(/\b(?:Entradas|Grupos|Tickets|Buy tickets|Avísame|Avisame)\b[\s\S]*$/i, "")
      .replace(/\b(?:Jornada|Matchday)\s+\d+\b/gi, "")
      .replace(/\b(?:Copa del Rey|La Liga|UEFA Champions League|Supercopa)\b/gi, "")
      .replace(/\s+/g, " ")
      .replace(/^[\s·|,-]+|[\s·|,-]+$/g, "")
      .trim();

    home = cleanTeam(home);
    away = cleanTeam(away);
    if (!home || !away) continue;

    const timeMatch = segment.match(/(?:Inicio:\s*)?(\d{1,2}):(\d{2})/i);
    const time = timeMatch ? timeMatch[1].padStart(2, "0") + ":" + timeMatch[2] : "";
    const competitionMatch = segment.match(/\b(Jornada\s+\d+|Copa del Rey|UEFA Champions League|Champions League|Supercopa)\b/i);

    return {
      home,
      away,
      date: dateString,
      time,
      competition: competitionMatch ? competitionMatch[1] : "Próximo encuentro"
    };
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const response = await fetch(CALENDAR_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LoloIPTV/1.0)" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("No se pudo consultar el calendario oficial.");

    const html = await response.text();
    const match = parseUpcomingMatch(html);
    if (!match) throw new Error("No se encontró el próximo partido en el calendario.");

    res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
    return res.status(200).json(match);
  } catch (error) {
    return res.status(502).json({ error: error.message || "Calendario no disponible." });
  }
}
