// ---------- synthesized audio ----------
const ECHO_WET = 0.6;
const SFX = (() => {
  let ac = null,
    master = null,
    nbuf = null,
    wet = null,
    echoIn = null,
    echo = false,
    on = true;
  // An echo for the sewer's drips. Only a sound sent to echoIn (the drip) goes
  // through it; everything else stays dry. Built with the context and faded
  // by setEcho, so the flag can be set before audio has started. It runs
  // through master so mute silences it too.
  function buildEcho() {
    const delay = ac.createDelay(1),
      fb = ac.createGain(),
      lp = ac.createBiquadFilter();
    delay.delayTime.value = 0.22;
    fb.gain.value = 0.45;
    lp.type = "lowpass";
    lp.frequency.value = 2200;
    wet = ac.createGain();
    wet.gain.value = echo ? ECHO_WET : 0;
    echoIn = ac.createGain();
    echoIn.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(wet);
    wet.connect(master);
  }
  function init() {
    if (ac) {
      if (ac.state === "suspended") ac.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      // sound may have been turned off before audio could start
      master.gain.value = on ? 0.5 : 0;
      master.connect(ac.destination);
      buildEcho();
      nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      drone();
    } catch (e) {
      ac = null;
    }
  }
  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  // swell is how long it takes to come up to its peak
  function noise(dur, f0, f1, peak, type = "bandpass", q = 1, delay = 0, swell = 0.008) {
    if (!ac || !on) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource();
    s.buffer = nbuf;
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ac.createGain();
    env(g, t, swell, dur, peak);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + swell + dur + 0.05);
  }
  function tone(dur, f0, f1, peak, type = "sine", delay = 0, send = null) {
    if (!ac || !on) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    env(g, t, 0.006, dur, peak);
    o.connect(g);
    g.connect(master);
    if (send) g.connect(send);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function drone() {
    const s = ac.createBufferSource();
    s.buffer = nbuf;
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 140;
    f.Q.value = 4;
    const g = ac.createGain();
    g.gain.value = 0.22;
    const l = ac.createOscillator();
    l.frequency.value = 0.07;
    const lg = ac.createGain();
    lg.gain.value = 60;
    l.connect(lg);
    lg.connect(f.frequency);
    l.start();
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start();
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.value = 55;
    const og = ac.createGain();
    og.gain.value = 0.05;
    o.connect(og);
    og.connect(master);
    o.start();
  }
  return {
    init,
    setEcho(v) {
      echo = !!v;
      if (wet) wet.gain.setTargetAtTime(echo ? ECHO_WET : 0, ac.currentTime, 0.05);
    },
    get echo() {
      return echo;
    },
    // Sound on or off. It holds before audio has started too: init reads it.
    // The page's setSound (09_main.js) is what calls this, so that the saved
    // setting and the sound button stay with it.
    set(v) {
      on = !!v;
      if (master) master.gain.value = on ? 0.5 : 0;
    },
    // the master volume, or null before audio has started (for tests)
    gain() {
      return master ? master.gain.value : null;
    },
    whoosh(heavy) {
      noise(
        heavy ? 0.26 : 0.16,
        heavy ? 500 : 900,
        heavy ? 2200 : 3800,
        heavy ? 0.5 : 0.32,
        "bandpass",
        1.4,
      );
    },
    // v scales its loudness (a co-op run's other player's hits are quieter)
    hit(heavy, v = 1) {
      noise(0.12, 2400, 500, 0.7 * v, "bandpass", 0.8);
      tone(
        heavy ? 0.22 : 0.13,
        heavy ? 150 : 190,
        50,
        (heavy ? 0.9 : 0.6) * v,
        "triangle",
      );
    },
    crit() {
      tone(0.3, 1300, 700, 0.3, "triangle");
      noise(0.2, 3000, 700, 0.6, "highpass", 0.7);
      tone(0.25, 120, 40, 0.9, "sine");
    },
    parry() {
      tone(0.5, 2100, 1900, 0.42, "triangle");
      tone(0.42, 3170, 2900, 0.26, "sine");
      tone(0.3, 4310, 4000, 0.14, "sine");
      noise(0.07, 6000, 3000, 0.5, "highpass", 0.6);
    },
    block() {
      tone(0.14, 700, 380, 0.4, "square");
      noise(0.1, 1600, 500, 0.5, "bandpass", 1);
    },
    dodge() {
      noise(0.2, 400, 1700, 0.28, "bandpass", 0.8);
    },
    // the jump, the landing from drop metres up (a soft step from a hop, a heavy
    // thud from 6 m), the hands taking a ledge, and the pull up onto it
    jump() {
      noise(0.14, 350, 1300, 0.2, "bandpass", 0.9);
      tone(0.1, 130, 210, 0.16, "sine");
    },
    // a jump pad's throw: a rising tone and a rush
    pad() {
      tone(0.22, 240, 880, 0.3, "triangle");
      noise(0.16, 700, 2600, 0.18, "bandpass", 1);
    },
    land(drop) {
      const k = sat(drop / 6);
      tone(0.12 + 0.2 * k, 130 - 40 * k, 42, 0.3 + 0.6 * k, "sine");
      noise(0.08 + 0.16 * k, 900, 160, 0.22 + 0.4 * k, "lowpass", 0.8);
    },
    catchLedge() {
      noise(0.07, 1800, 700, 0.35, "bandpass", 1.2);
      tone(0.09, 240, 120, 0.3, "triangle");
    },
    climb() {
      noise(0.3, 500, 1100, 0.16, "bandpass", 1.1);
      noise(0.1, 1300, 500, 0.2, "bandpass", 1.3, 0.28);
    },
    // the wall run: the feet slapping onto the wall, a quick step along it, and
    // the push off it as it ends
    wallCatch() {
      noise(0.08, 1500, 500, 0.32, "bandpass", 1.1);
      tone(0.08, 200, 110, 0.24, "triangle");
    },
    wallStep() {
      noise(0.05, 1200, 600, 0.16, "bandpass", 1.4);
    },
    wallOff() {
      noise(0.12, 600, 1500, 0.16, "bandpass", 0.9);
    },
    // the obstacle pieces: a stone cracking as it is set off, a door grinding down
    // into the floor, and a fake one shaking in its frame
    crack() {
      noise(0.08, 3200, 900, 0.5, "bandpass", 1.4);
      noise(0.06, 2400, 700, 0.35, "bandpass", 1.6, 0.11);
      noise(0.42, 420, 160, 0.4, "lowpass", 0.8, 0.05);
      tone(0.4, 85, 48, 0.32, "triangle", 0.05);
    },
    door() {
      noise(0.5, 380, 170, 0.55, "bandpass", 1.1);
      tone(0.46, 72, 44, 0.4, "sawtooth");
      tone(0.16, 95, 40, 0.5, "sine", 0.44);
    },
    rattle() {
      for (let i = 0; i < 3; i++) {
        noise(0.05, 1500, 600, 0.32, "bandpass", 2, i * 0.09);
        tone(0.06, 210, 150, 0.2, "square", i * 0.09);
      }
    },
    // a blade as it comes close: a whirr that rises and goes by
    blade() {
      noise(0.16, 900, 2600, 0.2, "bandpass", 3);
      noise(0.3, 2600, 700, 0.26, "bandpass", 3, 0.14);
      tone(0.42, 130, 92, 0.12, "sawtooth");
    },
    // a whole wall going by: a low rush that swells and is gone, with the floor under it
    rush() {
      noise(0.32, 160, 700, 0.5, "bandpass", 0.8);
      noise(0.34, 700, 140, 0.55, "bandpass", 0.8, 0.28);
      tone(0.6, 58, 40, 0.4, "triangle");
    },
    // a gun's arrow let go, and a cannon's ball, a deep boom
    arrow() {
      noise(0.14, 2600, 900, 0.28, "bandpass", 1.6);
      tone(0.1, 320, 130, 0.28, "triangle");
    },
    cannon() {
      tone(0.5, 110, 30, 0.9, "sine");
      noise(0.36, 900, 90, 0.7, "lowpass", 0.7);
      noise(0.07, 3000, 900, 0.3, "bandpass", 0.8);
    },
    // one puff of a gust as hard as k, 0 to 1: they come closer together than one is
    // long, so a gust is one rush that rises as it comes
    gust(k = 1) {
      noise(0.3, 280 + 320 * k, 220 + 220 * k, 0.08 + 0.26 * k, "bandpass", 0.9, 0, 0.14);
    },
    // the Lava Tower: one puff of the lava's rumble, k how near it is, 0 (as far as it is
    // heard) to 1 (at the feet): they come closer together than one is long, so it is one
    // rumble that rises. And the lava catching the player, a hiss over a deep gulp
    lava(k = 1) {
      noise(0.5, 130 + 90 * k, 70 + 40 * k, 0.1 + 0.6 * k, "lowpass", 0.8, 0, 0.16);
      tone(0.5, 46 + 10 * k, 36, 0.04 + 0.26 * k, "triangle");
    },
    burn() {
      noise(0.7, 5200, 900, 0.5, "bandpass", 0.7);
      noise(0.5, 700, 120, 0.6, "lowpass", 0.8, 0.04);
      tone(0.45, 190, 45, 0.6, "sine");
    },
    // the rope: the hands closing on it, the creak of a big swing at its peak,
    // and letting go
    ropeCatch() {
      noise(0.09, 1100, 400, 0.3, "bandpass", 1.2);
      tone(0.1, 180, 100, 0.22, "triangle");
    },
    ropeCreak() {
      tone(0.32, 95, 70, 0.12, "sawtooth");
      noise(0.28, 500, 300, 0.08, "bandpass", 3);
    },
    ropeOff() {
      noise(0.1, 700, 1400, 0.14, "bandpass", 1);
    },
    hurt() {
      tone(0.25, 210, 70, 0.8, "sawtooth");
      noise(0.16, 900, 200, 0.6, "lowpass", 0.7);
    },
    tele(unb) {
      if (unb) {
        tone(0.4, 190, 380, 0.4, "sawtooth");
        tone(0.4, 197, 392, 0.3, "square");
      } else tone(0.2, 880, 1320, 0.2, "triangle");
    },
    kill() {
      tone(0.5, 320, 55, 0.6, "triangle");
      noise(0.4, 1400, 150, 0.45, "lowpass", 0.8);
    },
    stagger() {
      tone(0.35, 520, 1040, 0.35, "triangle");
      tone(0.35, 780, 1560, 0.2, "sine", 0.05);
    },
    exec() {
      noise(0.1, 5000, 1500, 0.8, "highpass", 0.7);
      tone(0.5, 140, 32, 1.0, "sine", 0.03);
      tone(0.4, 1760, 880, 0.25, "triangle", 0.03);
    },
    blink() {
      noise(0.25, 3000, 300, 0.4, "bandpass", 2);
      tone(0.25, 1500, 300, 0.2, "sine");
    },
    // a foot through water; heavy for a splash
    wade(heavy) {
      noise(heavy ? 0.3 : 0.2, 700, 220, heavy ? 0.5 : 0.22, "bandpass", 1.1);
      if (heavy) noise(0.14, 2600, 900, 0.25, "highpass", 0.7);
    },
    // a drop falling into water, in the far dark, echoing in the sewer
    drip() {
      tone(0.12, 1500 + Math.random() * 700, 600, 0.12, "sine", 0, echoIn);
    },
    // the Grove's stalks: a slow creak, a run of low rasps that falls in pitch
    creak() {
      const f = 150 + Math.random() * 90,
        k = 5 + ((Math.random() * 4) | 0);
      for (let i = 0; i < k; i++) tone(0.07, f * (1 - i * 0.03), f * 0.85, 0.05, "sawtooth", i * (0.08 + Math.random() * 0.04));
      noise(0.08 * k, 420, 260, 0.04, "bandpass", 5);
    },
    // a wailcap's scream: two shrill sawtooth wails sliding up and down
    // against each other over a hiss
    wail() {
      tone(0.9, 620, 1180, 0.16, "sawtooth");
      tone(0.9, 900, 520, 0.12, "sawtooth", 0.05);
      tone(0.6, 1320, 1500, 0.06, "square", 0.25);
      noise(0.9, 3200, 1800, 0.12, "bandpass", 1.5);
    },
    // a pod bursting somewhere in the Grove: a soft muffled puff
    puff() {
      noise(0.35, 900, 220, 0.14, "lowpass", 0.7);
      tone(0.12, 150, 80, 0.06, "sine");
    },
    knife() {
      noise(0.1, 3000, 5000, 0.25, "highpass", 0.8);
    },
    heal() {
      tone(0.5, 440, 880, 0.25, "sine");
      tone(0.5, 660, 1320, 0.15, "sine", 0.08);
    },
    shrine() {
      tone(1.2, 330, 330, 0.3, "sine");
      tone(1.2, 495, 495, 0.2, "sine", 0.12);
      tone(1.4, 660, 660, 0.16, "sine", 0.24);
    },
    gun(big) {
      noise(big ? 0.22 : 0.12, 2400, 300, big ? 0.7 : 0.45, "bandpass", 0.7);
      tone(big ? 0.2 : 0.1, big ? 160 : 220, 50, big ? 0.6 : 0.35, "square");
    },
    shotgun() {
      noise(0.35, 1800, 120, 1.0, "lowpass", 0.5);
      tone(0.3, 120, 35, 0.8, "sine");
      noise(0.08, 4000, 2000, 0.3, "highpass", 0.7, 0.02);
    },
    unlock() {
      [523, 659, 784, 1047].forEach((f, i) =>
        tone(0.9, f, f, 0.22, "triangle", i * 0.09),
      );
      noise(0.8, 6000, 2000, 0.12, "highpass", 0.7, 0.3);
    },
    hook() {
      noise(0.18, 3500, 900, 0.35, "bandpass", 3);
      tone(0.3, 600, 180, 0.2, "sawtooth", 0.05);
    },
    // the Sapper's hammer landing
    thud(big) {
      tone(big ? 0.4 : 0.25, big ? 120 : 150, 40, big ? 0.9 : 0.6, "sine");
      noise(big ? 0.3 : 0.18, 900, 120, big ? 0.6 : 0.4, "lowpass", 0.8);
    },
    // the roof coming down, and the rubble giving way
    rumble() {
      tone(1.4, 70, 22, 1.2, "sine");
      noise(1.3, 400, 60, 1.0, "lowpass", 0.5);
      noise(0.6, 2500, 600, 0.35, "bandpass", 0.8, 0.1);
    },
    crumble() {
      for (let i = 0; i < 6; i++)
        noise(0.12, 1600 - i * 120, 400, 0.25, "bandpass", 1.5, i * 0.07);
      tone(0.5, 110, 40, 0.4, "sine");
    },
    // a mine pressed into the floor, and a tripwire snapping
    mine() {
      tone(0.05, 2200, 1800, 0.18, "square");
      tone(0.08, 900, 900, 0.12, "square", 0.08);
    },
    wire() {
      tone(0.25, 1400, 300, 0.3, "sawtooth");
      noise(0.1, 5000, 2000, 0.2, "highpass", 1);
    },
    beep() {
      tone(0.06, 1900, 1900, 0.12, "square");
    },
    // the Riftwalker: a tear opening, passing through one, a tear closing,
    // the floor opening under a pack
    tear() {
      noise(0.35, 300, 3200, 0.3, "bandpass", 4);
      tone(0.35, 180, 620, 0.18, "triangle");
    },
    cross() {
      noise(0.28, 2600, 400, 0.32, "bandpass", 2);
      tone(0.25, 700, 240, 0.16, "sine");
    },
    shut() {
      noise(0.2, 2400, 300, 0.22, "bandpass", 4);
      tone(0.18, 520, 160, 0.12, "triangle");
    },
    hole() {
      tone(0.6, 90, 40, 0.6, "sine");
      noise(0.5, 200, 1400, 0.35, "bandpass", 3);
    },
    shot() {
      tone(0.25, 520, 180, 0.3, "sawtooth");
      noise(0.2, 800, 2500, 0.2, "bandpass", 2);
    },
    slam() {
      tone(0.7, 90, 24, 1.2, "sine");
      noise(0.5, 500, 60, 0.9, "lowpass", 0.6);
    },
    alert() {
      tone(0.18, 300, 520, 0.22, "square");
    },
    roar() {
      tone(1.1, 110, 60, 0.7, "sawtooth");
      tone(1.1, 117, 55, 0.5, "square");
      noise(1.0, 300, 900, 0.5, "bandpass", 0.6);
    },
    die() {
      tone(1.4, 220, 40, 0.7, "sawtooth");
      tone(1.6, 110, 30, 0.6, "sine", 0.1);
    },
    // a combo reaching tier k: a short rising run, higher with each tier
    tierUp(k) {
      const f0 = 440 * 2 ** (Math.min(k, 6) / 6);
      [1, 1.26, 1.5].forEach((m, i) =>
        tone(0.16, f0 * m, f0 * m, 0.18, "triangle", i * 0.05),
      );
    },
    // a combo lost: a falling tone over a burst of low noise
    comboBreak() {
      tone(0.45, 520, 110, 0.35, "sawtooth");
      noise(0.3, 600, 90, 0.5, "lowpass", 0.7);
    },
    win() {
      [392, 494, 587, 784].forEach((f, i) =>
        tone(1.2, f, f, 0.22, "triangle", i * 0.14),
      );
    },
  };
})();
