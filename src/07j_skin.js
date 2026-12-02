// ---------- skinned, textured meshes ----------
// The skinned draw (docs/notes/rendering.md, "The skinned program"). Page code
// only, not part of the host copy. A figure's joint matrices (each already
// world x joint x inverse bind) go in one row of a float texture; a frame's
// figures are queued and drawn together by flush(), which render() calls just
// before R.end(). The fragment shader is the lit one with TEX, so a skinned
// body is lit, tooned, rimmed, fogged and tripped as a block figure is.
// The program is built before the first body is uploaded (ready()); if that
// or a flush fails, the skinned draw is dead for the page's life, with one
// warning, and every figure is drawn as blocks.

// rows of the joint texture: the most skinned figures one frame can draw
const SKIN_MAX = 256;
// Joints and weights are read as floats (vertexAttribPointer, the file's own
// types: joints UNSIGNED_BYTE, weights normalised). Joint j of row uRow is the
// four texels from 4j, a matrix's columns in order.
const VS_SKIN = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=4) in vec2 aUV; layout(location=5) in vec4 aJ; layout(location=6) in vec4 aW;
  uniform mat4 uVP; uniform vec3 uCam; uniform highp sampler2D uJoints; uniform int uRow;
  out vec3 vW,vR; out vec4 vC; out vec2 vUV; flat out float vMat;
  mat4 joint(float j){ int x=int(j+.5)*4;
    return mat4(texelFetch(uJoints,ivec2(x,uRow),0),texelFetch(uJoints,ivec2(x+1,uRow),0),
      texelFetch(uJoints,ivec2(x+2,uRow),0),texelFetch(uJoints,ivec2(x+3,uRow),0)); }
  void main(){
    mat4 m=joint(aJ.x)*aW.x+joint(aJ.y)*aW.y+joint(aJ.z)*aW.z+joint(aJ.w)*aW.w;
    vec4 w=m*vec4(aPos,1.); vW=w.xyz; vR=w.xyz-uCam; vC=vec4(1.,1.,1.,0.); vUV=aUV; vMat=0.; gl_Position=uVP*w; }`;

const SKIN = (() => {
  const TW = 256, // texels a row: four a joint, so at most 64 joints
    ROW = TW * 4; // floats a row
  let prog = null,
    jtex = null,
    white = null,
    rows = null,
    n = 0,
    // the program would not build, or a flush threw: nothing is queued again
    skinDead = false;
  // the queue, reused frame to frame: { meshes, rim, em, k, hue, dark }
  const items = [],
    used = [];
  // One mesh of gltfParse's uploaded as it is: each attribute with its own
  // size, type, normalisation and stride (positions are strided shorts). On a
  // throw it deletes what it made before passing the throw on.
  function mesh(m, tex) {
    const gl = R.gl,
      vao = gl.createVertexArray(),
      bufs = [];
    const buf = (target, data) => {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    const attr = (loc, a) => {
      buf(gl.ARRAY_BUFFER, a.data);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, a.size, a.type, a.norm, a.stride, 0);
    };
    try {
      gl.bindVertexArray(vao);
      attr(0, m.attrs.POSITION);
      attr(4, m.attrs.TEXCOORD_0);
      attr(5, m.attrs.JOINTS_0);
      attr(6, m.attrs.WEIGHTS_0);
      buf(gl.ELEMENT_ARRAY_BUFFER, m.index);
    } catch (e) {
      free([{ vao, bufs }], []);
      throw e;
    } finally {
      gl.bindVertexArray(null);
    }
    // ix, the index type, and bufs, for free, beside what the brief names
    const ix = m.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    return { vao, n: m.index.length, tris: m.tris, tex: tex || whiteTex(), ix, bufs };
  }
  // A base-colour image: sRGB, so the shader reads it in linear light. On a
  // throw (a closed bitmap) the texture is deleted.
  function tex(bm) {
    const gl = R.gl,
      t = gl.createTexture();
    try {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bm);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    } catch (e) {
      gl.deleteTexture(t);
      throw e;
    } finally {
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    return t;
  }
  // Deletes meshes (their vertex array and buffers) and textures made by mesh
  // and tex: what a body that failed partway had made. The shared white
  // texture is kept.
  function free(meshes, texs) {
    const gl = R.gl;
    for (const m of meshes) {
      gl.deleteVertexArray(m.vao);
      for (const b of m.bufs) gl.deleteBuffer(b);
    }
    for (const t of texs) if (t !== white) gl.deleteTexture(t);
  }
  // for a mesh whose material has no image: its base colour is then white
  function whiteTex() {
    if (white) return white;
    const gl = R.gl;
    white = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, white);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.bindTexture(gl.TEXTURE_2D, null);
    return white;
  }
  const set3 = (o, v) => {
    o[0] = v ? v[0] : 0;
    o[1] = v ? v[1] : 0;
    o[2] = v ? v[2] : 0;
  };
  // Empties the queue, keeping its reused items.
  function skinDrop() {
    for (let i = 0; i < n; i++) items[i].meshes = null;
    n = 0;
    used.length = 0;
  }
  // The skinned draw gone for the page's life: the queue emptied, one warning
  // (never an error: a fallback is not one), and every later queue refused.
  function skinDie(e) {
    skinDrop();
    if (skinDead) return;
    skinDead = true;
    console.warn("skin: the skinned draw failed, so figures are drawn as blocks (" + ((e && e.message) || e) + ")");
  }
  // The program and the joint texture, built once, before the first body is
  // uploaded (makeBody calls this). True when they are there; false once they
  // would not build (a shader a phone's driver refuses), with one warning, and
  // then for the page's life, so every body fails to load and draws blocks.
  // Throws, and stays alive, only when there is no WebGL context yet.
  function skinReady() {
    if (skinDead) return false;
    if (prog) return true;
    const gl = R.gl;
    if (!gl) throw new Error("no WebGL context yet");
    try {
      const built = R.litProg(VS_SKIN, ["TEX"]);
      jtex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, jtex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TW, SKIN_MAX);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D, null);
      prog = built;
    } catch (e) {
      skinDie(e);
      return false;
    }
    return true;
  }
  // render() calls this at the start of a frame: rows queued in a frame that
  // threw before its flush are not carried into this one.
  function skinBegin() {
    if (n) skinDrop();
  }
  // Queues meshes (a body's level of detail) for this frame's flush with mats,
  // nJ x 16 floats, and the trip values current now. False, and nothing
  // queued, once every row is taken or the skinned draw is dead (the caller
  // draws its block figure).
  function queue(meshes, mats, nJ, rim, em) {
    if (skinDead || n >= SKIN_MAX || nJ * 4 > TW) return false;
    if (!rows) rows = new Float32Array(SKIN_MAX * ROW);
    rows.set(mats.subarray(0, nJ * 16), n * ROW);
    const it =
      items[n] || (items[n] = { meshes: null, rim: new Float32Array(3), em: new Float32Array(3), k: 0, hue: 0, dark: 0 });
    it.meshes = meshes;
    set3(it.rim, rim);
    set3(it.em, em);
    it.k = R.tripV.k;
    it.hue = R.tripV.hue;
    it.dark = R.tripV.dark;
    n++;
    return true;
  }
  // Draws the queue, grouped by mesh, and empties it. Ends with the world's
  // lit program bound and the frame's trip values as they were. Never throws
  // out of a frame: on a throw the queue is emptied, the program and the trip
  // put back, and the skinned draw dies (one warning).
  function flush() {
    if (!n) return;
    if (skinDead || !prog) return skinDrop();
    const gl = R.gl,
      k0 = R.tripV.k,
      h0 = R.tripV.hue,
      d0 = R.tripV.dark;
    try {
      skinDraw(gl);
    } catch (e) {
      try {
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        R.trip(k0, h0, d0);
        R.useProg(null);
      } catch (e2) {
        /* a context that will not answer: the warning below says enough */
      }
      skinDie(e);
    }
  }
  function skinDraw(gl) {
    const S = R.stats;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, jtex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, n, gl.RGBA, gl.FLOAT, rows, 0);
    gl.activeTexture(gl.TEXTURE0);
    const k0 = R.tripV.k,
      h0 = R.tripV.hue,
      d0 = R.tripV.dark;
    R.useProg(prog);
    const u = prog.u;
    gl.uniform1i(u.uTex, 0);
    gl.uniform1i(u.uJoints, 1);
    gl.uniform1f(u.uToon, 1);
    used.length = 0;
    for (let i = 0; i < n; i++) for (const m of items[i].meshes) if (used.indexOf(m) < 0) used.push(m);
    for (const m of used) {
      gl.bindVertexArray(m.vao);
      gl.bindTexture(gl.TEXTURE_2D, m.tex);
      for (let i = 0; i < n; i++) {
        const it = items[i],
          tv = R.tripV;
        if (it.meshes.indexOf(m) < 0) continue;
        if (it.k !== tv.k || it.hue !== tv.hue || it.dark !== tv.dark) R.trip(it.k, it.hue, it.dark);
        gl.uniform1i(u.uRow, i);
        gl.uniform3fv(u.uRim, it.rim);
        gl.uniform3fv(u.uEmis, it.em);
        gl.drawElements(gl.TRIANGLES, m.n, m.ix, 0);
        S.draws++;
        S.tris += m.tris;
        S.skinDraws++;
        S.figTris += m.tris;
      }
    }
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    skinDrop();
    R.trip(k0, h0, d0);
    R.useProg(null);
  }
  return { mesh, tex, free, ready: skinReady, begin: skinBegin, queue, flush, dead: () => skinDead };
})();
