// A room server in Node around the host module. Throwaway (spike/README.md).
// Run with: node frontend/build.mjs && node spike/node-server.mjs [--port 8790] [--host 127.0.0.1]
//
// It listens on 127.0.0.1 (this machine only) unless --host says otherwise:
// a tunnel on the same machine needs nothing more, and --host 0.0.0.0 would
// open it to the whole network.
//
//   POST /new        -> { "code": "XXXXXX" }, a new room (the relay's alphabet)
//   GET  /room/CODE  -> WebSocket. The first socket in is seat 1, the next
//                       seat 2; a third is closed 4001, an unknown code 4004.
//   GET  /stats      -> { build, rooms: { CODE: room stats }, mem }
//
// Unlike the relay, the room is the host: a seat's frames go to the host
// copy as they are and its frames come back as they are, with no pid byte
// and no notices of the relay's own. A friend's page (coopSocketLink) reads
// that unchanged. Frames are binary only (1003) and at most 16,384 bytes
// (4009), as the relay has them; the relay's origin check and rate limits
// are left out. A frame that makes the host throw closes its socket 1011
// (room.mjs). A room ends when its last seat closes, or when no socket has
// taken it within 10 minutes of its code.
import http from "node:http";
import { WebSocketServer } from "ws";
import { makeRoom } from "./room.mjs";

const { makeHost, build } = await import(new URL("../frontend/dist/host.mjs", import.meta.url).href);

const opt = (name, dflt) => {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 ? process.argv[i + 1] : dflt;
};
const PORT = Number(opt("port", 8790)),
  HOST = String(opt("host", "127.0.0.1"));
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const MAX_FRAME = 16384;
const SOCK_FULL = 8192; // COOP.SOCK_FULL: past this backlog a seat's snapshots are dropped
const EVENT = 3; // COOP.EVENT, the first byte of an event frame
const WAIT_MS = 10 * 60 * 1000;

const rooms = new Map(); // code -> { room, used }

function makeCode() {
  const buf = new Uint8Array(16);
  for (;;) {
    const code = [];
    while (code.length < 6) {
      crypto.getRandomValues(buf);
      for (const b of buf) if (b < 248 && code.length < 6) code.push(ALPHABET[b % 31]);
    }
    if (!rooms.has(code.join(""))) return code.join("");
  }
}

function newRoom() {
  const code = makeCode(),
    room = makeRoom({ makeHost, now: () => performance.now(), every: setInterval, cancel: clearInterval }),
    r = { room, used: false };
  rooms.set(code, r);
  setTimeout(() => {
    if (!r.used && rooms.get(code) === r) rooms.delete(code);
  }, WAIT_MS).unref();
  return code;
}

function cors(origin) {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

const json = (res, body, headers = {}) => {
  res.writeHead(200, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"),
    origin = req.headers.origin || null;
  if (url.pathname === "/new") {
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors(origin));
      return res.end();
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      return res.end("POST only");
    }
    return json(res, { code: newRoom() }, cors(origin));
  }
  if (url.pathname === "/stats") {
    const out = {};
    for (const [code, r] of rooms) out[code] = r.room.stats();
    return json(res, { build, rooms: out, mem: process.memoryUsage() }, cors(origin));
  }
  if (/^\/room\/[^/]+$/.test(url.pathname)) {
    res.writeHead(426);
    return res.end("WebSocket only");
  }
  res.writeHead(404);
  res.end("not found");
});

// maxPayload is above MAX_FRAME so that an oversized frame reaches the
// handler and is closed with the relay's 4009, not ws's own 1009
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * MAX_FRAME });

server.on("upgrade", (req, sock, head) => {
  const m = /^\/room\/([^/]+)$/.exec(new URL(req.url, "http://localhost").pathname);
  if (!m) return sock.destroy();
  wss.handleUpgrade(req, sock, head, (ws) => {
    ws.binaryType = "arraybuffer";
    const r = CODE_RE.test(m[1]) ? rooms.get(m[1]) : null;
    if (!r) return ws.close(4004, "no such room");
    const pid = r.room.open((buf) => {
      if (ws.readyState !== 1) return false;
      // after a stall the socket's queue is not added to, but for events
      if (ws.bufferedAmount > SOCK_FULL && new Uint8Array(buf)[0] !== EVENT) return false;
      ws.send(buf);
      return true;
    });
    if (!pid) return ws.close(4001, "room is full");
    r.used = true;
    let gone = false;
    const leave = () => {
      if (gone) return;
      gone = true;
      r.room.close(pid);
      // the room ends with its last seat
      if (!r.room.stats().seats.length && rooms.get(m[1]) === r) rooms.delete(m[1]);
    };
    ws.on("message", (data, binary) => {
      if (gone) return;
      if (!binary) {
        ws.close(1003, "binary only");
        return leave();
      }
      if (data.byteLength > MAX_FRAME) {
        ws.close(4009, "frame too large");
        return leave();
      }
      if (data.byteLength === 0) return;
      // a frame that made the host throw: the room has freed the seat
      if (r.room.message(pid, data) === false) {
        ws.close(1011, "bad frame");
        return leave();
      }
    });
    ws.on("close", leave);
    ws.on("error", leave);
  });
});

server.listen(PORT, HOST, () => console.log("room server on " + HOST + " port " + PORT + ", build " + build));

const stop = () => {
  for (const ws of wss.clients) ws.terminate();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
