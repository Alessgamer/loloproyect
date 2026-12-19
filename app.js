const PLAYLIST_URL = "/api/playlist";

let items = [];
let currentTab = "barca";
let searchQuery = "";
let selectedGroup = "";
let nextBarcaMatch = null;

const statusLine = document.getElementById("statusLine");
const barcaSection = document.getElementById("barcaSection");
const laligaSection = document.getElementById("laligaSection");
const laligaGrid = document.getElementById("laligaGrid");
const laligaCount = document.getElementById("laligaCount");
const menuSection = document.getElementById("menuSection");
const menuSectionTitle = document.getElementById("menuSectionTitle");
const menuItemsList = document.getElementById("menuItemsList");
const groupsContainer = document.getElementById("groupsContainer");
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("backdrop");

function openDrawer() {
  drawer.classList.add("open");
  backdrop.classList.add("open");
}

function closeDrawer() {
  drawer.classList.remove("open");
  backdrop.classList.remove("open");
}

document.getElementById("menuBtn").addEventListener("click", openDrawer);
document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
backdrop.addEventListener("click", closeDrawer);
document.getElementById("headerReloadBtn").addEventListener("click", () => loadPlaylist());

document.getElementById("searchInput").addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  render();
});


function syncGroupChips() {
  document.querySelectorAll(".comp-chip").forEach((c) => {
    if (c.dataset.group !== undefined) {
      c.classList.toggle("active", c.dataset.group === selectedGroup);
    }
  });
}

function parseM3U(text) {
  const lines = text.split(/\r?\n/);
  const parsed = [];
  let current = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const commaIdx = line.indexOf(",");
      const title = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : "Evento deportivo";
      const group = groupMatch ? groupMatch[1].trim() : "General";
      const logo = logoMatch ? logoMatch[1].trim() : "";
      current = { title, group, logo, url: "" };
    } else if (!line.startsWith("#") && current) {
      current.url = line;
      parsed.push(current);
      current = null;
    }
  }
  return parsed;
}

async function fetchPlaylist(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.includes("#EXTINF") || text.includes("#EXTM3U")) return text;
  throw new Error("Formato M3U no detectado");
}

function isSportsItem(it) {
  const group = String(it.group || "").toLowerCase();
  const title = String(it.title || "").toLowerCase();
  const url = String(it.url || "").toLowerCase();

  // Evita que películas y episodios entren aunque la lista los mezcle
  // con canales o categorías de otro tipo.
  if (/\/(?:movie|series)\//i.test(url)) return false;
  if (/^(?:pel[ií]culas?|series|animes?)(?:\s|·|$)/i.test(group)) return false;

  // Conserva canales deportivos y categorías de eventos deportivos.
  const sportsGroup = /deportes|f[uú]tbol|b[aá]squet|basket|nba|hockey|nhl|tenis|motor|f1|f[oó]rmula|rugby|boxeo|mma|ufc|golf|b[eé]isbol|voleibol|volleyball|esports|e-sports|efl cup|^otros$/i;
  return sportsGroup.test(group) || sportsGroup.test(title);
}

function isBarcaItem(it) {
  const txt = `${it.title} ${it.group}`.toLowerCase();

  // No confundir al primer equipo masculino con el Barça Femení.
  // Los partidos femeninos siguen en sus competiciones; solo se excluyen del destacado principal.
  const womensMatch = /\b(?:fem|femenin[oa]s?|women'?s?|woman|liga f|uwcl)\b/i.test(txt);
  if (womensMatch) return false;

  return txt.includes("barça") || txt.includes("barca") || txt.includes("fc barcelona") || txt.includes("barcelona");
}

function isLaLigaPrimeraItem(it) {
  const txt = `${it.title} ${it.group}`.toLowerCase();
  const excluded = ["hypermotion", "segunda", "copa del rey", "femenina", "promoción", "promocion"];
  if (excluded.some((bad) => txt.includes(bad))) return false;
  return txt.includes("laliga") || txt.includes("la liga") || txt.includes("primera division") || txt.includes("primera división");
}

function getTransmissionName(title) {
  const match = String(title || "").match(/\s+-\s+(Disney\s*\+?|ESPN(?:\s*(?:\d+|Deportes|Premium|\+))?|D\s*Sports(?:\s+PE)?|DSports(?:\s+PE)?|DAZN(?:\s+1|\s+2)?|Movistar(?:\s+Deportes)?|TNT Sports?(?:\s+1|\s+2)?|beIN Sports(?:\s+\w+)?|M\.? ?Deportes(?:\s+\d+)?|Vamos)\s*$/i);
  if (!match) return "";
  const raw = match[1].trim().replace(/\s+/g, " ");
  const key = raw.toLowerCase();
  const names = {
    "dsports": "DSports",
    "d sports": "DSports",
    "dsports pe": "DSports Perú",
    "d sports pe": "DSports Perú",
    "espn3": "ESPN 3",
    "espn 3": "ESPN 3",
    "espn2": "ESPN 2",
    "espn 2": "ESPN 2",
    "espn+": "ESPN+",
    "espn +": "ESPN+",
    "disney+": "Disney+",
    "disney +": "Disney+"
  };
  return names[key] || raw;
}

function cleanMatchTitle(title) {
  return String(title || "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/^P\d+\s*[-:]\s*/i, "")
    .replace(/^(?:carabao cup|efl cup|copa del rey|laliga|la liga|uefa champions league|champions league|europa league)\s*:\s*/i, "")
    .replace(/\s+-\s+(?:Disney\s*\+?|ESPN(?:\s*(?:\d+|Deportes|\+))?|D\s*Sports(?:\s+PE)?|DSports(?:\s+PE)?|DAZN(?:\s+1|\s+2)?|Movistar(?:\s+Deportes)?|TNT Sports?(?:\s+1|\s+2)?|beIN Sports(?:\s+\w+)?|M\.? ?Deportes(?:\s+\d+)?|Vamos)\s*$/i, "")
    .trim();
}
function splitTeams(title) {
  const clean = cleanMatchTitle(title);
  const parts = clean.split(/\s+vs\.?\s+/i);
  if (parts.length < 2) return { home: clean, away: "" };
  const home = parts[0].replace(/^(?:carabao cup|efl cup|copa del rey|laliga|la liga|uefa champions league|champions league|europa league)\s*:\s*/i, "").trim();
  const away = parts.slice(1).join(" vs ").replace(/\s+-\s+(?:disney\s*\+?|espn(?:\s+deportes|\s*\+)?|dazn|movistar(?:\s+deportes)?|tnt sports?)\s*$/i, "").trim();
  return { home, away };
}
function getFixtureKey(item) {
  const teams = splitTeams(item.title);
  return teams.home && teams.away ? normalizeTeamName(teams.home) + "|" + normalizeTeamName(teams.away) : normalizeTeamName(cleanMatchTitle(item.title));
}
function getStreamOptionLabel(item, index, total) {
  return total > 1 ? "P" + (index + 2) : "Ver transmisión";
}
function renderMatchOptions(alternatives) {
  if (!alternatives.length) return "";
  const rows = alternatives.map((item, index) => {
    const label = getStreamOptionLabel(item, index, alternatives.length);
    const transmission = getTransmissionName(item.title) || item.group;
    return '<div class="stream-row option-row"><div class="stream-left"><div class="option-icon">▶</div><div style="min-width:0;"><div class="stream-title">' + esc(label) + '</div><div class="stream-sub">' + esc(transmission) + '</div></div></div><button class="play-circle" aria-label="Reproducir ' + esc(label) + '" data-stream-url="' + esc(item.url) + '" onclick="openStream(this.dataset.streamUrl)">▶</button></div>';
  }).join("");
  return '<section class="match-options"><div class="section-header"><div class="section-title">OTRAS OPCIONES DE ESTE PARTIDO</div><div class="section-meta">' + alternatives.length + ' canales</div></div><div class="options-list">' + rows + '</div></section>';
}

function openStream(url) {
  if (!url) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

async function loadNextBarcaMatch() {
  try {
    const response = await fetch("/api/barca-next-match", { cache: "no-store" });
    if (!response.ok) throw new Error("Calendario no disponible");
    nextBarcaMatch = await response.json();
  } catch (error) {
    nextBarcaMatch = null;
  }

  if (!searchQuery && !selectedGroup && !items.some(isBarcaItem)) render();
}

function formatNextMatchDate(match) {
  const date = new Date(`${match.date}T12:00:00`);
  const dateLabel = date.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
  const capitalizedDate = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);
  return capitalizedDate + (match.time ? ` · ${match.time}` : " · Hora por confirmar");
}

function buildGroups(list) {
  const unique = [...new Set(list.map((i) => i.group).filter(Boolean))].sort((a, b) => {
    if (a === "Deportes") return -1;
    if (b === "Deportes") return 1;
    return a.localeCompare(b, "es");
  });
  groupsContainer.innerHTML = "";
  unique.forEach((grp) => {
    const btn = document.createElement("button");
    btn.className = "comp-chip";
    btn.dataset.group = grp;
    btn.textContent = grp;
    btn.addEventListener("click", () => {
      selectedGroup = grp;
      syncGroupChips();
      closeDrawer();
      render();
    });
    groupsContainer.appendChild(btn);
  });

  const allBtn = document.querySelector('.comp-chip[data-group=""]');
  allBtn.onclick = () => {
    selectedGroup = "";
    syncGroupChips();
    closeDrawer();
    render();
  };
}

function renderFixtureRows(list) {
  const fixtures = new Map();
  list.forEach((item) => {
    const key = getFixtureKey(item) || item.url;
    if (!fixtures.has(key)) fixtures.set(key, []);
    fixtures.get(key).push(item);
  });
  return [...fixtures.values()].map((streams) => {
    const first = streams[0];
    const title = cleanMatchTitle(first.title);
    const teams = splitTeams(title);
    const options = streams.length > 1
      ? '<div class="stream-sub">' + streams.length + ' opciones disponibles</div>' +
        streams.map((item, index) => {
          const transmission = getTransmissionName(item.title) || item.group;
          return '<div style="display:inline-flex;align-items:center;gap:6px;margin:5px 8px 0 0;"><button class="comp-chip" style="width:auto;margin:0;" data-stream-url="' + esc(item.url) + '" onclick="openStream(this.dataset.streamUrl)">P' + (index + 1) + '</button><span class="stream-sub">' + esc(transmission) + '</span></div>';
        }).join("")
      : '';
    const transmission = getTransmissionName(first.title) || first.group;
    return '<div class="stream-row"><div class="stream-left">' +
      renderTeamBadge(teams.home || title, "row-thumb", first.logo) +
      '<div style="min-width:0;"><div class="stream-title">' + esc(title) + '</div>' +
      (streams.length === 1 ? '<div class="stream-sub">' + esc(transmission) + '</div>' : '') + options +
      '</div></div>' +
      (streams.length === 1 ? '<button class="play-circle" aria-label="Reproducir" data-stream-url="' + esc(first.url) + '" onclick="openStream(this.dataset.streamUrl)">▶</button>' : '') +
      '</div>';
  }).join("");
}

function render() {
  const bySearch = searchQuery
    ? items.filter((it) => `${cleanMatchTitle(it.title)} ${it.group}`.toLowerCase().includes(searchQuery))
    : items;

  if (searchQuery) {
    barcaSection.style.display = "none";
    laligaSection.style.display = "none";
    menuSection.style.display = "block";
    menuSectionTitle.textContent = "RESULTADOS DE BÚSQUEDA";
    menuItemsList.innerHTML = bySearch.length
      ? renderFixtureRows(bySearch)
      : '<div class="empty-state">No se encontraron partidos ni canales.</div>';
    return;
  }

  if (selectedGroup) {
    barcaSection.style.display = "none";
    laligaSection.style.display = "none";
    menuSection.style.display = "block";
    menuSectionTitle.textContent = `🏆 ${selectedGroup.toUpperCase()}`;

    const groupItems = bySearch.filter((it) => it.group === selectedGroup);
    menuItemsList.innerHTML = groupItems.length
      ? renderFixtureRows(groupItems)
      : '<div class="empty-state">No hay eventos disponibles en esta competición.</div>';
    return;
  }

  menuSection.style.display = "none";
  barcaSection.style.display = "block";
  laligaSection.style.display = "block";

  const barcaMatches = bySearch.filter(isBarcaItem);
  const heroMatch = barcaMatches[0] || null;
  const heroFixtureKey = heroMatch ? getFixtureKey(heroMatch) : "";\n  const laligaMatches = bySearch.filter(isLaLigaPrimeraItem).filter((item) => {\n    // El partido del Barça ya ocupa el destacado superior: no repetirlo abajo.\n    return !heroFixtureKey || getFixtureKey(item) !== heroFixtureKey;\n  });

  if (heroMatch) {
    const teams = splitTeams(heroMatch.title);
    const fixtureKey = getFixtureKey(heroMatch);
    const alternatives = fixtureKey ? barcaMatches.filter((item) => item !== heroMatch && getFixtureKey(item) === fixtureKey) : [];
    barcaSection.innerHTML = `
      <article class="hero-card">
        <div class="hero-live">
          <span class="dot-blue"></span>
          <span>JUEGA EL BARÇA EN VIVO</span>
          <span class="dot-red"></span>
        </div>
        <div class="matchup-row">
          <div>
            ${renderTeamBadge(teams.home, "crest-box", heroMatch.logo)}
            <div class="team-name">${esc(teams.home)}</div>
          </div>
          <div class="vs-center">
            <div class="vs-text">VS</div>
            <div class="vs-sub">EN DIRECTO</div>
          </div>
          <div>
            ${renderTeamBadge(teams.away || "RIVAL", "crest-box")}
            <div class="team-name">${esc(teams.away || "Partido destacado")}</div>
          </div>
        </div>
        <div class="hero-comp">🏆 ${esc(heroMatch.group)}</div>
        <button class="btn-gold-wide" onclick="openStream('${escJs(heroMatch.url)}')">▶ ${alternatives.length ? "VER PARTIDO · P1" : "VER PARTIDO EN DIRECTO"}</button>
        ${renderMatchOptions(alternatives)}
      </article>
    `;
  } else if (nextBarcaMatch) {
    const dateLabel = formatNextMatchDate(nextBarcaMatch);
    barcaSection.innerHTML = `
      <article class="hero-card">
        <div class="hero-live">
          <span class="dot-blue"></span>
          <span>PRÓXIMO PARTIDO DEL BARÇA</span>
          <span class="dot-red"></span>
        </div>
        <div class="matchup-row">
          <div>
            ${renderTeamBadge(nextBarcaMatch.home, "crest-box")}
            <div class="team-name">${esc(nextBarcaMatch.home)}</div>
          </div>
          <div class="vs-center">
            <div class="vs-text">VS</div>
            <div class="vs-sub">PRÓXIMO</div>
          </div>
          <div>
            ${renderTeamBadge(nextBarcaMatch.away, "crest-box")}
            <div class="team-name">${esc(nextBarcaMatch.away)}</div>
          </div>
        </div>
        <div class="hero-comp">🏆 ${esc(nextBarcaMatch.competition || "Próximo encuentro")}</div>
        <div style="text-align:center;font-size:.95rem;font-weight:800;color:#facc15;margin:8px 0 2px;">📅 ${esc(dateLabel)}</div>
      </article>
    `;
  } else {
    barcaSection.innerHTML = `
      <article class="hero-card">
        <div class="hero-live">
          <span class="dot-blue"></span>
          <span>PRÓXIMO PARTIDO DEL BARÇA</span>
          <span class="dot-red"></span>
        </div>
        <div class="hero-comp">Consultando el calendario del Barça...</div>
      </article>
    `;
  }

  const laligaFixtures = new Map();
  laligaMatches.forEach((item) => {
    const key = getFixtureKey(item) || item.url;
    if (!laligaFixtures.has(key)) laligaFixtures.set(key, []);
    laligaFixtures.get(key).push(item);
  });
  const uniqueLaLigaMatches = [...laligaFixtures.values()];

  laligaCount.textContent = uniqueLaLigaMatches.length ? `${uniqueLaLigaMatches.length} partidos` : "";
  if (uniqueLaLigaMatches.length) {
    laligaGrid.innerHTML = uniqueLaLigaMatches.slice(0, 6).map((streams) => {
      const primary = streams.find((item) => getTransmissionName(item.title)) || streams[0];
      const t = splitTeams(primary.title);
      const providers = [...new Set(streams.map((item) => getTransmissionName(item.title)).filter(Boolean))];
      const providerLabel = providers.length ? providers.join(" · ") : "Transmisión disponible";
      return `
        <div class="mini-card">
          <div class="mini-teams">
            <div>
              ${renderTeamBadge(t.home, "mini-crest", primary.logo)}
              <div class="mini-name">${esc(t.home)}</div>
            </div>
            <div>
              <div class="mini-live">EN DIRECTO</div>
              <div class="mini-score">VS</div>
            </div>
            <div>
              ${renderTeamBadge(t.away || "LIGA", "mini-crest")}
              <div class="mini-name">${esc(t.away || primary.title)}</div>
            </div>
          </div>
          <div class="mini-channel">${esc(providerLabel)}</div>
          <button class="btn-gold-sm" onclick="openStream('${escJs(primary.url)}')">▶ VER TRANSMISIÓN</button>
        </div>
      `;
    }).join("");
  } else {
    laligaGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No hay partidos de La Liga Primera en este momento.</div>`;
  }
}

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function escJs(s = "") {
  return String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function loadPlaylist() {
  statusLine.textContent = "Cargando lista...";
  try {
    const raw = await fetchPlaylist(PLAYLIST_URL);
    items = parseM3U(raw).filter(isSportsItem).map((item) => {
      const normalizedGroup = String(item.group || "").trim().replace(/\s+/g, " ");
      if (/^(?:(?:f[uú]tbol)\s*[·-]\s*)?(?:efl\s+cup|carabao(?:\s+cup)?)$/i.test(normalizedGroup)) {
        item.group = "Carabao Cup";
      }
      return item;
    });
    buildGroups(items);
    statusLine.textContent = `Lista activa · ${items.length} canales/eventos`;
    if (items.some(isBarcaItem)) {
      nextBarcaMatch = null;
    } else {
      nextBarcaMatch = null;
      loadNextBarcaMatch();
    }
    render();
  } catch (err) {
    statusLine.textContent = `Sin conexión con la lista (${err.message})`;
    if (!items.some(isBarcaItem)) loadNextBarcaMatch();
    render();
  }
}

loadPlaylist();
