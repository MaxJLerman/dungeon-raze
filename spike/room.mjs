// One co-op room on a server: the host copy (frontend/dist/host.mjs) driven by a
// timer, with up to two seats. Throwaway (spike/README.md). It knows nothing
// of sockets or of Node, so the same driver can sit in a Node server or a
// Durable Object:
//   makeHost        frontend/dist/host.mjs's makeHost
//   now()           a clock in ms (performance.now)
//   every(fn, ms)   a repeating timer, returning a handle (setInterval)
//   cancel(handle)  stops it (clearInterval)
//
// open(send) seats a socket: the first free of seat 1 and seat 2, or 0 when
// both are taken. send(buf) gets the host's frames for that seat, and may
// return false for a frame it dropped. The seat's page joins the way it
// joins today, by its own hello (["hello", 0, COOP_V, cls, COOP_BUILD]),
// which message() hands to host.recv like every other frame. close(pid)
// frees the seat; the host forgets its player.
//
// A frame that makes host.recv throw costs only its seat: message() counts
// it in bad, frees the seat as close() does and returns false, and the shell
// then closes that socket. Every other frame returns true. (host.recv already
// drops a frame that does not decode inside its own try; this is for
// anything that gets past it, which would otherwise end every room of a Node
// process.)
//
// The host is ticked 60 times a second while a seat is open, with the real
// time since the last tick, held to 0.25 s as the page's Worker holds it
// (COOP.TICK_MAX). A tick that finds no time passed is counted in zero and
// ticked 1/60.
//
// stats(): { born, ticks, zero, gap: [p50, p99, max], step: [p50, p99, max],
// sent, bad, seats }. gap is the interval between ticks in ms over the last
// 36,000 ticks (10 minutes), step how long host.tick took in ms over the
// same ticks, sent the bytes the host has handed the seats, bad the frames
// that made host.recv throw, seats the pids seated. born is the wall clock
// when the room was made: a room made again (a crash, an eviction) has
// another.

const KEEP = 36000; // tick intervals kept for the percentiles
const TICK_MAX = 0.25; // s, COOP.TICK_MAX

// [p50, p99, max] of the first n values of a, rounded to 0.01.
function pct(a, n) {
  if (!n) return [0, 0, 0];
  const s = Float64Array.from(a.subarray(0, n)).sort(),
    q = (p) => Math.round(s[Math.min(n - 1, Math.floor(n * p))] * 100) / 100;
  return [q(0.5), q(0.99), Math.round(s[n - 1] * 100) / 100];
}

export function makeRoom({ makeHost, now, every, cancel }) {
  const host = makeHost(),
    seats = new Map(), // pid -> send
    gaps = new Float64Array(KEEP),
    steps = new Float64Array(KEEP),
    born = Date.now();
  let timer = null,
    last = 0,
    ticks = 0,
    zero = 0,
    sent = 0,
    bad = 0;

  host.send = (pid, buf) => {
    const send = seats.get(pid);
    if (send && send(buf) !== false) sent += buf.byteLength;
  };
  host.start({ hub: true });

  const step = () => {
    const t = now(),
      gap = t - last;
    last = t;
    let dt = gap / 1000;
    if (dt <= 0) {
      zero++;
      dt = 1 / 60;
    }
    host.tick(Math.min(dt, TICK_MAX));
    const i = ticks % KEEP;
    gaps[i] = gap;
    steps[i] = now() - t;
    ticks++;
  };

  const close = (pid) => {
    if (!seats.delete(pid)) return;
    host.leave(pid);
    if (!seats.size && timer !== null) {
      cancel(timer);
      timer = null;
    }
  };

  return {
    open(send) {
      const pid = !seats.has(1) ? 1 : !seats.has(2) ? 2 : 0;
      if (!pid) return 0;
      seats.set(pid, send);
      if (timer === null) {
        last = now();
        timer = every(step, 1000 / 60);
      }
      return pid;
    },
    message(pid, data) {
      if (!seats.has(pid)) return true;
      // a Node Buffer or other view: the host reads an ArrayBuffer
      const buf = ArrayBuffer.isView(data)
        ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
        : data;
      try {
        host.recv(pid, buf);
        return true;
      } catch {
        bad++;
        close(pid);
        return false;
      }
    },
    close,
    stats() {
      const n = Math.min(ticks, KEEP);
      return { born, ticks, zero, gap: pct(gaps, n), step: pct(steps, n), sent, bad, seats: [...seats.keys()] };
    },
  };
}
