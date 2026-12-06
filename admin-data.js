// Shared Admin Data & localStorage Layer for SkyBlue Airways

window.SKYBLUE_ADMIN_DATA = (function () {
  const KEYS = {
    USERS: "skyblue_users_v1",
    BOOKINGS: "skyblue_bookings_v1",
    ADMIN_ACCOUNT: "skyblue_admin_v1",
    ADMIN_SESSION: "skyblue_admin_session_v1",
    FLIGHTS: "skyblue_admin_flights_v1",
    ENQUIRIES: "skyblue_enquiries_v1",
    CATEGORIES: "skyblue_categories_v1",
    CONTENT: "skyblue_content_v1",
    SETTINGS: "skyblue_settings_v1"
  };

  function getOffsetDate(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function readJson(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // Admin Account
  function getAdminAccount() {
    let admin = readJson(KEYS.ADMIN_ACCOUNT, null);
    if (!admin) {
      admin = {
        id: "adm-1",
        name: "Elena Vance",
        role: "Operations Administrator",
        email: "admin@skyblue.aero",
        phone: "+1 555 800 2026",
        password: "admin123"
      };
      writeJson(KEYS.ADMIN_ACCOUNT, admin);
    }
    return admin;
  }

  function saveAdminAccount(admin) {
    writeJson(KEYS.ADMIN_ACCOUNT, admin);
  }

  function getAdminSession() {
    return readJson(KEYS.ADMIN_SESSION, null);
  }

  function setAdminSession(session) {
    if (session) {
      writeJson(KEYS.ADMIN_SESSION, session);
    } else {
      localStorage.removeItem(KEYS.ADMIN_SESSION);
    }
  }

  // Customers (reuses skyblue_users_v1)
  function getCustomers() {
    let users = readJson(KEYS.USERS, null);
    if (!users) {
      users = [
        {
          id: "usr-demo-1",
          name: "Alex Morgan",
          email: "alex@skyblue.aero",
          phone: "+1 555 234 5678",
          password: "demo123",
          status: "Active",
          createdAt: getOffsetDate(-30)
        },
        {
          id: "usr-demo-2",
          name: "Priya Nair",
          email: "priya.nair@example.com",
          phone: "+91 98201 44510",
          password: "pass123",
          status: "Active",
          createdAt: getOffsetDate(-18)
        },
        {
          id: "usr-demo-3",
          name: "Liam O'Connor",
          email: "liam.oc@example.com",
          phone: "+44 7700 900412",
          password: "pass123",
          status: "Active",
          createdAt: getOffsetDate(-9)
        },
        {
          id: "usr-demo-4",
          name: "Sofia Martinez",
          email: "sofia.m@example.com",
          phone: "+1 310 555 0194",
          password: "pass123",
          status: "Active",
          createdAt: getOffsetDate(-3)
        }
      ];
      writeJson(KEYS.USERS, users);
    }
    return users;
  }

  function saveCustomers(users) {
    writeJson(KEYS.USERS, users);
  }

  // Bookings (reuses skyblue_bookings_v1)
  function getBookings() {
    let bookings = readJson(KEYS.BOOKINGS, null);
    if (bookings === null) {
      const d1 = getOffsetDate(5);
      const d2 = getOffsetDate(8);
      const d3 = getOffsetDate(12);
      const f1 = window.SKYBLUE_DATA.generateFlightsForRoute("JFK", "LHR", d1)[0];
      const f2 = window.SKYBLUE_DATA.generateFlightsForRoute("DXB", "SIN", d2)[1];
      const f3 = window.SKYBLUE_DATA.generateFlightsForRoute("DEL", "DXB", d3)[0];

      bookings = [
        {
          pnr: "SB7K4M",
          status: "Confirmed",
          bookedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          userEmail: "alex@skyblue.aero",
          flight: f1,
          seats: ["4A"],
          passengers: [
            { title: "Mr", fullName: "Alex Morgan", age: 31, idNumber: "US8492014", meal: "Standard", seat: "4A" }
          ],
          contact: { email: "alex@skyblue.aero", phone: "+1 555 234 5678" },
          fare: {
            baseTotal: f1.price,
            seatExtras: 0,
            taxes: Math.round(f1.price * 0.12),
            grandTotal: f1.price + Math.round(f1.price * 0.12)
          }
        },
        {
          pnr: "SB9P2W",
          status: "Confirmed",
          bookedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          userEmail: "priya.nair@example.com",
          flight: f2,
          seats: ["2A", "2B"],
          passengers: [
            { title: "Ms", fullName: "Priya Nair", age: 29, idNumber: "IN7823110", meal: "Vegetarian", seat: "2A" },
            { title: "Mr", fullName: "Rohan Nair", age: 32, idNumber: "IN7823115", meal: "Standard", seat: "2B" }
          ],
          contact: { email: "priya.nair@example.com", phone: "+91 98201 44510" },
          fare: {
            baseTotal: f2.price * 2,
            seatExtras: 0,
            taxes: Math.round(f2.price * 2 * 0.12),
            grandTotal: f2.price * 2 + Math.round(f2.price * 2 * 0.12)
          }
        },
        {
          pnr: "SB4R8T",
          status: "Pending",
          bookedAt: new Date(Date.now() - 86400000).toISOString(),
          userEmail: "liam.oc@example.com",
          flight: f3,
          seats: ["6C"],
          passengers: [
            { title: "Mr", fullName: "Liam O'Connor", age: 40, idNumber: "UK5019283", meal: "Standard", seat: "6C" }
          ],
          contact: { email: "liam.oc@example.com", phone: "+44 7700 900412" },
          fare: {
            baseTotal: f3.price,
            seatExtras: 0,
            taxes: Math.round(f3.price * 0.12),
            grandTotal: f3.price + Math.round(f3.price * 0.12)
          }
        }
      ];
      writeJson(KEYS.BOOKINGS, bookings);
    }
    return bookings;
  }

  function saveBookings(bookings) {
    writeJson(KEYS.BOOKINGS, bookings);
  }

  // Flights Catalog (seeded from SKYBLUE_DATA popular routes + custom flights)
  function getFlights() {
    let flights = readJson(KEYS.FLIGHTS, null);
    if (!flights) {
      const dataApi = window.SKYBLUE_DATA;
      const defaultDate = getOffsetDate(2);
      const routes = [
        ["JFK", "LHR"],
        ["DXB", "SIN"],
        ["DEL", "DXB"],
        ["LHR", "CDG"],
        ["SIN", "HND"],
        ["JFK", "LAX"]
      ];
      flights = [];
      routes.forEach(([from, to], idx) => {
        const dt = getOffsetDate(2 + idx);
        const generated = dataApi.generateFlightsForRoute(from, to, dt).slice(0, 3);
        generated.forEach((f) => {
          flights.push({
            ...f,
            status: "Scheduled",
            seatsTotal: f.totalRows * 6
          });
        });
      });
      // Ensure at least one flight for defaultDate JFK->LHR
      if (!flights.some((f) => f.date === defaultDate)) {
        const extra = dataApi.generateFlightsForRoute("JFK", "LHR", defaultDate)[0];
        flights.unshift({ ...extra, status: "Scheduled", seatsTotal: extra.totalRows * 6 });
      }
      writeJson(KEYS.FLIGHTS, flights);
    }
    return flights;
  }

  function saveFlights(flights) {
    writeJson(KEYS.FLIGHTS, flights);
  }

  // Enquiries
  function getEnquiries() {
    let list = readJson(KEYS.ENQUIRIES, null);
    if (!list) {
      list = [
        {
          id: "ENQ-1001",
          name: "Alex Morgan",
          email: "alex@skyblue.aero",
          subject: "Extra baggage allowance on JFK to LHR",
          message: "Hello, I would like to add one extra 23kg checked bag to my PNR SB7K4M before departure.",
          status: "Open",
          reply: "",
          createdAt: getOffsetDate(-2)
        },
        {
          id: "ENQ-1002",
          name: "Priya Nair",
          email: "priya.nair@example.com",
          subject: "Vegetarian meal confirmation",
          message: "Could you confirm that Asian Vegetarian meals are registered for seats 2A and 2B on flight DXB-SIN?",
          status: "Resolved",
          reply: "Confirmed! Both Business Class meals are marked as Vegetarian in our catering manifest.",
          createdAt: getOffsetDate(-4)
        },
        {
          id: "ENQ-1003",
          name: "Marcus Chen",
          email: "marcus.chen@example.com",
          subject: "Group booking discount for 8 passengers",
          message: "We are planning a corporate trip from SIN to HND next month. Do you offer group fare quotes?",
          status: "In Progress",
          reply: "Our corporate desk is preparing a custom quote for 8 Business/Economy seats.",
          createdAt: getOffsetDate(-1)
        }
      ];
      writeJson(KEYS.ENQUIRIES, list);
    }
    return list;
  }

  function saveEnquiries(list) {
    writeJson(KEYS.ENQUIRIES, list);
  }

  // Categories (Travel Classes)
  function getCategories() {
    let cats = readJson(KEYS.CATEGORIES, null);
    if (!cats) {
      cats = [
        {
          id: "cat-econ",
          name: "Economy",
          code: "ECO",
          multiplier: 1.0,
          baggage: "1 x 23kg Checked + 7kg Cabin",
          description: "Comfortable seating with complimentary refreshments and standard legroom.",
          status: "Active"
        },
        {
          id: "cat-bus",
          name: "Business",
          code: "BUS",
          multiplier: 2.15,
          baggage: "2 x 32kg Checked + 12kg Cabin",
          description: "Lie-flat priority seating, lounge access, and gourmet multi-course dining.",
          status: "Active"
        },
        {
          id: "cat-first",
          name: "First Class",
          code: "FST",
          multiplier: 3.2,
          baggage: "3 x 32kg Checked + 15kg Cabin",
          description: "Private cabin suites, chauffeur transfer, and bespoke concierge service.",
          status: "Active"
        }
      ];
      writeJson(KEYS.CATEGORIES, cats);
    }
    return cats;
  }

  function saveCategories(cats) {
    writeJson(KEYS.CATEGORIES, cats);
  }

  // Website Content
  function getDefaultContent() {
    return {
      heroPill: "Direct & Connecting Global Flights",
      heroTitle: "Fly Smarter Across Major International Airports",
      heroSubtitle: "Search real-time schedules, pick your exact cabin seat, and generate instant boarding passes with PNR confirmation.",
      searchHint: "No booking fees • Instant PNR",
      promoBanner: "",
      heroImageUrl: "",
      popularTitle: "Popular Airport Routes",
      popularSubtitle: "Click any route below to view available departures immediately.",
      footerText: "Modern frontend airport ticket booking experience. Sample flight schedules & local browser storage."
    };
  }

  function getContent() {
    let content = readJson(KEYS.CONTENT, null);
    if (!content) {
      content = getDefaultContent();
      writeJson(KEYS.CONTENT, content);
    }
    return content;
  }

  function saveContent(content) {
    writeJson(KEYS.CONTENT, content);
  }

  // Website Settings
  function getSettings() {
    let settings = readJson(KEYS.SETTINGS, null);
    if (!settings) {
      settings = {
        siteName: "SkyBlue Airways",
        supportEmail: "support@skyblue.aero",
        currencySymbol: "$",
        taxPercent: 12,
        extraLegroomFee: 35,
        allowRegistrations: true
      };
      writeJson(KEYS.SETTINGS, settings);
    }
    return settings;
  }

  function saveSettings(settings) {
    writeJson(KEYS.SETTINGS, settings);
  }

  return {
    KEYS,
    getOffsetDate,
    getAdminAccount,
    saveAdminAccount,
    getAdminSession,
    setAdminSession,
    getCustomers,
    saveCustomers,
    getBookings,
    saveBookings,
    getFlights,
    saveFlights,
    getEnquiries,
    saveEnquiries,
    getCategories,
    saveCategories,
    getDefaultContent,
    getContent,
    saveContent,
    getSettings,
    saveSettings
  };
})();
