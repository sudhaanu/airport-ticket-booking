(function () {
  "use strict";

  const AD = window.SKYBLUE_ADMIN_DATA;
  const DATA = window.SKYBLUE_DATA;

  // Auth Guard
  const session = AD.getAdminSession();
  if (!session) {
    window.location.href = "admin-login.html";
    return;
  }

  const SECTION_META = {
    dashboard: { title: "Dashboard Overview", sub: "Real-time airline booking statistics and performance" },
    customers: { title: "Customer Management", sub: "View, edit, search, and manage registered travelers" },
    flights: { title: "Flight Management", sub: "Add, update, and remove scheduled flights and ticket prices" },
    bookings: { title: "Booking Management", sub: "Inspect PNR reservations, passengers, and update booking statuses" },
    enquiries: { title: "Customer Enquiries", sub: "Read customer support messages, reply, and track resolution" },
    categories: { title: "Flight Categories", sub: "Manage Economy, Business, First Class, and custom travel classes" },
    content: { title: "Website Content", sub: "Customize homepage banners, headlines, and promotional messaging" },
    reports: { title: "Analytics & Reports", sub: "Generate booking, flight, customer, and revenue reports" },
    settings: { title: "Admin & Site Settings", sub: "Manage administrator profile, password, and portal configuration" }
  };

  let activeSection = "dashboard";
  let activeReportTab = "bookings";

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(amount) {
    const settings = AD.getSettings();
    const sym = settings.currencySymbol || "$";
    return `${sym}${Number(amount || 0).toLocaleString("en-US")}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "-";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function showToast(msg, type = "info") {
    const box = $("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, bodyHtml, large = false) {
    $("admin-modal-title").textContent = title;
    $("admin-modal-body").innerHTML = bodyHtml;
    $("admin-modal-dialog").classList.toggle("modal-lg", large);
    $("admin-modal").classList.remove("hidden");
  }

  function closeModal() {
    $("admin-modal").classList.add("hidden");
    $("admin-modal-body").innerHTML = "";
  }

  function updateSidebarBadges() {
    $("sb-count-customers").textContent = String(AD.getCustomers().length);
    $("sb-count-flights").textContent = String(AD.getFlights().length);
    $("sb-count-bookings").textContent = String(AD.getBookings().length);
    const openEnq = AD.getEnquiries().filter((e) => e.status !== "Resolved").length;
    $("sb-count-enquiries").textContent = String(openEnq);
  }

  function renderAdminHeader() {
    const admin = AD.getAdminAccount();
    const initials = admin.name
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    $("topbar-admin-avatar").textContent = initials || "AD";
    $("topbar-admin-name").textContent = admin.name;
    $("topbar-admin-role").textContent = admin.role;
  }

  function switchSection(section) {
    if (!SECTION_META[section]) return;
    activeSection = section;

    document.querySelectorAll(".sidebar-link").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-section") === section);
    });
    document.querySelectorAll(".admin-section").forEach((sec) => sec.classList.remove("active"));
    $(`section-${section}`).classList.add("active");

    $("topbar-section-title").textContent = SECTION_META[section].title;
    $("topbar-section-sub").textContent = SECTION_META[section].sub;

    closeSidebarMobile();

    switch (section) {
      case "dashboard":
        renderDashboard();
        break;
      case "customers":
        renderCustomers();
        break;
      case "flights":
        renderFlights();
        break;
      case "bookings":
        renderBookings();
        break;
      case "enquiries":
        renderEnquiries();
        break;
      case "categories":
        renderCategories();
        break;
      case "content":
        renderContentSection();
        break;
      case "reports":
        renderReports();
        break;
      case "settings":
        renderSettings();
        break;
    }
  }

  function closeSidebarMobile() {
    $("admin-sidebar").classList.remove("open");
    $("sidebar-overlay").classList.remove("open");
  }

  // 1. DASHBOARD
  function renderDashboard() {
    const customers = AD.getCustomers();
    const flights = AD.getFlights();
    const bookings = AD.getBookings();

    const confirmed = bookings.filter((b) => b.status === "Confirmed");
    const pending = bookings.filter((b) => b.status === "Pending");
    const cancelled = bookings.filter((b) => b.status === "Cancelled");
    const revenue = confirmed.reduce((sum, b) => sum + (b.fare ? b.fare.grandTotal : 0), 0);

    $("dashboard-kpi-grid").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span>Total Customers</span>
          <span class="kpi-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></span>
        </div>
        <div class="kpi-value">${customers.length}</div>
        <div class="kpi-sub">${customers.filter((c) => c.status !== "Suspended").length} active accounts</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span>Total Flights</span>
          <span class="kpi-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg></span>
        </div>
        <div class="kpi-value">${flights.length}</div>
        <div class="kpi-sub">${flights.filter((f) => f.status !== "Cancelled").length} scheduled routes</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span>Total Bookings</span>
          <span class="kpi-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg></span>
        </div>
        <div class="kpi-value">${bookings.length}</div>
        <div class="kpi-sub">${pending.length} pending review</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span>Confirmed</span>
          <span class="kpi-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg></span>
        </div>
        <div class="kpi-value">${confirmed.length}</div>
        <div class="kpi-sub">${bookings.length ? Math.round((confirmed.length / bookings.length) * 100) : 0}% confirmation rate</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span>Total Revenue</span>
          <span class="kpi-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>
        </div>
        <div class="kpi-value">${formatMoney(revenue)}</div>
        <div class="kpi-sub">From confirmed PNRs</div>
      </div>
    `;

    // Route & Cabin Revenue Bar Chart
    const routeTotals = {};
    confirmed.forEach((b) => {
      const key = `${b.flight.from} → ${b.flight.to} (${b.flight.cabin})`;
      routeTotals[key] = (routeTotals[key] || 0) + (b.fare ? b.fare.grandTotal : 0);
    });
    const entries = Object.entries(routeTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxVal = entries.length ? Math.max(...entries.map((e) => e[1])) : 1;

    $("dashboard-route-chart").innerHTML = entries.length
      ? entries
          .map(
            ([label, val]) => `
          <div class="bar-row">
            <span class="bar-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width: ${Math.max(8, Math.round((val / maxVal) * 100))}%"></div>
            </div>
            <span class="bar-val">${formatMoney(val)}</span>
          </div>
        `
          )
          .join("")
      : `<p class="empty-cell">No confirmed revenue data yet.</p>`;

    // Donut SVG Chart for Booking Statuses
    const total = bookings.length || 1;
    const cPct = (confirmed.length / total) * 100;
    const pPct = (pending.length / total) * 100;
    const xPct = (cancelled.length / total) * 100;
    const r = 48;
    const circ = 2 * Math.PI * r;
    const cLen = (cPct / 100) * circ;
    const pLen = (pPct / 100) * circ;
    const xLen = (xPct / 100) * circ;

    $("dashboard-status-chart").innerHTML = `
      <svg width="136" height="136" viewBox="0 0 136 136" aria-label="Booking status chart">
        <circle cx="68" cy="68" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="18" />
        <circle cx="68" cy="68" r="${r}" fill="none" stroke="#16a34a" stroke-width="18"
          stroke-dasharray="${cLen} ${circ}" transform="rotate(-90 68 68)" />
        <circle cx="68" cy="68" r="${r}" fill="none" stroke="#d97706" stroke-width="18"
          stroke-dasharray="${pLen} ${circ}" stroke-dashoffset="${-cLen}" transform="rotate(-90 68 68)" />
        <circle cx="68" cy="68" r="${r}" fill="none" stroke="#dc2626" stroke-width="18"
          stroke-dasharray="${xLen} ${circ}" stroke-dashoffset="${-(cLen + pLen)}" transform="rotate(-90 68 68)" />
        <text x="68" y="65" text-anchor="middle" font-size="18" font-weight="800" fill="#06285a">${bookings.length}</text>
        <text x="68" y="82" text-anchor="middle" font-size="10" font-weight="600" fill="#64748b">TOTAL</text>
      </svg>
      <div class="donut-legend">
        <div class="donut-legend-item"><span class="legend-swatch" style="background:#16a34a"></span> Confirmed: <strong>${confirmed.length}</strong></div>
        <div class="donut-legend-item"><span class="legend-swatch" style="background:#d97706"></span> Pending: <strong>${pending.length}</strong></div>
        <div class="donut-legend-item"><span class="legend-swatch" style="background:#dc2626"></span> Cancelled: <strong>${cancelled.length}</strong></div>
      </div>
    `;

    // Recent Bookings Table
    const recent = bookings.slice(0, 5);
    $("dashboard-recent-bookings").innerHTML = recent.length
      ? recent
          .map((b) => {
            const lead = b.passengers[0] ? b.passengers[0].fullName : b.contact.email;
            return `
              <tr>
                <td><span class="pnr-code">${escapeHtml(b.pnr)}</span></td>
                <td>${escapeHtml(lead)}${b.passengers.length > 1 ? ` +${b.passengers.length - 1}` : ""}</td>
                <td>${escapeHtml(b.flight.from)} &rarr; ${escapeHtml(b.flight.to)}</td>
                <td>${formatDate(b.flight.date)}</td>
                <td><span class="badge badge-blue">${escapeHtml(b.flight.cabin)}</span></td>
                <td><strong>${formatMoney(b.fare.grandTotal)}</strong></td>
                <td>${renderStatusBadge(b.status)}</td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="7" class="empty-cell">No bookings found.</td></tr>`;

    updateSidebarBadges();
  }

  function renderStatusBadge(status) {
    const map = {
      Confirmed: "badge-green",
      Active: "badge-green",
      Scheduled: "badge-green",
      Resolved: "badge-green",
      Pending: "badge-amber",
      "In Progress": "badge-amber",
      Delayed: "badge-amber",
      Open: "badge-blue",
      Cancelled: "badge-red",
      Suspended: "badge-red",
      Inactive: "badge-slate"
    };
    const cls = map[status] || "badge-slate";
    return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
  }

  // 2. CUSTOMER MANAGEMENT
  function renderCustomers() {
    const q = ($("customer-search").value || "").trim().toLowerCase();
    const statusFilter = $("customer-status-filter").value;
    const customers = AD.getCustomers();
    const bookings = AD.getBookings();

    const filtered = customers.filter((c) => {
      const status = c.status || "Active";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q)
      );
    });

    $("customers-table-body").innerHTML = filtered.length
      ? filtered
          .map((c) => {
            const count = bookings.filter(
              (b) => (b.userEmail || b.contact.email || "").toLowerCase() === c.email.toLowerCase()
            ).length;
            const status = c.status || "Active";
            return `
              <tr>
                <td><strong>${escapeHtml(c.name)}</strong></td>
                <td>${escapeHtml(c.email)}</td>
                <td>${escapeHtml(c.phone || "-")}</td>
                <td><span class="badge badge-blue">${count}</span></td>
                <td>${renderStatusBadge(status)}</td>
                <td>
                  <div class="actions-cell">
                    <button type="button" class="btn btn-outline btn-icon edit-cust-btn" data-id="${escapeHtml(c.id)}">Edit</button>
                    <button type="button" class="btn btn-danger-outline btn-icon del-cust-btn" data-id="${escapeHtml(c.id)}">Delete</button>
                  </div>
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="6" class="empty-cell">No matching customers found.</td></tr>`;

    $("customers-table-body").querySelectorAll(".edit-cust-btn").forEach((btn) => {
      btn.addEventListener("click", () => openCustomerModal(btn.getAttribute("data-id")));
    });
    $("customers-table-body").querySelectorAll(".del-cust-btn").forEach((btn) => {
      btn.addEventListener("click", () => deleteCustomer(btn.getAttribute("data-id")));
    });
    updateSidebarBadges();
  }

  function openCustomerModal(customerId = null) {
    const customers = AD.getCustomers();
    const existing = customerId ? customers.find((c) => c.id === customerId) : null;

    openModal(
      existing ? "Edit Customer" : "Add New Customer",
      `
      <form id="modal-customer-form">
        <div class="form-group">
          <label for="cust-name">Full Name *</label>
          <input type="text" id="cust-name" value="${escapeHtml(existing ? existing.name : "")}" required />
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="cust-email">Email Address *</label>
            <input type="email" id="cust-email" value="${escapeHtml(existing ? existing.email : "")}" required />
          </div>
          <div class="form-group">
            <label for="cust-phone">Phone Number *</label>
            <input type="tel" id="cust-phone" value="${escapeHtml(existing ? existing.phone : "")}" required />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="cust-status">Account Status</label>
            <select id="cust-status">
              <option value="Active" ${(!existing || existing.status !== "Suspended") ? "selected" : ""}>Active</option>
              <option value="Suspended" ${(existing && existing.status === "Suspended") ? "selected" : ""}>Suspended</option>
            </select>
          </div>
          <div class="form-group">
            <label for="cust-pass">${existing ? "Reset Password (optional)" : "Password *"}</label>
            <input type="password" id="cust-pass" placeholder="${existing ? "Leave blank to keep current" : "Min 6 characters"}" ${existing ? "" : "required minlength='6'"} />
          </div>
        </div>
        <p class="form-error" id="cust-modal-err"></p>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cust-cancel-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? "Save Changes" : "Create Customer"}</button>
        </div>
      </form>
      `
    );

    $("cust-cancel-btn").addEventListener("click", closeModal);
    $("modal-customer-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("cust-name").value.trim();
      const email = $("cust-email").value.trim().toLowerCase();
      const phone = $("cust-phone").value.trim();
      const status = $("cust-status").value;
      const password = $("cust-pass").value;
      const err = $("cust-modal-err");

      if (name.length < 2) {
        err.textContent = "Please enter a valid customer name.";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        err.textContent = "Please enter a valid email address.";
        return;
      }
      if (customers.some((c) => c.email.toLowerCase() === email && (!existing || c.id !== existing.id))) {
        err.textContent = "Another customer already uses this email.";
        return;
      }

      if (existing) {
        existing.name = name;
        existing.email = email;
        existing.phone = phone;
        existing.status = status;
        if (password && password.length >= 6) existing.password = password;
        showToast("Customer updated successfully.", "success");
      } else {
        if (password.length < 6) {
          err.textContent = "Password must be at least 6 characters.";
          return;
        }
        customers.unshift({
          id: `usr-${Date.now()}`,
          name,
          email,
          phone,
          password,
          status,
          createdAt: AD.getOffsetDate(0)
        });
        showToast("Customer added successfully.", "success");
      }

      AD.saveCustomers(customers);
      closeModal();
      renderCustomers();
    });
  }

  function deleteCustomer(id) {
    const customers = AD.getCustomers();
    const target = customers.find((c) => c.id === id);
    if (!target) return;
    if (!window.confirm(`Delete customer "${target.name}" (${target.email})?`)) return;
    AD.saveCustomers(customers.filter((c) => c.id !== id));
    showToast("Customer deleted.", "info");
    renderCustomers();
  }

  // 3. FLIGHT MANAGEMENT
  function renderFlights() {
    const q = ($("flight-search").value || "").trim().toLowerCase();
    const cabinFilter = $("flight-cabin-filter").value;
    const flights = AD.getFlights();

    const filtered = flights.filter((f) => {
      if (cabinFilter !== "all" && f.cabin !== cabinFilter) return false;
      if (!q) return true;
      return (
        f.flightNumber.toLowerCase().includes(q) ||
        f.airline.toLowerCase().includes(q) ||
        f.from.toLowerCase().includes(q) ||
        f.to.toLowerCase().includes(q) ||
        f.fromCity.toLowerCase().includes(q) ||
        f.toCity.toLowerCase().includes(q)
      );
    });

    $("flights-table-body").innerHTML = filtered.length
      ? filtered
          .map(
            (f) => `
          <tr>
            <td><strong>${escapeHtml(f.flightNumber)}</strong><div style="font-size:0.76rem;color:#64748b">${escapeHtml(f.aircraft)}</div></td>
            <td>${escapeHtml(f.airline)}</td>
            <td><strong>${escapeHtml(f.from)}</strong> &rarr; <strong>${escapeHtml(f.to)}</strong><div style="font-size:0.76rem;color:#64748b">${escapeHtml(f.fromCity)} to ${escapeHtml(f.toCity)}</div></td>
            <td>${formatDate(f.date)}<div style="font-size:0.76rem;color:#64748b">${escapeHtml(f.departureTime)} - ${escapeHtml(f.arrivalTime)}</div></td>
            <td><span class="badge badge-blue">${escapeHtml(f.cabin)}</span></td>
            <td><strong>${formatMoney(f.price)}</strong></td>
            <td>${renderStatusBadge(f.status || "Scheduled")}</td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-outline btn-icon edit-flight-btn" data-id="${escapeHtml(f.id)}">Edit</button>
                <button type="button" class="btn btn-danger-outline btn-icon del-flight-btn" data-id="${escapeHtml(f.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="8" class="empty-cell">No flights match your filter.</td></tr>`;

    $("flights-table-body").querySelectorAll(".edit-flight-btn").forEach((btn) => {
      btn.addEventListener("click", () => openFlightModal(btn.getAttribute("data-id")));
    });
    $("flights-table-body").querySelectorAll(".del-flight-btn").forEach((btn) => {
      btn.addEventListener("click", () => deleteFlight(btn.getAttribute("data-id")));
    });
    updateSidebarBadges();
  }

  function openFlightModal(flightId = null) {
    const flights = AD.getFlights();
    const existing = flightId ? flights.find((f) => f.id === flightId) : null;
    const categories = AD.getCategories().filter((c) => c.status === "Active");
    const airportOptions = (selected) =>
      DATA.AIRPORTS.map(
        (a) => `<option value="${a.code}" ${a.code === selected ? "selected" : ""}>${a.city} (${a.code})</option>`
      ).join("");
    const cabinOptions = (selected) => {
      const names = categories.length ? categories.map((c) => c.name) : ["Economy", "Business", "First Class"];
      if (selected && !names.includes(selected)) names.push(selected);
      return names.map((n) => `<option value="${escapeHtml(n)}" ${n === selected ? "selected" : ""}>${escapeHtml(n)}</option>`).join("");
    };

    openModal(
      existing ? `Edit Flight ${existing.flightNumber}` : "Add New Flight",
      `
      <form id="modal-flight-form">
        <div class="form-grid-3">
          <div class="form-group">
            <label for="fl-number">Flight Number *</label>
            <input type="text" id="fl-number" placeholder="SB-402" value="${escapeHtml(existing ? existing.flightNumber : "")}" required />
          </div>
          <div class="form-group">
            <label for="fl-airline">Airline *</label>
            <input type="text" id="fl-airline" placeholder="SkyBlue Airways" value="${escapeHtml(existing ? existing.airline : "SkyBlue Airways")}" required />
          </div>
          <div class="form-group">
            <label for="fl-aircraft">Aircraft *</label>
            <input type="text" id="fl-aircraft" placeholder="Boeing 787-9" value="${escapeHtml(existing ? existing.aircraft : "Boeing 787-9")}" required />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="fl-from">Source Airport *</label>
            <select id="fl-from">${airportOptions(existing ? existing.from : "JFK")}</select>
          </div>
          <div class="form-group">
            <label for="fl-to">Destination Airport *</label>
            <select id="fl-to">${airportOptions(existing ? existing.to : "LHR")}</select>
          </div>
        </div>
        <div class="form-grid-3">
          <div class="form-group">
            <label for="fl-date">Date *</label>
            <input type="date" id="fl-date" value="${escapeHtml(existing ? existing.date : AD.getOffsetDate(2))}" required />
          </div>
          <div class="form-group">
            <label for="fl-dep">Departure Time *</label>
            <input type="time" id="fl-dep" value="${escapeHtml(existing ? existing.departureTime : "09:30")}" required />
          </div>
          <div class="form-group">
            <label for="fl-arr">Arrival Time *</label>
            <input type="time" id="fl-arr" value="${escapeHtml(existing ? existing.arrivalTime.replace(" +1d", "") : "17:15")}" required />
          </div>
        </div>
        <div class="form-grid-3">
          <div class="form-group">
            <label for="fl-cabin">Travel Class *</label>
            <select id="fl-cabin">${cabinOptions(existing ? existing.cabin : "Economy")}</select>
          </div>
          <div class="form-group">
            <label for="fl-price">Ticket Price *</label>
            <input type="number" id="fl-price" min="50" step="5" value="${escapeHtml(existing ? existing.price : 450)}" required />
          </div>
          <div class="form-group">
            <label for="fl-status">Flight Status</label>
            <select id="fl-status">
              <option value="Scheduled" ${(!existing || existing.status === "Scheduled") ? "selected" : ""}>Scheduled</option>
              <option value="Delayed" ${(existing && existing.status === "Delayed") ? "selected" : ""}>Delayed</option>
              <option value="Cancelled" ${(existing && existing.status === "Cancelled") ? "selected" : ""}>Cancelled</option>
            </select>
          </div>
        </div>
        <p class="form-error" id="fl-modal-err"></p>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="fl-cancel-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? "Update Flight" : "Add Flight"}</button>
        </div>
      </form>
      `,
      true
    );

    $("fl-cancel-btn").addEventListener("click", closeModal);
    $("modal-flight-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const flightNumber = $("fl-number").value.trim().toUpperCase();
      const airline = $("fl-airline").value.trim();
      const aircraft = $("fl-aircraft").value.trim();
      const from = $("fl-from").value;
      const to = $("fl-to").value;
      const date = $("fl-date").value;
      const departureTime = $("fl-dep").value;
      const arrivalTime = $("fl-arr").value;
      const cabin = $("fl-cabin").value;
      const price = Number($("fl-price").value);
      const status = $("fl-status").value;
      const err = $("fl-modal-err");

      if (!flightNumber || !airline || !date || !departureTime || !arrivalTime) {
        err.textContent = "Please fill in all required flight fields.";
        return;
      }
      if (from === to) {
        err.textContent = "Source and destination airports must be different.";
        return;
      }
      if (price < 50) {
        err.textContent = "Ticket price must be at least 50.";
        return;
      }

      const src = DATA.getAirport(from);
      const dst = DATA.getAirport(to);
      const [dh, dm] = departureTime.split(":").map(Number);
      const [ah, am] = arrivalTime.split(":").map(Number);
      let durMins = ah * 60 + am - (dh * 60 + dm);
      if (durMins <= 0) durMins += 24 * 60;
      const durationText = `${Math.floor(durMins / 60)}h ${String(durMins % 60).padStart(2, "0")}m`;
      const airlineCode = airline
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      const cat = categories.find((c) => c.name === cabin);

      const payload = {
        id: existing ? existing.id : `adm-fl-${Date.now()}`,
        flightNumber,
        airline,
        airlineCode: airlineCode || "SB",
        aircraft,
        from: src.code,
        fromCity: src.city,
        fromAirport: src.name,
        fromTerminal: src.terminal,
        to: dst.code,
        toCity: dst.city,
        toAirport: dst.name,
        toTerminal: dst.terminal,
        date,
        departureTime,
        arrivalTime,
        durationMinutes: durMins,
        durationText,
        stops: existing ? existing.stops : 0,
        stopCity: existing ? existing.stopCity : null,
        cabin,
        price,
        baggage: cat ? cat.baggage : cabin === "Business" ? "2 x 32kg Checked + 12kg Cabin" : "1 x 23kg Checked + 7kg Cabin",
        totalRows: cabin === "Economy" ? 12 : 6,
        occupiedSeats: existing ? existing.occupiedSeats : ["1A", "2C", "3D"],
        status,
        isCustomAdmin: true
      };

      if (existing) {
        const idx = flights.findIndex((f) => f.id === existing.id);
        flights[idx] = payload;
        showToast(`Flight ${flightNumber} updated.`, "success");
      } else {
        flights.unshift(payload);
        showToast(`Flight ${flightNumber} added.`, "success");
      }

      AD.saveFlights(flights);
      closeModal();
      renderFlights();
    });
  }

  function deleteFlight(id) {
    const flights = AD.getFlights();
    const target = flights.find((f) => f.id === id);
    if (!target) return;
    if (!window.confirm(`Delete flight ${target.flightNumber} (${target.from} → ${target.to})?`)) return;
    try {
      const raw = localStorage.getItem("skyblue_deleted_flights_v1");
      const deleted = raw ? JSON.parse(raw) : [];
      const key = `${target.flightNumber}-${target.date}-${target.from}-${target.to}`;
      if (!deleted.includes(key)) {
        deleted.push(key);
        localStorage.setItem("skyblue_deleted_flights_v1", JSON.stringify(deleted));
      }
    } catch {}
    AD.saveFlights(flights.filter((f) => f.id !== id));
    showToast(`Flight ${target.flightNumber} deleted.`, "info");
    renderFlights();
  }

  // 4. BOOKING MANAGEMENT
  function renderBookings() {
    const q = ($("booking-search").value || "").trim().toLowerCase();
    const statusFilter = $("booking-status-filter").value;
    const bookings = AD.getBookings();

    const filtered = bookings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      const pax = b.passengers.map((p) => p.fullName.toLowerCase()).join(" ");
      return (
        b.pnr.toLowerCase().includes(q) ||
        pax.includes(q) ||
        b.flight.from.toLowerCase().includes(q) ||
        b.flight.to.toLowerCase().includes(q) ||
        (b.contact.email || "").toLowerCase().includes(q)
      );
    });

    $("bookings-table-body").innerHTML = filtered.length
      ? filtered
          .map((b) => {
            const paxNames = b.passengers.map((p) => p.fullName).join(", ");
            return `
              <tr>
                <td><span class="pnr-code">${escapeHtml(b.pnr)}</span></td>
                <td><strong>${escapeHtml(paxNames)}</strong><div style="font-size:0.76rem;color:#64748b">${escapeHtml(b.contact.email)}</div></td>
                <td>${escapeHtml(b.flight.flightNumber)} (${escapeHtml(b.flight.from)} &rarr; ${escapeHtml(b.flight.to)})<div style="font-size:0.76rem;color:#64748b">${escapeHtml(b.flight.cabin)}</div></td>
                <td>${formatDate(b.flight.date)}</td>
                <td>${escapeHtml(b.seats.join(", "))}</td>
                <td><strong>${formatMoney(b.fare.grandTotal)}</strong></td>
                <td>${renderStatusBadge(b.status)}</td>
                <td>
                  <div class="actions-cell">
                    <button type="button" class="btn btn-outline btn-icon manage-bk-btn" data-pnr="${escapeHtml(b.pnr)}">Manage</button>
                    ${
                      b.status !== "Cancelled"
                        ? `<button type="button" class="btn btn-danger-outline btn-icon cancel-bk-btn" data-pnr="${escapeHtml(b.pnr)}">Cancel</button>`
                        : ""
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="8" class="empty-cell">No matching bookings found.</td></tr>`;

    $("bookings-table-body").querySelectorAll(".manage-bk-btn").forEach((btn) => {
      btn.addEventListener("click", () => openBookingModal(btn.getAttribute("data-pnr")));
    });
    $("bookings-table-body").querySelectorAll(".cancel-bk-btn").forEach((btn) => {
      btn.addEventListener("click", () => quickCancelBooking(btn.getAttribute("data-pnr")));
    });
    updateSidebarBadges();
  }

  function openBookingModal(pnr) {
    const bookings = AD.getBookings();
    const b = bookings.find((item) => item.pnr === pnr);
    if (!b) return;

    const paxTable = b.passengers
      .map(
        (p) => `
      <tr>
        <td>${escapeHtml(p.title)} ${escapeHtml(p.fullName)}</td>
        <td>${escapeHtml(String(p.age))}</td>
        <td>${escapeHtml(p.idNumber)}</td>
        <td><span class="badge badge-blue">${escapeHtml(p.seat)}</span></td>
      </tr>
    `
      )
      .join("");

    openModal(
      `Booking Details — ${b.pnr}`,
      `
      <div style="background:var(--blue-50); padding:14px; border-radius:10px; margin-bottom:16px; border:1px solid var(--blue-200);">
        <div style="font-weight:700; color:var(--blue-900); font-size:1.05rem;">
          ${escapeHtml(b.flight.fromCity)} (${escapeHtml(b.flight.from)}) &rarr; ${escapeHtml(b.flight.toCity)} (${escapeHtml(b.flight.to)})
        </div>
        <div style="font-size:0.86rem; color:var(--slate-700); margin-top:4px;">
          ${escapeHtml(b.flight.airline)} ${escapeHtml(b.flight.flightNumber)} &bull; ${formatDate(b.flight.date)} (${escapeHtml(b.flight.departureTime)} - ${escapeHtml(b.flight.arrivalTime)}) &bull; ${escapeHtml(b.flight.cabin)}
        </div>
      </div>

      <table class="data-table" style="margin-bottom:18px;">
        <thead><tr><th>Passenger</th><th>Age</th><th>ID / Passport</th><th>Seat</th></tr></thead>
        <tbody>${paxTable}</tbody>
      </table>

      <form id="modal-booking-form">
        <div class="form-grid-3">
          <div class="form-group">
            <label for="bk-status">Booking Status</label>
            <select id="bk-status">
              <option value="Confirmed" ${b.status === "Confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="Pending" ${b.status === "Pending" ? "selected" : ""}>Pending</option>
              <option value="Cancelled" ${b.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
            </select>
          </div>
          <div class="form-group">
            <label for="bk-email">Contact Email</label>
            <input type="email" id="bk-email" value="${escapeHtml(b.contact.email)}" required />
          </div>
          <div class="form-group">
            <label for="bk-phone">Contact Phone</label>
            <input type="tel" id="bk-phone" value="${escapeHtml(b.contact.phone)}" required />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="bk-close-btn">Close</button>
          <button type="submit" class="btn btn-primary">Update Booking</button>
        </div>
      </form>
      `,
      true
    );

    $("bk-close-btn").addEventListener("click", closeModal);
    $("modal-booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      b.status = $("bk-status").value;
      b.contact.email = $("bk-email").value.trim();
      b.contact.phone = $("bk-phone").value.trim();
      AD.saveBookings(bookings);
      closeModal();
      showToast(`Booking ${b.pnr} updated (${b.status}).`, "success");
      renderBookings();
    });
  }

  function quickCancelBooking(pnr) {
    const bookings = AD.getBookings();
    const b = bookings.find((item) => item.pnr === pnr);
    if (!b) return;
    if (!window.confirm(`Cancel booking ${pnr}?`)) return;
    b.status = "Cancelled";
    AD.saveBookings(bookings);
    showToast(`Booking ${pnr} cancelled.`, "info");
    renderBookings();
  }

  // 5. ENQUIRIES
  function renderEnquiries() {
    const q = ($("enquiry-search").value || "").trim().toLowerCase();
    const statusFilter = $("enquiry-status-filter").value;
    const list = AD.getEnquiries();

    const filtered = list.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q)
      );
    });

    $("enquiries-table-body").innerHTML = filtered.length
      ? filtered
          .map(
            (e) => `
          <tr>
            <td><strong>${escapeHtml(e.id)}</strong></td>
            <td><strong>${escapeHtml(e.name)}</strong><div style="font-size:0.76rem;color:#64748b">${escapeHtml(e.email)}</div></td>
            <td>${escapeHtml(e.subject)}</td>
            <td>${formatDate(e.createdAt)}</td>
            <td>${renderStatusBadge(e.status)}</td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-outline btn-icon view-enq-btn" data-id="${escapeHtml(e.id)}">View &amp; Reply</button>
                <button type="button" class="btn btn-danger-outline btn-icon del-enq-btn" data-id="${escapeHtml(e.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="6" class="empty-cell">No enquiries found.</td></tr>`;

    $("enquiries-table-body").querySelectorAll(".view-enq-btn").forEach((btn) => {
      btn.addEventListener("click", () => openEnquiryModal(btn.getAttribute("data-id")));
    });
    $("enquiries-table-body").querySelectorAll(".del-enq-btn").forEach((btn) => {
      btn.addEventListener("click", () => deleteEnquiry(btn.getAttribute("data-id")));
    });
    updateSidebarBadges();
  }

  function openEnquiryModal(id = null) {
    const list = AD.getEnquiries();
    const existing = id ? list.find((e) => e.id === id) : null;

    if (existing) {
      openModal(
        `Enquiry ${existing.id}`,
        `
        <div style="background:var(--blue-50); padding:14px; border-radius:10px; margin-bottom:16px; border:1px solid var(--blue-200);">
          <div><strong>From:</strong> ${escapeHtml(existing.name)} (${escapeHtml(existing.email)})</div>
          <div style="margin-top:4px;"><strong>Subject:</strong> ${escapeHtml(existing.subject)}</div>
          <p style="margin:10px 0 0; color:var(--slate-700);">${escapeHtml(existing.message)}</p>
        </div>
        <form id="modal-enquiry-form">
          <div class="form-group">
            <label for="enq-status">Status</label>
            <select id="enq-status">
              <option value="Open" ${existing.status === "Open" ? "selected" : ""}>Open</option>
              <option value="In Progress" ${existing.status === "In Progress" ? "selected" : ""}>In Progress</option>
              <option value="Resolved" ${existing.status === "Resolved" ? "selected" : ""}>Resolved</option>
            </select>
          </div>
          <div class="form-group">
            <label for="enq-reply">Admin Response / Note</label>
            <textarea id="enq-reply" rows="3" placeholder="Write response to customer...">${escapeHtml(existing.reply || "")}</textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="enq-cancel-btn">Close</button>
            <button type="submit" class="btn btn-primary">Save Response</button>
          </div>
        </form>
        `
      );
      $("enq-cancel-btn").addEventListener("click", closeModal);
      $("modal-enquiry-form").addEventListener("submit", (e) => {
        e.preventDefault();
        existing.status = $("enq-status").value;
        existing.reply = $("enq-reply").value.trim();
        AD.saveEnquiries(list);
        closeModal();
        showToast(`Enquiry ${existing.id} updated.`, "success");
        renderEnquiries();
      });
    } else {
      openModal(
        "Log Customer Enquiry",
        `
        <form id="modal-new-enquiry-form">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="new-enq-name">Customer Name *</label>
              <input type="text" id="new-enq-name" required />
            </div>
            <div class="form-group">
              <label for="new-enq-email">Customer Email *</label>
              <input type="email" id="new-enq-email" required />
            </div>
          </div>
          <div class="form-group">
            <label for="new-enq-subject">Subject *</label>
            <input type="text" id="new-enq-subject" required />
          </div>
          <div class="form-group">
            <label for="new-enq-msg">Message *</label>
            <textarea id="new-enq-msg" rows="3" required></textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="enq-new-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Enquiry</button>
          </div>
        </form>
        `
      );
      $("enq-new-cancel").addEventListener("click", closeModal);
      $("modal-new-enquiry-form").addEventListener("submit", (e) => {
        e.preventDefault();
        list.unshift({
          id: `ENQ-${1000 + Math.floor(Math.random() * 9000)}`,
          name: $("new-enq-name").value.trim(),
          email: $("new-enq-email").value.trim(),
          subject: $("new-enq-subject").value.trim(),
          message: $("new-enq-msg").value.trim(),
          status: "Open",
          reply: "",
          createdAt: AD.getOffsetDate(0)
        });
        AD.saveEnquiries(list);
        closeModal();
        showToast("Enquiry logged.", "success");
        renderEnquiries();
      });
    }
  }

  function deleteEnquiry(id) {
    if (!window.confirm(`Delete enquiry ${id}?`)) return;
    AD.saveEnquiries(AD.getEnquiries().filter((e) => e.id !== id));
    showToast("Enquiry deleted.", "info");
    renderEnquiries();
  }

  // 6. CATEGORIES
  function renderCategories() {
    const categories = AD.getCategories();
    $("categories-grid").innerHTML = categories
      .map(
        (c) => `
      <article class="category-card">
        <div class="category-head">
          <div>
            <h3>${escapeHtml(c.name)}</h3>
            <span class="badge badge-blue">${escapeHtml(c.code)}</span>
          </div>
          ${renderStatusBadge(c.status)}
        </div>
        <div class="category-meta">
          <div><strong>Price Multiplier:</strong> ${escapeHtml(String(c.multiplier))}&times; Base Fare</div>
          <div><strong>Baggage:</strong> ${escapeHtml(c.baggage)}</div>
          <p style="margin:6px 0 0; color:#64748b;">${escapeHtml(c.description)}</p>
        </div>
        <div class="category-actions">
          <button type="button" class="btn btn-outline btn-sm edit-cat-btn" data-id="${escapeHtml(c.id)}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-sm del-cat-btn" data-id="${escapeHtml(c.id)}">Delete</button>
        </div>
      </article>
    `
      )
      .join("");

    $("categories-grid").querySelectorAll(".edit-cat-btn").forEach((btn) => {
      btn.addEventListener("click", () => openCategoryModal(btn.getAttribute("data-id")));
    });
    $("categories-grid").querySelectorAll(".del-cat-btn").forEach((btn) => {
      btn.addEventListener("click", () => deleteCategory(btn.getAttribute("data-id")));
    });
  }

  function openCategoryModal(catId = null) {
    const list = AD.getCategories();
    const existing = catId ? list.find((c) => c.id === catId) : null;

    openModal(
      existing ? `Edit ${existing.name}` : "Add Travel Class Category",
      `
      <form id="modal-cat-form">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="cat-name">Category Name *</label>
            <input type="text" id="cat-name" value="${escapeHtml(existing ? existing.name : "")}" placeholder="e.g. Premium Economy" required />
          </div>
          <div class="form-group">
            <label for="cat-code">Short Code *</label>
            <input type="text" id="cat-code" maxlength="5" value="${escapeHtml(existing ? existing.code : "")}" placeholder="PRM" required />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label for="cat-mult">Fare Multiplier *</label>
            <input type="number" id="cat-mult" step="0.05" min="0.5" max="10" value="${escapeHtml(existing ? existing.multiplier : 1.4)}" required />
          </div>
          <div class="form-group">
            <label for="cat-status">Status</label>
            <select id="cat-status">
              <option value="Active" ${(!existing || existing.status === "Active") ? "selected" : ""}>Active</option>
              <option value="Inactive" ${(existing && existing.status === "Inactive") ? "selected" : ""}>Inactive</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="cat-baggage">Baggage Allowance *</label>
          <input type="text" id="cat-baggage" value="${escapeHtml(existing ? existing.baggage : "2 x 23kg Checked + 10kg Cabin")}" required />
        </div>
        <div class="form-group">
          <label for="cat-desc">Description</label>
          <textarea id="cat-desc" rows="2">${escapeHtml(existing ? existing.description : "")}</textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cat-cancel-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? "Save Category" : "Add Category"}</button>
        </div>
      </form>
      `
    );

    $("cat-cancel-btn").addEventListener("click", closeModal);
    $("modal-cat-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        id: existing ? existing.id : `cat-${Date.now()}`,
        name: $("cat-name").value.trim(),
        code: $("cat-code").value.trim().toUpperCase(),
        multiplier: Number($("cat-mult").value),
        baggage: $("cat-baggage").value.trim(),
        description: $("cat-desc").value.trim(),
        status: $("cat-status").value
      };
      if (existing) {
        const idx = list.findIndex((c) => c.id === existing.id);
        list[idx] = payload;
        showToast("Category updated.", "success");
      } else {
        list.push(payload);
        showToast("Category added.", "success");
      }
      AD.saveCategories(list);
      closeModal();
      renderCategories();
    });
  }

  function deleteCategory(id) {
    const list = AD.getCategories();
    if (list.length <= 1) {
      showToast("At least one travel category must remain active.", "error");
      return;
    }
    if (!window.confirm("Delete this flight category?")) return;
    AD.saveCategories(list.filter((c) => c.id !== id));
    showToast("Category deleted.", "info");
    renderCategories();
  }

  // 7. WEBSITE CONTENT
  function renderContentSection() {
    const c = AD.getContent();
    $("content-hero-pill").value = c.heroPill || "";
    $("content-search-hint").value = c.searchHint || "";
    $("content-hero-title").value = c.heroTitle || "";
    $("content-hero-subtitle").value = c.heroSubtitle || "";
    $("content-hero-image").value = c.heroImageUrl || "";
    $("content-promo-banner").value = c.promoBanner || "";
    $("content-popular-title").value = c.popularTitle || "";
    $("content-popular-subtitle").value = c.popularSubtitle || "";
    $("content-footer-text").value = c.footerText || "";
    updateContentPreview();
  }

  function updateContentPreview() {
    $("preview-pill").textContent = $("content-hero-pill").value || "Direct & Connecting Global Flights";
    $("preview-title").textContent = $("content-hero-title").value || "Fly Smarter Across Major International Airports";
    $("preview-subtitle").textContent = $("content-hero-subtitle").value || "";

    const imgUrl = $("content-hero-image").value.trim();
    const box = $("content-live-preview");
    if (imgUrl) {
      box.style.backgroundImage = `url("${imgUrl}")`;
    } else {
      box.style.backgroundImage = "";
    }

    const promo = $("content-promo-banner").value.trim();
    const promoBox = $("preview-promo-box");
    if (promo) {
      promoBox.textContent = `Announcement Banner: ${promo}`;
      promoBox.classList.remove("hidden");
    } else {
      promoBox.classList.add("hidden");
    }
  }

  // 8. REPORTS
  function renderReports() {
    document.querySelectorAll("#report-tabs .tab-btn").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-report") === activeReportTab);
    });

    const bookings = AD.getBookings();
    const flights = AD.getFlights();
    const customers = AD.getCustomers();
    const confirmed = bookings.filter((b) => b.status === "Confirmed");
    const totalRev = confirmed.reduce((s, b) => s + (b.fare ? b.fare.grandTotal : 0), 0);

    const summaryEl = $("report-summary-strip");
    const wrapEl = $("report-table-wrap");

    if (activeReportTab === "bookings") {
      summaryEl.innerHTML = `
        <div class="kpi-card"><div class="kpi-top"><span>Total PNRs</span></div><div class="kpi-value">${bookings.length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Confirmed</span></div><div class="kpi-value">${confirmed.length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Pending</span></div><div class="kpi-value">${bookings.filter((b) => b.status === "Pending").length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Cancelled</span></div><div class="kpi-value">${bookings.filter((b) => b.status === "Cancelled").length}</div></div>
      `;
      wrapEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>PNR</th><th>Lead Passenger</th><th>Route</th><th>Date</th><th>Passengers</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            ${bookings
              .map(
                (b) => `
              <tr>
                <td><span class="pnr-code">${escapeHtml(b.pnr)}</span></td>
                <td>${escapeHtml(b.passengers[0] ? b.passengers[0].fullName : b.contact.email)}</td>
                <td>${escapeHtml(b.flight.from)} &rarr; ${escapeHtml(b.flight.to)}</td>
                <td>${formatDate(b.flight.date)}</td>
                <td>${b.passengers.length}</td>
                <td>${formatMoney(b.fare.grandTotal)}</td>
                <td>${renderStatusBadge(b.status)}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      `;
    } else if (activeReportTab === "flights") {
      const avgPrice = flights.length ? Math.round(flights.reduce((s, f) => s + Number(f.price), 0) / flights.length) : 0;
      summaryEl.innerHTML = `
        <div class="kpi-card"><div class="kpi-top"><span>Total Flights</span></div><div class="kpi-value">${flights.length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Scheduled</span></div><div class="kpi-value">${flights.filter((f) => f.status !== "Cancelled").length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Business/First</span></div><div class="kpi-value">${flights.filter((f) => f.cabin !== "Economy").length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Avg Ticket Fare</span></div><div class="kpi-value">${formatMoney(avgPrice)}</div></div>
      `;
      wrapEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Flight #</th><th>Airline</th><th>Route</th><th>Date</th><th>Class</th><th>Fare</th><th>Status</th></tr></thead>
          <tbody>
            ${flights
              .map(
                (f) => `
              <tr>
                <td><strong>${escapeHtml(f.flightNumber)}</strong></td>
                <td>${escapeHtml(f.airline)}</td>
                <td>${escapeHtml(f.from)} &rarr; ${escapeHtml(f.to)}</td>
                <td>${formatDate(f.date)}</td>
                <td>${escapeHtml(f.cabin)}</td>
                <td>${formatMoney(f.price)}</td>
                <td>${renderStatusBadge(f.status || "Scheduled")}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      `;
    } else if (activeReportTab === "customers") {
      summaryEl.innerHTML = `
        <div class="kpi-card"><div class="kpi-top"><span>Total Customers</span></div><div class="kpi-value">${customers.length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Active</span></div><div class="kpi-value">${customers.filter((c) => c.status !== "Suspended").length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Suspended</span></div><div class="kpi-value">${customers.filter((c) => c.status === "Suspended").length}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Repeat Buyers</span></div><div class="kpi-value">${customers.filter((c) => bookings.filter((b) => (b.userEmail || b.contact.email) === c.email).length > 0).length}</div></div>
      `;
      wrapEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Bookings Count</th><th>Total Spend</th><th>Status</th></tr></thead>
          <tbody>
            ${customers
              .map((c) => {
                const userBookings = bookings.filter((b) => (b.userEmail || b.contact.email || "").toLowerCase() === c.email.toLowerCase());
                const spend = userBookings.filter((b) => b.status === "Confirmed").reduce((s, b) => s + b.fare.grandTotal, 0);
                return `
                  <tr>
                    <td><strong>${escapeHtml(c.name)}</strong></td>
                    <td>${escapeHtml(c.email)}</td>
                    <td>${escapeHtml(c.phone || "-")}</td>
                    <td>${userBookings.length}</td>
                    <td><strong>${formatMoney(spend)}</strong></td>
                    <td>${renderStatusBadge(c.status || "Active")}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      `;
    } else {
      const taxesTotal = confirmed.reduce((s, b) => s + (b.fare ? b.fare.taxes : 0), 0);
      const seatFeesTotal = confirmed.reduce((s, b) => s + (b.fare ? b.fare.seatExtras : 0), 0);
      const baseTotal = confirmed.reduce((s, b) => s + (b.fare ? b.fare.baseTotal : 0), 0);
      summaryEl.innerHTML = `
        <div class="kpi-card"><div class="kpi-top"><span>Gross Revenue</span></div><div class="kpi-value">${formatMoney(totalRev)}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Base Fare Rev</span></div><div class="kpi-value">${formatMoney(baseTotal)}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Seat Extras</span></div><div class="kpi-value">${formatMoney(seatFeesTotal)}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Taxes Collected</span></div><div class="kpi-value">${formatMoney(taxesTotal)}</div></div>
      `;
      const byCabin = {};
      confirmed.forEach((b) => {
        const cab = b.flight.cabin || "Economy";
        if (!byCabin[cab]) byCabin[cab] = { count: 0, pax: 0, rev: 0 };
        byCabin[cab].count += 1;
        byCabin[cab].pax += b.passengers.length;
        byCabin[cab].rev += b.fare.grandTotal;
      });
      wrapEl.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Travel Class</th><th>Confirmed PNRs</th><th>Total Passengers</th><th>Total Revenue</th></tr></thead>
          <tbody>
            ${Object.entries(byCabin)
              .map(
                ([cab, stats]) => `
              <tr>
                <td><strong>${escapeHtml(cab)}</strong></td>
                <td>${stats.count}</td>
                <td>${stats.pax}</td>
                <td><strong>${formatMoney(stats.rev)}</strong></td>
              </tr>
            `
              )
              .join("") || `<tr><td colspan="4" class="empty-cell">No confirmed revenue yet.</td></tr>`}
          </tbody>
        </table>
      `;
    }
  }

  function exportActiveReportCsv() {
    const table = $("report-table-wrap").querySelector("table");
    if (!table) return;
    const rows = Array.from(table.querySelectorAll("tr")).map((tr) =>
      Array.from(tr.querySelectorAll("th, td"))
        .map((cell) => `"${cell.textContent.trim().replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `skyblue-${activeReportTab}-report.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${activeReportTab} CSV report.`, "success");
  }

  // 9. SETTINGS
  function renderSettings() {
    const admin = AD.getAdminAccount();
    $("setting-admin-name").value = admin.name || "";
    $("setting-admin-email").value = admin.email || "";
    $("setting-admin-role").value = admin.role || "";
    $("setting-admin-phone").value = admin.phone || "";
    $("password-error").textContent = "";

    const settings = AD.getSettings();
    $("setting-site-name").value = settings.siteName || "SkyBlue Airways";
    $("setting-support-email").value = settings.supportEmail || "support@skyblue.aero";
    $("setting-currency").value = settings.currencySymbol || "$";
    $("setting-tax").value = settings.taxPercent != null ? settings.taxPercent : 12;
    $("setting-legroom").value = settings.extraLegroomFee != null ? settings.extraLegroomFee : 35;
    $("setting-allow-reg").value = String(settings.allowRegistrations !== false);
  }

  function bindEvents() {
    // Sidebar navigation
    document.querySelectorAll(".sidebar-link").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.getAttribute("data-section")));
    });

    document.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.getAttribute("data-goto")));
    });

    // Mobile drawer
    $("mobile-menu-btn").addEventListener("click", () => {
      $("admin-sidebar").classList.add("open");
      $("sidebar-overlay").classList.add("open");
    });
    $("sidebar-close-btn").addEventListener("click", closeSidebarMobile);
    $("sidebar-overlay").addEventListener("click", closeSidebarMobile);

    // Logout
    $("admin-logout-btn").addEventListener("click", () => {
      AD.setAdminSession(null);
      window.location.href = "admin-login.html";
    });

    // Modal close
    $("admin-modal-close").addEventListener("click", closeModal);
    $("admin-modal").addEventListener("click", (e) => {
      if (e.target === $("admin-modal")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    // Customers filters & add
    $("customer-search").addEventListener("input", renderCustomers);
    $("customer-status-filter").addEventListener("change", renderCustomers);
    $("add-customer-btn").addEventListener("click", () => openCustomerModal(null));

    // Flights filters & add
    $("flight-search").addEventListener("input", renderFlights);
    $("flight-cabin-filter").addEventListener("change", renderFlights);
    $("add-flight-btn").addEventListener("click", () => openFlightModal(null));

    // Bookings filters
    $("booking-search").addEventListener("input", renderBookings);
    $("booking-status-filter").addEventListener("change", renderBookings);

    // Enquiries filters & add
    $("enquiry-search").addEventListener("input", renderEnquiries);
    $("enquiry-status-filter").addEventListener("change", renderEnquiries);
    $("add-enquiry-btn").addEventListener("click", () => openEnquiryModal(null));

    // Categories add
    $("add-category-btn").addEventListener("click", () => openCategoryModal(null));

    // Website Content live preview & save
    ["content-hero-pill", "content-hero-title", "content-hero-subtitle", "content-hero-image", "content-promo-banner"].forEach((id) => {
      $(id).addEventListener("input", updateContentPreview);
    });

    $("content-form").addEventListener("submit", (e) => {
      e.preventDefault();
      AD.saveContent({
        heroPill: $("content-hero-pill").value.trim(),
        searchHint: $("content-search-hint").value.trim(),
        heroTitle: $("content-hero-title").value.trim(),
        heroSubtitle: $("content-hero-subtitle").value.trim(),
        heroImageUrl: $("content-hero-image").value.trim(),
        promoBanner: $("content-promo-banner").value.trim(),
        popularTitle: $("content-popular-title").value.trim(),
        popularSubtitle: $("content-popular-subtitle").value.trim(),
        footerText: $("content-footer-text").value.trim()
      });
      showToast("Website content saved and published.", "success");
    });

    $("reset-content-btn").addEventListener("click", () => {
      AD.saveContent(AD.getDefaultContent());
      renderContentSection();
      showToast("Website content reset to defaults.", "info");
    });

    // Reports tabs & exports
    document.querySelectorAll("#report-tabs .tab-btn").forEach((tab) => {
      tab.addEventListener("click", () => {
        activeReportTab = tab.getAttribute("data-report");
        renderReports();
      });
    });
    $("export-report-csv-btn").addEventListener("click", exportActiveReportCsv);
    $("print-report-btn").addEventListener("click", () => window.print());

    // Settings forms
    $("admin-profile-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const admin = AD.getAdminAccount();
      admin.name = $("setting-admin-name").value.trim();
      admin.email = $("setting-admin-email").value.trim().toLowerCase();
      admin.role = $("setting-admin-role").value.trim();
      admin.phone = $("setting-admin-phone").value.trim();
      AD.saveAdminAccount(admin);
      AD.setAdminSession({ ...session, name: admin.name, email: admin.email, role: admin.role });
      renderAdminHeader();
      showToast("Administrator profile saved.", "success");
    });

    $("admin-password-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const curr = $("setting-curr-pass").value;
      const next = $("setting-new-pass").value;
      const conf = $("setting-confirm-pass").value;
      const err = $("password-error");
      const admin = AD.getAdminAccount();

      if (curr !== admin.password) {
        err.textContent = "Current password is incorrect.";
        return;
      }
      if (next.length < 6) {
        err.textContent = "New password must be at least 6 characters.";
        return;
      }
      if (next !== conf) {
        err.textContent = "New password and confirmation do not match.";
        return;
      }

      err.textContent = "";
      admin.password = next;
      AD.saveAdminAccount(admin);
      $("admin-password-form").reset();
      showToast("Password updated successfully.", "success");
    });

    $("website-settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      AD.saveSettings({
        siteName: $("setting-site-name").value.trim(),
        supportEmail: $("setting-support-email").value.trim(),
        currencySymbol: $("setting-currency").value.trim() || "$",
        taxPercent: Number($("setting-tax").value),
        extraLegroomFee: Number($("setting-legroom").value),
        allowRegistrations: $("setting-allow-reg").value === "true"
      });
      showToast("Website settings saved.", "success");
      if (activeSection === "dashboard") renderDashboard();
    });
  }

  function init() {
    // Seed any uninitialized localStorage collections
    AD.getAdminAccount();
    AD.getCustomers();
    AD.getBookings();
    AD.getFlights();
    AD.getEnquiries();
    AD.getCategories();
    AD.getContent();
    AD.getSettings();

    renderAdminHeader();
    updateSidebarBadges();
    bindEvents();
    renderDashboard();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
