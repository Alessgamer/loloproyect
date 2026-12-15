const PLAYLIST_URL = "http://108.175.13.7/playlist.m3u";
const PROXIES = [
  (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`
];

let items = [];
let currentTab = "barca";
let searchQuery = "";
let selectedGroup = "";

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
document.getElementById("dockReloadBtn").addEventListener("click", () => loadPlaylist());

document.getElementById("clearGroupBtn").addEventListener("click", () => {
  selectedGroup = "";
  syncGroupChips();
  render();
});

document.getElementById("searchInput").addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  render();
});

document.querySelectorAll(".dock-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".dock-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentTab = btn.dataset.tab;
    selectedGroup = "";
    syncGroupChips();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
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
  let lastErr = null;
  for (const buildProxy of PROXIES) {
    try {
      const res = await fetch(buildProxy(url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.includes("#EXTINF") || text.includes("#EXTM3U")) return text;
      throw new Error("Formato M3U no detectado");
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("No se pudo conectar");
}

function isBarcaItem(it) {
  const txt = `${it.title} ${it.group}`.toLowerCase();
  return txt.includes("barça") || txt.includes("barca") || txt.includes("fc barcelona") || txt.includes("barcelona");
}

function isLaLigaPrimeraItem(it) {
  const txt = `${it.title} ${it.group}`.toLowerCase();
  const excluded = ["hypermotion", "segunda", "copa del rey", "femenina", "promoción", "promocion"];
  if (excluded.some((bad) => txt.includes(bad))) return false;
  return txt.includes("laliga") || txt.includes("la liga") || txt.includes("primera division") || txt.includes("primera división");
}

function splitTeams(title) {
  // Primero separa los equipos; el título también puede incluir el canal
  // y la competición antes del nombre del primer club.
  const clean = String(title || "").trim();
  const vsParts = clean.split(/\\s+vs\\.?\\s+/i);

  if (vsParts.length >= 2) {
    const home = vsParts[0]
      .replace(/^.*?\\bP\\d+\\s*[-:]\\s*/i, "")
      .replace(/^P\\d+\\s*[-:]\\s*/i, "")
      .replace(/^(?:copa del rey|laliga|la liga|uefa champions league|champions league|europa league)\\s*:\\s*/i, "")
      .trim();
    const away = vsParts.slice(1).join(" vs ").trim();
    return { home, away };
  }

  const parts = clean
    .replace(/^P\\d+\\s*[-:]\\s*/i, "")
    .split(/\\s+-\\s+/i);
  if (parts.length >= 2) {
    return { home: parts[0].trim(), away: parts[1].trim() };
  }
  return { home: clean.replace(/^P\\d+\\s*[-:]\\s*/i, "").trim(), away: "" };
}

function openStream(url) {
  if (!url) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

function buildGroups(list) {
  const unique = [...new Set(list.map((i) => i.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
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

function render() {
  const bySearch = searchQuery
    ? items.filter((it) => `${it.title} ${it.group}`.toLowerCase().includes(searchQuery))
    : items;

  if (selectedGroup) {
    barcaSection.style.display = "none";
    laligaSection.style.display = "none";
    menuSection.style.display = "block";
    menuSectionTitle.textContent = `🏆 ${selectedGroup.toUpperCase()}`;

    const groupItems = bySearch.filter((it) => it.group === selectedGroup);
    if (!groupItems.length) {
      menuItemsList.innerHTML = `<div class="empty-state">No hay eventos disponibles en esta competición.</div>`;
    } else {
      menuItemsList.innerHTML = groupItems.map((ev) => {
        const t = splitTeams(ev.title);
        return `
          <div class="stream-row">
            <div class="stream-left">
              ${renderTeamBadge(t.home || ev.title, "row-thumb", ev.logo)}
              <div style="min-width:0;">
                <div class="stream-title">${esc(ev.title)}</div>
                <div class="stream-sub">${esc(ev.group)}</div>
              </div>
            </div>
            <button class="play-circle" aria-label="Reproducir" onclick="openStream('${escJs(ev.url)}')">▶</button>
          </div>
        `;
      }).join("");
    }
    return;
  }

  menuSection.style.display = "none";
  barcaSection.style.display = "block";
  laligaSection.style.display = "block";

  const barcaMatches = bySearch.filter(isBarcaItem);
  const heroMatch = barcaMatches[0] || null;
  const laligaMatches = bySearch.filter(isLaLigaPrimeraItem);

  if (heroMatch) {
    const teams = splitTeams(heroMatch.title);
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
        <div class="hero-comp">🏆 ${esc(heroMatch.group)} · ${esc(heroMatch.title)}</div>
        <button class="btn-gold-wide" onclick="openStream('${escJs(heroMatch.url)}')">▶ VER PARTIDO EN DIRECTO</button>
      </article>
    `;
  } else {
    barcaSection.innerHTML = `
      <article class="hero-card">
        <div class="hero-live">
          <span class="dot-blue"></span>
          <span>FC BARCELONA</span>
          <span class="dot-red"></span>
        </div>
        <div class="hero-comp">Sin partido del Barça en la lista activa ahora mismo.</div>
      </article>
    `;
  }

  laligaCount.textContent = laligaMatches.length ? `${laligaMatches.length} disponibles` : "";
  if (laligaMatches.length) {
    laligaGrid.innerHTML = laligaMatches.slice(0, 6).map((m) => {
      const t = splitTeams(m.title);
      return `
        <div class="mini-card">
          <div class="mini-teams">
            <div>
              ${renderTeamBadge(t.home, "mini-crest", m.logo)}
              <div class="mini-name">${esc(t.home)}</div>
            </div>
            <div>
              <div class="mini-live">EN DIRECTO</div>
              <div class="mini-score">VS</div>
            </div>
            <div>
              ${renderTeamBadge(t.away || "LIGA", "mini-crest")}
              <div class="mini-name">${esc(t.away || m.title)}</div>
            </div>
          </div>
          <div class="mini-channel">${esc(m.group)}</div>
          <button class="btn-gold-sm" onclick="openStream('${escJs(m.url)}')">▶ VER TRANSMISIÓN</button>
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
    items = parseM3U(raw);
    buildGroups(items);
    statusLine.textContent = `Lista activa · ${items.length} canales/eventos`;
    render();
  } catch (err) {
    statusLine.textContent = `Sin conexión con la lista (${err.message})`;
    render();
  }
}

loadPlaylist();
