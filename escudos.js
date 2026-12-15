// Diccionario de escudos / logos por equipo o competición
const TEAM_LOGOS = {
  barcelona: "",
  "fc barcelona": "",
  barca: "",
  "barça": "",
  "real madrid": "",
  madrid: "",
  atletico: "",
  "atlético": "",
  athletic: "",
  betis: "",
  villarreal: "",
  sevilla: "",
  "real sociedad": "",
  valencia: "",
  girona: "",
  osasuna: "",
  celta: "",
  getafe: "",
  mallorca: "",
  alaves: "",
  "alavés": "",
  espanyol: "",
  rayo: "",
  zaragoza: ""
};

function getInitials(name = "") {
  const clean = String(name)
    .replace(/^p\d+\s*[-:]\s*/i, "")
    .replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ\s]/g, " ")
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return "TV";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + (words[1]?.[0] || "")).toUpperCase();
}

function findLogoUrl(teamName = "", fallbackLogo = "") {
  if (fallbackLogo && /^https?:\/\//i.test(fallbackLogo)) {
    return fallbackLogo;
  }
  const lower = String(teamName).toLowerCase();
  for (const [key, url] of Object.entries(TEAM_LOGOS)) {
    if (url && lower.includes(key)) {
      return url;
    }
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
