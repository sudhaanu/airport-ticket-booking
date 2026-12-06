(function () {
  "use strict";

  const { AIRPORTS, POPULAR_ROUTES, getAirport, generateFlightsForRoute } = window.SKYBLUE_DATA;

  const STORAGE_KEYS = {
    USERS: "skyblue_users_v1",
    SESSION: "skyblue_session_v1",
    BOOKINGS: "skyblue_bookings_v1"
  };

  const EXTRA_LEGROOM_FEE = 35;

  const state = {
    currentView: "home",
    search: {
      from: "JFK",
      to: "LHR",
      date: getOffsetDate(2),
      passengers: 1,
      cabin: "All"
    },
    availableFlights: [],
    filters: {
      sort: "price-asc",
      stops: "all",
      cabin: "All",
      maxPrice: 3500
    },
    selectedFlight: null,
    selectedSeats: [],
    latestBooking: null,
    activeModalBooking: null,
    currentUser: null
  };

  // DOM Helpers
  const $ = (id) => document.getElementById(id);

  function getOffsetDate(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function getSiteSettings() {
    try {
      const raw = localStorage.getItem("skyblue_settings_v1");
      if (raw) return JSON.parse(raw);
    } catch {}
    return { currencySymbol: "$", taxPercent: 12, extraLegroomFee: 35, allowRegistrations: true };
  }

  function applyAdminContentOverrides() {
    try {
      const raw = localStorage.getItem("skyblue_content_v1");
      if (!raw) return;
      const c = JSON.parse(raw);
      const pill = document.querySelector(".hero-pill");
      const h1 = document.querySelector(".hero-text h1");
      const sub = document.querySelector(".hero-text p");
      const hint = document.querySelector(".search-hint");
      const popH2 = document.querySelector(".popular-section .section-header h2");
      const popP = document.querySelector(".popular-section .section-header p");
      const footerP = document.querySelector(".footer-brand p");
      const heroEl = document.querySelector(".hero");

      if (pill && c.heroPill) pill.textContent = c.heroPill;
      if (h1 && c.heroTitle) h1.textContent = c.heroTitle;
      if (sub && c.heroSubtitle) sub.textContent = c.heroSubtitle;
      if (hint && c.searchHint) hint.textContent = c.searchHint;
      if (popH2 && c.popularTitle) popH2.textContent = c.popularTitle;
      if (popP && c.popularSubtitle) popP.textContent = c.popularSubtitle;
      if (footerP && c.footerText) footerP.textContent = c.footerText;
      const settings = getSiteSettings();
      if ($("contact-support-email") && settings.supportEmail) {
        $("contact-support-email").textContent = settings.supportEmail;
      }
      if (heroEl && c.heroImageUrl) {
        heroEl.style.backgroundImage = `linear-gradient(135deg, rgba(6,40,90,0.82), rgba(21,101,216,0.75)), url("${c.heroImageUrl}")`;
        heroEl.style.backgroundSize = "cover";
        heroEl.style.backgroundPosition = "center";
      }
      if (c.promoBanner && !document.getElementById("admin-promo-banner")) {
        const banner = document.createElement("div");
        banner.id = "admin-promo-banner";
        banner.style.cssText = "background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.3);padding:8px 14px;border-radius:10px;margin-top:12px;font-size:0.9rem;font-weight:600;display:inline-block;";
        banner.textContent = c.promoBanner;
        const heroText = document.querySelector(".hero-text");
        if (heroText) heroText.appendChild(banner);
      }
    } catch {}
  }

  function formatCurrency(amount) {
    const sym = getSiteSettings().currencySymbol || "$";
    return `${sym}${Number(amount).toLocaleString("en-US")}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "info") {
    const container = $("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  // Storage Helpers
  function loadUsers() {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!raw) {
      const demoUsers = [
        {
          id: "usr-demo-1",
          name: "Alex Morgan",
          email: "alex@skyblue.aero",
          phone: "+1 555 234 5678",
          password: "demo123"
        }
      ];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(demoUsers));
      return demoUsers;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  function loadSession() {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function saveSession(user) {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    state.currentUser = user;
    renderAuthNav();
  }

  function loadBookings() {
    const raw = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
    if (raw === null) {
      const sampleDate = getOffsetDate(5);
      const sampleFlight = generateFlightsForRoute("JFK", "LHR", sampleDate)[0];
      const seedBooking = {
        pnr: "SB7K4M",
        status: "Confirmed",
        bookedAt: new Date().toISOString(),
        flight: sampleFlight,
        seats: ["4A"],
        passengers: [
          {
            title: "Mr",
            fullName: "Alex Morgan",
            age: 31,
            idNumber: "US8492014",
            seat: "4A"
          }
        ],
        contact: {
          email: "alex@skyblue.aero",
          phone: "+1 555 234 5678"
        },
        fare: {
          baseTotal: sampleFlight.price,
          seatExtras: 0,
          taxes: Math.round(sampleFlight.price * 0.12),
          grandTotal: sampleFlight.price + Math.round(sampleFlight.price * 0.12)
        }
      };
      localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify([seedBooking]));
      return [seedBooking];
    }
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }

  function saveBookings(bookings) {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
    updateBookingCountBadge();
  }

  function updateBookingCountBadge() {
    const bookings = loadBookings();
    const activeCount = bookings.filter((b) => b.status === "Confirmed").length;
    $("nav-booking-count").textContent = String(activeCount);
  }

  // Navigation & View Switching
  function navigateTo(viewName, updateHash = true) {
    const validViews = ["home", "flights", "seats", "passengers", "confirmation", "bookings", "about", "contact"];
    if (!validViews.includes(viewName)) return;

    if (viewName === "flights" && state.availableFlights.length === 0) {
      runFlightSearch(false);
    }
    if (viewName === "seats" && !state.selectedFlight) {
      navigateTo("flights", updateHash);
      return;
    }
    if (viewName === "passengers" && (!state.selectedFlight || state.selectedSeats.length !== state.search.passengers)) {
      navigateTo("seats", updateHash);
      return;
    }
    if (viewName === "confirmation" && !state.latestBooking) {
      navigateTo("bookings", updateHash);
      return;
    }

    state.currentView = viewName;
    document.querySelectorAll(".view").forEach((el) => el.classList.remove("active"));
    $(`view-${viewName}`).classList.add("active");

    document.querySelectorAll(".nav-link").forEach((link) => {
      const target = link.getAttribute("data-nav");
      const isFlightsFlow = ["flights", "seats", "passengers", "confirmation"].includes(viewName);
      const isActive = target === viewName || (target === "flights" && isFlightsFlow);
      link.classList.toggle("active", isActive);
    });

    updateStepper(viewName);

    // Close mobile nav if open
    $("nav-links").classList.remove("open");
    $("nav-toggle").setAttribute("aria-expanded", "false");

    if (viewName === "bookings") {
      renderBookingsList();
    }
    if (viewName === "contact" && state.currentUser) {
      if (!$("contact-form-name").value) $("contact-form-name").value = state.currentUser.name || "";
      if (!$("contact-form-email").value) $("contact-form-email").value = state.currentUser.email || "";
    }

    if (updateHash && window.location.hash !== `#${viewName}`) {
      try {
        history.replaceState(null, "", `#${viewName}`);
      } catch {}
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateStepper(viewName) {
    const stepper = $("booking-stepper");
    const stepsOrder = ["flights", "seats", "passengers", "confirmation"];
    const currentIdx = stepsOrder.indexOf(viewName);

    if (currentIdx === -1) {
      stepper.classList.add("hidden");
      return;
    }

    stepper.classList.remove("hidden");
    stepper.querySelectorAll(".stepper-item").forEach((item) => {
      const stepIdx = stepsOrder.indexOf(item.getAttribute("data-step"));
      item.classList.remove("active", "completed");
      if (stepIdx < currentIdx) {
        item.classList.add("completed");
      } else if (stepIdx === currentIdx) {
        item.classList.add("active");
      }
    });
  }

  // Populate Airports & Popular Routes
  function initSearchControls() {
    const srcSelect = $("search-source");
    const dstSelect = $("search-destination");
    const dateInput = $("search-date");

    const optionsHtml = AIRPORTS.map(
      (a) => `<option value="${a.code}">${a.city} (${a.code}) — ${a.name}</option>`
    ).join("");

    srcSelect.innerHTML = optionsHtml;
    dstSelect.innerHTML = optionsHtml;

    srcSelect.value = state.search.from;
    dstSelect.value = state.search.to;

    const todayStr = getOffsetDate(0);
    dateInput.min = todayStr;
    dateInput.value = state.search.date;

    $("search-passengers").value = String(state.search.passengers);
    renderPopularRoutes();
  }

  function renderPopularRoutes() {
    const grid = $("popular-routes-grid");
    grid.innerHTML = POPULAR_ROUTES.map((route) => {
      const fromAirport = getAirport(route.from);
      const toAirport = getAirport(route.to);
      return `
        <article class="route-card" data-from="${route.from}" data-to="${route.to}" tabindex="0" role="button" aria-label="Search flights from ${fromAirport.city} to ${toAirport.city}">
          <div class="route-codes">
            <span>${route.from}</span>
            <span class="route-arrow"></span>
            <span>${route.to}</span>
          </div>
          <div class="route-cities">
            <strong>${fromAirport.city}</strong> to <strong>${toAirport.city}</strong>
            <div style="font-size:0.8rem; color:#64748b; margin-top:2px;">${route.tag} &bull; ${route.duration}</div>
          </div>
          <div class="route-footer">
            <span>Economy from</span>
            <span class="route-price">${formatCurrency(route.startingPrice)}</span>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll(".route-card").forEach((card) => {
      const trigger = () => {
        const from = card.getAttribute("data-from");
        const to = card.getAttribute("data-to");
        $("search-source").value = from;
        $("search-destination").value = to;
        state.search.from = from;
        state.search.to = to;
        runFlightSearch(true);
      };
      card.addEventListener("click", trigger);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          trigger();
        }
      });
    });
  }

  // Flight Search & Filtering
  function runFlightSearch(shouldNavigate = true) {
    const from = $("search-source").value;
    const to = $("search-destination").value;
    const date = $("search-date").value;
    const passengers = parseInt($("search-passengers").value, 10) || 1;
    const errEl = $("search-error");

    if (from === to) {
      errEl.textContent = "Origin and destination airports must be different.";
      return;
    }
    if (!date) {
      errEl.textContent = "Please select a departure date.";
      return;
    }

    errEl.textContent = "";
    state.search.from = from;
    state.search.to = to;
    state.search.date = date;
    state.search.passengers = passengers;

    state.availableFlights = generateFlightsForRoute(from, to, date);

    // Sync cabin filter with selected search tab
    state.filters.cabin = state.search.cabin;
    syncFilterControlsUI();
    renderFlightResults();

    if (shouldNavigate) {
      navigateTo("flights");
    }
  }

  function syncFilterControlsUI() {
    $("sort-flights").value = state.filters.sort;
    $("filter-max-price").value = String(state.filters.maxPrice);
    $("max-price-label").textContent = formatCurrency(state.filters.maxPrice);

    document.querySelectorAll("#filter-stops .chip").forEach((c) => {
      c.classList.toggle("active", c.getAttribute("data-stops") === state.filters.stops);
    });
    document.querySelectorAll("#filter-cabin .chip").forEach((c) => {
      c.classList.toggle("active", c.getAttribute("data-cabin") === state.filters.cabin);
    });
  }

  function getFilteredFlights() {
    let list = [...state.availableFlights];

    if (state.filters.stops !== "all") {
      const targetStops = Number(state.filters.stops);
      list = list.filter((f) => f.stops === targetStops);
    }

    if (state.filters.cabin !== "All") {
      list = list.filter((f) => f.cabin === state.filters.cabin);
    }

    list = list.filter((f) => f.price <= state.filters.maxPrice);

    switch (state.filters.sort) {
      case "price-asc":
        list.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        list.sort((a, b) => b.price - a.price);
        break;
      case "dep-asc":
        list.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
        break;
      case "dur-asc":
        list.sort((a, b) => a.durationMinutes - b.durationMinutes);
        break;
    }

    return list;
  }

  function renderFlightResults() {
    const src = getAirport(state.search.from);
    const dst = getAirport(state.search.to);
    $("results-route-title").textContent = `${src.city} (${src.code}) → ${dst.city} (${dst.code})`;
    $("results-route-meta").textContent = `${formatDisplayDate(state.search.date)} • ${state.search.passengers} Passenger${state.search.passengers > 1 ? "s" : ""}`;

    const filtered = getFilteredFlights();
    $("flights-count-bar").textContent = `Showing ${filtered.length} of ${state.availableFlights.length} available flights`;

    const listEl = $("flights-list");
    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>No flights match your filters</h3>
          <p>Try increasing the maximum fare slider or resetting cabin/stop filters.</p>
          <button type="button" class="btn btn-primary btn-sm" id="inline-reset-filters">Reset Filters</button>
        </div>
      `;
      $("inline-reset-filters").addEventListener("click", resetFilters);
      return;
    }

    listEl.innerHTML = filtered
      .map((f) => {
        const totalForPassengers = f.price * state.search.passengers;
        const stopsLabel = f.stops === 0 ? "Nonstop" : `1 Stop (${f.stopCity})`;
        return `
          <article class="flight-card">
            <div class="airline-badge">
              <div class="airline-logo">${escapeHtml(f.airlineCode)}</div>
              <div>
                <div class="airline-name">${escapeHtml(f.airline)}</div>
                <div class="flight-meta">${escapeHtml(f.flightNumber)} &bull; ${escapeHtml(f.aircraft)}</div>
                <span class="cabin-tag">${escapeHtml(f.cabin)}</span>
              </div>
            </div>

            <div class="flight-timeline">
              <div class="time-block">
                <div class="time">${escapeHtml(f.departureTime)}</div>
                <div class="code">${escapeHtml(f.from)} (${escapeHtml(f.fromTerminal)})</div>
                <div class="city-small">${escapeHtml(f.fromCity)}</div>
              </div>

              <div class="duration-line">
                <div class="duration-text">${escapeHtml(f.durationText)}</div>
                <div class="line-bar"></div>
                <div class="stops-text ${f.stops > 0 ? "has-stop" : ""}">${escapeHtml(stopsLabel)}</div>
              </div>

              <div class="time-block">
                <div class="time">${escapeHtml(f.arrivalTime)}</div>
                <div class="code">${escapeHtml(f.to)} (${escapeHtml(f.toTerminal)})</div>
                <div class="city-small">${escapeHtml(f.toCity)}</div>
              </div>
            </div>

            <div class="flight-price-col">
              <div>
                <div class="price-amount">${formatCurrency(f.price)}</div>
                <div class="price-sub">per passenger &bull; Total ${formatCurrency(totalForPassengers)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm select-flight-btn" data-flight-id="${escapeHtml(f.id)}">
                Select Flight
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll(".select-flight-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fid = btn.getAttribute("data-flight-id");
        const flight = state.availableFlights.find((item) => item.id === fid);
        if (flight) {
          selectFlight(flight);
        }
      });
    });
  }

  function resetFilters() {
    state.filters = {
      sort: "price-asc",
      stops: "all",
      cabin: "All",
      maxPrice: 3500
    };
    syncFilterControlsUI();
    renderFlightResults();
  }

  // Seat Selection
  function getBookedSeatsForFlight(flight) {
    const bookings = loadBookings();
    const taken = new Set(flight.occupiedSeats);
    bookings.forEach((b) => {
      if (
        b.status === "Confirmed" &&
        b.flight.flightNumber === flight.flightNumber &&
        b.flight.date === flight.date &&
        b.flight.from === flight.from &&
        b.flight.to === flight.to
      ) {
        b.seats.forEach((s) => taken.add(s));
      }
    });
    return taken;
  }

  function isPremiumSeat(row, flight) {
    return flight.cabin === "Economy" && row <= 2;
  }

  function calculateFareBreakdown() {
    const settings = getSiteSettings();
    const legroomFee = settings.extraLegroomFee != null ? Number(settings.extraLegroomFee) : EXTRA_LEGROOM_FEE;
    const taxRate = settings.taxPercent != null ? Number(settings.taxPercent) / 100 : 0.12;
    const flight = state.selectedFlight;
    const paxCount = state.search.passengers;
    const baseTotal = flight.price * paxCount;
    let seatExtras = 0;

    state.selectedSeats.forEach((seatId) => {
      const row = parseInt(seatId, 10);
      if (isPremiumSeat(row, flight)) {
        seatExtras += legroomFee;
      }
    });

    const taxes = Math.round((baseTotal + seatExtras) * taxRate);
    const grandTotal = baseTotal + seatExtras + taxes;

    return { baseTotal, seatExtras, taxes, grandTotal };
  }

  function selectFlight(flight) {
    state.selectedFlight = flight;
    state.selectedSeats = [];
    renderSeatSelectionView();
    navigateTo("seats");
  }

  function renderMiniFlightSummary(containerId) {
    const f = state.selectedFlight;
    $(containerId).innerHTML = `
      <div class="mini-route">${escapeHtml(f.from)} (${escapeHtml(f.fromCity)}) → ${escapeHtml(f.to)} (${escapeHtml(f.toCity)})</div>
      <div class="mini-meta">${escapeHtml(f.airline)} &bull; ${escapeHtml(f.flightNumber)} &bull; ${escapeHtml(f.cabin)}</div>
      <div class="mini-meta">${formatDisplayDate(f.date)} &bull; ${escapeHtml(f.departureTime)} - ${escapeHtml(f.arrivalTime)}</div>
      <div class="mini-meta">Baggage: ${escapeHtml(f.baggage)}</div>
    `;
  }

  function renderFareBreakdown(containerId) {
    const f = state.selectedFlight;
    const pax = state.search.passengers;
    const fare = calculateFareBreakdown();
    $(containerId).innerHTML = `
      <div class="summary-row">
        <span>Base Fare (${pax} &times; ${formatCurrency(f.price)})</span>
        <span>${formatCurrency(fare.baseTotal)}</span>
      </div>
      <div class="summary-row">
        <span>Seat Selection Fees</span>
        <span>${formatCurrency(fare.seatExtras)}</span>
      </div>
      <div class="summary-row">
        <span>Airport Taxes &amp; Fees</span>
        <span>${formatCurrency(fare.taxes)}</span>
      </div>
      <div class="summary-row fare-total">
        <span>Total Payable</span>
        <span>${formatCurrency(fare.grandTotal)}</span>
      </div>
    `;
  }

  function renderSeatSelectionView() {
    const f = state.selectedFlight;
    const required = state.search.passengers;

    $("seat-aircraft-name").textContent = `${f.aircraft} (${f.cabin} Cabin)`;
    $("seat-instruction-text").textContent = `Select ${required} seat${required > 1 ? "s" : ""} for your journey (${f.from} → ${f.to})`;
    $("seat-required-count").textContent = `${state.selectedSeats.length} / ${required}`;
    $("seat-selected-list").textContent = state.selectedSeats.length ? state.selectedSeats.join(", ") : "None";
    $("proceed-to-passengers-btn").disabled = state.selectedSeats.length !== required;

    renderMiniFlightSummary("seat-flight-summary");
    renderFareBreakdown("seat-fare-breakdown");

    const occupiedSet = getBookedSeatsForFlight(f);
    const colsLeft = ["A", "B", "C"];
    const colsRight = ["D", "E", "F"];
    const grid = $("seat-map-grid");

    let rowsHtml = "";
    for (let r = 1; r <= f.totalRows; r++) {
      const renderSeatBtn = (col) => {
        const seatId = `${r}${col}`;
        const isOccupied = occupiedSet.has(seatId);
        const isSelected = state.selectedSeats.includes(seatId);
        const premium = isPremiumSeat(r, f);

        const classes = ["seat-btn"];
        if (isOccupied) classes.push("occupied");
        if (isSelected) classes.push("selected");
        else if (premium && !isOccupied) classes.push("premium");

        return `
          <button
            type="button"
            class="${classes.join(" ")}"
            data-seat="${seatId}"
            ${isOccupied ? "disabled" : ""}
            title="Seat ${seatId}${premium ? " (Extra Legroom +$35)" : ""}${isOccupied ? " (Occupied)" : ""}"
          >${seatId}</button>
        `;
      };

      rowsHtml += `
        <div class="seat-row">
          ${colsLeft.map(renderSeatBtn).join("")}
          <div class="row-number">${r}</div>
          ${colsRight.map(renderSeatBtn).join("")}
        </div>
      `;
    }

    grid.innerHTML = rowsHtml;

    grid.querySelectorAll(".seat-btn:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => handleSeatToggle(btn.getAttribute("data-seat")));
    });
  }

  function handleSeatToggle(seatId) {
    const required = state.search.passengers;
    const idx = state.selectedSeats.indexOf(seatId);

    if (idx !== -1) {
      state.selectedSeats.splice(idx, 1);
    } else {
      if (required === 1) {
        state.selectedSeats = [seatId];
      } else if (state.selectedSeats.length < required) {
        state.selectedSeats.push(seatId);
      } else {
        showToast(`You can only select ${required} seats. Deselect a seat to change.`, "error");
        return;
      }
    }

    renderSeatSelectionView();
  }

  // Passenger Details View
  function renderPassengerFormView() {
    const container = $("passenger-fields-container");
    const paxCount = state.search.passengers;

    let html = "";
    for (let i = 0; i < paxCount; i++) {
      const assignedSeat = state.selectedSeats[i];
      html += `
        <div class="passenger-subcard" data-pax-index="${i}">
          <div class="passenger-subcard-head">
            <strong>Passenger ${i + 1} ${i === 0 ? "(Primary Traveler)" : ""}</strong>
            <span class="seat-pill">Seat ${escapeHtml(assignedSeat)}</span>
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label for="pax-name-${i}">Full Name *</label>
              <input type="text" id="pax-name-${i}" placeholder="e.g. Alex Morgan" required />
            </div>
            <div class="form-group">
              <label for="pax-title-${i}">Title *</label>
              <select id="pax-title-${i}" required>
                <option value="Mr">Mr</option>
                <option value="Ms">Ms</option>
                <option value="Mrs">Mrs</option>
                <option value="Dr">Dr</option>
              </select>
            </div>
            <div class="form-group">
              <label for="pax-age-${i}">Age *</label>
              <input type="number" id="pax-age-${i}" min="1" max="110" placeholder="28" required />
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="pax-id-${i}">Passport / Gov ID Number *</label>
              <input type="text" id="pax-id-${i}" placeholder="e.g. A9283741" required />
            </div>
            <div class="form-group">
              <label for="pax-meal-${i}">Meal Preference</label>
              <select id="pax-meal-${i}">
                <option value="Standard">Standard Meal</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Gluten-Free">Gluten-Free</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = html;

    if (state.currentUser) {
      $("autofill-user-btn").classList.remove("hidden");
      if (!$("contact-email").value) $("contact-email").value = state.currentUser.email || "";
      if (!$("contact-phone").value) $("contact-phone").value = state.currentUser.phone || "";
      if (!$("pax-name-0").value) $("pax-name-0").value = state.currentUser.name || "";
    } else {
      $("autofill-user-btn").classList.add("hidden");
    }

    $("agree-terms").checked = false;
    $("passenger-form-error").textContent = "";
    renderMiniFlightSummary("passenger-flight-summary");
    renderFareBreakdown("passenger-fare-breakdown");
  }

  function generateUniquePNR() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const existing = new Set(loadBookings().map((b) => b.pnr));
    let pnr = "";
    do {
      pnr = "SB";
      for (let i = 0; i < 4; i++) {
        pnr += chars[Math.floor(Math.random() * chars.length)];
      }
    } while (existing.has(pnr));
    return pnr;
  }

  function handleBookingSubmit(e) {
    e.preventDefault();
    const errEl = $("passenger-form-error");
    const paxCount = state.search.passengers;
    const passengers = [];

    for (let i = 0; i < paxCount; i++) {
      const title = $(`pax-title-${i}`).value;
      const fullName = $(`pax-name-${i}`).value.trim();
      const age = parseInt($(`pax-age-${i}`).value, 10);
      const idNumber = $(`pax-id-${i}`).value.trim();
      const meal = $(`pax-meal-${i}`).value;

      if (!fullName || fullName.length < 2) {
        errEl.textContent = `Please enter a valid full name for Passenger ${i + 1}.`;
        return;
      }
      if (Number.isNaN(age) || age < 1 || age > 110) {
        errEl.textContent = `Please enter a valid age (1-110) for Passenger ${i + 1}.`;
        return;
      }
      if (!idNumber || idNumber.length < 4) {
        errEl.textContent = `Please enter a valid Passport / ID number for Passenger ${i + 1}.`;
        return;
      }

      passengers.push({
        title,
        fullName,
        age,
        idNumber,
        meal,
        seat: state.selectedSeats[i]
      });
    }

    const email = $("contact-email").value.trim();
    const phone = $("contact-phone").value.trim();
    const agreed = $("agree-terms").checked;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errEl.textContent = "Please enter a valid contact email address.";
      return;
    }
    if (!phone || phone.length < 7) {
      errEl.textContent = "Please enter a valid contact phone number.";
      return;
    }
    if (!agreed) {
      errEl.textContent = "Please confirm the passenger details and booking terms.";
      return;
    }

    errEl.textContent = "";

    const booking = {
      pnr: generateUniquePNR(),
      status: "Confirmed",
      bookedAt: new Date().toISOString(),
      userEmail: state.currentUser ? state.currentUser.email : email,
      flight: { ...state.selectedFlight },
      seats: [...state.selectedSeats],
      passengers,
      contact: { email, phone },
      fare: calculateFareBreakdown()
    };

    const bookings = loadBookings();
    bookings.unshift(booking);
    saveBookings(bookings);

    state.latestBooking = booking;
    renderConfirmationView();
    navigateTo("confirmation");
    showToast(`Booking confirmed! PNR: ${booking.pnr}`, "success");
  }

  // E-Ticket Markup & Download / Print
  function buildTicketHtml(booking) {
    const f = booking.flight;
    const passengerRows = booking.passengers
      .map(
        (p) => `
        <tr>
          <td>${escapeHtml(p.title)} ${escapeHtml(p.fullName)}</td>
          <td>${escapeHtml(String(p.age))}</td>
          <td>${escapeHtml(p.idNumber)}</td>
          <td><strong>${escapeHtml(p.seat)}</strong></td>
        </tr>
      `
      )
      .join("");

    return `
      <div class="e-ticket">
        <div class="e-ticket-header">
          <div class="e-ticket-brand">
            <strong>SkyBlue Airways &bull; E-Ticket</strong>
            <span>${escapeHtml(f.airline)} &bull; Flight ${escapeHtml(f.flightNumber)} &bull; ${escapeHtml(f.cabin)}</span>
          </div>
          <div class="e-ticket-pnr">
            <small>PNR / Booking Ref</small>
            <strong>${escapeHtml(booking.pnr)}</strong>
          </div>
        </div>

        <div class="e-ticket-body">
          <div class="e-ticket-route">
            <div class="ticket-airport">
              <div class="iata">${escapeHtml(f.from)}</div>
              <div class="city">${escapeHtml(f.fromCity)} &bull; Terminal ${escapeHtml(f.fromTerminal)}</div>
              <div class="time">${escapeHtml(f.departureTime)}</div>
            </div>

            <div class="ticket-plane-mid">
              <div>&#9992; ${escapeHtml(f.durationText)}</div>
              <div style="color:#64748b; font-weight:600; margin-top:4px;">
                ${f.stops === 0 ? "Nonstop" : `1 Stop (${escapeHtml(f.stopCity)})`}
              </div>
            </div>

            <div class="ticket-airport right">
              <div class="iata">${escapeHtml(f.to)}</div>
              <div class="city">${escapeHtml(f.toCity)} &bull; Terminal ${escapeHtml(f.toTerminal)}</div>
              <div class="time">${escapeHtml(f.arrivalTime)}</div>
            </div>
          </div>

          <div class="e-ticket-grid">
            <div class="ticket-field">
              <small>Departure Date</small>
              <strong>${formatDisplayDate(f.date)}</strong>
            </div>
            <div class="ticket-field">
              <small>Aircraft</small>
              <strong>${escapeHtml(f.aircraft)}</strong>
            </div>
            <div class="ticket-field">
              <small>Status</small>
              <strong>${escapeHtml(booking.status)}</strong>
            </div>
            <div class="ticket-field">
              <small>Total Paid</small>
              <strong>${formatCurrency(booking.fare.grandTotal)}</strong>
            </div>
          </div>

          <table class="ticket-passengers-table">
            <thead>
              <tr>
                <th>Passenger</th>
                <th>Age</th>
                <th>ID / Passport</th>
                <th>Seat</th>
              </tr>
            </thead>
            <tbody>
              ${passengerRows}
            </tbody>
          </table>

          <div class="e-ticket-footer">
            <div>
              <small style="color:#64748b; display:block;">Contact: ${escapeHtml(booking.contact.email)} &bull; ${escapeHtml(booking.contact.phone)}</small>
              <small style="color:#64748b;">Baggage Allowance: ${escapeHtml(f.baggage)}</small>
            </div>
            <div class="barcode-bars" aria-label="Boarding pass barcode"></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderConfirmationView() {
    const b = state.latestBooking;
    $("confirm-pnr").textContent = b.pnr;
    $("confirmation-ticket-preview").innerHTML = buildTicketHtml(b);
  }

  function printTicket(booking) {
    if (!booking) return;
    $("print-area").innerHTML = buildTicketHtml(booking);
    window.print();
  }

  function downloadTicket(booking) {
    if (!booking) return;
    const ticketMarkup = buildTicketHtml(booking);
    const fullDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SkyBlue Airways E-Ticket - ${escapeHtml(booking.pnr)}</title>
  <style>
    body { font-family: "Segoe UI", Arial, sans-serif; background: #f4f8ff; margin: 0; padding: 32px; color: #0f172a; }
    .wrap { max-width: 820px; margin: 0 auto; }
    .e-ticket { background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(10,61,136,0.1); }
    .e-ticket-header { background: linear-gradient(135deg, #06285a, #0e52b5); color: #fff; padding: 20px 26px; display: flex; justify-content: space-between; align-items: center; }
    .e-ticket-brand strong { font-size: 1.2rem; display: block; }
    .e-ticket-brand span { font-size: 0.85rem; opacity: 0.85; }
    .e-ticket-pnr { text-align: right; }
    .e-ticket-pnr small { display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.8; }
    .e-ticket-pnr strong { font-size: 1.35rem; letter-spacing: 0.12em; }
    .e-ticket-body { padding: 24px 26px; }
    .e-ticket-route { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px; padding-bottom: 20px; border-bottom: 1.5px dashed #cbd5e1; margin-bottom: 20px; }
    .ticket-airport .iata { font-size: 2rem; font-weight: 800; color: #06285a; }
    .ticket-airport .city { font-size: 0.9rem; color: #334155; font-weight: 600; }
    .ticket-airport .time { font-size: 1rem; color: #1565d8; font-weight: 700; margin-top: 4px; }
    .ticket-airport.right { text-align: right; }
    .ticket-plane-mid { text-align: center; color: #1565d8; font-weight: 700; font-size: 0.85rem; }
    .e-ticket-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 20px; }
    .ticket-field small { display: block; font-size: 0.72rem; text-transform: uppercase; color: #64748b; }
    .ticket-field strong { font-size: 0.95rem; }
    .ticket-passengers-table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 0.9rem; }
    .ticket-passengers-table th, .ticket-passengers-table td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #f1f5f9; }
    .ticket-passengers-table th { background: #f4f8ff; color: #06285a; font-size: 0.8rem; text-transform: uppercase; }
    .e-ticket-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 14px; border-top: 1px solid #e2e8f0; }
    .barcode-bars { height: 36px; width: 190px; background: repeating-linear-gradient(90deg, #0f172a 0px, #0f172a 2px, transparent 2px, transparent 5px, #0f172a 5px, #0f172a 8px, transparent 8px, transparent 10px); }
    @media print { body { background: #fff; padding: 0; } .e-ticket { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="wrap">${ticketMarkup}</div>
</body>
</html>`;

    const blob = new Blob([fullDoc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SkyBlue-Ticket-${booking.pnr}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`E-Ticket ${booking.pnr} downloaded.`, "success");
  }

  // My Bookings View
  function renderBookingsList() {
    const query = ($("bookings-pnr-filter").value || "").trim().toLowerCase();
    const allBookings = loadBookings();
    const listEl = $("bookings-list");

    const filtered = allBookings.filter((b) => {
      if (!query) return true;
      const paxNames = b.passengers.map((p) => p.fullName.toLowerCase()).join(" ");
      return (
        b.pnr.toLowerCase().includes(query) ||
        b.flight.from.toLowerCase().includes(query) ||
        b.flight.to.toLowerCase().includes(query) ||
        b.flight.fromCity.toLowerCase().includes(query) ||
        b.flight.toCity.toLowerCase().includes(query) ||
        paxNames.includes(query)
      );
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>No bookings found</h3>
          <p>${query ? "No reservation matched your search query." : "You have not booked any flights yet."}</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-book-btn">Search Flights</button>
        </div>
      `;
      $("empty-book-btn").addEventListener("click", () => navigateTo("home"));
      return;
    }

    listEl.innerHTML = filtered
      .map((b) => {
        const f = b.flight;
        const statusClass = b.status === "Confirmed" ? "confirmed" : "cancelled";
        return `
          <article class="booking-item">
            <div class="booking-item-main">
              <div class="booking-badges">
                <span class="pnr-tag">PNR: ${escapeHtml(b.pnr)}</span>
                <span class="status-badge ${statusClass}">${escapeHtml(b.status)}</span>
                <span class="cabin-tag">${escapeHtml(f.cabin)}</span>
              </div>
              <div class="booking-route-title">
                ${escapeHtml(f.fromCity)} (${escapeHtml(f.from)}) &rarr; ${escapeHtml(f.toCity)} (${escapeHtml(f.to)})
              </div>
              <div class="booking-meta-line">
                ${escapeHtml(f.airline)} ${escapeHtml(f.flightNumber)} &bull; ${formatDisplayDate(f.date)} (${escapeHtml(f.departureTime)} - ${escapeHtml(f.arrivalTime)})
              </div>
              <div class="booking-meta-line">
                Passengers: ${b.passengers.map((p) => escapeHtml(p.fullName)).join(", ")} &bull; Seats: <strong>${escapeHtml(b.seats.join(", "))}</strong> &bull; Total: <strong>${formatCurrency(b.fare.grandTotal)}</strong>
              </div>
            </div>

            <div class="booking-item-actions">
              <button type="button" class="btn btn-outline btn-sm view-ticket-btn" data-pnr="${escapeHtml(b.pnr)}">View Ticket</button>
              <button type="button" class="btn btn-soft btn-sm dl-ticket-btn" data-pnr="${escapeHtml(b.pnr)}">Download</button>
              <button type="button" class="btn btn-outline btn-sm print-ticket-btn" data-pnr="${escapeHtml(b.pnr)}">Print</button>
              ${
                b.status === "Confirmed"
                  ? `<button type="button" class="btn btn-danger-outline btn-sm cancel-booking-btn" data-pnr="${escapeHtml(b.pnr)}">Cancel</button>`
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll(".view-ticket-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = allBookings.find((item) => item.pnr === btn.getAttribute("data-pnr"));
        if (b) openTicketModal(b);
      });
    });

    listEl.querySelectorAll(".dl-ticket-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = allBookings.find((item) => item.pnr === btn.getAttribute("data-pnr"));
        if (b) downloadTicket(b);
      });
    });

    listEl.querySelectorAll(".print-ticket-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = allBookings.find((item) => item.pnr === btn.getAttribute("data-pnr"));
        if (b) printTicket(b);
      });
    });

    listEl.querySelectorAll(".cancel-booking-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pnr = btn.getAttribute("data-pnr");
        cancelBooking(pnr);
      });
    });
  }

  function cancelBooking(pnr) {
    const bookings = loadBookings();
    const target = bookings.find((b) => b.pnr === pnr);
    if (!target || target.status === "Cancelled") return;
    target.status = "Cancelled";
    saveBookings(bookings);
    renderBookingsList();
    showToast(`Booking ${pnr} has been cancelled.`, "info");
  }

  function openTicketModal(booking) {
    state.activeModalBooking = booking;
    $("ticket-modal-body").innerHTML = buildTicketHtml(booking);
    $("ticket-modal").classList.remove("hidden");
  }

  function closeTicketModal() {
    $("ticket-modal").classList.add("hidden");
    state.activeModalBooking = null;
  }

  // Authentication UI
  function renderAuthNav() {
    const area = $("nav-auth-area");
    if (state.currentUser) {
      const initials = state.currentUser.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

      area.innerHTML = `
        <span class="user-pill">
          <span class="user-avatar">${escapeHtml(initials || "U")}</span>
          <span>${escapeHtml(state.currentUser.name)}</span>
        </span>
        <button type="button" class="btn btn-outline btn-sm" id="nav-logout-btn">Sign Out</button>
      `;
      $("nav-logout-btn").addEventListener("click", () => {
        saveSession(null);
        showToast("Signed out successfully.");
      });
    } else {
      area.innerHTML = `
        <button type="button" class="btn btn-outline btn-sm" id="nav-login-btn">Sign In</button>
        <button type="button" class="btn btn-primary btn-sm" id="nav-register-btn">Register</button>
      `;
      $("nav-login-btn").addEventListener("click", () => openAuthModal("login"));
      $("nav-register-btn").addEventListener("click", () => openAuthModal("register"));
    }
  }

  function openAuthModal(tab = "login") {
    switchAuthTab(tab);
    $("login-error").textContent = "";
    $("register-error").textContent = "";
    $("auth-modal").classList.remove("hidden");
  }

  function closeAuthModal() {
    $("auth-modal").classList.add("hidden");
  }

  function switchAuthTab(tab) {
    document.querySelectorAll(".auth-tab").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-auth-tab") === tab);
    });
    $("login-form").classList.toggle("hidden", tab !== "login");
    $("register-form").classList.toggle("hidden", tab !== "register");
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const email = $("login-email").value.trim().toLowerCase();
    const password = $("login-password").value;
    const errEl = $("login-error");

    const users = loadUsers();
    const matched = users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!matched) {
      errEl.textContent = "Invalid email or password. Try alex@skyblue.aero / demo123.";
      return;
    }
    if (matched.status === "Suspended") {
      errEl.textContent = "This account is suspended. Please contact support.";
      return;
    }

    saveSession({
      id: matched.id,
      name: matched.name,
      email: matched.email,
      phone: matched.phone
    });
    closeAuthModal();
    showToast(`Welcome back, ${matched.name}!`, "success");
    if (state.currentView === "passengers") {
      renderPassengerFormView();
    }
  }

  function handleRegisterSubmit(e) {
    e.preventDefault();
    const name = $("reg-name").value.trim();
    const email = $("reg-email").value.trim().toLowerCase();
    const phone = $("reg-phone").value.trim();
    const password = $("reg-password").value;
    const errEl = $("register-error");

    if (name.length < 2) {
      errEl.textContent = "Please enter your full name.";
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errEl.textContent = "Please enter a valid email address.";
      return;
    }
    if (phone.length < 7) {
      errEl.textContent = "Please enter a valid phone number.";
      return;
    }
    if (password.length < 6) {
      errEl.textContent = "Password must be at least 6 characters.";
      return;
    }

    const settings = getSiteSettings();
    if (settings.allowRegistrations === false) {
      errEl.textContent = "New customer registrations are currently disabled by the administrator.";
      return;
    }

    const users = loadUsers();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      errEl.textContent = "An account with this email already exists.";
      return;
    }

    const newUser = {
      id: `usr-${Date.now()}`,
      name,
      email,
      phone,
      password,
      status: "Active",
      createdAt: getOffsetDate(0)
    };
    users.push(newUser);
    saveUsers(users);
    saveSession({
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone
    });
    $("register-form").reset();
    closeAuthModal();
    showToast(`Account created! Signed in as ${newUser.name}.`, "success");
    if (state.currentView === "passengers") {
      renderPassengerFormView();
    }
  }

  // Event Wiring
  function bindEvents() {
    // Navigation links
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigateTo(el.getAttribute("data-nav"));
      });
    });

    // Mobile drawer toggle
    $("nav-toggle").addEventListener("click", () => {
      const nav = $("nav-links");
      const open = nav.classList.toggle("open");
      $("nav-toggle").setAttribute("aria-expanded", String(open));
    });

    // Cabin tabs on homepage search
    document.querySelectorAll(".trip-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".trip-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.search.cabin = tab.getAttribute("data-cabin");
      });
    });

    // Swap origin and destination
    $("swap-airports-btn").addEventListener("click", () => {
      const src = $("search-source");
      const dst = $("search-destination");
      const temp = src.value;
      src.value = dst.value;
      dst.value = temp;
    });

    // Search form submit
    $("flight-search-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runFlightSearch(true);
    });

    $("browse-all-flights-btn").addEventListener("click", () => {
      runFlightSearch(true);
    });

    $("modify-search-btn").addEventListener("click", () => {
      navigateTo("home");
    });

    // Filters
    $("sort-flights").addEventListener("change", (e) => {
      state.filters.sort = e.target.value;
      renderFlightResults();
    });

    document.querySelectorAll("#filter-stops .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filters.stops = chip.getAttribute("data-stops");
        syncFilterControlsUI();
        renderFlightResults();
      });
    });

    document.querySelectorAll("#filter-cabin .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filters.cabin = chip.getAttribute("data-cabin");
        syncFilterControlsUI();
        renderFlightResults();
      });
    });

    $("filter-max-price").addEventListener("input", (e) => {
      state.filters.maxPrice = Number(e.target.value);
      $("max-price-label").textContent = formatCurrency(state.filters.maxPrice);
      renderFlightResults();
    });

    $("reset-filters-btn").addEventListener("click", resetFilters);

    // Seat view buttons
    $("back-to-flights-btn").addEventListener("click", () => navigateTo("flights"));
    $("proceed-to-passengers-btn").addEventListener("click", () => {
      renderPassengerFormView();
      navigateTo("passengers");
    });

    // Passenger view buttons
    $("back-to-seats-btn").addEventListener("click", () => navigateTo("seats"));
    $("autofill-user-btn").addEventListener("click", () => {
      if (!state.currentUser) return;
      $("pax-name-0").value = state.currentUser.name || "";
      $("contact-email").value = state.currentUser.email || "";
      $("contact-phone").value = state.currentUser.phone || "";
      showToast("Primary passenger details filled from your profile.");
    });
    $("passenger-form").addEventListener("submit", handleBookingSubmit);

    // Confirmation view buttons
    $("confirm-download-btn").addEventListener("click", () => downloadTicket(state.latestBooking));
    $("confirm-print-btn").addEventListener("click", () => printTicket(state.latestBooking));
    $("confirm-my-bookings-btn").addEventListener("click", () => navigateTo("bookings"));
    $("confirm-new-search-btn").addEventListener("click", () => navigateTo("home"));

    // My Bookings view
    $("bookings-pnr-filter").addEventListener("input", renderBookingsList);
    $("bookings-new-flight-btn").addEventListener("click", () => navigateTo("home"));

    // Ticket modal
    $("close-ticket-modal").addEventListener("click", closeTicketModal);
    $("modal-download-ticket-btn").addEventListener("click", () => downloadTicket(state.activeModalBooking));
    $("modal-print-ticket-btn").addEventListener("click", () => printTicket(state.activeModalBooking));
    $("ticket-modal").addEventListener("click", (e) => {
      if (e.target === $("ticket-modal")) closeTicketModal();
    });

    // Auth modal
    document.querySelectorAll(".auth-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchAuthTab(tab.getAttribute("data-auth-tab")));
    });
    $("close-auth-modal").addEventListener("click", closeAuthModal);
    $("auth-modal").addEventListener("click", (e) => {
      if (e.target === $("auth-modal")) closeAuthModal();
    });
    $("login-form").addEventListener("submit", handleLoginSubmit);
    $("register-form").addEventListener("submit", handleRegisterSubmit);

    // Contact Us enquiry form (persists into skyblue_enquiries_v1 for Admin Enquiries)
    $("contact-enquiry-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("contact-form-name").value.trim();
      const email = $("contact-form-email").value.trim();
      const subject = $("contact-form-subject").value.trim();
      const message = $("contact-form-message").value.trim();
      const errEl = $("contact-form-error");
      const okEl = $("contact-form-success");

      okEl.classList.add("hidden");
      if (name.length < 2) {
        errEl.textContent = "Please enter your full name.";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errEl.textContent = "Please enter a valid email address.";
        return;
      }
      if (subject.length < 3 || message.length < 8) {
        errEl.textContent = "Please enter a subject and message (at least 8 characters).";
        return;
      }

      errEl.textContent = "";
      let list = [];
      try {
        const raw = localStorage.getItem("skyblue_enquiries_v1");
        list = raw ? JSON.parse(raw) : [];
      } catch {
        list = [];
      }
      const newEnq = {
        id: `ENQ-${1000 + Math.floor(Math.random() * 9000)}`,
        name,
        email,
        subject,
        message,
        status: "Open",
        reply: "",
        createdAt: getOffsetDate(0)
      };
      list.unshift(newEnq);
      localStorage.setItem("skyblue_enquiries_v1", JSON.stringify(list));

      $("contact-enquiry-form").reset();
      okEl.textContent = `Thank you, ${name}! Enquiry ${newEnq.id} has been received by our support desk.`;
      okEl.classList.remove("hidden");
      showToast(`Enquiry ${newEnq.id} submitted successfully.`, "success");
    });

    // Hash routing support
    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace("#", "");
      if (["home", "flights", "bookings", "about", "contact"].includes(hashView)) {
        navigateTo(hashView, false);
      }
    });

    // Escape key closes open modals
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeTicketModal();
        closeAuthModal();
      }
    });
  }

  // Bootstrap
  function init() {
    const users = loadUsers();
    loadBookings();
    applyAdminContentOverrides();

    let sessionUser = loadSession();
    if (sessionUser) {
      const freshUser = users.find((u) => u.id === sessionUser.id || u.email.toLowerCase() === sessionUser.email.toLowerCase());
      if (!freshUser || freshUser.status === "Suspended") {
        saveSession(null);
        sessionUser = null;
      } else {
        sessionUser = { id: freshUser.id, name: freshUser.name, email: freshUser.email, phone: freshUser.phone };
      }
    }
    state.currentUser = sessionUser;

    renderAuthNav();
    updateBookingCountBadge();
    initSearchControls();
    bindEvents();

    const initialHash = window.location.hash.replace("#", "");
    if (["flights", "bookings", "about", "contact"].includes(initialHash)) {
      navigateTo(initialHash, false);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
