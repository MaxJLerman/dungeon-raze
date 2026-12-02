// ---------- the clip player ----------
// Pure functions: a clip and a time to joint rotations, blends and masks of
// poses, and a pose to the matrices the skinned draw wants. No clock, no DOM,
// no GL, so a Node test evaluates this after 01_math.js (docs/notes/
// characters.md, "The clip player"). Page code only, not in the host copy.
// None of them allocates per call: the scratch is made once, in the closure.
// Quaternions are [x, y, z, w]; a pose is a flat array of joints x 4; every
// function writes into `o` and returns it.
const { Quat, clipSample, clipTime, poseBlend, poseMask, poseMats } = (() => {
  const _q = [0, 0, 0, 1],
    _r = [0, 0, 0, 1],
    _m = new Float32Array(16);
  let _done = new Uint8Array(64),
    _stack = new Int16Array(64);

  // o[oo..] = the normalised blend from a[ao..] to b[bo..] at k, the short way
  // round. Every input is read before any output is written, so o may be a or b.
  function nlerpAt(o, oo, a, ao, b, bo, k) {
    const ax = a[ao],
      ay = a[ao + 1],
      az = a[ao + 2],
      aw = a[ao + 3];
    let bx = b[bo],
      by = b[bo + 1],
      bz = b[bo + 2],
      bw = b[bo + 3];
    if (ax * bx + ay * by + az * bz + aw * bw < 0) {
      bx = -bx;
      by = -by;
      bz = -bz;
      bw = -bw;
    }
    const x = ax + (bx - ax) * k,
      y = ay + (by - ay) * k,
      z = az + (bz - az) * k,
      w = aw + (bw - aw) * k,
      l = Math.hypot(x, y, z, w);
    if (l > 1e-9) {
      o[oo] = x / l;
      o[oo + 1] = y / l;
      o[oo + 2] = z / l;
      o[oo + 3] = w / l;
    } else {
      o[oo] = o[oo + 1] = o[oo + 2] = 0;
      o[oo + 3] = 1;
    }
  }

  // the matrix of translate(tx, ty, tz) * rotate(q[qo..]) * scale(s), column-major
  function matAt(o, oo, q, qo, tx, ty, tz, s) {
    const x = q[qo],
      y = q[qo + 1],
      z = q[qo + 2],
      w = q[qo + 3],
      sx = s ? s[0] : 1,
      sy = s ? s[1] : 1,
      sz = s ? s[2] : 1;
    o[oo] = (1 - 2 * (y * y + z * z)) * sx;
    o[oo + 1] = 2 * (x * y + z * w) * sx;
    o[oo + 2] = 2 * (x * z - y * w) * sx;
    o[oo + 3] = 0;
    o[oo + 4] = 2 * (x * y - z * w) * sy;
    o[oo + 5] = (1 - 2 * (x * x + z * z)) * sy;
    o[oo + 6] = 2 * (y * z + x * w) * sy;
    o[oo + 7] = 0;
    o[oo + 8] = 2 * (x * z + y * w) * sz;
    o[oo + 9] = 2 * (y * z - x * w) * sz;
    o[oo + 10] = (1 - 2 * (x * x + y * y)) * sz;
    o[oo + 11] = 0;
    o[oo + 12] = tx;
    o[oo + 13] = ty;
    o[oo + 14] = tz;
    o[oo + 15] = 1;
  }

  // o[oo..] = a[ao..] * b[bo..] (4x4, column-major). o may be a or b, even with
  // the same offset: the product goes through _m first.
  function mulAt(o, oo, a, ao, b, bo) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[bo + c * 4],
        b1 = b[bo + c * 4 + 1],
        b2 = b[bo + c * 4 + 2],
        b3 = b[bo + c * 4 + 3];
      for (let r = 0; r < 4; r++)
        _m[c * 4 + r] = a[ao + r] * b0 + a[ao + 4 + r] * b1 + a[ao + 8 + r] * b2 + a[ao + 12 + r] * b3;
    }
    for (let i = 0; i < 16; i++) o[oo + i] = _m[i];
  }

  const Quat = {
    // Hamilton product, b applied first (the asset step's qmul). o may be a or b.
    mul(o, a, b) {
      const ax = a[0],
        ay = a[1],
        az = a[2],
        aw = a[3],
        bx = b[0],
        by = b[1],
        bz = b[2],
        bw = b[3];
      o[0] = aw * bx + ax * bw + ay * bz - az * by;
      o[1] = aw * by - ax * bz + ay * bw + az * bx;
      o[2] = aw * bz + ax * by - ay * bx + az * bw;
      o[3] = aw * bw - ax * bx - ay * by - az * bz;
      return o;
    },
    // the inverse (the conjugate over the squared length, so a quaternion that is
    // a little off unit still inverts). o may be a.
    inv(o, a) {
      const l = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3] || 1;
      o[0] = -a[0] / l;
      o[1] = -a[1] / l;
      o[2] = -a[2] / l;
      o[3] = a[3] / l;
      return o;
    },
    // the normalised blend from a to b, the shorter way round. o may be a or b.
    nlerp(o, a, b, k) {
      nlerpAt(o, 0, a, 0, b, 0, k);
      return o;
    },
    // the rotation M4.trs builds from the same angles: Ry * Rx * Rz
    fromEuler(o, rx, ry, rz) {
      const hx = rx / 2,
        hy = ry / 2,
        hz = rz / 2;
      // Ry * Rx first, into the scratch, then * Rz
      _q[0] = 0;
      _q[1] = Math.sin(hy);
      _q[2] = 0;
      _q[3] = Math.cos(hy);
      _r[0] = Math.sin(hx);
      _r[1] = 0;
      _r[2] = 0;
      _r[3] = Math.cos(hx);
      Quat.mul(_q, _q, _r);
      _r[0] = 0;
      _r[1] = 0;
      _r[2] = Math.sin(hz);
      _r[3] = Math.cos(hz);
      return Quat.mul(o, _q, _r);
    },
    // translate(t) * rotate(q) * scale(s), column-major, as M4.trs lays it out;
    // t and s are [x, y, z] and optional (zero and one)
    toMat(o, q, t, s) {
      matAt(o, 0, q, 0, t ? t[0] : 0, t ? t[1] : 0, t ? t[2] : 0, s);
      return o;
    },
  };

  // Fills rot (joints x 4) and hip (3) from clip at time t: the two frames either
  // side of t, blended. A loop wraps t; otherwise t is held in [0, dur]. NaN reads
  // as 0, and so does an infinity on a loop; on a clip that does not loop +Infinity
  // is the last frame and -Infinity the first. A clip of one frame (fps 30, dur 0) is
  // frame 0 at any t. A clip with no hip (null or empty) gives a zero hip.
  function clipSample(clip, t, loop, rot, hip) {
    const n = clip.frames,
      nj = (clip.rot.length / (n * 4)) | 0,
      dur = clip.dur;
    let i = 0,
      j = 0,
      k = 0;
    if (n > 1 && dur > 0) {
      // NaN (or not a number) reads as 0; on a loop an infinity has no phase to
      // recover and reads as 0 too. The clamp after the wrap is not redundant: t
      // minus a multiple of dur can come out a rounding error below 0 or above dur.
      if (typeof t !== "number" || t !== t || (loop && !Number.isFinite(t))) t = 0;
      if (loop) t -= Math.floor(t / dur) * dur;
      t = t < 0 ? 0 : t > dur ? dur : t;
      const p = t * clip.fps;
      i = Math.floor(p);
      if (i < 0) i = 0;
      if (i >= n - 1) i = n - 1;
      else k = p - i < 0 ? 0 : p - i > 1 ? 1 : p - i;
      j = i + 1 < n ? i + 1 : i;
    }
    const a = i * nj * 4,
      b = j * nj * 4;
    for (let q = 0; q < nj * 4; q += 4) nlerpAt(rot, q, clip.rot, a + q, clip.rot, b + q, k);
    const h = clip.hip;
    if (h && h.length >= n * 3)
      for (let c = 0; c < 3; c++) hip[c] = h[i * 3 + c] + (h[j * 3 + c] - h[i * 3 + c]) * k;
    else hip[0] = hip[1] = hip[2] = 0;
    return rot;
  }

  // The time in a clip of a move that has `wind`, `act` and `rec` seconds in the
  // game: marks = [start, hit, end] in the clip's seconds. The windup runs from
  // start to hit, the active and recovery together from hit to end, then it holds
  // at end. A wind of 0 starts at hit; a t that is not a number reads as 0.
  function clipTime(marks, wind, act, rec, t) {
    const start = marks[0],
      hit = marks[1],
      end = marks[2];
    t = t > 0 ? t : 0;
    wind = wind > 0 ? wind : 0;
    if (t < wind) return start + ((hit - start) * t) / wind;
    const d = (act > 0 ? act : 0) + (rec > 0 ? rec : 0),
      u = d > 0 ? Math.min((t - wind) / d, 1) : 1;
    return hit + (end - hit) * u;
  }

  // o = a blended toward b at k, joint by joint (nlerp). o may be a or b.
  function poseBlend(o, a, b, k) {
    for (let q = 0; q < o.length; q += 4) nlerpAt(o, q, a, q, b, q, k);
    return o;
  }

  // o = b where mask[j] is set (1) and a elsewhere. o may be a or b.
  function poseMask(o, a, b, mask) {
    for (let j = 0, n = o.length >> 2; j < n; j++) {
      const s = mask[j] ? b : a,
        q = j * 4,
        x = s[q],
        y = s[q + 1],
        z = s[q + 2],
        w = s[q + 3];
      o[q] = x;
      o[q + 1] = y;
      o[q + 2] = z;
      o[q + 3] = w;
    }
    return o;
  }

  // Fills world (nJ x 16, each joint's world matrix: rootM times the chain of
  // locals) and skin (nJ x 16, world x inverse bind). A joint's local is its rest
  // translation and scale with the rotation from rot: at rot[body.map[j] * 4]
  // (a clip is written on the house's joints, a body may have fewer), or at
  // rot[j * 4] without a map. The joint body.hipJ (0 or more) has hip added to its
  // translation; the caller has already scaled hip by body.hip / clipHip. The
  // joints may be in any order (a parent need not come first). Nothing is written
  // but world and skin, which must not be rot, hip or rootM. Returns skin.
  function poseMats(body, rot, hip, rootM, world, skin) {
    const nJ = body.nJ,
      par = body.parent,
      map = body.map,
      hj = body.hipJ === undefined ? -1 : body.hipJ;
    if (_done.length < nJ) {
      _done = new Uint8Array(nJ);
      _stack = new Int16Array(nJ);
    }
    _done.fill(0, 0, nJ);
    for (let j = 0; j < nJ; j++) {
      const r = body.rest[j],
        o = j * 16;
      let tx = r.t[0],
        ty = r.t[1],
        tz = r.t[2];
      if (j === hj && hip) {
        tx += hip[0];
        ty += hip[1];
        tz += hip[2];
      }
      matAt(world, o, rot, (map ? map[j] : j) * 4, tx, ty, tz, r.s);
    }
    // locals to worlds, in place, a parent before its child however they are listed
    for (let j = 0; j < nJ; j++) {
      let d = 0;
      for (let v = j; v >= 0 && !_done[v]; v = par[v]) {
        if (d >= nJ) throw new Error("poseMats: the joints of this body loop");
        _stack[d++] = v;
      }
      while (d > 0) {
        const v = _stack[--d],
          p = par[v];
        if (p < 0) mulAt(world, v * 16, rootM, 0, world, v * 16);
        else mulAt(world, v * 16, world, p * 16, world, v * 16);
        _done[v] = 1;
      }
    }
    for (let j = 0; j < nJ; j++) mulAt(skin, j * 16, world, j * 16, body.ibm, j * 16);
    return skin;
  }

  return { Quat, clipSample, clipTime, poseBlend, poseMask, poseMats };
})();
