/* ==========================================================================
   MINIMAL GLASSMORPHISM ENGINE — "Clean. Calm. Clear."
   Full-Stack TDA COVID-19 Indonesia Monitoring Dashboard
   ========================================================================== */

const STATE = {
  window: 15,
  mode: "norm",
  theme: "dark",       // 'dark' (Obsidian Smoked Glass) | 'light' (Airy Pearl Glass)
  view: "overview",
  overviewSubTab: "keval", // 'keval' | 'quote' | 'list'
  prov: "DKI Jakarta",
  cluster: null,       // null = all, or 1, 2, 3
  waveMode: "clusters",// 'clusters' | 'province'
  orbitPlaying: true,
  orbitTick: 0,
  ripsPlaying: false,
  eps: 0,
  searchQuery: "",
  data: null,
  detail: null,
  mapGeo: null,
};

const CODE = {
  "Kepulauan Riau": "KRi", "Kepulauan Bangka Belitung": "BBL", "Aceh": "ACH",
  "Jambi": "JMB", "Bengkulu": "BKL", "Riau": "RIA", "Sumatera Utara": "SMU",
  "Sumatera Barat": "SMB", "Sumatera Selatan": "SMS", "Lampung": "LPG",
  "Banten": "BTN", "DI Yogyakarta": "DIY", "Kalimantan Timur": "KTM", "Kalimantan Tengah": "KTG",
  "Kalimantan Selatan": "KSL", "Kalimantan Barat": "KLB", "Kalimantan Utara": "KTR", "Papua Barat": "PPB",
  "Papua": "PAP", "Maluku": "MLK", "Maluku Utara": "MLU",
  "Sulawesi Selatan": "SLS", "Sulawesi Barat": "SLB", "Sulawesi Tengah": "SLT",
  "Sulawesi Tenggara": "SGR", "Sulawesi Utara": "SLU", "Gorontalo": "GRT",
  "Bali": "BLI", "Nusa Tenggara Timur": "NTT", "Nusa Tenggara Barat": "NTB", "Jawa Timur": "JTM",
  "Jawa Tengah": "JTG", "Jawa Barat": "JBR", "DKI Jakarta": "JKT",
};

const tipEl = document.getElementById("glassTooltip");

// Matplotlib tab10 and the explicit colors in Topologi_Project_2026.
const PLOT = {
  blue: "#1f77b4", orange: "#ff7f0e", green: "#2ca02c", purple: "#9467bd",
  cyan: "#17becf", ward: "#287C8E", threshold: "#ff0000", tau: "#008000",
};
const CLUSTER_COLORS = {1: PLOT.blue, 2: PLOT.green, 3: PLOT.orange, 4: PLOT.purple};

function themeColors() {
  const dark = STATE.theme === "dark";
  return {
    dark,
    text: dark ? "rgba(248,250,252,0.95)" : "#2b3a4d",
    sub: dark ? "rgba(203,213,225,0.68)" : "rgba(58,76,99,0.75)",
    muted: dark ? "rgba(148,163,184,0.45)" : "rgba(88,108,133,0.52)",
    grid: dark ? "rgba(255,255,255,0.06)" : "rgba(45,68,96,0.08)",
    accent: dark ? "#5b9bf8" : "#3b6ea8",
    ringStroke: PLOT.ward,
    ringTrack: dark ? "rgba(255,255,255,0.09)" : "rgba(66,95,128,0.14)",
    islandFill: dark ? "rgba(255,255,255,0.045)" : "rgba(255,255,255,0.46)",
    islandBorder: dark ? "rgba(255,255,255,0.12)" : "rgba(80,108,140,0.22)",
    clusters: CLUSTER_COLORS,
  };
}

function showTip(evt, html) {
  tipEl.innerHTML = html;
  tipEl.style.opacity = "1";
  const x = Math.min(window.innerWidth - 270, evt.clientX + 16);
  const y = Math.max(14, evt.clientY - 20);
  tipEl.style.left = `${x}px`;
  tipEl.style.top = `${y}px`;
}

function hideTip() {
  tipEl.style.opacity = "0";
}

function fmt(n, d = 3) {
  if (n === null || n === undefined || Number.isNaN(n)) return "--";
  return Number(n).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function fmtInt(n) {
  if (n === null || n === undefined) return "--";
  return Number(n).toLocaleString("id-ID");
}

function drawAxes(ctx, { pL, pT, pw, ph, xTicks = [], yTicks = [], xTitle = "", yTitle = "", c }) {
  ctx.save();
  // Gridlines
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  yTicks.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(pL, t.pos);
    ctx.lineTo(pL + pw, t.pos);
    ctx.stroke();
  });
  xTicks.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(t.pos, pT);
    ctx.lineTo(t.pos, pT + ph);
    ctx.stroke();
  });

  // Crisp L-shaped axes
  ctx.strokeStyle = c.muted;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(pL, pT);
  ctx.lineTo(pL, pT + ph);
  ctx.lineTo(pL + pw, pT + ph);
  ctx.stroke();

  // Y tick marks & labels
  ctx.fillStyle = c.sub;
  ctx.font = "400 10px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "right";
  yTicks.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(pL - 4, t.pos);
    ctx.lineTo(pL, t.pos);
    ctx.stroke();
    ctx.fillText(t.label, pL - 7, t.pos + 3.5);
  });

  // X tick marks & labels
  ctx.textAlign = "center";
  xTicks.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(t.pos, pT + ph);
    ctx.lineTo(t.pos, pT + ph + 4);
    ctx.stroke();
    ctx.fillText(t.label, t.pos, pT + ph + 15);
  });

  // Axis titles
  ctx.fillStyle = c.sub;
  ctx.font = "500 10px 'Plus Jakarta Sans', sans-serif";
  if (xTitle) {
    ctx.textAlign = "center";
    ctx.fillText(xTitle, pL + pw / 2, pT + ph + 30);
  }
  if (yTitle) {
    ctx.save();
    ctx.translate(13, pT + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText(yTitle, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function makeNumericTicks(minV, maxV, count, posFn, decimals = 2) {
  const out = [];
  for (let i = 0; i <= count; i++) {
    const val = minV + (i / count) * (maxV - minV);
    out.push({ pos: posFn(val), label: decimals === 0 ? fmtInt(Math.round(val)) : val.toFixed(decimals) });
  }
  return out;
}

function makeYearTicks(dates, xAt) {
  if (!dates || !dates.length) return [];
  const years = [...new Set(dates.map((dt) => dt.slice(0, 4)))];
  return years
    .map((yr) => {
      const idx = dates.findIndex((dt) => dt.startsWith(yr));
      return idx >= 0 ? { pos: xAt(idx), label: yr } : null;
    })
    .filter(Boolean);
}

function initCanvas(canvas, minW = 360, minH = 220) {
  const parent = canvas.parentElement;
  const w = Math.max(120, Math.floor(parent.clientWidth || minW));
  const h = Math.max(120, Math.floor(parent.clientHeight || minH));
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

/* ==========================================================================
   API FETCHING
   ========================================================================== */
async function loadNormalizationEvaluation() {
  const response = await fetch("/api/evaluation");
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Tabel evaluasi gagal dimuat.");
  document.getElementById("normalizationEvaluationRows").innerHTML = data.rows.map(row => {
    const cells = [7, 15].flatMap(window => ["silhouette", "dbi"].map(metric => {
      const chosen = row.k === data.selected_k[window];
      return `<td class="${chosen ? "chosen-k" : ""}">${fmt(row[`ma${window}_${metric}`],4)}${chosen ? "<small>Dipilih</small>" : ""}</td>`;
    })).join("");
    return `<tr><th scope="row">${row.k}</th>${cells}</tr>`;
  }).join("");
  renderWardTrees(data.ward_features);
}

async function loadDashboard() {
  document.getElementById("lblMA").textContent = `MA-${STATE.window}`;
  loadNormalizationEvaluation().catch((error) => {
    document.getElementById("wardPlots").textContent = "Dendrogram gagal dimuat.";
    console.error(error);
  });
  const [dashRes, mapRes] = await Promise.all([
    fetch(`/api/dashboard?window=${STATE.window}&mode=${STATE.mode}`),
    STATE.mapGeo ? Promise.resolve(null) : fetch("/static/data/indonesia_svg_paths.json"),
  ]);
  const json = await dashRes.json();
  if (mapRes && mapRes.ok) {
    STATE.mapGeo = await mapRes.json();
    const aliases = {"NAD": "Aceh", "DIY": "DI Yogyakarta", "Jakarta": "DKI Jakarta", "Kaltim": "Kalimantan Timur", "Kalteng": "Kalimantan Tengah", "Kalsel": "Kalimantan Selatan", "Kalbar": "Kalimantan Barat", "Kaltara": "Kalimantan Utara", "NTT": "Nusa Tenggara Timur", "NTB": "Nusa Tenggara Barat"};
    STATE.mapGeo.provinces = Object.fromEntries(Object.entries(STATE.mapGeo.provinces)
      .map(([name, polygon]) => [aliases[name] || name, polygon]));
  }
  if (json.status !== "ok") {
    STATE.data = null;
    STATE.detail = null;
    document.body.classList.add("normalization-unavailable");
    const status = document.getElementById("normalizationStatus");
    status.hidden = false;
    status.textContent = json.message;
    document.getElementById("btnCsv").disabled = true;
    return;
  }
  if (json.meta.window !== STATE.window || json.meta.mode !== STATE.mode) return;
  document.body.classList.remove("normalization-unavailable");
  document.getElementById("normalizationStatus").hidden = true;
  document.getElementById("btnCsv").disabled = false;
  STATE.cluster = null;
  document.querySelector(".hero-big-num").textContent = `K = ${json.meta.k}`;
  document.getElementById("clusterPills").innerHTML = '<button class="pill-item active" data-c="all">Semua</button>' +
    json.clusters.map(cl => `<button class="pill-item" data-c="${cl.cluster}">Cluster ${cl.cluster}</button>`).join("");
  if (!json.provinces.some(p => p.province === STATE.prov)) STATE.prov = json.provinces[0].province;
  STATE.data = json;
  populateDropdown(json.provinces);
  await selectProvince(STATE.prov, false);
  renderAll();
}

let provinceRequest = 0;
async function selectProvince(provName, redraw = true) {
  const requestId = ++provinceRequest;
  const query = new URLSearchParams({name: provName, window: STATE.window, mode: STATE.mode});
  let json;
  try {
    const res = await fetch(`/api/province?${query}`);
    json = await res.json();
    if (!res.ok || json.status !== "ok") throw new Error(json.message || "Data provinsi gagal dimuat.");
  } catch (error) {
    if (requestId !== provinceRequest) return;
    const status = document.getElementById("normalizationStatus");
    status.hidden = false;
    status.textContent = `Gagal memuat ${provName}: ${error.message}. Silakan pilih kembali.`;
    return;
  }
  if (requestId !== provinceRequest || json.mode !== STATE.mode || json.window !== STATE.window) return;
  document.getElementById("normalizationStatus").hidden = true;
  STATE.prov = provName;
  const dd = document.getElementById("provDropdown");
  if (dd && dd.value !== provName) dd.value = provName;
  document.querySelectorAll(".lbl-prov").forEach((el) => (el.textContent = provName));

  STATE.detail = json;
  const slider = document.getElementById("ripsSlider");
  slider.max = Math.max(...json.tda.h0_diagram.map(pair => pair[1]), ...json.tda.h1_diagram.map(pair => pair[1]), 0.01);
  slider.step = slider.max / 200;
  STATE.eps = Math.min(STATE.eps, Number(slider.max));
  slider.value = STATE.eps;
  document.getElementById("ripsEpsBadge").textContent = `ε = ${fmt(STATE.eps)}`;
  if (redraw) renderAll();
}

function populateDropdown(provinces) {
  const dd = document.getElementById("provDropdown");
  dd.innerHTML = "";
  [...provinces]
    .sort((a, b) => a.province.localeCompare(b.province))
    .forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.province;
      opt.textContent = `${p.province} · C${p.cluster}`;
      if (p.province === STATE.prov) opt.selected = true;
      dd.appendChild(opt);
    });
}

/* ==========================================================================
   CLUSTER REPRESENTATIVE (MEDOID) HELPER
   Memilih provinsi paling representatif (medoid terdekat ke centroid klaster)
   ========================================================================== */
function getRepresentativeProvince(data, clusterId) {
  if (!data || !clusterId) return null;
  const members = data.provinces.filter((p) => p.cluster === clusterId);
  if (!members.length) return null;
  if (members.length === 1) return members[0];

  const cx = members.reduce((s, p) => s + p.pca_x, 0) / members.length;
  const cy = members.reduce((s, p) => s + p.pca_y, 0) / members.length;

  let best = members[0];
  let bestScore = Infinity;
  members.forEach((p) => {
    const dist = Math.hypot(p.pca_x - cx, p.pca_y - cy);
    // Tie-breaker for 2-member clusters: prefer higher silhouette / peak cases
    const score = dist - (p.silhouette_sample || 0) * 0.02;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  });
  return best;
}

/* ==========================================================================
   MASTER RENDER
   ========================================================================== */
function renderAll() {
  if (!STATE.data) return;
  const d = STATE.data;
  const rec = d.provinces.find((p) => p.province === STATE.prov) || d.provinces[0];
  const repOfRecCluster = getRepresentativeProvince(d, rec.cluster);
  const isRep = repOfRecCluster && repOfRecCluster.province === rec.province;

  // Header & Top Split Hero Cards
  document.getElementById("lblMA").textContent = `MA-${STATE.window}`;
  document.getElementById("heroSilBig").textContent = fmt(d.meta.silhouette_k, 3);
  document.getElementById("heroSubTotal").textContent =
    `${d.meta.total_provinces} Provinsi · ${fmtInt(d.meta.total_days)} Hari · MA-${STATE.window}`;

  document.getElementById("heroProvTau").textContent = `${rec.tau}d`;
  document.getElementById("heroProvName").textContent = isRep ? `${rec.province} · Representatif` : rec.province;
  document.getElementById("heroProvPeak").textContent = `Puncak ${fmtInt(rec.peak_cases)} kasus/hari`;
  document.getElementById("heroProvCluster").textContent = `0${rec.cluster}`;
  document.getElementById("heroProvH1").textContent = `H₁ ${fmt(rec.h1_total, 2)}`;

  // Player text & Editorial Quote
  document.getElementById("playerProvTitle").textContent = isRep ? `${rec.province} (Representatif C${rec.cluster})` : rec.province;
  document.getElementById("playerProvSub").textContent =
    `L1: ${fmt(rec.h1_max_1, 3)}  ·  L2: ${fmt(rec.h1_max_2, 3)}`;
  document.getElementById("btnWaveToggle").textContent =
    STATE.waveMode === "clusters" ? `Mode: Klaster K=${STATE.data.meta.k}` : `Mode: ${rec.province}`;

  const cObj = d.clusters.find((c) => c.cluster === (STATE.cluster || rec.cluster)) || d.clusters[0];
  const repObj = getRepresentativeProvince(d, cObj.cluster);
  document.getElementById("editorialQuoteText").textContent = cObj.interpretation;
  document.getElementById("editorialQuoteFooter").textContent =
    `Cluster ${cObj.cluster} (${cObj.count} Provinsi) · Representatif: ${repObj ? repObj.province : "-"} · Rata τ = ${cObj.avg_tau} hari`;

  // Circular Ring Gauge (Merged into Split Hero 1 for spacious 6-card layout)
  const shareTarget = STATE.cluster
    ? d.clusters.find((c) => c.cluster === STATE.cluster)
    : [...d.clusters].sort((a, b) => b.count - a.count)[0];
  renderMinimalRing(
    "svgRingShare",
    Math.round(shareTarget.share_pct),
    `Cluster ${shareTarget.cluster} (${shareTarget.count})`,
    "lblRingShare"
  );

  // Overview Bento Visualizations
  renderIndonesiaGlassMap(d);
  if (STATE.overviewSubTab === "keval") renderKEvalMinimal(d);
  renderCleanProvinceList(d);
  renderMistyMountainWaves(d);

  // Secondary Views
  if (STATE.view === "preprocessing") renderPrepView();
  if (STATE.view === "pointcloud") renderPointCloudView();
  if (STATE.view === "rips") renderRipsView();
  if (STATE.view === "clusters") renderClustersView(d);
}

/* ==========================================================================
   MINIMAL RING GAUGE (Exact "75% Battery" Aesthetic from Reference)
   ========================================================================== */
function renderMinimalRing(elId, pct, caption, lblId) {
  const el = document.getElementById(elId);
  if (!el) return;
  const c = themeColors();
  const R = 38;
  const circ = 2 * Math.PI * R;
  const dash = (Math.max(4, Math.min(100, pct)) / 100) * circ;

  el.innerHTML = `
    <svg viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="${R}" fill="none" stroke="${c.ringTrack}" stroke-width="5.5"/>
      <circle cx="48" cy="48" r="${R}" fill="none" stroke="${c.ringStroke}" stroke-width="5.5"
        stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}"
        stroke-linecap="round" transform="rotate(-90 48 48)"/>
      <text x="48" y="54" text-anchor="middle" font-size="19" font-weight="400" fill="${c.text}">${pct}%</text>
    </svg>
  `;
  const lbl = document.getElementById(lblId);
  if (lbl) lbl.textContent = caption;
}

/* ==========================================================================
   INDONESIA 34-PROVINCE CHOROPLETH MAP (Official Administrative Boundaries)
   ========================================================================== */
function renderIndonesiaGlassMap(data) {
  const stage = document.getElementById("mapStage");
  if (!STATE.mapGeo) {
    stage.innerHTML = `<div style="color:var(--text-muted);font-size:0.82rem">Memuat peta administratif 34 provinsi...</div>`;
    return;
  }

  const c = themeColors();
  const geo = STATE.mapGeo;
  const provByName = Object.fromEntries(data.provinces.map((p) => [p.province, p]));
  const repSet = new Set(data.clusters.map(cl => cl.cluster).map((cid) => getRepresentativeProvince(data, cid)?.province));

  document.getElementById("mapStatusBadge").textContent =
    STATE.cluster ? `Cluster 0${STATE.cluster}` : "34 Provinsi · Choropleth";

  const strokeDefault = c.dark ? "rgba(10, 15, 24, 0.78)" : "rgba(255, 255, 255, 0.85)";
  const tinyProvs = new Set(["DKI Jakarta", "DI Yogyakarta", "Bali", "Kepulauan Bangka Belitung", "Kepulauan Riau", "Gorontalo"]);

  let polysSvg = "";
  let markersSvg = "";
  let activeOverlay = "";

  // Render non-active polygons first, active province polygon on top for crisp border
  const provNames = Object.keys(geo.provinces).sort((a, b) => (a === STATE.prov ? 1 : b === STATE.prov ? -1 : 0));

  provNames.forEach((pName) => {
    const shape = geo.provinces[pName];
    const rec = provByName[pName];
    if (!rec) return;

    const col = c.clusters[rec.cluster];
    const dimmed = STATE.cluster && STATE.cluster !== rec.cluster;
    const isAct = pName === STATE.prov;
    const isRep = repSet.has(pName);

    const fillOpacity = dimmed ? 0.14 : isAct ? 1.0 : c.dark ? 0.72 : 0.82;
    const strokeCol = isAct ? "#ffffff" : strokeDefault;
    const strokeW = isAct ? 1.9 : 0.75;

    polysSvg += `
      <path class="prov-poly" data-prov="${pName}" d="${shape.d}"
        fill="${col}" fill-opacity="${fillOpacity}"
        stroke="${strokeCol}" stroke-width="${strokeW}"
        stroke-linejoin="round"
        style="${isAct ? `filter:drop-shadow(0 0 8px ${col})` : ""}" />
    `;

    // Easy clickable subtle marker for tiny/archipelago provinces (Jakarta, DIY, Bali, Kepri, etc.)
    if (pName === "DKI Jakarta" && !isAct) {
      // A labelled marker keeps Jakarta visible at national-map scale.
      const labelX = shape.cx + 30, labelY = shape.cy + 30;
      markersSvg += `
        <g class="prov-poly" data-prov="${pName}" style="cursor:pointer" opacity="${dimmed ? 0.45 : 1}">
          <path d="M${shape.cx},${shape.cy} L${labelX},${labelY + 12}" fill="none" stroke="${col}" stroke-width="2"/>
          <circle cx="${shape.cx}" cy="${shape.cy}" r="11" fill="${col}" fill-opacity="0.22"/>
          <circle cx="${shape.cx}" cy="${shape.cy}" r="7" fill="${col}" stroke="#ffffff" stroke-width="2"/>
          <rect x="${labelX}" y="${labelY}" width="130" height="24" rx="12" fill="${c.dark ? '#172334' : '#ffffff'}" stroke="${col}" stroke-width="1.5"/>
          <circle cx="${labelX + 12}" cy="${labelY + 12}" r="4" fill="${col}"/>
          <text x="${labelX + 22}" y="${labelY + 16}" fill="${c.text}" font-size="11" font-weight="600">DKI Jakarta · C${rec.cluster}</text>
        </g>`;
    } else if (tinyProvs.has(pName) && !isAct && !dimmed) {
      markersSvg += `
        <circle class="prov-poly" data-prov="${pName}" cx="${shape.cx}" cy="${shape.cy}" r="3.4"
          fill="${col}" stroke="#ffffff" stroke-width="0.9" opacity="0.9"/>
      `;
    }

    // Active province animated beacon + glass pill callout
    if (isAct) {
      const lx = Math.max(76, Math.min(824, shape.cx));
      const ly = Math.max(30, shape.cy - 18);
      const labelTxt = `${pName}${isRep ? " ★" : ""}`;
      const pillW = Math.max(76, labelTxt.length * 6.8 + 22);
      activeOverlay = `
        <g pointer-events="none">
          <circle cx="${shape.cx}" cy="${shape.cy}" r="5" fill="none" stroke="#ffffff" stroke-width="1.6">
            <animate attributeName="r" from="4" to="19" dur="1.9s" repeatCount="indefinite"/>
            <animate attributeName="opacity" from="0.95" to="0" dur="1.9s" repeatCount="indefinite"/>
          </circle>
          <circle cx="${shape.cx}" cy="${shape.cy}" r="${pName === 'DKI Jakarta' ? 9 : 5.5}" fill="${col}" stroke="#ffffff" stroke-width="2"/>
          <rect x="${lx - pillW / 2}" y="${ly - 14}" width="${pillW}" height="20" rx="10"
            fill="${c.dark ? "rgba(12,20,34,0.88)" : "rgba(255,255,255,0.92)"}"
            stroke="${c.accent}" stroke-width="1"/>
          <text x="${lx}" y="${ly - 0.5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${c.text}">${labelTxt}</text>
        </g>
      `;
    }
  });

  // Minimal corner legend inside SVG viewBox (900 x 350)
  const legendSvg = `
    <g transform="translate(18, 326)" font-family="'Plus Jakarta Sans', sans-serif" font-size="10.5" font-weight="500" fill="${c.sub}">
      ${data.clusters.map((cl, i) => `<circle cx="${6 + i*105}" cy="0" r="4.5" fill="${c.clusters[cl.cluster]}"/><text x="${16+i*105}" y="4">Cluster ${cl.cluster}</text>`).join("")}
    </g>
  `;

  stage.innerHTML = `
    <svg viewBox="${geo.viewBox}" preserveAspectRatio="xMidYMid meet">
      <g>${polysSvg}</g>
      <g>${markersSvg}</g>
      ${activeOverlay}
      ${legendSvg}
    </svg>
  `;

  stage.querySelectorAll(".prov-poly").forEach((el) => {
    const pName = el.getAttribute("data-prov");
    const rec = provByName[pName];
    if (!rec) return;
    el.addEventListener("mousemove", (e) => {
      const isRep = repSet.has(pName);
      showTip(
        e,
        `<div style="font-weight:600;margin-bottom:3px">${rec.province}${isRep ? " ★ Representatif" : ""}</div>` +
        `Klaster: <b>Cluster 0${rec.cluster}</b> (${rec.region})<br/>` +
        `Time Delay τ (AMI): <b>${rec.tau} hari</b><br/>` +
        `H₁ L1: <b>${fmt(rec.h1_max_1)}</b> · Total: <b>${fmt(rec.h1_total)}</b><br/>` +
        `Puncak Harian: <b>${fmtInt(rec.peak_cases)} kasus</b>`
      );
    });
    el.addEventListener("mouseleave", hideTip);
    el.addEventListener("click", () => selectProvince(pName));
  });
}

/* ==========================================================================
   MINIMAL OPTIMAL K = 3 CURVE (Combined Silhouette + Elbow WCSS on Overview)
   ========================================================================== */
function evaluationChart(id, data, metrics) {
  const canvas = document.getElementById(id);
  if (!canvas || !canvas.parentElement || canvas.parentElement.clientWidth < 10) return;
  const { ctx, w, h } = initCanvas(canvas);
  const colors = themeColors();
  const rows = data.k_evaluation;
  const pL = 52, pR = 22, pT = 36, pB = 38;
  const pw = w - pL - pR, ph = h - pT - pB;
  const maximum = Math.max(0.01, ...rows.flatMap((r) => metrics.map((m) => r[m]))) * 1.12;
  const minimum = Math.min(0, ...rows.flatMap((r) => metrics.map((m) => r[m])));
  const x = (i) => pL + (i * pw) / Math.max(1, rows.length - 1);
  const y = (v) => pT + ph - ((v - minimum) / (maximum - minimum)) * ph;

  const yTicks = makeNumericTicks(minimum, maximum, 4, y, 2);
  const xTicks = rows.map((r, i) => ({ pos: x(i), label: `K=${r.k}` }));
  const yTitle = metrics.length === 1 ? (metrics[0] === "dbi" ? "DBI" : "Silhouette") : "Skor";
  drawAxes(ctx, { pL, pT, pw, ph, xTicks, yTicks, xTitle: "Jumlah Klaster (K)", yTitle, c: colors });

  ctx.textAlign = "center";
  ctx.font = "500 10.5px 'Plus Jakarta Sans', sans-serif";
  metrics.forEach((metric, j) => {
    const seriesColor = metric === "dbi" ? PLOT.ward : PLOT.orange;
    ctx.strokeStyle = seriesColor;
    ctx.fillStyle = seriesColor;
    ctx.fillText(metric === "dbi" ? "DBI" : "Silhouette", pL + 42 + j * 96, 16);
    ctx.lineWidth = 2;
    ctx.beginPath();
    rows.forEach((r, i) => (i ? ctx.lineTo(x(i), y(r[metric])) : ctx.moveTo(x(i), y(r[metric]))));
    ctx.stroke();
    rows.forEach((r, i) => {
      const opt = r.k === data.meta.k;
      ctx.beginPath();
      ctx.arc(x(i), y(r[metric]), opt ? 5.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (opt) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = seriesColor;
        ctx.lineWidth = 2;
      }
      ctx.font = `${opt ? "600" : "400"} 10px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(fmt(r[metric], 3), x(i), y(r[metric]) + (j ? 15 : -9));
    });
  });
}
function renderKEvalMinimal(data) {
  evaluationChart("canvasKEval", data, ["silhouette", "dbi"]);
}

function renderCleanProvinceList(data) {
  const c = themeColors();
  const q = STATE.searchQuery.toLowerCase();
  let list = data.provinces.filter(
    (p) => (!STATE.cluster || p.cluster === STATE.cluster) && p.province.toLowerCase().includes(q)
  );
  list.sort((a, b) => b.h1_total - a.h1_total);

  const repSet = new Set(data.clusters.map(cl => cl.cluster).map((cid) => getRepresentativeProvince(data, cid)?.province));
  document.getElementById("listCountChip").textContent = list.length;
  const ul = document.getElementById("cleanProvList");
  ul.innerHTML = list.map((p) => `
    <li class="${p.province === STATE.prov ? "selected" : ""}" data-prov="${p.province}">
      <div class="bullet-left">
        <i class="dot" style="background:${c.clusters[p.cluster]}"></i>
        <span>${p.province}${repSet.has(p.province) ? " ★" : ""}</span>
      </div>
      <span style="font-weight:500;color:${c.text}">${fmt(p.h1_total, 2)}</span>
    </li>
  `).join("");

  ul.querySelectorAll("li").forEach((li) => {
    li.addEventListener("click", () => selectProvince(li.getAttribute("data-prov")));
  });
}

/* ==========================================================================
   CALM LAYERED MISTY MOUNTAIN WAVE TRAJECTORIES
   ========================================================================== */
function renderMistyMountainWaves(data) {
  const canvas = document.getElementById("canvasWaveMountain");
  if (!canvas) return;
  const { ctx, w, h } = initCanvas(canvas, 440, 175);
  const c = themeColors();
  const pL = 50, pR = 14, pT = 16, pB = 36;
  const pw = w - pL - pR, ph = h - pT - pB;

  let dates = data.dates_compact;
  let layers = [];

  if (STATE.waveMode === "province" && STATE.detail) {
    const ts = STATE.detail.timeseries;
    dates = ts[`dates_ma${STATE.window}`] || ts.dates_ma15;
    const off = Math.max(0, ts.ma7.length - dates.length);
    layers = [
      { vals: ts.ma7.slice(off / 2, off / 2 + dates.length), col: PLOT.orange, alpha: 0.16 },
      { vals: ts[`ma${STATE.window}`] || ts.ma15, col: STATE.window === 7 ? PLOT.orange : PLOT.green, alpha: 0.34 },
    ];
  } else {
    layers = data.clusters.map((cl) => ({
      vals: data.cluster_trajectories[cl.cluster],
      col: c.clusters[cl.cluster],
      alpha: 0.22,
    }));
  }

  const maxV = Math.max(...layers.flatMap((l) => l.vals), 0.1) * 1.1;
  const minV = Math.min(0, ...layers.flatMap((l) => l.vals));
  const n = Math.max(dates.length, 2);
  const xAt = (i) => pL + (i / (n - 1)) * pw;
  const yAt = (v) => pT + ph - ((v - minV) / (maxV - minV)) * ph;

  drawAxes(ctx, {
    pL, pT, pw, ph,
    xTicks: makeYearTicks(dates, xAt),
    yTicks: makeNumericTicks(minV, maxV, 3, yAt, maxV >= 10 ? 0 : 1),
    xTitle: "Tahun",
    yTitle: "Kasus / 100rb",
    c,
  });

  layers.forEach((l) => {
    if (!l.vals.length) return;
    const grad = ctx.createLinearGradient(0, pT, 0, pT + ph);
    grad.addColorStop(0, l.col);
    grad.addColorStop(1, "transparent");

    ctx.save();
    ctx.globalAlpha = l.alpha;
    ctx.beginPath();
    ctx.moveTo(xAt(0), pT + ph);
    l.vals.forEach((v, i) => ctx.lineTo(xAt(i), yAt(v)));
    ctx.lineTo(xAt(l.vals.length - 1), pT + ph);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    l.vals.forEach((v, i) => (i === 0 ? ctx.moveTo(xAt(i), yAt(v)) : ctx.lineTo(xAt(i), yAt(v))));
    ctx.strokeStyle = l.col;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  });
}

/* ==========================================================================
   MEDIA-PLAYER ARTWORK LIVE ORBIT ANIMATION LOOP (60 FPS)
   ========================================================================== */
let lastRipsFrame = 0;
function animateLoop(timestamp = 0) {
  if (STATE.view === "overview" && STATE.detail) {
    const canvas = document.getElementById("canvasMiniOrbit");
    if (canvas) {
      const { ctx, w, h } = initCanvas(canvas, 380, 245);
      const c = themeColors();

      // Subtle misty mountain silhouette inside artwork (calm minimal aesthetic)
      ctx.fillStyle = c.dark ? "rgba(255,255,255,0.035)" : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.lineTo(w * 0.28, h * 0.56);
      ctx.lineTo(w * 0.56, h * 0.72);
      ctx.lineTo(w * 0.82, h * 0.50);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      const pc = STATE.detail.tda.point_cloud;
      const tau = STATE.detail.tda.tau;
      if (pc && pc.length > 2) {
        const padL = 50, padR = 16, padT = 14, padB = 36;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const maxC = Math.max(...pc.flat(), 0.05) * 1.06;
        const minC = Math.min(0, ...pc.flat());
        const sx = (v) => padL + ((v - minC) / (maxC - minC)) * plotW;
        const sy = (v) => padT + plotH - ((v - minC) / (maxC - minC)) * plotH;

        // Crisp subtle coordinate gridlines + numeric ticks
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.lineWidth = 0.8;
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.font = "400 9px 'Plus Jakarta Sans', sans-serif";
        for (let g = 0; g <= 3; g++) {
          const val = minC + (g / 3) * (maxC - minC);
          const gy = sy(val);
          const gx = sx(val);
          ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, padT + plotH); ctx.stroke();
          const lbl = maxC >= 10 ? val.toFixed(0) : val.toFixed(2);
          ctx.textAlign = "right";
          ctx.fillText(lbl, padL - 6, gy + 3);
          ctx.textAlign = "center";
          ctx.fillText(lbl, gx, padT + plotH + 12);
        }

        // Full phase-space trajectory curve (crisp & readable)
        ctx.beginPath();
        pc.forEach((pt, i) => (i === 0 ? ctx.moveTo(sx(pt[0]), sy(pt[1])) : ctx.lineTo(sx(pt[0]), sy(pt[1]))));
        ctx.strokeStyle = PLOT.blue;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Point cloud subtle nodes
        ctx.fillStyle = PLOT.blue;
        for (let i = 0; i < pc.length; i += 2) {
          ctx.beginPath();
          ctx.arc(sx(pc[i][0]), sy(pc[i][1]), 1.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Animated glowing comet tail tracing epidemic loops
        const head = Math.floor(STATE.orbitTick) % pc.length;
        const tailLen = 36;
        for (let t = tailLen; t >= 1; t--) {
          const i1 = (head - t + pc.length) % pc.length;
          const i2 = (head - t + 1 + pc.length) % pc.length;
          if (Math.abs(i2 - i1) > 2) continue;
          ctx.beginPath();
          ctx.moveTo(sx(pc[i1][0]), sy(pc[i1][1]));
          ctx.lineTo(sx(pc[i2][0]), sy(pc[i2][1]));
          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = ((tailLen - t) / tailLen) * 0.95;
          ctx.lineWidth = 3.0;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Glowing comet head
        const hx = sx(pc[head][0]), hy = sy(pc[head][1]);
        ctx.beginPath();
        ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "rgba(255,255,255,0.9)";
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Clean axis labels x(t) and x(t + tau)
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.font = "500 10px 'Plus Jakarta Sans', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("x(t)", padL + plotW / 2, h - 9);
        ctx.save();
        ctx.translate(14, padT + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(`x(t + ${tau})`, 0, 0);
        ctx.restore();

        const dates = STATE.detail.timeseries[`dates_ma${STATE.window}`];
        const dt = dates[Math.min(dates.length - 1, head * 2)] || "";
        document.getElementById("orbitDateBadge").textContent = dt.slice(0, 7);
      }
    }
    if (STATE.orbitPlaying) STATE.orbitTick += 1.25;
  }

  if (STATE.ripsPlaying && STATE.view === "rips" && timestamp - lastRipsFrame >= 50) {
    lastRipsFrame = timestamp;
    const slider = document.getElementById("ripsSlider");
    STATE.eps += Number(slider.step);
    if (STATE.eps > Number(slider.max)) STATE.eps = 0;
    document.getElementById("ripsSlider").value = STATE.eps.toFixed(3);
    document.getElementById("ripsEpsBadge").textContent = `ε = ${STATE.eps.toFixed(3)}`;
    renderRipsView();
  }

  requestAnimationFrame(animateLoop);
}

/* ==========================================================================
   SECONDARY VIEWS (PREPROCESSING, POINT CLOUD, VIETORIS-RIPS, CLUSTERS)
   ========================================================================== */
function renderPrepView() {
  if (!STATE.detail) return;
  const ts = STATE.detail.timeseries;
  const sum = STATE.detail.summary;
  const c = themeColors();
  document.getElementById("prepPeakTag").textContent = `Puncak: ${fmtInt(sum.peak_cases)} (${sum.peak_date})`;

  const c1 = document.getElementById("canvasPrepRaw");
  if (c1) {
    const { ctx, w, h } = initCanvas(c1, 520, 340);
    const pL = 62, pR = 18, pT = 18, pB = 38, pw = w - pL - pR, ph = h - pT - pB;
    const maxR = Math.max(...ts.raw_cases, 1) * 1.08;
    const xAt = (i) => pL + (i / (ts.raw_cases.length - 1)) * pw;
    const yAt = (v) => pT + ph - (v / maxR) * ph;

    drawAxes(ctx, {
      pL, pT, pw, ph,
      xTicks: makeYearTicks(ts.dates_raw, xAt),
      yTicks: makeNumericTicks(0, maxR, 4, yAt, 0),
      xTitle: "Tahun",
      yTitle: "Kasus Harian",
      c,
    });

    ctx.beginPath();
    ts.raw_cases.forEach((v, i) => (i === 0 ? ctx.moveTo(xAt(i), yAt(v)) : ctx.lineTo(xAt(i), yAt(v))));
    ctx.strokeStyle = "rgba(31,119,180,0.4)";
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  const c2 = document.getElementById("canvasPrepSmooth");
  if (c2) {
    const { ctx, w, h } = initCanvas(c2, 520, 340);
    const pL = 54, pR = 18, pT = 26, pB = 38, pw = w - pL - pR, ph = h - pT - pB;
    const maxM = Math.max(...ts.ma7, ...ts.ma15, 0.05) * 1.08;
    const minM = Math.min(0, ...ts.ma7, ...ts.ma15);
    const xAtM7 = (i) => pL + (i / Math.max(1, ts.ma7.length - 1)) * pw;
    const xAtM15 = (i) => pL + (i / Math.max(1, ts.ma15.length - 1)) * pw;
    const yAt = (v) => pT + ph - ((v - minM) / (maxM - minM)) * ph;

    drawAxes(ctx, {
      pL, pT, pw, ph,
      xTicks: makeYearTicks(ts.dates_ma15, xAtM15),
      yTicks: makeNumericTicks(minM, maxM, 4, yAt, maxM >= 10 ? 0 : 1),
      xTitle: "Tahun",
      yTitle: "Kasus / 100rb",
      c,
    });

    ctx.beginPath();
    ts.ma7.forEach((v, i) => (i === 0 ? ctx.moveTo(xAtM7(i), yAt(v)) : ctx.lineTo(xAtM7(i), yAt(v))));
    ctx.strokeStyle = PLOT.orange;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ts.ma15.forEach((v, i) => (i === 0 ? ctx.moveTo(xAtM15(i), yAt(v)) : ctx.lineTo(xAtM15(i), yAt(v))));
    ctx.strokeStyle = PLOT.green;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.font = "500 10.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = PLOT.orange; ctx.fillText("— MA-7 Hari", pL + 10, 15);
    ctx.fillStyle = PLOT.green; ctx.fillText("— MA-15 Hari", pL + 105, 15);
  }
}

function renderPointCloudView() {
  if (!STATE.detail) return;
  const tda = STATE.detail.tda;
  const c = themeColors();
  document.getElementById("amiTauTag").textContent = `τ = ${tda.tau} hari`;

  const cAmi = document.getElementById("canvasAmiCurve");
  if (cAmi) {
    const { ctx, w, h } = initCanvas(cAmi, 520, 360);
    const pL = 56, pR = 20, pT = 22, pB = 40, pw = w - pL - pR, ph = h - pT - pB;
    const maxA = Math.max(...tda.ami, 0.1) * 1.08;
    const xAt = (i) => pL + (i / Math.max(1, tda.ami.length - 1)) * pw;
    const yAt = (v) => pT + ph - (v / maxA) * ph;

    const lagTicks = [];
    for (let lg = 0; lg < tda.ami.length; lg += 10) {
      lagTicks.push({ pos: xAt(lg), label: String(lg + 1) });
    }
    drawAxes(ctx, {
      pL, pT, pw, ph,
      xTicks: lagTicks,
      yTicks: makeNumericTicks(0, maxA, 4, yAt, 2),
      xTitle: "Time Delay τ (hari)",
      yTitle: "AMI",
      c,
    });

    const yTh = yAt(tda.ami_threshold);
    ctx.beginPath();
    ctx.moveTo(pL, yTh); ctx.lineTo(w - pR, yTh);
    ctx.strokeStyle = PLOT.threshold;
    ctx.setLineDash([4, 4]);
    ctx.stroke();

    ctx.fillStyle = c.sub;
    ctx.font = "400 9.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`1/e (${tda.ami_threshold.toFixed(2)})`, w - pR - 4, yTh - 5);

    const xT = xAt(tda.tau - 1);
    ctx.beginPath();
    ctx.moveTo(xT, pT); ctx.lineTo(xT, pT + ph);
    ctx.strokeStyle = PLOT.tau;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    tda.ami.forEach((v, i) => (i === 0 ? ctx.moveTo(xAt(i), yAt(v)) : ctx.lineTo(xAt(i), yAt(v))));
    ctx.strokeStyle = PLOT.blue;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(xT, yAt(tda.ami[tda.tau - 1] || 0), 5.5, 0, Math.PI * 2);
    ctx.fillStyle = PLOT.tau;
    ctx.fill();

    ctx.fillStyle = c.text;
    ctx.textAlign = "left";
    ctx.font = "500 11px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(`τ = ${tda.tau} hari`, Math.min(w - pR - 64, xT + 8), pT + 18);
  }

  const cTak = document.getElementById("canvasTakens2D");
  if (cTak) drawEmbedding(cTak, tda, c);
}

// The time trajectory stays identical in both views, even during filtration.
function drawEmbedding(canvas, tda, c, eps = 0) {
  const { ctx, w, h } = initCanvas(canvas, 560, 440);
  const pc = tda.point_cloud;
  const pL = 56, pR = 22, pT = 18, pB = 42;
  const pw = w - pL - pR, ph = h - pT - pB;
  const maxC = Math.max(...pc.flat(), 0.05) * 1.06;
  const minC = Math.min(0, ...pc.flat());
  const sx = (v) => pL + ((v - minC) / (maxC - minC)) * pw;
  const sy = (v) => pT + ph - ((v - minC) / (maxC - minC)) * ph;
  const dec = maxC >= 10 ? 0 : 2;

  drawAxes(ctx, {
    pL, pT, pw, ph,
    xTicks: makeNumericTicks(minC, maxC, 4, sx, dec),
    yTicks: makeNumericTicks(minC, maxC, 4, sy, dec),
    xTitle: "x(t)",
    yTitle: `x(t + ${tda.tau})`,
    c,
  });

  if (eps > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(pL, pT, pw, ph);
    ctx.clip();
    drawRipsOverlay(ctx, getRipsGeometry(pc), eps, sx, sy, pw, ph, maxC - minC, c);
    ctx.restore();
  }

  ctx.beginPath();
  pc.forEach((pt, i) => (i === 0 ? ctx.moveTo(sx(pt[0]), sy(pt[1])) : ctx.lineTo(sx(pt[0]), sy(pt[1]))));
  ctx.strokeStyle = PLOT.blue;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // The notebook shows green, blue and cyan snapshots. Use relative
  // stages because each province has a different epsilon range.
  const progress = eps > 0 ? eps / Number(document.getElementById("ripsSlider").max) : 0;
  let pointColor = PLOT.blue;
  if (progress > 0 && progress <= 1 / 3) pointColor = PLOT.green;
  if (progress > 2 / 3) pointColor = PLOT.cyan;
  pc.forEach((pt) => {
    ctx.beginPath();
    ctx.arc(sx(pt[0]), sy(pt[1]), 2.5, 0, Math.PI * 2);
    ctx.fillStyle = pointColor;
    ctx.globalAlpha = 0.72;
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

const ripsGeometryCache = new WeakMap();
function getRipsGeometry(pc) {
  if (ripsGeometryCache.has(pc)) return ripsGeometryCache.get(pc);

  // Farthest-first selection keeps isolated peaks and loops in the overlay.
  // Only the overlay is sampled. Persistence and Betti use the original diagrams.
  const pts = [];
  const nearest = new Float64Array(pc.length).fill(Infinity);
  let next = 0;
  while (next >= 0 && pts.length < Math.min(250, pc.length)) {
    const p = pc[next];
    pts.push(p);
    next = -1;
    let farthest = 0;
    for (let i = 0; i < pc.length; i++) {
      const d2 = (pc[i][0] - p[0]) ** 2 + (pc[i][1] - p[1]) ** 2;
      nearest[i] = Math.min(nearest[i], d2);
      if (nearest[i] > farthest) {
        farthest = nearest[i];
        next = i;
      }
    }
  }

  // Keep a sparse illustration at each spatial scale. Precompute births
  // once, including the closing edge of every displayed triangle.
  const edges = new Map(), faces = [];
  function edge(i, j) {
    const key = Math.max(i, j) * pts.length + Math.min(i, j);
    if (!edges.has(key)) {
      const birth = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      edges.set(key, {i, j, birth});
    }
    return edges.get(key).birth;
  }
  pts.forEach(([x, y], i) => {
    const neighbors = pts.slice(0, i)
      .map(([u, v], j) => ({j, d2: (u - x) ** 2 + (v - y) ** 2}))
      .sort((a, b) => a.d2 - b.d2).slice(0, 4);
    neighbors.forEach(({j}, n) => {
      const ij = edge(i, j);
      for (let a = 0; a < n; a++) {
        const k = neighbors[a].j;
        const birth = Math.max(ij, edge(i, k), edge(j, k));
        // Consistent winding prevents overlapping faces cancelling in a single fill.
        const cross = (pts[j][0] - x) * (pts[k][1] - y) - (pts[j][1] - y) * (pts[k][0] - x);
        if (cross !== 0) faces.push({i, j: cross > 0 ? j : k, k: cross > 0 ? k : j, birth});
      }
    });
  });
  const geometry = {pts, edges: [...edges.values()], faces};
  ripsGeometryCache.set(pc, geometry);
  return geometry;
}

function drawRipsOverlay(ctx, {pts, edges, faces}, eps, sx, sy, pw, ph, range, c) {
  const pixels = pts.map(([x, y]) => [sx(x), sy(y)]);
  const rx = eps * pw / (2 * range), ry = eps * ph / (2 * range);
  ctx.fillStyle = ctx.strokeStyle = PLOT.cyan;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [x, y] of pixels) {
    ctx.moveTo(x + rx, y);
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  }
  ctx.globalAlpha = 0.06;
  ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.stroke();

  ctx.beginPath();
  ctx.fillStyle = PLOT.orange;
  for (const {i, j, k, birth} of faces) {
    if (birth > eps) continue;
    ctx.moveTo(...pixels[i]);
    ctx.lineTo(...pixels[j]);
    ctx.lineTo(...pixels[k]);
    ctx.closePath();
  }
  ctx.globalAlpha = 0.20;
  ctx.fill();

  ctx.beginPath();
  for (const {i, j, birth} of edges) {
    if (birth > eps) continue;
    ctx.moveTo(...pixels[i]);
    ctx.lineTo(...pixels[j]);
  }
  // Black edges need a light outline against the dark dashboard.
  if (c.dark) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
  }
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = 0.9;
  ctx.stroke();
}

function renderRipsView() {
  if (!STATE.detail) return;
  const tda = STATE.detail.tda;
  const eps = STATE.eps;
  const c = themeColors();

  const b0 = 1 + tda.h0_diagram.filter(([, d]) => d > eps).length;
  const b1 = tda.h1_diagram.filter(([b, d]) => b <= eps && eps < d).length;
  document.getElementById("betti0Val").textContent = b0;
  document.getElementById("betti1Val").textContent = b1;

  const cSim = document.getElementById("canvasRipsSim");
  if (cSim) drawEmbedding(cSim, tda, c, eps);

  const cBar = document.getElementById("canvasRipsBarcode");
  if (cBar) {
    const { ctx, w, h } = initCanvas(cBar, 520, 380);
    const maxS = Number(document.getElementById("ripsSlider").max);
    const dSize = Math.min(w * 0.40, h - 76);
    const dx0 = 48, dy0 = (h - dSize) / 2 - 6;
    const mx = (v) => dx0 + (Math.min(maxS, v) / maxS) * dSize;
    const my = (v) => dy0 + dSize - (Math.min(maxS, v) / maxS) * dSize;
    const decS = maxS >= 10 ? 0 : 2;

    drawAxes(ctx, {
      pL: dx0, pT: dy0, pw: dSize, ph: dSize,
      xTicks: makeNumericTicks(0, maxS, 3, mx, decS),
      yTicks: makeNumericTicks(0, maxS, 3, my, decS),
      xTitle: "Birth ε",
      yTitle: "Death ε",
      c,
    });

    ctx.beginPath();
    ctx.moveTo(dx0, dy0 + dSize);
    ctx.lineTo(dx0 + dSize, dy0);
    ctx.strokeStyle = c.dark ? c.text : "#000000";
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    tda.h0_diagram.forEach(([b, d]) => {
      const alive = b <= eps && eps < d;
      ctx.beginPath();
      ctx.arc(mx(b), my(d), alive ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = PLOT.blue;
      ctx.globalAlpha = alive ? 1 : 0.36;
      ctx.fill();
    });

    tda.h1_diagram.forEach(([b, d]) => {
      const alive = b <= eps && eps < d;
      ctx.beginPath();
      ctx.arc(mx(b), my(d), alive ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = PLOT.orange;
      ctx.globalAlpha = alive ? 1 : 0.36;
      ctx.fill();
    });

    ctx.globalAlpha = 1;
    // Barcode on right half
    const bx0 = dx0 + dSize + 34;
    const bw = Math.max(110, w - bx0 - 18);
    const bx = (v) => bx0 + (Math.min(maxS, v) / maxS) * bw;
    drawAxes(ctx, {
      pL: bx0, pT: dy0, pw: bw, ph: dSize,
      xTicks: makeNumericTicks(0, maxS, 3, bx, decS),
      yTicks: [],
      xTitle: "Skala Filtrasi ε",
      c,
    });

    const bars = [
      ...tda.h1_diagram.slice(0, 10).map(([b, d]) => ({ b, d, h1: true })),
      ...tda.h0_diagram.slice(0, 10).map(([b, d]) => ({ b, d, h1: false })),
    ];
    const rh = dSize / Math.max(bars.length, 1);
    bars.forEach((bar, i) => {
      const y = dy0 + i * rh + rh / 2;
      const alive = bar.b <= eps && eps < bar.d;
      ctx.beginPath();
      ctx.moveTo(bx(bar.b), y);
      ctx.lineTo(Math.max(bx(bar.b) + 3, bx(bar.d)), y);
      ctx.strokeStyle = bar.h1 ? PLOT.orange : PLOT.blue;
      ctx.globalAlpha = alive ? 1 : 0.26;
      ctx.lineWidth = alive ? 4.5 : 2.5;
      ctx.lineCap = "round";
      ctx.stroke();
    });

    ctx.globalAlpha = 1;
    const sx = bx(eps);
    ctx.beginPath();
    ctx.moveTo(sx, dy0 - 6);
    ctx.lineTo(sx, dy0 + dSize + 6);
    ctx.strokeStyle = PLOT.ward;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function renderClusterProfileChart(data) {
  const canvas = document.getElementById("canvasClusterProfile");
  if (!canvas || !canvas.parentElement || canvas.parentElement.clientWidth < 10) return;
  const { ctx, w, h } = initCanvas(canvas, 460, 235);
  const c = themeColors();

  const features = [
    { key: "h0_max_death", label: "Epsilon_conn" },
    { key: "h1_max_1", label: "L1" },
    { key: "h1_max_2", label: "L2" },
    { key: "h1_total", label: "TP1" },
  ];
  const clusters = [...data.clusters].sort((a, b) => a.cluster - b.cluster);
  if (!clusters.length) return;

  const avgByCluster = clusters.map((cl) => {
    const members = data.provinces.filter((p) => p.cluster === cl.cluster);
    const denom = Math.max(1, members.length);
    const avgs = {};
    features.forEach((f) => {
      avgs[f.key] = members.reduce((s, p) => s + (Number(p[f.key]) || 0), 0) / denom;
    });
    return { cluster: cl.cluster, avgs };
  });

  const maxPerFeature = {};
  features.forEach((f) => {
    maxPerFeature[f.key] = Math.max(...avgByCluster.map((item) => item.avgs[f.key]), 1e-6);
  });

  const pL = 52, pR = 16, pT = 32, pB = 38;
  const pw = w - pL - pR, ph = h - pT - pB;

  // Legend at top
  ctx.font = "500 10px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "left";
  let lx = pL;
  clusters.forEach((cl) => {
    ctx.fillStyle = c.clusters[cl.cluster] || c.accent;
    ctx.beginPath();
    ctx.arc(lx + 4, 12, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.text;
    const lbl = `C0${cl.cluster}`;
    ctx.fillText(lbl, lx + 12, 15.5);
    lx += 48;
  });

  const groupW = pw / features.length;
  const yTicksPct = [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
    pos: pT + (1 - frac) * ph,
    label: `${Math.round(frac * 100)}%`,
  }));
  const xTicksFeat = features.map((f, fi) => ({
    pos: pL + (fi + 0.5) * groupW,
    label: f.label,
  }));
  drawAxes(ctx, { pL, pT, pw, ph, xTicks: xTicksFeat, yTicks: yTicksPct, xTitle: "Fitur Topologi", yTitle: "Skala (%)", c });

  const innerW = groupW * 0.72;
  const barGap = 4;
  const barW = Math.max(6, Math.min(24, (innerW - barGap * (clusters.length - 1)) / clusters.length));
  const totalBarsW = clusters.length * barW + (clusters.length - 1) * barGap;

  features.forEach((f, fi) => {
    const gx = pL + fi * groupW + (groupW - totalBarsW) / 2;
    clusters.forEach((cl, ci) => {
      const val = avgByCluster[ci].avgs[f.key];
      const norm = Math.max(0.04, val / maxPerFeature[f.key]);
      const bh = norm * ph;
      const bx = gx + ci * (barW + barGap);
      const by = pT + ph - bh;
      const col = c.clusters[cl.cluster] || c.accent;

      ctx.fillStyle = col;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, bh, [5, 5, 2, 2]);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  });
}

function renderClustersView(data) {
  const c = themeColors();

  document.getElementById("clusterCardsRow").innerHTML = data.clusters.map((cl) => {
    const rep = getRepresentativeProvince(data, cl.cluster);
    const members = data.provinces.filter((p) => p.cluster === cl.cluster);
    const avgTp1 = members.length
      ? members.reduce((s, p) => s + (Number(p.h1_total) || 0), 0) / members.length
      : 0;
    const col = c.clusters[cl.cluster] || c.accent;

    return `
      <article class="glass-panel cluster-select-card" data-cid="${cl.cluster}">
        <div class="panel-header">
          <div>
            <div class="panel-title" style="display:flex;align-items:center;gap:8px">
              <i class="dot" style="background:${col}"></i>
              <span>Cluster 0${cl.cluster} · ${cl.count} Provinsi</span>
            </div>
          </div>
          <span class="circle-chip">${Math.round(cl.share_pct)}%</span>
        </div>

        <div class="cluster-stat-strip">
          <span class="soft-badge">Representatif: <strong style="color:var(--text-primary)">${rep ? rep.province : "-"}</strong></span>
          <span class="soft-badge">Rata TP₁: <strong style="color:var(--text-primary)">${fmt(avgTp1, 3)}</strong></span>
          <span class="soft-badge">Rata τ: <strong style="color:var(--text-primary)">${cl.avg_tau} hari</strong></span>
        </div>

        <div class="member-chips">
          ${cl.members.map((m) => `
            <span class="member-chip ${m === STATE.prov ? "active" : ""}" data-prov="${m}">${m}${rep && rep.province === m ? " ★" : ""}</span>
          `).join("")}
        </div>
      </article>
    `;
  }).join("");

  document.querySelectorAll(".cluster-select-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      const chip = e.target.closest(".member-chip");
      if (chip) {
        e.stopPropagation();
        selectProvince(chip.getAttribute("data-prov"));
        return;
      }
      activateClusterAndRepresentative(Number(card.getAttribute("data-cid")));
    });
  });

  // Dedicated DBI & Silhouette Score Charts
  evaluationChart("canvasElbow", data, ["dbi"]);
  document.getElementById("elbowBadge").textContent = fmt(data.meta.dbi_k, 4);
  evaluationChart("canvasSilhouette", data, ["silhouette"]);
  document.getElementById("silBadge").textContent = fmt(data.meta.silhouette_k, 4);

  // PCA 2D
  const cPca = document.getElementById("canvasPca2D");
  if (cPca) {
    const { ctx, w, h } = initCanvas(cPca, 520, 320);
    const pL = 52, pR = 26, pT = 18, pB = 38, pw = w - pL - pR, ph = h - pT - pB;
    const xs = data.provinces.map((p) => p.pca_x);
    const ys = data.provinces.map((p) => p.pca_y);
    const minX = Math.min(...xs) - 0.5, maxX = Math.max(...xs) + 0.7;
    const minY = Math.min(...ys) - 0.5, maxY = Math.max(...ys) + 0.5;
    const sx = (v) => pL + ((v - minX) / (maxX - minX + 1e-6)) * pw;
    const sy = (v) => pT + ph - ((v - minY) / (maxY - minY + 1e-6)) * ph;

    document.getElementById("pcaVarLbl").textContent =
      `PC1 ${data.meta.pca_variance[0]}% · PC2 ${data.meta.pca_variance[1]}%`;

    drawAxes(ctx, {
      pL, pT, pw, ph,
      xTicks: makeNumericTicks(minX, maxX, 4, sx, 1),
      yTicks: makeNumericTicks(minY, maxY, 4, sy, 1),
      xTitle: `PC1 (${data.meta.pca_variance[0]}%)`,
      yTitle: `PC2 (${data.meta.pca_variance[1]}%)`,
      c,
    });

    data.provinces.forEach((p) => {
      const cx = sx(p.pca_x), cy = sy(p.pca_y);
      const act = p.province === STATE.prov;
      ctx.beginPath();
      ctx.arc(cx, cy, act ? 6.5 : 4.6, 0, Math.PI * 2);
      ctx.fillStyle = c.clusters[p.cluster];
      ctx.fill();
      if (act) {
        ctx.strokeStyle = c.text;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = c.sub;
      ctx.font = "400 8.8px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(CODE[p.province] || p.province, cx + 7, cy + 3);
    });
  }

  renderClusterProfileChart(data);

  // Master Table
  const q = STATE.searchQuery.toLowerCase();
  const rows = [...data.provinces]
    .filter((p) => (!STATE.cluster || p.cluster === STATE.cluster) && p.province.toLowerCase().includes(q))
    .sort((a, b) => a.cluster - b.cluster || b.h1_total - a.h1_total);

  const tbody = document.querySelector("#provMasterTable tbody");
  tbody.innerHTML = rows.map((p) => `
    <tr data-prov="${p.province}" class="${p.province === STATE.prov ? "active-row" : ""}">
      <td style="font-weight:500">${p.province}</td>
      <td>${p.region}</td>
      <td>Cluster 0${p.cluster}</td>
      <td>${p.tau}d</td>
      <td>${fmt(p.h0_max_death, 4)}</td>
      <td>${fmt(p.h1_max_1, 4)}</td>
      <td>${fmt(p.h1_max_2, 4)}</td>
      <td>${fmt(p.h1_mean, 4)}</td>
      <td style="font-weight:600">${fmt(p.h1_total, 4)}</td>
      <td>${p.h1_num_loops}</td>
      <td>${fmtInt(p.peak_cases)}</td>
      <td>${fmtInt(p.total_cases)}</td>
    </tr>
  `).join("");

  tbody.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", () => selectProvince(tr.getAttribute("data-prov")));
  });
}

/* ==========================================================================
   INTERACTIVE EVENTS
   ========================================================================== */
document.getElementById("navDock").addEventListener("click", (e) => {
  const btn = e.target.closest(".squircle-btn[data-view]");
  if (!btn) return;
  STATE.view = btn.getAttribute("data-view");
  document.querySelectorAll(".squircle-btn[data-view]").forEach((b) => b.classList.toggle("active", b === btn));
  document.querySelectorAll(".view-section").forEach((s) => s.classList.toggle("active", s.id === `view-${STATE.view}`));
  setTimeout(renderAll, 20);
});

document.getElementById("btnToggleMA").addEventListener("click", () => {
  STATE.window = STATE.window === 15 ? 7 : 15;
  loadDashboard();
});

document.getElementById("btnTheme").addEventListener("click", () => {
  STATE.theme = STATE.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", STATE.theme);
  document.getElementById("iconSun").innerHTML = STATE.theme === "dark"
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  renderAll();
});

document.getElementById("btnCsv").addEventListener("click", () => {
  window.location.href = `/api/export/csv?window=${STATE.window}&mode=${STATE.mode}`;
});

document.getElementById("provDropdown").addEventListener("change", (e) => selectProvince(e.target.value));

const SUBTAB_META = {
  keval: {
    title: "Evaluasi DBI & Silhouette",
    sub: "Evaluasi Ward untuk K = 2–6",
  },
  quote: {
    title: "Wawasan Klaster",
    sub: "Interpretasi topologis & epidemiologis",
  },
  list: {
    title: "Daftar Persistensi Provinsi",
    sub: "Klik provinsi untuk inspeksi · ★ Representatif",
  },
};

function setOverviewSubTab(sub) {
  if (!SUBTAB_META[sub]) return;
  STATE.overviewSubTab = sub;
  document.querySelectorAll("#overviewSubTabs .mini-card-tab").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-sub") === sub);
  });
  ["quote", "keval", "list"].forEach((key) => {
    const pane = document.getElementById(`subpane-${key}`);
    if (pane) pane.classList.toggle("active", key === sub);
  });
  const titleEl = document.getElementById("unifiedCardTitle");
  if (titleEl) titleEl.textContent = SUBTAB_META[sub].title;

  if (sub === "keval" && STATE.data) {
    requestAnimationFrame(() => renderKEvalMinimal(STATE.data));
  }
}

document.getElementById("overviewSubTabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".mini-card-tab[data-sub]");
  if (!btn) return;
  setOverviewSubTab(btn.getAttribute("data-sub"));
});

document.getElementById("quickSearchInput").addEventListener("input", (e) => {
  STATE.searchQuery = e.target.value;
  if (!STATE.data) return;
  if (STATE.view === "overview" && STATE.searchQuery.trim().length > 0 && STATE.overviewSubTab !== "list") {
    setOverviewSubTab("list");
  }
  renderCleanProvinceList(STATE.data);
  if (STATE.view === "clusters") renderClustersView(STATE.data);
});

document.getElementById("quickSearchInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && STATE.data) {
    const q = STATE.searchQuery.toLowerCase();
    const match = STATE.data.provinces.find((p) => p.province.toLowerCase().includes(q));
    if (match) selectProvince(match.province);
  }
});

async function activateClusterAndRepresentative(clusterId) {
  STATE.cluster = clusterId;
  document.querySelectorAll("#clusterPills .pill-item").forEach((b) => {
    const v = b.getAttribute("data-c");
    const isAct = (clusterId === null && v === "all") || Number(v) === clusterId;
    b.classList.toggle("active", isAct);
  });

  if (clusterId !== null && STATE.data) {
    const rep = getRepresentativeProvince(STATE.data, clusterId);
    STATE.waveMode = "province";
    if (rep) {
      await selectProvince(rep.province, true);
      return;
    }
  } else {
    STATE.waveMode = "clusters";
  }
  renderAll();
}

document.getElementById("clusterPills").addEventListener("click", (e) => {
  const btn = e.target.closest(".pill-item");
  if (!btn) return;
  const val = btn.getAttribute("data-c");
  activateClusterAndRepresentative(val === "all" ? null : Number(val));
});

document.getElementById("ringCardShare").addEventListener("click", () => {
  activateClusterAndRepresentative(null);
});

// Media-Player Orbit Transport Controls (Prev / Play-Pause / Next Province)
function stepProvince(delta) {
  if (!STATE.data) return;
  let pool = STATE.data.provinces;
  if (STATE.cluster) pool = pool.filter((p) => p.cluster === STATE.cluster);
  const sorted = [...pool].sort((a, b) => a.province.localeCompare(b.province));
  const idx = Math.max(0, sorted.findIndex((p) => p.province === STATE.prov));
  const next = sorted[(idx + delta + sorted.length) % sorted.length];
  if (next) selectProvince(next.province);
}

document.getElementById("btnPrevProv").addEventListener("click", () => stepProvince(-1));
document.getElementById("btnNextProv").addEventListener("click", () => stepProvince(1));
document.getElementById("btnPlayPauseOrbit").addEventListener("click", () => {
  STATE.orbitPlaying = !STATE.orbitPlaying;
  document.getElementById("iconPauseOrbit").innerHTML = STATE.orbitPlaying
    ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>'
    : '<polygon points="6 4 20 12 6 20"/>';
});

document.getElementById("btnWaveToggle").addEventListener("click", () => {
  STATE.waveMode = STATE.waveMode === "clusters" ? "province" : "clusters";
  document.getElementById("btnWaveToggle").textContent =
    STATE.waveMode === "clusters" ? `Mode: Klaster K=${STATE.data.meta.k}` : `Mode: ${STATE.prov}`;
  if (STATE.data) renderMistyMountainWaves(STATE.data);
});

document.getElementById("ripsSlider").addEventListener("input", (e) => {
  STATE.ripsPlaying = false;
  document.getElementById("lblPlayFiltration").textContent = "Play Filtrasi";
  STATE.eps = parseFloat(e.target.value);
  document.getElementById("ripsEpsBadge").textContent = `ε = ${STATE.eps.toFixed(3)}`;
  renderRipsView();
});

document.getElementById("btnPlayFiltration").addEventListener("click", () => {
  STATE.ripsPlaying = !STATE.ripsPlaying;
  document.getElementById("lblPlayFiltration").textContent = STATE.ripsPlaying ? "Pause" : "Play Filtrasi";
});

window.addEventListener("resize", () => {
  if (STATE.data) renderAll();
});

window.addEventListener("DOMContentLoaded", () => {
  loadDashboard();
  requestAnimationFrame(animateLoop);
});
