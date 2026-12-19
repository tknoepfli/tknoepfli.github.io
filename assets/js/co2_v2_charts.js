/* ==========================================================================
   CO2 Consumption v2 (2026 Rebuild) — Interactive Swiss Editorial Charts
   Reads assets/data/co2_v2_data.json and renders 4 responsive SVG charts.
   ========================================================================== */

(function () {
  "use strict";

  const REGION_COLORS = {
    Europe: "#1b5e63",
    Americas: "#c98a2c",
    Asia: "#4e6e81",
    Africa: "#6b7f5e",
    Oceania: "#8b6f8e",
    HighEmitter: "#b84a27",
  };

  const FEATURED_WID = [
    "QAT", "SGP", "USA", "CHE", "DEU", "GBR", "JPN", "CHN", "BRA", "ALB", "IND", "NGA",
  ];

  const LABEL_ALLOW = new Set([
    "ALB", "ARM", "URY", "CRI", "FIN", "DNK", "CHE", "DEU", "GBR", "USA", "AUS",
    "CAN", "JPN", "CHN", "IND", "BRA", "ZAF", "NGA", "NOR", "SGP", "QAT", "SAU",
  ]);

  let DATA = null;
  let activeRegion = "All";
  let scatterColorMode = "region"; // 'region' | 'happy'
  let selectedTrailIso = "DEU";
  let decoupleIndex = "ihdi"; // 'ihdi' | 'hdi'
  let widPreset = "featured";   // 'featured' | 'widest' | 'Europe' | 'Americas' | 'Asia'
  let widSort = "t10";          // 't10' | 'ratio'
  let widGas = "co2";           // 'co2' | 'ghg'
  let compRegion = "All";

  const tooltip = document.getElementById("chart-tooltip");

  function svgEl(tag, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function showTip(evt, html) {
    if (!tooltip) return;
    tooltip.innerHTML = html;
    tooltip.style.opacity = "1";
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY - 12;
    if (x + 255 > window.innerWidth) x = Math.max(8, evt.clientX - 255);
    if (y + 140 > window.innerHeight) y = Math.max(8, evt.clientY - 130);
    if (y < 8) y = 8;
    tooltip.style.left = x + "px";
    tooltip.style.top = y + "px";
  }

  function hideTip() {
    if (!tooltip) return;
    tooltip.style.opacity = "0";
    tooltip.style.left = "-9999px";
  }

  function fmt(v, d) {
    return v === null || v === undefined ? "n/a" : Number(v).toFixed(d);
  }

  function happyColor(h) {
    if (h === null || h === undefined) return "none";
    const t = Math.max(0, Math.min(1, (h - 3.5) / (7.6 - 3.5)));
    let r, g, b;
    if (t < 0.5) {
      const k = t * 2;
      r = Math.round(184 + (223 - 184) * k);
      g = Math.round(74 + (211 - 74) * k);
      b = Math.round(39 + (190 - 39) * k);
    } else {
      const k = (t - 0.5) * 2;
      r = Math.round(223 + (18 - 223) * k);
      g = Math.round(211 + (89 - 211) * k);
      b = Math.round(190 + (94 - 190) * k);
    }
    return `rgb(${r},${g},${b})`;
  }

  function renderScatterLegend() {
    const el = document.getElementById("scatter-legend");
    if (!el) return;
    if (scatterColorMode === "happy") {
      el.innerHTML = `
        <div class="legend-group">
          <span>Cantril Ladder:</span>
          <span>3.5</span>
          <span class="legend-ramp" aria-hidden="true"></span>
          <span>7.6+</span>
        </div>
        <div class="legend-group">
          <span class="legend-item"><span class="legend-dot legend-dot--hollow"></span>No data (Brunei)</span>
        </div>`;
      return;
    }
    const items = ["Europe", "Americas", "Asia", "Africa", "Oceania"]
      .map((r) => `<span class="legend-item"><span class="legend-dot" style="background:${REGION_COLORS[r]};"></span>${r}</span>`)
      .join("");
    el.innerHTML = `<div class="legend-group">${items}</div><span>Hover any dot for exact values</span>`;
  }

  // ---------------- CHART 1: Consumption CO2 vs IHDI ----------------
  function renderScatter() {
    const svg = document.getElementById("chart-scatter");
    if (!svg || !DATA) return;
    svg.innerHTML = "";
    renderScatterLegend();

    const highlightIso = document.getElementById("scatter-highlight")?.value || "";

    const pts = DATA.countries.filter(
      (c) => c.cons_r3 !== null && c.ihdi !== null
    );

    const W = 900;
    const H = 440;
    const m = { top: 28, right: 32, bottom: 52, left: 58 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const xMin = 0.25;
    const xMax = 0.96;
    const yMax = Math.max(20, Math.ceil(Math.max(...pts.map((c) => c.cons_r3)) / 5) * 5);

    const x = (v) => m.left + ((v - xMin) / (xMax - xMin)) * iw;
    const y = (v) => m.top + ih - (Math.min(v, yMax) / yMax) * ih;

    // Target zone (IHDI >= 0.70, CO2 <= 3.0)
    svg.appendChild(svgEl("rect", {
      x: x(0.7),
      y: y(3.0),
      width: x(xMax) - x(0.7),
      height: y(0) - y(3.0),
      fill: "#1b5e63",
      "fill-opacity": "0.07",
    }));
    svg.appendChild(svgEl("text", {
      x: x(0.95),
      y: y(0.45),
      "text-anchor": "end",
      fill: "#1b5e63",
      "font-size": "12",
      "font-family": "IBM Plex Mono, monospace",
    }, "IHDI ≥ 0.70 & ≤ 3.0 t zone"));

    // Y gridlines
    for (let v = 0; v <= yMax; v += 5) {
      const py = y(v);
      svg.appendChild(svgEl("line", {
        x1: m.left, y1: py, x2: W - m.right, y2: py,
        stroke: v === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": v === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: m.left - 10, y: py + 4, "text-anchor": "end",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v));
    }

    // X gridlines
    [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].forEach((v) => {
      const px = x(v);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top, x2: px, y2: m.top + ih,
        stroke: v === 0.7 ? "#1b5e63" : "#e4e0d8",
        "stroke-width": v === 0.7 ? "1.2" : "0.8",
        "stroke-dasharray": v === 0.7 ? "4,3" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: px, y: m.top + ih + 18, "text-anchor": "middle",
        fill: v === 0.7 ? "#1b5e63" : "#5c6168",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v.toFixed(1)));
    });

    // 2.3 t reference line (dated 2021 Oxfam benchmark)
    const y23 = y(2.3);
    svg.appendChild(svgEl("line", {
      x1: m.left, y1: y23, x2: W - m.right, y2: y23,
      stroke: "#b84a27", "stroke-width": "1.1", "stroke-dasharray": "4,3", "stroke-opacity": "0.7",
    }));
    svg.appendChild(svgEl("text", {
      x: m.left + 6, y: y23 - 6, fill: "#b84a27",
      "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "2.3 t (2021 Oxfam 1.5°C benchmark, tighter under 2026 budget)"));

    // Axis titles
    svg.appendChild(svgEl("text", {
      x: m.left, y: 15, fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "Consumption CO₂ (tonnes / person / yr, 3-yr avg)"));
    svg.appendChild(svgEl("text", {
      x: m.left + iw / 2, y: H - 10, "text-anchor": "middle",
      fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "Inequality-adjusted Human Development Index (IHDI, HDR 2026)"));

    // Sort so highlighted/filtered render on top
    const ordered = [...pts].sort((a, b) => {
      const aAct = activeRegion === "All" || a.region === activeRegion;
      const bAct = activeRegion === "All" || b.region === activeRegion;
      if (a.iso === highlightIso) return 1;
      if (b.iso === highlightIso) return -1;
      return (aAct ? 1 : 0) - (bAct ? 1 : 0);
    });

    ordered.forEach((c) => {
      const matchesRegion = activeRegion === "All" || c.region === activeRegion;
      const isHigh = highlightIso && c.iso === highlightIso;
      const dimmed = !matchesRegion || (highlightIso && !isHigh);

      const cx = x(c.ihdi);
      const cy = y(c.cons_r3);
      const r = isHigh ? 7.5 : 5.4;

      let fill = REGION_COLORS[c.region] || "#5c6168";
      let stroke = "#ffffff";
      let sw = 1.1;
      if (scatterColorMode === "happy") {
        fill = happyColor(c.happy);
        stroke = c.happy === null ? "#5c6168" : "#1a1d21";
        sw = c.happy === null ? 1.3 : 0.6;
      }
      if (isHigh) {
        stroke = "#1a1d21";
        sw = 2.3;
      }

      const g = svgEl("g", { style: "cursor: pointer;" });
      g.appendChild(svgEl("circle", {
        cx, cy, r,
        fill,
        "fill-opacity": fill === "none" ? "0" : (dimmed ? "0.14" : "0.88"),
        stroke,
        "stroke-opacity": dimmed ? "0.25" : "0.95",
        "stroke-width": sw,
      }));

      if ((!dimmed && LABEL_ALLOW.has(c.iso)) || isHigh) {
        const leftAnchor = ["ALB", "CRI", "CHE", "ARM", "GBR", "DEU"].includes(c.iso);
        const yOffsets = { CHE: -7, DEU: -7, FIN: -5, DNK: 10, NOR: 4, GBR: 4, ARM: -7, ALB: 8, URY: -6, CRI: 4 };
        g.appendChild(svgEl("text", {
          x: cx + (leftAnchor ? -8 : 8),
          y: cy + (yOffsets[c.iso] ?? 4),
          "text-anchor": leftAnchor ? "end" : "start",
          fill: isHigh ? "#1a1d21" : "#3a3f45",
          "font-size": "12",
          "font-weight": isHigh ? "700" : "500",
          "font-family": "IBM Plex Sans, sans-serif",
        }, c.name));
      }

      g.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:4px;">${c.name} <span style="color:#a3a8ae;font-family:IBM Plex Mono,monospace;">(${c.region})</span></div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>Consumption CO₂ (3y): <b>${fmt(c.cons_r3, 2)} t</b> (${c.cons_yr})</div>
            <div>IHDI (${c.ihdi_yr}): <b>${fmt(c.ihdi, 3)}</b> · HDI: <b>${fmt(c.hdi, 3)}</b></div>
            <div>Happiness (${c.hap_yr || "n/a"}): <b>${c.happy !== null ? fmt(c.happy, 2) + " / 10" : "n/a"}</b></div>
            <div style="color:#9fd3d6;margin-top:3px;">Click dot to inspect trajectory ↓</div>
          </div>
        `);
      });
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", () => {
        selectedTrailIso = c.iso;
        const sel = document.getElementById("trajectory-select");
        if (sel) sel.value = c.iso;
        renderTrajectory();
      });
      svg.appendChild(g);
    });
  }

  // ---------------- CHART 1B: Near-Sustainable Frontier Strip ----------------
  function renderFrontier() {
    const svg = document.getElementById("chart-frontier");
    if (!svg || !DATA) return;
    svg.innerHTML = "";

    const sampleHappy = DATA.countries
      .filter((c) => c.cons_r3 !== null && c.ihdi !== null && c.happy !== null)
      .map((c) => c.happy)
      .sort((a, b) => a - b);
    const mid = Math.floor(sampleHappy.length / 2);
    const globalMedian = sampleHappy.length % 2
      ? sampleHappy[mid]
      : (sampleHappy[mid - 1] + sampleHappy[mid]) / 2;

    const nordics = DATA.countries.filter((c) => ["FIN", "DNK", "SWE", "NOR"].includes(c.iso) && c.happy !== null);
    const nordicAvg = nordics.reduce((acc, c) => acc + c.happy, 0) / nordics.length;

    const frontier = DATA.countries
      .filter((c) => c.ihdi !== null && c.ihdi >= 0.68 && c.cons_r3 !== null && c.cons_r3 <= 4.5 && c.happy !== null)
      .sort((a, b) => b.happy - a.happy);

    const metaEl = document.getElementById("frontier-meta");
    if (metaEl) {
      metaEl.textContent = `n = ${frontier.length} · Sample median ${globalMedian.toFixed(2)} · Nordic avg ${nordicAvg.toFixed(2)}`;
    }

    const W = 900;
    const rowH = 29;
    const m = { top: 38, right: 225, bottom: 42, left: 135 };
    const H = m.top + m.bottom + frontier.length * rowH;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const iw = W - m.left - m.right;
    const x = (v) => m.left + (v / 8.5) * iw;

    [
      { val: globalMedian, label: `Sample median (${globalMedian.toFixed(2)})`, col: "#5c6168", anchor: "end", dx: -6 },
      { val: nordicAvg, label: `Nordic avg (${nordicAvg.toFixed(2)})`, col: "#1b5e63", anchor: "start", dx: 6 },
    ].forEach((ref) => {
      const px = x(ref.val);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top - 6, x2: px, y2: H - m.bottom,
        stroke: ref.col, "stroke-dasharray": "3,3", "stroke-width": "1.1",
      }));
      svg.appendChild(svgEl("text", {
        x: px + ref.dx, y: 17, "text-anchor": ref.anchor, fill: ref.col,
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, ref.label));
    });

    [0, 2, 4, 6, 8].forEach((v) => {
      const px = x(v);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top, x2: px, y2: H - m.bottom,
        stroke: v === 0 ? "#1a1d21" : "#f2efe9",
      }));
      svg.appendChild(svgEl("text", {
        x: px, y: H - m.bottom + 18, "text-anchor": "middle",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v));
    });

    svg.appendChild(svgEl("text", {
      x: m.left + iw / 2, y: H - 6, "text-anchor": "middle",
      fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "World Happiness (Cantril Ladder, 0-10)"));

    frontier.forEach((c, idx) => {
      const cy = m.top + rowH * (idx + 0.5);
      const barW = x(c.happy) - x(0);
      const g = svgEl("g", { style: "cursor: pointer;" });
      const emph = ["CRI", "URY", "ALB", "ARM"].includes(c.iso);

      g.appendChild(svgEl("text", {
        x: m.left - 10, y: cy + 4, "text-anchor": "end",
        fill: "#1a1d21", "font-size": "12.5",
        "font-weight": emph ? "600" : "400",
        "font-family": "IBM Plex Sans, sans-serif",
      }, c.name));

      g.appendChild(svgEl("rect", {
        x: x(0), y: cy - 7, width: barW, height: 14,
        fill: happyColor(c.happy), "fill-opacity": "0.9",
        stroke: "#1a1d21", "stroke-width": "0.45",
      }));

      g.appendChild(svgEl("text", {
        x: x(c.happy) + 9, y: cy + 4, fill: "#1a1d21",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, `${c.happy.toFixed(2)} (${c.cons_r3.toFixed(2)}t | IHDI ${c.ihdi.toFixed(2)})`));

      g.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:4px;">${c.name} <span style="color:#a3a8ae;font-family:IBM Plex Mono,monospace;">(${c.region})</span></div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>Happiness (${c.hap_yr}): <b>${c.happy.toFixed(2)} / 10</b></div>
            <div>Consumption CO₂: <b>${c.cons_r3.toFixed(2)} t</b> (${c.cons_yr})</div>
            <div>IHDI (${c.ihdi_yr}): <b>${c.ihdi.toFixed(3)}</b></div>
            <div style="color:#9fd3d6;margin-top:3px;">Click bar to inspect trajectory ↓</div>
          </div>
        `);
      });
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", () => {
        selectedTrailIso = c.iso;
        const sel = document.getElementById("trajectory-select");
        if (sel) sel.value = c.iso;
        renderDecouple();
        renderTrajectory();
      });
      svg.appendChild(g);
    });
  }

  // ---------------- CHART 2A: Post-Paris Decoupling Quadrant ----------------
  function renderDecouple() {
    const svg = document.getElementById("chart-decouple");
    if (!svg || !DATA) return;
    svg.innerHTML = "";

    const chgKey = decoupleIndex === "ihdi" ? "ihdi_chg" : "hdi_chg";
    const labelIdx = decoupleIndex === "ihdi" ? "IHDI" : "HDI";

    const pts = DATA.countries.filter(
      (c) => c.cons_pct !== null && c[chgKey] !== null
    );

    const W = 540;
    const H = 350;
    const m = { top: 28, right: 24, bottom: 48, left: 56 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const xMin = -45;
    const xMax = 65;
    const yMin = -0.04;
    const yMax = 0.09;

    const clampX = (v) => Math.max(xMin, Math.min(xMax, v));
    const clampY = (v) => Math.max(yMin, Math.min(yMax, v));
    const x = (v) => m.left + ((clampX(v) - xMin) / (xMax - xMin)) * iw;
    const y = (v) => m.top + ih - ((clampY(v) - yMin) / (yMax - yMin)) * ih;

    // Absolute decoupling quadrant (CO2 < 0, Index > 0)
    svg.appendChild(svgEl("rect", {
      x: m.left, y: m.top, width: x(0) - m.left, height: y(0) - m.top,
      fill: "#1b5e63", "fill-opacity": "0.07",
    }));
    svg.appendChild(svgEl("text", {
      x: m.left + 8, y: m.top + 16, fill: "#1b5e63",
      "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, `Absolute decoupling (CO₂ ↓ & ${labelIdx} ↑)`));

    [-40, -20, 0, 20, 40, 60].forEach((v) => {
      const px = x(v);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top, x2: px, y2: m.top + ih,
        stroke: v === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": v === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: px, y: m.top + ih + 17, "text-anchor": "middle",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, (v > 0 ? "+" : "") + v + "%"));
    });

    [-0.02, 0, 0.02, 0.04, 0.06, 0.08].forEach((v) => {
      const py = y(v);
      svg.appendChild(svgEl("line", {
        x1: m.left, y1: py, x2: W - m.right, y2: py,
        stroke: v === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": v === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: m.left - 8, y: py + 4, "text-anchor": "end",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, (v > 0 ? "+" : "") + v.toFixed(2)));
    });

    svg.appendChild(svgEl("text", {
      x: m.left + iw / 2, y: H - 8, "text-anchor": "middle",
      fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "Consumption CO₂/cap change since 2015 (3-yr avg, %)"));

    pts.forEach((c) => {
      const cx = x(c.cons_pct);
      const cy = y(c[chgKey]);
      const isSelected = c.iso === selectedTrailIso;
      const isDecoupler = c.cons_pct < 0 && c[chgKey] > 0;
      const col = isDecoupler ? "#1b5e63" : (c.cons_pct > 0 ? "#b84a27" : "#5c6168");

      const g = svgEl("g", { style: "cursor: pointer;" });
      g.appendChild(svgEl("circle", {
        cx, cy, r: isSelected ? 6.5 : 4.2,
        fill: col,
        "fill-opacity": isSelected ? "1" : "0.75",
        stroke: isSelected ? "#1a1d21" : "#ffffff",
        "stroke-width": isSelected ? "2" : "1",
      }));

      if (isSelected || ["CHE", "GBR", "DEU", "NOR", "USA", "CHN", "IND", "VNM", "ALB", "URY"].includes(c.iso)) {
        const left = c.cons_pct > 40;
        g.appendChild(svgEl("text", {
          x: cx + (left ? -7 : 7),
          y: cy + 4,
          "text-anchor": left ? "end" : "start",
          fill: isSelected ? "#1a1d21" : "#3a3f45",
          "font-size": "12",
          "font-weight": isSelected ? "700" : "500",
          "font-family": "IBM Plex Sans, sans-serif",
        }, c.iso));
      }

      g.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:4px;">${c.name}</div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>Cons. CO₂ change: <b>${c.cons_pct > 0 ? "+" : ""}${fmt(c.cons_pct, 1)}%</b></div>
            <div>Terr. CO₂ change: <b>${c.terr_pct !== null ? (c.terr_pct > 0 ? "+" : "") + fmt(c.terr_pct, 1) + "%" : "n/a"}</b></div>
            <div>${labelIdx} change: <b>${c[chgKey] > 0 ? "+" : ""}${fmt(c[chgKey], 3)}</b></div>
          </div>
        `);
      });
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", () => {
        selectedTrailIso = c.iso;
        const sel = document.getElementById("trajectory-select");
        if (sel) sel.value = c.iso;
        renderDecouple();
        renderTrajectory();
      });
      svg.appendChild(g);
    });
  }

  // ---------------- CHART 2B: Country Trajectory Inspector ----------------
  function renderTrajectory() {
    const svg = document.getElementById("chart-trajectory");
    const titleEl = document.getElementById("trajectory-title");
    const metaEl = document.getElementById("trajectory-meta");
    if (!svg || !DATA) return;
    svg.innerHTML = "";

    const c = DATA.countries.find((x) => x.iso === selectedTrailIso) || DATA.countries[0];
    if (!c || !c.series || !c.series.length) return;

    if (titleEl) titleEl.textContent = `${c.name}: Emissions vs. Human Development (2000-${c.terr_yr || c.hdi_yr})`;
    if (metaEl) {
      metaEl.textContent = `Cons. CO₂ (${c.cons_yr}): ${fmt(c.cons_r3, 2)} t · Post-Paris: ${c.cons_pct !== null ? (c.cons_pct > 0 ? "+" : "") + fmt(c.cons_pct, 1) + "%" : "n/a"} · IHDI (${c.ihdi_yr}): ${fmt(c.ihdi, 3)}`;
    }

    const W = 500;
    const H = 310;
    const m = { top: 30, right: 50, bottom: 42, left: 50 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const yrs = c.series.map((r) => r[0]);
    const yMinYr = Math.min(...yrs);
    const yMaxYr = Math.max(...yrs);

    const co2Vals = c.series.flatMap((r) => [r[1], r[2]]).filter((v) => v !== null);
    const maxCo2 = Math.max(4, Math.ceil((Math.max(...co2Vals, 4) * 1.15) / 2) * 2);

    const x = (yr) => m.left + ((yr - yMinYr) / Math.max(1, yMaxYr - yMinYr)) * iw;
    const yCo2 = (v) => m.top + ih - (v / maxCo2) * ih;
    const yIdx = (v) => m.top + ih - ((v - 0.3) / (1.0 - 0.3)) * ih;

    // Legend at top
    const leg = [
      { label: "Cons. CO₂", color: "#1b5e63", dash: "", x: m.left },
      { label: "Terr. CO₂", color: "#b84a27", dash: "4,3", x: m.left + 95 },
      { label: "IHDI (right)", color: "#1a1d21", dash: "", x: m.left + 190 },
    ];
    leg.forEach((l) => {
      svg.appendChild(svgEl("line", {
        x1: l.x, y1: 12, x2: l.x + 18, y2: 12,
        stroke: l.color, "stroke-width": "2.2", "stroke-dasharray": l.dash || "none",
      }));
      svg.appendChild(svgEl("text", {
        x: l.x + 23, y: 16, fill: "#5c6168",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, l.label));
    });

    // 2020 COVID shock marker
    if (2020 >= yMinYr && 2020 <= yMaxYr) {
      const x20 = x(2020);
      svg.appendChild(svgEl("line", {
        x1: x20, y1: m.top, x2: x20, y2: m.top + ih,
        stroke: "#c9c3b8", "stroke-width": "1.2", "stroke-dasharray": "3,3",
      }));
      svg.appendChild(svgEl("text", {
        x: x20, y: m.top + 12, "text-anchor": "middle", fill: "#5c6168",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, "2020"));
    }

    // Y gridlines (CO2 left)
    for (let i = 0; i <= 4; i++) {
      const val = (maxCo2 / 4) * i;
      const py = yCo2(val);
      svg.appendChild(svgEl("line", {
        x1: m.left, y1: py, x2: W - m.right, y2: py,
        stroke: i === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": i === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: m.left - 8, y: py + 4, "text-anchor": "end",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, val.toFixed(0) + "t"));
    }

    // Right axis ticks (IHDI/HDI)
    [0.4, 0.6, 0.8, 1.0].forEach((v) => {
      const py = yIdx(v);
      svg.appendChild(svgEl("text", {
        x: W - m.right + 8, y: py + 4, "text-anchor": "start",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v.toFixed(1)));
    });

    // X ticks
    [2000, 2005, 2010, 2015, 2020, 2025].forEach((yr) => {
      if (yr >= yMinYr && yr <= yMaxYr) {
        svg.appendChild(svgEl("text", {
          x: x(yr), y: m.top + ih + 18, "text-anchor": "middle",
          fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
        }, yr));
      }
    });

    function drawLine(idxCol, scaleFn, color, dash) {
      let d = "";
      c.series.forEach((row) => {
        const val = row[idxCol];
        if (val === null || val === undefined) return;
        const px = x(row[0]);
        const py = scaleFn(val);
        d += (d ? " L " : "M ") + px.toFixed(1) + " " + py.toFixed(1);
      });
      if (d) {
        svg.appendChild(svgEl("path", {
          d, fill: "none", stroke: color, "stroke-width": "2.2",
          "stroke-dasharray": dash || "none",
        }));
      }
    }

    drawLine(2, yCo2, "#b84a27", "4,3"); // Territorial CO2
    drawLine(1, yCo2, "#1b5e63", "");    // Consumption CO2
    drawLine(4, yIdx, "#a3a8ae", "2,2"); // HDI
    drawLine(3, yIdx, "#1a1d21", "");    // IHDI

    // Interactive hover bands per year
    c.series.forEach((row) => {
      const px = x(row[0]);
      const rect = svgEl("rect", {
        x: px - 6, y: m.top, width: 12, height: ih,
        fill: "transparent", style: "cursor: crosshair;",
      });
      rect.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:3px;">${c.name} · ${row[0]}</div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>Cons. CO₂: <b>${row[1] !== null ? row[1].toFixed(2) + " t" : "n/a"}</b></div>
            <div>Terr. CO₂: <b>${row[2] !== null ? row[2].toFixed(2) + " t" : "n/a"}</b></div>
            <div>IHDI: <b>${row[3] !== null ? row[3].toFixed(3) : "n/a"}</b> · HDI: <b>${row[4] !== null ? row[4].toFixed(3) : "n/a"}</b></div>
          </div>
        `);
      });
      rect.addEventListener("mouseleave", hideTip);
      svg.appendChild(rect);
    });
  }

  // ---------------- CHART 3: WID Carbon Inequality Dumbbell ----------------
  function renderInequality() {
    const svg = document.getElementById("chart-inequality");
    if (!svg || !DATA) return;
    svg.innerHTML = "";

    const bKey = widGas === "co2" ? "co2_b50" : "ghg_b50";
    const mKey = widGas === "co2" ? "co2_mean" : "ghg_mean";
    const tKey = widGas === "co2" ? "co2_t10" : "ghg_t10";

    let items = DATA.countries
      .filter((c) => c.wid && c.wid[bKey] !== null && c.wid[tKey] !== null)
      .map((c) => ({
        iso: c.iso,
        name: c.name,
        region: c.region,
        yr: c.wid.yr,
        b50: c.wid[bKey],
        mean: c.wid[mKey],
        t10: c.wid[tKey],
        ratio: c.wid[bKey] > 0 ? c.wid[tKey] / c.wid[bKey] : 0,
      }));

    if (widPreset === "featured") {
      items = items.filter((d) => FEATURED_WID.includes(d.iso));
    } else if (["Europe", "Americas", "Asia"].includes(widPreset)) {
      items = items.filter((d) => d.region === widPreset);
    }

    items.sort((a, b) => (widSort === "ratio" ? b.ratio - a.ratio : b.t10 - a.t10));
    items = items.slice(0, 14);

    const W = 900;
    const rowH = 29;
    const m = { top: 36, right: 96, bottom: 44, left: 145 };
    const H = m.top + m.bottom + items.length * rowH;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const iw = W - m.left - m.right;
    const maxVal = Math.max(40, Math.ceil(Math.max(...items.map((d) => d.t10)) / 10) * 10);
    const x = (v) => m.left + (v / maxVal) * iw;

    // Legend
    [
      { label: "Bottom 50%", color: "#1b5e63", x: m.left },
      { label: "National Mean", color: "#1a1d21", x: m.left + 120 },
      { label: "Top 10%", color: "#b84a27", x: m.left + 260 },
    ].forEach((l) => {
      svg.appendChild(svgEl("circle", { cx: l.x, cy: 14, r: 4.5, fill: l.color }));
      svg.appendChild(svgEl("text", {
        x: l.x + 9, y: 18, fill: "#5c6168",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, l.label));
    });

    const stepTick = maxVal > 80 ? 20 : 10;
    for (let v = 0; v <= maxVal; v += stepTick) {
      const px = x(v);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top, x2: px, y2: H - m.bottom,
        stroke: v === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": v === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: px, y: H - m.bottom + 18, "text-anchor": "middle",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v));
    }

    svg.appendChild(svgEl("text", {
      x: m.left + iw / 2, y: H - 8, "text-anchor": "middle",
      fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, widGas === "co2" ? "Personal CO₂ footprint (tCO₂ / person / yr, WID)" : "Personal GHG footprint (tCO₂e / person / yr, WID)"));

    items.forEach((d, idx) => {
      const cy = m.top + rowH * (idx + 0.5);
      const g = svgEl("g", { style: "cursor: pointer;" });

      g.appendChild(svgEl("text", {
        x: m.left - 10, y: cy + 4, "text-anchor": "end",
        fill: "#1a1d21", "font-size": "12.5", "font-family": "IBM Plex Sans, sans-serif",
      }, d.name));

      g.appendChild(svgEl("line", {
        x1: x(d.b50), y1: cy, x2: x(d.t10), y2: cy,
        stroke: "#c9c3b8", "stroke-width": "2.6",
      }));
      g.appendChild(svgEl("circle", { cx: x(d.b50), cy, r: 4.5, fill: "#1b5e63" }));
      if (d.mean !== null) {
        g.appendChild(svgEl("rect", { x: x(d.mean) - 1.5, y: cy - 6, width: 3, height: 12, fill: "#1a1d21" }));
      }
      g.appendChild(svgEl("circle", { cx: x(d.t10), cy, r: 5, fill: "#b84a27" }));

      g.appendChild(svgEl("text", {
        x: x(d.t10) + 9, y: cy + 4, fill: "#b84a27",
        "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, `${d.t10.toFixed(1)}t (${d.ratio.toFixed(1)}×)`));

      g.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:4px;">${d.name} (${d.yr})</div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>Bottom 50%: <b>${d.b50.toFixed(2)} t</b></div>
            <div>National mean: <b>${fmt(d.mean, 2)} t</b></div>
            <div>Top 10%: <b>${d.t10.toFixed(2)} t</b></div>
            <div>Top-10% / Bottom-50%: <b>${d.ratio.toFixed(1)}×</b></div>
          </div>
        `);
      });
      g.addEventListener("mouseleave", hideTip);
      svg.appendChild(g);
    });
  }

  // ---------------- CHART 4: HDI vs PHDI vs SDI 2.0 ----------------
  function renderComposite() {
    const svg = document.getElementById("chart-composite");
    if (!svg || !DATA) return;
    svg.innerHTML = "";

    const highlightIso = document.getElementById("composite-highlight")?.value || "";
    const pts = DATA.countries.filter(
      (c) => c.hdi !== null && c.phdi !== null && c.sdi_c !== null
    );

    const W = 900;
    const H = 410;
    const m = { top: 28, right: 32, bottom: 50, left: 58 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const xMin = 0.35;
    const xMax = 0.96;
    const yMin = 0.0;
    const yMax = 0.90;

    const x = (v) => m.left + ((v - xMin) / (xMax - xMin)) * iw;
    const y = (v) => m.top + ih - ((v - yMin) / (yMax - yMin)) * ih;

    // Diagonal reference line (PHDI == SDI-C)
    svg.appendChild(svgEl("line", {
      x1: x(0.35), y1: y(0.35), x2: x(0.90), y2: y(0.90),
      stroke: "#c9c3b8", "stroke-width": "1", "stroke-dasharray": "4,3",
    }));
    svg.appendChild(svgEl("text", {
      x: x(0.86), y: y(0.86) - 6, "text-anchor": "end", fill: "#5c6168",
      "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "PHDI = SDI-C"));

    [0.0, 0.2, 0.4, 0.6, 0.8].forEach((v) => {
      const py = y(v);
      svg.appendChild(svgEl("line", {
        x1: m.left, y1: py, x2: W - m.right, y2: py,
        stroke: v === 0 ? "#1a1d21" : "#e4e0d8",
        "stroke-dasharray": v === 0 ? "none" : "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: m.left - 10, y: py + 4, "text-anchor": "end",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v.toFixed(1)));
    });

    [0.4, 0.5, 0.6, 0.7, 0.8, 0.9].forEach((v) => {
      const px = x(v);
      svg.appendChild(svgEl("line", {
        x1: px, y1: m.top, x2: px, y2: m.top + ih,
        stroke: "#e4e0d8", "stroke-dasharray": "2,3",
      }));
      svg.appendChild(svgEl("text", {
        x: px, y: m.top + ih + 18, "text-anchor": "middle",
        fill: "#5c6168", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
      }, v.toFixed(1)));
    });

    svg.appendChild(svgEl("text", {
      x: m.left, y: 15, fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "Sustainable Development Index (SDI-C, 2023)"));
    svg.appendChild(svgEl("text", {
      x: m.left + iw / 2, y: H - 10, "text-anchor": "middle",
      fill: "#1a1d21", "font-size": "12", "font-family": "IBM Plex Mono, monospace",
    }, "Planetary pressures-adjusted HDI (PHDI, HDR 2026)"));

    pts.forEach((c) => {
      const matchesRegion = compRegion === "All" || c.region === compRegion;
      const isHigh = highlightIso && c.iso === highlightIso;
      const dimmed = !matchesRegion || (highlightIso && !isHigh);
      const cx = x(c.phdi);
      const cy = y(c.sdi_c);
      const penalty = c.hdi - c.phdi;
      const col = penalty > 0.14 ? "#b84a27" : (c.sdi_c >= 0.75 ? "#1b5e63" : (REGION_COLORS[c.region] || "#5c6168"));

      const g = svgEl("g", { style: "cursor: pointer;" });
      g.appendChild(svgEl("circle", {
        cx, cy, r: isHigh ? 7.5 : 4.8,
        fill: col,
        "fill-opacity": dimmed ? "0.14" : "0.82",
        stroke: isHigh ? "#1a1d21" : "#ffffff",
        "stroke-width": isHigh ? "2" : "1.1",
      }));

      if ((!dimmed && ["URY", "CRI", "ALB", "ARM", "GBR", "CHE", "USA", "DEU", "AUS", "NOR", "CHN", "IND"].includes(c.iso)) || isHigh) {
        const compLeft = ["ARM", "CRI", "CHE"].includes(c.iso);
        const compDy = { ARM: -6, CRI: 12, URY: -6, ALB: 11, DEU: 12, CHE: 4 };
        g.appendChild(svgEl("text", {
          x: cx + (compLeft ? -7 : 7),
          y: cy + (compDy[c.iso] ?? 4),
          "text-anchor": compLeft ? "end" : "start",
          fill: isHigh ? "#1a1d21" : "#3a3f45",
          "font-size": "12",
          "font-weight": isHigh ? "700" : "500",
          "font-family": "IBM Plex Sans, sans-serif",
        }, c.name));
      }

      g.addEventListener("mousemove", (e) => {
        showTip(e, `
          <div style="font-weight:600;margin-bottom:4px;">${c.name}</div>
          <div style="font-family:IBM Plex Mono,monospace;">
            <div>HDI (${c.hdi_yr}): <b>${fmt(c.hdi, 3)}</b></div>
            <div>PHDI (${c.phdi_yr}): <b>${fmt(c.phdi, 3)}</b> <span style="color:#f4a28c;">(-${fmt(penalty, 3)})</span></div>
            <div>SDI-C (${c.sdi_yr}): <b>${fmt(c.sdi_c, 3)}</b></div>
            <div>SDI-1850: <b>${fmt(c.sdi_1850, 3)}</b></div>
          </div>
        `);
      });
      g.addEventListener("mouseleave", hideTip);
      svg.appendChild(g);
    });
  }

  // ---------------- Wire Controls & Boot ----------------
  function initControls() {
    const sorted = [...DATA.countries].sort((a, b) => a.name.localeCompare(b.name));

    const scatterSel = document.getElementById("scatter-highlight");
    if (scatterSel) {
      sorted.filter((c) => c.cons_r3 !== null && c.ihdi !== null).forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.iso;
        opt.textContent = c.name;
        scatterSel.appendChild(opt);
      });
      scatterSel.addEventListener("change", renderScatter);
    }

    const trailSel = document.getElementById("trajectory-select");
    if (trailSel) {
      sorted.filter((c) => c.series && c.series.length >= 5).forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.iso;
        opt.textContent = c.name;
        trailSel.appendChild(opt);
      });
      trailSel.value = selectedTrailIso;
      trailSel.addEventListener("change", () => {
        selectedTrailIso = trailSel.value;
        renderDecouple();
        renderTrajectory();
      });
    }

    const compSel = document.getElementById("composite-highlight");
    if (compSel) {
      sorted.filter((c) => c.phdi !== null && c.sdi_c !== null).forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.iso;
        opt.textContent = c.name;
        compSel.appendChild(opt);
      });
      compSel.addEventListener("change", renderComposite);
    }

    document.querySelectorAll("[data-scatter-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        scatterColorMode = btn.getAttribute("data-scatter-color");
        document.querySelectorAll("[data-scatter-color]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderScatter();
      });
    });

    document.querySelectorAll("[data-scatter-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRegion = btn.getAttribute("data-scatter-region");
        document.querySelectorAll("[data-scatter-region]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderScatter();
      });
    });

    document.querySelectorAll("[data-decouple-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        decoupleIndex = btn.getAttribute("data-decouple-idx");
        document.querySelectorAll("[data-decouple-idx]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderDecouple();
      });
    });

    document.querySelectorAll("[data-wid-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        widPreset = btn.getAttribute("data-wid-preset");
        document.querySelectorAll("[data-wid-preset]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderInequality();
      });
    });

    document.getElementById("wid-sort")?.addEventListener("change", (e) => {
      widSort = e.target.value;
      renderInequality();
    });
    document.getElementById("wid-gas")?.addEventListener("change", (e) => {
      widGas = e.target.value;
      renderInequality();
    });

    document.querySelectorAll("[data-comp-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        compRegion = btn.getAttribute("data-comp-region");
        document.querySelectorAll("[data-comp-region]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderComposite();
      });
    });
  }

  fetch("assets/data/co2_v2_data.json")
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((json) => {
      DATA = json;
      initControls();
      renderScatter();
      renderFrontier();
      renderDecouple();
      renderTrajectory();
      renderInequality();
      renderComposite();
    })
    .catch((err) => {
      const msg = document.getElementById("data-error");
      if (msg) {
        msg.style.display = "block";
        msg.textContent = "Could not load assets/data/co2_v2_data.json (" + err.message + "). Serve via HTTP (e.g. python3 -m http.server) or visit www.knoepfli.me.";
      }
    });
})();
