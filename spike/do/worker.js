// The room spike in a Cloudflare Durable Object: the same room driver
// (../room.mjs) as the Node shell, around the same host module. Throwaway
// (spike/README.md). Run `node frontend/build.mjs` first: frontend/dist/ is not committed.
//
//   POST /new         -> { "code": "XXXXXX" }, a new room (the relay's alphabet)
//   GET  /room/CODE   -> WebSocket. The first socket in is seat 1, the next
//                        seat 2; a third is closed 4001, an unknown code 4004.
//   GET  /stats/CODE  -> { build, rooms: { CODE: room stats }, mem: null,
//                        sockFull }, that room's own (rooms is empty when the
//                        object holds no room under that code)
//
// GET /stats answers 404: each room is its own object and nothing here lists
// them, so spike/load.mjs asks each room it made. mem is null because a
// Worker cannot read its isolate's memory; the dashboard has it
// (docs/notes/online-play.md). sockFull says whether a socket here has a
// numeric bufferedAmount, without which the COOP.SOCK_FULL drop below never
// drops.
//
// As the Node shell: frames binary only (1003) and at most 16,384 bytes
// (4009), no origin check and no rate limits, a frame that makes the host
// throw closes its socket 1011, and a room ends when its last seat closes.
// Unlike it, a room is kept in the object's memory only, never stored, so a
// code whose object Cloudflare evicts before its first socket answers 4004
// (the Node shell keeps a code 10 minutes). The sockets are accepted with
// accept(), not the hibernation API, since a room that ticks never
// hibernates.
import { makeRoom } from "../room.mjs";
import { makeHost, build } from "../../frontend/dist/host.mjs";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 31 characters
const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const MAX_FRAME = 16384;
const SOCK_FULL = 8192; // COOP.SOCK_FULL: past this backlog a seat's snapshots are dropped
const EVENT = 3; // COOP.EVENT, the first byte of an event frame

function makeCode() {
  const code = [];
  const buf = new Uint8Array(16);
  while (code.length < 6) {
    crypto.getRandomValues(buf);
    // 248 = 31 * 8, so every character is equally likely
    for (const b of buf) if (b < 248 && code.length < 6) code.push(ALPHABET[b % 31]);
  }
  return code.join("");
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

const json = (body, headers = {}) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json", ...headers } });

// Accepts the upgrade and closes with a code, so that a browser can read it.
function refuse(code, reason) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.close(code, reason);
  return new Response(null, { status: 101, webSocket: client });
}

const roomOf = (env, code) => env.SPIKE.get(env.SPIKE.idFromName(code));

export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      origin = req.headers.get("Origin");
    if (url.pathname === "/new") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
      if (req.method !== "POST") return new Response("POST only", { status: 405 });
      // a code whose object already holds a room (409) is drawn again; any
      // other answer than 200 is the object's own failure and passed on
      for (let i = 0; i < 8; i++) {
        const code = makeCode();
        const r = await roomOf(env, code).fetch("https://room/init", { method: "POST" });
        if (r.status === 200) return json({ code }, cors(origin));
        if (r.status !== 409)
          return new Response(await r.text(), { status: r.status, headers: { ...cors(origin), "Content-Type": "text/plain" } });
      }
      return new Response("no free code", { status: 503, headers: cors(origin) });
    }
    let m = /^\/stats\/([^/]+)$/.exec(url.pathname);
    if (m) {
      if (!CODE_RE.test(m[1])) return json({ build, rooms: {}, mem: null, sockFull: null }, cors(origin));
      return roomOf(env, m[1]).fetch("https://room/stats/" + m[1]);
    }
    m = /^\/room\/([^/]+)$/.exec(url.pathname);
    if (m) {
      if ((req.headers.get("Upgrade") || "").toLowerCase() !== "websocket") {
        return new Response("WebSocket only", { status: 426 });
      }
      if (!CODE_RE.test(m[1])) return refuse(4004, "no such room");
      return roomOf(env, m[1]).fetch(req);
    }
    return new Response("not found", { status: 404 });
  },
};

// One room per object, named by its code.
export class SpikeRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = null;
    this.sockFull = null; // whether a socket here has a numeric bufferedAmount
  }

  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === "/init") {
      if (this.room) return new Response("in use", { status: 409 });
      this.room = makeRoom({ makeHost, now: () => performance.now(), every: setInterval, cancel: clearInterval });
      return new Response("ok");
    }
    if (path.startsWith("/stats/")) {
      const code = path.slice("/stats/".length);
      return json({
        build,
        rooms: this.room ? { [code]: this.room.stats() } : {},
        mem: null,
        sockFull: this.sockFull,
      });
    }

    const room = this.room;
    if (!room) return refuse(4004, "no such room");
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    this.sockFull = typeof ws.bufferedAmount === "number";
    let gone = false;
    const pid = room.open((buf) => {
      if (gone) return false;
      // after a stall the socket's queue is not added to, but for events
      if (ws.bufferedAmount > SOCK_FULL && new Uint8Array(buf)[0] !== EVENT) return false;
      try {
        ws.send(buf);
        return true;
      } catch {
        return false;
      }
    });
    if (!pid) {
      ws.close(4001, "room is full");
      return new Response(null, { status: 101, webSocket: client });
    }
    const leave = () => {
      if (gone) return;
      gone = true;
      room.close(pid);
      // the room ends with its last seat
      if (!room.stats().seats.length && this.room === room) this.room = null;
    };
    const kick = (code, reason) => {
      try {
        ws.close(code, reason);
      } catch {}
      leave();
    };
    ws.addEventListener("message", (e) => {
      if (gone) return;
      const data = e.data;
      if (typeof data === "string") return kick(1003, "binary only");
      if (data.byteLength > MAX_FRAME) return kick(4009, "frame too large");
      if (data.byteLength === 0) return;
      // a frame that made the host throw: the room has freed the seat
      if (room.message(pid, data) === false) kick(1011, "bad frame");
    });
    ws.addEventListener("close", (e) => {
      leave();
      // finish the close the other side started, echoing its code where a
      // close frame may carry it
      const echo = e.code >= 1000 && e.code < 5000 && ![1004, 1005, 1006, 1015].includes(e.code);
      try {
        ws.close(echo ? e.code : 1000, "");
      } catch {}
    });
    ws.addEventListener("error", leave);
    return new Response(null, { status: 101, webSocket: client });
  }
}
