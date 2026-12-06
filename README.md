# SkyBlue Airways — Airport Ticket Booking Website & Admin Panel

A modern, responsive Airport Ticket Booking Portal and integrated Admin Operations Panel built purely with **HTML, CSS, and JavaScript** using `localStorage` for client-side persistence.

## Features

### Customer Booking Portal (`index.html`)
- **Flight Search & Discovery**: Search by origin, destination, departure date, cabin class (`All`, `Economy`, `Business`, `First Class`), and passenger count, plus clickable popular routes.
- **Flight Filtering & Sorting**: Filter by stops, cabin class, and maximum fare; sort by price, departure time, or duration.
- **Interactive Seat Map**: Select window, aisle, or extra-legroom seats with real-time fare calculation and booking-persisted seat occupancy.
- **Passenger Details & PNR Confirmation**: Dynamic per-passenger forms, validation, profile auto-fill, instant 6-character PNR generation, and printable/downloadable HTML e-tickets.
- **My Bookings**: Search reservations by PNR, route, or passenger name; view, print, download, or cancel bookings.
- **About Us & Contact Us**: Company overview, fleet showcase, social links, and an interactive Contact Enquiry form connected to the Admin Panel.
- **Customer Authentication**: Sign In & Registration modal (`alex@skyblue.aero` / `demo123`).

### Admin Operations Panel (`admin-login.html` & `admin.html`)
- **Separate Admin Login & Logout**: Demo credentials `admin@skyblue.aero` / `admin123`.
- **Dashboard**: KPI statistics (customers, flights, bookings, confirmed PNRs, revenue), route revenue bar chart, and booking status SVG donut chart.
- **Customer Management**: View, search, filter, add, edit, suspend/activate, and delete customers.
- **Flight Management**: Add, edit, filter, and delete scheduled flights (synced with customer flight search).
- **Booking Management**: Inspect PNR manifests, update status/contact info, and cancel bookings.
- **Enquiries**: View customer messages from the Contact Us page, update status, and save admin responses.
- **Categories & Website Content**: Configure travel classes, multipliers, homepage hero text, banners, and images.
- **Reports & Settings**: Tabbed Booking/Flight/Customer/Revenue reports with CSV export & print, plus admin profile, password, and portal settings.

## Running Locally

Using Node / `npm`:
```bash
npm run check
npm start
```

Or using Python:
```bash
python -m http.server 3000
```

Then open:
- Customer Website: `http://localhost:3000/index.html`
- Admin Portal: `http://localhost:3000/admin-login.html`

## Deploying to GitHub & Vercel

### Push to GitHub
```bash
git add .
git commit -m "Upgrade SkyBlue Airways booking website and admin panel"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Deploy on Vercel
1. Import the GitHub repository in the Vercel dashboard (Framework Preset: **Other** / static).
2. Leave Build Command empty and Output Directory as `.` (root).
3. Click **Deploy** — `vercel.json` serves `index.html`, `admin-login.html`, `admin.html`, and `assets/` directly.
