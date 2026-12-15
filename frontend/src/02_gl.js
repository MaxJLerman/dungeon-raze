// ---------- tiny WebGL2 renderer ----------
// The figure builders by kind ({ player, enemy }), set by 05_figures.js. It stays
// null where that file is not loaded (the co-op host copy); only figFor reads it.
let FIGS = null;
class Nd {
  constructor(prim, col) {
    this.p = [0, 0, 0];
    this.r = [0, 0, 0];
    this.s = [1, 1, 1];
    this.ch = [];
    this.prim = prim || null;
    this.col = col || [1, 1, 1];
    this.em = [0, 0, 0];
    this.vis = true;
    this.m = new Float32Array(16);
  }
  add(c) {
    this.ch.push(c);
    return c;
  }
}
function part(prim, col, sx, sy, sz, x = 0, y = 0, z = 0) {
  const n = new Nd(prim, col);
  n.s = [sx, sy, sz];
  n.p = [x, y, z];
  return n;
}

const R = (() => {
  let gl,
    canvas,
    lit,
    litPlain,
    litSee,
    fx,
    lbl,
    lblVao,
    lblBuf,
    // the program bound now (useProg), and the frame each program was last
    // given the frame's uniforms in
    cur = null,
    frameNo = 0,
    world = null;
  const prims = {};
  const VP = new Float32Array(16),
    V = new Float32Array(16),
    P = new Float32Array(16),
    ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const cam = {
    x: 0,
    y: 2,
    z: 0,
    rx: 1,
    ry: 0,
    rz: 0,
    ux: 0,
    uy: 1,
    uz: 0,
    fov: 1.1,
  };
  const FXV = 9,
    FXMAX = 60000;
  const fxA = new Float32Array(FXMAX * FXV),
    fxD = new Float32Array(8000 * FXV);
  let nA = 0,
    nD = 0,
    fxBuf,
    fxVao;
  const LP = new Float32Array(24),
    LC = new Float32Array(24),
    LR = new Float32Array(8);
  // t is the game clock, for the water's motion
  const env = {
    amb: [0.1, 0.12, 0.16],
    fog: [0.02, 0.027, 0.04],
    fogD: 0.03,
    t: 0,
    // what the world's own glow (its vertex colours' alpha) is multiplied by
    glow: 1,
    // what the ambient light is multiplied by
    ambK: 1,
  };
  // figTris and skinDraws are the skinned draws' share of tris and draws; js
  // is the milliseconds the last whole frame() took (09_main.js), never reset
  const stats = { draws: 0, tris: 0, figTris: 0, skinDraws: 0, js: 0 };
  // the see-through segment (setSee), how near it a prop is thinned out, and the
  // share of that for blocks
  const SEE_R = 1.1,
    seeA = new Float32Array(3),
    seeB = new Float32Array(3);
  let seeK = 0;

  // aMat is the world's material byte (MAT in 03_world.js): 0 plain, 1 brick,
  // 2 water, 3 a prop, 4 a solid block. Anything without one reads 0.
  const VS_LIT = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol; layout(location=3) in float aMat;
  uniform mat4 uVP, uM; uniform vec3 uTint,uCam;
  out vec3 vW,vR; out vec4 vC; flat out float vMat;
  void main(){ vec4 w=uM*vec4(aPos,1.); vW=w.xyz; vR=w.xyz-uCam; vC=vec4(aCol.rgb*aCol.rgb*uTint,aCol.a); vMat=floor(aMat*255.+.5); gl_Position=uVP*w; }`;
  const FS_LIT = `#version 300 es
  precision highp float;
  in vec3 vW,vR; in vec4 vC; flat in float vMat;
  // a textured mesh (the skinned program, 07j_skin.js): its base colour times
  // the image's, which an SRGB8_ALPHA8 texture gives in linear light
  #ifdef TEX
  uniform sampler2D uTex; in vec2 vUV;
  #endif
  uniform vec3 uCam,uAmb,uFog,uEmis,uRim,uSeeA,uSeeB; uniform float uFogD,uToon,uTime,uGlow,uSeeR,uSeeK,uTrip,uTripHue,uTripDark;
  uniform vec3 uLP[8]; uniform vec3 uLC[8]; uniform float uLR[8];
  out vec4 o;
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  // Brick: courses 0.22 m high, bricks 0.5 m long, every other course half a
  // brick along, mortar 0.025 m at 0.55, some bricks dark or missing. Returns
  // the colour scale. A wall runs
  // along its normal's horizontal tangent; a floor lies in xz. The normal is
  // taken from camera-relative positions, and a wall measures from the middle
  // of its 8 m square of ground, so that the tangent's rounding error is not
  // multiplied by the distance from the origin. 8 m is a whole number of
  // bricks, so a wall along x or z runs on unbroken across squares.
  float brick(vec3 w,vec3 r){
    vec3 n=normalize(cross(dFdx(r),dFdy(r)));
    vec2 c=(floor(w.xz/8.)+.5)*8.;
    vec2 q=abs(n.y)>0.7?w.xz:vec2(dot(w.xz-c,normalize(vec2(-n.z,n.x)+1e-6)),w.y);
    float row=floor(q.y/0.22), u=q.x/0.5+0.5*mod(row,2.);
    float d=min((0.5-abs(fract(u)-0.5))*0.5,(0.5-abs(fract(q.y/0.22)-0.5))*0.22);
    float px=length(fwidth(q));
    float m=1.-smoothstep(0.0125-px*0.5,0.0125+px*0.5,d);
    m=mix(m,0.16,smoothstep(0.02,0.06,px));
    // each brick's shade, hashed with its square so the pattern never repeats;
    // a few are dark, and a few are missing: a hole shaded from its top edge
    vec2 b=vec2(floor(u),row)+c*0.731;
    float sh=1.+0.12*(hash(b)*2.-1.), k=hash(b.yx+17.3);
    if(k>0.984) sh=0.2+0.16*(1.-fract(q.y/0.22));
    else if(k>0.945) sh*=0.62;
    return mix(sh,0.55,m);
  }
  // Water: the slope of slow ripples running with the flow, and how bright
  // the streaks along it are at p.
  const vec2 FLOW=vec2(0.9285,0.3714);
  vec3 water(vec2 p,float t){
    vec2 g=FLOW*cos(dot(p,FLOW)*2.3-t*1.1)*0.05
      +vec2(-0.5,0.866)*cos(dot(p,vec2(-0.5,0.866))*3.9-t*1.4)*0.03
      +vec2(0.259,-0.966)*cos(dot(p,vec2(0.259,-0.966))*6.1-t*2.)*0.02;
    vec2 r=p*1.6-FLOW*t*0.5; float e=0.05, h0=vnoise(r);
    g+=vec2(vnoise(r+vec2(e,0))-h0,vnoise(r+vec2(0,e))-h0)/e*0.05;
    vec2 a=vec2(dot(p,FLOW)*0.5-t*0.45,dot(p,vec2(-FLOW.y,FLOW.x))*4.);
    float s=smoothstep(0.62,0.92,vnoise(a))*(0.6+0.4*vnoise(a*vec2(0.3,1.)+7.3));
    return vec3(g,s);
  }
  void main(){
    vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
    // see-through: a prop within uSeeR of the segment from the camera
    // (uSeeA) to the player (uSeeB), between the two, keeps one pixel of each
    // 2 by 2. After the derivatives, which are not defined past a discard.
    // Only in the program built with SEE, which a world with props or blocks uses.
  #ifdef SEE
    if(vMat>3.5){
      // a block: its inside is not drawn, so one round the camera is not seen. Of
      // what is nearer than the player and over their feet (or the camera, if that
      // is lower), so never what they stand on, the part that hides them is
      // thinned (r: where the line of sight passes their middle, they being
      // narrower than high), and while a block is on the segment what is within
      // uSeeR*uSeeK of it too.
      if(!gl_FrontFacing) discard;
      vec3 ab=uSeeB-uSeeA, ap=vW-uSeeA; float t=dot(ap,ab)/max(dot(ab,ab),1e-6);
      if(t>0.&&dot(ap.xz,ab.xz)<dot(ab.xz,ab.xz)&&vW.y>min(uSeeB.y-1.08,uSeeA.y)){
        vec3 r=(ap/t-ab)*vec3(1.6,1.,1.6);
        if(length(r)<uSeeR||length(ap-ab*t)<uSeeR*uSeeK){ ivec2 q=ivec2(gl_FragCoord.xy)&1; if(q.x+q.y>0) discard; }
      }
    } else if(vMat>2.5){
      vec3 ab=uSeeB-uSeeA, ap=vW-uSeeA; float t=dot(ap,ab)/max(dot(ab,ab),1e-6);
      if(t>0.&&t<1.&&length(ap-ab*t)<uSeeR){ ivec2 q=ivec2(gl_FragCoord.xy)&1; if(q.x+q.y>0) discard; }
    }
  #endif
    vec3 vv=uCam-vW; float fd=length(vv); vec3 v=vv/max(fd,1e-4);
    if(dot(n,v)<0.) n=-n;
    vec3 base=vC.rgb; float glow=vC.a*uGlow, wet=0.;
  #ifdef TEX
    base*=texture(uTex,vUV).rgb;
  #endif
    if(vMat>1.5&&vMat<2.5){
      vec3 wa=water(vW.xz,uTime);
      n=normalize(vec3(-wa.x,1.,-wa.y));
      glow+=0.12+0.5*wa.z; base*=1.+wa.z; wet=1.;
    } else if(vMat>0.5&&vMat<1.5) base*=brick(vW,vR);
    vec3 l=uAmb*(0.55+0.45*n.y), sp=vec3(0.);
    for(int i=0;i<8;i++){
      vec3 d=uLP[i]-vW; float dist=length(d);
      float att=max(0.,1.-dist/uLR[i]); att*=att;
      float nd=max(dot(n,d/max(dist,1e-4)),0.);
      float tn=nd>0.5?1.:(nd>0.1?0.55:0.16);
      nd=mix(nd*0.8+0.2,tn,uToon);
      l+=uLC[i]*att*nd;
      if(wet>0.) sp+=uLC[i]*att*pow(max(dot(n,normalize(d/max(dist,1e-4)+v)),0.),60.);
    }
    vec3 c=base*l+base*glow*2.4+uEmis;
    if(wet>0.) c+=sp*0.6+uAmb*0.5*pow(1.-max(dot(n,v),0.),4.);
    c+=uRim*pow(1.-max(dot(n,v),0.),2.5);
    // the Pale Mother's bad trip (R.trip): the hue turned by uTripHue*uTrip
    // round the grey axis, the saturation raised by half uTrip, then darkened
    // by 0.6*uTripDark. All 0 leaves c as it was, bit for bit.
    if(uTrip>0.){
      const vec3 K=vec3(.57735); float a=uTripHue*uTrip, ca=cos(a), sa=sin(a);
      c=c*ca+cross(K,c)*sa+K*dot(K,c)*(1.-ca);
      float y=dot(c,vec3(.2126,.7152,.0722));
      c=max(mix(vec3(y),c,1.+.5*uTrip),0.);
    }
    if(uTripDark>0.) c*=1.-.6*uTripDark;
    c=c/(1.+c*0.55);
    c=pow(c,vec3(.4545));
    float f=1.-exp(-fd*fd*uFogD*uFogD);
    o=vec4(mix(c,uFog,f),1.);
  }`;
  const VS_FX = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aCol;
  uniform mat4 uVP; uniform vec3 uCam; uniform float uFogD;
  out vec2 vUV; out vec4 vCol;
  void main(){ vUV=aUV; float d=length(uCam-aPos); float f=exp(-d*d*uFogD*uFogD*0.6); vCol=vec4(aCol.rgb,aCol.a*f); gl_Position=uVP*vec4(aPos,1.); }`;
  const FS_FX = `#version 300 es
  precision highp float;
  in vec2 vUV; in vec4 vCol; out vec4 o;
  void main(){ float a=max(0.,1.-dot(vUV,vUV)); o=vec4(vCol.rgb*vCol.a*a*a,1.); }`;

  // A label (the hall's and the library's, 08_hud.js): a card of text that is
  // a fixed size on screen and faces it, at a point in the world. Every
  // corner takes the depth of that point, so what stands in front of the
  // point hides the card and the board it hangs on, just behind it, does
  // not: the depth is taken 0.3 m from the point toward the camera, as the
  // library's boards lean out and their tops stand nearer than a letter's
  // point (nothing stands that close in front of a label). The point is snapped to a whole pixel and the card is drawn pixel
  // for pixel from its image, so the text stays as sharp as the page's own.
  // aOff is the corner's offset from the point in the canvas's pixels.
  const VS_LBL = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec2 aOff; layout(location=2) in vec2 aUV;
  uniform mat4 uVP; uniform vec2 uSize; uniform vec3 uCam;
  out vec2 vUV;
  void main(){ vUV=aUV; vec4 p=uVP*vec4(aPos,1.), d=uVP*vec4(aPos+normalize(uCam-aPos)*.3,1.);
    vec2 s=floor((p.xy/p.w*.5+.5)*uSize+.5)+aOff; p.xy=(s/uSize*2.-1.)*p.w; p.z=d.z/d.w*p.w; gl_Position=p; }`;
  const FS_LBL = `#version 300 es
  precision mediump float;
  uniform sampler2D uTex; uniform float uA; in vec2 vUV; out vec4 o;
  void main(){ o=texture(uTex,vUV)*uA; }`;
  // labels queued this frame, at most LBL_MAX, 6 corners of 7 floats each
  const LBL_MAX = 32,
    lblQ = [],
    lblA = new Float32Array(LBL_MAX * 6 * 7);

  function prog(vs, fs) {
    const mk = (t, s) => {
      const sh = gl.createShader(t);
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const inf = gl.getActiveUniform(p, i);
      const nm = inf.name.replace("[0]", "");
      u[nm] = gl.getUniformLocation(p, inf.name);
    }
    return { p, u };
  }
  function mesh(pos, col, mat) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const b = gl.createBuffer(),
      bufs = [b];
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    if (col) {
      const c = gl.createBuffer();
      bufs.push(c);
      gl.bindBuffer(gl.ARRAY_BUFFER, c);
      gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    }
    if (mat) {
      const m = gl.createBuffer();
      bufs.push(m);
      gl.bindBuffer(gl.ARRAY_BUFFER, m);
      gl.bufferData(gl.ARRAY_BUFFER, mat, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 0, 0);
    }
    gl.bindVertexArray(null);
    return { vao, n: pos.length / 3, bufs };
  }
  function buildPrims() {
    const tri = [];
    const quad = (a, b, c, d) => tri.push(...a, ...b, ...c, ...a, ...c, ...d);
    // box
    const h = 0.5,
      c = [
        [-h, -h, -h],
        [h, -h, -h],
        [h, h, -h],
        [-h, h, -h],
        [-h, -h, h],
        [h, -h, h],
        [h, h, h],
        [-h, h, h],
      ];
    quad(c[0], c[1], c[2], c[3]);
    quad(c[5], c[4], c[7], c[6]);
    quad(c[4], c[0], c[3], c[7]);
    quad(c[1], c[5], c[6], c[2]);
    quad(c[3], c[2], c[6], c[7]);
    quad(c[4], c[5], c[1], c[0]);
    prims.box = mesh(new Float32Array(tri));
    tri.length = 0;
    // cone (tip up), 6 sides
    const ring = (n, y, r) => {
      const o = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        o.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      return o;
    };
    let rb = ring(6, -h, h);
    for (let i = 0; i < 6; i++) {
      tri.push(...rb[i], ...rb[(i + 1) % 6], 0, h, 0);
      tri.push(...rb[(i + 1) % 6], ...rb[i], 0, -h, 0);
    }
    prims.cone = mesh(new Float32Array(tri));
    tri.length = 0;
    // cylinder 8 sides
    const r0 = ring(8, -h, h),
      r1 = ring(8, h, h);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      quad(r0[i], r0[j], r1[j], r1[i]);
      tri.push(...r1[i], ...r1[j], 0, h, 0);
      tri.push(...r0[j], ...r0[i], 0, -h, 0);
    }
    prims.cyl = mesh(new Float32Array(tri));
    tri.length = 0;
    // octahedron + subdivided sphere
    const ov = [
      [0, h, 0],
      [h, 0, 0],
      [0, 0, h],
      [-h, 0, 0],
      [0, 0, -h],
      [0, -h, 0],
    ];
    const of = [
      [0, 2, 1],
      [0, 3, 2],
      [0, 4, 3],
      [0, 1, 4],
      [5, 1, 2],
      [5, 2, 3],
      [5, 3, 4],
      [5, 4, 1],
    ];
    for (const f of of) tri.push(...ov[f[0]], ...ov[f[1]], ...ov[f[2]]);
    prims.oct = mesh(new Float32Array(tri));
    tri.length = 0;
    const nrm = (a) => {
      const l = Math.hypot(a[0], a[1], a[2]);
      return [(a[0] / l) * h, (a[1] / l) * h, (a[2] / l) * h];
    };
    const mid = (a, b) =>
      nrm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    let faces = of.map((f) => [ov[f[0]], ov[f[1]], ov[f[2]]]);
    for (let it = 0; it < 2; it++) {
      const nf = [];
      for (const [a, b, c2] of faces) {
        const ab = mid(a, b),
          bc = mid(b, c2),
          ca = mid(c2, a);
        nf.push([a, ab, ca], [ab, b, bc], [ca, bc, c2], [ab, bc, ca]);
      }
      faces = nf;
    }
    for (const f of faces) tri.push(...f[0], ...f[1], ...f[2]);
    prims.sph = mesh(new Float32Array(tri));
    tri.length = 0;
  }
  function init(cv) {
    canvas = cv;
    gl = cv.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) return false;
    // the lit program twice: without the see-through discard, which every
    // world but one with props or blocks uses, and with it (setWorld picks)
    litPlain = lit = prog(VS_LIT, FS_LIT);
    litSee = litProg(VS_LIT, ["SEE"]);
    fx = prog(VS_FX, FS_FX);
    buildPrims();
    // a mesh with no material reads plain
    gl.vertexAttrib1f(3, 0);
    fxVao = gl.createVertexArray();
    gl.bindVertexArray(fxVao);
    fxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
    gl.bufferData(gl.ARRAY_BUFFER, fxA.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, FXV * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, FXV * 4, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, FXV * 4, 20);
    gl.bindVertexArray(null);
    lbl = prog(VS_LBL, FS_LBL);
    lblVao = gl.createVertexArray();
    gl.bindVertexArray(lblVao);
    lblBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lblBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lblA.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    return true;
  }
  // The lit fragment shader with vertex source vs and a #define for each name
  // in defs (SEE, TEX), as { p, u }.
  function litProg(vs, defs) {
    const d = defs.map((n) => "\n  #define " + n).join("");
    return prog(vs, FS_LIT.replace("precision highp float;", "precision highp float;" + d));
  }
  // pieces, when given, are ranges of the mesh that drawWorld can draw alone
  function setWorld(pos, col, mat = null, pieces = null) {
    // worlds are swapped on every portal trip, so free the one being replaced
    if (world) {
      gl.deleteVertexArray(world.vao);
      for (const b of world.bufs) gl.deleteBuffer(b);
    }
    world = mesh(pos, col, mat);
    world.pieces = pieces;
    // A discard in a program can cost every draw of it its early depth test
    // on some GPUs, so only a world with a prop or a block in it draws with the
    // program that has the see-through rule.
    lit = mat && (mat.includes(MAT.PROP) || mat.includes(MAT.BLOCK)) ? litSee : litPlain;
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.floor(canvas.clientWidth * dpr)),
      h2 = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h2) {
      canvas.width = w;
      canvas.height = h2;
    }
  }
  function setCam(ex, ey, ez, tx, ty, tz, fov) {
    cam.x = ex;
    cam.y = ey;
    cam.z = ez;
    cam.fov = fov;
    M4.lookAt(V, ex, ey, ez, tx, ty, tz);
    M4.persp(P, fov, canvas.width / canvas.height, 0.12, 160);
    M4.mul(VP, P, V);
    cam.rx = V[0];
    cam.ry = V[4];
    cam.rz = V[8];
    cam.ux = V[1];
    cam.uy = V[5];
    cam.uz = V[9];
  }
  // The segment a prop between the camera and the player is thinned out
  // along: a and b are { x, y, z }. k, 0 to 1, is how far a block near it is too
  // where it hides nothing. Set before begin, which uploads it.
  function setSee(a, b, k = 0) {
    seeK = k;
    seeA[0] = a.x;
    seeA[1] = a.y;
    seeA[2] = a.z;
    seeB[0] = b.x;
    seeB[1] = b.y;
    seeB[2] = b.z;
  }
  function setLights(list) {
    for (let i = 0; i < 8; i++) {
      const L = list[i];
      if (L) {
        LP[i * 3] = L.x;
        LP[i * 3 + 1] = L.y;
        LP[i * 3 + 2] = L.z;
        LC[i * 3] = L.c[0] * L.i;
        LC[i * 3 + 1] = L.c[1] * L.i;
        LC[i * 3 + 2] = L.c[2] * L.i;
        LR[i] = L.r;
      } else {
        LC[i * 3] = LC[i * 3 + 1] = LC[i * 3 + 2] = 0;
        LR[i] = 1;
      }
    }
  }
  function begin() {
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    const fg = env.fog;
    gl.clearColor(fg[0], fg[1], fg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    frameNo++;
    tripV.k = tripV.hue = tripV.dark = 0;
    useProg(null);
    nA = 0;
    nD = 0;
    lblQ.length = 0;
    stats.draws = 0;
    stats.tris = 0;
    stats.figTris = 0;
    stats.skinDraws = 0;
  }
  // The frame's uniforms (camera, light, fog, the see-through segment), which
  // every lit program takes once a frame, the first time it is bound.
  function frameUniforms(pr) {
    const u = pr.u,
      fg = env.fog;
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform3f(u.uCam, cam.x, cam.y, cam.z);
    gl.uniform3f(u.uAmb, env.amb[0] * env.ambK, env.amb[1] * env.ambK, env.amb[2] * env.ambK);
    gl.uniform3fv(u.uFog, fg);
    gl.uniform1f(u.uFogD, env.fogD);
    gl.uniform1f(u.uTime, env.t);
    gl.uniform1f(u.uGlow, env.glow);
    gl.uniform3fv(u.uLP, LP);
    gl.uniform3fv(u.uLC, LC);
    gl.uniform1fv(u.uLR, LR);
    if (u.uSeeR) {
      gl.uniform3fv(u.uSeeA, seeA);
      gl.uniform3fv(u.uSeeB, seeB);
      gl.uniform1f(u.uSeeR, api.seeOff ? 0 : SEE_R);
      gl.uniform1f(u.uSeeK, seeK);
    }
  }
  // The only way the program changes in a frame: binds pr, or the world's lit
  // program for null, gives it the frame's uniforms the first time it is bound
  // in the frame and the current trip values every time.
  function useProg(pr) {
    pr = pr || lit;
    gl.useProgram(pr.p);
    cur = pr;
    if (pr.frame !== frameNo) {
      pr.frame = frameNo;
      frameUniforms(pr);
    }
    const u = pr.u;
    gl.uniform1f(u.uTrip, tripV.k);
    gl.uniform1f(u.uTripHue, tripV.hue);
    gl.uniform1f(u.uTripDark, tripV.dark);
  }
  // The bad trip's warp for the draws that follow, on the program bound now
  // (useProg puts the values on each program it binds): k the amount (0 to
  // 1), hue the turn of the hue at k 1 (radians), dark how far to darken (0 to
  // 1). Valid between begin() and end(); begin() sets all three to 0. tripV
  // holds the last values set: SKIN.queue notes them, and tests read them.
  const tripV = { k: 0, hue: 0, dark: 0 };
  function trip(k, hue, dark) {
    const u = (cur || lit).u;
    gl.uniform1f(u.uTrip, k);
    gl.uniform1f(u.uTripHue, hue);
    gl.uniform1f(u.uTripDark, dark);
    tripV.k = k;
    tripV.hue = hue;
    tripV.dark = dark;
  }
  // Whether any of box [x0, y0, z0, x1, y1, z1] is inside the view: it is
  // out only when all eight corners are past the same clip plane.
  function boxVisible(b) {
    let all = 63;
    for (let c = 0; c < 8; c++) {
      const x = b[c & 1 ? 3 : 0],
        y = b[c & 2 ? 4 : 1],
        z = b[c & 4 ? 5 : 2],
        cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12],
        cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13],
        cz = VP[2] * x + VP[6] * y + VP[10] * z + VP[14],
        cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
      all &=
        (cx < -cw ? 1 : 0) |
        (cx > cw ? 2 : 0) |
        (cy < -cw ? 4 : 0) |
        (cy > cw ? 8 : 0) |
        (cz < -cw ? 16 : 0) |
        (cz > cw ? 32 : 0);
      if (!all) return true;
    }
    return false;
  }
  // With ids null, or a world set without pieces, draws the whole world;
  // otherwise only those pieces.
  function drawWorld(ids = null) {
    if (!world) return;
    const u = lit.u;
    gl.uniformMatrix4fv(u.uM, false, ID);
    gl.uniform3f(u.uTint, 1, 1, 1);
    gl.uniform3f(u.uEmis, 0, 0, 0);
    gl.uniform3f(u.uRim, 0, 0, 0);
    gl.uniform1f(u.uToon, 0);
    gl.bindVertexArray(world.vao);
    if (!ids || !world.pieces) {
      gl.drawArrays(gl.TRIANGLES, 0, world.n);
      stats.draws++;
      stats.tris += world.n / 3;
      return;
    }
    for (const id of ids) {
      const q = world.pieces[id];
      if (!q.count) continue;
      gl.drawArrays(gl.TRIANGLES, q.first, q.count);
      stats.draws++;
      stats.tris += q.count / 3;
    }
  }
  // mesh(pos, col, mat) is also on R, for meshes of the world's own kind drawn
  // on their own and moved (drawMesh): moving blocks and the rising floor
  // (07l_blocks.js). freeMesh frees one.
  function freeMesh(m) {
    gl.deleteVertexArray(m.vao);
    for (const b of m.bufs) gl.deleteBuffer(b);
  }
  const _T = new Float32Array(ID),
    _S = new Float32Array(ID);
  // _S turned by a about the axis ax, "x" or "z", the right-handed way
  function spun({ ax, a }) {
    const c = Math.cos(a),
      s = Math.sin(a);
    _S.set(ID);
    if (ax === "x") {
      _S[5] = _S[10] = c;
      _S[6] = s;
      _S[9] = -s;
    } else {
      _S[0] = _S[5] = c;
      _S[1] = s;
      _S[4] = -s;
    }
    return _S;
  }
  // draws a mesh moved by (x, y, z), lit as the world is. spin, { ax: "x" | "z",
  // a }, if given, first turns it by a about that axis through its own 0.
  function drawMesh(m, x, y, z, spin) {
    const u = lit.u,
      T = spin ? spun(spin) : _T;
    T[12] = x;
    T[13] = y;
    T[14] = z;
    gl.uniformMatrix4fv(u.uM, false, T);
    gl.uniform3f(u.uTint, 1, 1, 1);
    gl.uniform3f(u.uEmis, 0, 0, 0);
    gl.uniform3f(u.uRim, 0, 0, 0);
    gl.uniform1f(u.uToon, 0);
    gl.bindVertexArray(m.vao);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
    stats.draws++;
    stats.tris += m.n / 3;
  }
  const _L = new Float32Array(16);
  function walk(n, pm, rim) {
    if (!n.vis) return;
    M4.trs(
      _L,
      n.p[0],
      n.p[1],
      n.p[2],
      n.r[0],
      n.r[1],
      n.r[2],
      n.s[0],
      n.s[1],
      n.s[2],
    );
    M4.mul(n.m, pm, _L);
    if (n.prim) {
      const u = lit.u,
        pr = prims[n.prim];
      gl.uniformMatrix4fv(u.uM, false, n.m);
      gl.uniform3fv(u.uTint, n.col);
      gl.uniform3fv(u.uEmis, n.em);
      gl.uniform3fv(u.uRim, rim);
      gl.bindVertexArray(pr.vao);
      gl.drawArrays(gl.TRIANGLES, 0, pr.n);
      stats.draws++;
    }
    for (let i = 0; i < n.ch.length; i++) walk(n.ch[i], n.m, rim);
  }
  // pm, when given, is the root's parent matrix (identity when left out)
  function drawNode(root, rim, pm) {
    gl.bindVertexArray(null);
    gl.vertexAttrib4f(1, 1, 1, 1, 0);
    gl.uniform1f(lit.u.uToon, 1);
    walk(root, pm || ID, rim || [0, 0, 0]);
  }
  // a figure's matrices as drawNode works them out, with nothing drawn, so
  // that nodePos can be read on a figure that is not drawn this frame
  function placeWalk(n, pm) {
    if (!n.vis) return;
    M4.trs(_L, n.p[0], n.p[1], n.p[2], n.r[0], n.r[1], n.r[2], n.s[0], n.s[1], n.s[2]);
    M4.mul(n.m, pm, _L);
    for (let i = 0; i < n.ch.length; i++) placeWalk(n.ch[i], n.m);
  }
  function placeNode(root, pm) {
    placeWalk(root, pm || ID);
  }
  // world position of a node-local point (after drawNode or placeNode
  // computed matrices)
  function nodePos(n, lx = 0, ly = 0, lz = 0) {
    const m = n.m;
    return [
      m[0] * lx + m[4] * ly + m[8] * lz + m[12],
      m[1] * lx + m[5] * ly + m[9] * lz + m[13],
      m[2] * lx + m[6] * ly + m[10] * lz + m[14],
    ];
  }
  function pv(arr, i, x, y, z, u, v, r, g, b, a) {
    const o = i * FXV;
    arr[o] = x;
    arr[o + 1] = y;
    arr[o + 2] = z;
    arr[o + 3] = u;
    arr[o + 4] = v;
    arr[o + 5] = r;
    arr[o + 6] = g;
    arr[o + 7] = b;
    arr[o + 8] = a;
  }
  function sprite(x, y, z, s, r, g, b, a) {
    if (nA + 6 > FXMAX) return;
    const ax = cam.rx * s,
      ay = cam.ry * s,
      az = cam.rz * s,
      bx = cam.ux * s,
      by = cam.uy * s,
      bz = cam.uz * s;
    pv(fxA, nA++, x - ax - bx, y - ay - by, z - az - bz, -1, -1, r, g, b, a);
    pv(fxA, nA++, x + ax - bx, y + ay - by, z + az - bz, 1, -1, r, g, b, a);
    pv(fxA, nA++, x + ax + bx, y + ay + by, z + az + bz, 1, 1, r, g, b, a);
    pv(fxA, nA++, x - ax - bx, y - ay - by, z - az - bz, -1, -1, r, g, b, a);
    pv(fxA, nA++, x + ax + bx, y + ay + by, z + az + bz, 1, 1, r, g, b, a);
    pv(fxA, nA++, x - ax + bx, y - ay + by, z - az + bz, -1, 1, r, g, b, a);
  }
  // a soft disc of additive light lying flat at height y, s in radius
  function flat(x, y, z, s, r, g, b, a) {
    if (nA + 6 > FXMAX) return;
    pv(fxA, nA++, x - s, y, z - s, -1, -1, r, g, b, a);
    pv(fxA, nA++, x + s, y, z - s, 1, -1, r, g, b, a);
    pv(fxA, nA++, x + s, y, z + s, 1, 1, r, g, b, a);
    pv(fxA, nA++, x - s, y, z - s, -1, -1, r, g, b, a);
    pv(fxA, nA++, x + s, y, z + s, 1, 1, r, g, b, a);
    pv(fxA, nA++, x - s, y, z + s, -1, 1, r, g, b, a);
  }
  // a soft dark disc on the ground, s in radius; with yaw and len, stretched
  // len times along the heading yaw (an ellipse), and at height y
  function blob(x, z, s, a, yaw = 0, len = 1, y = 0.12) {
    if (nD + 6 > 8000) return;
    const ux = Math.sin(yaw) * s * len,
      uz = Math.cos(yaw) * s * len,
      vx = Math.cos(yaw) * s,
      vz = -Math.sin(yaw) * s,
      c = (i, j) => pv(fxD, nD++, x + vx * i + ux * j, y, z + vz * i + uz * j, i, j, a, a, a, 1);
    c(-1, -1);
    c(1, -1);
    c(1, 1);
    c(-1, -1);
    c(1, 1);
    c(-1, 1);
  }
  // ribbon: pts(i)->[x,y,z] inner/outer supplied by callback f(t, side) ; alpha(t)
  function ribbon(segs, f, r, g, b, alphaFn) {
    if (nA + segs * 6 > FXMAX) return;
    let p0 = f(0, 0),
      p1 = f(0, 1),
      a0 = alphaFn(0);
    for (let i = 1; i <= segs; i++) {
      const t = i / segs,
        q0 = f(t, 0),
        q1 = f(t, 1),
        a1 = alphaFn(t);
      pv(fxA, nA++, p0[0], p0[1], p0[2], 0, -1, r, g, b, a0);
      pv(fxA, nA++, p1[0], p1[1], p1[2], 0, 1, r, g, b, a0);
      pv(fxA, nA++, q1[0], q1[1], q1[2], 0, 1, r, g, b, a1);
      pv(fxA, nA++, p0[0], p0[1], p0[2], 0, -1, r, g, b, a0);
      pv(fxA, nA++, q1[0], q1[1], q1[2], 0, 1, r, g, b, a1);
      pv(fxA, nA++, q0[0], q0[1], q0[2], 0, -1, r, g, b, a1);
      p0 = q0;
      p1 = q1;
      a0 = a1;
    }
  }
  function ring(x, y, z, r0, r1, r, g, b, a) {
    ribbon(
      28,
      (t, s) => {
        const an = t * TAU,
          rr = s ? r1 : r0;
        return [x + Math.cos(an) * rr, y, z + Math.sin(an) * rr];
      },
      r,
      g,
      b,
      () => a,
    );
  }
  function end() {
    gl.useProgram(fx.p);
    cur = fx;
    gl.uniformMatrix4fv(fx.u.uVP, false, VP);
    gl.uniform3f(fx.u.uCam, cam.x, cam.y, cam.z);
    gl.bindVertexArray(fxVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (nD) {
      gl.uniform1f(fx.u.uFogD, 0);
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxD.subarray(0, nD * FXV));
      gl.drawArrays(gl.TRIANGLES, 0, nD);
    }
    if (nA) {
      gl.uniform1f(fx.u.uFogD, env.fogD);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxA.subarray(0, nA * FXV));
      gl.drawArrays(gl.TRIANGLES, 0, nA);
    }
    if (lblQ.length) drawLabels();
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  // An image for labels, from a canvas whose pixels are the canvas's own (a
  // 2D canvas painted at the game canvas's pixel ratio): { t, w, h }, kept
  // premultiplied. Page code only; the host copy never calls it.
  function tex(src) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { t, w: src.width, h: src.height };
  }
  function freeTex(o) {
    gl.deleteTexture(o.t);
  }
  // Queue image o as a label at (x, y, z) for this frame, valid between
  // begin() and end(): ax and ay are the fraction of its width and height
  // that sits on the point (0.5, 1 hangs it centred above it), a its alpha.
  function label(o, x, y, z, ax = 0.5, ay = 0.5, a = 1) {
    if (lblQ.length < LBL_MAX) lblQ.push({ o, x, y, z, ax, ay, a });
  }
  // The labels, after the effects: blended over what is drawn, tested
  // against its depth and writing none.
  function drawLabels() {
    gl.useProgram(lbl.p);
    cur = lbl;
    gl.uniformMatrix4fv(lbl.u.uVP, false, VP);
    gl.uniform2f(lbl.u.uSize, canvas.width, canvas.height);
    gl.uniform3f(lbl.u.uCam, cam.x, cam.y, cam.z);
    gl.uniform1i(lbl.u.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(lblVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, lblBuf);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let n = 0;
    for (const q of lblQ) {
      const x0 = -q.ax * q.o.w,
        y0 = (q.ay - 1) * q.o.h,
        c = (i, j) => {
          lblA.set([q.x, q.y, q.z, x0 + i * q.o.w, y0 + j * q.o.h, i, 1 - j], n * 7);
          n++;
        };
      c(0, 0);
      c(1, 0);
      c(1, 1);
      c(0, 0);
      c(1, 1);
      c(0, 1);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, lblA.subarray(0, n * 7));
    lblQ.forEach((q, i) => {
      gl.bindTexture(gl.TEXTURE_2D, q.o.t);
      gl.uniform1f(lbl.u.uA, q.a);
      gl.drawArrays(gl.TRIANGLES, i * 6, 6);
    });
    gl.bindTexture(gl.TEXTURE_2D, null);
    lblQ.length = 0;
  }
  function toScreen(x, y, z) {
    const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
    if (w <= 0.05) return null;
    const cx = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w,
      cy = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w;
    return [
      (cx * 0.5 + 0.5) * canvas.clientWidth,
      (1 - (cy * 0.5 + 0.5)) * canvas.clientHeight,
      w,
    ];
  }
  const api = {
    init,
    litProg,
    useProg,
    setWorld,
    setCam,
    setSee,
    setLights,
    begin,
    drawWorld,
    mesh,
    freeMesh,
    drawMesh,
    boxVisible,
    drawNode,
    placeNode,
    nodePos,
    sprite,
    label,
    tex,
    freeTex,
    flat,
    blob,
    ribbon,
    ring,
    end,
    toScreen,
    trip,
    tripV,
    env,
    cam,
    stats,
    // true turns the see-through rule off, for tests
    seeOff: false,
    // whether the world set draws with the see-through program (for tests)
    get seeing() {
      return lit === litSee;
    },
    // the WebGL context, null before init (the skinned draw, 07j_skin.js)
    get gl() {
      return gl || null;
    },
  };
  return api;
})();
