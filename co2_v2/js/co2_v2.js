/* ==========================================================================
   CO2 & Human Development v2: Interactive Plotly.js Essay
   Reads precomputed static JSON payloads from co2_v2/data/processed/.
   ========================================================================== */

(function () {
  "use strict";

  const PALETTE = {
    charcoal: "#1f2933",
    inkMuted: "#5c6168",
    teal: "#0f766e",
    ochre: "#d97706",
    brick: "#b91c1c",
    crimson: "#7f1d1d",
    slate: "#64748b",
    neutral: "#94a3b8",
    lineGray: "#cbd5e1",
    grid: "#e5e7eb",
  };

  const PLOT_CONFIG = {
    responsive: true,
    displayModeBar: false,
  };

  const BASE_FONT = {
    family: '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif',
    color: PALETTE.charcoal,
    size: 12,
  };

  const DATA_FILES = {
    meta: "co2_v2/data/processed/meta.json",
    panel: "co2_v2/data/processed/act1_country_panel.json",
    postParis: "co2_v2/data/processed/act1_post_paris.json",
    theil: "co2_v2/data/processed/act2_decomposition.json",
    dumbbells: "co2_v2/data/processed/act3_dumbbells.json",
    shares: "co2_v2/data/processed/act4_shares.json",
  };

  const state = {
    data: null,
    act1Metric: "ihdi",
    act1Year: 2024,
    act1RefLines: false,
    act3Region: "all",
    act3Scale: "linear",
    act3ShowTop1: false,
  };

  function isMobile(container) {
    if (container && container.clientWidth && container.clientWidth < 520) {
      return true;
    }
    return window.innerWidth < 600;
  }

  function fmt(val, digits) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) {
      return "n/a";
    }
    return Number(val).toFixed(digits);
  }

  function fmtSigned(val, digits) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) {
      return "n/a";
    }
    const num = Number(val);
    const prefix = num > 0 ? "+" : "";
    return prefix + num.toFixed(digits);
  }

  function baseLayout(overrides) {
    return Object.assign(
      {
        font: BASE_FONT,
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        hoverlabel: {
          bgcolor: PALETTE.charcoal,
          bordercolor: PALETTE.charcoal,
          font: { color: "#ffffff", family: BASE_FONT.family, size: 12 },
        },
      },
      overrides || {}
    );
  }

  function setPressedGroup(selector, attrName, activeValue) {
    document.querySelectorAll(selector).forEach(function (btn) {
      const match = btn.getAttribute(attrName) === activeValue;
      btn.setAttribute("aria-pressed", match ? "true" : "false");
    });
  }

  function showError(msg) {
    const el = document.getElementById("v2-data-error");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }

  function populateMetadata(meta) {
    const mappings = {
      "meta-build-date": meta.build_date,
      "meta-terr-yr": meta.sources && meta.sources.owid_co2 && meta.sources.owid_co2.max_terr_year,
      "meta-cons-yr": meta.sources && meta.sources.owid_co2 && meta.sources.owid_co2.max_cons_year,
      "meta-gdp-yr": meta.sources && meta.sources.owid_co2 && meta.sources.owid_co2.max_gdp_year,
      "meta-ihdi-yr": meta.sources && meta.sources.undp_hdr && meta.sources.undp_hdr.max_ihdi_year,
      "meta-wid-yr": meta.sources && meta.sources.wid_carbon && meta.sources.wid_carbon.max_year,
    };
    Object.keys(mappings).forEach(function (id) {
      const el = document.getElementById(id);
      if (el && mappings[id] !== undefined && mappings[id] !== null) {
        el.textContent = String(mappings[id]);
      }
    });
  }

  // ---------------- Chart 1A: Country Scatter ----------------
  function renderAct1Scatter() {
    const container = document.getElementById("chart-act1-scatter");
    if (!container || !state.data) return;

    const metric = state.act1Metric;
    const metricLabel = metric.toUpperCase();
    const titleMetric = document.getElementById("act1-title-metric");
    if (titleMetric) titleMetric.textContent = metricLabel;

    const postParisByIso = {};
    state.data.postParis.countries.forEach(function (c) {
      postParisByIso[c.iso3] = c;
    });

    const rows = state.data.panel.rows.filter(function (r) {
      return (
        r.year === state.act1Year &&
        r.cons_co2_roll3 !== null &&
        r[metric] !== null
      );
    });

    const withSlope = [];
    const noSlope = [];
    rows.forEach(function (r) {
      const pp = postParisByIso[r.iso3] || {};
      const item = Object.assign({}, r, {
        slope: pp.cons_co2_slope !== undefined ? pp.cons_co2_slope : null,
      });
      if (item.slope !== null) {
        withSlope.push(item);
      } else {
        noSlope.push(item);
      }
    });

    function markerSize(pop) {
      if (!pop || pop <= 0) return 7;
      return Math.max(6, Math.min(34, Math.sqrt(pop / 1e6) * 1.4 + 5.5));
    }

    function buildHover(d) {
      return (
        "<b>" + d.country + "</b> (" + d.year + ")<br>" +
        "Consumption CO2 (3-yr avg): " + fmt(d.cons_co2_roll3, 2) + " t/person<br>" +
        "Consumption CO2 (annual): " + fmt(d.cons_co2_pc, 2) + " t/person<br>" +
        "Territorial CO2 (annual): " + fmt(d.terr_co2_pc, 2) + " t/person<br>" +
        "IHDI: " + fmt(d.ihdi, 3) + " | HDI: " + fmt(d.hdi, 3) + " | PHDI: " + fmt(d.phdi, 3) + "<br>" +
        "Post-Paris CO2 slope (2015+): " + (d.slope !== null ? fmtSigned(d.slope, 3) + " t/cap/yr" : "n/a")
      );
    }

    const mobile = isMobile(container);
    const colorbarCfg = mobile
      ? {
          title: { text: "2015+ CO2 slope (t/cap/yr)", side: "top", font: { size: 10 } },
          orientation: "h",
          x: 0.5,
          xanchor: "center",
          y: 1.15,
          len: 0.85,
          thickness: 10,
          tickfont: { size: 10 },
        }
      : {
          title: { text: "2015+ CO2 slope<br>(t/cap/yr)", font: { size: 11 } },
          thickness: 12,
          len: 0.72,
          x: 1.02,
          tickfont: { size: 10 },
        };

    const traces = [
      {
        type: "scatter",
        mode: "markers",
        name: "With 2015+ slope",
        showlegend: false,
        x: withSlope.map(function (d) { return d.cons_co2_roll3; }),
        y: withSlope.map(function (d) { return d[metric]; }),
        text: withSlope.map(buildHover),
        hovertemplate: "%{text}<extra></extra>",
        marker: {
          size: withSlope.map(function (d) { return markerSize(d.population); }),
          color: withSlope.map(function (d) { return d.slope; }),
          cmin: -0.45,
          cmax: 0.45,
          colorscale: [
            [0, PALETTE.teal],
            [0.5, "#cbd5e1"],
            [1, PALETTE.brick],
          ],
          colorbar: colorbarCfg,
          opacity: 0.86,
          line: { color: "#ffffff", width: 0.9 },
        },
      },
    ];

    if (noSlope.length > 0) {
      traces.push({
        type: "scatter",
        mode: "markers",
        name: "No 2015+ slope",
        showlegend: false,
        x: noSlope.map(function (d) { return d.cons_co2_roll3; }),
        y: noSlope.map(function (d) { return d[metric]; }),
        text: noSlope.map(buildHover),
        hovertemplate: "%{text}<extra></extra>",
        marker: {
          size: noSlope.map(function (d) { return markerSize(d.population); }),
          color: "#e2e8f0",
          opacity: 0.75,
          line: { color: PALETTE.slate, width: 1 },
        },
      });
    }

    const annotations = [];
    const che = rows.find(function (d) { return d.iso3 === "CHE"; });
    if (che) {
      traces.push({
        type: "scatter",
        mode: "markers",
        name: "Switzerland pin",
        showlegend: false,
        hoverinfo: "skip",
        x: [che.cons_co2_roll3],
        y: [che[metric]],
        marker: {
          size: markerSize(che.population) + 6,
          color: "rgba(0,0,0,0)",
          line: { color: PALETTE.charcoal, width: 2 },
        },
      });
      annotations.push({
        x: che.cons_co2_roll3,
        y: che[metric],
        text: "<b>CHE</b>",
        showarrow: true,
        arrowhead: 0,
        ax: 20,
        ay: -22,
        font: { size: 11, color: PALETTE.charcoal },
        bgcolor: "rgba(255,255,255,0.85)",
        bordercolor: PALETTE.charcoal,
        borderwidth: 1,
        borderpad: 2,
      });
    }

    const shapes = [];
    if (state.act1RefLines) {
      shapes.push(
        {
          type: "line",
          x0: 2.3,
          x1: 2.3,
          y0: 0,
          y1: 1,
          yref: "paper",
          line: { color: PALETTE.teal, width: 1.5, dash: "dash" },
        },
        {
          type: "line",
          x0: 0,
          x1: 1,
          xref: "paper",
          y0: 0.7,
          y1: 0.7,
          line: { color: PALETTE.teal, width: 1.5, dash: "dash" },
        }
      );
      annotations.push(
        {
          x: 2.3,
          y: 0.98,
          yref: "paper",
          xanchor: "left",
          xshift: 4,
          text: "2.3 tCO2/cap",
          showarrow: false,
          font: { size: 10, color: PALETTE.teal },
          bgcolor: "rgba(255,255,255,0.85)",
        },
        {
          x: 0.98,
          xref: "paper",
          y: 0.7,
          yanchor: "bottom",
          yshift: 3,
          xanchor: "right",
          text: metricLabel + " 0.70",
          showarrow: false,
          font: { size: 10, color: PALETTE.teal },
          bgcolor: "rgba(255,255,255,0.85)",
        }
      );
    }

    const maxX = Math.max(24, Math.ceil(Math.max.apply(null, rows.map(function (r) { return r.cons_co2_roll3; })) * 1.06));
    const minY = Math.min.apply(null, rows.map(function (r) { return r[metric]; }));

    const layout = baseLayout({
      height: mobile ? 415 : 480,
      margin: mobile ? { l: 48, r: 16, t: 68, b: 54 } : { l: 62, r: 95, t: 24, b: 54 },
      xaxis: {
        title: {
          text: mobile ? "Consumption CO2/cap (tCO2, 3-yr avg)" : "Consumption-based CO2 per capita (tCO2/person, 3-yr avg)",
          standoff: 10,
          font: { size: mobile ? 11 : 12 },
        },
        range: [0, maxX],
        gridcolor: PALETTE.grid,
        zerolinecolor: PALETTE.grid,
      },
      yaxis: {
        title: { text: metricLabel + " (0 to 1)", standoff: 8 },
        range: [Math.max(0.2, Math.floor(minY * 20) / 20 - 0.03), 1.0],
        gridcolor: PALETTE.grid,
        zeroline: false,
      },
      shapes: shapes,
      annotations: annotations,
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  // ---------------- Chart 1B: Post-Paris Slopes ----------------
  function renderAct1Slopes() {
    const container = document.getElementById("chart-act1-slopes");
    if (!container || !state.data) return;

    const mobile = isMobile(container);
    const valid = state.data.postParis.countries.filter(function (c) {
      return c.cons_co2_slope !== null && c.ihdi_change !== null;
    });

    const groups = [
      { key: "absolute_decoupling", label: "Absolute decoupling", color: PALETTE.teal },
      { key: "relative_decoupling", label: "Relative decoupling", color: PALETTE.ochre },
      { key: "rising_both", label: "Rising both", color: PALETTE.brick },
      { key: "contracting_gdp_falling_co2", label: "Contracting GDP, falling CO2", color: PALETTE.slate },
      { key: "insufficient_data", label: "No GDP window", color: PALETTE.neutral },
    ];

    const traces = groups.map(function (g) {
      const sub = valid.filter(function (c) { return c.decoupling_class === g.key; });
      return {
        type: "scatter",
        mode: "markers",
        name: g.label + " (" + sub.length + ")",
        x: sub.map(function (c) { return c.cons_co2_slope; }),
        y: sub.map(function (c) { return c.ihdi_change; }),
        text: sub.map(function (c) {
          return (
            "<b>" + c.country + "</b><br>" +
            "Consumption CO2 slope (2015+): " + fmtSigned(c.cons_co2_slope, 3) + " t/cap/yr<br>" +
            "IHDI change (2015-latest): " + fmtSigned(c.ihdi_change, 3) + "<br>" +
            "GDP/cap change" + (c.gdp_window ? " (" + c.gdp_window[0] + "-" + c.gdp_window[1] + ")" : "") + ": " +
            (c.gdp_pc_pct_change !== null ? fmtSigned(c.gdp_pc_pct_change, 1) + "%" : "n/a") + "<br>" +
            "Class: " + g.label
          );
        }),
        hovertemplate: "%{text}<extra></extra>",
        marker: {
          size: 8.5,
          color: g.color,
          opacity: 0.85,
          line: { color: "#ffffff", width: 0.8 },
        },
      };
    });

    if (!mobile) {
      const anchors = new Set(["CHE", "NOR", "GBR", "USA", "DEU", "CHN", "IND", "CRI"]);
      const anchorRows = valid.filter(function (c) { return anchors.has(c.iso3); });
      traces.push({
        type: "scatter",
        mode: "text",
        showlegend: false,
        hoverinfo: "skip",
        x: anchorRows.map(function (c) { return c.cons_co2_slope; }),
        y: anchorRows.map(function (c) { return c.ihdi_change; }),
        text: anchorRows.map(function (c) { return c.iso3; }),
        textposition: anchorRows.map(function (c) {
          if (c.iso3 === "DEU") return "bottom center";
          if (c.iso3 === "USA") return "bottom left";
          if (c.iso3 === "CRI") return "bottom right";
          if (c.iso3 === "IND") return "top right";
          return "top center";
        }),
        textfont: { size: 10, color: PALETTE.charcoal },
      });
    }

    const layout = baseLayout({
      height: mobile ? 430 : 455,
      margin: mobile ? { l: 52, r: 16, t: 24, b: 118 } : { l: 64, r: 24, t: 62, b: 54 },
      legend: {
        orientation: "h",
        y: mobile ? -0.26 : 1.04,
        yanchor: mobile ? "top" : "bottom",
        x: 0,
        font: { size: mobile ? 10 : 11 },
      },
      xaxis: {
        title: {
          text: mobile ? "2015+ CO2 slope (tCO2/cap/yr)" : "Post-Paris consumption CO2 slope (tCO2/cap/yr)",
          standoff: 10,
          font: { size: mobile ? 11 : 12 },
        },
        gridcolor: PALETTE.grid,
        zeroline: true,
        zerolinecolor: PALETTE.charcoal,
        zerolinewidth: 1,
      },
      yaxis: {
        title: { text: "IHDI change (2015 to latest)", standoff: 8 },
        gridcolor: PALETTE.grid,
        zeroline: true,
        zerolinecolor: PALETTE.charcoal,
        zerolinewidth: 1,
      },
      annotations: [
        {
          xref: "paper",
          yref: "paper",
          x: 0.02,
          y: 0.97,
          xanchor: "left",
          yanchor: "top",
          text: "<b>IHDI up, CO2 falling</b>",
          showarrow: false,
          font: { size: 11, color: PALETTE.teal },
          bgcolor: "rgba(255,255,255,0.85)",
        },
        {
          xref: "paper",
          yref: "paper",
          x: 0.98,
          y: 0.97,
          xanchor: "right",
          yanchor: "top",
          text: "<b>IHDI up, CO2 rising</b>",
          showarrow: false,
          font: { size: 11, color: PALETTE.brick },
          bgcolor: "rgba(255,255,255,0.85)",
        },
      ],
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  // ---------------- Chart 2: Theil Decomposition ----------------
  function renderAct2Theil() {
    const container = document.getElementById("chart-act2-theil");
    if (!container || !state.data) return;

    const mobile = isMobile(container);
    const rows = state.data.theil.theil_decomposition;
    const years = rows.map(function (r) { return String(r.year); });
    const between = rows.map(function (r) { return r.between_country_pct; });
    const within = rows.map(function (r) { return r.within_country_pct; });

    const traces = [
      {
        type: "bar",
        name: "Between countries",
        x: years,
        y: between,
        width: 0.48,
        marker: { color: PALETTE.slate },
        text: between.map(function (v) { return "<b>" + v + "%</b>"; }),
        textposition: "inside",
        insidetextanchor: "middle",
        textfont: { color: "#ffffff", size: 15 },
        hovertemplate: "%{x} Between countries: %{y}%<extra></extra>",
      },
      {
        type: "bar",
        name: "Within countries",
        x: years,
        y: within,
        width: 0.48,
        marker: { color: PALETTE.teal },
        text: within.map(function (v) { return "<b>" + v + "%</b>"; }),
        textposition: "inside",
        insidetextanchor: "middle",
        textfont: { color: "#ffffff", size: 15 },
        hovertemplate: "%{x} Within countries: %{y}%<extra></extra>",
      },
    ];

    const layout = baseLayout({
      barmode: "stack",
      height: mobile ? 340 : 350,
      margin: { l: 52, r: 20, t: 68, b: 44 },
      legend: {
        orientation: "h",
        x: 0.5,
        xanchor: "center",
        y: 1.06,
        yanchor: "bottom",
      },
      xaxis: {
        type: "category",
        tickfont: { size: 13, color: PALETTE.charcoal },
      },
      yaxis: {
        title: { text: "Share of global inequality (%)", standoff: 8 },
        range: [0, 102],
        ticksuffix: "%",
        gridcolor: PALETTE.grid,
        zeroline: false,
      },
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  // ---------------- Chart 3: Distributional Dumbbells ----------------
  function renderAct3Dumbbells() {
    const container = document.getElementById("chart-act3-dumbbells");
    if (!container || !state.data) return;

    const payload = state.data.dumbbells;
    if (!payload.wid_available || !payload.countries || payload.countries.length === 0) {
      container.innerHTML = '<p class="v2-error-banner">WID distributional data not found in co2_v2/data/processed/act3_dumbbells.json.</p>';
      return;
    }

    const mobile = isMobile(container);
    let rows = payload.countries.filter(function (c) {
      if (!c.is_shortlist) return false;
      if (state.act3Region === "all") return true;
      return c.region_group === state.act3Region;
    });

    // Reverse so highest IHDI sits at top of Y axis
    rows = rows.slice().reverse();

    const yLabels = rows.map(function (c) {
      const ihdiStr = c.ihdi_latest !== null ? c.ihdi_latest.toFixed(2) : "n/a";
      return mobile ? c.country + " (" + ihdiStr + ")" : c.country + " (IHDI " + ihdiStr + ")";
    });

    const lineX = [];
    const lineY = [];
    const extX = [];
    const extY = [];
    rows.forEach(function (c, idx) {
      const y = yLabels[idx];
      if (c.ghg_p0p50 !== null && c.ghg_p90p100 !== null) {
        lineX.push(c.ghg_p0p50, c.ghg_p90p100, null);
        lineY.push(y, y, null);
      }
      if (state.act3ShowTop1 && c.ghg_p90p100 !== null && c.ghg_p99p100 !== null) {
        extX.push(c.ghg_p90p100, c.ghg_p99p100, null);
        extY.push(y, y, null);
      }
    });

    function buildHover(c, groupLabel, val) {
      return (
        "<b>" + c.country + "</b> (IHDI " + fmt(c.ihdi_latest, 3) + ")<br>" +
        groupLabel + ": <b>" + fmt(val, 2) + " tCO2e/person</b><br>" +
        "Bottom 50%: " + fmt(c.ghg_p0p50, 2) + " | Middle 40%: " + fmt(c.ghg_p50p90, 2) + "<br>" +
        "National avg: " + fmt(c.ghg_p0p100, 2) + " | Top 10%: " + fmt(c.ghg_p90p100, 2) + "<br>" +
        "Top 1%: " + fmt(c.ghg_p99p100, 2) + " | Top 10% / Bottom 50%: " + fmt(c.ratio_t10_to_b50, 1) + "x"
      );
    }

    const traces = [
      {
        type: "scatter",
        mode: "lines",
        showlegend: false,
        hoverinfo: "skip",
        x: lineX,
        y: lineY,
        line: { color: PALETTE.lineGray, width: 3 },
      },
    ];

    if (state.act3ShowTop1) {
      traces.push({
        type: "scatter",
        mode: "lines",
        showlegend: false,
        hoverinfo: "skip",
        x: extX,
        y: extY,
        line: { color: "#fca5a5", width: 2, dash: "dot" },
      });
    }

    traces.push(
      {
        type: "scatter",
        mode: "markers",
        name: "Bottom 50%",
        x: rows.map(function (c) { return c.ghg_p0p50; }),
        y: yLabels,
        text: rows.map(function (c) { return buildHover(c, "Bottom 50% (p0p50)", c.ghg_p0p50); }),
        hovertemplate: "%{text}<extra></extra>",
        marker: { color: PALETTE.teal, size: 10, line: { color: "#ffffff", width: 0.8 } },
      },
      {
        type: "scatter",
        mode: "markers",
        name: "Middle 40%",
        x: rows.map(function (c) { return c.ghg_p50p90; }),
        y: yLabels,
        text: rows.map(function (c) { return buildHover(c, "Middle 40% (p50p90)", c.ghg_p50p90); }),
        hovertemplate: "%{text}<extra></extra>",
        marker: { color: PALETTE.ochre, size: 10, line: { color: "#ffffff", width: 0.8 } },
      },
      {
        type: "scatter",
        mode: "markers",
        name: "National avg",
        x: rows.map(function (c) { return c.ghg_p0p100; }),
        y: yLabels,
        text: rows.map(function (c) { return buildHover(c, "National avg (p0p100)", c.ghg_p0p100); }),
        hovertemplate: "%{text}<extra></extra>",
        marker: {
          symbol: "line-ns-open",
          color: PALETTE.charcoal,
          size: 13,
          line: { color: PALETTE.charcoal, width: 2.5 },
        },
      },
      {
        type: "scatter",
        mode: "markers",
        name: "Top 10%",
        x: rows.map(function (c) { return c.ghg_p90p100; }),
        y: yLabels,
        text: rows.map(function (c) { return buildHover(c, "Top 10% (p90p100)", c.ghg_p90p100); }),
        hovertemplate: "%{text}<extra></extra>",
        marker: { color: PALETTE.brick, size: 11, line: { color: "#ffffff", width: 0.8 } },
      }
    );

    if (state.act3ShowTop1) {
      traces.push({
        type: "scatter",
        mode: "markers",
        name: "Top 1%",
        x: rows.map(function (c) { return c.ghg_p99p100; }),
        y: yLabels,
        text: rows.map(function (c) { return buildHover(c, "Top 1% (p99p100)", c.ghg_p99p100); }),
        hovertemplate: "%{text}<extra></extra>",
        marker: { symbol: "diamond", color: PALETTE.crimson, size: 10, line: { color: "#ffffff", width: 0.8 } },
      });
    }

    const height = Math.max(320, rows.length * 36 + (mobile ? 140 : 115));
    container.style.height = height + "px";

    const layout = baseLayout({
      height: height,
      margin: mobile ? { l: 132, r: 14, t: 82, b: 52 } : { l: 195, r: 24, t: 54, b: 52 },
      legend: {
        orientation: "h",
        x: 0,
        y: 1.03,
        yanchor: "bottom",
        font: { size: mobile ? 10 : 11 },
      },
      xaxis: {
        type: state.act3Scale,
        title: {
          text: mobile ? "Personal GHG (tCO2e/person/yr)" : "Modeled personal GHG footprint (tCO2e / person / yr)",
          standoff: 10,
          font: { size: mobile ? 11 : 12 },
        },
        gridcolor: PALETTE.grid,
        zeroline: false,
      },
      yaxis: {
        type: "category",
        gridcolor: "#f3f4f6",
        tickfont: { size: mobile ? 10.5 : 11.5 },
      },
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  // ---------------- Chart 4A: Global Shares (WIR 2026) ----------------
  function renderAct4Global() {
    const container = document.getElementById("chart-act4-global");
    if (!container || !state.data) return;

    const mobile = isMobile(container);
    const gs = state.data.shares.global_shares;
    const xCats = ["Consumption-related", "Private-capital ownership"];

    const series = [
      {
        name: "Top 10%",
        color: PALETTE.brick,
        vals: [gs.consumption_related.top_10_pct, gs.private_capital_ownership.top_10_pct],
      },
      {
        name: "Middle 40% (residual)",
        color: PALETTE.ochre,
        vals: [gs.consumption_related.middle_40_pct_implied, gs.private_capital_ownership.middle_40_pct_implied],
      },
      {
        name: "Bottom 50%",
        color: PALETTE.teal,
        vals: [gs.consumption_related.bottom_50_pct, gs.private_capital_ownership.bottom_50_pct],
      },
    ];

    const traces = series.map(function (s) {
      return {
        type: "bar",
        name: s.name,
        x: xCats,
        y: s.vals,
        marker: { color: s.color },
        text: s.vals.map(function (v) { return "<b>" + v + "%</b>"; }),
        textposition: "outside",
        cliponaxis: false,
        hovertemplate: "%{x} - " + s.name + ": %{y}%<extra></extra>",
      };
    });

    const layout = baseLayout({
      barmode: "group",
      height: mobile ? 335 : 355,
      margin: mobile ? { l: 48, r: 16, t: 68, b: 48 } : { l: 54, r: 20, t: 58, b: 50 },
      legend: {
        orientation: "h",
        x: 0,
        y: 1.04,
        yanchor: "bottom",
        font: { size: mobile ? 10 : 11 },
      },
      xaxis: {
        type: "category",
        tickfont: { size: mobile ? 11 : 12 },
      },
      yaxis: {
        title: { text: "Share of global emissions (%)", standoff: 8 },
        range: [0, 92],
        ticksuffix: "%",
        gridcolor: PALETTE.grid,
        zeroline: false,
      },
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  // ---------------- Chart 4B: Country Top 10% C/I Split ----------------
  function renderAct4CountryCI() {
    const container = document.getElementById("chart-act4-ci");
    if (!container || !state.data) return;

    const payload = state.data.shares;
    if (!payload.wid_ci_split_available || !payload.country_ci_split || payload.country_ci_split.length === 0) {
      container.innerHTML = '<p class="v2-methods-box">Country-level consumption vs. investment split (WID lcfghg999i / lifghg999i) is not loaded.</p>';
      return;
    }

    const mobile = isMobile(container);
    const rows = payload.country_ci_split
      .filter(function (c) { return c.is_shortlist && c.cons_p90p100 !== null && c.inv_p90p100 !== null; })
      .slice()
      .sort(function (a, b) {
        return (a.total_p90p100 || 0) - (b.total_p90p100 || 0);
      });

    const yNames = rows.map(function (c) { return c.country; });

    function hoverText(c) {
      return (
        "<b>" + c.country + "</b> (Top 10%, " + c.wid_year + ")<br>" +
        "Consumption (lcfghg999i): " + fmt(c.cons_p90p100, 2) + " tCO2e<br>" +
        "Investment / ownership (lifghg999i): " + fmt(c.inv_p90p100, 2) + " tCO2e<br>" +
        "Total Top 10% footprint: " + fmt(c.total_p90p100, 2) + " tCO2e<br>" +
        "Ownership share of Top 10%: " + fmt(c.inv_share_t10_pct, 1) + "%"
      );
    }

    const traces = [
      {
        type: "bar",
        orientation: "h",
        name: "Consumption (Top 10%)",
        y: yNames,
        x: rows.map(function (c) { return c.cons_p90p100; }),
        marker: { color: PALETTE.teal },
        text: rows.map(hoverText),
        hovertemplate: "%{text}<extra></extra>",
        textposition: "none",
      },
      {
        type: "bar",
        orientation: "h",
        name: "Investment / ownership (Top 10%)",
        y: yNames,
        x: rows.map(function (c) { return c.inv_p90p100; }),
        marker: { color: PALETTE.brick },
        text: rows.map(hoverText),
        hovertemplate: "%{text}<extra></extra>",
        textposition: "none",
      },
    ];

    const annotations = mobile
      ? []
      : rows.map(function (c) {
          return {
            x: c.total_p90p100,
            y: c.country,
            xanchor: "left",
            xshift: 6,
            showarrow: false,
            text: fmt(c.total_p90p100, 1) + " t (" + Math.round(c.inv_share_t10_pct) + "% ownership)",
            font: { size: 10.5, color: PALETTE.inkMuted },
          };
        });

    const maxTotal = Math.max.apply(null, rows.map(function (c) { return c.total_p90p100 || 0; }));
    const height = Math.max(380, rows.length * 32 + (mobile ? 128 : 115));
    container.style.height = height + "px";

    const layout = baseLayout({
      barmode: "stack",
      height: height,
      margin: mobile ? { l: 106, r: 16, t: 74, b: 52 } : { l: 125, r: 24, t: 54, b: 52 },
      legend: {
        orientation: "h",
        x: 0,
        y: 1.03,
        yanchor: "bottom",
        font: { size: mobile ? 10 : 11 },
      },
      xaxis: {
        title: {
          text: mobile ? "Top 10% GHG (tCO2e/person/yr)" : "Top 10% personal GHG footprint (tCO2e / person / yr)",
          standoff: 10,
          font: { size: mobile ? 11 : 12 },
        },
        range: [0, mobile ? Math.ceil(maxTotal * 1.08) : Math.ceil(maxTotal * 1.28)],
        gridcolor: PALETTE.grid,
        zeroline: false,
      },
      yaxis: {
        type: "category",
        tickfont: { size: mobile ? 10.5 : 11.5 },
      },
      annotations: annotations,
    });

    Plotly.react(container, traces, layout, PLOT_CONFIG);
  }

  function renderAll() {
    renderAct1Scatter();
    renderAct1Slopes();
    renderAct2Theil();
    renderAct3Dumbbells();
    renderAct4Global();
    renderAct4CountryCI();
  }

  function bindControls() {
    document.querySelectorAll("[data-act1-metric]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const val = btn.getAttribute("data-act1-metric");
        if (!val || val === state.act1Metric) return;
        state.act1Metric = val;
        setPressedGroup("[data-act1-metric]", "data-act1-metric", val);
        renderAct1Scatter();
      });
    });

    const slider = document.getElementById("act1-year-slider");
    const yearOut = document.getElementById("act1-year-val");
    if (slider) {
      slider.addEventListener("input", function () {
        state.act1Year = Number(slider.value);
        if (yearOut) yearOut.textContent = String(state.act1Year);
        renderAct1Scatter();
      });
    }

    const refBtn = document.getElementById("act1-ref-toggle");
    if (refBtn) {
      refBtn.addEventListener("click", function () {
        state.act1RefLines = !state.act1RefLines;
        refBtn.setAttribute("aria-pressed", state.act1RefLines ? "true" : "false");
        refBtn.textContent = state.act1RefLines ? "Reference lines: On" : "Reference lines: Off";
        renderAct1Scatter();
      });
    }

    document.querySelectorAll("[data-act3-region]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const val = btn.getAttribute("data-act3-region");
        if (!val || val === state.act3Region) return;
        state.act3Region = val;
        setPressedGroup("[data-act3-region]", "data-act3-region", val);
        renderAct3Dumbbells();
      });
    });

    document.querySelectorAll("[data-act3-scale]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const val = btn.getAttribute("data-act3-scale");
        if (!val || val === state.act3Scale) return;
        state.act3Scale = val;
        setPressedGroup("[data-act3-scale]", "data-act3-scale", val);
        renderAct3Dumbbells();
      });
    });

    const top1Box = document.getElementById("act3-show-top1");
    if (top1Box) {
      top1Box.addEventListener("change", function () {
        state.act3ShowTop1 = Boolean(top1Box.checked);
        renderAct3Dumbbells();
      });
    }

    let resizeTimer = null;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(renderAll, 100);
    });
    if (window.matchMedia) {
      window.matchMedia("(max-width: 600px)").addEventListener("change", renderAll);
    }
  }

  function init() {
    if (typeof Plotly === "undefined") {
      showError("Chart library (Plotly.js) failed to load. Static takeaways remain readable below.");
      return;
    }

    const keys = Object.keys(DATA_FILES);
    Promise.all(
      keys.map(function (k) {
        return fetch(DATA_FILES[k]).then(function (resp) {
          if (!resp.ok) {
            throw new Error("HTTP " + resp.status + " loading " + DATA_FILES[k]);
          }
          return resp.json();
        });
      })
    )
      .then(function (results) {
        const loaded = {};
        keys.forEach(function (k, idx) {
          loaded[k] = results[idx];
        });
        state.data = loaded;

        populateMetadata(loaded.meta);

        const sharedYr = loaded.panel.latest_shared_year || 2024;
        const slider = document.getElementById("act1-year-slider");
        const yearOut = document.getElementById("act1-year-val");
        const validYears = loaded.panel.years.filter(function (y) {
          return y >= 2010 && y <= sharedYr;
        });
        if (slider && validYears.length > 0) {
          slider.min = String(validYears[0]);
          slider.max = String(sharedYr);
          slider.value = String(sharedYr);
        }
        state.act1Year = sharedYr;
        if (yearOut) yearOut.textContent = String(sharedYr);

        bindControls();
        renderAll();
      })
      .catch(function (err) {
        showError("Unable to load processed JSON datasets (" + err.message + ").");
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
