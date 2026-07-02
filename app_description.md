## PROJECT: "Martin" — Smart Restaurant Companion for Terme Sveti Martin

Build a **working web prototype** (demo-quality, not production) of a digital solution for a thermal spa resort (Terme Sveti Martin, Croatia) that reduces food overproduction and waste in their all-inclusive buffet restaurant, without limiting guest food quantity in any way.

This is for a **live pitch presentation** to a jury (summer school case study competition). Priorities: it must look polished, feel real, and be demoable end-to-end in 3-5 minutes without needing real hardware, real APIs, or a real backend/database. Use mock/simulated data everywhere. No login/auth system needed — use simple role-switching instead.

### Core concept (do not change the logic, only implement it well)

The product has **two connected interfaces** sharing the same simulated data layer:

1. **Guest App** (mobile-first web view) — used by hotel guests
2. **Kitchen/Staff Dashboard** (desktop web view) — used by kitchen and restaurant staff

They are connected through a simulated real-time event: when a guest "taps in" at the restaurant entrance (simulated via a QR-code scan button or NFC-style tap animation, since there's no real hardware), the Kitchen Dashboard updates live with headcount and dietary breakdown.

---

## 1. GUEST APP (mobile view, phone-frame styling)

### Screen A — Onboarding / Preferences (one-time setup, done at check-in)
- Simple form: name, dietary preference (single-select: none, vegetarian, vegan, gluten-free), allergies (multi-select tags: nuts, lactose, shellfish, gluten, other), room number
- Save to local state (simulate this being tied to their room card / wristband)
- Friendly, wellness-brand tone — this resort's positioning is "The First Healthness Resort in Europe"

### Screen B — Home / "Today at the Restaurant"
- Card showing today's date and meal (breakfast/lunch/dinner — can just default to "Dinner" for demo)
- List of "Freshly prepared today" dishes with small icons/tags (vegetarian, vegan, gluten-free, local/0km badge) — mock data, 6-8 dishes
- A "Live kitchen status" mini-widget: e.g. "Fresh batch of grilled vegetables ready in 12 min" — just a fun simulated countdown, reinforces freshness without needing real data
- Button: "Pre-order tonight's special" → Screen C
- A visible, friendly note: "Buffet is always fully open and unlimited — this just helps our kitchen prepare exactly what you'll love, with less waste." (this messaging matters — make it prominent, not buried)

### Screen C — Pre-order Special Dish (Model A)
- One "chef's special" item per meal (e.g., grilled salmon) with limited nightly quantity shown as a soft indicator (e.g. "42 of 60 reserved tonight" progress bar — never says "sold out" harshly, always frames as reservation, not rationing)
- Guest can reserve one, with a time slot
- Confirmation screen with a small QR code (or badge) guest can show at the buffet

### Screen D — "My QR Code" (guest's personal entry code)
- Each guest has ONE personal QR code generated at onboarding (Screen A), tied to their profile (name, dietary preferences, room number). Display it big and clear, like a boarding pass.
- Simple caption under the code: "Show this at the restaurant entrance to check in."
- Use a QR code generation library (e.g. `qrcode.react`) — encode a simple guest ID string, doesn't need to be scannable by a real camera for the demo, just needs to look and behave like a real QR code.
- Below the QR code, a small button: **"Simulate Scan"** (labeled clearly as a demo control, e.g. small text underneath: "for demo purposes — normally scanned by staff at entrance"). Clicking it triggers the shared state update (see Data Layer below) — this is the core interactive demo moment, make it satisfying: the QR code area briefly shows a checkmark/success animation ("Checked in ✓")
- After a successful scan, show a short personalized touch: "Welcome! This is your 3rd meal with us this week — thank you for choosing local, sustainable dining." + a simple points/streak counter (light gamification, cosmetic only, no leaderboard needed for MVP)

### Design direction for Guest App
- Warm, natural, spa/wellness aesthetic — greens, sandy neutrals, soft rounded cards, generous whitespace, calming not corporate
- Should look like a premium wellness resort app, not a generic admin tool

---

## 2. KITCHEN / STAFF DASHBOARD (desktop view)

This is the operational heart of the demo — where the "why this matters" becomes visible.

### Panel 1 — Live Headcount vs. Predicted
- Big number: "Guests currently in restaurant: X" that increments live each time the Guest App's Screen D "tap in" button is used (shared state — see Data Layer)
- Next to it: "AI predicted for this meal: Y guests" (a static mock number, e.g. 180)
- A progress bar or gauge comparing actual vs. predicted, with color states (on track = green, below prediction = amber "consider slowing next batch", above = blue "consider next batch sooner")

### Panel 2 — Dietary Breakdown (updates live as guests tap in)
- Simple bar/donut chart: "Of the 24 guests currently inside: 6 vegetarian, 2 vegan, 3 gluten-free, 1 nut allergy"
- This should visibly update in real time as more guests use the "tap in" button on the guest app side

### Panel 3 — Prep Wave Recommendation (the AI layer, can be simple rule-based logic, doesn't need real ML)
- A simple recommendation card: "Next prep wave (in ~20 min): prepare for approx. 45 more guests based on current pace vs. prediction. Recommended: 12 vegetarian portions, 5 vegan, 4 gluten-free."
- This logic can just be: (predicted - actual) × historical ratio, computed live — no real ML model needed, just make the math believable and show it updating

### Panel 4 — Tonight's Special Pre-orders
- Simple table/list of pre-orders from Screen C of the guest app (name, dish, time slot, dietary flag) — updates when a guest reserves

### Panel 5 — Impact / ESG Summary (small footer widget, ties back to the resort's real sustainability story)
- A few mock KPI cards: "Est. food waste reduction this week: -18%", "Portions saved vs. last month: 340", "CO2 equivalent saved" — purely illustrative numbers for the pitch, clearly framed as projected/estimated

### Design direction for Kitchen Dashboard
- Clean, functional, high information density but not cluttered — think restaurant POS / operations dashboard, not consumer app. Dark-on-light, clear numbers, good use of color for status (not decorative)

---

## 3. DATA LAYER / SHARED STATE (this is what makes the demo feel "connected")

Since this is a prototype with no real backend:
- Use a single shared in-memory state (e.g. React Context, or a simple state store) that BOTH the Guest App view and Kitchen Dashboard view read from and write to
- Best implementation for the live pitch: a **split-screen "demo mode" layout** shown side-by-side on one screen: guest phone mockup on the left (showing the QR code + "Simulate Scan" button), Kitchen Dashboard on the right. This lets the presenter narrate the flow without switching tabs: "Guest checks in with their QR code → kitchen dashboard updates instantly." **Prefer this split-screen layout as the default view.**
- Pre-populate with realistic mock data on load so the dashboard doesn't look empty at the start (e.g. already 15 guests already checked in, predicted 180 for the meal)
- Every click of "Simulate Scan" in the Guest App panel should visibly animate a change on the Kitchen Dashboard within 1 second (headcount +1, dietary breakdown chart updates) — this live reactivity is the single most important demo moment, prioritize making this feel snappy and satisfying over any other feature

---

## 4. TECH REQUIREMENTS

- Single-page React app (functional components, hooks)
- No real backend, no database, no auth — all state in-memory (React Context or lifted state), reset on page refresh is fine
- Use Tailwind for styling
- Charts: use `recharts` for the dietary breakdown and any bar/donut visualizations
- Icons: `lucide-react`
- QR code rendering: `qrcode.react` (or similar lightweight QR generation library)
- Make it responsive enough to demo on a laptop screen (that's the primary use case — split screen: guest phone mockup + kitchen dashboard)
- Include realistic mock data (dish names, guest names) — feel free to use Croatian dish names and local flavor (e.g. "Štrukli", "Grilled Adriatic sea bass", "Zagorski complements") to tie it to the resort's real location (continental Croatia)
- Everything should work with zero configuration — no API keys, no external calls, fully self-contained and runnable immediately

## 5. DELIVERABLE

A single working prototype, split-screen demo mode as default (guest phone mockup with QR code + "Simulate Scan" button on the left, kitchen dashboard on the right), fully interactive, with mock data pre-loaded so it looks alive on first load. Prioritize the "simulate scan → live dashboard update" interaction above all other polish — that is the single moment that sells the concept to the jury.

Do not implement backend, database, real AI/ML, or real camera/hardware QR scanning — everything is simulated/mocked (the "scan" is a button click, not a real camera reading a real code), and that's intentional for this prototype stage.
