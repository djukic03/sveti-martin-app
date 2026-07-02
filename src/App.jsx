import React, { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  BellRing,
  CalendarDays,
  Check,
  ChefHat,
  Clock3,
  HeartPulse,
  Home,
  Leaf,
  QrCode,
  Salad,
  ScanLine,
  Sparkles,
  Utensils,
  WheatOff,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const predictedGuests = 180;
const specialCapacity = 60;

const dishes = [
  { name: "Zagorski strukli", tags: ["local", "vegetarian"], icon: "ST" },
  { name: "Grilled Adriatic sea bass", tags: ["gluten-free", "local"], icon: "SB" },
  { name: "Medimurje garden risotto", tags: ["vegan", "local"], icon: "MR" },
  { name: "Turkey with buckwheat mlinci", tags: ["local"], icon: "TM" },
  { name: "Roasted pumpkin cream", tags: ["vegan", "gluten-free"], icon: "RP" },
  { name: "Herb grilled vegetables", tags: ["vegetarian", "vegan"], icon: "GV" },
  { name: "Apple and walnut wellness bowl", tags: ["vegetarian", "local"], icon: "WB" },
];

const initialGuests = [
  ["Ana Kovac", "vegetarian", ["lactose"], "214"],
  ["Marko Horvat", "none", [], "118"],
  ["Lena Novak", "vegan", ["nuts"], "304"],
  ["Ivan Barisic", "gluten-free", ["gluten"], "221"],
  ["Petra Juric", "vegetarian", [], "145"],
  ["Noah Weiss", "none", ["shellfish"], "402"],
  ["Marta Cacic", "none", [], "188"],
  ["Elena Rossi", "vegan", ["lactose"], "327"],
  ["Toma Vuk", "vegetarian", [], "209"],
  ["Klara Simon", "gluten-free", ["gluten"], "271"],
  ["Adam Schmidt", "none", ["nuts"], "319"],
  ["Nika Bencic", "none", [], "116"],
  ["Sara Lakos", "vegetarian", [], "232"],
  ["Jan Meier", "none", [], "415"],
  ["Maja Tkalec", "gluten-free", ["gluten"], "156"],
].map(([name, diet, allergies, room], index) => ({
  id: `seed-${index + 1}`,
  name,
  diet,
  allergies,
  room,
  checkedAt: Date.now() - (15 - index) * 125000,
}));

const initialPreorders = [
  { id: "p1", name: "Ana Kovac", dish: "Chef's herb salmon", slot: "19:00", flag: "lactose aware" },
  { id: "p2", name: "Elena Rossi", dish: "Medimurje vegan plate", slot: "19:30", flag: "vegan" },
  { id: "p3", name: "Jan Meier", dish: "Chef's herb salmon", slot: "20:00", flag: "standard" },
  { id: "p4", name: "Klara Simon", dish: "Buckwheat stuffed peppers", slot: "19:15", flag: "gluten-free" },
];

const guestOptions = [
  { label: "None", value: "none" },
  { label: "Vegetarian", value: "vegetarian" },
  { label: "Vegan", value: "vegan" },
  { label: "Gluten-free", value: "gluten-free" },
];

const allergyOptions = ["nuts", "lactose", "shellfish", "gluten", "other"];
const palette = ["#5f8748", "#81a665", "#2f80a8", "#c56b48", "#a98859"];
const storageKey = "martin-demo-state-v4";
const guestProfileKey = "martin-local-guest-profile-v1";
const defaultGuestProfile = {
  id: "MARTIN-GUEST-OPTIONAL",
  name: "",
  room: "",
  diet: "none",
  allergies: [],
  mealStreak: 0,
  profileCompleted: false,
};

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).substring(2, 15) + "-" + Date.now().toString(36);
}

function App() {
  const [demoState, setDemoState] = useSharedDemoState();
  const [guestProfile, setGuestProfile] = useLocalGuestProfile();
  const [activeScreen, setActiveScreen] = useState("onboard");
  const [route, setRoute] = useState(getCurrentRoute);
  const [serverInfo, setServerInfo] = useState(null);

  useEffect(() => {
    const handlePopState = () => setRoute(getCurrentRoute());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    fetch("/api/server-info")
      .then((res) => (res.ok ? res.json() : Promise.reject("Not ok")))
      .then((data) => setServerInfo(data))
      .catch(() => {
        // Fallback if running purely on client
      });
  }, []);

  const navigate = (nextRoute) => {
    const path = nextRoute === "guest" ? "/guest" : nextRoute === "kitchen" ? "/kitchen" : "/";
    window.history.pushState({}, "", path);
    setRoute(nextRoute);
  };

  const scanGuest = () => {
    const scanId = generateId();
    const guest = guestForCheckIn(guestProfile, scanId);
    const checkIn = {
      id: scanId,
      name: guest.name,
      diet: guest.diet,
      allergies: guest.allergies,
      room: guest.room,
      checkedAt: Date.now(),
    };

    setGuestProfile((current) => ({ ...current, mealStreak: current.mealStreak + 1 }));
    setDemoState((current) => {
      return {
        ...current,
        checkIns: [...current.checkIns, checkIn],
        lastScanId: scanId,
      };
    });
    syncWithServer("/api/scan", { checkIn, lastScanId: scanId }).catch(() => {});
    setActiveScreen("qr");
  };

  const saveProfile = (profile) => {
    const cleanedName = profile.name.trim();
    const cleanedRoom = profile.room.trim();
    const hasProfileData = Boolean(cleanedName || cleanedRoom || profile.diet !== "none" || profile.allergies.length);
    setGuestProfile((current) => ({
      ...current,
      ...profile,
      name: cleanedName,
      room: cleanedRoom,
      diet: profile.diet || "none",
      allergies: profile.allergies ?? [],
      profileCompleted: hasProfileData,
      id: hasProfileData
        ? `MARTIN-${cleanedRoom || "NO-ROOM"}-${(cleanedName || "GUEST").toUpperCase().replace(/\s+/g, "-")}`
        : "MARTIN-GUEST-OPTIONAL",
    }));
    setActiveScreen("home");
  };

  const reserveSpecial = (slot) => {
    const order = {
      id: generateId(),
      name: guestProfile.profileCompleted && guestProfile.name ? guestProfile.name : "Guest without preferences",
      dish: guestProfile.diet === "vegan" ? "Medimurje vegan plate" : "Chef's herb salmon",
      slot,
      flag: guestProfile.diet === "none" ? "standard" : guestProfile.diet,
    };

    setDemoState((current) => {
      return {
        ...current,
        preorders: [...current.preorders, order],
      };
    });
    syncWithServer("/api/preorder", { order }).catch(() => {});
    setActiveScreen("special");
  };

  const stats = useMemo(() => makeStats(demoState.checkIns), [demoState.checkIns]);

  if (route === "guest") {
    return (
      <GuestFront
        activeScreen={activeScreen}
        setActiveScreen={setActiveScreen}
        guestProfile={guestProfile}
        saveProfile={saveProfile}
        scanGuest={scanGuest}
        lastScanId={demoState.lastScanId}
        reserveSpecial={reserveSpecial}
        preorders={demoState.preorders}
        navigate={navigate}
      />
    );
  }

  if (route === "kitchen") {
    return (
      <KitchenFront
        checkIns={demoState.checkIns}
        preorders={demoState.preorders}
        stats={stats}
        lastScanId={demoState.lastScanId}
        navigate={navigate}
      />
    );
  }

  return (
    <RoleGateway navigate={navigate} serverInfo={serverInfo} />
  );
}

function RoleGateway({ navigate, serverInfo }) {
  const localGuestUrl = typeof window !== "undefined" ? window.location.origin + "/guest" : "/guest";
  const guestUrl = serverInfo?.guestUrl || localGuestUrl;
  const showNetworkIp = serverInfo?.ip && serverInfo.ip !== "127.0.0.1";

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#e6eee0_0,#f7f5ef_38%,#eef3f5_100%)] px-5 py-8 text-ink">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-center">
        <div className="mb-8 border-b border-sage-200 pb-6">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-sage-700">Terme Sveti Martin</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-normal text-ink md:text-5xl">Martin</h1>
          <p className="mt-3 max-w-2xl text-lg text-sage-800">
            Smart Restaurant Companion prototype with separate guest and kitchen fronts.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
          {/* QR Code Presentation Box */}
          <div className="rounded-xl border border-sage-200 bg-white p-6 shadow-soft flex flex-col justify-between">
            <div>
              <span className="inline-block rounded bg-sage-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sage-800">
                Presentation Mode
              </span>
              <h2 className="mt-3 text-xl font-bold text-ink">Connect Mobile Devices</h2>
              <p className="mt-2 text-sm text-sage-700">
                Scan this QR code with your phone to access the guest onboarding app and simulate scans.
              </p>
            </div>

            <div className="my-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-sage-300 bg-sage-50/50 p-4">
              <QRCodeSVG value={guestUrl} size={180} level="M" includeMargin />
              <p className="mt-3 font-mono text-xs text-sage-800 break-all select-all font-semibold text-center">
                {guestUrl}
              </p>
              {showNetworkIp ? (
                <p className="mt-2 text-[11px] font-medium text-sage-600 text-center">
                  Make sure your phone is connected to the same local WiFi network.
                </p>
              ) : (
                <p className="mt-2 text-[11px] font-medium text-clay text-center">
                  Run server with "npm run serve" to auto-detect LAN address.
                </p>
              )}
            </div>

            <div className="rounded-lg bg-mineral-50 p-4 text-xs text-sage-700 space-y-1">
              <p className="font-semibold text-sage-800">How to demo:</p>
              <p>1. Present this page and invite the audience to scan the QR code.</p>
              <p>2. Open the <strong>Kitchen Dashboard</strong> in a separate tab or screen.</p>
              <p>3. Let guests submit preferences and scan. Watch the dashboard update live!</p>
            </div>
          </div>

          {/* Navigation Options */}
          <div className="flex flex-col justify-center gap-4">
            <button
              className="group rounded-lg border border-sage-200 bg-white p-6 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-sage-400"
              onClick={() => navigate("guest")}
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-sage-100 text-sage-700">
                <QrCode />
              </div>
              <h2 className="text-2xl font-semibold text-ink">Guest mobile front</h2>
              <p className="mt-2 text-sage-700">
                Open the guest companion app on this device to preview onboarding, pre-ordering, and check-in setup.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 font-semibold text-sage-800">
                Open guest app <ScanLine size={18} className="transition group-hover:translate-x-1" />
              </span>
            </button>

            <button
              className="group rounded-lg border border-mineral-200 bg-white p-6 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-mineral-400"
              onClick={() => navigate("kitchen")}
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-lg bg-mineral-100 text-mineral-500">
                <BarChart3 />
              </div>
              <h2 className="text-2xl font-semibold text-ink">Kitchen dashboard front</h2>
              <p className="mt-2 text-sage-700">
                Open the operational kitchen view tracking real-time guest numbers, dietary requests, and prep waves.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 font-semibold text-sage-800">
                Open dashboard <Activity size={18} className="transition group-hover:translate-x-1" />
              </span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

function GuestFront({
  activeScreen,
  setActiveScreen,
  guestProfile,
  saveProfile,
  scanGuest,
  lastScanId,
  reserveSpecial,
  preorders,
  navigate,
}) {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#e6eee0_0,#f7f5ef_48%,#eef3f5_100%)] px-4 py-5 text-ink">
      <header className="mx-auto mb-4 flex max-w-[430px] items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sage-700">Guest front</p>
          <h1 className="text-xl font-semibold text-ink">Martin mobile app</h1>
        </div>
        <button
          className="rounded-md border border-sage-200 bg-white px-3 py-2 text-sm font-semibold text-sage-800 shadow-sm"
          onClick={() => navigate("kitchen")}
        >
          Kitchen
        </button>
      </header>
      <section className="mx-auto flex max-w-[430px] justify-center">
        <GuestPhone
          activeScreen={activeScreen}
          setActiveScreen={setActiveScreen}
          guestProfile={guestProfile}
          saveProfile={saveProfile}
          scanGuest={scanGuest}
          lastScanId={lastScanId}
          reserveSpecial={reserveSpecial}
          preorders={preorders}
        />
      </section>
    </main>
  );
}

function KitchenFront({ checkIns, preorders, stats, lastScanId, navigate }) {
  return (
    <main className="min-h-screen bg-[#eef3f5] px-4 py-5 text-ink lg:px-6">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-sage-700">Kitchen front</p>
            <h1 className="text-2xl font-semibold text-ink md:text-3xl">Restaurant operations dashboard</h1>
          </div>
          <button
            className="w-fit rounded-md border border-sage-200 bg-white px-3 py-2 text-sm font-semibold text-sage-800 shadow-sm"
            onClick={() => navigate("guest")}
          >
            Guest app
          </button>
        </header>
        <KitchenDashboard checkIns={checkIns} preorders={preorders} stats={stats} lastScanId={lastScanId} />
      </div>
    </main>
  );
}

function GuestPhone({
  activeScreen,
  setActiveScreen,
  guestProfile,
  saveProfile,
  scanGuest,
  lastScanId,
  reserveSpecial,
  preorders,
}) {
  const screen = {
    onboard: (
      <OnboardingScreen
        guestProfile={guestProfile}
        onSave={saveProfile}
        onSkip={() => {
          saveProfile({ name: "", room: "", diet: "none", allergies: [] });
          setActiveScreen("home");
        }}
      />
    ),
    home: <HomeScreen onSpecial={() => setActiveScreen("special")} />,
    special: (
      <SpecialScreen
        guestProfile={guestProfile}
        reservedCount={preorders.length + 38}
        onReserve={reserveSpecial}
      />
    ),
    qr: <QrScreen guestProfile={guestProfile} scanGuest={scanGuest} lastScanId={lastScanId} />,
  }[activeScreen];

  return (
    <div className="h-[min(780px,calc(100vh-116px))] min-h-[650px] w-full max-w-[380px] rounded-[34px] border-[10px] border-[#1b241f] bg-[#1b241f] shadow-phone">
      <div className="relative h-full overflow-hidden rounded-[24px] bg-mineral-50">
        <div className="absolute left-1/2 top-2 z-20 h-6 w-28 -translate-x-1/2 rounded-full bg-[#1b241f]" />
        <div className="flex h-full flex-col">
          <PhoneHeader />
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">{screen}</div>
          <PhoneNav activeScreen={activeScreen} setActiveScreen={setActiveScreen} />
        </div>
      </div>
    </div>
  );
}

function PhoneHeader() {
  return (
    <div className="bg-sage-700 px-5 pb-4 pt-11 text-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-sage-100">Terme Sveti Martin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-normal">Martin</h1>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
          <HeartPulse size={22} />
        </div>
      </div>
    </div>
  );
}

function PhoneNav({ activeScreen, setActiveScreen }) {
  const items = [
    ["onboard", Home, "Setup"],
    ["home", Utensils, "Today"],
    ["special", ChefHat, "Special"],
    ["qr", QrCode, "QR"],
  ];

  return (
    <nav className="grid grid-cols-4 border-t border-mineral-200 bg-white px-2 py-2">
      {items.map(([id, Icon, label]) => (
        <button
          key={id}
          className={`flex flex-col items-center gap-1 rounded-md px-2 py-2 text-[11px] font-semibold transition ${
            activeScreen === id ? "bg-sage-100 text-sage-800" : "text-sage-700"
          }`}
          onClick={() => setActiveScreen(id)}
          title={label}
        >
          <Icon size={18} />
          {label}
        </button>
      ))}
    </nav>
  );
}

function OnboardingScreen({ guestProfile, onSave, onSkip }) {
  const [form, setForm] = useState({
    name: guestProfile.name,
    room: guestProfile.room,
    diet: guestProfile.diet,
    allergies: guestProfile.allergies,
  });

  const toggleAllergy = (allergy) => {
    setForm((current) => ({
      ...current,
      allergies: current.allergies.includes(allergy)
        ? current.allergies.filter((item) => item !== allergy)
        : [...current.allergies, allergy],
    }));
  };

  return (
    <div className="space-y-4">
      <SectionIntro
        eyebrow="Check-in setup"
        title="Personalize your wellness dining"
        copy="Optional. Add preferences if you want a more personal dining experience, or continue without them."
      />
      <div className="space-y-3 rounded-lg bg-white p-4 shadow-soft">
        <label className="block text-sm font-semibold text-sage-900">
          Name <span className="font-normal text-sage-600">(optional)</span>
          <input
            className="mt-1 w-full rounded-md border border-mineral-200 bg-mineral-50 px-3 py-2 outline-none focus:border-sage-500"
            placeholder="Guest name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </label>
        <label className="block text-sm font-semibold text-sage-900">
          Room number <span className="font-normal text-sage-600">(optional)</span>
          <input
            className="mt-1 w-full rounded-md border border-mineral-200 bg-mineral-50 px-3 py-2 outline-none focus:border-sage-500"
            placeholder="e.g. 302"
            value={form.room}
            onChange={(event) => setForm({ ...form, room: event.target.value })}
          />
        </label>
        <div>
          <p className="mb-2 text-sm font-semibold text-sage-900">Dietary preference</p>
          <div className="grid grid-cols-2 gap-2">
            {guestOptions.map((option) => (
              <button
                key={option.value}
                className={`rounded-md border px-3 py-2 text-sm font-semibold ${
                  form.diet === option.value
                    ? "border-sage-600 bg-sage-100 text-sage-800"
                    : "border-mineral-200 bg-white text-sage-700"
                }`}
                onClick={() => setForm({ ...form, diet: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-sage-900">Allergies</p>
          <div className="flex flex-wrap gap-2">
            {allergyOptions.map((allergy) => (
              <button
                key={allergy}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold uppercase ${
                  form.allergies.includes(allergy)
                    ? "border-clay bg-clay/10 text-clay"
                    : "border-mineral-200 bg-white text-sage-700"
                }`}
                onClick={() => toggleAllergy(allergy)}
              >
                {allergy}
              </button>
            ))}
          </div>
        </div>
        <button
          className="flex w-full items-center justify-center gap-2 rounded-md bg-sage-700 px-4 py-3 font-semibold text-white"
          onClick={() => onSave(form)}
        >
          <BadgeCheck size={18} />
          Continue
        </button>
        <button
          className="flex w-full items-center justify-center gap-2 rounded-md border border-sage-200 bg-white px-4 py-3 font-semibold text-sage-800"
          onClick={onSkip}
        >
          <ScanLine size={18} />
          Skip preferences for now
        </button>
        <p className="text-center text-xs leading-relaxed text-sage-700">
          If skipped, the kitchen receives only one anonymous guest with no dietary preference or allergy flags.
        </p>
      </div>
    </div>
  );
}

function HomeScreen({ onSpecial }) {
  const [minutes, setMinutes] = useState(12);

  useEffect(() => {
    const timer = setInterval(() => setMinutes((value) => (value <= 1 ? 12 : value - 1)), 3500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg bg-white shadow-soft">
        <div className="h-28 bg-[linear-gradient(135deg,#496b37,#81a665_55%,#d6c7ac)] p-4 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CalendarDays size={17} />
            July 2, 2026
          </div>
          <h2 className="mt-4 text-2xl font-semibold">Dinner at Le Batat</h2>
        </div>
        <div className="p-4">
          <div className="flex items-start gap-3 rounded-md bg-sage-50 p-3">
            <BellRing className="mt-0.5 text-sage-700" size={20} />
            <div>
              <p className="font-semibold text-sage-900">Live kitchen status</p>
              <p className="text-sm text-sage-700">Fresh batch of grilled vegetables ready in {minutes} min.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-white p-4 shadow-soft">
        <h3 className="mb-3 font-semibold text-sage-900">Freshly prepared today</h3>
        <div className="space-y-2">
          {dishes.map((dish) => (
            <div key={dish.name} className="flex items-center gap-3 rounded-md bg-mineral-50 p-2">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-sage-200 text-sm font-bold text-sage-800">
                {dish.icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-sage-900">{dish.name}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {dish.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-sage-700">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-sage-200 bg-sage-50 p-4">
        <p className="text-sm font-semibold leading-relaxed text-sage-900">
          Buffet is always fully open and unlimited. This helps our kitchen prepare exactly what you'll love,
          with less waste.
        </p>
      </div>

      <button
        className="flex w-full items-center justify-center gap-2 rounded-md bg-clay px-4 py-3 font-semibold text-white"
        onClick={onSpecial}
      >
        <ChefHat size={18} />
        Pre-order tonight's special
      </button>
    </div>
  );
}

function SpecialScreen({ guestProfile, reservedCount, onReserve }) {
  const [slot, setSlot] = useState("19:30");
  const [confirmed, setConfirmed] = useState(false);
  const reserved = Math.min(reservedCount, specialCapacity);

  const handleReserve = () => {
    onReserve(slot);
    setConfirmed(true);
  };

  return (
    <div className="space-y-4">
      <SectionIntro
        eyebrow="Tonight's special"
        title={guestProfile.diet === "vegan" ? "Medimurje vegan plate" : "Chef's herb salmon"}
        copy="A gentle reservation signal for the kitchen. Your buffet choices stay unlimited."
      />
      <div className="rounded-lg bg-white p-4 shadow-soft">
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#a7c38e,#f4d3a3)] text-lg font-bold text-sage-900">
            CS
          </div>
          <div>
            <p className="font-semibold text-sage-900">{reserved} of {specialCapacity} softly reserved tonight</p>
            <p className="text-sm text-sage-700">Prepared in small fresh waves.</p>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-mineral-100">
          <div
            className="h-full rounded-full bg-sage-600 transition-all"
            style={{ width: `${(reserved / specialCapacity) * 100}%` }}
          />
        </div>
        <label className="mt-4 block text-sm font-semibold text-sage-900">
          Preferred time
          <select
            className="mt-1 w-full rounded-md border border-mineral-200 bg-mineral-50 px-3 py-2 outline-none focus:border-sage-500"
            value={slot}
            onChange={(event) => setSlot(event.target.value)}
          >
            <option>18:30</option>
            <option>19:00</option>
            <option>19:30</option>
            <option>20:00</option>
            <option>20:30</option>
          </select>
        </label>
        <button
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-sage-700 px-4 py-3 font-semibold text-white"
          onClick={handleReserve}
        >
          <Check size={18} />
          Reserve one portion
        </button>
      </div>

      {confirmed && (
        <div className="rounded-lg border border-sage-200 bg-white p-4 text-center shadow-soft">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sage-100 text-sage-700">
            <BadgeCheck size={24} />
          </div>
          <p className="font-semibold text-sage-900">Reserved for {slot}</p>
          <div className="mx-auto mt-3 w-fit rounded-md bg-white p-2 shadow-sm">
            <QRCodeSVG value={`SPECIAL-${guestProfile.id}-${slot}`} size={116} />
          </div>
        </div>
      )}
    </div>
  );
}

function QrScreen({ guestProfile, scanGuest, lastScanId }) {
  const [success, setSuccess] = useState(false);
  const hasProfile = guestProfile.profileCompleted;
  const displayName = hasProfile && guestProfile.name ? guestProfile.name : "Guest without saved preferences";
  const displayRoom = hasProfile && guestProfile.room ? `Room ${guestProfile.room}` : "No room linked";

  useEffect(() => {
    if (!lastScanId) return;
    setSuccess(true);
    const timer = setTimeout(() => setSuccess(false), 1800);
    return () => clearTimeout(timer);
  }, [lastScanId]);

  return (
    <div className="space-y-4">
      <SectionIntro
        eyebrow="Personal entry code"
        title="My QR Code"
        copy="Show this at the restaurant entrance to check in."
      />
      <div className={`rounded-lg bg-white p-4 text-center shadow-soft ${success ? "scan-success" : ""}`}>
        <div className="rounded-lg border border-dashed border-sage-300 bg-mineral-50 p-4">
          <QRCodeSVG value={guestProfile.id} size={214} level="M" includeMargin />
        </div>
        <div className="mt-4 text-left">
          <p className="text-lg font-semibold text-sage-900">{displayName}</p>
          <p className="text-sm text-sage-700">{displayRoom} | {labelDiet(guestProfile.diet)}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-mineral-500">{guestProfile.id}</p>
          {!hasProfile && (
            <p className="mt-2 rounded-md bg-mineral-50 px-3 py-2 text-sm font-semibold text-sage-800">
              You can scan without setup. Kitchen will count this as 1 guest with no preferences or allergy flags.
            </p>
          )}
        </div>
        {success && (
          <div className="mt-4 rounded-md bg-sage-100 px-3 py-3 text-left text-sage-900">
            <p className="flex items-center gap-2 font-semibold">
              <Check size={18} />
              Checked in
            </p>
            <p className="mt-1 text-sm">
              {hasProfile
                ? `Welcome! This is your ${ordinal(guestProfile.mealStreak)} meal with us this week. Thank you for choosing local, sustainable dining.`
                : "Welcome! Checked in as an anonymous guest with no dietary preference or allergy flags."}
            </p>
          </div>
        )}
      </div>
      <div>
        <button
          className="flex w-full items-center justify-center gap-2 rounded-md bg-sage-700 px-4 py-3 font-semibold text-white"
          onClick={scanGuest}
        >
          <ScanLine size={18} />
          Simulate Scan
        </button>
        <p className="mt-2 text-center text-xs text-sage-700">
          Demo control. Normally scanned by staff at the entrance.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <MiniMetric icon={Leaf} value={`${guestProfile.mealStreak}`} label="meal streak" />
        <MiniMetric icon={Sparkles} value="120" label="wellness points" />
      </div>
    </div>
  );
}

function KitchenDashboard({ checkIns, preorders, stats, lastScanId }) {
  const actual = checkIns.length;
  const predictedProgress = Math.min((actual / predictedGuests) * 100, 115);
  const recommendation = makeRecommendation(actual, stats);
  const latestGuest = checkIns[checkIns.length - 1];
  const status = actual < predictedGuests * 0.35
    ? { label: "Consider slowing next batch", color: "bg-amber-500", tone: "text-amber-700" }
    : actual > predictedGuests * 0.9
      ? { label: "Consider next batch sooner", color: "bg-sky-500", tone: "text-sky-700" }
      : { label: "On track for service", color: "bg-sage-600", tone: "text-sage-700" };

  return (
    <section className="min-h-0 overflow-y-auto rounded-xl bg-white/82 p-4 shadow-soft backdrop-blur lg:p-5">
      <header className="mb-5 flex flex-col gap-3 border-b border-mineral-200 pb-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-sage-700">Kitchen dashboard</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-normal text-ink">Dinner service live control</h2>
        </div>
        <div className="flex items-center gap-2 rounded-md bg-sage-50 px-3 py-2 text-sm font-semibold text-sage-800">
          <Activity size={18} />
          Synced demo mode
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <DashboardCard className={lastScanId ? "dashboard-flash" : ""}>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-sage-700">Guests currently in restaurant</p>
              <div className="mt-2 flex items-end gap-3">
                <span className="text-7xl font-semibold leading-none text-ink">{actual}</span>
                <span className="mb-2 text-sm font-semibold text-sage-700">live headcount</span>
              </div>
            </div>
            <div className="rounded-lg bg-mineral-50 p-4 md:w-56">
              <p className="text-sm font-semibold text-mineral-500">AI predicted for this meal</p>
              <p className="mt-1 text-4xl font-semibold text-ink">{predictedGuests}</p>
              <p className={`mt-2 text-sm font-semibold ${status.tone}`}>{status.label}</p>
            </div>
          </div>
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-sm font-semibold text-sage-800">
              <span>Actual vs predicted</span>
              <span>{Math.round((actual / predictedGuests) * 100)}%</span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-mineral-100">
              <div
                className={`h-full rounded-full ${status.color} transition-all duration-500`}
                style={{ width: `${Math.min(predictedProgress, 100)}%` }}
              />
            </div>
          </div>
          <p className="mt-4 text-sm text-sage-700">
            Latest tap-in: <span className="font-semibold text-sage-900">{latestGuest.name}</span>, room {latestGuest.room}
          </p>
        </DashboardCard>

        <DashboardCard>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-sage-700">Dietary breakdown</p>
              <h3 className="text-xl font-semibold text-ink">Of {actual} guests currently inside</h3>
            </div>
            <BarChart3 className="text-sage-700" />
          </div>
          <div className="grid h-[250px] grid-cols-[0.88fr_1.12fr] gap-3">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.dietChart} dataKey="value" innerRadius={48} outerRadius={80} paddingAngle={4}>
                  {stats.dietChart.map((entry, index) => (
                    <Cell key={entry.name} fill={palette[index % palette.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.dietChart} layout="vertical" margin={{ left: 10, right: 8, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="short" width={72} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} fill="#5f8748" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {stats.allergyRows.map((row) => (
              <div key={row.name} className="rounded-md bg-mineral-50 px-3 py-2">
                <span className="font-semibold text-ink">{row.value}</span> {row.name}
              </div>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-sage-100 text-sage-700">
              <ChefHat />
            </div>
            <div>
              <p className="text-sm font-semibold text-sage-700">Prep wave recommendation</p>
              <h3 className="text-xl font-semibold text-ink">Next wave in ~20 min</h3>
            </div>
          </div>
          <p className="text-2xl font-semibold leading-tight text-ink">
            Prepare for approx. {recommendation.total} more guests based on current pace vs prediction.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <PrepTile icon={Salad} label="Vegetarian" value={recommendation.vegetarian} />
            <PrepTile icon={Leaf} label="Vegan" value={recommendation.vegan} />
            <PrepTile icon={WheatOff} label="Gluten-free" value={recommendation.glutenFree} />
          </div>
          <div className="mt-4 rounded-md bg-sage-50 p-3 text-sm font-semibold text-sage-900">
            Rule-based demo logic: remaining forecast multiplied by today's live dietary ratio.
          </div>
        </DashboardCard>

        <DashboardCard>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-sage-700">Tonight's special pre-orders</p>
              <h3 className="text-xl font-semibold text-ink">{preorders.length + 38} soft reservations</h3>
            </div>
            <Clock3 className="text-sage-700" />
          </div>
          <div className="max-h-[310px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white text-xs uppercase tracking-[0.12em] text-mineral-500">
                <tr>
                  <th className="pb-2">Guest</th>
                  <th className="pb-2">Dish</th>
                  <th className="pb-2">Slot</th>
                  <th className="pb-2">Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mineral-100">
                {[...preorders].reverse().map((order) => (
                  <tr key={order.id}>
                    <td className="py-3 font-semibold text-ink">{order.name}</td>
                    <td className="py-3 text-sage-800">{order.dish}</td>
                    <td className="py-3 text-sage-800">{order.slot}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-sage-100 px-2 py-1 text-xs font-bold text-sage-800">
                        {order.flag}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <ImpactCard value="-18%" label="Projected food waste reduction this week" />
        <ImpactCard value="340" label="Portions saved vs last month" />
        <ImpactCard value="128 kg" label="Projected CO2 equivalent saved" />
      </div>
    </section>
  );
}

function DashboardCard({ children, className = "" }) {
  return (
    <article className={`rounded-lg border border-mineral-100 bg-white p-4 shadow-sm transition-colors lg:p-5 ${className}`}>
      {children}
    </article>
  );
}

function SectionIntro({ eyebrow, title, copy }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-sage-700">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-normal text-sage-950">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-sage-700">{copy}</p>
    </div>
  );
}

function MiniMetric({ icon: Icon, value, label }) {
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm">
      <Icon className="text-sage-700" size={18} />
      <p className="mt-2 text-2xl font-semibold text-sage-900">{value}</p>
      <p className="text-xs font-semibold uppercase text-sage-700">{label}</p>
    </div>
  );
}

function PrepTile({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg bg-mineral-50 p-3">
      <Icon className="text-sage-700" size={20} />
      <p className="mt-2 text-2xl font-semibold text-ink">{value}</p>
      <p className="text-sm font-semibold text-sage-700">{label}</p>
    </div>
  );
}

function ImpactCard({ value, label }) {
  return (
    <div className="rounded-lg border border-sage-100 bg-sage-50 p-4">
      <p className="text-3xl font-semibold text-sage-900">{value}</p>
      <p className="mt-1 text-sm font-semibold text-sage-700">{label}</p>
    </div>
  );
}

function useSharedDemoState() {
  const [state, setState] = useState(readStoredDemoState);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/state")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("No realtime API"))))
      .then((serverState) => {
        if (!cancelled) setState((current) => mergeRestaurantState(current, serverState));
      })
      .catch(() => {});

    if (typeof EventSource === "undefined") {
      return () => {
        cancelled = true;
      };
    }

    const events = new EventSource("/api/events");
    events.onmessage = (event) => {
      const serverState = parseServerState(event.data);
      if (serverState) {
        setState((current) => mergeRestaurantState(current, serverState));
      }
    };

    events.onerror = () => {
      events.close();
    };

    return () => {
      cancelled = true;
      events.close();
    };
  }, []);

  useEffect(() => {
    const serialized = JSON.stringify(state);
    try {
      if (localStorage.getItem(storageKey) !== serialized) {
        localStorage.setItem(storageKey, serialized);
      }
    } catch {
      // Demo still works in one tab if storage is unavailable.
    }
  }, [state]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== storageKey || !event.newValue) return;
      setState((current) => {
        if (JSON.stringify(current) === event.newValue) return current;
        return parseStoredDemoState(event.newValue) ?? current;
      });
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return [state, setState];
}

function readStoredDemoState() {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? parseStoredDemoState(stored) ?? createInitialDemoState() : createInitialDemoState();
  } catch {
    return createInitialDemoState();
  }
}

function parseStoredDemoState(serialized) {
  try {
    const parsed = JSON.parse(serialized);
    return mergeRestaurantState(createInitialDemoState(), parsed);
  } catch {
    return null;
  }
}

function createInitialDemoState() {
  return {
    checkIns: initialGuests,
    preorders: initialPreorders,
    lastScanId: null,
  };
}

function useLocalGuestProfile() {
  const [profile, setProfile] = useState(() => {
    try {
      const stored = localStorage.getItem(guestProfileKey);
      return stored ? { ...defaultGuestProfile, ...JSON.parse(stored) } : defaultGuestProfile;
    } catch {
      return defaultGuestProfile;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(guestProfileKey, JSON.stringify(profile));
    } catch {
      // Guest setup remains usable for this session if storage is blocked.
    }
  }, [profile]);

  return [profile, setProfile];
}

function mergeRestaurantState(current, incoming) {
  return {
    ...current,
    checkIns: Array.isArray(incoming.checkIns) ? incoming.checkIns : current.checkIns,
    preorders: Array.isArray(incoming.preorders) ? incoming.preorders : current.preorders,
    lastScanId: incoming.lastScanId ?? current.lastScanId ?? null,
  };
}

function parseServerState(serialized) {
  try {
    return mergeRestaurantState(createInitialDemoState(), JSON.parse(serialized));
  } catch {
    return null;
  }
}

async function syncWithServer(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Server sync failed: ${response.status}`);
  }

  return response.json();
}

function guestForCheckIn(profile, scanId) {
  if (!profile.profileCompleted) {
    return {
      id: scanId,
      name: "Guest without preferences",
      diet: "none",
      allergies: [],
      room: "-",
    };
  }

  return {
    id: profile.id,
    name: profile.name || "Guest without preferences",
    diet: profile.diet || "none",
    allergies: profile.allergies ?? [],
    room: profile.room || "-",
  };
}

function getCurrentRoute() {
  if (window.location.pathname.startsWith("/guest")) return "guest";
  if (window.location.pathname.startsWith("/kitchen")) return "kitchen";
  return "home";
}

function makeStats(checkIns) {
  const dietCounts = {
    none: 0,
    vegetarian: 0,
    vegan: 0,
    "gluten-free": 0,
  };
  const allergyCounts = {
    nuts: 0,
    lactose: 0,
    shellfish: 0,
    gluten: 0,
  };

  checkIns.forEach((guest) => {
    dietCounts[guest.diet] += 1;
    guest.allergies.forEach((allergy) => {
      if (allergyCounts[allergy] !== undefined) allergyCounts[allergy] += 1;
    });
  });

  return {
    dietCounts,
    dietChart: [
      { name: "No preference", short: "None", value: dietCounts.none },
      { name: "Vegetarian", short: "Veg", value: dietCounts.vegetarian },
      { name: "Vegan", short: "Vegan", value: dietCounts.vegan },
      { name: "Gluten-free", short: "GF", value: dietCounts["gluten-free"] },
    ],
    allergyRows: Object.entries(allergyCounts).map(([name, value]) => ({ name, value })),
  };
}

function makeRecommendation(actual, stats) {
  const remaining = Math.max(predictedGuests - actual, 0);
  const total = Math.max(18, Math.round(remaining * 0.27));
  const denominator = Math.max(actual, 1);

  return {
    total,
    vegetarian: Math.max(3, Math.round(total * (stats.dietCounts.vegetarian / denominator))),
    vegan: Math.max(2, Math.round(total * (stats.dietCounts.vegan / denominator))),
    glutenFree: Math.max(2, Math.round(total * (stats.dietCounts["gluten-free"] / denominator))),
  };
}

function labelDiet(diet) {
  if (diet === "none") return "No dietary preference";
  return diet
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("-");
}

function ordinal(number) {
  const suffixes = ["th", "st", "nd", "rd"];
  const value = number % 100;
  return `${number}${suffixes[(value - 20) % 10] || suffixes[value] || suffixes[0]}`;
}

export default App;
