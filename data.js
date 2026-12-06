// Sample Airport Directory & Flight Data Generator

window.SKYBLUE_DATA = (function () {
  const AIRPORTS = [
    { code: "JFK", city: "New York", country: "USA", name: "John F. Kennedy Intl", terminal: "T4" },
    { code: "LHR", city: "London", country: "UK", name: "Heathrow Airport", terminal: "T5" },
    { code: "DXB", city: "Dubai", country: "UAE", name: "Dubai International", terminal: "T3" },
    { code: "SIN", city: "Singapore", country: "Singapore", name: "Changi Airport", terminal: "T2" },
    { code: "CDG", city: "Paris", country: "France", name: "Charles de Gaulle", terminal: "T2E" },
    { code: "FRA", city: "Frankfurt", country: "Germany", name: "Frankfurt Airport", terminal: "T1" },
    { code: "HND", city: "Tokyo", country: "Japan", name: "Haneda Airport", terminal: "T3" },
    { code: "DEL", city: "New Delhi", country: "India", name: "Indira Gandhi Intl", terminal: "T3" },
    { code: "BOM", city: "Mumbai", country: "India", name: "Chhatrapati Shivaji Intl", terminal: "T2" },
    { code: "LAX", city: "Los Angeles", country: "USA", name: "Los Angeles Intl", terminal: "TBIT" },
    { code: "SYD", city: "Sydney", country: "Australia", name: "Kingsford Smith", terminal: "T1" },
    { code: "YYZ", city: "Toronto", country: "Canada", name: "Pearson Intl", terminal: "T1" }
  ];

  const POPULAR_ROUTES = [
    { from: "JFK", to: "LHR", startingPrice: 485, duration: "7h 05m", tag: "Transatlantic Favorite" },
    { from: "DXB", to: "SIN", startingPrice: 410, duration: "7h 20m", tag: "Nonstop Daily" },
    { from: "DEL", to: "DXB", startingPrice: 245, duration: "3h 35m", tag: "Best Value" },
    { from: "LHR", to: "CDG", startingPrice: 135, duration: "1h 20m", tag: "Euro Shuttle" },
    { from: "SIN", to: "HND", startingPrice: 460, duration: "6h 45m", tag: "Top Rated" },
    { from: "JFK", to: "LAX", startingPrice: 225, duration: "5h 50m", tag: "Coast to Coast" }
  ];

  const AIRLINES = [
    { name: "SkyBlue Airways", code: "SB", aircrafts: ["Boeing 787-9", "Airbus A350-900", "Boeing 777-300ER"] },
    { name: "Atlantic Horizon", code: "AH", aircrafts: ["Airbus A330-900", "Boeing 787-8"] },
    { name: "EuroLink Express", code: "EL", aircrafts: ["Airbus A321neo", "Airbus A320neo"] },
    { name: "Pacific Crest", code: "PC", aircrafts: ["Boeing 777-200LR", "Airbus A350-1000"] }
  ];

  function getAirport(code) {
    return AIRPORTS.find((a) => a.code === code) || AIRPORTS[0];
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function formatMinutes(totalMins) {
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  }

  function addMinutesToTime(depMinutes, durationMinutes) {
    const total = (depMinutes + durationMinutes) % (24 * 60);
    const nextDay = depMinutes + durationMinutes >= 24 * 60 ? " +1d" : "";
    const hh = String(Math.floor(total / 60)).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    return `${hh}:${mm}${nextDay}`;
  }

  function formatClock(mins) {
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function generateOccupiedSeats(seed, rows) {
    const cols = ["A", "B", "C", "D", "E", "F"];
    const occupied = [];
    for (let r = 1; r <= rows; r++) {
      for (let c = 0; c < cols.length; c++) {
        const seatId = `${r}${cols[c]}`;
        const h = hashString(`${seed}-${seatId}`);
        if (h % 4 === 0) {
          occupied.push(seatId);
        }
      }
    }
    return occupied;
  }

  function getAdminFlightsForRoute(sourceCode, destCode, dateStr) {
    if (typeof localStorage === "undefined") return [];
    try {
      const raw = localStorage.getItem("skyblue_admin_flights_v1");
      if (!raw) return [];
      const list = JSON.parse(raw);
      return list.filter(
        (f) => f.from === sourceCode && f.to === destCode && f.date === dateStr
      );
    } catch {
      return [];
    }
  }

  function getDeletedFlightKeys() {
    if (typeof localStorage === "undefined") return new Set();
    try {
      const raw = localStorage.getItem("skyblue_deleted_flights_v1");
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  }

  function getActiveCategoryMap() {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw = localStorage.getItem("skyblue_categories_v1");
      if (!raw) return null;
      const cats = JSON.parse(raw);
      const map = {};
      cats.forEach((c) => {
        if (c.status === "Active") map[c.name] = c;
      });
      return map;
    } catch {
      return null;
    }
  }

  function generateFlightsForRoute(sourceCode, destCode, dateStr) {
    const src = getAirport(sourceCode);
    const dst = getAirport(destCode);
    const routeSeed = hashString(`${sourceCode}-${destCode}`);
    const baseDuration = 95 + (routeSeed % 420); // between 1h35m and 8h35m
    const basePrice = 120 + Math.round((baseDuration / 60) * 58) + (routeSeed % 75);
    const catMap = getActiveCategoryMap();

    const scheduleTemplates = [
      { depMins: 6 * 60 + 45, stops: 0, cabin: "Economy", mult: 1.0, durOffset: 0 },
      { depMins: 9 * 60 + 20, stops: 0, cabin: "Business", mult: 2.15, durOffset: -10 },
      { depMins: 12 * 60 + 50, stops: 1, cabin: "Economy", mult: 0.86, durOffset: 95 },
      { depMins: 16 * 60 + 15, stops: 0, cabin: "Economy", mult: 1.12, durOffset: 5 },
      { depMins: 19 * 60 + 40, stops: 1, cabin: "Economy", mult: 0.92, durOffset: 110 },
      { depMins: 22 * 60 + 10, stops: 0, cabin: "First Class", mult: 3.1, durOffset: 0 }
    ];

    const generated = scheduleTemplates
      .filter((tpl) => !catMap || catMap[tpl.cabin])
      .map((tpl, idx) => {
        const airline = AIRLINES[(routeSeed + idx) % AIRLINES.length];
        const aircraft = airline.aircrafts[(routeSeed + idx) % airline.aircrafts.length];
        const flightNum = `${airline.code}-${104 + ((routeSeed + idx * 37) % 880)}`;
        const durMins = Math.max(70, baseDuration + tpl.durOffset);
        const catMult = catMap && catMap[tpl.cabin] ? Number(catMap[tpl.cabin].multiplier) : tpl.mult;
        const mult = tpl.cabin === "Economy" ? tpl.mult * catMult : catMult;
        const price = Math.round((basePrice * mult) / 5) * 5;
        const totalRows = tpl.cabin === "Economy" ? 12 : 6;
        const seedKey = `${flightNum}-${dateStr}-${sourceCode}-${destCode}`;
        const baggage =
          catMap && catMap[tpl.cabin]
            ? catMap[tpl.cabin].baggage
            : tpl.cabin === "Business"
            ? "2 x 32kg Checked + 12kg Cabin"
            : tpl.cabin === "First Class"
            ? "3 x 32kg Checked + 15kg Cabin"
            : "1 x 23kg Checked + 7kg Cabin";

        return {
          id: `${flightNum}-${dateStr}-${idx}`,
          flightNumber: flightNum,
          airline: airline.name,
          airlineCode: airline.code,
          aircraft,
          from: src.code,
          fromCity: src.city,
          fromAirport: src.name,
          fromTerminal: src.terminal,
          to: dst.code,
          toCity: dst.city,
          toAirport: dst.name,
          toTerminal: dst.terminal,
          date: dateStr,
          departureTime: formatClock(tpl.depMins),
          arrivalTime: addMinutesToTime(tpl.depMins, durMins),
          durationMinutes: durMins,
          durationText: formatMinutes(durMins),
          stops: tpl.stops,
          stopCity: tpl.stops === 1 ? AIRPORTS[(routeSeed + idx + 3) % AIRPORTS.length].code : null,
          cabin: tpl.cabin,
          price,
          baggage,
          totalRows,
          occupiedSeats: generateOccupiedSeats(seedKey, totalRows)
        };
      });

    const adminAllForRoute = getAdminFlightsForRoute(sourceCode, destCode, dateStr);
    const adminVisible = adminAllForRoute.filter((f) => f.status !== "Cancelled");
    const seenIds = new Set(adminAllForRoute.map((f) => `${f.flightNumber}-${f.date}`));
    const deletedKeys = getDeletedFlightKeys();

    return [
      ...adminVisible,
      ...generated.filter(
        (g) =>
          !seenIds.has(`${g.flightNumber}-${g.date}`) &&
          !deletedKeys.has(`${g.flightNumber}-${g.date}-${g.from}-${g.to}`)
      )
    ];
  }

  return {
    AIRPORTS,
    AIRLINES,
    POPULAR_ROUTES,
    getAirport,
    generateFlightsForRoute
  };
})();
