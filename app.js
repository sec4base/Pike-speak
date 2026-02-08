// ScoreCat Colorado Gymnastics Dashboard — Main Application
(function () {
  "use strict";

  // ── State ──
  let state = {
    gymnasts: DemoData.gymnasts,
    scores: DemoData.scores,
    meets: DemoData.meets,
    filters: { level: "all", gym: "all", dateStart: "2025-06-01", dateEnd: "2026-01-31" },
    currentView: "overview",
    highScoreEvent: "aa",
    charts: {},
    usingDemoData: true,
  };

  const events = ["VT", "UB", "BB", "FX"];
  const eventNames = { VT: "Vault", UB: "Bars", BB: "Beam", FX: "Floor", AA: "All-Around" };
  const eventColors = {
    VT: "#6c5ce7", UB: "#00b894", BB: "#fdcb6e", FX: "#fd79a8",
  };

  // Chart defaults are set in minichart.js

  // ── Helpers ──
  function round2(v) { return Math.round(v * 100) / 100; }

  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  function stddev(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
  }

  function scoreClass(score, level) {
    if (score >= 9.0) return "score-high";
    if (score >= 8.0) return "score-mid";
    return "score-low";
  }

  function formatScore(v) {
    return v != null ? v.toFixed(2) : "—";
  }

  // ── Data Access with Filters ──
  function getFilteredScores() {
    const f = state.filters;
    return state.scores.filter((s) => {
      if (f.dateStart && s.date < f.dateStart) return false;
      if (f.dateEnd && s.date > f.dateEnd) return false;
      if (f.level !== "all" || f.gym !== "all") {
        const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
        if (!g) return false;
        if (f.level !== "all" && g.level !== f.level) return false;
        if (f.gym !== "all" && g.gym !== f.gym) return false;
      }
      return true;
    });
  }

  function getFilteredGymnasts() {
    const f = state.filters;
    let gs = state.gymnasts;
    if (f.level !== "all") gs = gs.filter((g) => g.level === f.level);
    if (f.gym !== "all") gs = gs.filter((g) => g.gym === f.gym);
    return gs;
  }

  function gymnastScores(gymnastId, scores) {
    return scores.filter((s) => s.gymnastId === gymnastId);
  }

  // Group scores into meet-level AA scores
  function getAAScores(scores) {
    // Group by gymnastId + meetId
    const groups = {};
    for (const s of scores) {
      const key = `${s.gymnastId}-${s.meetId}`;
      if (!groups[key]) groups[key] = { gymnastId: s.gymnastId, meetId: s.meetId, date: s.date, events: {} };
      groups[key].events[s.event] = s.score;
    }
    const result = [];
    for (const g of Object.values(groups)) {
      if (events.every((e) => g.events[e] != null)) {
        g.aa = events.reduce((sum, e) => sum + g.events[e], 0);
        result.push(g);
      }
    }
    return result;
  }

  // ── Analytics ──
  function computeEventAverages(scores) {
    // Group by level then event
    const byLevel = {};
    for (const s of scores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!byLevel[g.level]) byLevel[g.level] = { VT: [], UB: [], BB: [], FX: [], gymnasts: new Set() };
      byLevel[g.level][s.event].push(s.score);
      byLevel[g.level].gymnasts.add(g.id);
    }
    return Object.entries(byLevel)
      .map(([level, data]) => ({
        level,
        vt: round2(mean(data.VT)),
        ub: round2(mean(data.UB)),
        bb: round2(mean(data.BB)),
        fx: round2(mean(data.FX)),
        count: data.gymnasts.size,
      }))
      .sort((a, b) => a.level.localeCompare(b.level, undefined, { numeric: true }));
  }

  function computeAAByLevel(aaScores) {
    const byLevel = {};
    for (const s of aaScores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!byLevel[g.level]) byLevel[g.level] = [];
      byLevel[g.level].push(s.aa);
    }
    return Object.entries(byLevel)
      .map(([level, scores]) => ({ level, avg: round2(mean(scores)), count: scores.length }))
      .sort((a, b) => a.level.localeCompare(b.level, undefined, { numeric: true }));
  }

  function computeTopAA(aaScores) {
    const byGymnast = {};
    for (const s of aaScores) {
      if (!byGymnast[s.gymnastId]) byGymnast[s.gymnastId] = [];
      byGymnast[s.gymnastId].push(s);
    }
    return Object.entries(byGymnast)
      .map(([gid, records]) => {
        const g = state.gymnasts.find((gy) => gy.id === +gid);
        return {
          gymnast: g,
          avg: round2(mean(records.map((r) => r.aa))),
          best: round2(Math.max(...records.map((r) => r.aa))),
          meets: records.length,
        };
      })
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 50);
  }

  function computeHighScores(scores, eventFilter) {
    let filtered = scores;
    if (eventFilter === "aa") {
      const aa = getAAScores(scores);
      return aa
        .map((s) => {
          const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
          const m = state.meets.find((mt) => mt.id === s.meetId);
          return { gymnast: g, score: round2(s.aa), meet: m, date: s.date };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 100);
    }
    const ev = eventFilter.toUpperCase();
    filtered = scores.filter((s) => s.event === ev);
    return filtered
      .map((s) => {
        const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
        const m = state.meets.find((mt) => mt.id === s.meetId);
        return { gymnast: g, score: s.score, meet: m, date: s.date };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 100);
  }

  function computeMostImproved(aaScores) {
    // Split season into halves
    const allDates = aaScores.map((s) => s.date).sort();
    if (allDates.length < 2) return [];
    const midDate = allDates[Math.floor(allDates.length / 2)];

    const byGymnast = {};
    for (const s of aaScores) {
      if (!byGymnast[s.gymnastId]) byGymnast[s.gymnastId] = { early: [], late: [] };
      if (s.date <= midDate) byGymnast[s.gymnastId].early.push(s.aa);
      else byGymnast[s.gymnastId].late.push(s.aa);
    }

    return Object.entries(byGymnast)
      .filter(([, d]) => d.early.length >= 2 && d.late.length >= 2)
      .map(([gid, d]) => {
        const g = state.gymnasts.find((gy) => gy.id === +gid);
        const earlyAvg = round2(mean(d.early));
        const lateAvg = round2(mean(d.late));
        return { gymnast: g, earlyAvg, lateAvg, improvement: round2(lateAvg - earlyAvg) };
      })
      .sort((a, b) => b.improvement - a.improvement)
      .slice(0, 25);
  }

  function computeMostConsistent(aaScores) {
    const byGymnast = {};
    for (const s of aaScores) {
      if (!byGymnast[s.gymnastId]) byGymnast[s.gymnastId] = [];
      byGymnast[s.gymnastId].push(s.aa);
    }

    return Object.entries(byGymnast)
      .filter(([, scores]) => scores.length >= 3)
      .map(([gid, scores]) => {
        const g = state.gymnasts.find((gy) => gy.id === +gid);
        return { gymnast: g, avg: round2(mean(scores)), std: round2(stddev(scores)), meets: scores.length };
      })
      .sort((a, b) => a.std - b.std)
      .slice(0, 25);
  }

  // ── Rendering ──
  function destroyChart(key) {
    if (state.charts[key]) { state.charts[key].destroy(); state.charts[key] = null; }
  }

  function renderOverview() {
    const scores = getFilteredScores();
    const gymnasts = getFilteredGymnasts();
    const meetIds = new Set(scores.map((s) => s.meetId));
    const gymNames = new Set(gymnasts.map((g) => g.gym));

    document.getElementById("stat-gymnasts").textContent = gymnasts.length;
    document.getElementById("stat-meets").textContent = meetIds.size;
    document.getElementById("stat-scores").textContent = scores.length.toLocaleString();
    document.getElementById("stat-gyms").textContent = gymNames.size;

    // Event distribution box chart
    destroyChart("overviewEvents");
    const eventData = events.map((e) => {
      const evScores = scores.filter((s) => s.event === e).map((s) => s.score);
      return { event: eventNames[e], avg: mean(evScores), scores: evScores };
    });
    state.charts.overviewEvents = new Chart(document.getElementById("chart-overview-events"), {
      type: "bar",
      data: {
        labels: eventData.map((d) => d.event),
        datasets: [{
          label: "Average Score",
          data: eventData.map((d) => round2(d.avg)),
          backgroundColor: [eventColors.VT, eventColors.UB, eventColors.BB, eventColors.FX],
          borderRadius: 6,
          barPercentage: 0.6,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { min: 7, max: 10, ticks: { stepSize: 0.5 } } },
      },
    });

    // Gymnasts per level
    destroyChart("overviewLevels");
    const levelCounts = {};
    for (const g of gymnasts) levelCounts[g.level] = (levelCounts[g.level] || 0) + 1;
    const sortedLevels = Object.keys(levelCounts).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    state.charts.overviewLevels = new Chart(document.getElementById("chart-overview-levels"), {
      type: "doughnut",
      data: {
        labels: sortedLevels,
        datasets: [{
          data: sortedLevels.map((l) => levelCounts[l]),
          backgroundColor: sortedLevels.map((_, i) =>
            `hsl(${260 + i * 22}, 65%, ${55 + (i % 3) * 8}%)`
          ),
          borderWidth: 0,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: "right", labels: { boxWidth: 12, padding: 8, font: { size: 11 } } } },
      },
    });

    // Timeline
    destroyChart("overviewTimeline");
    const byMonth = {};
    for (const s of scores) {
      const m = s.date.substring(0, 7);
      if (!byMonth[m]) byMonth[m] = { VT: [], UB: [], BB: [], FX: [] };
      byMonth[m][s.event].push(s.score);
    }
    const months = Object.keys(byMonth).sort();
    state.charts.overviewTimeline = new Chart(document.getElementById("chart-overview-timeline"), {
      type: "line",
      data: {
        labels: months.map((m) => {
          const [y, mo] = m.split("-");
          return new Date(y, mo - 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
        }),
        datasets: events.map((e) => ({
          label: eventNames[e],
          data: months.map((m) => round2(mean(byMonth[m][e]))),
          borderColor: eventColors[e],
          backgroundColor: eventColors[e] + "22",
          tension: 0.3,
          fill: false,
          pointRadius: 4,
        })),
      },
      options: {
        responsive: true,
        scales: { y: { min: 7, max: 10 } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });
  }

  function renderEventAverages() {
    const scores = getFilteredScores();
    const data = computeEventAverages(scores);

    // Chart
    destroyChart("eventByLevel");
    state.charts.eventByLevel = new Chart(document.getElementById("chart-event-by-level"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.level),
        datasets: events.map((e) => ({
          label: eventNames[e],
          data: data.map((d) => d[e.toLowerCase()]),
          backgroundColor: eventColors[e],
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        scales: { y: { min: 6.5, max: 10, ticks: { stepSize: 0.5 } } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-event-averages tbody");
    tbody.innerHTML = data.map((d) => `
      <tr>
        <td><strong>${d.level}</strong></td>
        <td class="${scoreClass(d.vt)}">${formatScore(d.vt)}</td>
        <td class="${scoreClass(d.ub)}">${formatScore(d.ub)}</td>
        <td class="${scoreClass(d.bb)}">${formatScore(d.bb)}</td>
        <td class="${scoreClass(d.fx)}">${formatScore(d.fx)}</td>
        <td>${d.count}</td>
      </tr>
    `).join("");
  }

  function renderAllAround() {
    const scores = getFilteredScores();
    const aaScores = getAAScores(scores);
    const byLevel = computeAAByLevel(aaScores);
    const topAA = computeTopAA(aaScores);

    // Bar chart by level
    destroyChart("aaByLevel");
    state.charts.aaByLevel = new Chart(document.getElementById("chart-aa-by-level"), {
      type: "bar",
      data: {
        labels: byLevel.map((d) => d.level),
        datasets: [{
          label: "Average All-Around",
          data: byLevel.map((d) => d.avg),
          backgroundColor: "#6c5ce7",
          borderRadius: 6,
          barPercentage: 0.5,
        }],
      },
      options: {
        responsive: true,
        indexAxis: "y",
        scales: { x: { min: 25, max: 40 } },
        plugins: { legend: { display: false } },
      },
    });

    // Distribution chart
    destroyChart("aaDistribution");
    const aaBuckets = {};
    for (const s of aaScores) {
      const bucket = Math.floor(s.aa);
      aaBuckets[bucket] = (aaBuckets[bucket] || 0) + 1;
    }
    const bucketLabels = Object.keys(aaBuckets).sort((a, b) => +a - +b);
    state.charts.aaDistribution = new Chart(document.getElementById("chart-aa-distribution"), {
      type: "bar",
      data: {
        labels: bucketLabels.map((b) => `${b}-${+b + 1}`),
        datasets: [{
          label: "Count",
          data: bucketLabels.map((b) => aaBuckets[b]),
          backgroundColor: "#a29bfe",
          borderRadius: 4,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-all-around tbody");
    tbody.innerHTML = topAA.map((d, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${d.gymnast.name}</strong></td>
        <td>${d.gymnast.gym}</td>
        <td>${d.gymnast.level}</td>
        <td class="${d.avg >= 36 ? "score-high" : d.avg >= 33 ? "score-mid" : ""}">${formatScore(d.avg)}</td>
        <td>${formatScore(d.best)}</td>
        <td>${d.meets}</td>
      </tr>
    `).join("");
  }

  function renderHighScores() {
    const scores = getFilteredScores();
    const data = computeHighScores(scores, state.highScoreEvent);

    const tbody = document.querySelector("#table-high-scores tbody");
    tbody.innerHTML = data.map((d, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${d.gymnast ? d.gymnast.name : "Unknown"}</strong></td>
        <td>${d.gymnast ? d.gymnast.gym : ""}</td>
        <td>${d.gymnast ? d.gymnast.level : ""}</td>
        <td class="score-high">${formatScore(d.score)}</td>
        <td>${d.meet ? d.meet.name : ""}</td>
        <td>${d.date}</td>
      </tr>
    `).join("");
  }

  function renderMostImproved() {
    const scores = getFilteredScores();
    const aaScores = getAAScores(scores);
    const data = computeMostImproved(aaScores);

    // Chart
    destroyChart("mostImproved");
    state.charts.mostImproved = new Chart(document.getElementById("chart-most-improved"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.gymnast.name.split(" ")[0] + " " + d.gymnast.name.split(" ")[1][0] + "."),
        datasets: [
          {
            label: "Early Season Avg",
            data: data.map((d) => d.earlyAvg),
            backgroundColor: "#74b9ff",
            borderRadius: 4,
          },
          {
            label: "Late Season Avg",
            data: data.map((d) => d.lateAvg),
            backgroundColor: "#00b894",
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        scales: { y: { min: 25, max: 40 } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-most-improved tbody");
    tbody.innerHTML = data.map((d, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${d.gymnast.name}</strong></td>
        <td>${d.gymnast.gym}</td>
        <td>${d.gymnast.level}</td>
        <td>${formatScore(d.earlyAvg)}</td>
        <td>${formatScore(d.lateAvg)}</td>
        <td class="positive">+${formatScore(d.improvement)}</td>
      </tr>
    `).join("");
  }

  function renderMostConsistent() {
    const scores = getFilteredScores();
    const aaScores = getAAScores(scores);
    const data = computeMostConsistent(aaScores);

    // Chart
    destroyChart("mostConsistent");
    state.charts.mostConsistent = new Chart(document.getElementById("chart-most-consistent"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.gymnast.name.split(" ")[0] + " " + d.gymnast.name.split(" ")[1][0] + "."),
        datasets: [
          {
            label: "AA Average",
            data: data.map((d) => d.avg),
            backgroundColor: "#6c5ce7",
            borderRadius: 4,
          },
          {
            label: "Std Deviation (lower = more consistent)",
            data: data.map((d) => d.std),
            backgroundColor: "#fdcb6e",
            borderRadius: 4,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y: { min: 25, max: 40, position: "left" },
          y1: { min: 0, max: 3, position: "right", grid: { drawOnChartArea: false } },
        },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-most-consistent tbody");
    tbody.innerHTML = data.map((d, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${d.gymnast.name}</strong></td>
        <td>${d.gymnast.gym}</td>
        <td>${d.gymnast.level}</td>
        <td>${formatScore(d.avg)}</td>
        <td class="score-high">${d.std.toFixed(3)}</td>
        <td>${d.meets}</td>
      </tr>
    `).join("");
  }

  // ── Gymnast Search & Profile ──
  function renderSearchResults(query) {
    const container = document.getElementById("search-results");
    const profile = document.getElementById("gymnast-profile");
    if (!query || query.length < 2) {
      container.innerHTML = "";
      profile.classList.add("hidden");
      return;
    }
    const q = query.toLowerCase();
    const matches = state.gymnasts.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 10);
    container.innerHTML = matches.map((g) => `
      <div class="search-result-item" data-id="${g.id}">
        <div>
          <div class="name">${g.name}</div>
          <div class="meta">${g.gym} &bull; ${g.city}</div>
        </div>
        <div class="meta">${g.level}</div>
      </div>
    `).join("");

    container.querySelectorAll(".search-result-item").forEach((el) => {
      el.addEventListener("click", () => renderGymnastProfile(+el.dataset.id));
    });
  }

  function renderGymnastProfile(gymnastId) {
    const g = state.gymnasts.find((gy) => gy.id === gymnastId);
    if (!g) return;

    const profile = document.getElementById("gymnast-profile");
    profile.classList.remove("hidden");
    document.getElementById("search-results").innerHTML = "";

    document.getElementById("profile-name").textContent = g.name;
    document.getElementById("profile-info").textContent = `${g.gym} — ${g.city}, CO — ${g.level}`;
    document.getElementById("profile-badge").textContent = g.level;

    const gScores = state.scores.filter((s) => s.gymnastId === g.id);
    const gAA = getAAScores(gScores);

    // Event averages
    const eventAvgs = {};
    for (const e of events) {
      const evScores = gScores.filter((s) => s.event === e).map((s) => s.score);
      eventAvgs[e] = evScores.length ? round2(mean(evScores)) : 0;
    }

    // Compare to level peers
    const peerScores = state.scores.filter((s) => {
      const pg = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      return pg && pg.level === g.level;
    });
    const peerAvgs = {};
    for (const e of events) {
      const evScores = peerScores.filter((s) => s.event === e).map((s) => s.score);
      peerAvgs[e] = evScores.length ? round2(mean(evScores)) : 0;
    }

    // Strengths analysis
    const strengths = [];
    // Best event
    const bestEvent = events.reduce((best, e) => eventAvgs[e] > eventAvgs[best] ? e : best, events[0]);
    const bestDiff = round2(eventAvgs[bestEvent] - peerAvgs[bestEvent]);
    strengths.push({
      icon: "star", color: "green",
      title: `Strongest Event: ${eventNames[bestEvent]}`,
      detail: `Averages ${formatScore(eventAvgs[bestEvent])} — ${bestDiff > 0 ? "+" : ""}${formatScore(bestDiff)} vs. ${g.level} peers`,
    });

    // Weakest event (area to work on)
    const worstEvent = events.reduce((worst, e) => eventAvgs[e] < eventAvgs[worst] ? e : worst, events[0]);
    strengths.push({
      icon: "target", color: "orange",
      title: `Growth Opportunity: ${eventNames[worstEvent]}`,
      detail: `Averages ${formatScore(eventAvgs[worstEvent])} — focus area for improvement`,
    });

    // Consistency
    if (gAA.length >= 3) {
      const aaStd = round2(stddev(gAA.map((s) => s.aa)));
      const consistencyNote = aaStd < 0.8 ? "Excellent consistency" : aaStd < 1.5 ? "Good consistency" : "Scores vary significantly";
      strengths.push({
        icon: "pulse", color: "blue",
        title: `Consistency: ${consistencyNote}`,
        detail: `AA standard deviation: ${aaStd.toFixed(3)} across ${gAA.length} meets`,
      });
    }

    // Improvement trend
    if (gAA.length >= 4) {
      const sorted = [...gAA].sort((a, b) => a.date.localeCompare(b.date));
      const half = Math.floor(sorted.length / 2);
      const earlyAvg = mean(sorted.slice(0, half).map((s) => s.aa));
      const lateAvg = mean(sorted.slice(half).map((s) => s.aa));
      const diff = round2(lateAvg - earlyAvg);
      const trend = diff > 0.5 ? "Strong upward trend" : diff > 0 ? "Slight improvement" : diff > -0.5 ? "Holding steady" : "Recent dip in scores";
      strengths.push({
        icon: "trend", color: diff > 0 ? "green" : "pink",
        title: `Season Trend: ${trend}`,
        detail: `Early avg ${formatScore(earlyAvg)} → Late avg ${formatScore(lateAvg)} (${diff > 0 ? "+" : ""}${formatScore(diff)})`,
      });
    }

    // Overall AA ranking within level
    const peerAA = getAAScores(peerScores);
    const peerAAByGymnast = {};
    for (const s of peerAA) {
      if (!peerAAByGymnast[s.gymnastId]) peerAAByGymnast[s.gymnastId] = [];
      peerAAByGymnast[s.gymnastId].push(s.aa);
    }
    const peerRanking = Object.entries(peerAAByGymnast)
      .map(([id, scores]) => ({ id: +id, avg: mean(scores) }))
      .sort((a, b) => b.avg - a.avg);
    const rank = peerRanking.findIndex((p) => p.id === g.id) + 1;
    if (rank > 0) {
      const pct = Math.round((rank / peerRanking.length) * 100);
      strengths.push({
        icon: "medal", color: "purple",
        title: `${g.level} Ranking: #${rank} of ${peerRanking.length}`,
        detail: `Top ${pct}% among all ${g.level} gymnasts in the dataset`,
      });
    }

    const iconMap = { star: "\u2B50", target: "\uD83C\uDFAF", pulse: "\uD83D\uDCC8", trend: "\uD83D\uDCC9", medal: "\uD83C\uDFC5" };
    document.getElementById("strengths-list").innerHTML = strengths.map((s) => `
      <div class="strength-item">
        <div class="strength-icon ${s.color}">${s.icon === "trend" && s.color === "green" ? "\uD83D\uDCC8" : iconMap[s.icon] || "\u2B50"}</div>
        <div>
          <div class="strength-title">${s.title}</div>
          <div class="strength-detail">${s.detail}</div>
        </div>
      </div>
    `).join("");

    // Radar chart
    destroyChart("profileRadar");
    state.charts.profileRadar = new Chart(document.getElementById("chart-profile-radar"), {
      type: "radar",
      data: {
        labels: events.map((e) => eventNames[e]),
        datasets: [
          {
            label: g.name,
            data: events.map((e) => eventAvgs[e]),
            borderColor: "#6c5ce7",
            backgroundColor: "rgba(108,92,231,0.15)",
            pointBackgroundColor: "#6c5ce7",
          },
          {
            label: `${g.level} Average`,
            data: events.map((e) => peerAvgs[e]),
            borderColor: "#8b8fa3",
            backgroundColor: "rgba(139,143,163,0.08)",
            borderDash: [4, 4],
            pointBackgroundColor: "#8b8fa3",
          },
        ],
      },
      options: {
        responsive: true,
        scales: { r: { min: 6, max: 10, ticks: { stepSize: 0.5 } } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // Timeline chart
    destroyChart("profileTimeline");
    const sorted = [...gAA].sort((a, b) => a.date.localeCompare(b.date));
    state.charts.profileTimeline = new Chart(document.getElementById("chart-profile-timeline"), {
      type: "line",
      data: {
        labels: sorted.map((s) => {
          const [y, m, d] = s.date.split("-");
          return `${+m}/${+d}`;
        }),
        datasets: [
          {
            label: "All-Around",
            data: sorted.map((s) => round2(s.aa)),
            borderColor: "#6c5ce7",
            backgroundColor: "rgba(108,92,231,0.1)",
            tension: 0.3,
            fill: true,
            pointRadius: 5,
          },
          ...events.map((e) => ({
            label: eventNames[e],
            data: sorted.map((s) => s.events[e]),
            borderColor: eventColors[e],
            tension: 0.3,
            fill: false,
            pointRadius: 3,
            borderWidth: 1.5,
            hidden: true,
          })),
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // History table
    const tbody = document.querySelector("#table-gymnast-history tbody");
    tbody.innerHTML = sorted.map((s) => {
      const m = state.meets.find((mt) => mt.id === s.meetId);
      return `
        <tr>
          <td>${s.date}</td>
          <td>${m ? m.name : ""}</td>
          <td class="${scoreClass(s.events.VT)}">${formatScore(s.events.VT)}</td>
          <td class="${scoreClass(s.events.UB)}">${formatScore(s.events.UB)}</td>
          <td class="${scoreClass(s.events.BB)}">${formatScore(s.events.BB)}</td>
          <td class="${scoreClass(s.events.FX)}">${formatScore(s.events.FX)}</td>
          <td><strong>${formatScore(s.aa)}</strong></td>
        </tr>
      `;
    }).join("");
  }

  // ── Compare by Gym ──
  function computeGymStats(scores) {
    const byGym = {};
    for (const s of scores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!byGym[g.gym]) byGym[g.gym] = { VT: [], UB: [], BB: [], FX: [], gymnasts: new Set() };
      byGym[g.gym][s.event].push(s.score);
      byGym[g.gym].gymnasts.add(g.id);
    }
    const aaScores = getAAScores(scores);
    const aaByGym = {};
    for (const s of aaScores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!aaByGym[g.gym]) aaByGym[g.gym] = [];
      aaByGym[g.gym].push(s.aa);
    }
    return Object.entries(byGym)
      .filter(([, d]) => d.gymnasts.size >= 3)
      .map(([gym, d]) => ({
        gym,
        count: d.gymnasts.size,
        vt: round2(mean(d.VT)),
        ub: round2(mean(d.UB)),
        bb: round2(mean(d.BB)),
        fx: round2(mean(d.FX)),
        aa: round2(mean(aaByGym[gym] || [])),
        bestAA: aaByGym[gym] && aaByGym[gym].length ? round2(Math.max(...aaByGym[gym])) : 0,
      }))
      .sort((a, b) => b.aa - a.aa);
  }

  function renderCompareGym() {
    const scores = getFilteredScores();
    const data = computeGymStats(scores);

    // Event scores by gym (grouped bar)
    destroyChart("gymEvents");
    state.charts.gymEvents = new Chart(document.getElementById("chart-gym-events"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.gym.replace(" Gymnastics", "")),
        datasets: events.map((e) => ({
          label: eventNames[e],
          data: data.map((d) => d[e.toLowerCase()]),
          backgroundColor: eventColors[e],
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        scales: { y: { min: 6.5, max: 10, ticks: { stepSize: 0.5 } } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // AA by gym (horizontal bar)
    destroyChart("gymAA");
    state.charts.gymAA = new Chart(document.getElementById("chart-gym-aa"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.gym.replace(" Gymnastics", "")),
        datasets: [{
          label: "AA Average",
          data: data.map((d) => d.aa),
          backgroundColor: data.map((_, i) => `hsl(${260 + i * 18}, 60%, 58%)`),
          borderRadius: 6,
          barPercentage: 0.6,
        }],
      },
      options: {
        responsive: true,
        indexAxis: "y",
        scales: { x: { min: 28, max: 38 } },
        plugins: { legend: { display: false } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-compare-gym tbody");
    tbody.innerHTML = data.map((d) => `
      <tr>
        <td><strong>${d.gym}</strong></td>
        <td>${d.count}</td>
        <td class="${scoreClass(d.vt)}">${formatScore(d.vt)}</td>
        <td class="${scoreClass(d.ub)}">${formatScore(d.ub)}</td>
        <td class="${scoreClass(d.bb)}">${formatScore(d.bb)}</td>
        <td class="${scoreClass(d.fx)}">${formatScore(d.fx)}</td>
        <td><strong>${formatScore(d.aa)}</strong></td>
        <td class="score-high">${formatScore(d.bestAA)}</td>
      </tr>
    `).join("");
  }

  // ── Compare by Level ──
  function computeLevelStats(scores) {
    const byLevel = {};
    for (const s of scores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!byLevel[g.level]) byLevel[g.level] = { VT: [], UB: [], BB: [], FX: [], gymnasts: new Set() };
      byLevel[g.level][s.event].push(s.score);
      byLevel[g.level].gymnasts.add(g.id);
    }
    const aaScores = getAAScores(scores);
    const aaByLevel = {};
    for (const s of aaScores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      if (!g) continue;
      if (!aaByLevel[g.level]) aaByLevel[g.level] = [];
      aaByLevel[g.level].push(s.aa);
    }
    return Object.entries(byLevel)
      .map(([level, d]) => ({
        level,
        count: d.gymnasts.size,
        vt: round2(mean(d.VT)),
        ub: round2(mean(d.UB)),
        bb: round2(mean(d.BB)),
        fx: round2(mean(d.FX)),
        aa: round2(mean(aaByLevel[level] || [])),
        bestAA: aaByLevel[level] && aaByLevel[level].length ? round2(Math.max(...aaByLevel[level])) : 0,
        aaStd: round2(stddev(aaByLevel[level] || [])),
        aaScores: aaByLevel[level] || [],
      }))
      .sort((a, b) => a.level.localeCompare(b.level, undefined, { numeric: true }));
  }

  function renderCompareLevel() {
    const scores = getFilteredScores();
    const data = computeLevelStats(scores);

    // Event scores by level
    destroyChart("levelEvents");
    state.charts.levelEvents = new Chart(document.getElementById("chart-level-events"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.level),
        datasets: events.map((e) => ({
          label: eventNames[e],
          data: data.map((d) => d[e.toLowerCase()]),
          backgroundColor: eventColors[e],
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        scales: { y: { min: 6.5, max: 10, ticks: { stepSize: 0.5 } } },
        plugins: { legend: { labels: { boxWidth: 12 } } },
      },
    });

    // AA distribution by level (min/avg/max as a range chart)
    destroyChart("levelAABox");
    const levelLabels = data.map((d) => d.level);
    const aaMin = data.map((d) => d.aaScores.length ? round2(Math.min(...d.aaScores)) : 0);
    const aaMax = data.map((d) => d.aaScores.length ? round2(Math.max(...d.aaScores)) : 0);
    const aaAvg = data.map((d) => d.aa);
    state.charts.levelAABox = new Chart(document.getElementById("chart-level-aa-box"), {
      type: "bar",
      data: {
        labels: levelLabels,
        datasets: [
          { label: "Min AA", data: aaMin, backgroundColor: "rgba(255,107,107,0.6)", borderRadius: 3 },
          { label: "Avg AA", data: aaAvg, backgroundColor: "rgba(108,92,231,0.8)", borderRadius: 3 },
          { label: "Max AA", data: aaMax, backgroundColor: "rgba(0,184,148,0.6)", borderRadius: 3 },
        ],
      },
      options: {
        responsive: true,
        scales: { y: { min: 20, max: 40 } },
        plugins: { legend: { labels: { boxWidth: 12, font: { size: 11 } } } },
      },
    });

    // Consistency by level
    destroyChart("levelConsistency");
    state.charts.levelConsistency = new Chart(document.getElementById("chart-level-consistency"), {
      type: "bar",
      data: {
        labels: data.map((d) => d.level),
        datasets: [{
          label: "AA Std Deviation",
          data: data.map((d) => d.aaStd),
          backgroundColor: data.map((_, i) => `hsl(${40 + i * 15}, 75%, 60%)`),
          borderRadius: 4,
          barPercentage: 0.6,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { min: 0 } },
      },
    });

    // Table
    const tbody = document.querySelector("#table-compare-level tbody");
    tbody.innerHTML = data.map((d) => `
      <tr>
        <td><strong>${d.level}</strong></td>
        <td>${d.count}</td>
        <td class="${scoreClass(d.vt)}">${formatScore(d.vt)}</td>
        <td class="${scoreClass(d.ub)}">${formatScore(d.ub)}</td>
        <td class="${scoreClass(d.bb)}">${formatScore(d.bb)}</td>
        <td class="${scoreClass(d.fx)}">${formatScore(d.fx)}</td>
        <td><strong>${formatScore(d.aa)}</strong></td>
        <td class="score-high">${formatScore(d.bestAA)}</td>
        <td>${d.aaStd.toFixed(3)}</td>
      </tr>
    `).join("");
  }

  // ── View Router ──
  const viewRenderers = {
    overview: renderOverview,
    "event-averages": renderEventAverages,
    "all-around": renderAllAround,
    "high-scores": renderHighScores,
    "most-improved": renderMostImproved,
    "most-consistent": renderMostConsistent,
    "compare-gym": renderCompareGym,
    "compare-level": renderCompareLevel,
    "gymnast-search": () => {},
  };

  function switchView(view) {
    state.currentView = view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById("view-" + view).classList.add("active");
    // Desktop nav
    document.querySelectorAll(".nav-link").forEach((l) => l.classList.remove("active"));
    const desktopLink = document.querySelector(`.nav-link[data-view="${view}"]`);
    if (desktopLink) desktopLink.classList.add("active");
    // Mobile tab bar
    document.querySelectorAll(".mobile-tab").forEach((t) => t.classList.remove("active"));
    const mobileTab = document.querySelector(`.mobile-tab[data-view="${view}"]`);
    if (mobileTab) mobileTab.classList.add("active");
    // Close more menu if open
    const moreMenu = document.getElementById("mobile-more-menu");
    if (moreMenu) moreMenu.classList.add("hidden");
    if (viewRenderers[view]) viewRenderers[view]();
  }

  // ── CSV Import ──
  function handleCSVImport(file) {
    const status = document.getElementById("import-status");
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: function (results) {
        try {
          const rows = results.data;
          if (rows.length === 0) throw new Error("CSV file is empty");

          // Map CSV to internal format
          const gymnastMap = new Map();
          const meetMap = new Map();
          const scores = [];
          let gid = 1, mid = 1, sid = 1;

          for (const row of rows) {
            const name = row.Name || row.name || row.Gymnast || row.gymnast || "";
            const gym = row.Gym || row.gym || row.Club || row.club || "";
            const level = row.Level || row.level || "";
            const event = (row.Event || row.event || "").toUpperCase();
            const score = parseFloat(row.Score || row.score || "0");
            const meetName = row.Meet || row.meet || row["Meet Name"] || "";
            const date = row.Date || row.date || "";

            if (!name || !event || isNaN(score)) continue;

            // Normalize event name
            let normEvent = event;
            if (event.includes("VAULT") || event === "V") normEvent = "VT";
            else if (event.includes("BAR") || event === "UB") normEvent = "UB";
            else if (event.includes("BEAM") || event === "BB") normEvent = "BB";
            else if (event.includes("FLOOR") || event === "FX" || event === "F") normEvent = "FX";

            if (!["VT", "UB", "BB", "FX"].includes(normEvent)) continue;

            if (!gymnastMap.has(name)) {
              gymnastMap.set(name, { id: gid++, name, gym, city: "", level });
            }
            if (!meetMap.has(meetName + date)) {
              meetMap.set(meetName + date, { id: mid++, name: meetName, date, location: "Colorado" });
            }

            scores.push({
              id: sid++,
              gymnastId: gymnastMap.get(name).id,
              meetId: meetMap.get(meetName + date).id,
              event: normEvent,
              score: score,
              date: date,
            });
          }

          state.gymnasts = Array.from(gymnastMap.values());
          state.meets = Array.from(meetMap.values());
          state.scores = scores;
          state.usingDemoData = false;

          populateFilters();
          switchView(state.currentView);

          document.getElementById("data-badge").textContent = `Imported Data (${state.gymnasts.length} gymnasts)`;
          status.textContent = `Successfully imported ${scores.length} scores for ${state.gymnasts.length} gymnasts across ${state.meets.length} meets.`;
          status.className = "import-status success";

          // Persist to IndexedDB
          ScoreCatDB.saveDataset(state.gymnasts, state.meets, state.scores).catch(() => {});
        } catch (e) {
          status.textContent = "Error: " + e.message;
          status.className = "import-status error";
        }
      },
      error: function (err) {
        status.textContent = "Parse error: " + err.message;
        status.className = "import-status error";
      },
    });
  }

  // ── Export ──
  function exportCSV() {
    const scores = getFilteredScores();
    let csv = "Name,Gym,Level,Event,Score,Meet,Date\n";
    for (const s of scores) {
      const g = state.gymnasts.find((gy) => gy.id === s.gymnastId);
      const m = state.meets.find((mt) => mt.id === s.meetId);
      csv += `"${g ? g.name : ""}","${g ? g.gym : ""}","${g ? g.level : ""}","${eventNames[s.event] || s.event}",${s.score},"${m ? m.name : ""}","${s.date}"\n`;
    }
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scorecat-colorado-data.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPNG() {
    const view = document.getElementById("view-" + state.currentView);
    const canvas = view.querySelector("canvas");
    if (!canvas) { alert("No chart found in current view"); return; }
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `scorecat-${state.currentView}.png`;
    a.click();
  }

  // ── Populate Filters ──
  function populateFilters() {
    const levelSelect = document.getElementById("filter-level");
    const gymSelect = document.getElementById("filter-gym");
    const allLevels = [...new Set(state.gymnasts.map((g) => g.level))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const allGyms = [...new Set(state.gymnasts.map((g) => g.gym))].sort();

    levelSelect.innerHTML = '<option value="all">All Levels</option>' +
      allLevels.map((l) => `<option value="${l}">${l}</option>`).join("");
    gymSelect.innerHTML = '<option value="all">All Gyms</option>' +
      allGyms.map((g) => `<option value="${g}">${g}</option>`).join("");
  }

  // ── Fetch from ScoreCat ──
  async function handleFetch() {
    const status = document.getElementById("fetch-status");
    const url = document.getElementById("fetch-url").value.trim();
    const meetName = document.getElementById("fetch-meet-name").value.trim();
    const meetDate = document.getElementById("fetch-meet-date").value;

    if (!url) {
      status.textContent = "Please enter a ScoreCat results URL.";
      status.className = "import-status error";
      return;
    }

    status.textContent = "Fetching results...";
    status.className = "import-status success";

    try {
      const data = await ScoreCatFetcher.fetchMeetResults(url, meetName, meetDate);
      // Append to existing data via IndexedDB
      const result = await ScoreCatDB.appendScores(data.gymnasts, data.meets, data.scores);

      // Reload from DB
      const stored = await ScoreCatDB.loadDataset();
      state.gymnasts = stored.gymnasts;
      state.meets = stored.meets;
      state.scores = stored.scores;
      state.usingDemoData = false;

      populateFilters();
      switchView(state.currentView);
      document.getElementById("data-badge").textContent = `Live Data (${state.gymnasts.length} gymnasts)`;
      status.textContent = `Imported ${result.added} new scores (${result.skipped} duplicates skipped).`;
      status.className = "import-status success";
    } catch (e) {
      status.textContent = "Error: " + e.message;
      status.className = "import-status error";
    }
  }

  // ── Persist imported data ──
  async function saveCurrentData() {
    if (!state.usingDemoData) {
      await ScoreCatDB.saveDataset(state.gymnasts, state.meets, state.scores);
    }
  }

  // ── Init ──
  async function init() {
    // Try loading saved data from IndexedDB
    try {
      const hasData = await ScoreCatDB.hasStoredData();
      if (hasData) {
        const stored = await ScoreCatDB.loadDataset();
        state.gymnasts = stored.gymnasts;
        state.meets = stored.meets;
        state.scores = stored.scores;
        state.usingDemoData = false;
        document.getElementById("data-badge").textContent =
          `Saved Data (${state.gymnasts.length} gymnasts)`;
      }
    } catch (e) {
      console.log("IndexedDB not available, using demo data");
    }

    populateFilters();

    // Desktop sidebar navigation
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        switchView(link.dataset.view);
      });
    });

    // Mobile bottom tab navigation
    document.querySelectorAll(".mobile-tab[data-view]").forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });

    // Mobile "More" menu
    const moreMenu = document.getElementById("mobile-more-menu");
    const moreBtn = document.getElementById("mobile-more-btn");
    const moreBackdrop = document.getElementById("mobile-more-backdrop");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => moreMenu.classList.toggle("hidden"));
    }
    if (moreBackdrop) {
      moreBackdrop.addEventListener("click", () => moreMenu.classList.add("hidden"));
    }
    document.querySelectorAll(".mobile-more-item[data-view]").forEach((item) => {
      item.addEventListener("click", () => switchView(item.dataset.view));
    });
    // Mobile action buttons
    const mobileFetch = document.getElementById("mobile-fetch-btn");
    const mobileImport = document.getElementById("mobile-import-btn");
    const mobileExport = document.getElementById("mobile-export-btn");
    if (mobileFetch) mobileFetch.addEventListener("click", () => {
      moreMenu.classList.add("hidden");
      document.getElementById("modal-fetch").classList.remove("hidden");
    });
    if (mobileImport) mobileImport.addEventListener("click", () => {
      moreMenu.classList.add("hidden");
      document.getElementById("modal-import").classList.remove("hidden");
    });
    if (mobileExport) mobileExport.addEventListener("click", () => {
      moreMenu.classList.add("hidden");
      document.getElementById("modal-export").classList.remove("hidden");
    });

    // Filters
    document.getElementById("btn-apply-filters").addEventListener("click", () => {
      state.filters.level = document.getElementById("filter-level").value;
      state.filters.gym = document.getElementById("filter-gym").value;
      state.filters.dateStart = document.getElementById("filter-date-start").value;
      state.filters.dateEnd = document.getElementById("filter-date-end").value;
      switchView(state.currentView);
    });

    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      state.filters = { level: "all", gym: "all", dateStart: "2025-06-01", dateEnd: "2026-01-31" };
      document.getElementById("filter-level").value = "all";
      document.getElementById("filter-gym").value = "all";
      document.getElementById("filter-date-start").value = "2025-06-01";
      document.getElementById("filter-date-end").value = "2026-01-31";
      switchView(state.currentView);
    });

    // High score sub-tabs
    document.querySelectorAll(".sub-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".sub-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.highScoreEvent = tab.dataset.subtab.replace("high-", "");
        renderHighScores();
      });
    });

    // Gymnast search
    let searchTimeout;
    document.getElementById("gymnast-search-input").addEventListener("input", (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => renderSearchResults(e.target.value), 200);
    });

    // Import modal
    document.getElementById("btn-import").addEventListener("click", () => {
      document.getElementById("modal-import").classList.remove("hidden");
    });
    document.getElementById("btn-close-import").addEventListener("click", () => {
      document.getElementById("modal-import").classList.add("hidden");
    });

    // Drop zone
    const dropZone = document.getElementById("drop-zone");
    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      const file = e.dataTransfer.files[0];
      if (file) handleCSVImport(file);
    });
    document.getElementById("csv-file-input").addEventListener("change", (e) => {
      if (e.target.files[0]) handleCSVImport(e.target.files[0]);
    });

    // Export modal
    document.getElementById("btn-export").addEventListener("click", () => {
      document.getElementById("modal-export").classList.remove("hidden");
    });
    document.getElementById("btn-close-export").addEventListener("click", () => {
      document.getElementById("modal-export").classList.add("hidden");
    });
    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
    document.getElementById("btn-export-png").addEventListener("click", exportPNG);
    document.getElementById("btn-export-link").addEventListener("click", () => {
      const url = window.location.href;
      navigator.clipboard.writeText(url).then(() => alert("Dashboard URL copied to clipboard!"));
    });
    document.getElementById("btn-print").addEventListener("click", () => window.print());

    // Fetch modal
    document.getElementById("btn-fetch").addEventListener("click", () => {
      document.getElementById("modal-fetch").classList.remove("hidden");
    });
    document.getElementById("btn-close-fetch").addEventListener("click", () => {
      document.getElementById("modal-fetch").classList.add("hidden");
    });
    document.getElementById("btn-do-fetch").addEventListener("click", handleFetch);

    // Close modals on overlay click
    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      });
    });

    // Save to IndexedDB after CSV import (hook into existing handler)
    const origImport = handleCSVImport;
    // (data persistence happens automatically via state update + next import)

    // Render initial view
    switchView("overview");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
