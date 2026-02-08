// ScoreCat Analytics — Results Fetcher
// Fetches meet results from ScoreCat's web results portal
// and parses them into the app's data format
(function (global) {
  "use strict";

  // Configuration
  const CONFIG = {
    // ScoreCat web results base URL
    resultsBaseUrl: "https://results.scorecatonline.com",
    // Optional CORS proxy — set this if you run the included proxy server
    // Example: "http://localhost:3001/proxy"
    proxyUrl: null,
    // State filter
    state: "CO",
  };

  // ── Fetch with proxy support ──
  async function fetchPage(url) {
    const targetUrl = CONFIG.proxyUrl
      ? CONFIG.proxyUrl + "?url=" + encodeURIComponent(url)
      : url;

    const resp = await fetch(targetUrl, {
      headers: { Accept: "text/html,application/json" },
    });
    if (!resp.ok) throw new Error("Fetch failed: " + resp.status);
    return resp.text();
  }

  // ── HTML Parser ──
  // Extracts structured data from ScoreCat results HTML
  function parseResultsHTML(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const results = [];

    // ScoreCat results pages typically use tables or structured divs
    // This parser handles common formats; may need updates if ScoreCat changes layout

    // Try table-based layout
    const tables = doc.querySelectorAll("table");
    for (const table of tables) {
      const rows = table.querySelectorAll("tr");
      const headers = [];
      const headerRow = table.querySelector("thead tr, tr:first-child");
      if (headerRow) {
        headerRow.querySelectorAll("th, td").forEach((cell) => {
          headers.push(cell.textContent.trim().toLowerCase());
        });
      }

      // Map header names to our fields
      const colMap = {};
      headers.forEach((h, i) => {
        if (h.includes("name") || h.includes("athlete") || h.includes("gymnast")) colMap.name = i;
        else if (h.includes("club") || h.includes("gym") || h.includes("team")) colMap.gym = i;
        else if (h.includes("level") || h.includes("lev")) colMap.level = i;
        else if (h.includes("vault") || h === "vt" || h === "v") colMap.VT = i;
        else if (h.includes("bar") || h === "ub") colMap.UB = i;
        else if (h.includes("beam") || h === "bb") colMap.BB = i;
        else if (h.includes("floor") || h === "fx" || h === "f") colMap.FX = i;
        else if (h.includes("all") || h === "aa" || h.includes("total")) colMap.AA = i;
      });

      if (!colMap.name) continue;

      const bodyRows = table.querySelectorAll("tbody tr");
      (bodyRows.length ? bodyRows : rows).forEach((row, ri) => {
        if (ri === 0 && !bodyRows.length) return; // skip header
        const cells = row.querySelectorAll("td");
        if (cells.length < 3) return;

        const getCell = (key) => colMap[key] != null && cells[colMap[key]] ? cells[colMap[key]].textContent.trim() : "";
        const getScore = (key) => {
          const v = parseFloat(getCell(key));
          return isNaN(v) ? null : v;
        };

        const name = getCell("name");
        if (!name) return;

        results.push({
          name,
          gym: getCell("gym"),
          level: getCell("level"),
          scores: {
            VT: getScore("VT"),
            UB: getScore("UB"),
            BB: getScore("BB"),
            FX: getScore("FX"),
          },
          aa: getScore("AA"),
        });
      });
    }

    // Also try div/card-based layouts
    if (results.length === 0) {
      const cards = doc.querySelectorAll("[class*='athlete'], [class*='gymnast'], [class*='result']");
      for (const card of cards) {
        const nameEl = card.querySelector("[class*='name'], h3, h4, strong");
        if (!nameEl) continue;

        const allText = card.textContent;
        const scorePattern = /(\d+\.\d{1,3})/g;
        const scoreMatches = [...allText.matchAll(scorePattern)].map((m) => parseFloat(m[1]));

        // If we find exactly 4 or 5 scores, assume VT/UB/BB/FX(/AA)
        if (scoreMatches.length >= 4) {
          results.push({
            name: nameEl.textContent.trim(),
            gym: "",
            level: "",
            scores: {
              VT: scoreMatches[0],
              UB: scoreMatches[1],
              BB: scoreMatches[2],
              FX: scoreMatches[3],
            },
            aa: scoreMatches[4] || null,
          });
        }
      }
    }

    return results;
  }

  // ── Convert parsed results to app data format ──
  function convertToAppData(parsedResults, meetName, meetDate, meetLocation) {
    const gymnastMap = new Map();
    const gymnasts = [];
    const scores = [];
    let gid = 1;
    let sid = 1;
    const meetId = Date.now(); // unique meet ID

    const meet = {
      id: meetId,
      name: meetName || "Unknown Meet",
      date: meetDate || new Date().toISOString().split("T")[0],
      location: meetLocation || "Colorado",
    };

    for (const r of parsedResults) {
      if (!r.name) continue;

      let gymnastId;
      const key = r.name + "|" + r.gym;
      if (gymnastMap.has(key)) {
        gymnastId = gymnastMap.get(key);
      } else {
        gymnastId = gid++;
        gymnastMap.set(key, gymnastId);
        gymnasts.push({
          id: gymnastId,
          name: r.name,
          gym: r.gym || "Unknown",
          city: "",
          level: r.level || "Unknown",
        });
      }

      for (const event of ["VT", "UB", "BB", "FX"]) {
        if (r.scores[event] != null) {
          scores.push({
            id: sid++,
            gymnastId,
            meetId,
            event,
            score: r.scores[event],
            date: meet.date,
          });
        }
      }
    }

    return { gymnasts, meets: [meet], scores };
  }

  // ── Main fetch function ──
  async function fetchMeetResults(url, meetName, meetDate) {
    const html = await fetchPage(url);
    const parsed = parseResultsHTML(html);
    if (parsed.length === 0) {
      throw new Error("No results found on the page. The page format may not be supported.");
    }
    return convertToAppData(parsed, meetName, meetDate);
  }

  // ── Fetch meets list (if the portal has a directory) ──
  async function fetchMeetsList() {
    try {
      const html = await fetchPage(CONFIG.resultsBaseUrl);
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const meets = [];

      // Look for links to individual meet results
      const links = doc.querySelectorAll("a[href]");
      for (const link of links) {
        const href = link.getAttribute("href");
        const text = link.textContent.trim();
        if (text && href && (href.includes("meet") || href.includes("result") || href.includes("session"))) {
          const fullUrl = href.startsWith("http") ? href : CONFIG.resultsBaseUrl + "/" + href.replace(/^\//, "");
          meets.push({ name: text, url: fullUrl });
        }
      }
      return meets;
    } catch (e) {
      console.warn("Could not fetch meets list:", e);
      return [];
    }
  }

  // ── Configuration ──
  function setProxyUrl(url) {
    CONFIG.proxyUrl = url;
  }

  function getConfig() {
    return { ...CONFIG };
  }

  global.ScoreCatFetcher = {
    fetchMeetResults,
    fetchMeetsList,
    parseResultsHTML,
    convertToAppData,
    setProxyUrl,
    getConfig,
  };

})(typeof window !== "undefined" ? window : this);
