// ScoreCat Colorado Gymnastics Demo Data Generator
// Generates realistic data for all levels across 8 months in Colorado

const DemoData = (function () {
  // Seeded PRNG for reproducible data
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(42);

  function randBetween(min, max) {
    return min + rand() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(rand() * arr.length)];
  }

  function roundScore(v) {
    return Math.round(v * 100) / 100;
  }

  // Colorado gyms
  const gyms = [
    "APEX Gymnastics", "Arete Gymnastics", "5280 Gymnastics",
    "Aerial Gymnastics", "Colorado Aerials", "Front Range Elite",
    "Rocky Mountain Gymnastics", "Gymnastics Unlimited",
    "Peak Gymnastics", "Gold Crown Gymnastics",
    "Loveland Gymnastics", "Boulder Flips", "Summit Gymnastics",
    "Mile High Gymnastics", "Pikes Peak Gymnastics"
  ];

  const cities = [
    "Colorado Springs", "Westminster", "Arvada", "Longmont", "Erie",
    "Littleton", "Fort Collins", "Broomfield", "Centennial", "Lakewood",
    "Loveland", "Boulder", "Silverthorne", "Denver", "Colorado Springs"
  ];

  // All levels
  const levels = [
    "Level 1", "Level 2", "Level 3", "Level 4", "Level 5",
    "Level 6", "Level 7", "Level 8", "Level 9", "Level 10",
    "Xcel Bronze", "Xcel Silver", "Xcel Gold", "Xcel Platinum", "Xcel Diamond"
  ];

  // Score ranges by level [min, typical_mid, max_realistic]
  const scoreRanges = {
    "Level 1": [7.0, 8.5, 9.8],
    "Level 2": [7.0, 8.5, 9.8],
    "Level 3": [7.0, 8.7, 9.8],
    "Level 4": [7.5, 8.8, 9.85],
    "Level 5": [7.0, 8.6, 9.8],
    "Level 6": [7.0, 8.5, 9.75],
    "Level 7": [7.0, 8.4, 9.7],
    "Level 8": [6.5, 8.2, 9.7],
    "Level 9": [6.5, 8.3, 9.75],
    "Level 10": [6.0, 8.5, 9.85],
    "Xcel Bronze": [7.5, 8.8, 9.85],
    "Xcel Silver": [7.0, 8.5, 9.8],
    "Xcel Gold": [7.0, 8.5, 9.75],
    "Xcel Platinum": [6.5, 8.3, 9.7],
    "Xcel Diamond": [6.5, 8.4, 9.75],
  };

  // Event-specific adjustments (some events tend to score differently)
  const eventBias = { VT: 0.15, UB: -0.1, BB: -0.15, FX: 0.05 };

  const firstNames = [
    "Emma", "Olivia", "Ava", "Sophia", "Isabella", "Mia", "Charlotte",
    "Amelia", "Harper", "Evelyn", "Abigail", "Emily", "Ella", "Elizabeth",
    "Camila", "Luna", "Sofia", "Avery", "Mila", "Aria", "Scarlett",
    "Penelope", "Layla", "Chloe", "Victoria", "Madison", "Eleanor",
    "Grace", "Nora", "Riley", "Zoey", "Hannah", "Hazel", "Lily",
    "Ellie", "Violet", "Lillian", "Zoe", "Stella", "Aurora", "Natalie",
    "Emilia", "Everly", "Leah", "Aubrey", "Willow", "Addison", "Lucy",
    "Audrey", "Bella", "Nova", "Brooklyn", "Paisley", "Savannah",
    "Claire", "Skylar", "Isla", "Genesis", "Naomi", "Elena", "Caroline",
    "Eliana", "Anna", "Maya", "Valentina", "Ruby", "Kennedy", "Ivy",
    "Ariana", "Aaliyah", "Cora", "Madelyn", "Alice", "Kinsley", "Hailey",
    "Gabriella", "Allison", "Gianna", "Serenity", "Samantha", "Sarah",
    "Autumn", "Quinn", "Eva", "Piper", "Sophie", "Sadie", "Delilah",
    "Josephine", "Nevaeh", "Adeline", "Lydia", "Alexa", "Jade",
    "Peyton", "Clara", "Vivian", "Reagan", "Mackenzie", "Madeline",
    "Brielle", "Hadley", "Adalyn", "Athena", "Kaylee", "Lila",
    "Margot", "Raelynn", "Melanie", "Leilani", "Daisy", "Ayla",
    "Rylee", "Sienna", "Jordyn", "Keira", "Tessa", "Paige", "Mckenzie"
  ];

  const lastNames = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller",
    "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez",
    "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
    "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark",
    "Ramirez", "Lewis", "Robinson", "Walker", "Young", "Allen", "King",
    "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores", "Green",
    "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell",
    "Carter", "Roberts", "Chen", "Kim", "Patel", "O'Brien", "Murphy",
    "Sullivan", "Peterson", "Cooper", "Richardson", "Cox", "Howard",
    "Ward", "Brooks", "Bennett", "Gray", "James", "Reyes", "Cruz",
    "Hughes", "Price", "Myers", "Long", "Foster", "Sanders", "Ross",
    "Morales", "Powell", "Sullivan", "Russell", "Ortiz", "Jenkins",
    "Gutierrez", "Perry", "Butler", "Barnes", "Fisher", "Henderson",
    "Coleman", "Simmons", "Patterson", "Jordan", "Reynolds", "Hamilton",
    "Graham", "Stone", "Wallace", "Woods", "West", "Cole"
  ];

  // Meet names in Colorado
  const meetPrefixes = [
    "Rocky Mountain", "Mile High", "Pikes Peak", "Centennial State",
    "Colorado", "Front Range", "Mountain View", "Silver State",
    "Snowflake", "Autumn Leaves", "Winter Classic", "Spring Fling",
    "Holiday", "Harvest Moon", "Summit", "Alpine", "Columbine",
    "Wildflower", "Stampede", "Thunder"
  ];

  const meetSuffixes = [
    "Invitational", "Classic", "Championship", "Cup", "Challenge",
    "Open", "Meet", "Showcase", "Competition"
  ];

  const meetVenues = [
    "Colorado Springs", "Denver", "Fort Collins", "Boulder",
    "Littleton", "Arvada", "Westminster", "Broomfield",
    "Centennial", "Lakewood", "Loveland", "Longmont",
    "Erie", "Thornton", "Aurora"
  ];

  // Generate meets across 8 months (June 2025 - January 2026)
  function generateMeets() {
    const meets = [];
    const months = [
      { year: 2025, month: 5 },  // June
      { year: 2025, month: 6 },  // July
      { year: 2025, month: 7 },  // August
      { year: 2025, month: 8 },  // September
      { year: 2025, month: 9 },  // October
      { year: 2025, month: 10 }, // November
      { year: 2025, month: 11 }, // December
      { year: 2026, month: 0 },  // January
    ];

    let meetId = 1;
    for (const m of months) {
      // 3-5 meets per month
      const numMeets = Math.floor(randBetween(3, 6));
      for (let i = 0; i < numMeets; i++) {
        const day = Math.floor(randBetween(1, 28));
        const date = new Date(m.year, m.month, day);
        const venue = pick(meetVenues);
        meets.push({
          id: meetId++,
          name: `${pick(meetPrefixes)} ${pick(meetSuffixes)}`,
          date: date.toISOString().split("T")[0],
          location: venue + ", CO",
        });
      }
    }
    meets.sort((a, b) => a.date.localeCompare(b.date));
    return meets;
  }

  // Generate gymnasts
  function generateGymnasts(count) {
    const gymnasts = [];
    const usedNames = new Set();

    for (let i = 0; i < count; i++) {
      let name;
      do {
        name = pick(firstNames) + " " + pick(lastNames);
      } while (usedNames.has(name));
      usedNames.add(name);

      const gymIdx = Math.floor(rand() * gyms.length);
      const level = pick(levels);

      // Each gymnast has a base skill that slightly varies per event
      const range = scoreRanges[level];
      const baseSkill = randBetween(range[0], range[2]);
      // Normalize to 0-1 within range
      const skillPct = (baseSkill - range[0]) / (range[2] - range[0]);

      gymnasts.push({
        id: i + 1,
        name: name,
        gym: gyms[gymIdx],
        city: cities[gymIdx],
        level: level,
        baseSkill: baseSkill,
        skillPct: skillPct,
        // Per-event strengths: random offsets
        eventStrengths: {
          VT: randBetween(-0.3, 0.3),
          UB: randBetween(-0.3, 0.3),
          BB: randBetween(-0.3, 0.3),
          FX: randBetween(-0.3, 0.3),
        },
        // Improvement rate per month (-0.05 to +0.15)
        improvementRate: randBetween(-0.03, 0.12),
        // Consistency (lower = more consistent)
        variability: randBetween(0.1, 0.5),
      });
    }
    return gymnasts;
  }

  // Generate scores
  function generateScores(gymnasts, meets) {
    const scores = [];
    const events = ["VT", "UB", "BB", "FX"];
    let scoreId = 1;

    // Reference date for improvement calc
    const refDate = new Date("2025-06-01");

    for (const gymnast of gymnasts) {
      // Each gymnast competes in 4-8 meets over the season
      const numMeets = Math.floor(randBetween(4, 9));
      const meetIndices = [];
      const available = [...Array(meets.length).keys()];
      for (let i = 0; i < Math.min(numMeets, available.length); i++) {
        const idx = Math.floor(rand() * available.length);
        meetIndices.push(available.splice(idx, 1)[0]);
      }
      meetIndices.sort((a, b) => a - b);

      for (const mi of meetIndices) {
        const meet = meets[mi];
        const meetDate = new Date(meet.date);
        const monthsElapsed =
          (meetDate.getFullYear() - refDate.getFullYear()) * 12 +
          (meetDate.getMonth() - refDate.getMonth());

        for (const event of events) {
          const range = scoreRanges[gymnast.level];
          // Base + event strength + improvement over time + random variation
          let score =
            gymnast.baseSkill +
            eventBias[event] +
            gymnast.eventStrengths[event] +
            gymnast.improvementRate * monthsElapsed +
            randBetween(-gymnast.variability, gymnast.variability);

          // Clamp to realistic range
          score = Math.max(range[0], Math.min(range[2], score));
          score = roundScore(score);

          scores.push({
            id: scoreId++,
            gymnastId: gymnast.id,
            meetId: meet.id,
            event: event,
            score: score,
            date: meet.date,
          });
        }
      }
    }
    return scores;
  }

  // Build the dataset
  const meets = generateMeets();
  const gymnasts = generateGymnasts(300);
  const scores = generateScores(gymnasts, meets);

  // Clean gymnast data for export (remove internal fields)
  const gymnastsClean = gymnasts.map((g) => ({
    id: g.id,
    name: g.name,
    gym: g.gym,
    city: g.city,
    level: g.level,
  }));

  return {
    meets: meets,
    gymnasts: gymnastsClean,
    scores: scores,
    _rawGymnasts: gymnasts, // Keep for verification
  };
})();
