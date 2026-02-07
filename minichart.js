// MiniChart — Lightweight Canvas Chart Library (no dependencies)
// Supports: bar, line, doughnut, radar charts
// API compatible subset of Chart.js for drop-in replacement

(function (global) {
  "use strict";

  const defaultColors = [
    "#6c5ce7", "#00b894", "#fdcb6e", "#fd79a8", "#74b9ff",
    "#a29bfe", "#55efc4", "#ffeaa7", "#fab1a0", "#81ecec",
    "#dfe6e9", "#b2bec3", "#636e72", "#e17055", "#0984e3"
  ];

  const defaults = {
    color: "#8b8fa3",
    borderColor: "rgba(42,46,61,0.5)",
    font: { family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", size: 12 },
  };

  function dpr() { return window.devicePixelRatio || 1; }

  function setupCanvas(canvas) {
    const r = dpr();
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width || 400;
    const h = canvas.getAttribute("data-height") ? +canvas.getAttribute("data-height") : Math.min(w * 0.55, 400);
    canvas.width = w * r;
    canvas.height = h * r;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(r, r);
    return { ctx, w, h };
  }

  function truncText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "...").width > maxW) text = text.slice(0, -1);
    return text + "...";
  }

  // ── Bar Chart ──
  function drawBar(canvas, config) {
    const { ctx, w, h } = setupCanvas(canvas);
    const opts = config.options || {};
    const horizontal = opts.indexAxis === "y";
    const labels = config.data.labels || [];
    const datasets = config.data.datasets || [];
    const showLegend = !(opts.plugins && opts.plugins.legend && opts.plugins.legend.display === false);
    const scales = opts.scales || {};

    const pad = { top: 20, right: 20, bottom: 50, left: 55 };
    if (showLegend && datasets.length > 1) pad.top = 40;
    if (horizontal) { pad.left = 110; pad.bottom = 30; }

    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.font = `${defaults.font.size}px ${defaults.font.family}`;
    ctx.textBaseline = "middle";

    // Determine axis range
    let allVals = [];
    datasets.forEach(ds => ds.data.forEach(v => { if (v != null) allVals.push(v); }));
    const dataAxis = horizontal ? (scales.x || {}) : (scales.y || {});
    let minVal = dataAxis.min != null ? dataAxis.min : Math.min(0, ...allVals);
    let maxVal = dataAxis.max != null ? dataAxis.max : Math.max(...allVals) * 1.05;
    if (maxVal === minVal) maxVal = minVal + 1;
    const range = maxVal - minVal;

    function valToPos(v) { return ((v - minVal) / range); }

    // Grid + axis labels
    ctx.strokeStyle = defaults.borderColor;
    ctx.fillStyle = defaults.color;
    ctx.lineWidth = 0.5;
    const stepSize = dataAxis.ticks && dataAxis.ticks.stepSize ? dataAxis.ticks.stepSize : null;
    const numTicks = stepSize ? Math.floor(range / stepSize) + 1 : 6;
    const tickStep = stepSize || (range / (numTicks - 1));

    if (!horizontal) {
      // Vertical bar: Y axis ticks
      for (let i = 0; i < numTicks; i++) {
        const v = minVal + i * tickStep;
        if (v > maxVal + 0.001) break;
        const y = pad.top + plotH - valToPos(v) * plotH;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText(v % 1 === 0 ? v.toString() : v.toFixed(1), pad.left - 8, y);
      }
      // X axis labels
      const groupW = plotW / labels.length;
      ctx.textAlign = "center";
      labels.forEach((label, i) => {
        const x = pad.left + groupW * i + groupW / 2;
        const maxLabelW = groupW - 4;
        ctx.save();
        if (labels.length > 8) {
          ctx.translate(x, h - pad.bottom + 12);
          ctx.rotate(-0.5);
          ctx.textAlign = "right";
          ctx.fillText(truncText(ctx, label, maxLabelW + 20), 0, 0);
        } else {
          ctx.fillText(truncText(ctx, label, maxLabelW), x, h - pad.bottom + 16);
        }
        ctx.restore();
      });
      // Bars
      const barSets = datasets.length;
      const barGroupW = groupW * 0.7;
      const barW = barGroupW / barSets;
      datasets.forEach((ds, di) => {
        ds.data.forEach((v, i) => {
          if (v == null) return;
          const x = pad.left + groupW * i + (groupW - barGroupW) / 2 + barW * di;
          const barH = valToPos(v) * plotH;
          const y = pad.top + plotH - barH;
          const color = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[i] || defaultColors[i % defaultColors.length] : ds.backgroundColor || defaultColors[di];
          ctx.fillStyle = color;
          const r = ds.borderRadius || 0;
          roundRect(ctx, x, y, barW - 1, barH, r);
        });
      });
    } else {
      // Horizontal bar: X axis ticks
      for (let i = 0; i < numTicks; i++) {
        const v = minVal + i * tickStep;
        if (v > maxVal + 0.001) break;
        const x = pad.left + valToPos(v) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, pad.top + plotH);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillText(v % 1 === 0 ? v.toString() : v.toFixed(1), x, h - pad.bottom + 14);
      }
      // Y axis labels
      const groupH = plotH / labels.length;
      ctx.textAlign = "right";
      labels.forEach((label, i) => {
        const y = pad.top + groupH * i + groupH / 2;
        ctx.fillStyle = defaults.color;
        ctx.fillText(truncText(ctx, label, pad.left - 12), pad.left - 8, y);
      });
      // Bars
      const barSets = datasets.length;
      const barGroupH = groupH * 0.7;
      const barH = barGroupH / barSets;
      datasets.forEach((ds, di) => {
        ds.data.forEach((v, i) => {
          if (v == null) return;
          const groupH2 = plotH / labels.length;
          const y = pad.top + groupH2 * i + (groupH2 - barGroupH) / 2 + barH * di;
          const barW2 = valToPos(v) * plotW;
          const color = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[i] || defaultColors[i % defaultColors.length] : ds.backgroundColor || defaultColors[di];
          ctx.fillStyle = color;
          roundRect(ctx, pad.left, y, barW2, barH - 1, ds.borderRadius || 0);
        });
      });
    }

    // Legend
    if (showLegend && datasets.length > 1) {
      drawLegend(ctx, datasets, w, 8);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    if (r <= 0) { ctx.fillRect(x, y, w, h); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  // ── Line Chart ──
  function drawLine(canvas, config) {
    const { ctx, w, h } = setupCanvas(canvas);
    const opts = config.options || {};
    const labels = config.data.labels || [];
    const datasets = config.data.datasets || [];
    const scales = opts.scales || {};

    const pad = { top: 40, right: 20, bottom: 40, left: 55 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.font = `${defaults.font.size}px ${defaults.font.family}`;

    // Y range
    let allVals = [];
    datasets.forEach(ds => { if (!ds.hidden) ds.data.forEach(v => { if (v != null) allVals.push(v); }); });
    const yAxis = scales.y || {};
    let minVal = yAxis.min != null ? yAxis.min : Math.min(...allVals) * 0.95;
    let maxVal = yAxis.max != null ? yAxis.max : Math.max(...allVals) * 1.05;
    if (maxVal === minVal) maxVal = minVal + 1;
    const range = maxVal - minVal;
    function yPos(v) { return pad.top + plotH - ((v - minVal) / range) * plotH; }
    function xPos(i) { return pad.left + (i / (labels.length - 1 || 1)) * plotW; }

    // Grid
    ctx.strokeStyle = defaults.borderColor;
    ctx.fillStyle = defaults.color;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const v = minVal + (range / 5) * i;
      const y = yPos(v);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(v.toFixed(1), pad.left - 8, y + 4);
    }
    // X labels
    ctx.textAlign = "center";
    const labelSkip = Math.max(1, Math.ceil(labels.length / 10));
    labels.forEach((label, i) => {
      if (i % labelSkip === 0) ctx.fillText(label, xPos(i), h - pad.bottom + 16);
    });

    // Lines
    datasets.forEach((ds, di) => {
      if (ds.hidden) return;
      ctx.strokeStyle = ds.borderColor || defaultColors[di];
      ctx.lineWidth = ds.borderWidth || 2;
      if (ds.borderDash) ctx.setLineDash(ds.borderDash);
      else ctx.setLineDash([]);

      // Fill area
      if (ds.fill) {
        ctx.beginPath();
        ctx.moveTo(xPos(0), yPos(ds.data[0]));
        ds.data.forEach((v, i) => { if (i > 0) ctx.lineTo(xPos(i), yPos(v)); });
        ctx.lineTo(xPos(ds.data.length - 1), pad.top + plotH);
        ctx.lineTo(xPos(0), pad.top + plotH);
        ctx.closePath();
        ctx.fillStyle = ds.backgroundColor || (ds.borderColor + "22");
        ctx.fill();
      }

      // Line
      ctx.beginPath();
      let started = false;
      ds.data.forEach((v, i) => {
        if (v == null) return;
        if (!started) { ctx.moveTo(xPos(i), yPos(v)); started = true; }
        else ctx.lineTo(xPos(i), yPos(v));
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Points
      const pr = ds.pointRadius != null ? ds.pointRadius : 3;
      if (pr > 0) {
        ds.data.forEach((v, i) => {
          if (v == null) return;
          ctx.beginPath();
          ctx.arc(xPos(i), yPos(v), pr, 0, Math.PI * 2);
          ctx.fillStyle = ds.pointBackgroundColor || ds.borderColor || defaultColors[di];
          ctx.fill();
        });
      }
    });

    drawLegend(ctx, datasets.filter(d => !d.hidden), w, 8);
  }

  // ── Doughnut Chart ──
  function drawDoughnut(canvas, config) {
    const { ctx, w, h } = setupCanvas(canvas);
    const data = config.data.datasets[0].data || [];
    const labels = config.data.labels || [];
    const colors = config.data.datasets[0].backgroundColor || defaultColors;
    const total = data.reduce((a, b) => a + b, 0);
    if (total === 0) return;

    const cx = w * 0.38;
    const cy = h / 2;
    const radius = Math.min(cx - 20, cy - 20);
    const innerRadius = radius * 0.55;

    let angle = -Math.PI / 2;
    data.forEach((v, i) => {
      const slice = (v / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + innerRadius * Math.cos(angle), cy + innerRadius * Math.sin(angle));
      ctx.arc(cx, cy, radius, angle, angle + slice);
      ctx.arc(cx, cy, innerRadius, angle + slice, angle, true);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      angle += slice;
    });

    // Legend on right
    ctx.font = `11px ${defaults.font.family}`;
    ctx.textAlign = "left";
    const legendX = cx + radius + 24;
    const legendY = Math.max(12, cy - labels.length * 9);
    labels.forEach((label, i) => {
      const y = legendY + i * 18;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(legendX, y, 10, 10);
      ctx.fillStyle = defaults.color;
      ctx.fillText(`${label} (${data[i]})`, legendX + 16, y + 8);
    });
  }

  // ── Radar Chart ──
  function drawRadar(canvas, config) {
    const { ctx, w, h } = setupCanvas(canvas);
    const labels = config.data.labels || [];
    const datasets = config.data.datasets || [];
    const scales = (config.options && config.options.scales && config.options.scales.r) || {};
    const n = labels.length;
    if (n < 3) return;

    const cx = w / 2;
    const cy = h / 2 + 10;
    const radius = Math.min(cx, cy) - 50;
    const minVal = scales.min != null ? scales.min : 0;
    const maxVal = scales.max != null ? scales.max : 10;
    const range = maxVal - minVal;
    const step = scales.ticks && scales.ticks.stepSize ? scales.ticks.stepSize : range / 5;
    const rings = Math.round(range / step);

    function angleFor(i) { return (Math.PI * 2 * i) / n - Math.PI / 2; }
    function pointAt(i, v) {
      const a = angleFor(i);
      const r = ((v - minVal) / range) * radius;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }

    // Grid rings
    ctx.strokeStyle = defaults.borderColor;
    ctx.lineWidth = 0.5;
    for (let r = 1; r <= rings; r++) {
      const frac = r / rings;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = angleFor(i % n);
        const px = cx + radius * frac * Math.cos(a);
        const py = cy + radius * frac * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      // Tick label
      ctx.fillStyle = defaults.color;
      ctx.font = `10px ${defaults.font.family}`;
      ctx.textAlign = "center";
      ctx.fillText((minVal + step * r).toFixed(1), cx + 2, cy - radius * frac - 4);
    }

    // Spokes + labels
    ctx.font = `${defaults.font.size}px ${defaults.font.family}`;
    for (let i = 0; i < n; i++) {
      const a = angleFor(i);
      const ex = cx + radius * Math.cos(a);
      const ey = cy + radius * Math.sin(a);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
      const lx = cx + (radius + 18) * Math.cos(a);
      const ly = cy + (radius + 18) * Math.sin(a);
      ctx.fillStyle = defaults.color;
      ctx.textAlign = Math.abs(a) < 0.1 || Math.abs(a - Math.PI) < 0.1 ? "center" : a > -Math.PI / 2 && a < Math.PI / 2 ? "left" : "right";
      ctx.fillText(labels[i], lx, ly + 4);
    }

    // Data polygons
    datasets.forEach((ds, di) => {
      ctx.beginPath();
      ds.data.forEach((v, i) => {
        const [px, py] = pointAt(i, v);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = ds.backgroundColor || "rgba(108,92,231,0.15)";
      ctx.fill();
      ctx.strokeStyle = ds.borderColor || defaultColors[di];
      ctx.lineWidth = 2;
      if (ds.borderDash) ctx.setLineDash(ds.borderDash);
      else ctx.setLineDash([]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Points
      ds.data.forEach((v, i) => {
        const [px, py] = pointAt(i, v);
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fillStyle = ds.pointBackgroundColor || ds.borderColor || defaultColors[di];
        ctx.fill();
      });
    });

    drawLegend(ctx, datasets, w, 4);
  }

  // ── Shared legend ──
  function drawLegend(ctx, datasets, w, y) {
    ctx.font = `11px ${defaults.font.family}`;
    let x = w / 2 - (datasets.length * 70) / 2;
    datasets.forEach((ds, i) => {
      const color = ds.borderColor || ds.backgroundColor || defaultColors[i];
      const actualColor = Array.isArray(color) ? color[0] : color;
      ctx.fillStyle = actualColor;
      ctx.fillRect(x, y, 10, 10);
      ctx.fillStyle = defaults.color;
      const label = ds.label || "";
      ctx.textAlign = "left";
      ctx.fillText(label, x + 14, y + 9);
      x += ctx.measureText(label).width + 30;
    });
  }

  // ── Chart class (Chart.js compatible API) ──
  class MiniChart {
    constructor(canvas, config) {
      if (typeof canvas === "string") canvas = document.getElementById(canvas);
      this.canvas = canvas;
      this.config = config;
      this.render();
    }

    render() {
      const type = this.config.type;
      if (type === "bar") drawBar(this.canvas, this.config);
      else if (type === "line") drawLine(this.canvas, this.config);
      else if (type === "doughnut" || type === "pie") drawDoughnut(this.canvas, this.config);
      else if (type === "radar") drawRadar(this.canvas, this.config);
    }

    destroy() {
      const r = dpr();
      const ctx = this.canvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    toDataURL(type) { return this.canvas.toDataURL(type || "image/png"); }
  }

  // Expose Chart.js compatible interface
  MiniChart.defaults = defaults;
  global.Chart = MiniChart;

})(typeof window !== "undefined" ? window : this);
