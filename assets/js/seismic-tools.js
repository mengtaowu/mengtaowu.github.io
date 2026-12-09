/* ==========================================================================
   Self-Developed Earthquake, Wave-Mechanics & Wind-Turbine Interactive Suite (v3.0 Audited)
   Developed by Dr. Mengtao Wu's Research Group — Sichuan University
   - Tool 01: Ground-Motion Time-History, FFT, Exact Nigam-Jennings Spectrum & Code Scaling
   - Tool 02: Multi-Code Seismic Design Spectrum (GB 50011-2010/2016 + Rare Tg+0.05s + ASCE 7-22)
   - Tool 03: Layered Site Vs30, GB 50011 Clause 4.1.4/4.1.6 & 1D Viscoelastic SH Transfer Matrix
   - Tool 04: Wind-Turbine Tower-RNA-SSI Eigenfrequency & 1P/3P Campbell Resonance Check (DNV-ST-0126)
   - Tool 05: Earthquake Source Scaling (IASPEI / Wells-Coppersmith / Brune) & Exact SVG Beachball
   - Tool 06: Elastodynamic Wave Moduli, Exact Rayleigh Speed, FEM/SEM Mesh & Artificial Boundary
   Includes real-time 60-FPS physics-driven HTML5 Canvas animations + vector SVG/CSV export
   ========================================================================== */
(function () {
  "use strict";

  const G_ACC = 9.80665;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  /* ------------------------------------------------------------------------
     1. Exact Ground-Motion, Nigam-Jennings (1969) & FFT Kernels
     ------------------------------------------------------------------------ */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildPresetRecord(kind) {
    const dt = 0.01;
    if (kind === "ricker") {
      const n = 800;
      const fp = 2.0;
      const t0 = 1.2;
      const acc = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const tau = i * dt - t0;
        const u = Math.PI * fp * tau;
        const u2 = u * u;
        acc[i] = 0.35 * (1 - 2 * u2) * Math.exp(-u2);
      }
      return {
        dt,
        acc,
        labelEn: "Ricker Wavelet Pulse (fp = 2.0 Hz, PGA = 0.350g)",
        labelZh: "Ricker子波标准脉冲（fp=2.0Hz，PGA=0.350g）"
      };
    }

    if (kind === "nearfault") {
      const n = 2000;
      const rand = mulberry32(20260814);
      const acc = new Float64Array(n);
      const tp = 1.35;
      const tPeak = 4.6;
      for (let i = 0; i < n; i++) {
        const t = i * dt;
        const env = t < 0.8 ? 0 : Math.pow((t - 0.8) / 3.8, 1.7) * Math.exp(-(t - 0.8) / 3.1);
        const tau = (t - tPeak) / (0.48 * tp);
        const pulse = 0.29 * Math.sin((2 * Math.PI * (t - tPeak)) / tp) * Math.exp(-tau * tau);
        const n1 = (rand() + rand() + rand() - 1.5) * 0.65;
        const hf =
          env *
          (0.14 * Math.sin(2 * Math.PI * 3.4 * t + 0.4) +
            0.11 * Math.sin(2 * Math.PI * 6.1 * t + 1.3) +
            0.08 * Math.sin(2 * Math.PI * 9.7 * t + 2.1) +
            0.16 * n1);
        acc[i] = pulse + hf;
      }
      for (let i = 0; i < n; i++) {
        if (i < 60) acc[i] *= i / 60;
        if (i > n - 150) acc[i] *= (n - 1 - i) / 150;
      }
      let mx = 0;
      for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(acc[i]));
      for (let i = 0; i < n; i++) acc[i] *= 0.42 / (mx || 1);
      return {
        dt,
        acc,
        labelEn: "Synthetic Near-Fault Pulse-Like Broadband Motion (Tp ≈ 1.35 s, PGA = 0.420g)",
        labelZh: "近断层脉冲型宽频合成地震动（Tp≈1.35s，PGA=0.420g）"
      };
    }

    const n = 2500;
    const rand = mulberry32(19950117);
    const acc = new Float64Array(n);
    const freqs = [0.65, 1.15, 1.85, 2.7, 3.9, 5.4, 7.6, 10.8, 14.2];
    const amps = [0.05, 0.09, 0.14, 0.17, 0.15, 0.11, 0.08, 0.05, 0.03];
    const phases = freqs.map(() => rand() * 2 * Math.PI);
    for (let i = 0; i < n; i++) {
      const t = i * dt;
      const env = t < 1.0 ? 0 : Math.pow((t - 1.0) / 5.2, 1.85) * Math.exp(-(t - 1.0) / 4.3);
      let s = (rand() + rand() - 1.0) * 0.14;
      for (let k = 0; k < freqs.length; k++) {
        s += amps[k] * Math.sin(2 * Math.PI * freqs[k] * t + phases[k]);
      }
      acc[i] = env * s;
    }
    let mx = 0;
    for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(acc[i]));
    for (let i = 0; i < n; i++) acc[i] *= 0.24 / (mx || 1);
    return {
      dt,
      acc,
      labelEn: "Synthetic Far-Field Broadband Motion (25 s, PGA = 0.240g)",
      labelZh: "远场宽频合成地震动时程（25s，PGA=0.240g）"
    };
  }

  function parseAccelerationText(rawText, defaultDt, unitScaleToG) {
    const text = String(rawText || "").trim();
    if (!text) return null;
    const lines = text.split(/\r?\n/);
    let dt = Number(defaultDt) > 0 ? Number(defaultDt) : 0.01;
    let startLine = 0;
    let isAt2 = false;

    for (let i = 0; i < Math.min(12, lines.length); i++) {
      const ln = lines[i];
      const mDt = ln.match(/DT\s*=\s*([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/i);
      if (mDt && /NPTS|AT2|PEER|ACCEL|SEC/i.test(lines.slice(0, 12).join(" "))) {
        dt = parseFloat(mDt[1]);
        startLine = i + 1;
        isAt2 = true;
        break;
      }
    }

    const values = [];
    if (isAt2) {
      for (let i = startLine; i < lines.length; i++) {
        const tokens = lines[i].trim().split(/[\s,;]+/);
        for (let j = 0; j < tokens.length; j++) {
          if (!tokens[j]) continue;
          const v = Number(tokens[j]);
          if (Number.isFinite(v)) values.push(v * unitScaleToG);
        }
      }
    } else {
      const numericRows = [];
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i].trim();
        if (!ln || ln.startsWith("#") || ln.startsWith("%") || ln.startsWith("//")) continue;
        const parts = ln.split(/[\s,;\t]+/).filter(Boolean);
        const nums = parts.map(Number);
        if (nums.length && nums.every(Number.isFinite)) numericRows.push(nums);
      }
      if (!numericRows.length) return null;
      const allTwoCol =
        numericRows.length >= 20 &&
        numericRows.every((r) => r.length === 2) &&
        numericRows[1][0] > numericRows[0][0] &&
        numericRows[2][0] > numericRows[1][0];
      if (allTwoCol) {
        const inferredDt = numericRows[1][0] - numericRows[0][0];
        if (inferredDt > 1e-5 && inferredDt < 2.0) dt = inferredDt;
        for (let i = 0; i < numericRows.length; i++) values.push(numericRows[i][1] * unitScaleToG);
      } else {
        for (let i = 0; i < numericRows.length; i++) {
          for (let j = 0; j < numericRows[i].length; j++) {
            values.push(numericRows[i][j] * unitScaleToG);
          }
        }
      }
    }

    if (values.length < 16) return null;
    const cap = Math.min(values.length, 60000);
    const arr = new Float64Array(cap);
    for (let i = 0; i < cap; i++) arr[i] = values[i];
    return { dt, acc: arr, isAt2 };
  }

  function computeNigamJennings(accG, dt, zeta, periods) {
    const n = accG.length;
    const nP = periods.length;
    const saG = new Float64Array(nP);
    const psvCms = new Float64Array(nP);
    const sdCm = new Float64Array(nP);

    const ag = new Float64Array(n);
    let pgaM = 0;
    for (let i = 0; i < n; i++) {
      const val = accG[i] * G_ACC;
      ag[i] = val;
      if (Math.abs(val) > pgaM) pgaM = Math.abs(val);
    }

    const z = Math.min(Math.max(zeta, 0.0005), 0.99);
    const sqrt1z2 = Math.sqrt(1 - z * z);

    for (let p = 0; p < nP; p++) {
      const T = periods[p];
      if (T <= 1e-4) {
        saG[p] = pgaM / G_ACC;
        psvCms[p] = 0;
        sdCm[p] = 0;
        continue;
      }
      const nSub = T < 25 * dt ? Math.min(40, Math.max(1, Math.ceil((25 * dt) / T))) : 1;
      const h = dt / nSub;

      const w = (2 * Math.PI) / T;
      const wd = w * sqrt1z2;
      const w2 = w * w;
      const zw = z * w;
      const expTerm = Math.exp(-zw * h);
      const sinWd = Math.sin(wd * h);
      const cosWd = Math.cos(wd * h);

      const A11 = expTerm * ((zw / wd) * sinWd + cosWd);
      const A12 = (expTerm / wd) * sinWd;
      const A21 = -expTerm * (w2 / wd) * sinWd;
      const A22 = expTerm * (cosWd - (zw / wd) * sinWd);

      const k1 = (2 * z * z - 1) / (w2 * h);
      const k3 = 1 / w2;
      const k4 = (2 * z) / (w2 * w * h);

      const B11 = expTerm * ((k1 + z / w) * (sinWd / wd) + (k4 + k3) * cosWd) - k4;
      const B12 = -expTerm * (k1 * (sinWd / wd) + k4 * cosWd) - k3 + k4;
      const B21 =
        expTerm *
          ((k1 + z / w) * (cosWd - (zw / wd) * sinWd) - (k4 + k3) * (wd * sinWd + zw * cosWd)) +
        k3 / h;
      const B22 =
        -expTerm * (k1 * (cosWd - (zw / wd) * sinWd) - k4 * (wd * sinWd + zw * cosWd)) - k3 / h;

      let u = 0;
      let v = 0;
      let maxU = 0;
      let maxAbsAcc = 0;

      if (nSub === 1) {
        for (let i = 0; i < n - 1; i++) {
          const a0 = ag[i];
          const a1 = ag[i + 1];
          const uNext = A11 * u + A12 * v + B11 * a0 + B12 * a1;
          const vNext = A21 * u + A22 * v + B21 * a0 + B22 * a1;
          u = uNext;
          v = vNext;
          const absU = Math.abs(u);
          if (absU > maxU) maxU = absU;
          const absAtot = Math.abs(2 * zw * v + w2 * u);
          if (absAtot > maxAbsAcc) maxAbsAcc = absAtot;
        }
      } else {
        const invSub = 1 / nSub;
        for (let i = 0; i < n - 1; i++) {
          const baseA = ag[i];
          const dA = (ag[i + 1] - baseA) * invSub;
          for (let s = 0; s < nSub; s++) {
            const a0 = baseA + dA * s;
            const a1 = a0 + dA;
            const uNext = A11 * u + A12 * v + B11 * a0 + B12 * a1;
            const vNext = A21 * u + A22 * v + B21 * a0 + B22 * a1;
            u = uNext;
            v = vNext;
            const absU = Math.abs(u);
            if (absU > maxU) maxU = absU;
            const absAtot = Math.abs(2 * zw * v + w2 * u);
            if (absAtot > maxAbsAcc) maxAbsAcc = absAtot;
          }
        }
      }

      sdCm[p] = maxU * 100;
      psvCms[p] = maxU * w * 100;
      saG[p] = maxAbsAcc / G_ACC;
    }

    return { periods, saG, psvCms, sdCm };
  }

  // Compute SDOF displacement trace u(t) at a single period T for live shaking-table animation
  function computeSingleSdofTrace(accG, dt, zeta, T) {
    const n = accG.length;
    const uArr = new Float64Array(n);
    const w = (2 * Math.PI) / Math.max(0.05, T);
    const z = Math.min(Math.max(zeta, 0.005), 0.9);
    const wd = w * Math.sqrt(1 - z * z);
    const w2 = w * w;
    const zw = z * w;
    const expTerm = Math.exp(-zw * dt);
    const sinWd = Math.sin(wd * dt);
    const cosWd = Math.cos(wd * dt);

    const A11 = expTerm * ((zw / wd) * sinWd + cosWd);
    const A12 = (expTerm / wd) * sinWd;
    const A21 = -expTerm * (w2 / wd) * sinWd;
    const A22 = expTerm * (cosWd - (zw / wd) * sinWd);
    const k1 = (2 * z * z - 1) / (w2 * dt);
    const k3 = 1 / w2;
    const k4 = (2 * z) / (w2 * w * dt);
    const B11 = expTerm * ((k1 + z / w) * (sinWd / wd) + (k4 + k3) * cosWd) - k4;
    const B12 = -expTerm * (k1 * (sinWd / wd) + k4 * cosWd) - k3 + k4;
    const B21 = expTerm * ((k1 + z / w) * (cosWd - (zw / wd) * sinWd) - (k4 + k3) * (wd * sinWd + zw * cosWd)) + k3 / dt;
    const B22 = -expTerm * (k1 * (cosWd - (zw / wd) * sinWd) - k4 * (wd * sinWd + zw * cosWd)) - k3 / dt;

    let u = 0, v = 0, maxU = 1e-8;
    for (let i = 0; i < n - 1; i++) {
      const a0 = accG[i] * G_ACC;
      const a1 = accG[i + 1] * G_ACC;
      const uNext = A11 * u + A12 * v + B11 * a0 + B12 * a1;
      const vNext = A21 * u + A22 * v + B21 * a0 + B22 * a1;
      u = uNext;
      v = vNext;
      uArr[i + 1] = u;
      if (Math.abs(u) > maxU) maxU = Math.abs(u);
    }
    return { uArr, maxU };
  }

  function analyzeTimeHistoryIMs(accG, dt) {
    const n = accG.length;
    const velCms = new Float64Array(n);
    const dispCm = new Float64Array(n);
    const husid = new Float64Array(n);

    let sumT = 0, sumA = 0, sumTT = 0, sumTA = 0;
    for (let i = 0; i < n; i++) {
      const ti = i * dt;
      sumT += ti;
      sumA += accG[i];
      sumTT += ti * ti;
      sumTA += ti * accG[i];
    }
    const denom = n * sumTT - sumT * sumT;
    const slope = Math.abs(denom) > 1e-18 ? (n * sumTA - sumT * sumA) / denom : 0;
    const intercept = (sumA - slope * sumT) / (n || 1);

    let pgaG = 0, pgvCms = 0, pgdCm = 0, cumE = 0;
    for (let i = 0; i < n; i++) {
      const ag = Math.abs(accG[i]);
      if (ag > pgaG) pgaG = ag;
      if (i > 0) {
        const t0 = (i - 1) * dt, t1 = i * dt;
        const a0 = (accG[i - 1] - (intercept + slope * t0)) * G_ACC * 100;
        const a1 = (accG[i] - (intercept + slope * t1)) * G_ACC * 100;
        velCms[i] = velCms[i - 1] + 0.5 * (a0 + a1) * dt;
        dispCm[i] = dispCm[i - 1] + 0.5 * (velCms[i - 1] + velCms[i]) * dt;
        const m0 = accG[i - 1] * G_ACC, m1 = accG[i] * G_ACC;
        cumE += 0.5 * (m0 * m0 + m1 * m1) * dt;
      }
      husid[i] = cumE;
      if (Math.abs(velCms[i]) > pgvCms) pgvCms = Math.abs(velCms[i]);
      if (Math.abs(dispCm[i]) > pgdCm) pgdCm = Math.abs(dispCm[i]);
    }

    const ariasMs = (Math.PI / (2 * G_ACC)) * cumE;
    let t5 = 0, t95 = (n - 1) * dt;
    if (cumE > 0) {
      for (let i = 1; i < n; i++) {
        const rPrev = husid[i - 1] / cumE, rCurr = husid[i] / cumE;
        if (rPrev < 0.05 && rCurr >= 0.05) {
          t5 = (i - 1 + (0.05 - rPrev) / Math.max(rCurr - rPrev, 1e-12)) * dt;
          break;
        }
      }
      for (let i = 1; i < n; i++) {
        const rPrev = husid[i - 1] / cumE, rCurr = husid[i] / cumE;
        if (rPrev < 0.95 && rCurr >= 0.95) {
          t95 = (i - 1 + (0.95 - rPrev) / Math.max(rCurr - rPrev, 1e-12)) * dt;
          break;
        }
      }
    }
    return { pgaG, pgaGal: pgaG * G_ACC * 100, pgvCms, pgdCm, ariasMs, d595: Math.max(0, t95 - t5), t5, t95, velCms, dispCm };
  }

  function computeFourierSpectrum(accG, dt) {
    let m = 1;
    const target = Math.min(Math.max(accG.length, 512), 32768);
    while (m < target) m <<= 1;
    const re = new Float64Array(m);
    const im = new Float64Array(m);
    const copyLen = Math.min(accG.length, m);
    for (let i = 0; i < copyLen; i++) re[i] = accG[i];

    let j = 0;
    for (let i = 0; i < m; i++) {
      if (i < j) { const tr = re[i]; re[i] = re[j]; re[j] = tr; }
      let k = m >> 1;
      while (k >= 1 && j >= k) { j -= k; k >>= 1; }
      j += k;
    }
    for (let len = 2; len <= m; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wlenRe = Math.cos(ang), wlenIm = Math.sin(ang);
      const half = len >> 1;
      for (let i = 0; i < m; i += len) {
        let wRe = 1, wIm = 0;
        for (let k = 0; k < half; k++) {
          const uRe = re[i + k], uIm = im[i + k];
          const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
          const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
          re[i + k] = uRe + vRe; im[i + k] = uIm + vIm;
          re[i + k + half] = uRe - vRe; im[i + k + half] = uIm - vIm;
          const nwRe = wRe * wlenRe - wIm * wlenIm;
          wIm = wRe * wlenIm + wIm * wlenRe; wRe = nwRe;
        }
      }
    }
    const df = 1 / (m * dt);
    const maxFreq = Math.min(25, 0.5 / dt);
    const nBins = Math.max(2, Math.floor(maxFreq / df));
    const freqs = new Float64Array(nBins);
    const amps = new Float64Array(nBins);
    for (let i = 1; i <= nBins; i++) {
      freqs[i - 1] = i * df;
      amps[i - 1] = Math.hypot(re[i], im[i]) * dt;
    }
    return { freqs, amps };
  }

  /* ------------------------------------------------------------------------
     2. GB 50011-2010 (2016 Ed.) & ASCE 7-22 Design Response Spectrum Kernel
     ------------------------------------------------------------------------ */
  const GB_TG_TABLE = {
    1: { I0: 0.20, I1: 0.25, II: 0.35, III: 0.45, IV: 0.65 },
    2: { I0: 0.25, I1: 0.30, II: 0.40, III: 0.55, IV: 0.75 },
    3: { I0: 0.30, I1: 0.35, II: 0.45, III: 0.65, IV: 0.90 }
  };

  const GB_ALPHA_MAX = {
    "6_005": { freq: 0.04, basic: 0.12, rare: 0.28 },
    "7_010": { freq: 0.08, basic: 0.23, rare: 0.50 },
    "7_015": { freq: 0.12, basic: 0.34, rare: 0.72 },
    "8_020": { freq: 0.16, basic: 0.45, rare: 0.90 },
    "8_030": { freq: 0.24, basic: 0.68, rare: 1.20 },
    "9_040": { freq: 0.32, basic: 0.90, rare: 1.40 }
  };

  function getGb50011Tg(grpKey, siteKey, lvlKey) {
    const baseTg = GB_TG_TABLE[grpKey][siteKey];
    return lvlKey === "rare" ? Number((baseTg + 0.05).toFixed(2)) : baseTg;
  }

  function evalGb50011Alpha(T, alphaMax, Tg, zeta) {
    const z = Math.max(0.005, Math.min(zeta, 0.3));
    const gamma = 0.9 + (0.05 - z) / (0.3 + 6 * z);
    const eta1 = Math.max(0, 0.02 + (0.05 - z) / (4 + 32 * z));
    const eta2 = Math.max(0.55, 1 + (0.05 - z) / (0.08 + 1.6 * z));
    if (T <= 0) return 0.45 * alphaMax;
    if (T < 0.1) return (0.45 + ((eta2 - 0.45) / 0.1) * T) * alphaMax;
    if (T <= Tg) return eta2 * alphaMax;
    if (T <= 5 * Tg) return Math.pow(Tg / T, gamma) * eta2 * alphaMax;
    return Math.max(0, (eta2 * Math.pow(0.2, gamma) - eta1 * (T - 5 * Tg)) * alphaMax);
  }

  function evalAsce7Sa(T, sds, sd1, tl) {
    const ts = sd1 / Math.max(sds, 1e-4);
    const t0 = 0.2 * ts;
    if (T <= 0) return 0.4 * sds;
    if (T < t0) return sds * (0.4 + (0.6 * T) / Math.max(t0, 1e-4));
    if (T <= ts) return sds;
    if (T <= tl) return sd1 / T;
    return (sd1 * tl) / (T * T);
  }

  /* ------------------------------------------------------------------------
     3. 1D Layered Viscoelastic SH-Wave Transfer Matrix & GB 50011 Site Class
     ------------------------------------------------------------------------ */
  function cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cSub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cMul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cDiv(a, b) {
    const den = b[0] * b[0] + b[1] * b[1] || 1e-30;
    return [(a[0] * b[0] + a[1] * b[1]) / den, (a[1] * b[0] - a[0] * b[1]) / den];
  }
  function cSqrt(a) {
    const r = Math.hypot(a[0], a[1]);
    return [Math.sqrt(0.5 * (r + a[0])), (a[1] >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, 0.5 * (r - a[0])))];
  }
  function cCos(z) { return [Math.cos(z[0]) * Math.cosh(z[1]), -Math.sin(z[0]) * Math.sinh(z[1])]; }
  function cSin(z) { return [Math.sin(z[0]) * Math.cosh(z[1]), Math.cos(z[0]) * Math.sinh(z[1])]; }

  function solve1DSiteTransfer(layers, rock, freqs) {
    const rockVs = Math.max(100, Number(rock.vs) || 800);
    const rockRho = Math.max(1200, Number(rock.rho) || 2350);
    const rockXi = Math.max(0.001, (Number(rock.xi) || 1.0) / 100);

    let rem30 = 30.0, tt30 = 0, totalProfileDepth = 0, ttTotal = 0;
    for (let i = 0; i < layers.length; i++) {
      const h = Math.max(0.1, Number(layers[i].h) || 1);
      const vs = Math.max(30, Number(layers[i].vs) || 150);
      totalProfileDepth += h;
      ttTotal += h / vs;
      if (rem30 > 0) { const dh = Math.min(rem30, h); tt30 += dh / vs; rem30 -= dh; }
    }
    if (rem30 > 0) tt30 += rem30 / rockVs;
    const vs30 = 30.0 / (tt30 || 1);

    let overburdenIdxEnd = layers.length;
    if (rockVs >= 500) {
      while (overburdenIdxEnd > 0) {
        const lyVs = Math.max(30, Number(layers[overburdenIdxEnd - 1].vs) || 150);
        if (lyVs > 500) overburdenIdxEnd--;
        else break;
      }
    }
    let dz = 0;
    for (let i = 0; i < overburdenIdxEnd; i++) dz += Math.max(0.1, Number(layers[i].h) || 1);

    const d0 = Math.min(dz, 20.0);
    let rem20 = d0, tt20 = 0;
    for (let i = 0; i < overburdenIdxEnd && rem20 > 0; i++) {
      const dh = Math.min(rem20, Math.max(0.1, Number(layers[i].h) || 1));
      tt20 += dh / Math.max(30, Number(layers[i].vs) || 150);
      rem20 -= dh;
    }
    const topRockVs = overburdenIdxEnd < layers.length ? Math.max(30, Number(layers[overburdenIdxEnd].vs) || rockVs) : rockVs;
    const vse = d0 > 0 ? d0 / tt20 : topRockVs;

    let gbClass = "II";
    if (dz === 0) gbClass = topRockVs > 800 ? "I₀" : "I₁";
    else if (vse > 500) gbClass = "I₁";
    else if (vse > 250) gbClass = dz < 5 ? "I₁" : "II";
    else if (vse > 150) {
      if (dz < 3) gbClass = "I₁";
      else if (dz <= 50) gbClass = "II";
      else gbClass = "III";
    } else {
      if (dz < 3) gbClass = "I₁";
      else if (dz <= 15) gbClass = "II";
      else if (dz <= 80) gbClass = "III";
      else gbClass = "IV";
    }

    let nehrp = "D";
    if (vs30 > 1500) nehrp = "A";
    else if (vs30 > 760) nehrp = "B";
    else if (vs30 > 360) nehrp = "C";
    else if (vs30 >= 180) nehrp = "D";
    else nehrp = "E";

    const T0 = 4 * ttTotal;
    const f0 = T0 > 0 ? 1 / T0 : 0;

    const nF = freqs.length;
    const hOutcrop = new Float64Array(nF);
    const hWithin = new Float64Array(nF);
    const gRock = [rockRho * rockVs * rockVs, 2 * rockXi * rockRho * rockVs * rockVs];
    const vsRockStar = cSqrt(cDiv(gRock, [rockRho, 0]));

    let peakIdx = 0, peakAmp = 1;
    for (let jf = 0; jf < nF; jf++) {
      const f = freqs[jf], w = 2 * Math.PI * f;
      let u = [1, 0], tau = [0, 0];
      for (let i = 0; i < layers.length; i++) {
        const h = Math.max(0.1, Number(layers[i].h) || 1);
        const vs = Math.max(30, Number(layers[i].vs) || 150);
        const rho = Math.max(1000, Number(layers[i].rho) || 1900);
        const xi = Math.max(0.001, (Number(layers[i].xi) || 3.0) / 100);
        const gStar = [rho * vs * vs, 2 * xi * rho * vs * vs];
        const vsStar = cSqrt(cDiv(gStar, [rho, 0]));
        const kStar = cDiv([w, 0], vsStar);
        const kh = [kStar[0] * h, kStar[1] * h];
        const cosKh = cCos(kh), sinKh = cSin(kh), imp = cMul(gStar, kStar);
        const uNext = cAdd(cMul(cosKh, u), cMul(cDiv(sinKh, imp), tau));
        const tauNext = cAdd(cMul([-imp[0], -imp[1]], cMul(sinKh, u)), cMul(cosKh, tau));
        u = uNext; tau = tauNext;
      }
      hWithin[jf] = 1 / Math.max(Math.hypot(u[0], u[1]), 1e-8);
      const kRock = cDiv([w, 0], vsRockStar);
      const impRock = cMul(gRock, kRock);
      const ratio = cDiv(tau, impRock);
      const twoAinc = cSub(u, [-ratio[1], ratio[0]]);
      const magOutcrop = 1 / Math.max(Math.hypot(twoAinc[0], twoAinc[1]), 1e-8);
      hOutcrop[jf] = magOutcrop;
      if (magOutcrop > peakAmp) { peakAmp = magOutcrop; peakIdx = jf; }
    }

    let peakFreq = freqs[peakIdx] || 0;
    if (peakIdx > 0 && peakIdx < nF - 1) {
      const y1 = hOutcrop[peakIdx - 1], y2 = hOutcrop[peakIdx], y3 = hOutcrop[peakIdx + 1];
      const denom = y1 - 2 * y2 + y3;
      if (Math.abs(denom) > 1e-12 && y2 >= y1 && y2 >= y3) {
        const delta = (0.5 * (y1 - y3)) / denom;
        peakFreq = freqs[peakIdx] + delta * (freqs[peakIdx + 1] - freqs[peakIdx]);
        peakAmp = y2 - 0.25 * (y1 - y3) * delta;
      }
    }

    // Compute exact depth-dependent complex SH displacement profile U(z) at f = peakFreq for live animation
    const nDepthPts = 36;
    const depthZ = new Float64Array(nDepthPts + 1);
    const depthURe = new Float64Array(nDepthPts + 1);
    const depthUIm = new Float64Array(nDepthPts + 1);
    const wPeak = 2 * Math.PI * Math.max(0.2, peakFreq);
    let uCur = [1, 0], tauCur = [0, 0], zAcc = 0;
    const segs = [];
    for (let i = 0; i < layers.length; i++) {
      const h = Math.max(0.1, Number(layers[i].h) || 1);
      const vs = Math.max(30, Number(layers[i].vs) || 150);
      const rho = Math.max(1000, Number(layers[i].rho) || 1900);
      const xi = Math.max(0.001, (Number(layers[i].xi) || 3.0) / 100);
      const gStar = [rho * vs * vs, 2 * xi * rho * vs * vs];
      const vsStar = cSqrt(cDiv(gStar, [rho, 0]));
      const kStar = cDiv([wPeak, 0], vsStar);
      const imp = cMul(gStar, kStar);
      segs.push({ z0: zAcc, z1: zAcc + h, u0: uCur, tau0: tauCur, kStar, imp });
      const kh = [kStar[0] * h, kStar[1] * h];
      const cosKh = cCos(kh), sinKh = cSin(kh);
      const uNext = cAdd(cMul(cosKh, uCur), cMul(cDiv(sinKh, imp), tauCur));
      const tauNext = cAdd(cMul([-imp[0], -imp[1]], cMul(sinKh, uCur)), cMul(cosKh, tauCur));
      uCur = uNext; tauCur = tauNext; zAcc += h;
    }
    for (let j = 0; j <= nDepthPts; j++) {
      const z = (j / nDepthPts) * Math.max(1, zAcc);
      depthZ[j] = z;
      let seg = segs[segs.length - 1];
      for (let s = 0; s < segs.length; s++) {
        if (z <= segs[s].z1 + 1e-6) { seg = segs[s]; break; }
      }
      const dzLocal = Math.max(0, z - seg.z0);
      const kz = [seg.kStar[0] * dzLocal, seg.kStar[1] * dzLocal];
      const uAtZ = cAdd(cMul(cCos(kz), seg.u0), cMul(cDiv(cSin(kz), seg.imp), seg.tau0));
      depthURe[j] = uAtZ[0];
      depthUIm[j] = uAtZ[1];
    }

    return { vs30, vse, dz, totalDepth: totalProfileDepth, gbClass, nehrp, T0, f0, peakAmp, peakFreq, hOutcrop, hWithin, depthZ, depthURe, depthUIm };
  }

  /* ------------------------------------------------------------------------
     4. Wind-Turbine Tower-RNA-SSI Finite-Element Eigen-Solver & 1P/3P Campbell
        (20-element Hermitian Euler-Bernoulli + P-Delta + RNA Inertia + Arany/Gazetas SSI)
     ------------------------------------------------------------------------ */
  function solveWindTurbineModal(cfg) {
    const H = Math.max(20, Number(cfg.H) || 87.6);
    const Db = Math.max(1.5, Number(cfg.Db) || 6.0);
    const tb = Math.max(0.006, (Number(cfg.tb) || 35.1) / 1000);
    const Dt = Math.max(1.0, Number(cfg.Dt) || 3.87);
    const tt = Math.max(0.005, (Number(cfg.tt) || 24.7) / 1000);
    const mRna = Math.max(5000, (Number(cfg.mRna) || 350) * 1000);
    const Es = 210e9;
    const rhoEff = 8500; // Effective steel density incl. flanges/bolts/internals (Jonkman et al. 2009)

    const Ne = 20;
    const nDof = 2 * (Ne + 1);
    const le = H / Ne;

    const elemI = new Float64Array(Ne);
    const elemMassLen = new Float64Array(Ne);
    let towerMass = 0;

    for (let e = 0; e < Ne; e++) {
      const s = (e + 0.5) / Ne;
      const D = Db + (Dt - Db) * s;
      const t = Math.min(0.42 * D, tb + (tt - tb) * s);
      const Di = D - 2 * t;
      const A = (Math.PI / 4) * (D * D - Di * Di);
      elemI[e] = (Math.PI / 64) * (Math.pow(D, 4) - Math.pow(Di, 4));
      elemMassLen[e] = rhoEff * A;
      towerMass += rhoEff * A * le;
    }

    const elemP = new Float64Array(Ne);
    let cumAbove = mRna * G_ACC;
    for (let e = Ne - 1; e >= 0; e--) {
      const wElem = elemMassLen[e] * le * G_ACC;
      elemP[e] = cumAbove + 0.5 * wElem;
      cumAbove += wElem;
    }

    function runModal(ssiSprings) {
      const K = Array.from({ length: nDof }, () => new Float64Array(nDof));
      const M = Array.from({ length: nDof }, () => new Float64Array(nDof));
      const L = le, L2 = L * L, L3 = L2 * L;

      for (let e = 0; e < Ne; e++) {
        const cE = (Es * elemI[e]) / L3;
        const cG = elemP[e] / (30 * L);
        const cM = (elemMassLen[e] * L) / 420;
        const ke = [
          [12 * cE - 36 * cG, 6 * L * cE - 3 * L * cG, -12 * cE + 36 * cG, 6 * L * cE - 3 * L * cG],
          [6 * L * cE - 3 * L * cG, 4 * L2 * cE - 4 * L2 * cG, -6 * L * cE + 3 * L * cG, 2 * L2 * cE + L2 * cG],
          [-12 * cE + 36 * cG, -6 * L * cE + 3 * L * cG, 12 * cE - 36 * cG, -6 * L * cE + 3 * L * cG],
          [6 * L * cE - 3 * L * cG, 2 * L2 * cE + L2 * cG, -6 * L * cE + 3 * L * cG, 4 * L2 * cE - 4 * L2 * cG]
        ];
        const me = [
          [156 * cM, 22 * L * cM, 54 * cM, -13 * L * cM],
          [22 * L * cM, 4 * L2 * cM, 13 * L * cM, -3 * L2 * cM],
          [54 * cM, 13 * L * cM, 156 * cM, -22 * L * cM],
          [-13 * L * cM, -3 * L2 * cM, -22 * L * cM, 4 * L2 * cM]
        ];
        const idx = 2 * e;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            K[idx + r][idx + c] += ke[r][c];
            M[idx + r][idx + c] += me[r][c];
          }
        }
      }

      const topW = 2 * Ne, topTh = 2 * Ne + 1;
      const eHub = 1.9;
      M[topW][topW] += mRna;
      M[topW][topTh] += mRna * eHub;
      M[topTh][topW] += mRna * eHub;
      M[topTh][topTh] += mRna * (eHub * eHub + 4.0);

      const activeIdx = [];
      if (!ssiSprings) {
        for (let i = 2; i < nDof; i++) activeIdx.push(i);
      } else {
        K[0][0] += ssiSprings.KL;
        K[1][1] += ssiSprings.KR;
        K[0][1] += ssiSprings.KLR || 0;
        K[1][0] += ssiSprings.KLR || 0;
        M[0][0] += towerMass * 0.05;
        M[1][1] += towerMass * 0.05;
        for (let i = 0; i < nDof; i++) activeIdx.push(i);
      }

      const m = activeIdx.length;
      const Ka = Array.from({ length: m }, (_, r) => {
        const row = new Float64Array(m);
        for (let c = 0; c < m; c++) row[c] = K[activeIdx[r]][activeIdx[c]];
        return row;
      });
      const Ma = Array.from({ length: m }, (_, r) => {
        const row = new Float64Array(m);
        for (let c = 0; c < m; c++) row[c] = M[activeIdx[r]][activeIdx[c]];
        return row;
      });

      function solveLinear(Aorig, bOrig) {
        const A = Aorig.map((r) => Float64Array.from(r));
        const b = Float64Array.from(bOrig);
        for (let k = 0; k < m; k++) {
          let piv = k, mx = Math.abs(A[k][k]);
          for (let i = k + 1; i < m; i++) {
            if (Math.abs(A[i][k]) > mx) { mx = Math.abs(A[i][k]); piv = i; }
          }
          if (piv !== k) { const tmp = A[k]; A[k] = A[piv]; A[piv] = tmp; const tbv = b[k]; b[k] = b[piv]; b[piv] = tbv; }
          const akk = A[k][k] || 1e-18;
          for (let i = k + 1; i < m; i++) {
            const f = A[i][k] / akk;
            for (let j = k + 1; j < m; j++) A[i][j] -= f * A[k][j];
            b[i] -= f * b[k];
          }
        }
        const x = new Float64Array(m);
        for (let i = m - 1; i >= 0; i--) {
          let s = b[i];
          for (let j = i + 1; j < m; j++) s -= A[i][j] * x[j];
          x[i] = s / (A[i][i] || 1e-18);
        }
        return x;
      }

      function matVec(Mat, v) {
        const out = new Float64Array(m);
        for (let r = 0; r < m; r++) {
          let s = 0;
          for (let c = 0; c < m; c++) s += Mat[r][c] * v[c];
          out[r] = s;
        }
        return out;
      }
      function dot(a, b) { let s = 0; for (let i = 0; i < m; i++) s += a[i] * b[i]; return s; }

      let v1 = new Float64Array(m);
      for (let i = 0; i < m; i += 2) v1[i] = (i + 1) / m;
      let w2_1 = 1;
      for (let it = 0; it < 16; it++) {
        const y = solveLinear(Ka, matVec(Ma, v1));
        const normM = Math.sqrt(Math.max(1e-30, dot(y, matVec(Ma, y))));
        for (let i = 0; i < m; i++) v1[i] = y[i] / normM;
        w2_1 = dot(v1, matVec(Ka, v1));
      }

      let v2 = new Float64Array(m);
      for (let i = 0; i < m; i += 2) v2[i] = Math.sin((Math.PI * (i + 1)) / m);
      let w2_2 = 1;
      for (let it = 0; it < 20; it++) {
        const p1 = dot(v2, matVec(Ma, v1));
        for (let i = 0; i < m; i++) v2[i] -= p1 * v1[i];
        const y = solveLinear(Ka, matVec(Ma, v2));
        const p2 = dot(y, matVec(Ma, v1));
        for (let i = 0; i < m; i++) y[i] -= p2 * v1[i];
        const normM = Math.sqrt(Math.max(1e-30, dot(y, matVec(Ma, y))));
        for (let i = 0; i < m; i++) v2[i] = y[i] / normM;
        w2_2 = dot(v2, matVec(Ka, v2));
      }

      const full1 = new Float64Array(nDof);
      const full2 = new Float64Array(nDof);
      for (let i = 0; i < m; i++) { full1[activeIdx[i]] = v1[i]; full2[activeIdx[i]] = v2[i]; }
      const zNodes = new Float64Array(Ne + 1);
      const shape1 = new Float64Array(Ne + 1);
      const shape2 = new Float64Array(Ne + 1);
      let max1 = 0, max2 = 0;
      for (let n = 0; n <= Ne; n++) {
        zNodes[n] = (n / Ne) * H;
        shape1[n] = full1[2 * n];
        shape2[n] = full2[2 * n];
        if (Math.abs(shape1[n]) > max1) max1 = Math.abs(shape1[n]);
        if (Math.abs(shape2[n]) > max2) max2 = Math.abs(shape2[n]);
      }
      const sgn1 = shape1[Ne] >= 0 ? 1 : -1;
      const sgn2 = shape2[Ne] >= 0 ? 1 : -1;
      for (let n = 0; n <= Ne; n++) {
        shape1[n] = (sgn1 * shape1[n]) / (max1 || 1);
        shape2[n] = (sgn2 * shape2[n]) / (max2 || 1);
      }

      return {
        f1: Math.sqrt(Math.max(0, w2_1)) / (2 * Math.PI),
        f2: Math.sqrt(Math.max(0, w2_2)) / (2 * Math.PI),
        zNodes,
        shape1,
        shape2
      };
    }

    const fb = runModal(null);
    const vsSoil = Math.max(60, Number(cfg.vsSoil) || 220);
    const rhoSoil = 1950;
    const Gs = rhoSoil * vsSoil * vsSoil;
    const nuS = 0.35;
    const Esoil = 2 * Gs * (1 + nuS);

    let springs = null;
    if (cfg.fndType === "footing") {
      // Gazetas (1991) circular gravity spread foundation (Rf = 1.6 * Db)
      const Rf = 1.55 * Db;
      springs = {
        KL: (8 * Gs * Rf) / (2 - nuS),
        KR: (8 * Gs * Math.pow(Rf, 3)) / (3 * (1 - nuS)),
        KLR: 0
      };
    } else {
      // Arany et al. (2016) / Randolph flexible embedded monopile (Dp = Db, tp = 1.6*tb)
      const Dp = Db;
      const tp = Math.max(0.045, 1.6 * tb);
      const Ip = (Math.PI / 64) * (Math.pow(Dp, 4) - Math.pow(Dp - 2 * tp, 4));
      const EpEq = (Es * Ip) / ((Math.PI / 64) * Math.pow(Dp, 4));
      springs = {
        KL: 1.06 * Esoil * Dp * Math.pow(EpEq / Esoil, 0.21),
        KR: 0.15 * Esoil * Math.pow(Dp, 3) * Math.pow(EpEq / Esoil, 0.75),
        KLR: -0.22 * Esoil * Math.pow(Dp, 2) * Math.pow(EpEq / Esoil, 0.50)
      };
    }
    const ssi = cfg.fndType === "fixed" ? fb : runModal(springs);

    const rpmMin = Math.max(1, Number(cfg.rpmMin) || 6.9);
    const rpmMax = Math.max(rpmMin + 0.5, Number(cfg.rpmMax) || 12.1);
    const f1Pmax = rpmMax / 60;
    const f3Pmin = (3 * rpmMin) / 60;
    const f3Pmax = (3 * rpmMax) / 60;
    const f1Pmin = rpmMin / 60;
    const fActive = ssi.f1;

    // DNV-ST-0126 +/- 10% exclusion criterion
    let regime = "soft-stiff";
    let safe = true;
    if (fActive < 0.9 * f1Pmin) {
      regime = "soft-soft";
      safe = true;
    } else if (fActive <= 1.1 * f1Pmax) {
      regime = "1P-resonance";
      safe = false;
    } else if (fActive < 0.9 * f3Pmin) {
      regime = "soft-stiff";
      safe = true;
    } else if (fActive <= 1.1 * f3Pmax) {
      regime = "3P-resonance";
      safe = false;
    } else {
      regime = "stiff-stiff";
      safe = true;
    }

    return {
      towerMassT: towerMass / 1000,
      fb,
      ssi,
      ssiDropPct: ((ssi.f1 / fb.f1 - 1) * 100),
      rpmMin,
      rpmMax,
      f1Pmin,
      f1Pmax,
      f3Pmin,
      f3Pmax,
      regime,
      safe
    };
  }

  /* ------------------------------------------------------------------------
     5. Earthquake Source Scaling & Aki-Richards (2002) Focal Mechanism Kernel
     ------------------------------------------------------------------------ */
  const WC94_COEFFS = {
    SS:  { L: [-2.57, 0.62], W: [-0.76, 0.27], A: [-3.42, 0.90] },
    R:   { L: [-2.42, 0.58], W: [-1.61, 0.41], A: [-3.99, 0.98] },
    N:   { L: [-1.88, 0.50], W: [-1.14, 0.35], A: [-2.87, 0.82] },
    All: { L: [-2.44, 0.59], W: [-1.01, 0.32], A: [-3.49, 0.91] }
  };

  function inferFaultStyleFromRake(rakeDeg) {
    const r = ((rakeDeg + 180) % 360 + 360) % 360 - 180;
    if (r >= 45 && r <= 135) return "R";
    if (r <= -45 && r >= -135) return "N";
    return "SS";
  }

  function solveSourceScaling(mw, stressDropMpa, betaKms, muGpa, faultType) {
    const M0_Nm = Math.pow(10, 1.5 * mw + 9.1);
    const M0_dyncm = M0_Nm * 1e7;
    const wc = WC94_COEFFS[faultType] || WC94_COEFFS.All;
    const L_km = Math.pow(10, wc.L[0] + wc.L[1] * mw);
    const W_km = Math.pow(10, wc.W[0] + wc.W[1] * mw);
    const A_km2 = Math.pow(10, wc.A[0] + wc.A[1] * mw);
    const mu_Pa = Math.max(5, muGpa) * 1e9;
    const slip_m = M0_Nm / (mu_Pa * A_km2 * 1e6);
    const dSigma_Pa = Math.max(0.05, stressDropMpa) * 1e6;
    const beta_ms = Math.max(0.5, betaKms) * 1000;
    const r0_m = Math.pow((7 * M0_Nm) / (16 * dSigma_Pa), 1 / 3);
    const fc_Hz = (2.34 * beta_ms) / (2 * Math.PI * r0_m);
    const Es_J = (dSigma_Pa / (2 * mu_Pa)) * M0_Nm;
    return { M0_Nm, M0_dyncm, L_km, W_km, A_km2, slip_m, r0_km: r0_m / 1000, fc_Hz, Tc_s: 1 / fc_Hz, Es_J };
  }

  function solveFocalMechanism(strikeDeg, dipDeg, rakeDeg) {
    const phi = strikeDeg * DEG2RAD;
    const del = Math.max(0, Math.min(90, dipDeg)) * DEG2RAD;
    const lam = rakeDeg * DEG2RAD;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    const sinD = Math.sin(del), cosD = Math.cos(del);
    const sinL = Math.sin(lam), cosL = Math.cos(lam);

    const n = [-sinD * sinP, sinD * cosP, -cosD];
    const d = [cosL * cosP + cosD * sinL * sinP, cosL * sinP - cosD * sinL * cosP, -sinL * sinD];
    const sign2 = d[2] <= 0 ? 1 : -1;
    const n2 = [sign2 * d[0], sign2 * d[1], sign2 * d[2]];
    const d2 = [sign2 * n[0], sign2 * n[1], sign2 * n[2]];

    const del2 = Math.acos(Math.max(-1, Math.min(1, -n2[2])));
    const sinD2 = Math.sin(del2), cosD2 = Math.cos(del2);
    let phi2 = 0;
    if (sinD2 > 1e-7) {
      phi2 = Math.atan2(-n2[0], n2[1]);
      if (phi2 < 0) phi2 += 2 * Math.PI;
    }
    const s2 = [Math.cos(phi2), Math.sin(phi2), 0];
    const u2 = [cosD2 * Math.sin(phi2), -cosD2 * Math.cos(phi2), -sinD2];
    const lam2 = Math.atan2(
      d2[0] * u2[0] + d2[1] * u2[1] + d2[2] * u2[2],
      d2[0] * s2[0] + d2[1] * s2[1] + d2[2] * s2[2]
    );

    const B = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]];
    const invSqrt2 = 1 / Math.SQRT2;
    const T = [(n[0] + d[0]) * invSqrt2, (n[1] + d[1]) * invSqrt2, (n[2] + d[2]) * invSqrt2];
    const P = [(n[0] - d[0]) * invSqrt2, (n[1] - d[1]) * invSqrt2, (n[2] - d[2]) * invSqrt2];

    function axisTrendPlunge(vec) {
      const v = vec[2] >= 0 ? vec : [-vec[0], -vec[1], -vec[2]];
      let trend = Math.atan2(v[1], v[0]) * RAD2DEG;
      if (trend < 0) trend += 360;
      const plunge = Math.asin(Math.max(0, Math.min(1, v[2]))) * RAD2DEG;
      return { vec: v, trend, plunge };
    }

    const Mned = [
      [2 * n[0] * d[0], n[0] * d[1] + n[1] * d[0], n[0] * d[2] + n[2] * d[0]],
      [n[1] * d[0] + n[0] * d[1], 2 * n[1] * d[1], n[1] * d[2] + n[2] * d[1]],
      [n[2] * d[0] + n[0] * d[2], n[2] * d[1] + n[1] * d[2], 2 * n[2] * d[2]]
    ];
    const gcmt = { Mrr: Mned[2][2], Mtt: Mned[0][0], Mpp: Mned[1][1], Mrt: Mned[0][2], Mrp: -Mned[1][2], Mtp: -Mned[0][1] };

    return {
      n, d, n2, d2, B,
      plane2: { strike: (phi2 * RAD2DEG) % 360, dip: del2 * RAD2DEG, rake: lam2 * RAD2DEG },
      Tax: axisTrendPlunge(T), Pax: axisTrendPlunge(P), Bax: axisTrendPlunge(B), gcmt
    };
  }

  function renderBeachballSvg(mech, strike1, dip1, rake1, isZh) {
    const W = 430, H = 256, cx = 215, cy = 120, R = 84;
    function projectLower(v) {
      const z = Math.max(0, Math.min(1, v[2]));
      const h = Math.hypot(v[0], v[1]);
      if (h < 1e-10) return [cx, cy];
      const r = R * Math.sqrt(1 - z);
      return [cx + (r * v[1]) / h, cy - (r * v[0]) / h];
    }

    function buildQuadrantPath(signND) {
      const nEta = 64;
      const lowerPts = [], upperPts = [];
      const B = mech.B;
      function psiInterval(wz, bz) {
        if (Math.hypot(wz, bz) < 1e-12) return [0, Math.PI];
        if (Math.abs(wz) < 1e-12) return bz >= 0 ? [0, Math.PI] : null;
        let root = Math.atan2(-bz, wz);
        if (root < 0) root += Math.PI;
        const mid1 = 0.5 * root;
        if (wz * Math.sin(mid1) + bz * Math.cos(mid1) >= 0) return root < 1e-9 ? null : [0, root];
        return Math.PI - root < 1e-9 ? null : [root, Math.PI];
      }
      const activeSlices = [];
      for (let k = 0; k <= nEta; k++) {
        const eta = (k / nEta) * (0.5 * Math.PI);
        const ce = Math.cos(eta) * signND, se = Math.sin(eta) * signND;
        const w = [ce * mech.n[0] + se * mech.d[0], ce * mech.n[1] + se * mech.d[1], ce * mech.n[2] + se * mech.d[2]];
        const iv = psiInterval(w[2], B[2]);
        if (iv) activeSlices.push({ w, lo: iv[0], hi: iv[1] });
      }
      if (activeSlices.length < 2) return "";
      function evalGamma(w, psi) {
        const sp = Math.sin(psi), cp = Math.cos(psi);
        return [sp * w[0] + cp * B[0], sp * w[1] + cp * B[1], Math.max(0, sp * w[2] + cp * B[2])];
      }
      for (let i = 0; i < activeSlices.length; i++) lowerPts.push(projectLower(evalGamma(activeSlices[i].w, activeSlices[i].lo)));
      const last = activeSlices[activeSlices.length - 1], nPsi = 36;
      for (let j = 1; j < nPsi; j++) lowerPts.push(projectLower(evalGamma(last.w, last.lo + (j / nPsi) * (last.hi - last.lo))));
      for (let i = activeSlices.length - 1; i >= 0; i--) upperPts.push(projectLower(evalGamma(activeSlices[i].w, activeSlices[i].hi)));
      const first = activeSlices[0];
      for (let j = 1; j < nPsi; j++) upperPts.push(projectLower(evalGamma(first.w, first.hi - (j / nPsi) * (first.hi - first.lo))));
      return "M " + lowerPts.concat(upperPts).map((pt) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`).join(" L ") + " Z";
    }

    function nodalPlanePolyline(strikeDeg, dipDeg) {
      const phi = strikeDeg * DEG2RAD, del = dipDeg * DEG2RAD;
      const sVec = [Math.cos(phi), Math.sin(phi), 0];
      const downDip = [-Math.cos(del) * Math.sin(phi), Math.cos(del) * Math.cos(phi), Math.sin(del)];
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const th = (i / 72) * Math.PI, ct = Math.cos(th), st = Math.sin(th);
        const p = projectLower([ct * sVec[0] + st * downDip[0], ct * sVec[1] + st * downDip[1], ct * sVec[2] + st * downDip[2]]);
        pts.push(`${p[0].toFixed(2)},${p[1].toFixed(2)}`);
      }
      return pts.join(" ");
    }

    const pathQ1 = buildQuadrantPath(1), pathQ3 = buildQuadrantPath(-1);
    const arc1 = nodalPlanePolyline(strike1, dip1);
    const arc2 = nodalPlanePolyline(mech.plane2.strike, mech.plane2.dip);
    const ptP = projectLower(mech.Pax.vec), ptT = projectLower(mech.Tax.vec);
    const clipId = "bb_" + Math.random().toString(36).slice(2, 8);

    // USGS outward strike-azimuth tick marks for NP1 and NP2 (zero outer N/E/S/W collision)
    const strikeTick = (stDeg, dDeg, rkDeg) => {
      const az = stDeg * DEG2RAD;
      const sx0 = cx + R * Math.sin(az), sy0 = cy - R * Math.cos(az);
      const sx1 = cx + (R + 6) * Math.sin(az), sy1 = cy - (R + 6) * Math.cos(az);
      const lx = cx + (R + 11) * Math.sin(az);
      const rawLy = cy - (R + 11) * Math.cos(az);
      const ly = Math.cos(az) > 0.65 ? rawLy - 1 : Math.cos(az) < -0.65 ? rawLy + 8 : rawLy + 3.8;
      const anchor = Math.abs(Math.sin(az)) < 0.22 ? "middle" : Math.sin(az) > 0 ? "start" : "end";
      return `
        <line x1="${sx0.toFixed(1)}" y1="${sy0.toFixed(1)}" x2="${sx1.toFixed(1)}" y2="${sy1.toFixed(1)}" stroke="#141414" stroke-width="1.05" />
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="10.8" fill="#1f2328">(${Math.round(stDeg)}°, ${Math.round(dDeg)}°, ${Math.round(rkDeg)}°)</text>
      `;
    };

    return `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: auto; font-family: Arial, Helvetica, Inter, 'Noto Sans SC', 'PingFang SC', sans-serif; background: #ffffff; display: block;">
        <defs><clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${R}" /></clipPath></defs>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff" />
        <g clip-path="url(#${clipId})">
          ${pathQ1 ? `<path d="${pathQ1}" fill="#d8d8d8" />` : ""}
          ${pathQ3 ? `<path d="${pathQ3}" fill="#d8d8d8" />` : ""}
          <polyline fill="none" stroke="#141414" stroke-width="1.3" points="${arc1}" />
          <polyline fill="none" stroke="#141414" stroke-width="1.15" points="${arc2}" />
          <line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy - R + 4}" stroke="#525860" stroke-width="0.85" />
          <line x1="${cx + R}" y1="${cy}" x2="${cx + R - 4}" y2="${cy}" stroke="#525860" stroke-width="0.85" />
          <line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R - 4}" stroke="#525860" stroke-width="0.85" />
          <line x1="${cx - R}" y1="${cy}" x2="${cx - R + 4}" y2="${cy}" stroke="#525860" stroke-width="0.85" />
        </g>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#141414" stroke-width="1.25" />
        <g transform="translate(26, 28)">
          <line x1="0" y1="12" x2="0" y2="-4" stroke="#1f2328" stroke-width="1.05" />
          <polygon points="0,-7 -2.6,-1.5 2.6,-1.5" fill="#1f2328" />
          <text x="0" y="-10" text-anchor="middle" font-size="10.5" font-weight="600" fill="#1f2328">N</text>
        </g>
        ${strikeTick(strike1, dip1, rake1)}
        ${strikeTick(mech.plane2.strike, mech.plane2.dip, mech.plane2.rake)}
        <circle cx="${ptP[0].toFixed(1)}" cy="${ptP[1].toFixed(1)}" r="2.5" fill="#ffffff" stroke="#141414" stroke-width="1.15" />
        <text x="${ptP[0].toFixed(1)}" y="${(ptP[1] - 5.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#141414" style="paint-order: stroke; stroke: #ffffff; stroke-width: 2.6px;">P</text>
        <circle cx="${ptT[0].toFixed(1)}" cy="${ptT[1].toFixed(1)}" r="2.5" fill="#141414" />
        <text x="${ptT[0].toFixed(1)}" y="${(ptT[1] - 5.5).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#141414" style="paint-order: stroke; stroke: #ffffff; stroke-width: 2.6px;">T</text>
        <text x="${cx}" y="${H - 5}" text-anchor="middle" font-size="12.2" fill="#141414">${
          isZh ? `(b) 下半球等面积投影 (${Math.round(strike1)}°/${Math.round(dip1)}°/${Math.round(rake1)}°)` : `(b) Lower-hemisphere focal sphere (${Math.round(strike1)}°/${Math.round(dip1)}°/${Math.round(rake1)}°)`
        }</text>
      </svg>
    `;
  }

  /* ------------------------------------------------------------------------
     6. Elastodynamic Wave Moduli, Exact Rayleigh Speed & Mesh/Boundary Kernel
     ------------------------------------------------------------------------ */
  function solveExactRayleighRatio(nu) {
    const v = Math.max(-0.95, Math.min(0.4999, nu));
    const alpha2 = (1 - 2 * v) / (2 * (1 - v));
    const f = (xi) => Math.pow(2 - xi, 2) - 4 * Math.sqrt(Math.max(0, 1 - alpha2 * xi)) * Math.sqrt(Math.max(0, 1 - xi));
    let lo = 0.01, hi = 0.9999999;
    for (let it = 0; it < 64; it++) {
      const mid = 0.5 * (lo + hi);
      if (f(mid) < 0) lo = mid; else hi = mid;
    }
    return Math.sqrt(0.5 * (lo + hi));
  }

  function solveWaveModuli(mode, p1, p2, rho, fMax, rb, dimMode) {
    const r = Math.max(100, rho);
    let vp, vs, nu, G, E, K, lam, M, valid = true;
    if (mode === "vel") {
      vs = Math.max(10, p2);
      vp = Math.max(vs * 1.41422, p1);
      if (p1 < vs * 1.41422) valid = false;
      G = r * vs * vs; M = r * vp * vp; lam = M - 2 * G;
      nu = (vp * vp - 2 * vs * vs) / (2 * (vp * vp - vs * vs));
      E = 2 * G * (1 + nu); K = lam + (2 / 3) * G;
    } else {
      E = Math.max(0.001, p1) * 1e9;
      nu = Math.max(0.0, Math.min(0.499, p2));
      G = E / (2 * (1 + nu)); K = E / (3 * (1 - 2 * nu));
      lam = (E * nu) / ((1 + nu) * (1 - 2 * nu)); M = lam + 2 * G;
      vs = Math.sqrt(G / r); vp = Math.sqrt(M / r);
    }
    const vrRatio = solveExactRayleighRatio(nu);
    const vr = vrRatio * vs;
    const fm = Math.max(0.1, fMax);
    const lamS = vs / fm, lamP = vp / fm, lamR = vr / fm;
    const dxFem = lamS / 10, dxSem = 0.8 * lamS;
    const dtFem = (0.45 * dxFem) / vp, dtSem = (0.40 * 0.172673 * dxSem) / vp;
    const R = Math.max(1, rb);
    const alphaN = dimMode === "2d" ? 1.0 : 4 / 3;
    const alphaT = dimMode === "2d" ? 0.5 : 2 / 3;
    return {
      valid, vp, vs, vr, vrRatio, vpVs: vp / vs, nu,
      G_GPa: G / 1e9, E_GPa: E / 1e9, K_GPa: K / 1e9, lam_GPa: lam / 1e9, M_GPa: M / 1e9,
      Zp: r * vp, Zs: r * vs, lamS, lamP, lamR, dxFem, dxSem, dtFem, dtSem,
      kBn: (alphaN * G) / R, kBt: (alphaT * G) / R, cBn: r * vp, cBt: r * vs
    };
  }

  /* ------------------------------------------------------------------------
     7. Publication-Grade Softened-Frame Vector SVG Chart Renderer
     ------------------------------------------------------------------------ */
  function niceStep(range, targetTicks) {
    const rough = (range || 1) / (targetTicks || 5);
    const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-12))));
    const frac = rough / pow10;
    return (frac >= 5 ? 5 : frac >= 2 ? 2 : 1) * pow10;
  }

  function svgMath(str) {
    if (!str) return "";
    const s = String(str);
    const re = /(\_|\^)(?:\{([^}]+)\}|([A-Za-z0-9%+-]+))/g;
    let out = "", last = 0, dyOff = 0, m;
    while ((m = re.exec(s)) !== null) {
      if (m.index > last) {
        const plain = s.slice(last, m.index);
        out += dyOff !== 0 ? `<tspan dy="${(-dyOff).toFixed(1)}">${plain}</tspan>` : plain;
        dyOff = 0;
      }
      const isSup = m[1] === "^";
      const targetDy = isSup ? -3.3 : 2.3;
      const relDy = targetDy - dyOff;
      const token = m[2] !== undefined ? m[2] : m[3];
      out += `<tspan dy="${relDy.toFixed(1)}" font-size="75%">${token}</tspan>`;
      dyOff = targetDy;
      last = re.lastIndex;
    }
    if (last === 0) return s;
    if (last < s.length) {
      const tail = s.slice(last);
      out += dyOff !== 0 ? `<tspan dy="${(-dyOff).toFixed(1)}">${tail}</tspan>` : tail;
    }
    return out;
  }

  function formatTick(val) {
    if (Math.abs(val) < 1e-10) return "0";
    const av = Math.abs(val);
    if (av >= 1000) return String(Math.round(val));
    if (av >= 100) return Number(val.toFixed(0)).toString();
    if (av >= 10) return Number(val.toFixed(1)).toString();
    if (av >= 1) return Number(val.toFixed(2)).toString();
    if (av >= 0.01) return Number(val.toFixed(3)).toString();
    return val.toExponential(1);
  }

  function renderCartesianSvg(opts) {
    const W = opts.width || 430;
    const H = opts.height || 256;
    const padL = opts.padL || 58;
    const padR = opts.padR || 16;
    const padT = opts.padT || 18;
    const padB = opts.padB || 44;
    const pw = W - padL - padR;
    const ph = H - padT - padB;

    const xMin = opts.xMin !== undefined ? opts.xMin : 0;
    let xMax = opts.xMax !== undefined ? opts.xMax : 1;
    if (xMax <= xMin) xMax = xMin + 1;
    let yMin = opts.yMin !== undefined ? opts.yMin : 0;
    let yMax = opts.yMax !== undefined ? opts.yMax : 1;
    if (yMax <= yMin) yMax = yMin + 1;

    const yInvert = Boolean(opts.yInvert);
    const sx = (x) => padL + ((x - xMin) / (xMax - xMin)) * pw;
    const sy = (y) => yInvert ? padT + ((y - yMin) / (yMax - yMin)) * ph : padT + ph - ((y - yMin) / (yMax - yMin)) * ph;

    const dx = niceStep(xMax - xMin, opts.xTicks || 5);
    const xTicks = [];
    for (let v = Math.ceil(xMin / dx - 1e-9) * dx; v <= xMax + 1e-9 * dx; v += dx) xTicks.push(v);

    const dy = niceStep(yMax - yMin, opts.yTicks || 5);
    const yTicks = [];
    for (let v = Math.ceil(yMin / dy - 1e-9) * dy; v <= yMax + 1e-9 * dy; v += dy) yTicks.push(v);

    const zeroParts = [], tickParts = [];
    const dxMinor = dx * 0.5;
    for (let v = Math.ceil(xMin / dxMinor - 1e-9) * dxMinor; v <= xMax + 1e-9 * dxMinor; v += dxMinor) {
      const isMajor = Math.abs(v / dx - Math.round(v / dx)) < 1e-6;
      if (isMajor) continue;
      const px = sx(v);
      tickParts.push(`<line x1="${px.toFixed(1)}" y1="${padT + ph}" x2="${px.toFixed(1)}" y2="${(padT + ph - 2.4).toFixed(1)}" stroke="#24292f" stroke-width="0.65" />`);
      tickParts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${(padT + 2.4).toFixed(1)}" stroke="#24292f" stroke-width="0.65" />`);
    }
    xTicks.forEach((xv) => {
      const px = sx(xv);
      tickParts.push(`<line x1="${px.toFixed(1)}" y1="${padT + ph}" x2="${px.toFixed(1)}" y2="${(padT + ph - 4.6).toFixed(1)}" stroke="#24292f" stroke-width="0.85" />`);
      tickParts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${(padT + 4.6).toFixed(1)}" stroke="#24292f" stroke-width="0.85" />`);
      tickParts.push(`<text x="${px.toFixed(1)}" y="${padT + ph + 16}" text-anchor="middle" font-size="11.6" fill="#141414">${formatTick(xv)}</text>`);
    });
    const dyMinor = dy * 0.5;
    for (let v = Math.ceil(yMin / dyMinor - 1e-9) * dyMinor; v <= yMax + 1e-9 * dyMinor; v += dyMinor) {
      const isMajor = Math.abs(v / dy - Math.round(v / dy)) < 1e-6;
      if (isMajor) continue;
      const py = sy(v);
      tickParts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${(padL + 2.4).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#24292f" stroke-width="0.65" />`);
      tickParts.push(`<line x1="${padL + pw}" y1="${py.toFixed(1)}" x2="${(padL + pw - 2.4).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#24292f" stroke-width="0.65" />`);
    }
    yTicks.forEach((yv) => {
      const py = sy(yv);
      tickParts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${(padL + 4.6).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#24292f" stroke-width="0.85" />`);
      tickParts.push(`<line x1="${padL + pw}" y1="${py.toFixed(1)}" x2="${(padL + pw - 4.6).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#24292f" stroke-width="0.85" />`);
      tickParts.push(`<text x="${padL - 6.5}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-size="11.6" fill="#141414">${formatTick(yv)}</text>`);
    });

    if ((!yInvert && yMin < 0 && yMax > 0) || (opts.xZeroLine && xMin < 0 && xMax > 0)) {
      if (!yInvert && yMin < 0 && yMax > 0) {
        const py0 = sy(0);
        zeroParts.push(`<line x1="${padL}" y1="${py0.toFixed(1)}" x2="${padL + pw}" y2="${py0.toFixed(1)}" stroke="#9ca3af" stroke-width="0.7" stroke-dasharray="3,2.5" />`);
      }
      if (opts.xZeroLine && xMin < 0 && xMax > 0) {
        const px0 = sx(0);
        zeroParts.push(`<line x1="${px0.toFixed(1)}" y1="${padT}" x2="${px0.toFixed(1)}" y2="${padT + ph}" stroke="#9ca3af" stroke-width="0.7" stroke-dasharray="3,2.5" />`);
      }
    }

    // Optional shaded horizontal/vertical bands or polygons (e.g., 1P/3P exclusion bands on Campbell diagram)
    const bandsHtml = (opts.polygons || [])
      .map((pg) => {
        const pts = pg.points.map((pt) => `${sx(pt[0]).toFixed(1)},${sy(pt[1]).toFixed(1)}`).join(" ");
        return `<polygon points="${pts}" fill="${pg.fill || "#d8cfc2"}" fill-opacity="${pg.opacity || 0.35}" />`;
      })
      .join("");

    const vMarkers = (opts.vLines || [])
      .filter((vl) => vl.x >= xMin && vl.x <= xMax)
      .map((vl) => {
        const px = sx(vl.x);
        const nearRight = px > padL + pw - 78;
        const tx = nearRight ? (px - 4.0).toFixed(1) : (px + 4.0).toFixed(1);
        const anchor = nearRight ? "end" : "start";
        return `
          <line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + ph}" stroke="${vl.color || "#7a7a7a"}" stroke-width="0.85" stroke-dasharray="3.5,2.5" />
          ${vl.label ? `<text x="${tx}" y="${padT + (vl.yOff || 15)}" text-anchor="${anchor}" font-size="11.0" fill="#141414" style="paint-order: stroke; stroke: #ffffff; stroke-width: 2.8px; stroke-linejoin: round;">${svgMath(vl.label)}</text>` : ""}
        `;
      })
      .join("");

    const clipId = "cp_" + Math.random().toString(36).slice(2, 8);
    const seriesHtml = (opts.series || [])
      .map((sr) => {
        const xs = sr.x, ys = sr.y, len = Math.min(xs.length, ys.length);
        if (!len) return "";
        const stride = len > 1500 ? Math.ceil(len / 1500) : 1;
        const pts = [];
        for (let i = 0; i < len; i += stride) pts.push(`${sx(xs[i]).toFixed(1)},${sy(ys[i]).toFixed(1)}`);
        if ((len - 1) % stride !== 0) pts.push(`${sx(xs[len - 1]).toFixed(1)},${sy(ys[len - 1]).toFixed(1)}`);
        return `<polyline fill="none" stroke="${sr.color || "#141414"}" stroke-width="${sr.width || 1.35}" ${sr.dash ? `stroke-dasharray="${sr.dash}"` : ""} points="${pts.join(" ")}" />`;
      })
      .join("");

    const markerDotsHtml = (opts.dots || [])
      .filter((d) => d.x >= xMin && d.x <= xMax && d.y >= yMin && d.y <= yMax)
      .map((d) => `<circle cx="${sx(d.x).toFixed(1)}" cy="${sy(d.y).toFixed(1)}" r="${d.r || 3.3}" fill="${d.fill || "#ffffff"}" stroke="${d.color || "#141414"}" stroke-width="1.2" />`)
      .join("");

    const legendItems = (opts.series || []).filter((s) => s.label);
    let legendHtml = "";
    if (legendItems.length) {
      const measureTextPx = (str) => {
        const clean = String(str).replace(/(\_|\^)\{([^}]+)\}/g, "$2").replace(/(\_|\^)([A-Za-z0-9%+-]+)/g, "$2");
        let w = 0;
        for (const ch of clean) w += ch.charCodeAt(0) > 255 ? 11.4 : 6.2;
        return w;
      };
      const maxTextW = Math.max(...legendItems.map((s) => measureTextPx(s.label)));
      const boxW = Math.max(88, Math.round(maxTextW + 36));
      const boxH = legendItems.length * 16 + 8;
      const bx = opts.legendLeft ? padL + 7 : padL + pw - boxW - 7;
      const by = padT + 7;
      legendHtml =
        `<rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" fill="#ffffff" fill-opacity="0.94" stroke="#8c939d" stroke-width="0.6" />` +
        legendItems
          .map((s, idx) => {
            const yy = by + 13.5 + idx * 16;
            return `
              <line x1="${bx + 6}" y1="${yy - 3.6}" x2="${bx + 22}" y2="${yy - 3.6}" stroke="${s.color || "#141414"}" stroke-width="${s.width || 1.45}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""} />
              <text x="${bx + 26.5}" y="${yy}" font-size="10.8" fill="#141414">${svgMath(s.label)}</text>
            `;
          })
          .join("");
    }

    return `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: auto; font-family: Arial, Helvetica, Inter, 'Noto Sans SC', 'PingFang SC', sans-serif; background: #ffffff; display: block;">
        <defs><clipPath id="${clipId}"><rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" /></clipPath></defs>
        ${zeroParts.join("")}
        <g clip-path="url(#${clipId})">
          ${bandsHtml}
          ${vMarkers}
          ${seriesHtml}
          ${markerDotsHtml}
        </g>
        <rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="none" stroke="#1f2328" stroke-width="0.95" />
        ${tickParts.join("")}
        ${legendHtml}
        ${opts.xLabel ? `<text x="${(padL + pw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="13.0" fill="#141414">${svgMath(opts.xLabel)}</text>` : ""}
        ${opts.yLabel ? `<text transform="translate(15, ${(padT + ph / 2).toFixed(1)}) rotate(-90)" text-anchor="middle" font-size="13.0" fill="#141414">${svgMath(opts.yLabel)}</text>` : ""}
      </svg>
    `;
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------------
     8. Real-Time 60-FPS Physics-Driven HTML5 Canvas Animators (Pure White JMPS Style)
     ------------------------------------------------------------------------ */
  function prepareHiDpiCanvas(canvas) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 2, 2);
    const w = 260, h = 188;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
  }

  const SERIF_FONT = 'Arial, Helvetica, Inter, "Noto Sans SC", "PingFang SC", sans-serif';

  function drawRichText(ctx, str, x, y, align, sizePx, color) {
    const basePx = sizePx || 11.2;
    const subPx = basePx * 0.75;
    const s = String(str);
    const re = /(\_|\^)(?:\{([^}]+)\}|([A-Za-z0-9%+-]+))/g;
    const segs = [];
    let last = 0, m;
    while ((m = re.exec(s)) !== null) {
      if (m.index > last) segs.push({ t: s.slice(last, m.index), sub: 0 });
      segs.push({ t: m[2] !== undefined ? m[2] : m[3], sub: m[1] === "^" ? -1 : 1 });
      last = re.lastIndex;
    }
    if (last < s.length) segs.push({ t: s.slice(last), sub: 0 });

    ctx.save();
    ctx.fillStyle = color || "#141414";
    ctx.textAlign = "left";
    let totalW = 0;
    segs.forEach((sg) => {
      ctx.font = `${sg.sub ? subPx.toFixed(1) : basePx.toFixed(1)}px ${SERIF_FONT}`;
      sg.w = ctx.measureText(sg.t).width;
      totalW += sg.w;
    });
    let cx = align === "right" ? x - totalW : align === "center" ? x - totalW * 0.5 : x;
    segs.forEach((sg) => {
      ctx.font = `${sg.sub ? subPx.toFixed(1) : basePx.toFixed(1)}px ${SERIF_FONT}`;
      const dy = sg.sub === 1 ? 2.2 : sg.sub === -1 ? -3.0 : 0;
      ctx.fillText(sg.t, cx, y + dy);
      cx += sg.w;
    });
    ctx.restore();
  }

  function drawCadGround(ctx, x0, x1, y0, depth) {
    const d = depth || 10;
    ctx.fillStyle = "#eae5dc";
    ctx.fillRect(x0, y0, x1 - x0, d);
    ctx.strokeStyle = "#141414";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.stroke();
    ctx.strokeStyle = "#5c6672";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let x = x0 + 6; x <= x1 - 2; x += 8) {
      ctx.moveTo(x, y0);
      ctx.lineTo(x - 5.2, y0 + Math.min(d - 1.5, 6.2));
    }
    ctx.stroke();
  }

  function drawArrowLine(ctx, x1, y1, x2, y2, color) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    const ang = Math.atan2(dy, dx);
    const hw = Math.min(4.8, len * 0.45);
    ctx.strokeStyle = color || "#141414";
    ctx.fillStyle = color || "#141414";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hw * Math.cos(ang - 0.42), y2 - hw * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - hw * Math.cos(ang + 0.42), y2 - hw * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
  }

  const ANIM_DRAWERS = {
    // 01: SDOF Shaking Table & Deformed Column Oscillator under active ground motion
    gm: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.gmAnim) return;
      const { ctx, w, h } = c;
      const A = state.gmAnim;
      const dur = Math.max(2, (A.acc.length - 1) * A.dt);
      const tCur = ((tSec * 1.35 + 4.4) % dur);
      const idx = Math.min(A.acc.length - 1, Math.max(0, Math.floor(tCur / A.dt)));

      const ugPx = (A.dispCm[idx] / Math.max(A.maxDispCm, 0.5)) * 20;
      const uRelPx = (A.uArr[idx] / Math.max(A.maxU, 1e-5)) * 40;
      const baseX = w * 0.5 + ugPx;
      const massX = baseX + uRelPx;
      const baseY = 144, topY = 48;

      // CAD hatched datum ground
      drawCadGround(ctx, 22, w - 22, baseY + 12.5, 10);

      // Undeflected datum & envelope hairlines (neutral gray, zero pink/red)
      ctx.strokeStyle = "#8c939d";
      ctx.lineWidth = 0.75;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 24);
      ctx.lineTo(w * 0.5, baseY + 12.5);
      ctx.stroke();

      ctx.strokeStyle = "#b5b0a6";
      ctx.lineWidth = 0.65;
      ctx.setLineDash([2.2, 2.5]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 40, topY - 12); ctx.lineTo(w * 0.5 - 40, baseY);
      ctx.moveTo(w * 0.5 + 40, topY - 12); ctx.lineTo(w * 0.5 + 40, baseY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shaking table base slab & rollers (warm architectural stone + carbon outline)
      [-18, 0, 18].forEach((dx) => {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.arc(baseX + dx, baseY + 10.1, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = "#d8d4ca";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.05;
      ctx.fillRect(baseX - 30, baseY, 60, 7.6);
      ctx.strokeRect(baseX - 30, baseY, 60, 7.6);

      // Cubic Hermitian S-shaped shear-building columns (carbon black CAD strokes)
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.55;
      [-16, 16].forEach((colOff) => {
        ctx.beginPath();
        ctx.moveTo(baseX + colOff, baseY);
        ctx.bezierCurveTo(
          baseX + colOff, baseY - 36,
          massX + colOff, topY + 36,
          massX + colOff, topY
        );
        ctx.stroke();
      });

      // SDOF Top Mass Block (warm stone fill + carbon black outline & serif label — zero dark-blue sticker)
      ctx.fillStyle = "#eae5dc";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.1;
      ctx.fillRect(massX - 29, topY - 14.5, 58, 16.5);
      ctx.strokeRect(massX - 29, topY - 14.5, 58, 16.5);
      ctx.fillStyle = "#141414";
      ctx.font = `10.5px ${SERIF_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(`T = ${A.tp.toFixed(2)} s`, massX, topY - 2.5);

      // Relative drift vector u(t)
      ctx.strokeStyle = "#7a7a7a";
      ctx.lineWidth = 0.65;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(baseX, topY - 21);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrowLine(ctx, baseX, topY - 19, massX, topY - 19, "#23496d");

      // Pure carbon-black Research-matched sans-serif annotations
      drawRichText(ctx, `t = ${tCur.toFixed(2)} s`, 10, 15, "left", 11.0);
      drawRichText(ctx, `S_a(T_p) = ${A.peakSa.toFixed(2)}g`, w - 10, 15, "right", 11.0);
      drawRichText(ctx, isZh ? "(a) 单自由度振子动力时程响应" : "(a) SDOF dynamic response u(t) + u_g(t)", w / 2, h - 4, "center", 11.0);
    },

    // 02: Multi-Period Structural Sway Array (0.25s Stiff, Tg Corner, T1 Target) under GB 50011 Spectrum
    code: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.cdAnim) return;
      const { ctx, w, h } = c;
      const A = state.cdAnim;
      const baseY = 142;

      drawCadGround(ctx, 20, w - 20, baseY, 10);

      const cols = [
        { x: 56,  H: 46,  T: 0.25, sd: A.sdShort, stem: "#5c6672", fill: "#ffffff", ring: "#141414", lbl: "0.25 s" },
        { x: 130, H: 74,  T: A.Tg, sd: A.sdTg,    stem: "#23496d", fill: "#eae5dc", ring: "#23496d", lbl: `T_g = ${A.Tg} s` },
        { x: 204, H: 104, T: A.t1, sd: A.sdT1,    stem: "#141414", fill: "#d8d4ca", ring: "#141414", dot: "#9e2a2b", lbl: `T_1 = ${A.t1} s` }
      ];
      const maxSd = Math.max(A.sdShort, A.sdTg, A.sdT1, 0.5);

      cols.forEach((b) => {
        const ampPx = 5.5 + (b.sd / maxSd) * 22;
        const phase = 2 * Math.PI * (tSec / Math.max(0.22, b.T)) + 0.9;
        const dx = ampPx * Math.sin(phase);
        const topY = baseY - b.H;

        ctx.strokeStyle = "#b5b0a6";
        ctx.lineWidth = 0.7;
        ctx.setLineDash([2.5, 2.5]);
        ctx.beginPath();
        ctx.moveTo(b.x, baseY);
        ctx.lineTo(b.x, topY - 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = b.stem;
        ctx.lineWidth = 1.55;
        ctx.beginPath();
        ctx.moveTo(b.x, baseY);
        ctx.quadraticCurveTo(b.x + dx * 0.35, baseY - b.H * 0.55, b.x + dx, topY);
        ctx.stroke();

        ctx.fillStyle = b.fill;
        ctx.strokeStyle = b.ring;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(b.x + dx, topY, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (b.dot) {
          ctx.fillStyle = b.dot;
          ctx.beginPath();
          ctx.arc(b.x + dx, topY, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }

        drawRichText(ctx, b.lbl, b.x, baseY + 21, "center", 10.4);
        drawRichText(ctx, `${b.sd.toFixed(1)} cm`, b.x, topY - 9, "center", 10.2);
      });

      drawRichText(ctx, isZh ? "(a) 不同周期振子谱位移响应对比" : "(a) Multi-period spectral drift comparison", w / 2, h - 4, "center", 11.0);
    },

    // 03: 1D Stratified Soil Column SH-Wave Propagation & Resonance Amplification
    site: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.stAnim) return;
      const { ctx, w, h } = c;
      const A = state.stAnim;
      const topY = 26, botY = 148, colH = botY - topY, xL = 36, xR = w - 26, midX = (xL + xR) * 0.53;
      const Htot = Math.max(1, A.totalDepth);
      const soilTones = ["#fbf8f1", "#f3ece0", "#eae0ce", "#e0d3bc", "#d7c7ac"];

      let zCum = 0;
      A.layers.forEach((ly, i) => {
        const y0 = topY + (zCum / Htot) * colH;
        const hh = Math.max(0.5, Number(ly.h) || 1);
        const y1 = topY + ((zCum + hh) / Htot) * colH;
        ctx.fillStyle = soilTones[Math.min(i, soilTones.length - 1)];
        ctx.fillRect(xL, y0, xR - xL, y1 - y0);
        ctx.strokeStyle = "#8c867a";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(xL, y1);
        ctx.lineTo(xR, y1);
        ctx.stroke();
        ctx.fillStyle = "#3a3935";
        ctx.font = `9.8px ${SERIF_FONT}`;
        ctx.textAlign = "left";
        if (y1 - y0 >= 12) ctx.fillText(`${ly.vs} m/s`, xL + 4, (y0 + y1) * 0.5 + 3.5);
        zCum += hh;
      });

      // Underlying elastic half-space bedrock with CAD hatching
      drawCadGround(ctx, xL - 4, xR + 4, botY, 12);
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(xL - 4, topY); ctx.lineTo(xR + 4, topY);
      ctx.moveTo(xL, topY); ctx.lineTo(xL, botY);
      ctx.moveTo(xR, topY); ctx.lineTo(xR, botY);
      ctx.stroke();

      // Undeflected vertical axis
      ctx.strokeStyle = "#8c939d";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(midX, topY - 5);
      ctx.lineTo(midX, botY + 11);
      ctx.stroke();

      const phase = 2 * Math.PI * 0.85 * tSec + 0.65;
      const cp = Math.cos(phase), sp = Math.sin(phase);
      const ampPx = 36;

      // Envelope +/- |U(z)| in neutral slate gray
      ctx.strokeStyle = "#7a7a7a";
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 2.2]);
      [-1, 1].forEach((sgn) => {
        ctx.beginPath();
        for (let j = 0; j < A.depthZ.length; j++) {
          const yy = topY + (A.depthZ[j] / Htot) * colH;
          const mag = Math.hypot(A.depthURe[j], A.depthUIm[j]);
          const xx = midX + sgn * mag * ampPx;
          if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Instantaneous SH wave profile in Prussian navy
      ctx.strokeStyle = "#23496d";
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      for (let j = 0; j < A.depthZ.length; j++) {
        const yy = topY + (A.depthZ[j] / Htot) * colH;
        const uInst = A.depthURe[j] * cp - A.depthUIm[j] * sp;
        const xx = midX + uInst * ampPx;
        if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();

      // Surface receiver marker (white circle with carbon outline)
      const uSurf = A.depthURe[0] * cp - A.depthUIm[0] * sp;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(midX + uSurf * ampPx, topY, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawRichText(ctx, `f_0 = ${A.peakFreq.toFixed(2)} Hz`, 10, 15, "left", 11.0);
      drawRichText(ctx, `|H(f_0)| = ${A.peakAmp.toFixed(2)}×`, w - 10, 15, "right", 11.0);
      drawRichText(ctx, isZh ? "(a) 分层土柱一维 SH 波传播与放大" : "(a) 1D stratified SH-wave amplification", w / 2, h - 4, "center", 11.0);
    },

    // 04: Slender Utility-Scale 3-Blade Wind Turbine + Coupled Monopile SSI Mode (Track-A Law 6.5)
    wind: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.wtAnim) return;
      const { ctx, w, h } = c;
      const A = state.wtAnim;
      const baseX = w * 0.5, baseY = 146, towH = 92;

      // Seabed / ground stratum with CAD hatching
      drawCadGround(ctx, 24, w - 24, baseY, 16);

      // Undeflected vertical centerline
      ctx.strokeStyle = "#8c939d";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(baseX, baseY + 15);
      ctx.lineTo(baseX, baseY - towH - 16);
      ctx.stroke();
      ctx.setLineDash([]);

      const swayPhase = 2 * Math.PI * Math.max(0.25, A.f1 * 2.2) * tSec + 0.85;
      const swayAmp = 20 * Math.sin(swayPhase);
      const shape = A.shape1;
      const Ne = shape.length - 1;

      // Foundation substructure + CAD soil spring (physically consistent with foundation type)
      const baseDx = shape[0] * swayAmp;
      const rBase = 3.2, rTop = 1.85;
      const isFixed = A.fndType === "fixed";
      if (isFixed) {
        ctx.fillStyle = "#c8c3b8";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 0.95;
        ctx.fillRect(baseX - 7.5, baseY - 2.2, 15.0, 2.2);
        ctx.strokeRect(baseX - 7.5, baseY - 2.2, 15.0, 2.2);
        ctx.beginPath();
        ctx.moveTo(baseX - 4.8, baseY); ctx.lineTo(baseX - 4.8, baseY + 5.5);
        ctx.moveTo(baseX + 4.8, baseY); ctx.lineTo(baseX + 4.8, baseY + 5.5);
        ctx.stroke();
      } else if (A.fndType === "footing") {
        ctx.fillStyle = "#d8d4ca";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 0.95;
        ctx.fillRect(baseX + baseDx - 9.5, baseY, 19.0, 6.5);
        ctx.strokeRect(baseX + baseDx - 9.5, baseY, 19.0, 6.5);
        const spY = baseY + 3.4, spX0 = baseX - 26, spX1 = baseX + baseDx - 9.5;
        ctx.strokeStyle = "#23496d";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(spX0, spY - 3.2); ctx.lineTo(spX0, spY + 3.2); ctx.moveTo(spX0, spY);
        for (let cIdx = 0; cIdx < 4; cIdx++) {
          const xm = spX0 + 2.5 + ((cIdx + 0.5) / 4) * Math.max(5, spX1 - spX0 - 4);
          ctx.lineTo(xm, spY + (cIdx % 2 === 0 ? -2.2 : 2.2));
        }
        ctx.lineTo(spX1, spY);
        ctx.stroke();
      } else {
        const botDx = -baseDx * 0.35;
        ctx.fillStyle = "#d8d4ca";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(baseX + botDx - rBase, baseY + 15);
        ctx.lineTo(baseX + baseDx - rBase, baseY);
        ctx.lineTo(baseX + baseDx + rBase, baseY);
        ctx.lineTo(baseX + botDx + rBase, baseY + 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const spY = baseY + 6.5;
        const spX0 = baseX - 24, spX1 = baseX + baseDx - rBase;
        ctx.strokeStyle = "#23496d";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(spX0, spY - 3.5); ctx.lineTo(spX0, spY + 3.5);
        ctx.moveTo(spX0, spY);
        const nCoils = 4;
        for (let cIdx = 0; cIdx < nCoils; cIdx++) {
          const xm = spX0 + 3 + ((cIdx + 0.5) / nCoils) * Math.max(6, spX1 - spX0 - 5);
          ctx.lineTo(xm, spY + (cIdx % 2 === 0 ? -2.4 : 2.4));
        }
        ctx.lineTo(spX1, spY);
        ctx.stroke();
      }

      // Slender tapered tubular steel tower polygon (#f4f1ea fill + #141414 outer walls)
      const leftWall = [], rightWall = [];
      for (let i = 0; i <= Ne; i++) {
        const frac = i / Ne;
        const yy = baseY - frac * towH;
        const xx = baseX + shape[i] * swayAmp;
        const rHalf = rBase + (rTop - rBase) * frac;
        leftWall.push([xx - rHalf, yy]);
        rightWall.push([xx + rHalf, yy]);
      }
      ctx.fillStyle = "#f4f1ea";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      leftWall.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
      for (let i = rightWall.length - 1; i >= 0; i--) ctx.lineTo(rightWall[i][0], rightWall[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle tower flange rings at 1/3 and 2/3 elevation
      ctx.strokeStyle = "#7a7a7a";
      ctx.lineWidth = 0.6;
      [Math.round(Ne * 0.33), Math.round(Ne * 0.67)].forEach((k) => {
        ctx.beginPath();
        ctx.moveTo(leftWall[k][0], leftWall[k][1]);
        ctx.lineTo(rightWall[k][0], rightWall[k][1]);
        ctx.stroke();
      });

      // Streamlined nacelle & rotating 3-blade tapered airfoils
      const hubX = baseX + shape[Ne] * swayAmp;
      const hubY = baseY - towH;
      ctx.fillStyle = "#e6e2d8";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 0.95;
      ctx.fillRect(hubX - 4.8, hubY - 3.0, 9.6, 5.6);
      ctx.strokeRect(hubX - 4.8, hubY - 3.0, 9.6, 5.6);

      const rotAngle = 2 * Math.PI * (A.rpmMean / 60) * 2.2 * tSec + 0.35;
      const bladeR = 35;
      for (let b = 0; b < 3; b++) {
        const ang = rotAngle + (b * 2 * Math.PI) / 3;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = -sa, ny = ca;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#141414";
        ctx.lineWidth = 0.88;
        ctx.beginPath();
        ctx.moveTo(hubX + ca * 2.2 + nx * 1.1, hubY + sa * 2.2 + ny * 1.1);
        ctx.quadraticCurveTo(
          hubX + ca * (bladeR * 0.34) + nx * 2.1,
          hubY + sa * (bladeR * 0.34) + ny * 2.1,
          hubX + ca * bladeR,
          hubY + sa * bladeR
        );
        ctx.quadraticCurveTo(
          hubX + ca * (bladeR * 0.42) - nx * 0.8,
          hubY + sa * (bladeR * 0.42) - ny * 0.8,
          hubX + ca * 2.2 - nx * 1.0,
          hubY + sa * 2.2 - ny * 1.0
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#eae5dc";
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(hubX, hubY, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawRichText(ctx, `${isFixed ? "f_{1,FB}" : "f_{1,SSI}"} = ${A.f1.toFixed(3)} Hz`, 10, 15, "left", 11.0);
      drawRichText(ctx, A.safe ? "Soft-stiff" : "Resonance!", w - 10, 15, "right", 11.0, A.safe ? "#141414" : "#9e2a2b");
      drawRichText(ctx, isFixed ? (isZh ? "(a) 风机叶轮旋转与塔筒固端一阶振型" : "(a) Rotor rotation & 1st fixed-base mode") : (isZh ? "(a) 风机叶轮旋转与塔筒–地基耦合振型" : "(a) Rotor rotation & 1st coupled SSI mode"), w / 2, h - 4, "center", 11.0);
    },

    // 05: Double-Couple P/S Radiation Lobes & Expanding Wavefronts around Fault Strike (Seismological Crimson-Red Theme)
    source: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.srAnim) return;
      const { ctx, w, h } = c;
      const cx = w * 0.5, cy = 91;
      const strikeRad = (state.srAnim.strike - 90) * DEG2RAD;
      const auxRad = strikeRad + Math.PI * 0.5;

      // Expanding wavefront contours in warm seismological crimson
      for (let ring = 0; ring < 3; ring++) {
        const prog = ((tSec * 0.42 + ring / 3 + 0.25) % 1);
        const rBase = 10 + prog * 65;
        ctx.strokeStyle = `rgba(178, 34, 34, ${(1 - prog) * 0.44})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        for (let k = 0; k <= 90; k++) {
          const th = (k / 90) * Math.PI * 2;
          const rad = rBase * (0.45 + 0.55 * Math.abs(Math.sin(2 * (th - strikeRad))));
          const px = cx + rad * Math.cos(th), py = cy + rad * Math.sin(th);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // 4-lobe P-wave radiation pattern: compressional (+) seismological crimson-red (#b22222), dilatational (-) dashed slate unfilled
      [1, -1].forEach((sgn) => {
        ctx.strokeStyle = sgn > 0 ? "#b22222" : "#5c6672";
        ctx.lineWidth = sgn > 0 ? 1.4 : 1.05;
        ctx.setLineDash(sgn > 0 ? [] : [3.2, 2.4]);
        ctx.beginPath();
        for (let k = 0; k <= 120; k++) {
          const th = (k / 120) * Math.PI * 2;
          const val = Math.sin(2 * (th - strikeRad));
          const r = (sgn * val > 0 ? Math.abs(val) : 0) * 54;
          const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (sgn > 0) {
          ctx.fillStyle = "rgba(178, 34, 34, 0.14)";
          ctx.fill();
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Auxiliary nodal line (dashed) & Primary fault trace (solid carbon black)
      ctx.strokeStyle = "#7a7a7a";
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(cx - 58 * Math.cos(auxRad), cy - 58 * Math.sin(auxRad));
      ctx.lineTo(cx + 58 * Math.cos(auxRad), cy + 58 * Math.sin(auxRad));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(cx - 62 * Math.cos(strikeRad), cy - 62 * Math.sin(strikeRad));
      ctx.lineTo(cx + 62 * Math.cos(strikeRad), cy + 62 * Math.sin(strikeRad));
      ctx.stroke();

      drawRichText(ctx, `M_w = ${state.srAnim.mw.toFixed(1)}`, 10, 15, "left", 11.0);
      drawRichText(ctx, `φ = ${Math.round(state.srAnim.strike)}°`, w - 10, 15, "right", 11.0);
      drawRichText(ctx, isZh ? "(a) 双力偶震源四象限辐射花样" : "(a) Double-couple radiation pattern", w / 2, h - 4, "center", 11.0);
    },

    // 06: Rayleigh Surface-Wave Retrograde Elliptical Particle-Motion Lagrangian Mesh
    wave: function (canvas, state, tSec, isZh) {
      const c = prepareHiDpiCanvas(canvas);
      if (!c || !state.wvAnim) return;
      const { ctx, w, h } = c;
      const nCols = 17, nRows = 6;
      const x0 = 20, x1 = w - 20, yTop = 44, yBot = 148;
      const lamPx = 112;
      const k = (2 * Math.PI) / lamPx;
      const omegaT = 2 * Math.PI * 0.9 * tSec + 0.5;

      function dispAt(xg, yg, rowIdx) {
        const zNorm = rowIdx / (nRows - 1);
        const ax = 7.2 * Math.exp(-1.9 * zNorm) - 2.1 * Math.exp(-0.85 * zNorm);
        const az = 10.6 * Math.exp(-1.15 * zNorm);
        const ph = k * xg - omegaT;
        return [xg - ax * Math.sin(ph), yg - az * Math.cos(ph)];
      }

      // Subtle warm half-space continuum wash under deformed free surface
      ctx.fillStyle = "#f7f5ef";
      ctx.beginPath();
      for (let col = 0; col < nCols; col++) {
        const xg = x0 + (col / (nCols - 1)) * (x1 - x0);
        const pt = dispAt(xg, yTop, 0);
        if (col === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.lineTo(x1, yBot);
      ctx.lineTo(x0, yBot);
      ctx.closePath();
      ctx.fill();

      // Deformed horizontal & vertical Lagrangian grid lines
      for (let r = 0; r < nRows; r++) {
        const yg = yTop + (r / (nRows - 1)) * (yBot - yTop);
        ctx.strokeStyle = r === 0 ? "#141414" : "#c4bfb4";
        ctx.lineWidth = r === 0 ? 1.45 : 0.75;
        ctx.beginPath();
        for (let col = 0; col < nCols; col++) {
          const xg = x0 + (col / (nCols - 1)) * (x1 - x0);
          const pt = dispAt(xg, yg, r);
          if (col === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = "#cbc6bc";
      ctx.lineWidth = 0.7;
      for (let col = 0; col < nCols; col++) {
        const xg = x0 + (col / (nCols - 1)) * (x1 - x0);
        ctx.beginPath();
        for (let r = 0; r < nRows; r++) {
          const yg = yTop + (r / (nRows - 1)) * (yBot - yTop);
          const pt = dispAt(xg, yg, r);
          if (r === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
      }

      // Tracked particles & retrograde elliptical orbits (white-filled markers with mineral outlines)
      [0, 2].forEach((rTrack) => {
        const xg = x0 + (8 / (nCols - 1)) * (x1 - x0);
        const yg = yTop + (rTrack / (nRows - 1)) * (yBot - yTop);
        const zNorm = rTrack / (nRows - 1);
        const ax = Math.abs(7.2 * Math.exp(-1.9 * zNorm) - 2.1 * Math.exp(-0.85 * zNorm));
        const az = 10.6 * Math.exp(-1.15 * zNorm);
        ctx.strokeStyle = "#5c6672";
        ctx.lineWidth = 0.8;
        ctx.setLineDash([2.2, 2]);
        ctx.beginPath();
        ctx.ellipse(xg, yg, ax, az, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const pt = dispAt(xg, yg, rTrack);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = rTrack === 0 ? "#9e2a2b" : "#23496d";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      drawArrowLine(ctx, x0 + 6, 27, x0 + 34, 27, "#141414");
      ctx.fillStyle = "#141414";
      ctx.font = `italic 10.6px ${SERIF_FONT}`;
      ctx.textAlign = "left";
      ctx.fillText("cR", x0 + 38, 30);

      drawRichText(ctx, `V_R = ${state.wvAnim.vr.toFixed(0)} m/s`, 10, 15, "left", 11.0);
      drawRichText(ctx, `λ_R = ${state.wvAnim.lamR.toFixed(1)} m`, w - 10, 15, "right", 11.0);
      drawRichText(ctx, isZh ? "(a) 瑞雷面波质点逆行椭圆运动与衰减" : "(a) Rayleigh retrograde elliptical motion", w / 2, h - 4, "center", 11.0);
    }
  };

  /* ------------------------------------------------------------------------
     9. Interactive UI Mounting inside `#seismicToolsMount`
     ------------------------------------------------------------------------ */
  function mountSeismicTools(mountEl, lang) {
    if (!mountEl) return;
    if (mountEl._rafId) {
      cancelAnimationFrame(mountEl._rafId);
      mountEl._rafId = null;
    }
    const isZh = lang === "zh";
    const prefersReduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const T = isZh
      ? {
          tab1: "01 · 地震动反应谱与选波调幅",
          tab2: "02 · 抗震规范设计反应谱对比",
          tab3: "03 · 分层场地 Vs30 与传递函数",
          tab4: "04 · 风机频率、SSI 与 1P/3P 共振",
          tab5: "05 · 震源定标与震源机制沙滩球",
          tab6: "06 · 弹性波模量、瑞雷波与网格/人工边界",
          liveTag: "物理模型与动力示意",
          pauseBtn: "暂停",
          playBtn: "播放",
          presetLbl: "内置示例地震动",
          pNear: "近断层脉冲型合成波 (0.42g)",
          pFar: "远场宽频合成波 (0.24g)",
          pRicker: "Ricker子波脉冲 (2.0Hz)",
          uploadBtn: "导入本地波形（.AT2/.txt/.csv）",
          dtLbl: "采样间隔 Δt (s)",
          unitLbl: "导入单位",
          dampLbl: "阻尼比 ζ",
          dampMulti: "2% / 5% / 10% 对比",
          specKindLbl: "谱类型",
          thKindLbl: "中间视图",
          thAcc: "加速度时程 a(t)",
          thVel: "速度时程 v(t)",
          thFft: "傅里叶幅值谱 |A(f)|",
          scaleMatchChk: "匹配 GB 50011 目标谱调幅（8度0.20g中震II类2组）",
          expWaveCsv: "导出时程 CSV",
          expSpecCsv: "导出反应谱 CSV",
          expCsv: "导出数据 CSV",
          expSvg: "下载矢量图 SVG",
          dropHint: "支持直接拖入 PEER NGA-West2 (.AT2) 或单/双列文本；已启用线性去趋势与短周期加密子步积分",
          // Tool 2
          intLbl: "设防烈度（GB 50011）",
          lvlLbl: "地震水准",
          lvlFreq: "多遇地震（小震）",
          lvlBasic: "设防地震（中震）",
          lvlRare: "罕遇地震（大震·Tg+0.05s）",
          siteLbl: "场地类别",
          grpLbl: "设计地震分组",
          grp1: "第一组",
          grp2: "第二组",
          grp3: "第三组",
          t1Lbl: "结构周期 T₁ (s)",
          asceToggle: "叠加 ASCE 7-22 设计谱对比",
          // Tool 3
          profPreset: "典型场地剖面预设",
          prBasin: "盆地/平原软弱沉积场地（III类）",
          prStiff: "浅覆中硬土层–基岩场地（II类）",
          prMarine: "滨海深厚软土饱和场地（IV类）",
          addLayer: "+ 新增土层",
          rockLbl: "底部半空间基岩",
          colIdx: "层号",
          colH: "厚度 h (m)",
          colVs: "剪切波速 Vs (m/s)",
          colRho: "密度 ρ (kg/m³)",
          colXi: "阻尼比 ξ (%)",
          // Tool 4 (Wind Turbine)
          wtPresetLbl: "标准基准风机预设",
          wpNrel5: "NREL 5-MW 国际基准风机 (H=87.6m)",
          wpMtn6: "川西山地 6.25-MW 陆上高塔风机 (H=110m)",
          wpDtu10: "DTU / IEA 10-MW 海上单桩风机 (H=115.6m)",
          wpIea15: "IEA 15-MW 深远海大型单桩风机 (H=140m)",
          wtHLbl: "塔筒高度 H (m)",
          wtDbLbl: "底部外径 Db (m)",
          wtDtLbl: "顶部外径 Dt (m)",
          wtTbLbl: "底部壁厚 tb (mm)",
          wtRnaLbl: "机舱–叶轮组件质量 (t)",
          wtFndLbl: "基础与SSI类型",
          wfMono: "柔性单桩基础（考虑SSI）",
          wfFoot: "山区扩展重力基础（考虑SSI）",
          wfFixed: "刚性固端（不考虑SSI）",
          wtVsLbl: "地基剪切波速 Vs (m/s)",
          wtRpmLbl: "额定转速区间 (rpm)",
          // Tool 5 (Source)
          srcPresetLbl: "典型发震机制预设",
          spThrust: "逆冲断层（汶川型 229°/33°/122°）",
          spStrike: "走滑断层（鲜水河型 135°/85°/5°）",
          spNormal: "正断层（拉张盆地型 0°/50°/-90°）",
          spOblique: "斜逆冲断层（60°/55°/45°）",
          mwLbl: "矩震级 Mw",
          dsLbl: "应力降 Δσ (MPa)",
          strikeLbl: "走向 Strike φ (°)",
          dipLbl: "倾角 Dip δ (°)",
          rakeLbl: "滑动角 Rake λ (°)",
          betaLbl: "震源区剪切波速 β (km/s)",
          // Tool 6 (Wave)
          matPresetLbl: "典型岩土/工程介质预设",
          mpClay: "软弱饱和黏土（Vs=150, Vp=1450）",
          mpSand: "中密砂砾层（Vs=320, Vp=850）",
          mpRock: "风化花岗岩基岩（Vs=850, Vp=1850）",
          mpCrust: "上地壳完整岩体（Vs=3460, Vp=6000）",
          mpConc: "C40结构混凝土（E=32.5GPa, ν=0.20）",
          inModeLbl: "输入参数对",
          imVel: "波速输入 (Vp, Vs, ρ)",
          imMod: "弹性模量输入 (E, ν, ρ)",
          fmaxLbl: "最高模拟频率 f_max (Hz)",
          rbLbl: "人工边界半径 R_b (m)",
          dimLbl: "人工边界维度"
        }
      : {
          tab1: "01 · Ground-Motion & Spectrum",
          tab2: "02 · Multi-Code Design Spectrum",
          tab3: "03 · Site Vs30 & 1D Transfer",
          tab4: "04 · Wind Turbine SSI & 1P/3P",
          tab5: "05 · Source Scaling & Beachball",
          tab6: "06 · Wave Moduli & Mesh/Boundary",
          liveTag: "Physical schematic",
          pauseBtn: "Pause",
          playBtn: "Play",
          presetLbl: "Example Ground Motion",
          pNear: "Synthetic Near-Fault Pulse (0.42g)",
          pFar: "Synthetic Far-Field Broadband (0.24g)",
          pRicker: "Ricker Wavelet (2.0 Hz)",
          uploadBtn: "Load Record (.AT2 / .txt / .csv)",
          dtLbl: "Time Step Δt (s)",
          unitLbl: "Input Unit",
          dampLbl: "Damping ζ",
          dampMulti: "2% / 5% / 10% Overlay",
          specKindLbl: "Spectrum",
          thKindLbl: "Center Plot",
          thAcc: "Acceleration a(t)",
          thVel: "Velocity v(t)",
          thFft: "Fourier Spectrum |A(f)|",
          scaleMatchChk: "Scale to GB 50011 Target (8-0.20g DBE Site II Grp 2)",
          expWaveCsv: "Export Motion CSV",
          expSpecCsv: "Export Spectrum CSV",
          expCsv: "Export CSV",
          expSvg: "Download SVG",
          dropHint: "Drag & drop PEER NGA-West2 (.AT2) or 1-/2-col text files · Linear detrend & short-period sub-stepping",
          intLbl: "Intensity (GB 50011)",
          lvlLbl: "Hazard Level",
          lvlFreq: "Frequent (SLE)",
          lvlBasic: "Basic Design (DBE)",
          lvlRare: "Rare (MCE · Tg+0.05s)",
          siteLbl: "Site Class",
          grpLbl: "Design Earthquake Group",
          grp1: "Group 1",
          grp2: "Group 2",
          grp3: "Group 3",
          t1Lbl: "Period T₁ (s)",
          asceToggle: "Overlay ASCE 7-22 Spectrum",
          profPreset: "Soil Profile Preset",
          prBasin: "Soft Sedimentary Basin (Class III)",
          prStiff: "Shallow Stiff Soil over Rock (Class II)",
          prMarine: "Deep Coastal Soft Clay (Class IV)",
          addLayer: "+ Add Soil Layer",
          rockLbl: "Elastic Half-Space Bedrock",
          colIdx: "Layer",
          colH: "Thickness h (m)",
          colVs: "Shear-Wave Velocity Vs (m/s)",
          colRho: "Density ρ (kg/m³)",
          colXi: "Damping ξ (%)",
          wtPresetLbl: "Reference Wind Turbine",
          wpNrel5: "NREL 5-MW Baseline Turbine (H=87.6m)",
          wpMtn6: "Mountain Onshore 6.25-MW Tall Tower (H=110m)",
          wpDtu10: "DTU / IEA 10-MW Offshore Monopile (H=115.6m)",
          wpIea15: "IEA 15-MW Offshore Monopile (H=140m)",
          wtHLbl: "Tower Height H (m)",
          wtDbLbl: "Base Dia. Db (m)",
          wtDtLbl: "Top Dia. Dt (m)",
          wtTbLbl: "Base Wall tb (mm)",
          wtRnaLbl: "RNA Mass (t)",
          wtFndLbl: "Foundation & SSI",
          wfMono: "Flexible Monopile (SSI)",
          wfFoot: "Gravity Spread Footing (SSI)",
          wfFixed: "Rigid Fixed-Base (No SSI)",
          wtVsLbl: "Soil Shear-Wave Velocity Vs (m/s)",
          wtRpmLbl: "Rotor Speed Band (rpm)",
          srcPresetLbl: "Focal Mechanism Preset",
          spThrust: "Thrust Fault (Wenchuan-type 229°/33°/122°)",
          spStrike: "Strike-Slip (Xianshuihe-type 135°/85°/5°)",
          spNormal: "Pure Normal Fault (0°/50°/-90°)",
          spOblique: "Reverse-Oblique (60°/55°/45°)",
          mwLbl: "Moment Mag. Mw",
          dsLbl: "Stress Drop Δσ (MPa)",
          strikeLbl: "Strike φ (°)",
          dipLbl: "Dip δ (°)",
          rakeLbl: "Rake λ (°)",
          betaLbl: "Source Shear-Wave Velocity β (km/s)",
          matPresetLbl: "Geomaterial / Media Preset",
          mpClay: "Soft Saturated Clay (Vs=150, Vp=1450)",
          mpSand: "Medium-Dense Gravel/Sand (Vs=320, Vp=850)",
          mpRock: "Weathered Granite Bedrock (Vs=850, Vp=1850)",
          mpCrust: "Intact Upper Crustal Rock (Vs=3460, Vp=6000)",
          mpConc: "C40 Structural Concrete (E=32.5 GPa, ν=0.20)",
          inModeLbl: "Input Pair",
          imVel: "Wave Speeds (Vp, Vs, ρ)",
          imMod: "Elastic Moduli (E, ν, ρ)",
          fmaxLbl: "Max Frequency f_max (Hz)",
          rbLbl: "Boundary Radius R_b (m)",
          dimLbl: "Boundary Dimension"
        };

    const animBoxHtml = (canvasId) => `
      <div class="stools-anim-box">
        <div class="stools-anim-head">
          <span class="stools-anim-badge">${T.liveTag}</span>
          <button class="stools-anim-toggle" type="button" data-anim-toggle>${prefersReduced ? T.playBtn : T.pauseBtn}</button>
        </div>
        <canvas class="stools-anim-canvas" id="${canvasId}"></canvas>
      </div>
    `;

    mountEl.innerHTML = `
      <div class="stools-shell">
        <div class="stools-tabs stools-tabs-6" role="tablist">
          <button class="stools-tab active" data-stool-tab="gm" type="button">${T.tab1}</button>
          <button class="stools-tab" data-stool-tab="code" type="button">${T.tab2}</button>
          <button class="stools-tab" data-stool-tab="site" type="button">${T.tab3}</button>
          <button class="stools-tab" data-stool-tab="wind" type="button">${T.tab4}</button>
          <button class="stools-tab" data-stool-tab="source" type="button">${T.tab5}</button>
          <button class="stools-tab" data-stool-tab="wave" type="button">${T.tab6}</button>
        </div>

        <!-- ==================== TOOL 1: GM & RESPONSE SPECTRUM ==================== -->
        <div class="stools-pane active" id="stoolPaneGm">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.presetLbl}</span>
              <select id="gmPresetSel">
                <option value="nearfault">${T.pNear}</option>
                <option value="farfield">${T.pFar}</option>
                <option value="ricker">${T.pRicker}</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.thKindLbl}</span>
              <select id="gmLeftView">
                <option value="acc">${T.thAcc}</option>
                <option value="vel">${T.thVel}</option>
                <option value="fft">${T.thFft}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.specKindLbl}</span>
              <select id="gmSpecKind">
                <option value="sa">Sa (g)</option>
                <option value="psv">PSV (cm/s)</option>
                <option value="sd">Sd (cm)</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.dampLbl}</span>
              <select id="gmZetaSel">
                <option value="0.05" selected>5%</option>
                <option value="0.02">2%</option>
                <option value="0.01">1% (Wind Tower)</option>
                <option value="0.10">10%</option>
                <option value="multi">${T.dampMulti}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.dtLbl}</span>
              <input id="gmDtInput" type="number" step="0.001" min="0.0005" max="0.5" value="0.01" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.unitLbl}</span>
              <select id="gmUnitSel">
                <option value="1">g</option>
                <option value="0.001019716">cm/s² (gal)</option>
                <option value="0.1019716">m/s²</option>
              </select>
            </label>
            <div class="stools-upload-wrap">
              <input id="gmFileInput" type="file" accept=".at2,.AT2,.txt,.csv,.dat" hidden />
              <button class="section-more-btn" id="gmUploadBtn" type="button">${T.uploadBtn}</button>
            </div>
            <label class="stools-check"><input id="gmScaleChk" type="checkbox" /><span>${T.scaleMatchChk}</span></label>
          </div>
          <div class="stools-kpis" id="gmKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("gmAnimCanvas")}
            <div class="stools-chart-box" id="gmChartLeft"></div>
            <div class="stools-chart-box" id="gmChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status" id="gmRecordStatus">${T.dropHint}</span>
            <div class="stools-actions">
              <button class="card-more-btn" id="gmExportWaveCsv" type="button">${T.expWaveCsv}</button>
              <button class="card-more-btn" id="gmExportCsv" type="button">${T.expSpecCsv}</button>
              <button class="card-more-btn" id="gmExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>

        <!-- ==================== TOOL 2: CODE DESIGN SPECTRUM ==================== -->
        <div class="stools-pane" id="stoolPaneCode">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.intLbl}</span>
              <select id="cdIntSel">
                <option value="6_005">6 (0.05g)</option>
                <option value="7_010">7 (0.10g)</option>
                <option value="7_015">7 (0.15g)</option>
                <option value="8_020" selected>8 (0.20g)</option>
                <option value="8_030">8 (0.30g)</option>
                <option value="9_040">9 (0.40g)</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.lvlLbl}</span>
              <select id="cdLvlSel">
                <option value="freq">${T.lvlFreq}</option>
                <option value="basic" selected>${T.lvlBasic}</option>
                <option value="rare">${T.lvlRare}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.siteLbl}</span>
              <select id="cdSiteSel">
                <option value="I0">I₀</option>
                <option value="I1">I₁</option>
                <option value="II" selected>II</option>
                <option value="III">III</option>
                <option value="IV">IV</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.grpLbl}</span>
              <select id="cdGrpSel">
                <option value="1">${T.grp1}</option>
                <option value="2" selected>${T.grp2}</option>
                <option value="3">${T.grp3}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.dampLbl} (%)</span>
              <input id="cdZetaInput" type="number" step="0.5" min="0.5" max="25" value="5.0" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.t1Lbl}</span>
              <input id="cdT1Input" type="number" step="0.1" min="0.05" max="6.0" value="1.5" />
            </label>
            <label class="stools-check"><input id="cdAsceChk" type="checkbox" checked /><span>${T.asceToggle}</span></label>
          </div>
          <div class="stools-kpis" id="cdKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("cdAnimCanvas")}
            <div class="stools-chart-box" id="cdChartLeft"></div>
            <div class="stools-chart-box" id="cdChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status">${isZh ? "依据 GB 50011-2010（2016年版）第5.1.4–5.1.5条（含罕遇地震Tg+0.05s及阻尼调整系数）与 ASCE 7-22" : "GB 50011-2010 (2016) Clauses 5.1.4–5.1.5 (Rare Tg+0.05s & damping modifiers) and ASCE 7-22"}</span>
            <div class="stools-actions">
              <button class="card-more-btn" id="cdExportCsv" type="button">${T.expCsv}</button>
              <button class="card-more-btn" id="cdExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>

        <!-- ==================== TOOL 3: 1D SITE Vs30 & TRANSFER FUNCTION ==================== -->
        <div class="stools-pane" id="stoolPaneSite">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.profPreset}</span>
              <select id="stPresetSel">
                <option value="basin">${T.prBasin}</option>
                <option value="stiff">${T.prStiff}</option>
                <option value="marine">${T.prMarine}</option>
              </select>
            </label>
            <button class="section-more-btn" id="stAddLayerBtn" type="button">${T.addLayer}</button>
          </div>
          <div class="stools-table-wrap">
            <table class="stools-layer-table">
              <thead><tr><th>${T.colIdx}</th><th>${T.colH}</th><th>${T.colVs}</th><th>${T.colRho}</th><th>${T.colXi}</th><th></th></tr></thead>
              <tbody id="stLayerTbody"></tbody>
              <tfoot>
                <tr class="stools-rock-row">
                  <td><strong>${T.rockLbl}</strong></td><td>∞</td>
                  <td><input id="stRockVs" type="number" step="20" min="150" max="4000" value="760" /></td>
                  <td><input id="stRockRho" type="number" step="50" min="1500" max="3200" value="2350" /></td>
                  <td><input id="stRockXi" type="number" step="0.2" min="0.2" max="10" value="1.0" /></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div class="stools-kpis" id="stKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("stAnimCanvas")}
            <div class="stools-chart-box" id="stChartLeft"></div>
            <div class="stools-chart-box" id="stChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status">${isZh ? "按 GB 50011 第4.1.4–4.1.6条自动判定覆盖层厚度dz与等效剪切波速vse，并由一维黏弹性SH波 Haskell–Thomson 复传递矩阵求解放大谱" : "GB 50011 Clauses 4.1.4–4.1.6 dz & vse classification + 1D viscoelastic SH Haskell–Thomson transfer matrix"}</span>
            <div class="stools-actions">
              <button class="card-more-btn" id="stExportCsv" type="button">${T.expCsv}</button>
              <button class="card-more-btn" id="stExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>

        <!-- ==================== TOOL 4: WIND TURBINE SSI & 1P/3P CAMPBELL ==================== -->
        <div class="stools-pane" id="stoolPaneWind">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.wtPresetLbl}</span>
              <select id="wtPresetSel">
                <option value="nrel5">${T.wpNrel5}</option>
                <option value="mtn6">${T.wpMtn6}</option>
                <option value="dtu10">${T.wpDtu10}</option>
                <option value="iea15">${T.wpIea15}</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.wtFndLbl}</span>
              <select id="wtFndSel">
                <option value="monopile">${T.wfMono}</option>
                <option value="footing">${T.wfFoot}</option>
                <option value="fixed">${T.wfFixed}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtHLbl}</span>
              <input id="wtHInput" type="number" step="2" min="30" max="240" value="87.6" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtDbLbl}</span>
              <input id="wtDbInput" type="number" step="0.2" min="2.0" max="15.0" value="6.0" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtDtLbl}</span>
              <input id="wtDtInput" type="number" step="0.2" min="1.5" max="10.0" value="3.87" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtTbLbl}</span>
              <input id="wtTbInput" type="number" step="1" min="10" max="140" value="35.1" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtRnaLbl}</span>
              <input id="wtRnaInput" type="number" step="10" min="30" max="2000" value="350" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtVsLbl}</span>
              <input id="wtVsInput" type="number" step="20" min="80" max="1500" value="220" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.wtRpmLbl}</span>
              <input id="wtRpmInput" type="text" value="6.9-12.1" />
            </label>
          </div>
          <div class="stools-kpis" id="wtKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("wtAnimCanvas")}
            <div class="stools-chart-box" id="wtChartLeft"></div>
            <div class="stools-chart-box" id="wtChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status" id="wtFootNote"></span>
            <div class="stools-actions">
              <button class="card-more-btn" id="wtExportCsv" type="button">${T.expCsv}</button>
              <button class="card-more-btn" id="wtExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>

        <!-- ==================== TOOL 5: SOURCE SCALING & FOCAL MECHANISM BEACHBALL ==================== -->
        <div class="stools-pane" id="stoolPaneSource">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.srcPresetLbl}</span>
              <select id="srPresetSel">
                <option value="thrust">${T.spThrust}</option>
                <option value="strike">${T.spStrike}</option>
                <option value="normal">${T.spNormal}</option>
                <option value="oblique">${T.spOblique}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span>${T.mwLbl}</span>
              <input id="srMwInput" type="number" step="0.1" min="2.5" max="9.5" value="7.9" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.dsLbl}</span>
              <input id="srDsInput" type="number" step="0.5" min="0.1" max="100" value="6.5" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.strikeLbl}</span>
              <input id="srStrikeInput" type="number" step="5" min="0" max="360" value="229" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.dipLbl}</span>
              <input id="srDipInput" type="number" step="5" min="0" max="90" value="33" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.rakeLbl}</span>
              <input id="srRakeInput" type="number" step="5" min="-180" max="180" value="122" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.betaLbl}</span>
              <input id="srBetaInput" type="number" step="0.1" min="1.0" max="5.0" value="3.5" />
            </label>
          </div>
          <div class="stools-kpis" id="srKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("srAnimCanvas")}
            <div class="stools-chart-box" id="srChartLeft"></div>
            <div class="stools-chart-box" id="srChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status" id="srTensorFoot"></span>
            <div class="stools-actions">
              <button class="card-more-btn" id="srExportCsv" type="button">${T.expCsv}</button>
              <button class="card-more-btn" id="srExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>

        <!-- ==================== TOOL 6: ELASTODYNAMIC WAVE MODULI, MESH & BOUNDARY ==================== -->
        <div class="stools-pane" id="stoolPaneWave">
          <div class="stools-controls">
            <label class="stools-field"><span>${T.matPresetLbl}</span>
              <select id="wvPresetSel">
                <option value="sand">${T.mpSand}</option>
                <option value="clay">${T.mpClay}</option>
                <option value="rock">${T.mpRock}</option>
                <option value="crust">${T.mpCrust}</option>
                <option value="conc">${T.mpConc}</option>
              </select>
            </label>
            <label class="stools-field"><span>${T.inModeLbl}</span>
              <select id="wvModeSel">
                <option value="vel">${T.imVel}</option>
                <option value="mod">${T.imMod}</option>
              </select>
            </label>
            <label class="stools-field stools-field-sm"><span id="wvP1Lbl">Vp (m/s)</span>
              <input id="wvP1Input" type="number" step="10" min="0.01" max="15000" value="850" />
            </label>
            <label class="stools-field stools-field-sm"><span id="wvP2Lbl">Vs (m/s)</span>
              <input id="wvP2Input" type="number" step="10" min="0.001" max="9000" value="320" />
            </label>
            <label class="stools-field stools-field-sm"><span>ρ (kg/m³)</span>
              <input id="wvRhoInput" type="number" step="20" min="500" max="5000" value="1980" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.fmaxLbl}</span>
              <input id="wvFmaxInput" type="number" step="1" min="0.5" max="100" value="15" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.rbLbl}</span>
              <input id="wvRbInput" type="number" step="10" min="5" max="10000" value="100" />
            </label>
            <label class="stools-field stools-field-sm"><span>${T.dimLbl}</span>
              <select id="wvDimSel">
                <option value="3d">3D (αN=1.33, αT=0.67)</option>
                <option value="2d">2D (αN=1.00, αT=0.50)</option>
              </select>
            </label>
          </div>
          <div class="stools-kpis" id="wvKpiStrip"></div>
          <div class="stools-visual-trio">
            ${animBoxHtml("wvAnimCanvas")}
            <div class="stools-chart-box" id="wvChartLeft"></div>
            <div class="stools-chart-box" id="wvChartRight"></div>
          </div>
          <div class="stools-foot">
            <span class="stools-status" id="wvBoundaryFoot"></span>
            <div class="stools-actions">
              <button class="card-more-btn" id="wvExportCsv" type="button">${T.expCsv}</button>
              <button class="card-more-btn" id="wvExportSvg" type="button">${T.expSvg}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Shared animation state
    let activeTabKey = "gm";
    let animPaused = prefersReduced;
    const animState = { gmAnim: null, cdAnim: null, stAnim: null, wtAnim: null, srAnim: null, wvAnim: null };
    const canvasMap = {
      gm: mountEl.querySelector("#gmAnimCanvas"),
      code: mountEl.querySelector("#cdAnimCanvas"),
      site: mountEl.querySelector("#stAnimCanvas"),
      wind: mountEl.querySelector("#wtAnimCanvas"),
      source: mountEl.querySelector("#srAnimCanvas"),
      wave: mountEl.querySelector("#wvAnimCanvas")
    };

    function drawSingleAnimFrame(tSec) {
      const fn = ANIM_DRAWERS[activeTabKey];
      if (fn) fn(canvasMap[activeTabKey], animState, tSec, isZh);
    }

    const tStart = performance.now();
    function animTick(now) {
      if (!document.body.contains(mountEl)) return;
      if (!animPaused) {
        drawSingleAnimFrame((now - tStart) / 1000);
      }
      mountEl._rafId = requestAnimationFrame(animTick);
    }

    mountEl.querySelectorAll("[data-anim-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        animPaused = !animPaused;
        mountEl.querySelectorAll("[data-anim-toggle]").forEach((b) => {
          b.textContent = animPaused ? T.playBtn : T.pauseBtn;
        });
      });
    });

    const tabs = mountEl.querySelectorAll("[data-stool-tab]");
    const panes = {
      gm: mountEl.querySelector("#stoolPaneGm"),
      code: mountEl.querySelector("#stoolPaneCode"),
      site: mountEl.querySelector("#stoolPaneSite"),
      wind: mountEl.querySelector("#stoolPaneWind"),
      source: mountEl.querySelector("#stoolPaneSource"),
      wave: mountEl.querySelector("#stoolPaneWave")
    };
    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTabKey = btn.getAttribute("data-stool-tab");
        tabs.forEach((b) => b.classList.toggle("active", b === btn));
        Object.keys(panes).forEach((k) => panes[k].classList.toggle("active", k === activeTabKey));
        drawSingleAnimFrame((performance.now() - tStart) / 1000);
      });
    });

    /* ================= WIRE TOOL 1 (GM, SPECTRUM & SCALING) ================= */
    const periods = new Float64Array(136);
    periods[0] = 0.0;
    for (let i = 1; i < 136; i++) periods[i] = i <= 50 ? i * 0.02 : 1.0 + ((i - 50) / 85) * 4.0;
    let gmState = buildPresetRecord("nearfault");
    let gmLastExport = { periods, primarySpec: null, multiSpecs: null, ims: null, zetaVal: "0.05", scaleFactor: 1 };

    function renderGmTool() {
      const dt = gmState.dt, acc = gmState.acc, n = acc.length;
      const timeArr = new Float64Array(n);
      for (let i = 0; i < n; i++) timeArr[i] = i * dt;

      const ims = analyzeTimeHistoryIMs(acc, dt);
      const zetaVal = mountEl.querySelector("#gmZetaSel").value;
      const specKind = mountEl.querySelector("#gmSpecKind").value;
      const leftView = mountEl.querySelector("#gmLeftView").value;
      const matchTarget = mountEl.querySelector("#gmScaleChk").checked;

      let specSeries = [], primarySpec = null, scaleFactor = 1.0;
      const zNum = zetaVal === "multi" ? 0.05 : parseFloat(zetaVal) || 0.05;

      if (zetaVal === "multi" && !matchTarget) {
        const s2 = computeNigamJennings(acc, dt, 0.02, periods);
        const s5 = computeNigamJennings(acc, dt, 0.05, periods);
        const s10 = computeNigamJennings(acc, dt, 0.10, periods);
        primarySpec = s5;
        gmLastExport.multiSpecs = { s2, s5, s10 };
        const pick = (s) => (specKind === "psv" ? s.psvCms : specKind === "sd" ? s.sdCm : s.saG);
        specSeries = [
          { x: periods, y: pick(s2), color: "#9e2a2b", width: 1.25, dash: "5,3", label: "ζ = 2%" },
          { x: periods, y: pick(s5), color: "#141414", width: 1.5, label: "ζ = 5%" },
          { x: periods, y: pick(s10), color: "#23496d", width: 1.25, dash: "2.5,2.2", label: "ζ = 10%" }
        ];
      } else {
        const sp = computeNigamJennings(acc, dt, zNum, periods);
        primarySpec = sp;
        gmLastExport.multiSpecs = null;
        if (matchTarget && specKind === "sa") {
          const targetArr = new Float64Array(periods.length);
          let num = 0, den = 0;
          for (let i = 0; i < periods.length; i++) {
            targetArr[i] = evalGb50011Alpha(periods[i], 0.45, 0.40, zNum);
            if (periods[i] >= 0.1 && periods[i] <= 2.5) {
              num += sp.saG[i] * targetArr[i];
              den += sp.saG[i] * sp.saG[i];
            }
          }
          scaleFactor = den > 1e-12 ? num / den : 1.0;
          const scaledSa = new Float64Array(periods.length);
          for (let i = 0; i < periods.length; i++) scaledSa[i] = sp.saG[i] * scaleFactor;
          specSeries = [
            { x: periods, y: scaledSa, color: "#141414", width: 1.45, label: `SF = ${scaleFactor.toFixed(2)}` },
            { x: periods, y: targetArr, color: "#9e2a2b", width: 1.35, dash: "5,3", label: "GB 50011" }
          ];
        } else {
          const pick = specKind === "psv" ? sp.psvCms : specKind === "sd" ? sp.sdCm : sp.saG;
          specSeries = [{ x: periods, y: pick, color: "#141414", width: 1.45, label: `ζ = ${(zNum * 100).toFixed(0)}%` }];
        }
      }
      gmLastExport = { periods, primarySpec, multiSpecs: gmLastExport.multiSpecs, ims, zetaVal, scaleFactor };

      let peakSa = 0, tp = 0.5;
      for (let i = 1; i < periods.length; i++) {
        if (primarySpec.saG[i] > peakSa) { peakSa = primarySpec.saG[i]; tp = periods[i]; }
      }

      const sdofTrace = computeSingleSdofTrace(acc, dt, zNum, tp);
      animState.gmAnim = {
        acc, dt, dispCm: ims.dispCm, maxDispCm: ims.pgdCm,
        uArr: sdofTrace.uArr, maxU: sdofTrace.maxU, tp, peakSa: peakSa * scaleFactor
      };

      mountEl.querySelector("#gmKpiStrip").innerHTML = [
        ["PGA", `${ims.pgaG.toFixed(3)} g`, `${ims.pgaGal.toFixed(1)} cm/s<sup>2</sup>`],
        ["PGV", `${ims.pgvCms.toFixed(2)} cm/s`, `PGD ${ims.pgdCm.toFixed(2)} cm`],
        [isZh ? "峰值反应谱 S<sub>a</sub>" : "Peak S<sub>a</sub>", `${(peakSa * scaleFactor).toFixed(3)} g`, `T<sub>p</sub> = ${tp.toFixed(2)} s`],
        [isZh ? "Arias 强度 I<sub>A</sub>" : "Arias Intensity I<sub>A</sub>", `${ims.ariasMs.toFixed(3)} m/s`, "Husid Energy"],
        [isZh ? "显著持时 D<sub>5–95</sub>" : "Significant Duration D<sub>5–95</sub>", `${ims.d595.toFixed(2)} s`, `${ims.t5.toFixed(1)}–${ims.t95.toFixed(1)} s`],
        [
          matchTarget ? (isZh ? "最优调幅系数 SF" : "Optimal Scale SF") : (isZh ? "记录长度" : "Record Length"),
          matchTarget ? `${scaleFactor.toFixed(3)}×` : `${((n - 1) * dt).toFixed(1)} s`,
          matchTarget ? `PGA' = ${(ims.pgaG * scaleFactor).toFixed(3)}g` : `${n} pts · Δt = ${dt}s`
        ]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      let leftSvg = "";
      if (leftView === "fft") {
        const fft = computeFourierSpectrum(acc, dt);
        let ym = 0;
        for (let i = 0; i < fft.amps.length; i++) ym = Math.max(ym, fft.amps[i]);
        leftSvg = renderCartesianSvg({
          xMin: 0, xMax: Math.min(25, fft.freqs[fft.freqs.length - 1] || 20), yMin: 0, yMax: ym * 1.12 || 0.1,
          xLabel: isZh ? "频率 f (Hz)" : "Frequency, f (Hz)",
          yLabel: isZh ? "傅里叶幅值 |A(f)| (g·s)" : "Fourier amplitude, |A(f)| (g·s)",
          series: [{ x: fft.freqs, y: fft.amps, color: "#23496d", width: 1.25 }]
        });
      } else if (leftView === "vel") {
        const ym = ims.pgvCms * 1.15 || 1;
        leftSvg = renderCartesianSvg({
          xMin: 0, xMax: timeArr[n - 1] || 1, yMin: -ym, yMax: ym,
          xLabel: isZh ? "时间 t (s)" : "Time, t (s)",
          yLabel: isZh ? "速度 v(t) (cm/s)" : "Velocity, v(t) (cm/s)",
          series: [{ x: timeArr, y: ims.velCms, color: "#23496d", width: 1.1 }]
        });
      } else {
        const ym = ims.pgaG * 1.15 || 0.1;
        leftSvg = renderCartesianSvg({
          xMin: 0, xMax: timeArr[n - 1] || 1, yMin: -ym, yMax: ym,
          xLabel: isZh ? "时间 t (s)" : "Time, t (s)",
          yLabel: isZh ? "加速度 a(t) (g)" : "Acceleration, a(t) (g)",
          vLines: [{ x: ims.t5, color: "#7a7a7a", label: "t_{5%}", yOff: 15 }, { x: ims.t95, color: "#7a7a7a", label: "t_{95%}", yOff: 15 }],
          series: [{ x: timeArr, y: acc, color: "#141414", width: 1.0 }]
        });
      }
      mountEl.querySelector("#gmChartLeft").innerHTML = leftSvg;

      let maxSp = 0;
      specSeries.forEach((sr) => { for (let i = 0; i < sr.y.length; i++) maxSp = Math.max(maxSp, sr.y[i]); });
      const yLblMap = { sa: isZh ? "加速度反应谱 S_a (g)" : "Spectral acceleration, S_a (g)", psv: "PSV (cm/s)", sd: "S_d (cm)" };
      mountEl.querySelector("#gmChartRight").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: 5.0, yMin: 0, yMax: maxSp * 1.12 || 0.1,
        xLabel: isZh ? "自振周期 T (s)" : "Period, T (s)",
        yLabel: yLblMap[specKind],
        vLines: [{ x: tp, color: "#7a7a7a", label: `T_p = ${tp.toFixed(2)} s` }],
        series: specSeries
      });
      if (activeTabKey === "gm") drawSingleAnimFrame(0);
    }

    mountEl.querySelector("#gmPresetSel").addEventListener("change", (e) => {
      gmState = buildPresetRecord(e.target.value);
      mountEl.querySelector("#gmDtInput").value = gmState.dt;
      mountEl.querySelector("#gmRecordStatus").textContent = isZh ? gmState.labelZh : gmState.labelEn;
      renderGmTool();
    });
    ["#gmLeftView", "#gmSpecKind", "#gmZetaSel", "#gmScaleChk"].forEach((s) => mountEl.querySelector(s).addEventListener("change", renderGmTool));
    mountEl.querySelector("#gmDtInput").addEventListener("change", (e) => {
      const v = parseFloat(e.target.value);
      if (v > 0 && v <= 1) { gmState.dt = v; renderGmTool(); }
    });
    function handleUploadedRecord(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dtDefault = parseFloat(mountEl.querySelector("#gmDtInput").value) || 0.01;
        const unitScale = parseFloat(mountEl.querySelector("#gmUnitSel").value) || 1;
        const parsed = parseAccelerationText(reader.result, dtDefault, unitScale);
        if (!parsed) return;
        gmState = { dt: parsed.dt, acc: parsed.acc, labelEn: `Loaded: ${file.name}`, labelZh: `已加载：${file.name}` };
        mountEl.querySelector("#gmDtInput").value = parsed.dt;
        mountEl.querySelector("#gmRecordStatus").textContent = isZh ? gmState.labelZh : gmState.labelEn;
        renderGmTool();
      };
      reader.readAsText(file);
    }
    mountEl.querySelector("#gmUploadBtn").addEventListener("click", () => mountEl.querySelector("#gmFileInput").click());
    mountEl.querySelector("#gmFileInput").addEventListener("change", (e) => { if (e.target.files && e.target.files[0]) handleUploadedRecord(e.target.files[0]); });
    const gmPane = mountEl.querySelector("#stoolPaneGm");
    gmPane.addEventListener("dragover", (e) => e.preventDefault());
    gmPane.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleUploadedRecord(e.dataTransfer.files[0]); });
    mountEl.querySelector("#gmExportWaveCsv").addEventListener("click", () => {
      const ims = gmLastExport.ims, sf = gmLastExport.scaleFactor || 1;
      const dt = gmState.dt, acc = gmState.acc;
      if (!ims || !acc) return;
      const rows = [
        `# Motion: ${gmState.labelEn || "Custom Record"}`,
        `# N_pts=${acc.length}, dt_s=${dt}, Duration_s=${((acc.length - 1) * dt).toFixed(3)}, PGA_raw_g=${ims.pgaG.toFixed(6)}, PGV_raw_cm_s=${ims.pgvCms.toFixed(4)}, PGD_raw_cm=${ims.pgdCm.toFixed(4)}, Arias_IA_m_s=${ims.ariasMs.toFixed(5)}, D5_95_s=${ims.d595.toFixed(3)}, ScaleFactor_SF=${sf.toFixed(6)}`,
        "Time_s,Acc_raw_g,Acc_scaled_g,Vel_raw_cm_s,Disp_raw_cm"
      ];
      for (let i = 0; i < acc.length; i++) {
        rows.push(`${(i * dt).toFixed(4)},${acc[i].toFixed(7)},${(acc[i] * sf).toFixed(7)},${ims.velCms[i].toFixed(5)},${ims.dispCm[i].toFixed(5)}`);
      }
      downloadBlob("ground_motion_time_history.csv", rows.join("\n"), "text/csv;charset=utf-8");
    });
    mountEl.querySelector("#gmExportCsv").addEventListener("click", () => {
      const sp = gmLastExport.primarySpec, ms = gmLastExport.multiSpecs, sf = gmLastExport.scaleFactor || 1;
      if (!sp) return;
      const rows = [
        `# Motion: ${gmState.labelEn || "Custom Record"}`,
        `# Damping=${gmLastExport.zetaVal}, ScaleFactor_SF=${sf.toFixed(6)}`
      ];
      if (ms) {
        rows.push("Period_s,Sa_2pct_g,Sa_5pct_g,Sa_10pct_g,PSV_5pct_cm_s,Sd_5pct_cm");
        for (let i = 0; i < periods.length; i++) {
          rows.push(`${periods[i].toFixed(4)},${ms.s2.saG[i].toFixed(6)},${ms.s5.saG[i].toFixed(6)},${ms.s10.saG[i].toFixed(6)},${ms.s5.psvCms[i].toFixed(4)},${ms.s5.sdCm[i].toFixed(4)}`);
        }
      } else {
        rows.push("Period_s,Sa_raw_g,Sa_scaled_g,PSV_raw_cm_s,Sd_raw_cm");
        for (let i = 0; i < periods.length; i++) {
          rows.push(`${periods[i].toFixed(4)},${sp.saG[i].toFixed(6)},${(sp.saG[i] * sf).toFixed(6)},${sp.psvCms[i].toFixed(4)},${sp.sdCm[i].toFixed(4)}`);
        }
      }
      downloadBlob("response_spectrum.csv", rows.join("\n"), "text/csv;charset=utf-8");
    });
    mountEl.querySelector("#gmExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#gmChartRight").innerHTML.trim();
      if (svg) downloadBlob("response_spectrum.svg", svg, "image/svg+xml;charset=utf-8");
    });

    /* ================= WIRE TOOL 2 (CODE DESIGN SPECTRUM) ================= */
    let cdLastCsv = "";
    function renderCodeTool() {
      const intKey = mountEl.querySelector("#cdIntSel").value;
      const lvlKey = mountEl.querySelector("#cdLvlSel").value;
      const siteKey = mountEl.querySelector("#cdSiteSel").value;
      const grpKey = mountEl.querySelector("#cdGrpSel").value;
      const zeta = (parseFloat(mountEl.querySelector("#cdZetaInput").value) || 5.0) / 100;
      const t1 = Math.max(0.02, Math.min(6.0, parseFloat(mountEl.querySelector("#cdT1Input").value) || 1.5));
      const showAsce = mountEl.querySelector("#cdAsceChk").checked;

      const alphaMax = GB_ALPHA_MAX[intKey][lvlKey];
      const Tg = getGb50011Tg(grpKey, siteKey, lvlKey);
      const eta2 = Math.max(0.55, 1 + (0.05 - zeta) / (0.08 + 1.6 * zeta));
      const gamma = 0.9 + (0.05 - zeta) / (0.3 + 6 * zeta);

      const nP = 241;
      const tArr = new Float64Array(nP), gbSa = new Float64Array(nP), gbSd = new Float64Array(nP);
      const asceSa = new Float64Array(nP), asceSd = new Float64Array(nP);
      const sds = alphaMax * eta2, sd1 = sds * Tg, tl = 5 * Tg;
      const csvRows = [
        `# GB 50011-2010 (2016) & ASCE 7-22 Design Response Spectrum`,
        `# Intensity=${intKey}, HazardLevel=${lvlKey}, SiteClass=${siteKey}, DesignGroup=${grpKey}, Damping_pct=${(zeta * 100).toFixed(2)}, alpha_max=${alphaMax.toFixed(3)}, Tg_s=${Tg.toFixed(3)}, eta2=${eta2.toFixed(4)}, gamma=${gamma.toFixed(4)}, T1_s=${t1.toFixed(3)}`,
        "Period_s,GB50011_Alpha,GB50011_Sd_cm" + (showAsce ? ",ASCE7_Sa_g,ASCE7_Sd_cm" : "")
      ];
      let maxSa = 0, maxSd = 0;

      for (let i = 0; i < nP; i++) {
        const T = (i / (nP - 1)) * 6.0;
        tArr[i] = T;
        const aGb = evalGb50011Alpha(T, alphaMax, Tg, zeta);
        gbSa[i] = aGb;
        gbSd[i] = T > 0 ? (aGb * G_ACC * T * T * 100) / (4 * Math.PI * Math.PI) : 0;
        maxSa = Math.max(maxSa, aGb); maxSd = Math.max(maxSd, gbSd[i]);
        const aAsce = evalAsce7Sa(T, sds, sd1, tl);
        asceSa[i] = aAsce;
        asceSd[i] = T > 0 ? (aAsce * G_ACC * T * T * 100) / (4 * Math.PI * Math.PI) : 0;
        if (showAsce) { maxSa = Math.max(maxSa, aAsce); maxSd = Math.max(maxSd, asceSd[i]); }
        csvRows.push(`${T.toFixed(3)},${aGb.toFixed(5)},${gbSd[i].toFixed(3)}` + (showAsce ? `,${aAsce.toFixed(5)},${asceSd[i].toFixed(3)}` : ""));
      }
      cdLastCsv = csvRows.join("\n");

      const sdOf = (Tp) => (evalGb50011Alpha(Tp, alphaMax, Tg, zeta) * G_ACC * Tp * Tp * 100) / (4 * Math.PI * Math.PI);
      const alphaAtT1 = evalGb50011Alpha(t1, alphaMax, Tg, zeta);
      const sdAtT1 = sdOf(t1);
      animState.cdAnim = { Tg, t1, sdShort: sdOf(0.25), sdTg: sdOf(Tg), sdT1: sdAtT1 };

      mountEl.querySelector("#cdKpiStrip").innerHTML = [
        ["α<sub>max</sub>", `${alphaMax.toFixed(2)}`, `η<sub>2</sub> = ${eta2.toFixed(3)} (ζ = ${(zeta * 100).toFixed(1)}%)`],
        [isZh ? "特征周期 T<sub>g</sub>" : "Characteristic Period T<sub>g</sub>", `${Tg.toFixed(2)} s`, lvlKey === "rare" ? `5T<sub>g</sub> = ${(5 * Tg).toFixed(2)}s (+0.05s)` : `5T<sub>g</sub> = ${(5 * Tg).toFixed(2)} s`],
        [isZh ? "平台峰值 η<sub>2</sub>·α<sub>max</sub>" : "Plateau Peak η<sub>2</sub>·α<sub>max</sub>", `${(alphaMax * eta2).toFixed(3)}`, `γ = ${gamma.toFixed(3)}`],
        [`α(T<sub>1</sub> = ${t1.toFixed(2)}s)`, `${alphaAtT1.toFixed(4)}`, `S<sub>d</sub>(T<sub>1</sub>) = ${sdAtT1.toFixed(2)} cm`]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      const sLeft = [{ x: tArr, y: gbSa, color: "#141414", width: 1.5, label: "GB 50011" }];
      const sRight = [{ x: gbSd, y: gbSa, color: "#141414", width: 1.5, label: "GB 50011" }];
      if (showAsce) {
        sLeft.push({ x: tArr, y: asceSa, color: "#9e2a2b", width: 1.35, dash: "5,3", label: "ASCE 7-22" });
        sRight.push({ x: asceSd, y: asceSa, color: "#9e2a2b", width: 1.35, dash: "5,3", label: "ASCE 7-22" });
      }
      mountEl.querySelector("#cdChartLeft").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: 6.0, yMin: 0, yMax: maxSa * 1.14 || 0.2,
        xLabel: isZh ? "周期 T (s)" : "Period, T (s)",
        yLabel: isZh ? "地震影响系数 α(T)" : "Seismic influence coeff., α(T)",
        vLines: [{ x: Tg, color: "#7a7a7a", label: `T_g = ${Tg} s`, yOff: 15 }, { x: t1, color: "#7a7a7a", label: `T_1 = ${t1} s`, yOff: 30 }],
        dots: [{ x: t1, y: alphaAtT1, color: "#141414", fill: "#ffffff" }],
        series: sLeft
      });
      mountEl.querySelector("#cdChartRight").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: maxSd * 1.1 || 10, yMin: 0, yMax: maxSa * 1.14 || 0.2,
        xLabel: isZh ? "谱位移 S_d (cm)" : "Spectral displacement, S_d (cm)",
        yLabel: isZh ? "谱加速度 S_a (g) [ADRS]" : "Spectral acceleration, S_a (g) [ADRS]",
        dots: [{ x: sdAtT1, y: alphaAtT1, color: "#141414", fill: "#ffffff" }],
        series: sRight
      });
      if (activeTabKey === "code") drawSingleAnimFrame(0);
    }
    ["#cdIntSel", "#cdLvlSel", "#cdSiteSel", "#cdGrpSel", "#cdZetaInput", "#cdT1Input", "#cdAsceChk"].forEach((s) => {
      mountEl.querySelector(s).addEventListener("change", renderCodeTool);
      mountEl.querySelector(s).addEventListener("input", renderCodeTool);
    });
    mountEl.querySelector("#cdExportCsv").addEventListener("click", () => { if (cdLastCsv) downloadBlob("design_spectrum.csv", cdLastCsv, "text/csv;charset=utf-8"); });
    mountEl.querySelector("#cdExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#cdChartLeft").innerHTML.trim();
      if (svg) downloadBlob("design_spectrum.svg", svg, "image/svg+xml;charset=utf-8");
    });

    /* ================= WIRE TOOL 3 (1D SITE Vs30 & TRANSFER) ================= */
    const SITE_PRESETS = {
      basin: { rock: { vs: 780, rho: 2350, xi: 1.0 }, layers: [{ h: 4, vs: 145, rho: 1820, xi: 4.0 }, { h: 9, vs: 210, rho: 1900, xi: 3.5 }, { h: 15, vs: 295, rho: 1980, xi: 2.8 }, { h: 24, vs: 420, rho: 2080, xi: 2.0 }] },
      stiff: { rock: { vs: 950, rho: 2450, xi: 0.8 }, layers: [{ h: 5, vs: 240, rho: 1920, xi: 3.0 }, { h: 12, vs: 380, rho: 2050, xi: 2.2 }, { h: 10, vs: 480, rho: 2150, xi: 1.5 }] },
      marine: { rock: { vs: 700, rho: 2300, xi: 1.0 }, layers: [{ h: 6, vs: 110, rho: 1720, xi: 4.8 }, { h: 14, vs: 145, rho: 1780, xi: 4.2 }, { h: 25, vs: 210, rho: 1880, xi: 3.2 }, { h: 40, vs: 330, rho: 2000, xi: 2.5 }] }
    };
    let siteLayers = SITE_PRESETS.basin.layers.map((x) => ({ ...x }));
    let stLastCsv = "";

    function drawLayerRows() {
      const tbody = mountEl.querySelector("#stLayerTbody");
      tbody.innerHTML = siteLayers.map((ly, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><input data-ly="${idx}" data-k="h" type="number" step="1" min="0.5" max="300" value="${ly.h}" /></td>
          <td><input data-ly="${idx}" data-k="vs" type="number" step="10" min="40" max="3000" value="${ly.vs}" /></td>
          <td><input data-ly="${idx}" data-k="rho" type="number" step="20" min="1200" max="3000" value="${ly.rho}" /></td>
          <td><input data-ly="${idx}" data-k="xi" type="number" step="0.2" min="0.2" max="20" value="${ly.xi}" /></td>
          <td>${siteLayers.length > 1 ? `<button class="stools-del-btn" data-del-ly="${idx}" type="button">×</button>` : ""}</td>
        </tr>`).join("");
      tbody.querySelectorAll("input[data-ly]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const i = Number(inp.getAttribute("data-ly")), k = inp.getAttribute("data-k");
          siteLayers[i][k] = parseFloat(inp.value) || siteLayers[i][k];
          renderSiteTool();
        });
      });
      tbody.querySelectorAll("[data-del-ly]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-del-ly"));
          if (siteLayers.length > 1) { siteLayers.splice(i, 1); drawLayerRows(); renderSiteTool(); }
        });
      });
    }

    function renderSiteTool() {
      const rock = {
        vs: parseFloat(mountEl.querySelector("#stRockVs").value) || 760,
        rho: parseFloat(mountEl.querySelector("#stRockRho").value) || 2350,
        xi: parseFloat(mountEl.querySelector("#stRockXi").value) || 1.0
      };
      const nF = 400;
      const freqs = new Float64Array(nF);
      for (let i = 0; i < nF; i++) freqs[i] = 0.05 + (i / (nF - 1)) * 19.95;
      const res = solve1DSiteTransfer(siteLayers, rock, freqs);

      animState.stAnim = {
        layers: siteLayers, totalDepth: res.totalDepth,
        peakFreq: res.peakFreq, peakAmp: res.peakAmp,
        depthZ: res.depthZ, depthURe: res.depthURe, depthUIm: res.depthUIm
      };

      mountEl.querySelector("#stKpiStrip").innerHTML = [
        ["V<sub>S30</sub>", `${res.vs30.toFixed(1)} m/s`, `NEHRP Site Class ${res.nehrp}`],
        [isZh ? "GB 50011 场地类别" : "GB 50011 Site Class", `${res.gbClass}${isZh ? " 类" : ""}`, `v<sub>se</sub> = ${res.vse.toFixed(1)}m/s · d<sub>z</sub> = ${res.dz.toFixed(1)}m`],
        [isZh ? "一阶卓越频率 f<sub>0</sub>" : "Fundamental Freq f<sub>0</sub>", `${res.peakFreq.toFixed(2)} Hz`, `T<sub>0</sub> ≈ ${(1 / Math.max(res.peakFreq, 0.05)).toFixed(2)} s`],
        [isZh ? "最大露头放大系数" : "Peak Outcrop Amp.", `${res.peakAmp.toFixed(2)}×`, `|H<sub>outcrop</sub>(f<sub>0</sub>)|`]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      const profX = [], profZ = [];
      let z = 0;
      for (let i = 0; i < siteLayers.length; i++) {
        const vs = Number(siteLayers[i].vs) || 150, h = Math.max(0.5, Number(siteLayers[i].h) || 1);
        profX.push(vs, vs); profZ.push(z, z + h); z += h;
      }
      const zMax = Math.max(32, z * 1.18);
      profX.push(rock.vs, rock.vs); profZ.push(z, zMax);
      mountEl.querySelector("#stChartLeft").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: Math.max(rock.vs, ...profX) * 1.12, yMin: 0, yMax: zMax, yInvert: true,
        xLabel: isZh ? "剪切波速 V_s (m/s)" : "Shear-wave velocity, V_s (m/s)",
        yLabel: isZh ? "深度 z (m)" : "Depth, z (m)",
        series: [{ x: profX, y: profZ, color: "#141414", width: 1.5, label: "V_s(z)" }]
      });

      let maxAmp = 2;
      for (let i = 0; i < nF; i++) maxAmp = Math.max(maxAmp, res.hOutcrop[i], Math.min(res.hWithin[i], res.peakAmp * 1.6));
      mountEl.querySelector("#stChartRight").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: 20, yMin: 0, yMax: maxAmp * 1.12,
        xLabel: isZh ? "频率 f (Hz)" : "Frequency, f (Hz)",
        yLabel: isZh ? "传递函数幅值 |H(f)|" : "Transfer function, |H(f)|",
        vLines: [{ x: res.peakFreq, color: "#7a7a7a", label: `f_0 = ${res.peakFreq.toFixed(2)} Hz`, yOff: 15 }],
        series: [
          { x: freqs, y: res.hOutcrop, color: "#141414", width: 1.45, label: isZh ? "露头基岩 |H|" : "Outcrop |H|" },
          { x: freqs, y: res.hWithin, color: "#9e2a2b", width: 1.25, dash: "4.5,3", label: isZh ? "内部基岩 |H|" : "Within |H|" }
        ]
      });
      const csvRows = [
        `# 1D Layered Viscoelastic SH Haskell-Thomson Transfer Function`,
        `# Vs30_m_s=${res.vs30.toFixed(2)}, NEHRP_Class=${res.nehrp}, GB50011_Class=${res.gbClass}, dz_m=${res.dz.toFixed(2)}, vse_m_s=${res.vse.toFixed(2)}, Fundamental_f0_Hz=${res.peakFreq.toFixed(3)}, Peak_Outcrop_Amp=${res.peakAmp.toFixed(3)}`,
        ...siteLayers.map((ly, idx) => `# Layer_${idx + 1}: h_m=${ly.h}, Vs_m_s=${ly.vs}, rho_kg_m3=${ly.rho}, xi_pct=${ly.xi}`),
        `# Bedrock_HalfSpace: Vs_m_s=${rock.vs}, rho_kg_m3=${rock.rho}, xi_pct=${rock.xi}`,
        "Freq_Hz,H_outcrop,H_within"
      ];
      for (let i = 0; i < nF; i++) csvRows.push(`${freqs[i].toFixed(3)},${res.hOutcrop[i].toFixed(5)},${res.hWithin[i].toFixed(5)}`);
      stLastCsv = csvRows.join("\n");
      if (activeTabKey === "site") drawSingleAnimFrame(0);
    }

    mountEl.querySelector("#stPresetSel").addEventListener("change", (e) => {
      const pr = SITE_PRESETS[e.target.value] || SITE_PRESETS.basin;
      siteLayers = pr.layers.map((x) => ({ ...x }));
      mountEl.querySelector("#stRockVs").value = pr.rock.vs;
      mountEl.querySelector("#stRockRho").value = pr.rock.rho;
      mountEl.querySelector("#stRockXi").value = pr.rock.xi;
      drawLayerRows(); renderSiteTool();
    });
    mountEl.querySelector("#stAddLayerBtn").addEventListener("click", () => {
      const last = siteLayers[siteLayers.length - 1] || { h: 10, vs: 280, rho: 1950, xi: 2.5 };
      siteLayers.push({ h: 10, vs: Math.min(1500, last.vs + 80), rho: last.rho, xi: last.xi });
      drawLayerRows(); renderSiteTool();
    });
    ["#stRockVs", "#stRockRho", "#stRockXi"].forEach((s) => mountEl.querySelector(s).addEventListener("input", renderSiteTool));
    mountEl.querySelector("#stExportCsv").addEventListener("click", () => { if (stLastCsv) downloadBlob("site_transfer.csv", stLastCsv, "text/csv;charset=utf-8"); });
    mountEl.querySelector("#stExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#stChartRight").innerHTML.trim();
      if (svg) downloadBlob("site_transfer.svg", svg, "image/svg+xml;charset=utf-8");
    });

    /* ================= WIRE TOOL 4 (WIND TURBINE SSI & 1P/3P CAMPBELL) ================= */
    const WT_PRESETS = {
      nrel5: { H: 87.6,  Db: 6.0,  Dt: 3.87, tb: 35.1, mRna: 350,  vs: 220, rpm: "6.9-12.1", fnd: "monopile" },
      mtn6:  { H: 110.0, Db: 5.4,  Dt: 3.30, tb: 36.0, mRna: 390,  vs: 420, rpm: "6.0-11.2", fnd: "footing"  },
      dtu10: { H: 115.6, Db: 8.3,  Dt: 5.50, tb: 48.0, mRna: 674,  vs: 210, rpm: "6.0-9.6",  fnd: "monopile" },
      iea15: { H: 140.0, Db: 10.0, Dt: 6.50, tb: 58.0, mRna: 1017, vs: 190, rpm: "5.0-7.56", fnd: "monopile" }
    };

    let wtLastCsv = "";
    function renderWindTool() {
      const H = parseFloat(mountEl.querySelector("#wtHInput").value) || 87.6;
      const Db = parseFloat(mountEl.querySelector("#wtDbInput").value) || 6.0;
      const Dt = parseFloat(mountEl.querySelector("#wtDtInput").value) || 3.87;
      const tb = parseFloat(mountEl.querySelector("#wtTbInput").value) || 35.1;
      const mRna = parseFloat(mountEl.querySelector("#wtRnaInput").value) || 350;
      const vsSoil = parseFloat(mountEl.querySelector("#wtVsInput").value) || 220;
      const fndType = mountEl.querySelector("#wtFndSel").value;
      const rpmParts = String(mountEl.querySelector("#wtRpmInput").value || "6.9-12.1").split(/[-~,\s]+/).map(Number).filter(Number.isFinite);
      const rpmMin = rpmParts[0] || 6.9;
      const rpmMax = rpmParts[1] > rpmMin ? rpmParts[1] : rpmMin * 1.6;

      const res = solveWindTurbineModal({ H, Db, Dt, tb, tt: tb * 0.70, mRna, vsSoil, fndType, rpmMin, rpmMax });
      animState.wtAnim = { f1: res.ssi.f1, shape1: res.ssi.shape1, rpmMean: 0.5 * (rpmMin + rpmMax), safe: res.safe, fndType };

      const regMapZh = {
        "soft-stiff": "Soft-Stiff 安全窗 ✓",
        "soft-soft": "Soft-Soft 超柔区",
        "stiff-stiff": "Stiff-Stiff 刚性区",
        "1P-resonance": "1P 共振风险区 !",
        "3P-resonance": "3P 共振风险区 !"
      };
      const regMapEn = {
        "soft-stiff": "Soft-Stiff Safe ✓",
        "soft-soft": "Soft-Soft Regime",
        "stiff-stiff": "Stiff-Stiff Regime",
        "1P-resonance": "1P Resonance Risk !",
        "3P-resonance": "3P Resonance Risk !"
      };

      mountEl.querySelector("#wtKpiStrip").innerHTML = [
        [isZh ? "固端一阶自振频率" : "Fixed-Base Freq f<sub>1,FB</sub>", `${res.fb.f1.toFixed(3)} Hz`, `T<sub>1,FB</sub> = ${(1 / res.fb.f1).toFixed(2)} s`],
        [isZh ? "考虑SSI的一阶自振频率" : "SSI Coupled Freq f<sub>1,SSI</sub>", `${res.ssi.f1.toFixed(3)} Hz`, `${res.ssiDropPct.toFixed(1)}% · f<sub>2</sub> = ${res.ssi.f2.toFixed(2)}Hz`],
        [isZh ? "1P / 3P 激励频带" : "1P / 3P Excitation", `${res.f1Pmax.toFixed(2)} / ${res.f3Pmin.toFixed(2)} Hz`, `1P ≤ ${res.f1Pmax.toFixed(2)} · 3P ≥ ${res.f3Pmin.toFixed(2)}`],
        [isZh ? "DNV-ST-0126 判别" : "DNV-ST-0126 Status", isZh ? regMapZh[res.regime] : regMapEn[res.regime], `${ isZh ? "塔筒质量" : "Tower" } ${res.towerMassT.toFixed(0)}t + RNA ${mRna}t`]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      // Left plot: Campbell Diagram (Frequency Hz vs Rotor Speed Omega [0 .. 1.25*rpmMax])
      const rEnd = Math.ceil(rpmMax * 1.25);
      const yTop = Math.max(res.f3Pmax * 1.25, res.fb.f1 * 1.35);
      mountEl.querySelector("#wtChartLeft").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: rEnd, yMin: 0, yMax: yTop,
        legendLeft: true,
        xLabel: isZh ? "叶轮转速 Ω (rpm)" : "Rotor speed, Ω (rpm)",
        yLabel: isZh ? "频率 f (Hz)" : "Frequency, f (Hz)",
        polygons: [
          { points: [[rpmMin, 0.9 * res.f1Pmin], [rpmMax, 0.9 * res.f1Pmax], [rpmMax, 1.1 * res.f1Pmax], [rpmMin, 1.1 * res.f1Pmin]], fill: "#d8cfc2", opacity: 0.42 },
          { points: [[rpmMin, 0.9 * res.f3Pmin], [rpmMax, 0.9 * res.f3Pmax], [rpmMax, 1.1 * res.f3Pmax], [rpmMin, 1.1 * res.f3Pmin]], fill: "#d8cfc2", opacity: 0.42 }
        ],
        vLines: [
          { x: rpmMin, color: "#7a7a7a", label: "Ω_{min}", yOff: 13.5 },
          { x: rpmMax, color: "#7a7a7a", label: "Ω_{max}", yOff: 13.5 }
        ],
        series: [
          { x: [0, rEnd], y: [res.ssi.f1, res.ssi.f1], color: "#141414", width: 1.55, label: "f_{1,SSI}" },
          { x: [0, rEnd], y: [res.fb.f1, res.fb.f1], color: "#5c6672", width: 1.15, dash: "4,2.8", label: "f_{1,FB}" },
          { x: [0, rEnd], y: [0, rEnd / 60], color: "#9e2a2b", width: 1.3, label: "1P & 3P" },
          { x: [0, rEnd], y: [0, (3 * rEnd) / 60], color: "#9e2a2b", width: 1.3 }
        ]
      });

      // Right plot: Normalized 1st & 2nd Coupled SSI Mode Shapes phi(z) vs Elevation z
      mountEl.querySelector("#wtChartRight").innerHTML = renderCartesianSvg({
        xMin: -1.1, xMax: 1.15, yMin: 0, yMax: H * 1.04,
        xZeroLine: true,
        legendLeft: true,
        xLabel: isZh ? "归一化模态振型 φ(z)" : "Normalized mode shape, φ(z)",
        yLabel: isZh ? "塔筒高度 z (m)" : "Elevation, z (m)",
        series: [
          { x: res.ssi.shape1, y: res.ssi.zNodes, color: "#141414", width: 1.55, label: isZh ? `一阶 (${res.ssi.f1.toFixed(2)} Hz)` : `Mode 1 (${res.ssi.f1.toFixed(2)} Hz)` },
          { x: res.ssi.shape2, y: res.ssi.zNodes, color: "#23496d", width: 1.3, dash: "5,3", label: isZh ? `二阶 (${res.ssi.f2.toFixed(2)} Hz)` : `Mode 2 (${res.ssi.f2.toFixed(2)} Hz)` }
        ]
      });

      const nNodes = res.ssi.zNodes.length;
      const wtRows = [
        `# Wind Turbine Tapered Euler-Bernoulli FEM Modal & SSI Campbell Analysis`,
        `# H_m=${H}, Db_m=${Db}, Dt_m=${Dt}, tb_mm=${tb}, tt_mm=${(tb * 0.70).toFixed(2)}, mRNA_t=${mRna}, TowerMass_t=${res.towerMassT.toFixed(2)}, Foundation=${fndType}, Soil_Vs_m_s=${vsSoil}, RotorBand_rpm=${rpmMin}-${rpmMax}`,
        `# f1_FB_Hz=${res.fb.f1.toFixed(5)}, f2_FB_Hz=${res.fb.f2.toFixed(5)}, f1_SSI_Hz=${res.ssi.f1.toFixed(5)}, f2_SSI_Hz=${res.ssi.f2.toFixed(5)}, SSI_FreqShift_pct=${res.ssiDropPct.toFixed(2)}, f1P_band_Hz=${res.f1Pmin.toFixed(3)}-${res.f1Pmax.toFixed(3)}, f3P_band_Hz=${res.f3Pmin.toFixed(3)}-${res.f3Pmax.toFixed(3)}, DNV_ST_0126_Regime=${res.regime}`,
        "Node,Elevation_z_m,OuterDia_m,WallThick_mm,Mode1_SSI,Mode2_SSI,Mode1_FB,Mode2_FB,Campbell_Omega_rpm,Campbell_1P_Hz,Campbell_3P_Hz,Campbell_f1_SSI_Hz,Campbell_f1_FB_Hz"
      ];
      for (let i = 0; i < nNodes; i++) {
        const frac = i / Math.max(1, nNodes - 1);
        const zVal = res.ssi.zNodes[i];
        const dVal = Db + (Dt - Db) * frac;
        const tVal = tb * (1.0 - 0.30 * frac);
        const omVal = frac * rEnd;
        wtRows.push(
          `${i + 1},${zVal.toFixed(3)},${dVal.toFixed(4)},${tVal.toFixed(3)},${res.ssi.shape1[i].toFixed(6)},${res.ssi.shape2[i].toFixed(6)},${res.fb.shape1[i].toFixed(6)},${res.fb.shape2[i].toFixed(6)},${omVal.toFixed(3)},${(omVal / 60).toFixed(5)},${((3 * omVal) / 60).toFixed(5)},${res.ssi.f1.toFixed(5)},${res.fb.f1.toFixed(5)}`
        );
      }
      wtLastCsv = wtRows.join("\n");

      mountEl.querySelector("#wtFootNote").textContent = isZh
        ? `20单元变截面欧拉–伯努利梁有限元（含重力P-Δ二阶几何刚度软化、RNA偏心转动惯量及 Arany/Gazetas 桩–土耦合刚度矩阵 KL/KR/KLR）特征值求解`
        : `20-element tapered Euler–Bernoulli FEM modal solver with P–Δ softening, RNA rotary inertia & coupled Arany/Gazetas SSI stiffness matrix`;
      if (activeTabKey === "wind") drawSingleAnimFrame(0);
    }

    mountEl.querySelector("#wtPresetSel").addEventListener("change", (e) => {
      const p = WT_PRESETS[e.target.value] || WT_PRESETS.nrel5;
      mountEl.querySelector("#wtHInput").value = p.H;
      mountEl.querySelector("#wtDbInput").value = p.Db;
      mountEl.querySelector("#wtDtInput").value = p.Dt;
      mountEl.querySelector("#wtTbInput").value = p.tb;
      mountEl.querySelector("#wtRnaInput").value = p.mRna;
      mountEl.querySelector("#wtVsInput").value = p.vs;
      mountEl.querySelector("#wtRpmInput").value = p.rpm;
      mountEl.querySelector("#wtFndSel").value = p.fnd;
      renderWindTool();
    });
    ["#wtFndSel", "#wtHInput", "#wtDbInput", "#wtDtInput", "#wtTbInput", "#wtRnaInput", "#wtVsInput", "#wtRpmInput"].forEach((s) => {
      mountEl.querySelector(s).addEventListener("input", renderWindTool);
      mountEl.querySelector(s).addEventListener("change", renderWindTool);
    });
    mountEl.querySelector("#wtExportCsv").addEventListener("click", () => {
      if (wtLastCsv) downloadBlob("wind_turbine_ssi_modal.csv", wtLastCsv, "text/csv;charset=utf-8");
    });
    mountEl.querySelector("#wtExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#wtChartLeft").innerHTML.trim();
      if (svg) downloadBlob("wind_turbine_campbell.svg", svg, "image/svg+xml;charset=utf-8");
    });

    /* ================= WIRE TOOL 5 (SOURCE SCALING & BEACHBALL) ================= */
    const SOURCE_PRESETS = {
      thrust:  { mw: 7.9, ds: 6.5, strike: 229, dip: 33, rake: 122, beta: 3.5 },
      strike:  { mw: 6.8, ds: 5.0, strike: 135, dip: 85, rake: 5,   beta: 3.5 },
      normal:  { mw: 6.2, ds: 3.5, strike: 0,   dip: 50, rake: -90, beta: 3.4 },
      oblique: { mw: 6.6, ds: 5.5, strike: 60,  dip: 55, rake: 45,  beta: 3.6 }
    };

    let srLastCsv = "";
    function renderSourceTool() {
      const mw = Math.max(2.0, Math.min(9.5, parseFloat(mountEl.querySelector("#srMwInput").value) || 7.9));
      const ds = Math.max(0.05, Math.min(200, parseFloat(mountEl.querySelector("#srDsInput").value) || 6.5));
      const strike = ((parseFloat(mountEl.querySelector("#srStrikeInput").value) || 0) % 360 + 360) % 360;
      const dip = Math.max(0, Math.min(90, parseFloat(mountEl.querySelector("#srDipInput").value) || 33));
      let rake = parseFloat(mountEl.querySelector("#srRakeInput").value);
      if (!Number.isFinite(rake)) rake = 122;
      rake = Math.max(-180, Math.min(180, rake));
      const beta = Math.max(1.0, Math.min(5.0, parseFloat(mountEl.querySelector("#srBetaInput").value) || 3.5));

      const fStyle = inferFaultStyleFromRake(rake);
      const sc = solveSourceScaling(mw, ds, beta, 30.0, fStyle);
      const mech = solveFocalMechanism(strike, dip, rake);
      animState.srAnim = { strike, dip, rake, mw };

      const styleName = isZh
        ? { R: "逆断层 (WC94-R)", N: "正断层 (WC94-N)", SS: "走滑断层 (WC94-SS)" }[fStyle]
        : { R: "Reverse (WC94)", N: "Normal (WC94)", SS: "Strike-Slip (WC94)" }[fStyle];

      mountEl.querySelector("#srKpiStrip").innerHTML = [
        [isZh ? "地震矩 M<sub>0</sub> (IASPEI)" : "Seismic Moment M<sub>0</sub>", `${sc.M0_Nm.toExponential(2)} N·m`, `${sc.M0_dyncm.toExponential(2)} dyn·cm`],
        [isZh ? "破裂尺度 L × W" : "Rupture L × W", `${sc.L_km.toFixed(1)} × ${sc.W_km.toFixed(1)} km`, `A = ${sc.A_km2.toFixed(1)} km<sup>2</sup> · ${styleName}`],
        [isZh ? "平均位错与拐角频率" : "Mean Slip & Brune f<sub>c</sub>", `D̄ = ${sc.slip_m.toFixed(2)} m`, `f<sub>c</sub> = ${sc.fc_Hz.toFixed(3)} Hz (r<sub>0</sub> = ${sc.r0_km.toFixed(1)}km)`],
        [isZh ? "共轭节面 II (φ<sub>2</sub>/δ<sub>2</sub>/λ<sub>2</sub>)" : "Auxiliary Plane II", `${mech.plane2.strike.toFixed(0)}° / ${mech.plane2.dip.toFixed(0)}° / ${mech.plane2.rake.toFixed(0)}°`, `P(${mech.Pax.trend.toFixed(0)}°,${mech.Pax.plunge.toFixed(0)}°) · T(${mech.Tax.trend.toFixed(0)}°,${mech.Tax.plunge.toFixed(0)}°)`]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      mountEl.querySelector("#srChartLeft").innerHTML = renderBeachballSvg(mech, strike, dip, rake, isZh);

      const nF = 180;
      const fMaxPlot = Math.max(1.0, Math.min(15.0, sc.fc_Hz * 12));
      const fArr = new Float64Array(nF), dispNorm = new Float64Array(nF), accNorm = new Float64Array(nF);
      for (let i = 0; i < nF; i++) {
        const f = (i / (nF - 1)) * fMaxPlot, r2 = Math.pow(f / sc.fc_Hz, 2);
        fArr[i] = f; dispNorm[i] = 1 / (1 + r2); accNorm[i] = r2 / (1 + r2);
      }
      mountEl.querySelector("#srChartRight").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: fMaxPlot, yMin: 0, yMax: 1.14,
        xLabel: isZh ? "频率 f (Hz)" : "Frequency, f (Hz)",
        yLabel: isZh ? "Brune ω^{-2} 归一化震源谱" : "Normalized Brune ω^{-2} spectrum",
        vLines: [{ x: sc.fc_Hz, color: "#7a7a7a", label: `f_c = ${sc.fc_Hz.toFixed(2)} Hz` }],
        series: [
          { x: fArr, y: dispNorm, color: "#141414", width: 1.45, label: isZh ? "矩率谱 Ṁ_0(f)/M_0" : "Moment-rate Ṁ_0/M_0" },
          { x: fArr, y: accNorm, color: "#9e2a2b", width: 1.3, dash: "5,3", label: isZh ? "加速度谱 (归一化)" : "Source accel. spec." }
        ]
      });

      const g = mech.gcmt;
      const srRows = [
        `# Seismic Source Scaling (IASPEI / Wells-Coppersmith / Brune) & GCMT Focal Mechanism`,
        `# Mw=${mw.toFixed(2)}, M0_Nm=${sc.M0_Nm.toExponential(4)}, M0_dyncm=${sc.M0_dyncm.toExponential(4)}, StressDrop_MPa=${ds.toFixed(2)}, Beta_km_s=${beta.toFixed(2)}, FaultStyle=${fStyle}`,
        `# RuptureL_km=${sc.L_km.toFixed(3)}, RuptureW_km=${sc.W_km.toFixed(3)}, Area_km2=${sc.A_km2.toFixed(3)}, MeanSlip_m=${sc.slip_m.toFixed(4)}, CornerFreq_fc_Hz=${sc.fc_Hz.toFixed(4)}, BruneRadius_r0_km=${sc.r0_km.toFixed(3)}, RadiatedEnergy_Es_J=${sc.Es_J.toExponential(4)}`,
        `# NodalPlane1_Strike_Dip_Rake_deg=${strike.toFixed(1)}/${dip.toFixed(1)}/${rake.toFixed(1)}, NodalPlane2_Strike_Dip_Rake_deg=${mech.plane2.strike.toFixed(1)}/${mech.plane2.dip.toFixed(1)}/${mech.plane2.rake.toFixed(1)}, P_Axis_Trend_Plunge_deg=${mech.Pax.trend.toFixed(1)}/${mech.Pax.plunge.toFixed(1)}, T_Axis_Trend_Plunge_deg=${mech.Tax.trend.toFixed(1)}/${mech.Tax.plunge.toFixed(1)}`,
        `# GCMT_Normalized_MomentTensor_M_over_M0: Mrr=${g.Mrr.toFixed(5)}, Mtt=${g.Mtt.toFixed(5)}, Mpp=${g.Mpp.toFixed(5)}, Mrt=${g.Mrt.toFixed(5)}, Mrp=${g.Mrp.toFixed(5)}, Mtp=${g.Mtp.toFixed(5)}`,
        "Freq_Hz,MomentRate_Norm_Mdot_over_M0,SourceVel_Norm,SourceAcc_Norm,MomentRate_Nm"
      ];
      for (let i = 0; i < nF; i++) {
        const f = fArr[i];
        const velNorm = (f / Math.max(1e-9, sc.fc_Hz)) * dispNorm[i];
        srRows.push(`${f.toFixed(5)},${dispNorm[i].toFixed(6)},${velNorm.toFixed(6)},${accNorm[i].toFixed(6)},${(sc.M0_Nm * dispNorm[i]).toExponential(5)}`);
      }
      srLastCsv = srRows.join("\n");

      mountEl.querySelector("#srTensorFoot").textContent = isZh
        ? `GCMT 双力偶矩张量 (M/M₀)：Mrr=${g.Mrr.toFixed(3)}, Mtt=${g.Mtt.toFixed(3)}, Mpp=${g.Mpp.toFixed(3)}, Mrt=${g.Mrt.toFixed(3)}, Mrp=${g.Mrp.toFixed(3)}, Mtp=${g.Mtp.toFixed(3)} · 辐射能量 Es ≈ ${sc.Es_J.toExponential(2)} J`
        : `GCMT Moment Tensor (M/M₀): Mrr=${g.Mrr.toFixed(3)}, Mtt=${g.Mtt.toFixed(3)}, Mpp=${g.Mpp.toFixed(3)}, Mrt=${g.Mrt.toFixed(3)}, Mrp=${g.Mrp.toFixed(3)}, Mtp=${g.Mtp.toFixed(3)} · Es ≈ ${sc.Es_J.toExponential(2)} J`;
      if (activeTabKey === "source") drawSingleAnimFrame(0);
    }

    mountEl.querySelector("#srPresetSel").addEventListener("change", (e) => {
      const p = SOURCE_PRESETS[e.target.value] || SOURCE_PRESETS.thrust;
      mountEl.querySelector("#srMwInput").value = p.mw;
      mountEl.querySelector("#srDsInput").value = p.ds;
      mountEl.querySelector("#srStrikeInput").value = p.strike;
      mountEl.querySelector("#srDipInput").value = p.dip;
      mountEl.querySelector("#srRakeInput").value = p.rake;
      mountEl.querySelector("#srBetaInput").value = p.beta;
      renderSourceTool();
    });
    ["#srMwInput", "#srDsInput", "#srStrikeInput", "#srDipInput", "#srRakeInput", "#srBetaInput"].forEach((s) => mountEl.querySelector(s).addEventListener("input", renderSourceTool));
    mountEl.querySelector("#srExportCsv").addEventListener("click", () => {
      if (srLastCsv) downloadBlob("source_scaling_spectrum.csv", srLastCsv, "text/csv;charset=utf-8");
    });
    mountEl.querySelector("#srExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#srChartLeft").innerHTML.trim();
      if (svg) downloadBlob("focal_mechanism_beachball.svg", svg, "image/svg+xml;charset=utf-8");
    });

    /* ================= WIRE TOOL 6 (WAVE MODULI, MESH & BOUNDARY) ================= */
    const WAVE_PRESETS = {
      sand:  { mode: "vel", p1: 850,  p2: 320,  rho: 1980, fmax: 15, rb: 100 },
      clay:  { mode: "vel", p1: 1450, p2: 150,  rho: 1800, fmax: 12, rb: 80  },
      rock:  { mode: "vel", p1: 1850, p2: 850,  rho: 2400, fmax: 20, rb: 150 },
      crust: { mode: "vel", p1: 6000, p2: 3460, rho: 2700, fmax: 5,  rb: 2000 },
      conc:  { mode: "mod", p1: 32.5, p2: 0.20, rho: 2450, fmax: 25, rb: 50  }
    };

    function syncWaveModeLabels() {
      const mode = mountEl.querySelector("#wvModeSel").value;
      mountEl.querySelector("#wvP1Lbl").textContent = mode === "vel" ? "Vp (m/s)" : "E (GPa)";
      mountEl.querySelector("#wvP2Lbl").textContent = mode === "vel" ? "Vs (m/s)" : (isZh ? "泊松比 ν" : "Poisson ν");
      mountEl.querySelector("#wvP1Input").step = mode === "vel" ? "10" : "0.5";
      mountEl.querySelector("#wvP2Input").step = mode === "vel" ? "10" : "0.01";
    }

    let wvLastCsv = "";
    function renderWaveTool() {
      const mode = mountEl.querySelector("#wvModeSel").value;
      const p1 = parseFloat(mountEl.querySelector("#wvP1Input").value) || 850;
      const p2 = parseFloat(mountEl.querySelector("#wvP2Input").value) || 320;
      const rho = parseFloat(mountEl.querySelector("#wvRhoInput").value) || 1980;
      const fmax = parseFloat(mountEl.querySelector("#wvFmaxInput").value) || 15;
      const rb = parseFloat(mountEl.querySelector("#wvRbInput").value) || 100;
      const dim = mountEl.querySelector("#wvDimSel").value;

      const wv = solveWaveModuli(mode, p1, p2, rho, fmax, rb, dim);
      animState.wvAnim = { vr: wv.vr, lamR: wv.lamR, nu: wv.nu };

      const fmtMod = (gpa) => (gpa >= 1 ? `${gpa.toFixed(3)} GPa` : `${(gpa * 1000).toFixed(1)} MPa`);
      const fmtStiff = (pam) => (pam >= 1e6 ? `${(pam / 1e6).toFixed(2)} MPa/m` : `${(pam / 1e3).toFixed(1)} kPa/m`);
      const fmtDamp = (pas) => `${(pas / 1e3).toFixed(1)} kPa·s/m`;

      mountEl.querySelector("#wvKpiStrip").innerHTML = [
        [isZh ? "瑞雷面波速度 V<sub>R</sub>" : "Rayleigh-Wave Velocity V<sub>R</sub>", `${wv.vr.toFixed(1)} m/s`, `V<sub>p</sub> = ${wv.vp.toFixed(0)} · V<sub>s</sub> = ${wv.vs.toFixed(0)}m/s`],
        [isZh ? "剪切模量 G" : "Shear Modulus G", fmtMod(wv.G_GPa), `E = ${fmtMod(wv.E_GPa)} · ν = ${wv.nu.toFixed(3)}`],
        [isZh ? "体积模量 K" : "Bulk Modulus K", fmtMod(wv.K_GPa), `λ = ${fmtMod(wv.lam_GPa)} · M = ${fmtMod(wv.M_GPa)}`],
        [isZh ? "有限元网格 Δx<sub>FEM</sub>" : "FEM Mesh Δx<sub>FEM</sub>", `≤ ${wv.dxFem.toFixed(2)} m`, `SEM ≤ ${wv.dxSem.toFixed(1)}m · Δt ≤ ${(wv.dtFem * 1000).toFixed(2)}ms`],
        [isZh ? "法向边界 K<sub>n</sub> / C<sub>n</sub>" : "Normal Boundary K<sub>n</sub>", fmtStiff(wv.kBn), `C<sub>n</sub> = ${fmtDamp(wv.cBn)}`],
        [isZh ? "切向边界 K<sub>t</sub> / C<sub>t</sub>" : "Tangential Boundary K<sub>t</sub>", fmtStiff(wv.kBt), `C<sub>t</sub> = ${fmtDamp(wv.cBt)}`]
      ].map((k) => `<div class="stools-kpi"><div class="stools-kpi-lbl">${k[0]}</div><div class="stools-kpi-val">${k[1]}</div><div class="stools-kpi-sub">${k[2]}</div></div>`).join("");

      const nN = 100, nuArr = new Float64Array(nN), vrVsArr = new Float64Array(nN), vsVpArr = new Float64Array(nN);
      for (let i = 0; i < nN; i++) {
        const v = (i / (nN - 1)) * 0.495;
        nuArr[i] = v; vrVsArr[i] = solveExactRayleighRatio(v); vsVpArr[i] = Math.sqrt((1 - 2 * v) / (2 * (1 - v)));
      }
      mountEl.querySelector("#wvChartLeft").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: 0.5, yMin: 0, yMax: 1.05, legendLeft: true,
        xLabel: isZh ? "泊松比 ν" : "Poisson's ratio, ν",
        yLabel: isZh ? "无量纲波速比" : "Wave-speed ratio",
        vLines: [{ x: wv.nu, color: "#7a7a7a", label: `ν = ${wv.nu.toFixed(3)}` }],
        dots: [{ x: wv.nu, y: wv.vrRatio, color: "#141414", fill: "#ffffff" }, { x: wv.nu, y: 1 / wv.vpVs, color: "#9e2a2b", fill: "#ffffff" }],
        series: [
          { x: nuArr, y: vrVsArr, color: "#141414", width: 1.45, label: "V_R / V_s" },
          { x: nuArr, y: vsVpArr, color: "#9e2a2b", width: 1.3, dash: "5,3", label: "V_s / V_p" }
        ]
      });

      const nWf = 120, fPlotMax = Math.max(5, fmax * 1.6), fMinPlot = Math.max(0.5, fPlotMax / 25);
      const fArr = new Float64Array(nWf), lSArr = new Float64Array(nWf), lRArr = new Float64Array(nWf);
      for (let i = 0; i < nWf; i++) {
        const f = fMinPlot + (i / (nWf - 1)) * (fPlotMax - fMinPlot);
        fArr[i] = f; lSArr[i] = wv.vs / f; lRArr[i] = wv.vr / f;
      }
      mountEl.querySelector("#wvChartRight").innerHTML = renderCartesianSvg({
        xMin: 0, xMax: fPlotMax, yMin: 0, yMax: (wv.vs / fMinPlot) * 1.08,
        xLabel: isZh ? "频率 f (Hz)" : "Frequency, f (Hz)",
        yLabel: isZh ? "波长 λ (m)" : "Wavelength, λ (m)",
        vLines: [{ x: fmax, color: "#7a7a7a", label: `f_{max} = ${fmax} Hz`, yOff: 68 }],
        dots: [{ x: fmax, y: wv.lamS, color: "#141414", fill: "#ffffff" }],
        series: [
          { x: fArr, y: lSArr, color: "#141414", width: 1.45, label: "λ_S = V_s / f" },
          { x: fArr, y: lRArr, color: "#23496d", width: 1.25, dash: "4.5,3", label: "λ_R = V_R / f" }
        ]
      });

      const wvRows = [
        `# Elastodynamic Wave Moduli, Exact Rayleigh Velocity, FEM/SEM Mesh & Viscoelastic Artificial Boundary`,
        `# Vp_m_s=${wv.vp.toFixed(3)}, Vs_m_s=${wv.vs.toFixed(3)}, VR_m_s=${wv.vr.toFixed(3)}, VR_over_Vs=${wv.vrRatio.toFixed(6)}, Vp_over_Vs=${wv.vpVs.toFixed(6)}, Density_kg_m3=${rho.toFixed(1)}, Poisson_nu=${wv.nu.toFixed(6)}`,
        `# ShearModulus_G_GPa=${wv.G_GPa.toFixed(6)}, YoungModulus_E_GPa=${wv.E_GPa.toFixed(6)}, BulkModulus_K_GPa=${wv.K_GPa.toFixed(6)}, Lame_lambda_GPa=${wv.lam_GPa.toFixed(6)}, PWaveModulus_M_GPa=${wv.M_GPa.toFixed(6)}`,
        `# fmax_Hz=${fmax}, lambdaS_min_m=${wv.lamS.toFixed(4)}, lambdaR_min_m=${wv.lamR.toFixed(4)}, dx_FEM_10ppw_m=${wv.dxFem.toFixed(4)}, dx_SEM_N4_m=${wv.dxSem.toFixed(4)}, dt_CFL_ms=${(wv.dtFem * 1000).toFixed(4)}`,
        `# ViscoelasticBoundary_LiuJingbo_DeeksRandolph: Dimension=${dim.toUpperCase()}, Rb_m=${rb}, Kn_Pa_m=${wv.kBn.toFixed(2)}, Cn_Pa_s_m=${wv.cBn.toFixed(2)}, Kt_Pa_m=${wv.kBt.toFixed(2)}, Ct_Pa_s_m=${wv.cBt.toFixed(2)}`,
        "Freq_Hz,Lambda_S_m,Lambda_R_m,dx_FEM_10ppw_m,dx_SEM_N4_m,Poisson_nu_grid,VR_over_Vs_exact,Vs_over_Vp_exact"
      ];
      for (let i = 0; i < nWf; i++) {
        const f = fArr[i];
        const nuGrid = (i / Math.max(1, nWf - 1)) * 0.495;
        const vrR = solveExactRayleighRatio(nuGrid);
        const vsVpR = Math.sqrt((1 - 2 * nuGrid) / (2 * (1 - nuGrid)));
        wvRows.push(
          `${f.toFixed(4)},${lSArr[i].toFixed(4)},${lRArr[i].toFixed(4)},${(lSArr[i] / 10).toFixed(4)},${(lSArr[i] / 1.25).toFixed(4)},${nuGrid.toFixed(5)},${vrR.toFixed(6)},${vsVpR.toFixed(6)}`
        );
      }
      wvLastCsv = wvRows.join("\n");

      mountEl.querySelector("#wvBoundaryFoot").textContent = !wv.valid
        ? (isZh ? "提示：输入 Vp < √2·Vs（ν<0），已按热力学物理界限 ν=0 修正计算。" : "Note: Input Vp < √2·Vs implies ν < 0; clamped to ν = 0.")
        : (isZh
            ? `最小波长 λs,min=${wv.lamS.toFixed(2)}m，λR,min=${wv.lamR.toFixed(2)}m · 刘晶波 / Deeks–Randolph 黏弹性人工边界参数可直接填入 ABAQUS / OpenSees`
            : `Min wavelengths λs,min=${wv.lamS.toFixed(2)}m, λR,min=${wv.lamR.toFixed(2)}m · Liu Jingbo / Deeks–Randolph viscoelastic boundary parameters for ABAQUS / OpenSees`);
      if (activeTabKey === "wave") drawSingleAnimFrame(0);
    }

    mountEl.querySelector("#wvPresetSel").addEventListener("change", (e) => {
      const pr = WAVE_PRESETS[e.target.value] || WAVE_PRESETS.sand;
      mountEl.querySelector("#wvModeSel").value = pr.mode;
      syncWaveModeLabels();
      mountEl.querySelector("#wvP1Input").value = pr.p1;
      mountEl.querySelector("#wvP2Input").value = pr.p2;
      mountEl.querySelector("#wvRhoInput").value = pr.rho;
      mountEl.querySelector("#wvFmaxInput").value = pr.fmax;
      mountEl.querySelector("#wvRbInput").value = pr.rb;
      renderWaveTool();
    });
    mountEl.querySelector("#wvModeSel").addEventListener("change", () => {
      const mode = mountEl.querySelector("#wvModeSel").value;
      mountEl.querySelector("#wvP1Input").value = mode === "mod" ? "0.54" : "850";
      mountEl.querySelector("#wvP2Input").value = mode === "mod" ? "0.417" : "320";
      syncWaveModeLabels(); renderWaveTool();
    });
    ["#wvP1Input", "#wvP2Input", "#wvRhoInput", "#wvFmaxInput", "#wvRbInput", "#wvDimSel"].forEach((s) => {
      mountEl.querySelector(s).addEventListener("input", renderWaveTool);
      mountEl.querySelector(s).addEventListener("change", renderWaveTool);
    });
    mountEl.querySelector("#wvExportCsv").addEventListener("click", () => {
      if (wvLastCsv) downloadBlob("wave_moduli_boundary.csv", wvLastCsv, "text/csv;charset=utf-8");
    });
    mountEl.querySelector("#wvExportSvg").addEventListener("click", () => {
      const svg = mountEl.querySelector("#wvChartLeft").innerHTML.trim();
      if (svg) downloadBlob("wave_velocity_ratios.svg", svg, "image/svg+xml;charset=utf-8");
    });

    // Initial renders & start 60-FPS animation loop
    renderGmTool();
    renderCodeTool();
    drawLayerRows();
    renderSiteTool();
    renderWindTool();
    renderSourceTool();
    syncWaveModeLabels();
    renderWaveTool();
    drawSingleAnimFrame(0);
    mountEl._rafId = requestAnimationFrame(animTick);
  }

  window.SEISMIC_TOOLS = {
    mount: mountSeismicTools,
    _kernels: {
      buildPresetRecord,
      computeNigamJennings,
      analyzeTimeHistoryIMs,
      getGb50011Tg,
      evalGb50011Alpha,
      solve1DSiteTransfer,
      solveWindTurbineModal,
      solveSourceScaling,
      solveFocalMechanism,
      solveExactRayleighRatio,
      solveWaveModuli
    }
  };
})();
