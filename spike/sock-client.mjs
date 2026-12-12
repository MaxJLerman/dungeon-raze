// A scripted player over a WebSocket: frontend/tests/lib/coop.mjs's fakeClient, but
// joined to a room server the way a page joins, by its hello. Throwaway
// (spike/README.md).
//
// sockClient(url, cls) opens url (ws://…/room/CODE), says hello as class cls
// and resolves, once the join has arrived, to:
//   pid, join, world, snap, nsnap, events   as fakeClient's
//   gaps              ms between one snapshot's arrival and the next, by this
//                     process's own clock (performance.now), not the server's;
//                     the caller may empty it to start counting afresh
//   lastAt            performance.now() at the last snapshot's arrival
//   at(x, z, extra)   sends a STATE frame for a player standing there
//   ev(name, ...args) sends the numbered event [name, seq, ...args]; returns seq
//   arrive()          sends ["at", seq, world.e]
//   close()           closes the socket
//   closed            a promise of the socket's close code
// It arrives on its join and on every world event, as a page does, and its
// event numbers start again at 1 after each world event. A refusal (["no",
// …], or the socket closing first) rejects.
import WebSocket from "ws";

const { makeHost } = await import(new URL("../frontend/dist/host.mjs", import.meta.url).href);
// the codecs, the wire version and the build stamp, from a host never started
const ref = makeHost(),
  wire = ref.wire;

export function sockClient(url, cls) {
  const ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  let seq = 0,
    ok,
    no;
  const ready = new Promise((res, rej) => ((ok = res), (no = rej)));
  const send = (buf) => {
    if (ws.readyState === 1) ws.send(buf);
  };
  const c = {
    pid: 0,
    join: null,
    world: null,
    snap: null,
    nsnap: 0,
    gaps: [],
    lastAt: null,
    events: [],
    closed: new Promise((res) => ws.on("close", (code) => res(code))),
    arrive() {
      return c.ev("at", c.world.e);
    },
    at(x, z, extra = {}) {
      const p = {
        x,
        z,
        yaw: 0,
        vx: 0,
        vz: 0,
        state: "free",
        t: 0,
        move: null,
        hp: 1,
        maxHp: 1,
        speed: 0,
        guardT: 0,
        sprint: false,
        ...extra,
      };
      send(wire.stateEncode(p, extra.stamp));
    },
    ev(name, ...args) {
      const n = ++seq;
      send(wire.eventEncode([name, n, ...args]));
      return n;
    },
    close() {
      ws.close(1000);
    },
  };
  ws.on("open", () => send(wire.eventEncode(["hello", 0, ref.v, cls, ref.build])));
  ws.on("message", (buf) => {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength < 1) return;
    const k = wire.type(buf);
    if (k === 1) {
      const at = performance.now();
      if (c.lastAt !== null) c.gaps.push(at - c.lastAt);
      c.lastAt = at;
      c.snap = wire.snapDecode(buf);
      c.nsnap++;
    } else if (k === 3) {
      const ev = wire.eventDecode(buf);
      c.events.push(ev);
      if (ev[0] === "join" || ev[0] === "world") {
        if (ev[0] === "join") {
          c.join = ev[1];
          c.pid = ev[1].pid;
        }
        seq = 0;
        c.world = ev[1];
        c.arrive();
        if (ev[0] === "join") ok(c);
      } else if (ev[0] === "no") no(new Error("refused: " + ev[1]));
    }
  });
  c.closed.then((code) => no(new Error("closed " + code + " before the join")));
  ws.on("error", () => {}); // the close that follows says it
  return ready;
}
