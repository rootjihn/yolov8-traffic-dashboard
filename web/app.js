const $ = (id) => document.getElementById(id);

let manifest = [];
let metrics = [];
let chartSummary = null;
let metricByFile = new Map();

let idx = 0;
let playing = false;
let timer = null;

let laneOccChart = null;
let totalOccChart = null;
let laneAvgOccChart = null;
let cumLaneCountChart = null;

function clamp(v, a, b){
  return Math.max(a, Math.min(b, v));
}

function fmtOccRaw(v){
  if (v == null) return "-";
  return `${(Number(v) * 100).toFixed(1)}%`;
}

function gradeFromOcc(occ){
  if (occ == null) return "-";
  if (occ < 0.15) return "FREE";
  if (occ < 0.30) return "SLOW";
  return "CONGESTED";
}

function gradeColor(g){
  if (g === "FREE") return { bg:"rgba(52,211,153,.15)", bd:"rgba(52,211,153,.35)" };
  if (g === "SLOW") return { bg:"rgba(251,191,36,.15)", bd:"rgba(251,191,36,.35)" };
  if (g === "CONGESTED") return { bg:"rgba(255,107,107,.15)", bd:"rgba(255,107,107,.35)" };
  return { bg:"rgba(110,231,255,.12)", bd:"rgba(110,231,255,.25)" };
}

function setBadge(g){
  const b = $("gradeBadge");
  b.textContent = g ?? "-";
  const c = gradeColor(g);
  b.style.background = c.bg;
  b.style.borderColor = c.bd;
}

function laneColors(n){
  const base = [
    "rgba(255, 99, 132, 1)",
    "rgba(54, 162, 235, 1)",
    "rgba(255, 206, 86, 1)",
    "rgba(75, 192, 192, 1)",
    "rgba(153, 102, 255, 1)",
    "rgba(255, 159, 64, 1)"
  ];
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

function transparentLaneColors(n){
  const base = [
    "rgba(255, 99, 132, 0.45)",
    "rgba(54, 162, 235, 0.45)",
    "rgba(255, 206, 86, 0.45)",
    "rgba(75, 192, 192, 0.45)",
    "rgba(153, 102, 255, 0.45)",
    "rgba(255, 159, 64, 0.45)"
  ];
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

function setLaneStrip(m){
  const strip = $("laneStrip");
  strip.innerHTML = "";
  if (!m) return;

  const ln = m.lane_n ?? (m.lane_vehicle_count ? m.lane_vehicle_count.length : 0);
  const counts = m.lane_vehicle_count ?? [];
  const occs = m.lane_occupancy ?? [];
  const cums = m.cum_lane_vehicle_count ?? [];

  for (let k = 0; k < ln; k++){
    const div = document.createElement("div");
    div.className = "lane-pill";
    div.innerHTML = `<b>L${k+1}</b> · now ${counts[k] ?? 0} · occ ${fmtOccRaw(occs[k] ?? 0)} · cum ${cums[k] ?? 0}`;
    strip.appendChild(div);
  }
}

function updateUI(i){
  idx = clamp(i, 0, manifest.length - 1);
  const file = manifest[idx];

  $("frameIdx").textContent = idx;
  $("frameTotal").textContent = Math.max(0, manifest.length - 1);
  $("slider").value = idx;
  $("frameImg").src = `public/frames/${file}`;

  const m = metricByFile.get(file);
  if (m){
    $("vehCount").textContent = m.vehicle_count ?? "-";
    $("laneN").textContent = m.lane_n ?? "-";
    $("occ").textContent = fmtOccRaw(m.occupancy);
    setBadge(m.grade ?? gradeFromOcc(m.occupancy));
    setLaneStrip(m);
  } else {
    $("vehCount").textContent = "-";
    $("laneN").textContent = "-";
    $("occ").textContent = "-";
    setBadge("-");
    $("laneStrip").innerHTML = "";
  }

  refreshCharts(idx);
}

function stop(){
  playing = false;
  $("btnPlay").textContent = "Play";
  if (timer) clearInterval(timer);
  timer = null;
}

function play(){
  if (playing) return;
  playing = true;
  $("btnPlay").textContent = "Pause";

  const fps = parseInt($("fps").value || "8", 10);
  const interval = Math.max(20, Math.floor(1000 / fps));

  timer = setInterval(() => {
    if (idx >= manifest.length - 1){
      stop();
      return;
    }
    updateUI(idx + 1);
  }, interval);
}

async function loadJSON(path){
  const r = await fetch(path);
  if (!r.ok) throw new Error(`Failed to load ${path} (${r.status})`);
  return await r.json();
}

function baseChartOptions(onFrameClick, yTitle, yMin = null, yMax = null){
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "nearest", intersect: false },
    plugins: {
      legend: {
        labels: { color: "#e9f0ff" }
      }
    },
    scales: {
      x: {
        ticks: { color: "#8aa0c9", maxTicksLimit: 10 },
        grid: { color: "rgba(255,255,255,.06)" },
        title: { display: true, text: "Frame", color: "#8aa0c9" }
      },
      y: {
        min: yMin,
        max: yMax,
        ticks: { color: "#8aa0c9" },
        grid: { color: "rgba(255,255,255,.06)" },
        title: { display: true, text: yTitle, color: "#8aa0c9" }
      }
    },
    onClick: (_, elements) => {
      if (!elements.length) return;
      const p = elements[0].index;
      onFrameClick(p);
    }
  };
}

function buildLaneOccChart(){
  const laneN = chartSummary.maxLaneN;
  const colors = laneColors(laneN);

  const datasets = Array.from({ length: laneN }, (_, i) => ({
    label: `Lane ${i + 1}`,
    data: [],
    borderColor: colors[i],
    backgroundColor: colors[i],
    tension: 0.25,
    pointRadius: 0,
    borderWidth: 2
  }));

  laneOccChart = new Chart($("laneOccChart").getContext("2d"), {
    type: "line",
    data: {
      labels: [],
      datasets
    },
    options: {
      ...baseChartOptions(updateUI, "Occupancy (%)", 0, 100),
      plugins: {
        legend: { labels: { color: "#e9f0ff" } },
        tooltip: {
          callbacks: {
            label: function(ctx){
              const label = ctx.dataset.label ? `${ctx.dataset.label}: ` : "";
              if (ctx.raw == null) return label + "-";
              return label + `${ctx.raw.toFixed(1)}%`;
            }
          }
        }
      }
    }
  });
}

function buildTotalOccChart(){
  totalOccChart = new Chart($("totalOccChart").getContext("2d"), {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label: "Total Occupancy",
          data: [],
          borderColor: "rgba(255, 107, 107, 1)",
          backgroundColor: "rgba(255, 107, 107, 0.18)",
          fill: true,
          tension: 0.25,
          pointRadius: 0,
          borderWidth: 2
        }
      ]
    },
    options: {
      ...baseChartOptions(updateUI, "Occupancy (%)", 0, 100),
      plugins: {
        legend: { labels: { color: "#e9f0ff" } },
        tooltip: {
          callbacks: {
            label: function(ctx){
              const label = ctx.dataset.label ? `${ctx.dataset.label}: ` : "";
              if (ctx.raw == null) return label + "-";
              return label + `${ctx.raw.toFixed(1)}%`;
            }
          }
        }
      }
    }
  });
}

function buildLaneAvgOccChart(){
  const laneN = chartSummary.maxLaneN;

  laneAvgOccChart = new Chart($("laneAvgOccChart").getContext("2d"), {
    type: "bar",
    data: {
      labels: Array.from({ length: laneN }, (_, i) => `Lane ${i + 1}`),
      datasets: [
        {
          label: "Average Occupancy",
          data: Array.from({ length: laneN }, () => 0),
          backgroundColor: transparentLaneColors(laneN),
          borderColor: laneColors(laneN),
          borderWidth: 1.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { labels: { color: "#e9f0ff" } },
        tooltip: {
          callbacks: {
            label: function(ctx){
              return `Average: ${ctx.raw.toFixed(1)}%`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: "#8aa0c9" },
          grid: { color: "rgba(255,255,255,.06)" }
        },
        y: {
          min: 0,
          max: 100,
          ticks: { color: "#8aa0c9" },
          grid: { color: "rgba(255,255,255,.06)" },
          title: { display: true, text: "Average Occupancy (%)", color: "#8aa0c9" }
        }
      }
    }
  });
}

function buildCumLaneCountChart(){
  const laneN = chartSummary.maxLaneN;
  const colors = laneColors(laneN);

  const datasets = Array.from({ length: laneN }, (_, i) => ({
    label: `Lane ${i + 1}`,
    data: [],
    borderColor: colors[i],
    backgroundColor: colors[i],
    tension: 0.15,
    pointRadius: 0,
    borderWidth: 2
  }));

  cumLaneCountChart = new Chart($("cumLaneCountChart").getContext("2d"), {
    type: "line",
    data: {
      labels: [],
      datasets
    },
    options: baseChartOptions(updateUI, "Cumulative Vehicle Count")
  });
}

function calcLaneAvgUntil(frameIdx){
  const laneN = chartSummary.maxLaneN;
  const out = [];

  for (let k = 0; k < laneN; k++){
    const arr = chartSummary.laneOccupancy[k].slice(0, frameIdx + 1);
    if (!arr.length){
      out.push(0);
      continue;
    }
    const sum = arr.reduce((a, b) => a + b, 0);
    out.push(sum / arr.length);
  }

  return out;
}

function refreshCharts(frameIdx){
  const labels = chartSummary.frames.slice(0, frameIdx + 1);
  const laneN = chartSummary.maxLaneN;

  if (laneOccChart){
    laneOccChart.data.labels = labels;
    for (let k = 0; k < laneN; k++){
      laneOccChart.data.datasets[k].data = chartSummary.laneOccupancySmooth[k].slice(0, frameIdx + 1);
    }
    laneOccChart.update("none");
  }

  if (totalOccChart){
    totalOccChart.data.labels = labels;
    totalOccChart.data.datasets[0].data = chartSummary.totalOccupancySmooth.slice(0, frameIdx + 1);
    totalOccChart.update("none");
  }

  if (laneAvgOccChart){
    laneAvgOccChart.data.datasets[0].data = calcLaneAvgUntil(frameIdx);
    laneAvgOccChart.update("none");
  }

  if (cumLaneCountChart){
    cumLaneCountChart.data.labels = labels;
    for (let k = 0; k < laneN; k++){
      cumLaneCountChart.data.datasets[k].data = chartSummary.cumLaneVehicleCount[k].slice(0, frameIdx + 1);
    }
    cumLaneCountChart.update("none");
  }
}

function bindEvents(){
  $("slider").max = manifest.length - 1;

  $("slider").addEventListener("input", (e) => {
    updateUI(parseInt(e.target.value, 10));
  });

  $("btnPrev").addEventListener("click", () => updateUI(idx - 1));
  $("btnNext").addEventListener("click", () => updateUI(idx + 1));
  $("btnPlay").addEventListener("click", () => (playing ? stop() : play()));

  $("fps").addEventListener("change", () => {
    if (playing){
      stop();
      play();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space"){
      e.preventDefault();
      playing ? stop() : play();
    }
    if (e.code === "ArrowLeft") updateUI(idx - 1);
    if (e.code === "ArrowRight") updateUI(idx + 1);
  });
}

async function main(){
  manifest = await loadJSON("public/data/manifest.json");
  metrics = await loadJSON("public/data/metrics.json");
  chartSummary = await loadJSON("public/data/chart_summary.json");

  metrics.forEach(m => metricByFile.set(m.file, m));

  bindEvents();

  buildLaneOccChart();
  buildTotalOccChart();
  buildLaneAvgOccChart();
  buildCumLaneCountChart();

  updateUI(0);
}

main().catch(err => {
  console.error(err);
  alert(err.message);
});