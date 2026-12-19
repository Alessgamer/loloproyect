// Escudos de equipos. Las URL proceden del CDN público de football-data.org.
// Las claves son alias normalizados para admitir nombres distintos en la lista M3U.
const TEAM_LOGOS = {
  // LaLiga
  "real zaragoza": "https://assets.football-logos.cc/logos/spain/256x256/zaragoza.9f833698.png",
  zaragoza: "https://assets.football-logos.cc/logos/spain/256x256/zaragoza.9f833698.png",
  "fc barcelona": "https://crests.football-data.org/81.png",
  barcelona: "https://crests.football-data.org/81.png",
  barca: "https://crests.football-data.org/81.png",
  "real madrid": "https://crests.football-data.org/86.png",
  "atletico madrid": "https://crests.football-data.org/78.png",
  "atletico de madrid": "https://crests.football-data.org/78.png",
  atletico: "https://crests.football-data.org/78.png",
  "athletic club": "https://crests.football-data.org/77.png",
  athletic: "https://crests.football-data.org/77.png",
  "real betis": "https://crests.football-data.org/90.png",
  betis: "https://crests.football-data.org/90.png",
  villarreal: "https://crests.football-data.org/94.png",
  "sevilla fc": "https://crests.football-data.org/559.png",
  sevilla: "https://crests.football-data.org/559.png",
  "real sociedad": "https://crests.football-data.org/92.png",
  "racing de santander": "https://assets.football-logos.cc/logos/spain/256x256/racing.0307d989.png",
  "racing santander": "https://assets.football-logos.cc/logos/spain/256x256/racing.0307d989.png",
  "real racing club": "https://assets.football-logos.cc/logos/spain/256x256/racing.0307d989.png",
  valencia: "https://crests.football-data.org/95.png",
  girona: "https://crests.football-data.org/298.png",
  osasuna: "https://crests.football-data.org/79.png",
  celta: "https://crests.football-data.org/558.png",
  "celta vigo": "https://crests.football-data.org/558.png",
  getafe: "https://crests.football-data.org/82.png",
  mallorca: "https://crests.football-data.org/89.png",
  alaves: "https://crests.football-data.org/263.png",
  espanyol: "https://crests.football-data.org/80.png",
  "rayo vallecano": "https://crests.football-data.org/87.png",
  rayo: "https://crests.football-data.org/87.png"
};

function normalizeTeamName(name = "") {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^p\d+\s*[-:]\s*/i, "")
    .replace(/\b(fc|cf|sc|ud|sd|rcd|cd|club|deportivo|de)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function getInitials(name = "") {
  // Ignora prefijos de tipo de club (CD, CF, FC, UD, etc.).
  const clean = normalizeTeamName(name);
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return "TV";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + (words[1]?.[0] || "")).toUpperCase();
}

function findLogoUrl(teamName = "", fallbackLogo = "") {
  const normalized = normalizeTeamName(teamName);

  // Primero busca el escudo real del equipo: tvg-logo suele ser el logo
  // del canal o del evento y no debe sustituir al escudo del club.
  if (normalized) {
    if (normalized.includes("racing") && normalized.includes("santander")) {
      return TEAM_LOGOS["racing santander"];
    }
    const aliases = Object.keys(TEAM_LOGOS).sort((a, b) => b.length - a.length);
    for (const alias of aliases) {
      const key = normalizeTeamName(alias);
      if (normalized === key || normalized.includes(key)) {
        return TEAM_LOGOS[alias];
      }
    }
  }

  // Los logos de canales vienen del servidor IPTV por HTTP. Se sirven mediante
  // un endpoint propio para evitar que el navegador bloquee imágenes mixtas en HTTPS.
  const channelLogo = String(fallbackLogo || "").match(/^https?:\/\/108\.175\.13\.7\/logo\/([a-z0-9._-]+\.(?:png|jpe?g|webp))$/i);
  if (channelLogo) {
    return `/api/channel-logo?file=${encodeURIComponent(channelLogo[1])}`;
  }
  return "";
}

function renderTeamBadge(teamName, className, fallbackLogo = "") {
  const initials = escapeBadgeHtml(getInitials(teamName));
  const url = findLogoUrl(teamName, fallbackLogo);

  if (url) {
    return `
      <div class="${className}">
        <img
          src="${escapeBadgeAttr(url)}"
          alt="${escapeBadgeAttr(teamName)}"
          loading="lazy"
          onerror="this.remove(); this.parentElement.textContent='${escapeBadgeJs(initials)}';"
        />
      </div>
    `;
  }

  return `<div class="${className}">${initials}</div>`;
}

function escapeBadgeHtml(str = "") {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function escapeBadgeAttr(str = "") {
  return escapeBadgeHtml(str);
}

function escapeBadgeJs(str = "") {
  return String(str).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
