# ScoreCat Colorado Gymnastics Dashboard

A shareable analytics dashboard for Colorado gymnastics scores, designed to work with data from the ScoreCat app.

## Features

- **Average Scores by Event** — Compare Vault, Bars, Beam, and Floor averages across all levels
- **All-Around Averages** — See AA scores ranked by level with distribution charts
- **Gymnast High Scores** — Top scores per event and All-Around, filterable by level/gym
- **Most Improved Top 25** — Gymnasts with the biggest score gains (early vs. late season)
- **Most Consistent Top 25** — Gymnasts with the lowest score variation (standard deviation)
- **Gymnast Search & Strengths** — Search any gymnast to see a detailed profile with strengths analysis, radar chart, score progression, and competition history

## Quick Start

1. Open `index.html` in any modern browser
2. The dashboard loads with demo data (300 Colorado gymnasts across all levels, 8 months of meets)
3. Use the filters at the top to narrow by Level, Gym, or Date Range
4. Navigate between views using the sidebar

## Importing Real ScoreCat Data

1. Subscribe to ScoreCat Premium (or use the free trial)
2. Export your data as CSV
3. Click **Import CSV** in the dashboard sidebar
4. Drag and drop your CSV file, or browse to select it

### Expected CSV Format

```
Name,Gym,Level,Event,Score,Meet,Date
Jane Smith,APEX Gymnastics,Level 7,Vault,9.25,Rocky Mountain Invitational,2025-09-15
```

The importer recognizes common column names and event abbreviations (VT/Vault, UB/Bars, BB/Beam, FX/Floor).

## Sharing

- **Export as PNG** — Save the current chart view as an image
- **Export Data as CSV** — Download filtered data for use in spreadsheets
- **Copy Share Link** — Share the dashboard URL (when hosted on a web server)
- **Print** — Print-optimized layout for all views

## Hosting

To share with others, host the files on any static web server:

```bash
# Using Python
python3 -m http.server 8000

# Using Node.js
npx serve .
```

Then share the URL.

## Tech Stack

- Vanilla HTML/CSS/JS (no build tools required)
- [Chart.js](https://www.chartjs.org/) for visualizations
- [Papa Parse](https://www.papaparse.com/) for CSV import
- Responsive design with dark theme
