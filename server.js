import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const distDir = resolve(__dirname, "dist");
const port = process.env.PORT || 3000;
const host = "0.0.0.0";

function getLocalIp() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return "127.0.0.1";
}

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

let state = createInitialState();
const clients = new Set();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

function cors(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname !== "/api/events" && !url.pathname.startsWith("/assets/")) {
    console.log(`  [HTTP] ${request.method} ${url.pathname}`);
  }
  cors(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === "/api/server-info" && request.method === "GET") {
    const ip = getLocalIp();
    const renderUrl = process.env.RENDER_EXTERNAL_URL;
    let base = renderUrl;

    if (!base) {
      base = `http://${ip}:${port}`;
    }

    return sendJson(response, {
      ip,
      port: Number(port),
      url: base,
      guestUrl: `${base}/guest`,
      kitchenUrl: `${base}/kitchen`,
    });
  }

  if (url.pathname === "/api/state" && request.method === "GET") {
    return sendJson(response, state);
  }

  if (url.pathname === "/api/events" && request.method === "GET") {
    return handleEvents(request, response);
  }

  if (url.pathname === "/api/scan" && request.method === "POST") {
    const body = await readJson(request);
    const checkIn = sanitizeCheckIn(body.checkIn);
    state = {
      ...state,
      checkIns: [...state.checkIns, checkIn],
      lastScanId: body.lastScanId || checkIn.id,
    };
    broadcast();
    return sendJson(response, state);
  }

  if (url.pathname === "/api/preorder" && request.method === "POST") {
    const body = await readJson(request);
    const order = sanitizeOrder(body.order);
    state = {
      ...state,
      preorders: [...state.preorders, order],
    };
    broadcast();
    return sendJson(response, state);
  }

  if (url.pathname === "/api/reset" && request.method === "POST") {
    state = createInitialState();
    broadcast();
    return sendJson(response, state);
  }

  return serveStatic(url.pathname, response);
});

server.listen(port, host, () => {
  const ip = getLocalIp();
  console.log();
  console.log("  \x1b[1;32m✓ Martin demo server ready\x1b[0m");
  console.log();
  console.log(`  Local:     http://localhost:${port}/`);
  console.log(`  Network:   http://${ip}:${port}/`);
  console.log();
  console.log(`  \x1b[36mGuest app:   http://${ip}:${port}/guest\x1b[0m`);
  console.log(`  \x1b[33mKitchen:     http://${ip}:${port}/kitchen\x1b[0m`);
  console.log();
});

function createInitialState() {
  return {
    checkIns: initialGuests,
    preorders: initialPreorders,
    lastScanId: null,
  };
}

function handleEvents(request, response) {
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.write(`data: ${JSON.stringify(state)}\n\n`);
  clients.add(response);

  request.on("close", () => {
    clients.delete(response);
  });
}

function broadcast() {
  const message = `data: ${JSON.stringify(state)}\n\n`;
  clients.forEach((client) => client.write(message));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (!chunks.length) return {};

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

function sanitizeCheckIn(checkIn = {}) {
  const id = typeof checkIn.id === "string" && checkIn.id ? checkIn.id : randomUUID();
  const allergies = Array.isArray(checkIn.allergies) ? checkIn.allergies.filter((item) => typeof item === "string") : [];

  return {
    id,
    name: safeText(checkIn.name, "Guest without preferences"),
    diet: safeDiet(checkIn.diet),
    allergies,
    room: safeText(checkIn.room, "-"),
    checkedAt: Number.isFinite(checkIn.checkedAt) ? checkIn.checkedAt : Date.now(),
  };
}

function sanitizeOrder(order = {}) {
  return {
    id: typeof order.id === "string" && order.id ? order.id : randomUUID(),
    name: safeText(order.name, "Guest without preferences"),
    dish: safeText(order.dish, "Chef's herb salmon"),
    slot: safeText(order.slot, "19:30"),
    flag: safeText(order.flag, "standard"),
  };
}

function safeText(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : fallback;
}

function safeDiet(value) {
  return ["none", "vegetarian", "vegan", "gluten-free"].includes(value) ? value : "none";
}

async function serveStatic(pathname, response) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = resolve(join(distDir, requestedPath));
  const indexPath = join(distDir, "index.html");

  if (!filePath.startsWith(distDir)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  if (existsSync(filePath) && !pathname.endsWith("/")) {
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
      "Cache-Control": filePath === indexPath ? "no-cache" : "public, max-age=31536000, immutable",
    });
    createReadStream(filePath).pipe(response);
    return;
  }

  try {
    const html = await readFile(indexPath);
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    response.end(html);
  } catch {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Build output not found. Run npm run build before npm start.");
  }
}

function sendJson(response, payload) {
  response.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  response.end(JSON.stringify(payload));
}
