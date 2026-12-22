/* Laudo de Avaliação Imobiliária — motor v2 (NBR 14653-1:2019 / 14653-2:2011) */
(function () {
  'use strict';

  // ===================== helpers =====================
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const F = n => $('[name="d[' + n + ']"]');
  const N = n => { const e = F(n); return e && String(e.value).trim() !== '' ? num(e) : NaN; };
  const S = (n, val, d = 2) => {
    const e = F(n); if (!e) return;
    e.value = (val === null || val === undefined || !isFinite(val)) ? '' : (+val).toFixed(d);
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const num = el => {
    if (!el) return NaN;
    if (el.type === 'checkbox') return el.checked ? 1 : 0;
    const raw = String(el.value).trim().replace(/\s/g, '');
    if (!raw) return NaN;
    if (raw.includes(',')) return parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    return parseFloat(raw);
  };
  const checkedVal = n => { const e = document.querySelector('input[name="d[' + n + ']"]:checked'); return e ? e.value : ''; };
  const fmtBRL = v => isFinite(v) ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v) : '—';
  const fmtNum = (v, d = 2) => isFinite(v) ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) : '—';
  const pad2 = n => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const fmtDate = v => {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) { const [y, m, d] = v.slice(0, 10).split('-'); return d + '/' + m + '/' + y; }
    return v;
  };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T80 = [3.078,1.886,1.638,1.533,1.476,1.440,1.415,1.397,1.383,1.372,1.363,1.356,1.350,1.345,1.341,1.337,1.333,1.330,1.328,1.325,1.323,1.321,1.319,1.318,1.316,1.315,1.314,1.313,1.311,1.310];
  const HEIDECKE = { 1: 0, 1.5: 0.0032, 2: 0.0252, 2.5: 0.0809, 3: 0.1810, 3.5: 0.3320, 4: 0.5260, 4.5: 0.7520, 5: 1 };
  const PADRAO_FACTOR = { 1: 0.80, 2: 1.00, 3: 1.25, 4: 1.50 };

  // Inverse normal CDF (Acklam), used by Chauvenet
  function invNorm(p) {
    if (!(p > 0 && p < 1)) return NaN;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r;
    if (p < plow) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    if (p <= phigh) { q = p - 0.5; r = q * q; return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
    q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
  const chauvenetZ = n => n > 0 ? invNorm(1 - 1 / (4 * n)) : NaN;
  const gradeFromAmp = a => {
    if (!isFinite(a) || a < 0) return '';
    if (a <= 30) return 'III';
    if (a <= 40) return 'II';
    if (a <= 50) return 'I';
    return 'Sem enquadramento';
  };

  // ===================== OLS / estatística =====================
  function lgamma(z) {
    const g = 7;
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
    z -= 1;
    let x = c[0];
    for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  function betacf(a, b, x) {
    const MAXIT = 200, EPS = 3e-14, FPMIN = 1e-300;
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }
  const tP = (t, df) => isFinite(t) && df > 0 ? betai(df / 2, 0.5, df / (df + t * t)) : NaN;
  const fP = (F, df1, df2) => isFinite(F) && F > 0 && df1 > 0 && df2 > 0 ? 1 - betai(df1 / 2, df2 / 2, df1 * F / (df1 * F + df2)) : NaN;
  function tQuantile80(df) {
    if (!(df > 0)) return NaN;
    if (df <= 30) return T80[Math.max(0, Math.round(df) - 1)];
    const z = 1.2815515655446004;
    return z + (z * z * z + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df * df);
  }
  function matInv(A) {
    const n = A.length;
    const M = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < 1e-12) throw new Error('matriz singular');
      if (piv !== col) { const t = M[piv]; M[piv] = M[col]; M[col] = t; }
      const div = M[col][col];
      for (let j = 0; j < 2 * n; j++) M[col][j] /= div;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const f = M[r][col];
        if (!f) continue;
        for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[col][j];
      }
    }
    return M.map(row => row.slice(n));
  }
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const matVec = (A, v) => A.map(row => dot(row, v));
  function olsFit(X, y, opts) {
    const n = X.length, p = X[0].length;
    if (n <= p) throw new Error('dados insuficientes para a regressão');
    const XtX = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, row) => s + row[i] * row[j], 0)));
    const Xty = Array.from({ length: p }, () => 0);
    for (let i = 0; i < p; i++) Xty[i] = X.reduce((s, row, k) => s + row[i] * y[k], 0);
    const inv = matInv(XtX);
    const beta = matVec(inv, Xty);
    const fitted = X.map(row => dot(row, beta));
    const resid = y.map((v, i) => v - fitted[i]);
    const meanY = y.reduce((a, b) => a + b, 0) / n;
    const sse = resid.reduce((a, b) => a + b * b, 0);
    const sst = y.reduce((a, b) => a + (b - meanY) ** 2, 0);
    const df = n - p;
    const mse = sse / df;
    const cov = inv.map(row => row.map(v => v * mse));
    const se = beta.map((_, j) => Math.sqrt(Math.max(0, cov[j][j])));
    const t = beta.map((b, j) => se[j] > 0 ? b / se[j] : NaN);
    const pval = t.map(v => tP(v, df));
    const r2 = sst > 0 ? 1 - sse / sst : NaN;
    const adj = sst > 0 ? 1 - (1 - r2) * (n - 1) / df : NaN;
    const f = ((sst - sse) / (p - 1)) / (sse / df);
    const pf = fP(f, p - 1, df);
    const lev = X.map(row => { const v = matVec(inv, row); return dot(row, v); });
    const cook = resid.map((e, i) => (1 - lev[i]) > 1e-12 ? (e * e) / (p * mse) * lev[i] / ((1 - lev[i]) ** 2) : NaN);
    let dw = 0;
    for (let i = 1; i < n; i++) dw += (resid[i] - resid[i - 1]) ** 2;
    dw = sse > 0 ? dw / sse : NaN;
    const vif = Array(p).fill(NaN);
    if (!opts || !opts.skipVif) {
      for (let j = 1; j < p; j++) {
        const Xo = X.map(row => [1, ...row.filter((_, k) => k !== 0 && k !== j)]);
        const yo = X.map(row => row[j]);
        try {
          const fo = olsFit(Xo, yo, { skipVif: true });
          vif[j] = isFinite(fo.r2) && fo.r2 < 1 ? 1 / (1 - fo.r2) : Infinity;
        } catch (e) { vif[j] = NaN; }
      }
    }
    return { n, p, beta, se, t, pval, r2, adj, f, pf, mse, resid, lev, cook, dw, vif, inv, X, y, fitted };
  }

  // ===================== pressupostos estatísticos (diagnóstico OLS) =====================
  const erf = x => {
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  };
  const normCdf = z => 0.5 * (1 + erf(z / Math.SQRT2));
  function gammaincQ(a, x) {
    if (!(a > 0) || !(x > 0)) return x <= 0 ? 1 : NaN;
    const eps = 1e-14, maxIter = 500;
    if (x < a + 1) {
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 1; n <= maxIter; n++) {
        ap += 1; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * eps) break;
      }
      const P = sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
      return clamp(1 - P, 0, 1);
    }
    let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (let i = 1; i <= maxIter; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const del = d * c; h *= del;
      if (Math.abs(del - 1) < eps) break;
    }
    return clamp(Math.exp(-x + a * Math.log(x) - lgamma(a)) * h, 0, 1);
  }
  const chi2P = (x, df) => (isFinite(x) && df > 0) ? (x <= 0 ? 1 : gammaincQ(df / 2, x / 2)) : NaN;

  // Shapiro-Wilk (Royston 1993/1995, mesma formulação do scipy) — válido para n >= 3
  function shapiroWilk(vals) {
    const n = vals.length;
    if (n < 3) return { W: NaN, p: NaN };
    const x = vals.slice().sort((a, b) => a - b);
    const mean = x.reduce((a, b) => a + b, 0) / n;
    const ssq = x.reduce((a, b) => a + (b - mean) ** 2, 0);
    if (!(ssq > 0)) return { W: 1, p: 1 };
    if (n === 3) {
      const c = Math.SQRT1_2, a = [-c, 0, c];
      const W = clamp((a.reduce((s, ai, i) => s + ai * x[i], 0) ** 2) / ssq, 0.75, 1);
      return { W, p: clamp(1 - 6 / Math.PI * Math.acos(Math.sqrt(W)), 0, 1) };
    }
    const m = Array.from({ length: n }, (_, i) => invNorm((i + 1 - 0.375) / (n + 0.25)));
    const mTm = m.reduce((a, b) => a + b * b, 0);
    const c = m.map(v => v / Math.sqrt(mTm));
    const mn = m[n - 1], mnm1 = m[n - 2], cn = c[n - 1], cnm1 = c[n - 2];
    const u = 1 / Math.sqrt(n);
    const an = cn + 0.221157 * u - 0.147981 * u ** 2 - 2.071190 * u ** 3 + 4.434685 * u ** 4 - 2.706056 * u ** 5;
    const anm1 = cnm1 + 0.042981 * u - 0.293762 * u ** 2 - 1.752461 * u ** 3 + 5.682633 * u ** 4 - 3.582633 * u ** 5;
    const phi = n <= 5 ? (mTm - 2 * mn ** 2) / (1 - 2 * an ** 2) : (mTm - 2 * mn ** 2 - 2 * mnm1 ** 2) / (1 - 2 * an ** 2 - 2 * anm1 ** 2);
    const a = m.map(v => v / Math.sqrt(phi));
    if (n > 5) { a[n - 2] = anm1; a[1] = -anm1; }
    a[n - 1] = an; a[0] = -an;
    const W = clamp((a.reduce((s, ai, i) => s + ai * x[i], 0) ** 2) / ssq, 0, 1);
    let p;
    if (n <= 11) {
      const gamma = 0.459 * n - 2.273;
      const gW = -Math.log(Math.max(1e-300, gamma - Math.log(Math.max(1e-300, 1 - W))));
      const mu = 0.5440 - 0.39978 * n + 0.025054 * n * n - 0.0006714 * n ** 3;
      const sigma = Math.exp(1.3822 - 0.77857 * n + 0.062767 * n * n - 0.0020322 * n ** 3);
      p = normCdf(-(gW - mu) / sigma);
    } else {
      const lu = Math.log(n);
      const mu = -1.5861 - 0.31082 * lu - 0.083751 * lu * lu + 0.0038915 * lu ** 3;
      const sigma = Math.exp(-0.4803 - 0.082676 * lu + 0.0030302 * lu * lu);
      p = normCdf(-((Math.log(Math.max(1e-300, 1 - W)) - mu) / sigma));
    }
    return { W, p: clamp(p, 0, 1) };
  }
  function jarqueBera(resid) {
    const n = resid.length;
    if (n < 4) return { stat: NaN, p: NaN, skew: NaN, kurt: NaN };
    const mean = resid.reduce((a, b) => a + b, 0) / n;
    const m2 = resid.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    if (!(m2 > 0)) return { stat: 0, p: 1, skew: 0, kurt: 0 };
    const m3 = resid.reduce((a, b) => a + (b - mean) ** 3, 0) / n;
    const m4 = resid.reduce((a, b) => a + (b - mean) ** 4, 0) / n;
    const skew = m3 / Math.pow(m2, 1.5), kurt = m4 / (m2 * m2) - 3;
    const stat = n / 6 * (skew * skew + (kurt * kurt) / 4);
    return { stat, p: Math.exp(-stat / 2), skew, kurt };
  }
  function breuschPagan(fit) {
    const u2 = fit.resid.map(e => e * e);
    try {
      const aux = olsFit(fit.X, u2, { skipVif: true });
      const lm = fit.n * aux.r2;
      const df = fit.p - 1;
      return { lm, df, p: chi2P(lm, df) };
    } catch (e) { return { lm: NaN, df: fit.p - 1, p: NaN }; }
  }
  function whiteTest(fit) {
    const k = fit.p - 1;
    const cols = [];
    const add = arr => {
      if (new Set(arr.map(v => (+v).toFixed(8))).size < 2) return;
      if (cols.some(c => { const r = corrPearson(c, arr); return isFinite(r) && Math.abs(Math.abs(r) - 1) < 1e-9; })) return;
      cols.push(arr);
    };
    for (let j = 1; j <= k; j++) add(fit.X.map(r => r[j]));
    for (let j = 1; j <= k; j++) {
      const vals = fit.X.map(r => r[j]);
      if (new Set(vals.map(v => (+v).toFixed(8))).size > 2) add(vals.map(v => v * v));
    }
    for (let j = 1; j <= k; j++) for (let l = j + 1; l <= k; l++) add(fit.X.map(r => r[j] * r[l]));
    const rows = fit.X.map((_, i) => [1, ...cols.map(c => c[i])]);
    const df = cols.length;
    if (fit.n <= df + 2) return { lm: NaN, df, p: NaN };
    try {
      const aux = olsFit(rows, fit.resid.map(e => e * e), { skipVif: true });
      const lm = fit.n * aux.r2;
      return { lm, df, p: chi2P(lm, df) };
    } catch (e) { return { lm: NaN, df, p: NaN }; }
  }
  function corrPearson(a, b) {
    const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
    let sa = 0, sb = 0, sab = 0;
    for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sa += da * da; sb += db * db; sab += da * db; }
    return sa > 0 && sb > 0 ? sab / Math.sqrt(sa * sb) : NaN;
  }
  function olsDiagnostics(fit, vars) {
    const k = vars.length;
    const sw = fit.n >= 6 ? shapiroWilk(fit.resid) : { W: NaN, p: NaN };
    const jb = jarqueBera(fit.resid);
    const bp = breuschPagan(fit);
    const wh = whiteTest(fit);
    const corr = [];
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
      const xi = fit.X.map(r => r[i + 1]), xj = fit.X.map(r => r[j + 1]);
      corr.push({ a: vars[i].name, b: vars[j].name, r: corrPearson(xi, xj) });
    }
    const maxCorr = corr.reduce((m, c) => Math.abs(c.r) > Math.abs(m.r) ? c : m, { r: 0 });
    const stdRes = fit.resid.map((e, i) => e / Math.sqrt(fit.mse * Math.max(1e-12, 1 - fit.lev[i])));
    const outliers = stdRes.map((z, i) => ({ i: i + 1, z })).filter(o => Math.abs(o.z) > 2);
    const cooks = fit.cook.map((c, i) => ({ i: i + 1, c })).filter(o => o.c > 1);
    const levHigh = fit.lev.map((h, i) => ({ i: i + 1, h })).filter(o => o.h > 2 * fit.p / fit.n);
    const esperado = { area: 0, idade: -1, padrao: 1, conserv: -1, esquina: 1, distancia: -1 };
    const sinais = vars.map((v, j) => ({ nome: v.name, coef: fit.beta[j + 1], esperado: esperado[v.key] || 0 })).filter(s => s.esperado !== 0);
    const sinaisRuins = sinais.filter(s => Math.sign(s.coef) !== s.esperado);
    const vifs = fit.vif.slice(1).filter(isFinite);
    return { sw, jb, bp, wh, corr, maxCorr, stdRes, outliers, cooks, levHigh, sinais, sinaisRuins, vifMax: vifs.length ? Math.max(...vifs) : NaN };
  }

  function mapPadrao(v) {
    const s = String(v || '').toLowerCase();
    if (/luxo/.test(s)) return 4;
    if (/alto/.test(s)) return 3;
    if (/normal|m[eé]dio/.test(s)) return 2;
    if (/baixo|popular|m[ií]nimo/.test(s)) return 1;
    const n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }
  function rossKd(age, life, state) {
    const c = HEIDECKE[state];
    if (!isFinite(age) || !isFinite(life) || life <= 0 || c === undefined) return null;
    const x = clamp(age / life, 0, 1);
    const a = 0.5 * (x + x * x);
    return a + c * (1 - a);
  }
  function baseVu() { return (F('base_vu') || {}).value || 'auto'; }
  function effectiveBase() {
    const b = baseVu();
    if (b !== 'auto') return b;
    const tipo = String((F('tipo_imovel') || {}).value || '');
    if (/terreno|lote|gleba/i.test(tipo)) return 'terreno';
    if (/casa|apartamento|sala|galp|comercial|sobrado|kitnet/i.test(tipo)) return 'construida';
    return 'auto';
  }
  function sampleArea(tr) {
    const at = num(tr.querySelector('[data-k=at]')), ac = num(tr.querySelector('[data-k=ac]'));
    const b = effectiveBase();
    if (b === 'construida') return ac;
    if (b === 'terreno') return at;
    return at > 0 ? at : ac;
  }
  function subjectArea() {
    let at = N('area_terreno_num'), ac = N('area_constr_num');
    if (!isFinite(at)) at = parseFloat(String((F('area_terreno') || {}).value || '').replace(',', '.'));
    if (!isFinite(ac)) ac = parseFloat(String((F('area_constr') || {}).value || '').replace(',', '.'));
    const b = effectiveBase();
    if (b === 'construida') return ac;
    if (b === 'terreno') return at;
    const tipo = String((F('tipo_imovel') || {}).value || '');
    if (/terreno/i.test(tipo)) return at;
    return ac > 0 ? ac : at;
  }
  function setAutoField(el, val, digits) {
    if (!el) return;
    const hasManual = String(el.value || '').trim() !== '' && el.dataset.auto !== '1';
    if (hasManual) return;
    if (!isFinite(val)) { if (el.dataset.auto === '1') el.value = ''; return; }
    el.value = (+val).toFixed(digits == null ? 4 : digits);
    el.dataset.auto = '1';
  }
  function ensureRows(name, count) {
    while (rowsOf(name).length < count) { if (!addRow(name, true)) break; }
  }

  function autoFactors() {
    const samples = rowsOf('amostra');
    ensureRows('detalhes', samples.length);
    ensureRows('homog', samples.length);
    const details = rowsOf('detalhes'), homog = rowsOf('homog');
    const areaA = subjectArea();
    const life = N('vida_util') || 60;
    const ageA = N('idade_efetiva');
    const stateA = parseFloat((F('heidecke') || {}).value);
    const kdA = rossKd(ageA, life, stateA);
    const padA = mapPadrao((F('padrao_constr') || {}).value);
    const fpadA = PADRAO_FACTOR[padA];
    samples.forEach((s, i) => {
      const vu = num(s.querySelector('[data-k=vu]'));
      const areaS = sampleArea(s);
      const tipo = String((s.querySelector('[data-k=tipo]') || {}).value || '');
      const h = homog[i]; if (!h) return;
      if (vu > 0) setAutoField(h.querySelector('[data-k=q]'), vu, 2);
      setAutoField(h.querySelector('[data-k=fo]'), tipo === 'Oferta' ? 0.90 : 1.00, 4);
      const exp = effectiveBase() === 'construida' ? 0.125 : 0.20;
      if (areaS > 0 && areaA > 0) setAutoField(h.querySelector('[data-k=fa]'), Math.pow(areaS / areaA, exp), 4);
      let fc = 1;
      const d = details[i];
      if (d && kdA !== null) {
        const ageS = num(d.querySelector('[data-k=idade]'));
        const stateS = parseFloat((d.querySelector('[data-k=conserv]') || {}).value);
        const kdS = rossKd(ageS, life, stateS);
        if (kdS !== null && (1 - kdS) > 1e-9) fc = (1 - kdA) / (1 - kdS);
      }
      setAutoField(h.querySelector('[data-k=fc]'), fc, 4);
      const padS = mapPadrao((s.querySelector('[data-k=padrao]') || {}).value);
      const fpadS = PADRAO_FACTOR[padS];
      if (fpadS && fpadA) setAutoField(h.querySelector('[data-k=fp]'), fpadA / fpadS, 4);
      setAutoField(h.querySelector('[data-k=fl]'), 1, 4);
      setAutoField(h.querySelector('[data-k=ft]'), 1, 4);
    });
    renumber();
  }

  function buildRegression() {
    const samples = rowsOf('amostra'), details = rowsOf('detalhes');
    const rows = [];
    samples.forEach((tr, i) => {
      const vu = num(tr.querySelector('[data-k=vu]'));
      const area = sampleArea(tr);
      if (!(vu > 0) || !(area > 0)) return;
      const d = details[i] || {};
      rows.push({
        vu, area,
        idade: d.querySelector ? num(d.querySelector('[data-k=idade]')) : NaN,
        conserv: d.querySelector ? parseFloat((d.querySelector('[data-k=conserv]') || {}).value) : NaN,
        esquina: d.querySelector ? num(d.querySelector('[data-k=esquina]')) : NaN,
        topografia: d.querySelector ? num(d.querySelector('[data-k=topografia]')) : NaN,
        distancia: d.querySelector ? num(d.querySelector('[data-k=distancia]')) : NaN,
        padrao: mapPadrao((tr.querySelector('[data-k=padrao]') || {}).value)
      });
    });
    const n = rows.length;
    if (n < 6) return { ok: false, erro: 'São necessários ao menos 6 comparáveis com VU e área para a regressão (n atual = ' + n + ').' };
    const subject = {
      area: subjectArea(),
      idade: N('idade_efetiva') || parseFloat(String((F('idade') || {}).value || '').replace(',', '.')),
      conserv: parseFloat((F('heidecke') || {}).value),
      esquina: /esquina/i.test(String((F('posicao') || {}).value || '')) ? 1 : 0,
      topografia: /declive|aclive|irregular/i.test(String((F('topografia') || {}).value || '')) ? 1 : 0,
      distancia: N('dist_centro'),
      padrao: mapPadrao((F('padrao_constr') || {}).value)
    };
    const candidates = [
      { key: 'area', name: 'Área', value: r => r.area },
      { key: 'idade', name: 'Idade', value: r => r.idade },
      { key: 'padrao', name: 'Padrão', value: r => r.padrao },
      { key: 'conserv', name: 'Conservação', value: r => r.conserv },
      { key: 'esquina', name: 'Esquina', value: r => r.esquina },
      { key: 'distancia', name: 'Distância', value: r => r.distancia }
    ];
    const maxK = Math.min(6, Math.floor(n / 3) - 1);
    if (maxK < 1) return { ok: false, erro: 'n insuficiente para regression com o grau mínimo (n = ' + n + ').' };
    const vars = [];
    for (const c of candidates) {
      const vals = rows.map(c.value);
      if (!vals.every(isFinite)) continue;
      if (new Set(vals.map(v => (+v).toFixed(6))).size < 2) continue;
      if (!isFinite(subject[c.key])) continue;
      vars.push(c);
    }
    if (!vars.length) return { ok: false, erro: 'Nenhuma variável independente completa e com variabilidade. Preencha idade, padrão, conservação, esquina ou distância nos comparáveis e no avaliando.' };
    const use = vars.slice(0, maxK);
    return { ok: true, rows, vars: use, subject, n, k: use.length };
  }

  function fillCoef(fit, vars) {
    const tb = $('table[data-name=coef] tbody'); if (!tb) return;
    const names = ['Intercepto', ...vars.map(v => v.name)];
    while (tb.children.length < names.length) addRow('coef', true);
    while (tb.children.length > Math.max(1, names.length)) tb.lastElementChild.remove();
    [...tb.children].forEach((tr, i) => {
      const set = (k, v) => { const e = tr.querySelector('[data-k=' + k + ']'); if (!e) return; e.value = v; };
      set('var', names[i]);
      set('coef', isFinite(fit.beta[i]) ? fit.beta[i].toFixed(6) : '');
      set('ep', isFinite(fit.se[i]) ? fit.se[i].toFixed(6) : '');
      set('t', isFinite(fit.t[i]) ? fit.t[i].toFixed(4) : '');
      set('p', isFinite(fit.pval[i]) ? fit.pval[i].toFixed(6) : '');
      set('vif', i === 0 ? '' : (isFinite(fit.vif[i]) ? fit.vif[i].toFixed(3) : '—'));
    });
    renumber();
  }
  function fillRegPreview(data) {
    while (rowsOf('regdata').length < data.rows.length) { if (!addRow('regdata', true)) break; }
    const all = rowsOf('regdata');
    all.forEach((tr, i) => {
      const set = (k, v) => { const e = tr.querySelector('[data-k=' + k + ']'); if (e) e.value = isFinite(v) ? v : ''; };
      set('y', data.rows[i] ? data.rows[i].vu : NaN);
      data.vars.forEach((v, j) => set('x' + (j + 1), data.rows[i] ? v.value(data.rows[i]) : NaN));
      for (let j = data.vars.length; j < 6; j++) set('x' + (j + 1), NaN);
    });
    data.vars.forEach((v, j) => { const e = F('sx' + (j + 1)); if (e) e.value = isFinite(data.subject[v.key]) ? data.subject[v.key] : ''; });
    for (let j = data.vars.length; j < 6; j++) { const e = F('sx' + (j + 1)); if (e) e.value = ''; }
  }
  function eqString(model, fit, vars) {
    const b = fit.beta;
    const parts = [b[0].toFixed(4)];
    vars.forEach((v, j) => {
      const coef = b[j + 1];
      const sinal = coef >= 0 ? ' + ' : ' - ';
      const x = model === 'loglog' ? 'ln(' + v.name + ')' : v.name;
      parts.push(sinal + Math.abs(coef).toFixed(4) + '·' + x);
    });
    return (model === 'linear' ? 'VU' : 'ln(VU)') + ' = ' + parts.join('');
  }

  function fitOLS(rows, vars, subject, model) {
    let y = rows.map(r => r.vu);
    let Xr = rows.map(r => vars.map(v => v.value(r)));
    let subj = vars.map(v => subject[v.key]);
    if (model === 'semilog' || model === 'loglog') {
      if (!y.every(v => v > 0)) return { ok: false, erro: 'Semilog/log-log exigem VU > 0 em todos os comparáveis.' };
      y = y.map(Math.log);
    }
    if (model === 'loglog') {
      if (!Xr.every(row => row.every(v => v > 0)) || !subj.every(v => v > 0)) return { ok: false, erro: 'Log-log exige todas as variáveis positivas.' };
      Xr = Xr.map(row => row.map(Math.log));
      subj = subj.map(Math.log);
    }
    const X = Xr.map(row => [1, ...row]);
    let fit;
    try { fit = olsFit(X, y); } catch (e) { return { ok: false, erro: e.message }; }
    const x0 = [1, ...subj];
    const yhat = dot(x0, fit.beta);
    const invx = matVec(fit.inv, x0);
    const sePred = Math.sqrt(Math.max(0, fit.mse * (1 + dot(x0, invx))));
    const t80 = tQuantile80(fit.n - fit.p);
    const lo = yhat - t80 * sePred, hi = yhat + t80 * sePred;
    const back = v => model === 'linear' ? v : Math.exp(v);
    return { ok: true, fit, vars, cen: back(yhat), inf: back(lo), sup: back(hi), sePred, t80 };
  }

  function aplicarResultadoOLS(data, vars, model, last, dropped, auto) {
    const fit = last.fit;
    const cen = last.cen, inf = last.inf, sup = last.sup;
    S('ig_n', fit.n, 0); S('ig_k', fit.p - 1, 0);
    S('ig_r2', fit.r2, 4); S('ig_r2aj', fit.adj, 4); S('ig_ep', Math.sqrt(fit.mse), 4);
    S('ig_f', fit.f, 4); S('ig_sigf', fit.pf * 100, 4); S('ig_dw', fit.dw, 4);
    S('rg_n', fit.n, 0); S('k_vars', fit.p - 1, 0);
    const pvals = fit.pval.slice(1).filter(v => isFinite(v));
    S('rg_p_t', pvals.length ? Math.max(...pvals) * 100 : NaN, 2);
    S('rg_p_f', fit.pf * 100, 2);
    fillCoef(fit, vars);
    if (F('eq_ajustada')) F('eq_ajustada').value = eqString(model, fit, vars);
    const areaSubj = subjectArea();
    const benSubj = N('c_b');
    const benOk = isFinite(benSubj) ? benSubj : 0;
    const cenTotal = isFinite(areaSubj) && areaSubj > 0 ? cen * areaSubj + benOk : NaN;
    const infTotal = isFinite(areaSubj) && areaSubj > 0 ? inf * areaSubj + benOk : NaN;
    const supTotal = isFinite(areaSubj) && areaSubj > 0 ? sup * areaSubj + benOk : NaN;
    if (F('r_vars')) F('r_vars').value = 'Y = VU (R$/m²); ' + vars.map(v => v.name + ' = ' + fmtNum(data.subject[v.key], 2)).join('; ');
    S('r_cen', cenTotal, 2); S('r_inf', infTotal, 2); S('r_sup', supTotal, 2);
    S('r_amp', cenTotal > 0 ? (supTotal - infTotal) / cenTotal * 100 : NaN, 1);
    if (F('inf_descricao')) F('inf_descricao').value = 'OLS ' + model + ' (dependente: VU em R$/m²): n = ' + fit.n + '; k = ' + (fit.p - 1) + '; R² = ' + fmtNum(fit.r2, 4) + '; R² ajustado = ' + fmtNum(fit.adj, 4) + '; F = ' + fmtNum(fit.f, 4) + '; p(F) = ' + fmtNum(fit.pf * 100, 2) + '%; Durbin-Watson = ' + fmtNum(fit.dw, 3) + '. Variáveis: ' + vars.map(v => v.name).join(', ') + (dropped.length ? '. Removidas por significância: ' + dropped.join(', ') : '') + '. Previsão para a área de ' + fmtNum(areaSubj, 2) + ' m²: ' + fmtBRL(cenTotal) + '.';
    fillRegPreview({ rows: data.rows, vars, subject: data.subject });
    // defaults de enquadramento
    if (F('rg1') && !F('rg1').value) F('rg1').value = '2';
    if (F('rg3') && !F('rg3').value) F('rg3').value = rowsOf('amostra').every(tr => String((tr.querySelector('[data-k=fonte]') || {}).value || '').trim() !== '' && String((tr.querySelector('[data-k=data]') || {}).value || '').trim() !== '') ? '2' : '1';
    if (F('pr2')) F('pr2').checked = true;
    if (F('pr3')) F('pr3').checked = rowsOf('amostra').every(tr => String((tr.querySelector('[data-k=fonte]') || {}).value || '').trim() !== '' && String((tr.querySelector('[data-k=end]') || {}).value || '').trim() !== '');
    if (F('pr4')) F('pr4').checked = true;
    if (auto) {
      const radio = document.querySelector('input[name="d[tratamento]"][value="estatistico"]');
      if (radio) radio.checked = true;
    }
    const diag = olsDiagnostics(fit, vars);
    window.__ols = { ok: true, cen, inf, sup, fit, model, vars, dropped, diag, rows: data.rows, subject: data.subject, n: fit.n, k: fit.p - 1, r2: fit.r2, adj: fit.adj, f: fit.f, pf: fit.pf, dw: fit.dw, amp: cen > 0 ? (sup - inf) / cen * 100 : NaN };
    renderOlsDiag();
    return window.__ols;
  }

  function runOLS(auto, opts) {
    opts = opts || {};
    window.__ols = null;
    const data = buildRegression();
    if (!data.ok) { renderOlsDiag(); return data; }
    const model = opts.model || (F('ols_modelo') || {}).value || 'semilog';
    let vars = opts.vars ? opts.vars.slice() : data.vars.slice();
    const dropped = [];
    let last = null;
    if (opts.vars) {
      // modelo escolhido na busca: ajuste direto, sem seleção backward
      const r = fitOLS(data.rows, vars, data.subject, model);
      if (!r.ok) { renderOlsDiag(); return r; }
      last = r;
    } else {
      // seleção backward: remove a variável menos significativa até p ≤ 10% (ou sobrar 1)
      while (vars.length) {
        const r = fitOLS(data.rows, vars, data.subject, model);
        if (!r.ok) {
          if (vars.length > 1) { dropped.push(vars.pop().name); continue; }
          renderOlsDiag(); return r;
        }
        last = r;
        const pvals = r.fit.pval.slice(1);
        if (vars.length <= 1) break;
        let worst = -1, wi = -1;
        pvals.forEach((p, i) => { if (isFinite(p) && p > worst) { worst = p; wi = i; } });
        if (wi < 0 || worst <= 0.10) break;
        dropped.push(vars[wi].name);
        vars.splice(wi, 1);
      }
    }
    if (!last) { renderOlsDiag(); return { ok: false, erro: 'não foi possível ajustar o modelo' }; }
    return aplicarResultadoOLS(data, vars, model, last, dropped, auto);
  }

  // busca de modelos: combinações de variáveis × linear/semilog/log-log, ordenadas por R² ajustado
  function buscarModelos() {
    const data = buildRegression();
    if (!data.ok) { alert(data.erro); return; }
    const cand = data.vars.slice(0, 6);
    const maxK = Math.min(6, Math.floor(data.n / 3) - 1);
    if (maxK < 1) { alert('n insuficiente para a busca de modelos.'); return; }
    const models = ['linear', 'semilog', 'loglog'];
    const out = [];
    const temFonteEnd = rowsOf('amostra').every(tr => String((tr.querySelector('[data-k=fonte]') || {}).value || '').trim() !== '' && String((tr.querySelector('[data-k=end]') || {}).value || '').trim() !== '');
    const areaSubj = subjectArea(), benSubj = N('c_b'), benOk = isFinite(benSubj) ? benSubj : 0;
    for (let mask = 1; mask < (1 << cand.length); mask++) {
      const vars = cand.filter((_, i) => mask & (1 << i));
      if (vars.length > maxK) continue;
      for (const model of models) {
        const r = fitOLS(data.rows, vars, data.subject, model);
        if (!r.ok) continue;
        const fit = r.fit;
        const pvals = fit.pval.slice(1).filter(isFinite);
        const maxP = pvals.length ? Math.max(...pvals) : NaN;
        const amp = r.cen > 0 ? (r.sup - r.inf) / r.cen * 100 : NaN;
        const q = vars.length + 1;
        const rg1 = 2;
        const rg2 = fit.n >= 6 * q ? 3 : fit.n >= 4 * q ? 2 : fit.n >= 3 * q ? 1 : 0;
        const rg3 = temFonteEnd ? 2 : 1;
        let fora = 0;
        vars.forEach(v => { const vals = data.rows.map(v.value); const sv = data.subject[v.key]; if (sv < Math.min(...vals) || sv > Math.max(...vals)) fora++; });
        const rg4 = fora === 0 ? 3 : fora === 1 ? 2 : 1;
        const rg5 = maxP <= 0.10 ? 3 : maxP <= 0.20 ? 2 : maxP <= 0.30 ? 1 : 0;
        const rg6 = fit.pf <= 0.01 ? 3 : fit.pf <= 0.02 ? 2 : fit.pf <= 0.05 ? 1 : 0;
        const pts = rg1 + rg2 + rg3 + rg4 + rg5 + rg6;
        const mand = [rg2, rg4, rg5, rg6], others = [rg1, rg3];
        let grau = '—';
        if (pts >= 16 && mand.every(x => x === 3) && others.every(x => x >= 2)) grau = 'III*';
        else if (pts >= 10 && mand.every(x => x >= 2) && others.every(x => x >= 1)) grau = 'II';
        else if (pts >= 6 && [rg1, rg2, rg3, rg4, rg5, rg6].every(x => x >= 1)) grau = 'I';
        const cenTotal = isFinite(areaSubj) && areaSubj > 0 ? r.cen * areaSubj + benOk : NaN;
        out.push({ model, vars, fit: r.fit, n: fit.n, k: vars.length, r2: fit.r2, adj: fit.adj, f: fit.f, pf: fit.pf, maxP, amp, pts, grau, fora, cenTotal, cen: r.cen });
      }
    }
    out.sort((a, b) => (b.adj - a.adj) || (b.grau > a.grau ? 1 : -1));
    window.__modelos = out.slice(0, 12);
    renderModelos();
  }
  function renderModelos() {
    const box = document.getElementById('modelos-lista');
    if (!box) return;
    const list = window.__modelos || [];
    if (!list.length) { box.innerHTML = ''; return; }
    const modeloNome = { linear: 'Linear', semilog: 'Semilog (ln Y)', loglog: 'Log-log' };
    box.innerHTML = '<p class="ajuda">' + list.length + ' melhores modelos (de todas as combinações testadas). *Grau III estimado — confirme os pré-requisitos 9.2.1.1 (item 1 e documentação).</p>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modelo</th><th>Variáveis</th><th>R² aj.</th><th>p(t) máx.</th><th>p(F)</th><th>Amplitude</th><th>Grau est.</th><th></th></tr></thead><tbody>' +
      list.map((r, i) => '<tr><td>' + modeloNome[r.model] + '</td><td>' + esc(r.vars.map(v => v.name).join(', ')) + '</td><td>' + fmtNum(r.adj, 4) + '</td><td>' + (isFinite(r.maxP) ? fmtNum(r.maxP * 100, 2) + '%' : '—') + '</td><td>' + (isFinite(r.pf) ? fmtNum(r.pf * 100, 2) + '%' : '—') + '</td><td>' + (isFinite(r.amp) ? fmtNum(r.amp, 1) + '%' : '—') + '</td><td><span class="status-badge ' + (r.grau.startsWith('III') ? 'final' : 'draft') + '">' + r.grau + '</span></td><td><button type="button" class="sec" data-usar-modelo="' + i + '">Usar</button></td></tr>').join('') +
      '</tbody></table></div>';
  }
  function usarModelo(i) {
    const r = (window.__modelos || [])[i];
    if (!r) return;
    const data = buildRegression();
    if (!data.ok) { alert(data.erro); return; }
    if (F('ols_modelo')) F('ols_modelo').value = r.model;
    const res = aplicarResultadoOLS(data, r.vars, r.model, r, [], true);
    if (res && res.ok) {
      tudo();
      avisa('Modelo aplicado: ' + r.model + ' (' + r.vars.map(v => v.name).join(', ') + '); R² ajustado ' + fmtNum(r.adj, 4) + '.');
      showToast('Modelo aplicado.');
    }
  }

  function calcularTudo(forcar) {
    const samples = rowsOf('amostra').filter(tr => num(tr.querySelector('[data-k=vu]')) > 0);
    if (samples.length < 3) { alert('Preencha ao menos 3 comparáveis com preço e área (VU calculado).'); return; }
    ensureRows('detalhes', samples.length);
    ensureRows('homog', samples.length);
    autoFactors();
    let trat = forcar || checkedVal('tratamento');
    let ols = null;
    let olsErro = '';
    if (trat === 'estatistico' || (!trat && samples.length >= 12)) {
      ols = runOLS(true);
      if (!ols.ok) {
        olsErro = ols.erro;
        if (trat === 'estatistico' || forcar === 'estatistico') { alert('Regressão: ' + ols.erro); return; }
      } else {
        const radio = document.querySelector('input[name="d[tratamento]"][value="estatistico"]');
        if (radio) radio.checked = true;
        trat = 'estatistico';
      }
    }
    if (trat !== 'estatistico') {
      const radio = document.querySelector('input[name="d[tratamento]"][value="fatores"]');
      if (radio) radio.checked = true;
      trat = 'fatores';
    }
    // área, valor unitário e valor final automáticos (se o usuário não sobrescreveu)
    const cA = F('c_a');
    if (cA && (!String(cA.value || '').trim() || cA.dataset.auto === '1')) {
      const a = subjectArea();
      if (isFinite(a) && a > 0) { cA.value = a.toFixed(2); cA.dataset.auto = '1'; }
    }
    tudo();
    const cQ = F('c_q');
    if (cQ && (!String(cQ.value || '').trim() || cQ.dataset.auto === '1')) {
      if (trat === 'estatistico') {
        const ca = N('c_a'), rcen = N('r_cen');
        const desc = clamp(isFinite(N('desc_oferta')) ? N('desc_oferta') : 0, 0, 15) / 100;
        if (isFinite(ca) && ca > 0 && isFinite(rcen)) { cQ.value = (rcen * (1 - desc) / ca).toFixed(2); cQ.dataset.auto = '1'; }
      } else if (isFinite(N('st_media'))) { cQ.value = N('st_media').toFixed(2); cQ.dataset.auto = '1'; }
    }
    if (F('f1') && !F('f1').value) F('f1').value = '2';
    if (F('f3') && !F('f3').value) F('f3').value = rowsOf('amostra').every(tr => String((tr.querySelector('[data-k=fonte]') || {}).value || '').trim() !== '' && String((tr.querySelector('[data-k=end]') || {}).value || '').trim() !== '') ? '2' : '1';
    tudo();
    const adm = window.__adm || {};
    const res = N('res_num');
    const msg = 'Cálculo concluído. Valor central: ' + fmtBRL(adm.cen) + '; valor final: ' + fmtBRL(res) + '; precisão: ' + (((F('p_grau') || {}).value) || '—') + '; fundamentação: ' + ((F('e_fund') || {}).value || '—') + '.' + (olsErro ? ' Regressão não utilizada: ' + olsErro + ' Cálculo por fatores.' : '');
    if (F('ols_status')) F('ols_status').textContent = ols && ols.ok ? 'OLS concluído; ' + ols.n + ' dados, k = ' + ols.k + (ols.dropped && ols.dropped.length ? '; removidas: ' + ols.dropped.join(', ') : '') + '.' : (olsErro ? 'OLS: ' + olsErro : '');
    avisa(msg);
    alert(msg);
  }

  // ===================== state =====================
  const KEY = 'laudos_tres_pontas_v1';
  const MIN = { amostra: 5, homog: 3, coef: 3, saneamento: 1, extrap: 1, micro: 1, detalhes: 5, regdata: 5 };
  let atual = null, timer = null, dirty = false, fotos = [], docs = [];
  let DEFAULTS = {};
  const CFG = window.LAUDO_CONFIG || {};
  const CLOUD_CFG = (CFG.supabase && CFG.supabase.url && CFG.supabase.anonKey) ? CFG.supabase : null;
  const CLOUD_KEY = 'laudo_cloud_session_v1';
  const CHUNK = 700000; // caracteres por parte (fotos/PDFs vão em partes separadas)

  const safeToken = v => {
    const s = String(v == null ? '' : v).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
    return s || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  };

  const Cloud = {
    cfg: CLOUD_CFG,
    session: null,
    get enabled() { return !!this.cfg; },
    load() {
      try {
        const s = JSON.parse(localStorage.getItem(CLOUD_KEY) || 'null');
        if (s && s.access_token) this.session = s;
      } catch (e) { /* ignora */ }
      return this.session;
    },
    save(s) {
      this.session = s;
      try { localStorage.setItem(CLOUD_KEY, JSON.stringify(s)); } catch (e) { /* ignora */ }
    },
    clear() {
      this.session = null;
      try { localStorage.removeItem(CLOUD_KEY); } catch (e) { /* ignora */ }
    },
    headers(extra) {
      return Object.assign({
        apikey: this.cfg.anonKey,
        Authorization: 'Bearer ' + ((this.session && this.session.access_token) || this.cfg.anonKey),
        'Content-Type': 'application/json'
      }, extra || {});
    },
    async raw(path, opts) {
      const o = Object.assign({ cache: 'no-store' }, opts || {});
      o.headers = this.headers(o.headers);
      const r = await fetch(this.cfg.url + path, o);
      const text = await r.text();
      let j = null;
      try { j = text ? JSON.parse(text) : null; } catch (e) { j = text; }
      if (!r.ok) {
        const msg = (j && (j.message || j.erro || j.error_description || j.msg || j.hint)) || ('HTTP ' + r.status);
        const err = new Error(msg); err.status = r.status;
        if (r.status === 401) this.clear();
        throw err;
      }
      return j;
    },
    async login(email, password) {
      const j = await this.raw('/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + this.cfg.anonKey },
        body: JSON.stringify({ email, password })
      });
      if (!j || !j.access_token) throw new Error('não foi possível entrar');
      this.save({
        access_token: j.access_token,
        refresh_token: j.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600) - 30,
        email: (j.user && j.user.email) || email
      });
      return j;
    },
    async refresh() {
      if (!this.session || !this.session.refresh_token) throw new Error('sessão expirada');
      const j = await this.raw('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + this.cfg.anonKey },
        body: JSON.stringify({ refresh_token: this.session.refresh_token })
      });
      if (!j || !j.access_token) throw new Error('sessão expirada');
      this.save({
        access_token: j.access_token,
        refresh_token: j.refresh_token || this.session.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600) - 30,
        email: this.session.email
      });
    },
    async auth() {
      if (!this.session || !this.session.access_token) throw new Error('informe a senha do painel');
      if (this.session.expires_at && this.session.expires_at < Math.floor(Date.now() / 1000) + 60) {
        try { await this.refresh(); }
        catch (e) { this.clear(); throw new Error('sessão expirada; informe a senha novamente'); }
      }
    },
    async select(table, query) {
      await this.auth();
      return this.raw('/rest/v1/' + table + (query ? '?' + query : ''));
    },
    async putLaudo(id, obj) {
      await this.auth();
      const json = JSON.stringify(obj);
      const total = Math.max(1, Math.ceil(json.length / CHUNK));
      for (let i = 0; i < total; i++) {
        await this.raw('/rest/v1/laudo_partes?on_conflict=id,parte', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ id, parte: i, total, conteudo: json.slice(i * CHUNK, (i + 1) * CHUNK), atualizado: new Date().toISOString() })
        });
      }
      await this.raw('/rest/v1/laudo_partes?id=eq.' + encodeURIComponent(id) + '&parte=gte.' + total, { method: 'DELETE' });
      await this.raw('/rest/v1/laudos_meta?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          id,
          nome: obj.nome || obj.num_laudo || 'Sem número',
          status: obj.status || 'rascunho',
          atualizado: obj.atualizado || new Date().toISOString(),
          objeto: id + '.json'
        })
      });
      return { ok: true, id };
    },
    async handle(path, opts) {
      opts = opts || {};
      const method = (opts.method || 'GET').toUpperCase();
      let body = null;
      if (opts.body) {
        try { body = typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body; }
        catch (e) { throw new Error('dados inválidos'); }
      }
      const u = new URL(path, location.origin);
      const p = u.pathname;

      if (p === '/api/health') return { ok: true, nuvem: true };

      const mSol = p.match(/^\/api\/solicitacoes\/([^/]+)$/);
      if (p === '/api/solicitacoes') {
        if (method === 'GET') {
          const rows = await this.select('solicitacoes_meta', 'select=token,criado_em,recebido_em,nome,contato,endereco,fotos,documentos,partes&order=recebido_em.desc');
          return {
            ok: true,
            solicitacoes: (rows || []).map(r => ({
              token: r.token, criado_em: r.criado_em, recebido_em: r.recebido_em,
              nome: r.nome, contato: r.contato, endereco: r.endereco,
              fotos: r.fotos, documentos: r.documentos, partes: r.partes
            }))
          };
        }
        throw new Error('método não suportado');
      }
      if (mSol) {
        const token = decodeURIComponent(mSol[1]);
        const cond = 'token=eq.' + encodeURIComponent(token);
        if (method === 'GET') {
          const parts = await this.select('solicitacao_partes', cond + '&select=parte,conteudo&order=parte.asc');
          const txt = (parts || []).map(x => x.conteudo).join('');
          if (!txt) throw new Error('solicitação sem dados');
          return { ok: true, solicitacao: JSON.parse(txt) };
        }
        if (method === 'DELETE') {
          await this.auth();
          await this.raw('/rest/v1/solicitacao_partes?' + cond, { method: 'DELETE' });
          await this.raw('/rest/v1/solicitacoes_meta?' + cond, { method: 'DELETE' });
          return { ok: true };
        }
      }

      const mLau = p.match(/^\/api\/laudos\/([^/]+)$/);
      if (p === '/api/laudos') {
        if (method === 'GET') {
          const rows = await this.select('laudos_meta', 'select=id,nome,status,atualizado&order=atualizado.desc.nullslast');
          return {
            ok: true,
            laudos: (rows || []).map(r => ({ id: r.id, nome: r.nome || 'Sem número', status: r.status || 'rascunho', atualizado: r.atualizado ? new Date(r.atualizado).toISOString() : '' }))
          };
        }
        if (method === 'PUT') {
          const id = safeToken((body && body.id) || '');
          return this.putLaudo(id, Object.assign({}, body, { id }));
        }
      }
      if (mLau) {
        const id = safeToken(decodeURIComponent(mLau[1]));
        if (method === 'GET') {
          const parts = await this.select('laudo_partes', 'id=eq.' + encodeURIComponent(id) + '&select=parte,conteudo&order=parte.asc');
          const txt = (parts || []).map(x => x.conteudo).join('');
          if (!txt) throw new Error('laudo não encontrado');
          return { ok: true, laudo: JSON.parse(txt) };
        }
        if (method === 'PUT') return this.putLaudo(id, Object.assign({}, body, { id }));
        if (method === 'DELETE') {
          await this.auth();
          await this.raw('/rest/v1/laudo_partes?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
          await this.raw('/rest/v1/laudos_meta?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
          return { ok: true };
        }
      }

      if (p === '/api/comparaveis') {
        await this.auth();
        if (method === 'GET') {
          const rows = await this.raw('/rest/v1/comparaveis?id=eq.1&select=lista');
          return { ok: true, comparaveis: (rows && rows[0] && Array.isArray(rows[0].lista)) ? rows[0].lista : [] };
        }
        if (method === 'PUT') {
          const arr = Array.isArray(body) ? body : (body && Array.isArray(body.comparaveis) ? body.comparaveis : null);
          if (!arr) throw new Error('lista inválida');
          await this.raw('/rest/v1/comparaveis?on_conflict=id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify({ id: 1, lista: arr.slice(0, 5000), atualizado: new Date().toISOString() })
          });
          return { ok: true, total: arr.length };
        }
      }

      if (p === '/api/usuarios') {
        await this.auth();
        if (method === 'GET') {
          const rows = await this.raw('/rest/v1/usuarios?select=*&order=nome.asc');
          return { ok: true, usuarios: rows || [] };
        }
        if (method === 'POST') {
          const u = body || {};
          if (!u.nome || !String(u.nome).trim()) throw new Error('informe o nome');
          const rows = await this.raw('/rest/v1/usuarios?select=*', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
              nome: String(u.nome).trim(), email: u.email ? String(u.email).trim() : null,
              telefone: u.telefone || null, cargo: u.cargo || null, status: u.status === 'inativo' ? 'inativo' : 'ativo'
            })
          });
          return { ok: true, usuario: rows && rows[0] };
        }
        if (method === 'PUT') {
          const u = body || {};
          if (!u.id) throw new Error('id obrigatório');
          if (!u.nome || !String(u.nome).trim()) throw new Error('informe o nome');
          const rows = await this.raw('/rest/v1/usuarios?id=eq.' + encodeURIComponent(u.id) + '&select=*', {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
              nome: String(u.nome).trim(), email: u.email ? String(u.email).trim() : null,
              telefone: u.telefone || null, cargo: u.cargo || null,
              status: u.status === 'inativo' ? 'inativo' : 'ativo', atualizado_em: new Date().toISOString()
            })
          });
          return { ok: true, usuario: rows && rows[0] };
        }
        throw new Error('método não suportado');
      }
      const mUsu = p.match(/^\/api\/usuarios\/([^/]+)$/);
      if (mUsu && method === 'DELETE') {
        await this.auth();
        await this.raw('/rest/v1/usuarios?id=eq.' + encodeURIComponent(decodeURIComponent(mUsu[1])), { method: 'DELETE' });
        return { ok: true };
      }

      // ---------- plataforma: cadastros, obras, CEF, orçamento/financeiro, vistorias, honorários, pareceres, catálogo, tarefas, propostas, serviços, qualidade, compras, polos ----------
      const platMatch = p.match(/^\/api\/(clientes|imoveis|obras|documentos|etapas|rdo|medicoes|cef|orcamento|aditivos|lancamentos|vistorias|honorarios|pareceres|catalogo|tarefas|propostas|servicos|fvs|nc|manutencao|compras|estoque|polos)(?:\/([^/]+))?$/);
      if (platMatch) {
        await this.auth();
        const ent = platMatch[1];
        const table = { clientes: 'clientes', imoveis: 'imoveis', obras: 'obras', documentos: 'documentos', etapas: 'obras_etapas', rdo: 'obras_rdo', medicoes: 'obras_medicoes', cef: 'obras_cef', orcamento: 'obras_orcamento', aditivos: 'obras_aditivos', lancamentos: 'obras_lancamentos', vistorias: 'vistorias', honorarios: 'honorarios', pareceres: 'pareceres', catalogo: 'obras_catalogo', tarefas: 'obras_tarefas', propostas: 'propostas', servicos: 'escritorio_servicos', fvs: 'obras_fvs', nc: 'obras_nao_conformidades', manutencao: 'plano_manutencao', compras: 'obras_compras', estoque: 'obras_estoque', polos: 'polos' }[ent];
        const id = platMatch[2] ? decodeURIComponent(platMatch[2]) : null;
        const ordem = { clientes: 'nome.asc', imoveis: 'apelido.asc', obras: 'nome.asc', documentos: 'nome.asc', etapas: 'ordem.asc', rdo: 'data.desc', medicoes: 'numero.desc', cef: 'atualizado_em.desc', orcamento: 'ordem.asc', aditivos: 'numero.asc', lancamentos: 'data.desc', vistorias: 'data.desc', honorarios: 'data_vencimento.asc', pareceres: 'atualizado_em.desc', catalogo: 'descricao.asc', tarefas: 'prazo.asc', propostas: 'atualizado_em.desc', servicos: 'nome.asc', fvs: 'data.desc', nc: 'prazo.asc', manutencao: 'proxima_execucao.asc', compras: 'data.desc', estoque: 'descricao.asc', polos: 'nome.asc' }[ent];
        if (method === 'GET' && !id) {
          const rows = await this.raw('/rest/v1/' + table + '?select=*&order=' + ordem);
          return { ok: true, lista: rows || [], entidade: ent };
        }
        if (method === 'POST' || method === 'PUT') {
          const obj = Object.assign({}, body || {});
          if (!obj.id) throw new Error('id obrigatório');
          delete obj._synced;
          const rows = await this.raw('/rest/v1/' + table + '?on_conflict=id&select=*', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
            body: JSON.stringify(obj)
          });
          return { ok: true, item: rows && rows[0], entidade: ent };
        }
        if (method === 'DELETE' && id) {
          await this.raw('/rest/v1/' + table + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
          return { ok: true };
        }
        throw new Error('método não suportado');
      }

      // ---------- portal público (links de acompanhamento e documentos) ----------
      if (p === '/api/portal' && (method === 'POST' || method === 'PUT')) {
        await this.auth();
        const obj = Object.assign({}, body || {});
        if (!obj.token) throw new Error('token obrigatório');
        delete obj._synced;
        const rows = await this.raw('/rest/v1/portal_links?on_conflict=token&select=*', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify(obj)
        });
        return { ok: true, item: rows && rows[0] };
      }

      throw new Error('rota não encontrada');
    }
  };

  const Server = {
    mode: false,
    cloud: false,
    key: sessionStorage.getItem('laudo_admin_key') || '',
    headers() {
      if (this.cloud) return Cloud.headers();
      return { 'Content-Type': 'application/json', 'x-admin-key': this.key };
    },
    async init() {
      // 1) Servidor local (node server.js) tem prioridade quando /api/health responde.
      //    No GitHub Pages / Cloudflare Pages a rota não existe e o modo nuvem assume.
      try {
        const c = new AbortController();
        const t = setTimeout(() => c.abort(), 2500);
        const r = await fetch('/api/health', { cache: 'no-store', signal: c.signal });
        clearTimeout(t);
        if (r.ok) { this.mode = true; this.cloud = false; return true; }
      } catch (e) { /* sem servidor local */ }
      if (Cloud.enabled) {
        this.cloud = true;
        this.mode = true;
        Cloud.load();
        if (Cloud.session && Cloud.session.access_token) {
          try { await Cloud.auth(); this.key = 'cloud'; }
          catch (e) { Cloud.clear(); this.key = ''; }
        } else this.key = '';
        return true;
      }
      return false;
    },
    async login(p) {
      if (this.cloud) {
        const email = String(Cloud.cfg.adminEmail || '').trim();
        if (!email) throw new Error('e-mail do painel não configurado em config.js');
        await Cloud.login(email, p);
        this.key = 'cloud'; this.mode = true;
        return true;
      }
      const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ senha: p }) });
      if (!r.ok) throw new Error('senha inválida');
      this.key = p; this.mode = true;
      sessionStorage.setItem('laudo_admin_key', p);
      return true;
    },
    async req(path, opts) {
      if (this.cloud) {
        try { return await Cloud.handle(path, opts); }
        catch (e) {
          if (e.status === 401) {
            this.key = '';
            updateAuthMenu();
            showLoginGate();
          }
          throw e;
        }
      }
      const r = await fetch(path, Object.assign({ cache: 'no-store', headers: this.headers() }, opts || {}));
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || ('HTTP ' + r.status));
      return j;
    }
  };

  // ===================== dynamic tables =====================
  function renumber() {
    $$('table.dyn').forEach(t => t.querySelectorAll('tbody tr').forEach((tr, i) => {
      const c = tr.querySelector('td.n'); if (c) c.textContent = i + 1;
      tr.querySelectorAll('[name]').forEach(el => el.name = el.name.replace(/\]\[\d+\]\[/, '][' + i + ']['));
    }));
  }
  function addRow(nm, silent) {
    const tb = $('table[data-name=' + nm + '] tbody');
    const tpl = $('#tpl-' + nm);
    if (!tb || !tpl) return null;
    tb.insertAdjacentHTML('beforeend', tpl.innerHTML.replace(/__I__/g, tb.children.length));
    renumber();
    if (!silent) tudo();
    return tb.lastElementChild;
  }
  function rowsOf(name) { return $$('table[data-name=' + name + '] tbody tr'); }
  function excludedSet() {
    const set = new Set();
    rowsOf('saneamento').forEach(tr => {
      const dado = parseInt(tr.querySelector('[data-k=dado]')?.value || '', 10);
      const ex = tr.querySelector('[data-k=excluir]')?.checked;
      if (dado > 0 && ex) set.add(dado);
    });
    return set;
  }

  // ===================== calculations =====================
  function calcAmostra() {
    const base = effectiveBase();
    rowsOf('amostra').forEach(tr => {
      const g = k => num(tr.querySelector('[data-k=' + k + ']'));
      const vu = tr.querySelector('[data-k=vu]');
      if (!vu) return;
      if (vu.dataset.manual === '1') return;
      const preco = g('preco'), at = g('at'), ac = g('ac');
      let area = NaN;
      if (base === 'construida') area = ac;
      else if (base === 'terreno') area = at;
      else area = at > 0 ? at : ac;
      vu.value = preco > 0 && area > 0 ? (preco / area).toFixed(2) : '';
    });
    const col = rowsOf('amostra').filter(tr => (tr.querySelector('[data-k=preco]')?.value || '') !== '' || (tr.querySelector('[data-k=vu]')?.value || '') !== '').length;
    S('st_n_col', col, 0);
  }

  function calcHomog() {
    const ex = excludedSet();
    const fat = N('fat_data');
    const fatOk = isFinite(fat) && fat > 0 ? fat : 1;
    const rows = [];
    rowsOf('homog').forEach((tr, idx) => {
      const i = idx + 1;
      const g = k => num(tr.querySelector('[data-k=' + k + ']'));
      const q = g('q'), out = tr.querySelector('[data-k=qh]');
      if (!out) return;
      if (!(q > 0)) {
        out.value = '';
        tr.classList.remove('row-excluida', 'row-outlier');
        return;
      }
      let p = q * fatOk;
      const fatRow = g('fat');
      if (isFinite(fatRow) && fatRow > 0) p = q * fatRow;
      ['fo', 'fl', 'fa', 'fp', 'fc', 'ft'].forEach(k => { const f = g(k); if (isFinite(f)) p *= f; });
      out.value = p.toFixed(2);
      const excluded = ex.has(i);
      tr.classList.toggle('row-excluida', excluded);
      tr.classList.remove('row-outlier');
      rows.push({ i, tr, qh: p, excluded });
    });
    const used = rows.filter(r => !r.excluded);
    const n = used.length;
    S('st_n_uti', n, 0);
    S('st_n_excl', rows.filter(r => r.excluded).length, 0);
    if (!n) {
      ['st_media','st_s','st_cv','st_ic_min','st_ic_max','st_ca_min','st_ca_max','st_amp','st_grau','st_zcrit'].forEach(k => S(k, NaN));
      window.__homog = { rows, m: NaN, s: NaN, n: 0, zcrit: NaN, ampRaw: NaN };
      return;
    }
    const m = used.reduce((a, b) => a + b.qh, 0) / n;
    const s = n > 1 ? Math.sqrt(used.reduce((a, b) => a + (b.qh - m) ** 2, 0) / (n - 1)) : NaN;
    S('st_media', m); S('st_s', s); S('st_cv', isFinite(s) && m > 0 ? (s / m) * 100 : NaN);
    let icMin = NaN, icMax = NaN, ampRaw = NaN;
    if (n > 1) {
      const t = (n - 1) <= 30 ? T80[n - 2] : 1.282;
      const e = t * s / Math.sqrt(n);
      icMin = m - e; icMax = m + e;
      S('st_ic_min', icMin); S('st_ic_max', icMax);
      ampRaw = m > 0 ? ((icMax - icMin) / m) * 100 : NaN;
    } else {
      S('st_ic_min', NaN); S('st_ic_max', NaN);
    }
    S('st_ca_min', m * 0.85); S('st_ca_max', m * 1.15);
    S('st_amp', ampRaw, 1);
    const zcrit = n > 1 ? chauvenetZ(n) : NaN;
    S('st_zcrit', zcrit, 2);
    S('st_grau', NaN);
    if (F('st_grau')) F('st_grau').value = gradeFromAmp(ampRaw);
    if (n > 1 && s > 0) {
      used.forEach(r => {
        const z = (r.qh - m) / s;
        r.tr.dataset.z = z.toFixed(2);
        r.tr.classList.toggle('row-outlier', Math.abs(z) > zcrit);
      });
    }
    window.__homog = { rows, m, s, n, zcrit, ampRaw, icMin, icMax };
  }

  function detectChauvenet() {
    const h = window.__homog;
    if (!h || !(h.n > 1) || !(h.s > 0)) { alert('É necessário ter pelo menos 2 dados válidos com desvio-padrão maior que zero.'); return; }
    const existing = new Map();
    rowsOf('saneamento').forEach(tr => {
      const d = parseInt(tr.querySelector('[data-k=dado]')?.value || '', 10);
      if (d) existing.set(d, tr);
    });
    let added = 0;
    h.rows.forEach(r => {
      if (r.excluded || !(h.s > 0)) return;
      const z = (r.qh - h.m) / h.s;
      if (Math.abs(z) <= h.zcrit) return;
      let tr = existing.get(r.i);
      if (!tr) {
        tr = addRow('saneamento', true);
        if (!tr) return;
        tr.querySelector('[data-k=dado]').value = r.i;
        existing.set(r.i, tr);
      }
      tr.querySelector('[data-k=excluir]').checked = true;
      tr.querySelector('[data-k=criterio]').value = 'Chauvenet';
      tr.querySelector('[data-k=motivo]').value = '|z| = ' + z.toFixed(2) + ' > ' + h.zcrit.toFixed(2) + ' (n = ' + h.n + ')';
      added++;
    });
    renumber();
    tudo();
    alert(added ? added + ' dado(s) sinalizado(s) por Chauvenet. Revise as exclusões e as justificativas.' : 'Nenhum dado ultrapassou o critério de Chauvenet.');
  }

  function calcFactorGrade() {
    // item 2: n
    const nF = N('st_n_uti');
    if (F('f2') && F('f2').dataset.manual !== '1' && isFinite(nF) && nF > 0) {
      F('f2').value = String(nF >= 12 ? 3 : nF >= 5 ? 2 : nF >= 3 ? 1 : 0);
    }
    // item 4: factor product range
    const ex = excludedSet();
    const prods = [];
    rowsOf('homog').forEach((tr, idx) => {
      const q = num(tr.querySelector('[data-k=q]'));
      if (!(q > 0) || ex.has(idx + 1)) return;
      let p = 1;
      ['fo', 'fl', 'fa', 'fp', 'fc', 'ft'].forEach(k => { const v = num(tr.querySelector('[data-k=' + k + ']')); if (isFinite(v)) p *= v; });
      prods.push(p);
    });
    const min = prods.length ? Math.min(...prods) : NaN;
    const max = prods.length ? Math.max(...prods) : NaN;
    let sug = 0;
    if (prods.length) {
      if (min >= 0.8 && max <= 1.25) sug = 3;
      else if (min >= 0.5 && max <= 2) sug = 2;
      else if (min >= 0.4 && max <= 2.5) sug = 1;
    }
    if (F('f4') && F('f4').dataset.manual !== '1' && prods.length) F('f4').value = String(sug);
    window.__factor = { prods, min, max, sug };
    const f = [1, 2, 3, 4].map(i => parseInt((F('f' + i) || {}).value || '', 10));
    if (f.every(x => !isNaN(x))) {
      const pts = f.reduce((x, y) => x + y, 0), minF = Math.min(...f), m24 = Math.min(f[1], f[3]), others = [f[0], f[2]];
      let g = 'Sem enquadramento';
      if (pts >= 10 && m24 === 3 && Math.min(...others) >= 2) g = 'III';
      else if (pts >= 6 && m24 >= 2 && Math.min(...others) >= 1) g = 'II';
      else if (pts >= 4 && minF >= 1) g = 'I';
      if (F('f_grau')) F('f_grau').value = g;
      if (F('f_pts')) F('f_pts').value = String(pts);
    } else {
      if (F('f_grau')) F('f_grau').value = '';
      if (F('f_pts')) F('f_pts').value = '';
    }
  }

  function calcExtrap() {
    const rows = [];
    rowsOf('extrap').forEach(tr => {
      const g = k => num(tr.querySelector('[data-k=' + k + ']'));
      const subj = g('subj'), min = g('min'), max = g('max'), vSubj = g('v_subj'), vFront = g('v_front');
      const outDev = tr.querySelector('[data-k=desvio]'), outSit = tr.querySelector('[data-k=situacao]');
      let fora = false, medidaOk = false, desvio = NaN, sit = '';
      if (isFinite(subj) && isFinite(min) && isFinite(max)) {
        fora = subj < min || subj > max;
        medidaOk = !fora || (subj <= 2 * max && subj >= 0.5 * min);
        if (fora && isFinite(vSubj) && isFinite(vFront) && vFront !== 0) desvio = Math.abs(vSubj - vFront) / Math.abs(vFront) * 100;
        if (!fora) sit = 'Interpolação';
        else if (!medidaOk) sit = 'Extrapolação inválida (medida)';
        else if (!isFinite(desvio)) sit = 'Informar valores na fronteira';
        else if (desvio <= 15) sit = 'Admissível — Grau II';
        else if (desvio <= 20) sit = 'Admissível — Grau I';
        else sit = 'Não admissível';
      }
      if (outDev) outDev.value = isFinite(desvio) ? desvio.toFixed(1) : '';
      if (outSit) outSit.value = sit;
      rows.push({ subj, min, max, vSubj, vFront, fora, medidaOk, desvio, sit });
    });
    const foraRows = rows.filter(r => r.fora);
    let item = 3;
    if (foraRows.length) {
      const one = foraRows.length === 1;
      const allMed = foraRows.every(r => r.medidaOk);
      const devs = foraRows.map(r => r.desvio);
      if (!allMed) item = 0;
      else if (one && isFinite(devs[0]) && devs[0] <= 15) item = 2;
      else if (one && isFinite(devs[0]) && devs[0] <= 20) item = 1;
      else if (!one && devs.every(d => isFinite(d) && d <= 20)) item = 1;
      else item = 0;
    }
    const sel = F('rg_extrap_grau');
    if (sel && sel.dataset.manual !== '1') sel.value = String(item);
    window.__extrap = { item, foraCount: foraRows.length, rows };
  }

  function calcMicro() {
    const n = N('rg_n') || N('ig_n') || N('st_n_uti');
    let fails = 0;
    rowsOf('micro').forEach(tr => {
      const ni = num(tr.querySelector('[data-k=ni]'));
      const outMin = tr.querySelector('[data-k=min]'), outSit = tr.querySelector('[data-k=situacao]');
      let min = NaN;
      if (isFinite(n)) min = n <= 30 ? 3 : n <= 100 ? Math.ceil(0.10 * n) : 10;
      if (outMin) outMin.value = isFinite(min) ? String(min) : '';
      if (outSit) {
        if (!isFinite(ni) || !isFinite(min)) outSit.value = '';
        else { outSit.value = ni >= min ? 'OK' : 'Micronumerosidade'; if (ni < min) fails++; }
      }
    });
    window.__micro = { n, fails };
  }

  function calcRegressionGrade() {
    const n = N('rg_n') || N('ig_n') || N('st_n_uti');
    const k = N('k_vars');
    if (F('rg2') && F('rg2').dataset.manual !== '1' && isFinite(n) && n > 0 && isFinite(k)) {
      const q = k + 1;
      F('rg2').value = String(n >= 6 * q ? 3 : n >= 4 * q ? 2 : n >= 3 * q ? 1 : 0);
    }
    const pt = N('rg_p_t');
    if (F('rg5') && F('rg5').dataset.manual !== '1' && isFinite(pt)) F('rg5').value = String(pt <= 10 ? 3 : pt <= 20 ? 2 : pt <= 30 ? 1 : 0);
    const pf = N('rg_p_f');
    if (F('rg6') && F('rg6').dataset.manual !== '1' && isFinite(pf)) F('rg6').value = String(pf <= 1 ? 3 : pf <= 2 ? 2 : pf <= 5 ? 1 : 0);
    if (F('rg4') && F('rg4').dataset.manual !== '1' && F('rg_extrap_grau') && F('rg_extrap_grau').value !== '') F('rg4').value = F('rg_extrap_grau').value;
    const rg = [1, 2, 3, 4, 5, 6].map(i => parseInt((F('rg' + i) || {}).value || '', 10));
    if (rg.every(x => !isNaN(x))) {
      const pts = rg.reduce((a, b) => a + b, 0);
      const mand = [rg[1], rg[3], rg[4], rg[5]];
      const others = [rg[0], rg[2]];
      const prOk = ['pr1', 'pr2', 'pr3', 'pr4'].every(nm => F(nm) && F(nm).checked);
      let g = 'Sem enquadramento';
      if (pts >= 16 && mand.every(x => x === 3) && others.every(x => x >= 2) && prOk) g = 'III';
      else if (pts >= 10 && mand.every(x => x >= 2) && others.every(x => x >= 1)) g = 'II';
      else if (pts >= 6 && rg.every(x => x >= 1)) g = 'I';
      if (F('rg_grau')) F('rg_grau').value = g;
      if (F('rg_pts')) F('rg_pts').value = String(pts);
    } else {
      if (F('rg_grau')) F('rg_grau').value = '';
      if (F('rg_pts')) F('rg_pts').value = '';
    }
  }

  function rossCalc() {
    const vr = N('rh_vr'), age = N('rh_idade'), life = N('rh_vida');
    const state = parseFloat((F('rh_estado') || {}).value);
    const c = HEIDECKE[state];
    if (!isFinite(vr) || !isFinite(age) || !isFinite(life) || life <= 0 || c === undefined) return null;
    const x = age / life;
    const xc = clamp(x, 0, 1);
    const alpha = 0.5 * (xc + xc * xc);
    const kd = alpha + c * (1 - alpha);
    const dep = vr * (1 - kd);
    return { c, x, xc, alpha, kd, dep, clamped: x > 1 };
  }
  function calcRoss() {
    const r = rossCalc();
    if (!r) {
      ['rh_c','rh_x','rh_alpha','rh_kd','rh_dep'].forEach(k => { const e = F(k); if (e) e.value = ''; });
      window.__ross = null;
      return;
    }
    if (F('rh_c')) F('rh_c').value = r.c.toFixed(4);
    if (F('rh_x')) F('rh_x').value = (r.x * 100).toFixed(2) + ' %' + (r.clamped ? ' (limitado a 100%)' : '');
    if (F('rh_alpha')) F('rh_alpha').value = (r.alpha * 100).toFixed(2) + ' %';
    if (F('rh_kd')) F('rh_kd').value = (r.kd * 100).toFixed(2) + ' %';
    if (F('rh_dep')) F('rh_dep').value = fmtBRL(r.dep);
    window.__ross = r;
  }

  function calcAdm() {
    const trat = checkedVal('tratamento') || 'fatores';
    const q = N('c_q'), ar = N('c_a'), ben = N('c_b');
    const total = isFinite(q) && isFinite(ar) ? q * ar + (isFinite(ben) ? ben : 0) : NaN;
    S('c_total', total);

    let cen = NaN, icMin = NaN, icMax = NaN, caMin = NaN, caMax = NaN;
    if (trat === 'estatistico') {
      const cen0 = N('r_cen');
      const desc = clamp(isFinite(N('desc_oferta')) ? N('desc_oferta') : 0, 0, 15) / 100;
      if (isFinite(cen0)) {
        cen = cen0 * (1 - desc);
        icMin = N('r_inf') * (1 - desc);
        icMax = N('r_sup') * (1 - desc);
        caMin = cen0 * 0.85;
        caMax = cen0 * 1.15;
      }
    } else {
      const media = N('st_media');
      const ben2 = isFinite(ben) ? ben : 0;
      if (isFinite(media) && isFinite(ar)) {
        cen = media * ar + ben2;
        icMin = N('st_ic_min') * ar + ben2;
        icMax = N('st_ic_max') * ar + ben2;
        caMin = cen * 0.85;
        caMax = cen * 1.15;
      } else if (isFinite(total)) {
        cen = total;
        caMin = cen * 0.85;
        caMax = cen * 1.15;
      }
    }

    const admMin = Math.max(icMin, caMin);
    const admMax = Math.min(icMax, caMax);
    if (F('adm_cen')) F('adm_cen').value = fmtBRL(cen);
    if (F('adm_ic_min')) F('adm_ic_min').value = fmtBRL(icMin);
    if (F('adm_ic_max')) F('adm_ic_max').value = fmtBRL(icMax);
    if (F('adm_ca_min')) F('adm_ca_min').value = fmtBRL(caMin);
    if (F('adm_ca_max')) F('adm_ca_max').value = fmtBRL(caMax);
    if (F('adm_min')) F('adm_min').value = fmtBRL(admMin);
    if (F('adm_max')) F('adm_max').value = fmtBRL(admMax);

    const rnEl = F('res_num');
    if (rnEl && rnEl.dataset.manual !== '1' && isFinite(cen)) rnEl.value = cen.toFixed(2);
    const setAuto = (n, v, d = 2) => {
      const e = F(n); if (!e || e.dataset.manual === '1') return;
      e.value = isFinite(v) ? (+v).toFixed(d) : '';
    };
    setAuto('v_cen', cen);
    setAuto('v_min', admMin);
    setAuto('v_max', admMax);
    setAuto('v_unit', isFinite(cen) && isFinite(ar) && ar > 0 ? cen / ar : NaN);
    const va = F('v_adotado');
    if (va) va.value = (F('res_num') || {}).value || '';

    const adot = N('res_num');
    if (F('adm_ok')) {
      if (isFinite(adot) && isFinite(admMin) && isFinite(admMax)) {
        const inside = adot >= admMin - 0.01 && adot <= admMax + 0.01;
        F('adm_ok').value = inside ? 'Dentro do intervalo' : 'FORA do intervalo — revisar';
      } else F('adm_ok').value = '—';
    }

    // precision from the ORIGINAL 80% CI, never the field of arbitration
    const rAmpRaw = (() => {
      const inf = N('r_inf'), sup = N('r_sup'), c = N('r_cen');
      return isFinite(inf) && isFinite(sup) && isFinite(c) && c > 0 && sup >= inf ? ((sup - inf) / c) * 100 : NaN;
    })();
    S('r_amp', rAmpRaw, 1);
    const ampRaw = trat === 'estatistico' ? rAmpRaw : (window.__homog ? window.__homog.ampRaw : NaN);
    S('p_amp', ampRaw, 1);
    if (F('p_grau')) F('p_grau').value = gradeFromAmp(ampRaw);
    const pf = $('#p_fonte');
    if (pf) pf.textContent = isFinite(ampRaw) ? (trat === 'estatistico' ? '(IC 80% da regressão, original)' : '(IC 80% da média dos qh)') : '';

    const rn = N('res_num');
    const rf = $('#res_fmt');
    if (rf) rf.textContent = isFinite(rn) ? fmtNum(rn, 2) : '';
    window.__adm = { cen, icMin, icMax, caMin, caMax, admMin, admMax, ampRaw, trat };
  }

  const un = ['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  const dz = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  const ct = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
  function a999(n) {
    if (n === 100) return 'cem';
    const c = Math.floor(n / 100), r = n % 100, p = [];
    if (c) p.push(ct[c]);
    if (r) { if (r < 20) p.push(un[r]); else { const d = Math.floor(r / 10), u = r % 10; p.push(dz[d] + (u ? ' e ' + un[u] : '')); } }
    return p.join(' e ');
  }
  function milhar(n) {
    const parts = [];
    [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']].forEach(([b, s, p]) => {
      const q = Math.floor(n / b);
      if (q) { parts.push(b === 1e3 && q === 1 ? 'mil' : a999(q) + ' ' + (q === 1 ? s : p)); n %= b; }
    });
    if (n) parts.push(a999(n));
    return parts.join(' e ');
  }
  function extenso(v) {
    const t = Math.round(v * 100), r = Math.floor(t / 100), c = t % 100;
    if (!r && !c) return '';
    let o = '';
    if (r) {
      const last = r % 1000;
      const singular = r === 1 || (r >= 1e6 && r % 1e6 === 1) || (r >= 1e3 && last === 1);
      o = milhar(r) + (singular ? ' real' : (r >= 1e6 && r % 1e6 === 0 ? ' de reais' : ' reais'));
    }
    if (c) o += (r ? ' e ' : '') + milhar(c) + (c === 1 ? ' centavo' : ' centavos');
    return o;
  }

  function calcGerais() {
    const k = N('k_vars');
    [[3, 6], [2, 4], [1, 3]].forEach(([g, m]) => { const e = $('#kmin' + g); if (e) e.textContent = isFinite(k) ? 'n ≥ ' + m * (k + 1) : '—'; });
    calcAdm();
    const trat = checkedVal('tratamento') || 'fatores';
    const grade = trat === 'estatistico' ? (F('rg_grau') || {}).value : (F('f_grau') || {}).value;
    if (F('e_fund') && F('e_fund').dataset.manual !== '1') F('e_fund').value = grade || '';
    if (F('e_prec') && F('e_prec').dataset.manual !== '1') F('e_prec').value = (F('p_grau') || {}).value || '';
    const rn = N('res_num');
    const re = F('res_ext');
    if (re && re.dataset.manual !== '1') re.value = isFinite(rn) ? extenso(rn) : '';
    // print date spans
    [['data_emissao','data_emissao_fmt'],['data_vistoria','data_vistoria_fmt'],['vist_data','vist_data_fmt'],['enc_data','enc_data_fmt'],['data_ref_date','data_ref_fmt']].forEach(([a,b]) => {
      const src = F(a), dst = document.getElementById(b);
      if (src && dst) dst.textContent = src.value ? ' ' + fmtDate(src.value) : '';
    });
    renderConferencia();
    renderMemoria();
    if (typeof syncResumo === 'function') syncResumo();
  }

  function renderOlsDiag() {
    const box = document.getElementById('ols-diag'); if (!box) return;
    const ols = window.__ols;
    if (!ols || !ols.ok || !ols.diag) { box.innerHTML = ''; return; }
    const d = ols.diag;
    const badge = (ok, txt) => '<span class="badge ' + (ok ? 'ok' : 'warn') + '">' + esc(txt) + '</span>';
    const linhas = [];
    const swOk = isFinite(d.sw.p) ? d.sw.p >= 0.05 : (isFinite(d.jb.p) ? d.jb.p >= 0.05 : true);
    linhas.push('<tr><td>Normalidade dos resíduos</td><td>Shapiro-Wilk: ' + (isFinite(d.sw.W) ? 'W = ' + fmtNum(d.sw.W, 4) + ', p = ' + fmtNum(d.sw.p, 4) : '—') + ' · Jarque-Bera: ' + (isFinite(d.jb.stat) ? 'JB = ' + fmtNum(d.jb.stat, 3) + ', p = ' + fmtNum(d.jb.p, 4) : '—') + '</td><td>' + badge(swOk, swOk ? 'OK' : 'Atenção') + '</td></tr>');
    const bpOk = !isFinite(d.bp.p) || d.bp.p >= 0.05;
    linhas.push('<tr><td>Homocedasticidade</td><td>Breusch-Pagan: ' + (isFinite(d.bp.lm) ? 'LM = ' + fmtNum(d.bp.lm, 3) + ', gl = ' + d.bp.df + ', p = ' + fmtNum(d.bp.p, 4) : '—') + ' · White: ' + (isFinite(d.wh.lm) ? 'LM = ' + fmtNum(d.wh.lm, 3) + ', gl = ' + d.wh.df + ', p = ' + fmtNum(d.wh.p, 4) : '—') + '</td><td>' + badge(bpOk, bpOk ? 'OK' : 'Atenção') + '</td></tr>');
    const corrOk = !isFinite(d.maxCorr.r) || Math.abs(d.maxCorr.r) <= 0.8;
    const vifOk = !isFinite(d.vifMax) || d.vifMax <= 10;
    linhas.push('<tr><td>Multicolinearidade</td><td>VIF máx. = ' + (isFinite(d.vifMax) ? fmtNum(d.vifMax, 3) : '—') + (d.corr.length ? ' · |r| máx. = ' + fmtNum(Math.abs(d.maxCorr.r), 3) + ' (' + esc(d.maxCorr.a) + ' × ' + esc(d.maxCorr.b) + ')' : '') + '</td><td>' + badge(corrOk && vifOk, corrOk && vifOk ? 'OK' : 'Atenção') + '</td></tr>');
    const outOk = d.outliers.length === 0;
    linhas.push('<tr><td>Outliers (resíduo padronizado &gt; 2σ)</td><td>' + (outOk ? 'Nenhum' : d.outliers.length + ' ponto(s): linha(s) ' + d.outliers.map(o => o.i + ' (z = ' + fmtNum(o.z, 2) + ')').join(', ')) + '</td><td>' + badge(outOk, outOk ? 'OK' : d.outliers.length + ' outlier(s)') + '</td></tr>');
    linhas.push('<tr><td>Pontos influentes</td><td>Cook &gt; 1: ' + (d.cooks.length ? d.cooks.map(o => 'linha ' + o.i + ' (' + fmtNum(o.c, 2) + ')').join(', ') : 'nenhum') + ' · leverage &gt; 2p/n: ' + (d.levHigh.length ? d.levHigh.map(o => 'linha ' + o.i).join(', ') : 'nenhum') + '</td><td>' + badge(d.cooks.length === 0, d.cooks.length ? 'Atenção' : 'OK') + '</td></tr>');
    if (d.sinais.length) linhas.push('<tr><td>Sinais esperados dos coeficientes</td><td>' + d.sinais.map(s => esc(s.nome) + ': ' + (s.coef >= 0 ? '+' : '−') + ' (esperado ' + (s.esperado > 0 ? '+' : '−') + ')').join(' · ') + '</td><td>' + badge(d.sinaisRuins.length === 0, d.sinaisRuins.length ? 'Revisar: ' + d.sinaisRuins.map(s => s.nome).join(', ') : 'OK') + '</td></tr>');
    let corrTable = '';
    if (d.corr.length) {
      const names = ols.vars.map(v => v.name);
      const cell = (a, b) => { if (a === b) return '1,000'; const c = d.corr.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return c ? fmtNum(c.r, 3) : '—'; };
      corrTable = '<details class="noprint"><summary>Matriz de correlação entre variáveis</summary><div class="table-wrap"><table class="data-table"><thead><tr><th></th>' + names.map(n => '<th>' + esc(n) + '</th>').join('') + '</tr></thead><tbody>' + names.map(a => '<tr><th>' + esc(a) + '</th>' + names.map(b => '<td>' + cell(a, b) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></details>';
    }
    box.innerHTML = '<h5>Pressupostos estatísticos (OLS)</h5><div class="table-wrap"><table class="t tabela-mini ols-diag-table"><thead><tr><th>Pressuposto</th><th>Resultado</th><th>Situação</th></tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>' + corrTable;
  }

  // ===================== gráficos automáticos (SVG) =====================
  const svgF = v => (Math.round(v * 10) / 10).toString();
  function graficoQh() {
    const rows = (window.__homog && window.__homog.rows || []).filter(r => isFinite(r.qh) && r.qh > 0);
    if (!rows.length) return '';
    const W = 640, H = 250, mL = 58, mR = 16, mT = 14, mB = 36;
    const vals = rows.map(r => r.qh), max = Math.max(...vals) * 1.12, min = 0;
    const bw = (W - mL - mR) / rows.length;
    const y = v => mT + (H - mT - mB) * (1 - (v - min) / (max - min || 1));
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4, yy = y(v); s += '<line x1="' + mL + '" y1="' + svgF(yy) + '" x2="' + (W - mR) + '" y2="' + svgF(yy) + '" stroke="#e5e7eb"/><text x="' + (mL - 6) + '" y="' + svgF(yy + 4) + '" text-anchor="end" font-size="10" fill="#475467">' + svgF(v) + '</text>'; }
    rows.forEach((r, i) => {
      const x = mL + i * bw + bw * 0.18, w = bw * 0.64, yy = y(r.qh);
      s += '<rect x="' + svgF(x) + '" y="' + svgF(yy) + '" width="' + svgF(w) + '" height="' + svgF(y(0) - yy) + '" fill="' + (r.excluded ? '#cbd5e1' : '#0b6b5c') + '"><title>' + esc('Dado ' + r.i + ': R$ ' + fmtNum(r.qh, 2) + '/m²' + (r.excluded ? ' (excluído)' : '')) + '</title></rect>';
      s += '<text x="' + svgF(x + w / 2) + '" y="' + (H - mB + 16) + '" text-anchor="middle" font-size="10" fill="#475467">' + r.i + '</text>';
    });
    const mean = window.__homog.m;
    if (isFinite(mean)) { const ym = y(mean); s += '<line x1="' + mL + '" y1="' + svgF(ym) + '" x2="' + (W - mR) + '" y2="' + svgF(ym) + '" stroke="#b54708" stroke-dasharray="5 4"/><text x="' + (W - mR - 4) + '" y="' + svgF(ym - 5) + '" text-anchor="end" font-size="10" fill="#b54708">média ' + fmtNum(mean, 2) + '</text>'; }
    s += '<text x="' + (W / 2) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="10" fill="#475467">Comparável (nº do dado)</text>';
    s += '</svg>';
    return '<figure class="grafico"><figcaption>Figura 1 — Valores homogeneizados (qh) por comparável, em R$/m².</figcaption>' + s + '</figure>';
  }
  function graficoBoxplot() {
    const rows = (window.__homog && window.__homog.rows || []).filter(r => !r.excluded && isFinite(r.qh)).map(r => r.qh).sort((a, b) => a - b);
    if (rows.length < 2) return '';
    const q = p => { const pos = (rows.length - 1) * p, lo = Math.floor(pos), hi = Math.ceil(pos); return rows[lo] + (rows[hi] - rows[lo]) * (pos - lo); };
    const min = rows[0], q1 = q(0.25), med = q(0.5), q3 = q(0.75), max = rows[rows.length - 1];
    const W = 640, H = 150, mL = 58, mR = 16, cy = 58, h = 44;
    const lo = min - (max - min) * 0.08, hi = max + (max - min) * 0.08;
    const x = v => mL + (W - mL - mR) * ((v - lo) / (hi - lo || 1));
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    s += '<line x1="' + svgF(x(min)) + '" y1="' + cy + '" x2="' + svgF(x(q1)) + '" y2="' + cy + '" stroke="#0b6b5c"/><line x1="' + svgF(x(q3)) + '" y1="' + cy + '" x2="' + svgF(x(max)) + '" y2="' + cy + '" stroke="#0b6b5c"/>';
    s += '<line x1="' + svgF(x(min)) + '" y1="' + (cy - 14) + '" x2="' + svgF(x(min)) + '" y2="' + (cy + 14) + '" stroke="#0b6b5c"/><line x1="' + svgF(x(max)) + '" y1="' + (cy - 14) + '" x2="' + svgF(x(max)) + '" y2="' + (cy + 14) + '" stroke="#0b6b5c"/>';
    s += '<rect x="' + svgF(x(q1)) + '" y="' + (cy - h / 2) + '" width="' + svgF(Math.max(1, x(q3) - x(q1))) + '" height="' + h + '" fill="#d1fae5" stroke="#0b6b5c"/>';
    s += '<line x1="' + svgF(x(med)) + '" y1="' + (cy - h / 2) + '" x2="' + svgF(x(med)) + '" y2="' + (cy + h / 2) + '" stroke="#0b6b5c" stroke-width="2"/>';
    rows.forEach((v, i) => { s += '<circle cx="' + svgF(x(v)) + '" cy="' + svgF(cy + ((i % 3) - 1) * 10) + '" r="2.6" fill="#0b6b5c" opacity=".55"/>'; });
    [[min, 'mín'], [q1, 'Q1'], [med, 'mediana'], [q3, 'Q3'], [max, 'máx']].forEach(([v, lab]) => { s += '<text x="' + svgF(x(v)) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="10" fill="#475467">' + lab + '<tspan x="' + svgF(x(v)) + '" dy="12">' + fmtNum(v, 2) + '</tspan></text>'; });
    s += '</svg>';
    return '<figure class="grafico"><figcaption>Figura 2 — Distribuição dos valores homogeneizados (boxplot, R$/m²).</figcaption>' + s + '</figure>';
  }
  function graficoObsPrevisto(ols) {
    const model = ols.model, fit = ols.fit;
    const pts = fit.y.map((yv, i) => { const pred = model === 'linear' ? fit.fitted[i] : Math.exp(fit.fitted[i]); const obs = model === 'linear' ? yv : Math.exp(yv); return { pred, obs }; }).filter(p => isFinite(p.pred) && isFinite(p.obs));
    if (!pts.length) return '';
    const all = pts.flatMap(p => [p.pred, p.obs]);
    const min = Math.min(...all) * 0.96, max = Math.max(...all) * 1.04;
    const W = 640, H = 280, mL = 62, mR = 16, mT = 14, mB = 42;
    const x = v => mL + (W - mL - mR) * ((v - min) / (max - min || 1));
    const y = v => mT + (H - mT - mB) * (1 - (v - min) / (max - min || 1));
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4; s += '<line x1="' + mL + '" y1="' + svgF(y(v)) + '" x2="' + (W - mR) + '" y2="' + svgF(y(v)) + '" stroke="#e5e7eb"/><text x="' + (mL - 6) + '" y="' + svgF(y(v) + 4) + '" text-anchor="end" font-size="10" fill="#475467">' + fmtNum(v, 0) + '</text><text x="' + svgF(x(v)) + '" y="' + (H - mB + 16) + '" text-anchor="middle" font-size="10" fill="#475467">' + fmtNum(v, 0) + '</text>'; }
    s += '<line x1="' + svgF(x(min)) + '" y1="' + svgF(y(min)) + '" x2="' + svgF(x(max)) + '" y2="' + svgF(y(max)) + '" stroke="#98a2b3" stroke-dasharray="5 4"/>';
    pts.forEach((p, i) => { s += '<circle cx="' + svgF(x(p.pred)) + '" cy="' + svgF(y(p.obs)) + '" r="4" fill="#0b6b5c" opacity=".8"><title>' + esc('Dado ' + (i + 1) + ': previsto ' + fmtBRL(p.pred) + ', observado ' + fmtBRL(p.obs)) + '</title></circle>'; });
    s += '<text x="' + (W / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="#475467">Previsto (R$/m²)</text>';
    s += '<text x="14" y="' + (H / 2) + '" text-anchor="middle" font-size="10" fill="#475467" transform="rotate(-90 14 ' + (H / 2) + ')">Observado (R$/m²)</text>';
    s += '</svg>';
    return '<figure class="grafico"><figcaption>Figura 1 — Observado × Previsto pelo modelo (R$/m²), com a reta de 45°.</figcaption>' + s + '</figure>';
  }
  function graficoResiduos(ols) {
    const z = ols.diag.stdRes.filter(isFinite);
    if (!z.length) return '';
    const W = 640, H = 230, mL = 52, mR = 16, mT = 14, mB = 34;
    const mz = Math.max(2.6, Math.max(...z.map(Math.abs)) * 1.15);
    const bw = (W - mL - mR) / z.length;
    const y = v => mT + (H - mT - mB) * (0.5 - v / (2 * mz));
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    [2, -2].forEach(v => { s += '<line x1="' + mL + '" y1="' + svgF(y(v)) + '" x2="' + (W - mR) + '" y2="' + svgF(y(v)) + '" stroke="#f79009" stroke-dasharray="5 4"/><text x="' + (W - mR - 2) + '" y="' + svgF(y(v) - 3) + '" text-anchor="end" font-size="10" fill="#b54708">' + (v > 0 ? '+2σ' : '−2σ') + '</text>'; });
    s += '<line x1="' + mL + '" y1="' + svgF(y(0)) + '" x2="' + (W - mR) + '" y2="' + svgF(y(0)) + '" stroke="#475467"/>';
    z.forEach((v, i) => {
      const x = mL + i * bw + bw * 0.2, w = bw * 0.6, y0 = y(0), yv = y(v);
      s += '<rect x="' + svgF(x) + '" y="' + svgF(Math.min(y0, yv)) + '" width="' + svgF(w) + '" height="' + svgF(Math.max(1, Math.abs(yv - y0))) + '" fill="' + (Math.abs(v) > 2 ? '#b42318' : '#0b6b5c') + '"><title>' + esc('Dado ' + (i + 1) + ': z = ' + fmtNum(v, 2)) + '</title></rect>';
      s += '<text x="' + svgF(x + w / 2) + '" y="' + (H - mB + 16) + '" text-anchor="middle" font-size="10" fill="#475467">' + (i + 1) + '</text>';
    });
    s += '</svg>';
    return '<figure class="grafico"><figcaption>Figura 2 — Resíduos padronizados por observação (linhas tracejadas em ±2σ).</figcaption>' + s + '</figure>';
  }
  function renderGraficos() {
    const box = document.getElementById('graficos-laudo'); if (!box) return;
    const trat = checkedVal('tratamento') || 'fatores';
    let html = '';
    if (trat === 'estatistico') {
      if (window.__ols && window.__ols.ok && window.__ols.fit) {
        html += graficoObsPrevisto(window.__ols);
        html += graficoResiduos(window.__ols);
      }
    } else {
      html += graficoQh();
      html += graficoBoxplot();
    }
    box.innerHTML = html;
  }

  function faltasSubirGrau(trat) {
    const gnum = g => g === 'III' ? 3 : g === 'II' ? 2 : g === 'I' ? 1 : 0;
    const gname = n => n === 3 ? 'III' : n === 2 ? 'II' : n === 1 ? 'I' : '—';
    const itens = [];
    const pa = N('p_amp');
    const precReq = { 3: 30, 2: 40, 1: 50 };
    if (trat === 'fatores') {
      const cur = gnum(valOf('f_grau'));
      if (cur >= 3) return { titulo: 'Grau de fundamentação III (máximo) já atingido.', itens: [] };
      const alvo = cur === 2 ? 3 : cur === 1 ? 2 : 1;
      const pts = parseInt(valOf('f_pts') || '0', 10) || 0;
      const ptsReq = { 3: 10, 2: 6, 1: 4 };
      if (pts < ptsReq[alvo]) itens.push('Pontuação: ' + pts + ' de ' + ptsReq[alvo] + ' pontos necessários para o grau ' + gname(alvo));
      const f = [1, 2, 3, 4].map(i => parseInt((F('f' + i) || {}).value || '0', 10) || 0);
      const f2min = alvo === 3 ? 3 : alvo === 2 ? 2 : 1;
      if (f[1] < f2min) itens.push('Item 2 (n): grau ' + gname(f[1]) + ' → precisa grau ' + gname(f2min) + ' (n ≥ ' + (alvo === 3 ? 12 : alvo === 2 ? 5 : 3) + '; n atual = ' + (isFinite(N('st_n_uti')) ? N('st_n_uti') : '—') + ')');
      const f4min = alvo === 3 ? 3 : alvo === 2 ? 2 : 1;
      if (f[3] < f4min) itens.push('Item 4 (fatores): grau ' + gname(f[3]) + ' → precisa grau ' + gname(f4min) + ' (' + (alvo === 3 ? 'entre 0,80 e 1,25' : alvo === 2 ? 'entre 0,50 e 2,00' : 'entre 0,40 e 2,50') + '; atual ' + (window.__factor && isFinite(window.__factor.min) ? fmtNum(window.__factor.min, 2) + ' a ' + fmtNum(window.__factor.max, 2) : '—') + ')');
      [0, 2].forEach(i => { const min = alvo === 3 ? 2 : 1; if (f[i] < min) itens.push('Item ' + (i + 1) + ' (subjetivo): grau ' + gname(f[i]) + ' → precisa grau ' + gname(min)); });
      if (isFinite(pa) && pa > precReq[alvo]) itens.push('Amplitude do IC 80%: ' + fmtNum(pa, 1) + '% → precisa ≤ ' + precReq[alvo] + '% para precisão ' + gname(alvo));
      return { titulo: 'Grau atual: ' + gname(cur) + ' → próximo: ' + gname(alvo) + '.', itens };
    }
    if (trat === 'estatistico') {
      const cur = gnum(valOf('rg_grau'));
      if (cur >= 3) return { titulo: 'Grau de fundamentação III (máximo) já atingido.', itens: [] };
      const alvo = cur === 2 ? 3 : cur === 1 ? 2 : 1;
      const pts = parseInt(valOf('rg_pts') || '0', 10) || 0;
      const ptsReq = { 3: 16, 2: 10, 1: 6 };
      if (pts < ptsReq[alvo]) itens.push('Pontuação: ' + pts + ' de ' + ptsReq[alvo] + ' pontos necessários para o grau ' + gname(alvo));
      const rg = [1, 2, 3, 4, 5, 6].map(i => parseInt((F('rg' + i) || {}).value || '0', 10) || 0);
      const nomes = ['1. Caracterização do avaliando', '2. Quantidade de dados (n)', '3. Identificação dos dados', '4. Extrapolação', '5. Significância dos regressores (t)', '6. Significância do modelo (F)'];
      const minMand = alvo === 3 ? 3 : alvo === 2 ? 2 : 1;
      [1, 3, 4, 5].forEach(i => { if (rg[i] < minMand) itens.push('Item ' + nomes[i] + ': grau ' + gname(rg[i]) + ' → precisa grau ' + gname(minMand)); });
      const minOut = alvo === 3 ? 2 : 1;
      [0, 2].forEach(i => { if (rg[i] < minOut) itens.push('Item ' + nomes[i] + ': grau ' + gname(rg[i]) + ' → precisa grau ' + gname(minOut)); });
      const n = N('rg_n') || N('st_n_uti'), k = N('k_vars');
      if (isFinite(n) && isFinite(k)) {
        const q = k + 1, minN = alvo === 3 ? 6 * q : alvo === 2 ? 4 * q : 3 * q;
        if (n < minN) itens.push('Item 2 (n): n = ' + n + ' com k = ' + k + ' → precisa n ≥ ' + minN + ' para o grau ' + gname(alvo));
      }
      if (alvo === 3) ['pr1', 'pr2', 'pr3', 'pr4'].forEach((nm, i) => { if (!(F(nm) && F(nm).checked)) itens.push('Pré-requisito 9.2.1.1 item ' + (i + 1) + ' não marcado'); });
      if (isFinite(pa) && pa > precReq[alvo]) itens.push('Amplitude do IC 80%: ' + fmtNum(pa, 1) + '% → precisa ≤ ' + precReq[alvo] + '% para precisão ' + gname(alvo));
      return { titulo: 'Grau atual: ' + gname(cur) + ' → próximo: ' + gname(alvo) + '.', itens };
    }
    return { titulo: 'Escolha o tratamento (fatores ou regressão) para ver o que falta para subir de grau.', itens: [] };
  }

  function renderConferencia() {
    const el = $('#conferencia'); if (!el) return;
    const err = [], warn = [], ok = [];
    const val = n => { const e = F(n); return e ? String(e.value || '').trim() : ''; };
    const req = (n, label) => { if (!val(n)) err.push(label); };
    req('num_laudo', 'Número/referência do laudo');
    req('solicitante', 'Solicitante');
    req('end', 'Endereço do imóvel');
    if (!val('data_base') && !val('data_ref_date')) err.push('Data de referência (data-base)');
    req('data_vistoria', 'Data da vistoria');
    req('data_emissao', 'Data de emissão');
    req('c_a', 'Área considerada');
    req('c_q', 'Valor unitário adotado');
    req('res_num', 'Valor final');
    const trat = checkedVal('tratamento') || '';
    if (!trat) err.push('Tratamento adotado (fatores ou regressão)');
    const grauSel = trat === 'estatistico' ? val('rg_grau') : val('f_grau');
    if (!grauSel) err.push('Grau de fundamentação não calculado');
    if (grauSel === 'Sem enquadramento') err.push('Grau de fundamentação sem enquadramento');
    if (!val('p_grau')) err.push('Grau de precisão não calculado');
    if (val('p_grau') === 'Sem enquadramento') err.push('Grau de precisão sem enquadramento');
    if (!val('documentos')) warn.push('Documentação utilizada não informada');
    if (!val('ass_art')) warn.push('ART/RRT não informada');
    if (!val('ass_cpf')) warn.push('CPF do responsável técnico não informado');
    const cibVal = val('cib');
    if (!cibVal) warn.push('CIB do imóvel não informado (Cadastro Imobiliário Brasileiro — Sinter/RFB)');
    else if (!/^[A-Za-z0-9]{7}-[A-Za-z0-9]$/.test(cibVal)) warn.push('CIB fora do formato AAAAAAA-D: ' + cibVal);

    const n = N('st_n_uti');
    if (isFinite(n) && n < 3) err.push('Amostra insuficiente: n = ' + n + ' (mínimo 3 no grau I)');
    if (window.__homog && window.__homog.s === 0) warn.push('Desvio-padrão zero: verificar a variabilidade da amostra');

    if (trat === 'fatores') {
      const f2 = parseInt((F('f2') || {}).value || '', 10);
      if (f2 === 3 && n < 12) err.push('Item 2: grau III exige n ≥ 12 (n atual = ' + n + ')');
      if (f2 === 2 && n < 5) err.push('Item 2: grau II exige n ≥ 5 (n atual = ' + n + ')');
      if (f2 === 1 && n < 3) err.push('Item 2: grau I exige n ≥ 3 (n atual = ' + n + ')');
      const f4 = parseInt((F('f4') || {}).value || '', 10);
      const fx = window.__factor;
      if (fx) {
        if (fx.min < 0.4 || fx.max > 2.5) err.push('Fator(es) fora do intervalo admissível mínimo (0,40 a 2,50): ' + fmtNum(fx.min, 2) + ' a ' + fmtNum(fx.max, 2));
        else if (f4 === 3 && (fx.min < 0.8 || fx.max > 1.25)) err.push('Item 4: grau III exige fatores entre 0,80 e 1,25 (atual ' + fmtNum(fx.min, 2) + ' a ' + fmtNum(fx.max, 2) + ')');
        else if (f4 === 2 && (fx.min < 0.5 || fx.max > 2)) err.push('Item 4: grau II exige fatores entre 0,50 e 2,00 (atual ' + fmtNum(fx.min, 2) + ' a ' + fmtNum(fx.max, 2) + ')');
      }
      const media = N('st_media'), qAdot = N('c_q');
      if (isFinite(media) && isFinite(qAdot) && media > 0) {
        const dif = Math.abs(qAdot - media) / media * 100;
        if (dif > 15) err.push('Valor unitário adotado difere da média em ' + fmtNum(dif, 1) + '% (campo de arbítrio ±15%)');
      }
    }

    if (trat === 'estatistico') {
      if (!val('rg_grau')) err.push('Grau de fundamentação da regressão não calculado');
      if (val('rg_grau') === 'III') {
        const prOk = ['pr1', 'pr2', 'pr3', 'pr4'].every(nm => F(nm) && F(nm).checked);
        if (!prOk) err.push('Grau III exige os 4 pré-requisitos do item 9.2.1.1');
      }
      if (!val('rg_p_t') || !val('rg_p_f')) warn.push('Informe os p-valores dos regressores e do teste F para o enquadramento');
      if (window.__extrap && window.__extrap.foraCount > 0) {
        const rg4 = parseInt((F('rg4') || {}).value || '', 10);
        if (rg4 === 3) err.push('Extrapolação presente: o item 4 não pode ser grau III');
        window.__extrap.rows.filter(r => r.fora).forEach(r => {
          if (r.sit === 'Não admissível' || r.sit === 'Extrapolação inválida (medida)' || r.sit === 'Informar valores na fronteira') warn.push('Extrapolação: ' + (r.sit || 'verificar') + ' (variável com valor ' + fmtNum(r.subj, 2) + ')');
        });
      }
      if (window.__micro && window.__micro.fails > 0) warn.push('Micronumerosidade em ' + window.__micro.fails + ' categoria(s)');
      const ols = window.__ols;
      if (ols && ols.diag) {
        const d = ols.diag;
        if (isFinite(d.sw.p) && d.sw.p < 0.05) warn.push('Normalidade dos resíduos rejeitada (Shapiro-Wilk p = ' + fmtNum(d.sw.p, 3) + ')');
        else if (isFinite(d.jb.p) && d.jb.p < 0.05) warn.push('Normalidade dos resíduos rejeitada (Jarque-Bera p = ' + fmtNum(d.jb.p, 3) + ')');
        if (isFinite(d.bp.p) && d.bp.p < 0.05) warn.push('Heterocedasticidade indicada (Breusch-Pagan p = ' + fmtNum(d.bp.p, 3) + ')');
        if (isFinite(d.maxCorr.r) && Math.abs(d.maxCorr.r) > 0.8) warn.push('Correlação alta entre ' + d.maxCorr.a + ' e ' + d.maxCorr.b + ' (r = ' + fmtNum(d.maxCorr.r, 3) + ')');
        if (d.outliers.length) warn.push(d.outliers.length + ' resíduo(s) padronizado(s) > 2σ (linha(s) ' + d.outliers.map(o => o.i).join(', ') + ')');
        if (d.sinaisRuins.length) warn.push('Sinal do coeficiente difere do esperado: ' + d.sinaisRuins.map(s => s.nome + ' (' + (s.esperado > 0 ? '+' : '−') + ')').join(', '));
      }
    }

    const pa = N('p_amp');
    if (!isFinite(pa)) warn.push('Amplitude de precisão não calculada');
    else if (pa < 0) err.push('Amplitude de precisão negativa: verifique os limites do IC');
    else if (pa > 50) err.push('Amplitude de precisão acima de 50%: sem enquadramento');
    if (window.__adm && isFinite(window.__adm.admMin) && isFinite(window.__adm.admMax)) {
      const adot = N('res_num');
      if (isFinite(adot) && (adot < window.__adm.admMin - 0.01 || adot > window.__adm.admMax + 0.01)) err.push('Valor final fora do intervalo admissível (' + fmtBRL(window.__adm.admMin) + ' a ' + fmtBRL(window.__adm.admMax) + ')');
    } else warn.push('Intervalo admissível não calculado (verifique IC, área e valor central)');

    const total = N('c_total'), adot = N('res_num');
    if (isFinite(total) && isFinite(adot) && adot > 0 && Math.abs(total - adot) / adot > 0.01) warn.push('Valor final difere do valor total calculado em mais de 1%');
    if (isFinite(N('v_min')) && isFinite(N('v_cen')) && isFinite(N('v_max')) && !(N('v_min') <= N('v_cen') && N('v_cen') <= N('v_max'))) err.push('Ordem inválida: mínimo ≤ central ≤ máximo');

    if (val('data_vistoria') && val('data_emissao') && val('data_emissao') < val('data_vistoria')) warn.push('Data de emissão anterior à data da vistoria');
    const fd = N('fat_data');
    const temFatLinha = rowsOf('homog').some(tr => { const f = num(tr.querySelector('[data-k=fat]')); return isFinite(f) && Math.abs(f - 1) > 1e-9; });
    if (((isFinite(fd) && Math.abs(fd - 1) > 1e-9) || temFatLinha) && !val('indice')) warn.push('Fator de atualização diferente de 1 sem índice informado');
    const desc = N('desc_oferta');
    if (isFinite(desc) && (desc < 0 || desc > 15)) err.push('Desconto de oferta fora de 0 a 15%');

    const base = (F('base_vu') || {}).value;
    if (effectiveBase() === 'auto' && N('area_terreno_num') > 0 && N('area_constr_num') > 0) warn.push('Base automática do VU usa o terreno; se o imóvel é construído, selecione "área construída"');
    if (N('area_constr_num') > N('area_terreno_num') && N('area_terreno_num') > 0) warn.push('Área construída maior que a do terreno: conferir (pode ser unidade autônoma)');

    // sample dates vs reference
    const ref = val('data_ref_date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(ref) && (!isFinite(fd) || Math.abs(fd - 1) < 1e-9)) {
      const refDate = new Date(ref + 'T12:00:00');
      const homogRows = rowsOf('homog');
      rowsOf('amostra').forEach((tr, i) => {
        const d = tr.querySelector('[data-k=data]')?.value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return;
        const fatLinha = num((homogRows[i] || { querySelector: () => null }).querySelector('[data-k=fat]'));
        if (isFinite(fatLinha) && Math.abs(fatLinha - 1) > 1e-9) return;
        const dt = new Date(d + 'T12:00:00');
        const months = (refDate - dt) / (1000 * 60 * 60 * 24 * 30.44);
        if (months > 12) warn.push('Comparável com data ' + fmtDate(d) + ' há mais de 12 meses da data de referência, sem fator de atualização');
      });
    }

    if (!err.length) ok.push('Nenhum impedimento normativo identificado');
    let html = '<h4>Conferência do laudo</h4>';
    if (err.length) html += '<p><span class="badge err">' + err.length + ' impedimento(s)</span></p><ul>' + err.map(x => '<li class="e">' + esc(x) + '</li>').join('') + '</ul>';
    if (warn.length) html += '<p><span class="badge warn">' + warn.length + ' alerta(s)</span></p><ul>' + warn.map(x => '<li class="w">' + esc(x) + '</li>').join('') + '</ul>';
    if (ok.length) html += '<p><span class="badge ok">OK</span> ' + esc(ok.join(' · ')) + '</p>';
    const faltas = faltasSubirGrau(trat);
    html += '<h4>Para subir de grau</h4><p class="ajuda">' + esc(faltas.titulo) + '</p>' +
      (faltas.itens.length ? '<ul>' + faltas.itens.map(x => '<li class="w">' + esc(x) + '</li>').join('') + '</ul>' : '<p><span class="badge ok">Requisitos objetivos atendidos</span></p>');
    el.innerHTML = html;
  }

  function renderMemoria() {
    const el = $('#memoria-print'); if (!el) return;
    const h = window.__homog || {}, a = window.__adm || {}, f = window.__factor || {}, x = window.__extrap || {}, mi = window.__micro || {}, r = window.__ross;
    const trat = checkedVal('tratamento') === 'estatistico' ? 'Regressão linear' : 'Tratamento por fatores';
    const lines = [];
    const row = (k, v) => lines.push('<tr><td>' + esc(k) + '</td><td>' + esc(v) + '</td></tr>');
    row('Data de referência', (F('data_ref_date') || {}).value ? fmtDate(F('data_ref_date').value) : valOf('data_base'));
    if (valOf('indice')) row('Índice de atualização', valOf('indice') + (valOf('indice_fonte') ? ' — ' + valOf('indice_fonte') : ''));
    const fats = rowsOf('homog').map(tr => num(tr.querySelector('[data-k=fat]'))).filter((f, i) => f > 0 && Math.abs(f - 1) > 1e-9);
    if (fats.length) row('Fatores de atualização por comparável', fats.map(f => fmtNum(f, 4)).join('; '));
    row('Tratamento', trat);
    row('Dados coletados / utilizados / excluídos', (valOf('st_n_col') || '—') + ' / ' + (isFinite(h.n) ? h.n : '—') + ' / ' + (valOf('st_n_excl') || '—'));
    if (trat === 'Tratamento por fatores') {
      row('Média dos qh (R$/m²)', fmtNum(h.m, 2));
      row('Desvio-padrão (R$/m²)', fmtNum(h.s, 2));
      row('IC 80% (R$/m²)', fmtNum(h.icMin, 2) + ' a ' + fmtNum(h.icMax, 2));
      row('Campo de arbítrio (R$/m²)', fmtNum(h.m * 0.85, 2) + ' a ' + fmtNum(h.m * 1.15, 2));
      if (isFinite(f.min)) row('Produto dos fatores (mín. a máx.)', fmtNum(f.min, 2) + ' a ' + fmtNum(f.max, 2));
    }
    row('Valor central calculado', fmtBRL(a.cen));
    row('IC 80% do valor', fmtBRL(a.icMin) + ' a ' + fmtBRL(a.icMax));
    row('Campo de arbítrio do valor', fmtBRL(a.caMin) + ' a ' + fmtBRL(a.caMax));
    row('Intervalo admissível (interseção)', fmtBRL(a.admMin) + ' a ' + fmtBRL(a.admMax));
    row('Amplitude de precisão (IC original)', isFinite(a.ampRaw) ? fmtNum(a.ampRaw, 1) + '%' : '—');
    row('Valor adotado', fmtBRL(N('res_num')));
    row('Grau de fundamentação / precisão', (valOf('e_fund') || '—') + ' / ' + (valOf('e_prec') || '—'));
    if (trat === 'Regressão linear') {
      row('n / k', (valOf('rg_n') || '—') + ' / ' + (valOf('k_vars') || '—'));
      row('Pior p-valor t / p-valor F', (valOf('rg_p_t') || '—') + '% / ' + (valOf('rg_p_f') || '—') + '%');
      row('Extrapolação', x.foraCount ? x.foraCount + ' variável(is) — item ' + x.item : 'Não');
      row('Micronumerosidade', mi.fails ? mi.fails + ' categoria(s)' : 'Não identificada');
      const ols = window.__ols;
      if (ols && ols.diag) {
        const d = ols.diag;
        row('Shapiro-Wilk (normalidade dos resíduos)', isFinite(d.sw.W) ? 'W = ' + fmtNum(d.sw.W, 4) + '; p = ' + fmtNum(d.sw.p, 4) : '—');
        row('Jarque-Bera (normalidade)', isFinite(d.jb.stat) ? 'JB = ' + fmtNum(d.jb.stat, 3) + '; p = ' + fmtNum(d.jb.p, 4) : '—');
        row('Breusch-Pagan (homocedasticidade)', isFinite(d.bp.lm) ? 'LM = ' + fmtNum(d.bp.lm, 3) + '; gl = ' + d.bp.df + '; p = ' + fmtNum(d.bp.p, 4) : '—');
        row('White (homocedasticidade)', isFinite(d.wh.lm) ? 'LM = ' + fmtNum(d.wh.lm, 3) + '; gl = ' + d.wh.df + '; p = ' + fmtNum(d.wh.p, 4) : '—');
        row('Multicolinearidade', 'VIF máx. = ' + (isFinite(d.vifMax) ? fmtNum(d.vifMax, 3) : '—') + (d.corr.length ? '; |r| máx. = ' + fmtNum(Math.abs(d.maxCorr.r), 3) + ' (' + d.maxCorr.a + ' × ' + d.maxCorr.b + ')' : ''));
        row('Resíduos padronizados > 2σ', d.outliers.length ? d.outliers.length + ' (linha(s) ' + d.outliers.map(o => o.i).join(', ') + ')' : 'Nenhum');
        row('Pontos influentes (Cook > 1 / leverage alta)', d.cooks.length + ' / ' + d.levHigh.length);
      }
    }
    if (r) {
      row('Ross-Heidecke (x / α / Kd)', fmtNum(r.x * 100, 2) + '% / ' + fmtNum(r.alpha * 100, 2) + '% / ' + fmtNum(r.kd * 100, 2) + '%');
      row('Valor depreciado da edificação', fmtBRL(r.dep));
    }
    el.innerHTML = '<h3>Memória de cálculo</h3><table class="t"><tbody>' + lines.join('') + '</tbody></table><p class="ajuda">Resumo gerado automaticamente. A memória completa inclui as tabelas 7.2, 7.3 e 7.4.</p>';
    renderGraficos();
  }
  function valOf(n) { const e = F(n); return e ? String(e.value || '').trim() : ''; }

  function tudo() {
    calcAmostra();
    calcHomog();
    calcExtrap();
    calcMicro();
    calcFactorGrade();
    calcRegressionGrade();
    calcRoss();
    calcGerais();
  }

  // ===================== shell / layout =====================
  function setServerStatus(online) {
    const el = document.getElementById('side-server');
    if (!el) return;
    el.textContent = online ? (Server.cloud ? 'Nuvem conectada' : 'Servidor conectado') : (Server.cloud ? 'Nuvem — entre para sincronizar' : 'Modo local');
    el.classList.toggle('on', !!online);
  }
  function syncResumo() {
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    const adm = window.__adm || {};
    const res = N('res_num');
    set('sum-res', isFinite(res) ? fmtBRL(res) : '—');
    set('sum-cen', fmtBRL(adm.cen));
    set('sum-prec', (F('p_grau') || {}).value || '—');
    set('sum-fund', (F('e_fund') || {}).value || '—');
    const errs = document.querySelectorAll('#conferencia .e').length;
    const warns = document.querySelectorAll('#conferencia .w').length;
    set('sum-conf', errs ? errs + ' pend.' : warns ? warns + ' alerta' : 'OK');
    const ce = document.getElementById('sum-conf');
    if (ce) ce.style.color = errs ? '#b42318' : warns ? '#b54708' : '#0b6b5c';
    const st = (document.querySelector('#status') || {}).value === 'final' ? 'Final' : 'Rascunho';
    set('sum-status', st);
    set('hero-status', st);
    const n = N('st_n_uti');
    set('sum-n', isFinite(n) ? String(n) : '—');
  }
  function buildShell() {
    document.body.classList.add('eng');
    document.documentElement.style.scrollBehavior = 'smooth';
    const form = $('#laudo');
    const barra = $('.barra'), aviso = $('#aviso'), folha = $('.folha');
    if (!form || !barra || !folha || $('.app')) return;
    const app = document.createElement('div'); app.className = 'app';
    const sidebar = document.createElement('aside'); sidebar.className = 'sidebar';
    const BR = Object.assign({ nome: 'Kathleen Goulart', subtitulo: 'Engenharia de Avaliações', logo: 'logo.png' }, CFG.marca || {});
    const ico = {
      dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
      laudos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg>',
      form: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
      obras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
      clientes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6"/></svg>',
      imoveis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
      docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h5"/><path d="M10 12h5M10 16h5"/></svg>',
      vistorias: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 13l2 2 4-4"/></svg>',
      fin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v.01M18 14v.01"/></svg>',
      metodos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l4-4 3 2 4-5"/></svg>',
      comp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8 11h6M11 8v6"/></svg>',
      config: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h.1a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v.1a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
      sol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
      users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M16 11a3 3 0 100-6"/><path d="M17 20c0-2 1-3 3-3.5"/></svg>'
    };
    sidebar.innerHTML = `
      <div class="brand">
        <div class="mark"><img src="${esc(BR.logo || 'logo.png')}" alt="${esc(BR.nome || '')}"></div>
        <div><div class="name">${esc(BR.nome || '')}</div><div class="sub">${esc(BR.subtitulo || '')}</div></div>
      </div>
      <select class="nav-mobile" id="nav-mobile" aria-label="Ir para">
        <option value="">Ir para…</option>
        <optgroup label="Plataforma">
          <option value="view:dashboard">Dashboard</option>
          <option value="view:laudos">Laudos</option>
          <option value="view:metodos">Avaliações (métodos e pareceres)</option>
          <option value="view:referenciais">Banco de comparáveis</option>
          <option value="view:obras">Obras</option>
          <option value="view:vistorias">Vistorias</option>
          <option value="view:clientes">Clientes</option>
          <option value="view:imoveis">Imóveis</option>
          <option value="view:documentos">Documentos</option>
          <option value="view:financeiro">Financeiro</option>
        </optgroup>
        <optgroup label="Laudo">
          <option value="view:form">Formulário do laudo</option>
          <option value="view:solicitacoes">Solicitações online</option>
          <option value="view:usuarios">Usuários</option>
        </optgroup>
        <optgroup label="Sistema">
          <option value="view:config">Configurações</option>
        </optgroup>
        <optgroup label="Seções do laudo">
          <option value="sec-1">1. Identificação</option><option value="sec-2">2. Imóvel</option><option value="sec-3">3. Vistoria</option><option value="sec-4">4. Região</option><option value="sec-5">5. Mercado</option><option value="sec-6">6. Metodologia</option><option value="sec-7">7. Tratamento</option><option value="sec-8">8. Graus</option><option value="sec-9">9. Resultado</option><option value="sec-10">10. Encerramento</option><option value="sec-11">Anexo A</option>
        </optgroup>
      </select>
      <nav class="nav" id="nav-principal">
        <div class="nav-group">Plataforma</div>
        <a href="#" class="module-link" data-view="dashboard">${ico.dash}<span>Dashboard</span></a>
        <a href="#" class="module-link" data-view="laudos">${ico.laudos}<span>Laudos</span></a>
        <a href="#" class="module-link" data-view="metodos">${ico.metodos}<span>Avaliações</span></a>
        <a href="#" class="module-link" data-view="referenciais">${ico.comp}<span>Comparáveis</span></a>
        <a href="#" class="module-link" data-view="obras">${ico.obras}<span>Obras</span></a>
        <a href="#" class="module-link" data-view="vistorias">${ico.vistorias}<span>Vistorias</span></a>
        <a href="#" class="module-link" data-view="clientes">${ico.clientes}<span>Clientes</span></a>
        <a href="#" class="module-link" data-view="imoveis">${ico.imoveis}<span>Imóveis</span></a>
        <a href="#" class="module-link" data-view="documentos">${ico.docs}<span>Documentos</span></a>
        <a href="#" class="module-link" data-view="financeiro">${ico.fin}<span>Financeiro</span></a>
        <div class="nav-group">Laudo</div>
        <a href="#" class="module-link active" data-view="form">${ico.form}<span>Formulário</span></a>
        <div class="nav-group nav-group-sections">Seções do laudo</div>
        <div class="nav-sections" id="nav-secoes">
          <a href="#sec-1">1. Identificação</a>
          <a href="#sec-2">2. Imóvel</a>
          <a href="#sec-3">3. Vistoria</a>
          <a href="#sec-4">4. Região</a>
          <a href="#sec-5">5. Mercado</a>
          <a href="#sec-6">6. Metodologia</a>
          <a href="#sec-7">7. Tratamento</a>
          <a href="#sec-8">8. Graus</a>
          <a href="#sec-9">9. Resultado</a>
          <a href="#sec-10">10. Encerramento</a>
          <a href="#sec-11">Anexo A</a>
        </div>
        <div class="nav-group">Sistema</div>
        <a href="#" class="module-link" data-view="solicitacoes">${ico.sol}<span>Solicitações</span></a>
        <a href="#" class="module-link" data-view="usuarios">${ico.users}<span>Usuários</span></a>
        <a href="#" class="module-link" data-view="config">${ico.config}<span>Configurações</span></a>
      </nav>
      <div class="side-status" id="side-server">Modo local</div>
      <div class="foot">NBR 14653-1:2019<br>NBR 14653-2:2011<br>Plataforma de engenharia</div>`;
    sidebar.querySelectorAll('#nav-secoes a').forEach(a => {
      const m = a.textContent.trim().match(/^(\d+)\.\s*(.*)$/);
      if (m) a.innerHTML = '<span class="nav-num">' + m[1] + '</span><span>' + m[2] + '</span>';
    });
    const main = document.createElement('div'); main.className = 'main';
    form.insertBefore(app, form.firstChild);
    app.appendChild(sidebar);
    app.appendChild(main);

    // ações secundárias em menu
    const more = document.createElement('div');
    more.className = 'more-panel'; more.id = 'more-panel';
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button'; moreBtn.id = 'b-mais'; moreBtn.textContent = '⋯ Mais';
    ['b-import-cli', 'b-online-sol', 'b-sync', 'b-json', 'b-backup', 'b-import', 'b-csv', 'b-csv-amostra', 'b-word', 'b-del'].forEach(id => {
      const el = document.getElementById(id); if (el) more.appendChild(el);
    });
    const loginBtn = document.createElement('button');
    loginBtn.type = 'button'; loginBtn.id = 'b-login'; loginBtn.textContent = 'Entrar na nuvem';
    const senhaBtn = document.createElement('button');
    senhaBtn.type = 'button'; senhaBtn.id = 'b-senha'; senhaBtn.textContent = 'Alterar senha';
    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button'; logoutBtn.id = 'b-logout'; logoutBtn.textContent = 'Sair da nuvem';
    more.appendChild(loginBtn);
    more.appendChild(senhaBtn);
    more.appendChild(logoutBtn);
    const linkBtn = document.getElementById('b-link');
    if (linkBtn && linkBtn.parentNode) {
      linkBtn.parentNode.insertBefore(moreBtn, linkBtn.nextSibling);
      linkBtn.parentNode.insertBefore(more, moreBtn.nextSibling);
      moreBtn.addEventListener('click', e => { e.stopPropagation(); more.classList.toggle('open'); });
      document.addEventListener('click', e => { if (!more.contains(e.target) && e.target !== moreBtn) more.classList.remove('open'); });
    }

    // barra de contexto (laudo / status / mensagem)
    const context = document.createElement('div'); context.className = 'context-bar';
    const selWrap = document.createElement('label'); selWrap.className = 'ctx-field';
    selWrap.innerHTML = '<span>Laudo</span>';
    const selEl = document.getElementById('sel-laudo');
    if (selEl) selWrap.appendChild(selEl);
    context.appendChild(selWrap);
    const statusEl = document.getElementById('status');
    const statusLabel = statusEl ? statusEl.closest('label') : null;
    if (statusLabel && statusEl) {
      statusLabel.className = 'ctx-field';
      statusLabel.textContent = '';
      const stSpan = document.createElement('span');
      stSpan.textContent = 'Status';
      statusLabel.appendChild(stSpan);
      statusLabel.appendChild(statusEl);
      context.appendChild(statusLabel);
    }
    const msgEl = document.getElementById('msg');
    if (msgEl) { msgEl.className = 'msg'; context.appendChild(msgEl); }

    // topbar
    const topbar = document.createElement('header'); topbar.className = 'topbar';
    const topLeft = document.createElement('div'); topLeft.className = 'topbar-left';
    topLeft.innerHTML = '<span class="topbar-kicker">Painel do engenheiro</span><div class="topbar-title">Laudo de Avaliação</div>';
    topbar.appendChild(topLeft);
    barra.className = 'topbar-actions';
    topbar.appendChild(barra);
    main.appendChild(topbar);
    main.appendChild(context);
    if (aviso) main.appendChild(aviso);
    main.appendChild(folha);
    folha.classList.add('view'); folha.dataset.view = 'form';
    ['b-novo', 'b-salvar', 'b-calcular', 'b-pdf', 'b-link', 'b-del'].forEach(id => {
      const el = document.getElementById(id); if (el) el.classList.add('form-only');
    });

    const views = document.createElement('div');
    views.className = 'views';
    views.innerHTML = `
      <section class="view page-view" data-view="laudos" hidden>
        <div class="page-head">
          <div>
            <span class="page-kicker">Cadastro</span>
            <h1>Laudos</h1>
            <p>Gerencie os laudos salvos, abra para editar ou crie um novo.</p>
          </div>
          <div class="page-actions">
            <button type="button" class="sec" id="b-laudos-sync">Sincronizar</button>
            <button type="button" id="b-novo-laudo">+ Novo laudo</button>
          </div>
        </div>
        <div class="stats" id="laudos-stats"></div>
        <div class="panel">
          <div class="panel-toolbar">
            <div class="search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
              <input id="laudo-busca" type="text" placeholder="Buscar por número, cliente ou endereço">
            </div>
            <select id="laudo-filtro">
              <option value="">Todos os status</option>
              <option value="rascunho">Rascunho</option>
              <option value="final">Final</option>
            </select>
            <span class="panel-count" id="laudo-count"></span>
          </div>
          <div id="laudos-lista"></div>
        </div>
        <div class="panel" style="margin-top:12px">
          <div class="panel-toolbar">
            <strong>Métodos avançados e pareceres</strong>
            <span class="panel-count">Evolutivo · Rural (NBR 14653-3) · PTAM</span>
          </div>
          <div style="padding:14px 16px;display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="sec" data-metodo="evolutivo">Método evolutivo</button>
            <button type="button" class="sec" data-metodo="rural">Avaliação rural (NBR 14653-3)</button>
            <button type="button" class="sec" data-metodo="ptam">PTAM</button>
            <button type="button" class="sec" data-metodo="">Ver todos os pareceres</button>
          </div>
        </div>
      </section>

      <section class="view page-view" data-view="solicitacoes" hidden>
        <div class="page-head">
          <div>
            <span class="page-kicker">Nuvem</span>
            <h1>Solicitações online</h1>
            <p>Pedidos enviados pelos clientes pelo link do formulário.</p>
          </div>
          <div class="page-actions">
            <button type="button" class="sec" id="b-sol-refresh">Atualizar</button>
          </div>
        </div>
        <div class="panel"><div id="solicitacoes-lista"></div></div>
      </section>

      <section class="view page-view" data-view="usuarios" hidden>
        <div class="page-head">
          <div>
            <span class="page-kicker">Equipe</span>
            <h1>Usuários</h1>
            <p>Cadastre a equipe do escritório e mantenha os contatos organizados.</p>
          </div>
          <div class="page-actions">
            <button type="button" id="b-novo-usuario">+ Novo usuário</button>
          </div>
        </div>
        <div class="panel"><div id="usuarios-lista"></div></div>

        <div class="modal" id="modal-usuario" hidden>
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="usuario-titulo">
            <div class="modal-head">
              <div><span class="page-kicker">Equipe</span><h3 id="usuario-titulo">Novo usuário</h3></div>
              <button type="button" class="icon-btn" id="b-fechar-usuario" aria-label="Fechar">×</button>
            </div>
            <div class="modal-body">
              <input type="hidden" id="usuario-id">
              <div class="form-grid">
                <label>Nome completo *<input id="usuario-nome" type="text" placeholder="Ex.: Ana Silva"></label>
                <label>E-mail<input id="usuario-email" type="email" placeholder="ana@escritorio.com"></label>
                <label>Telefone / WhatsApp<input id="usuario-telefone" type="text" placeholder="(35) 99999-9999"></label>
                <label>Cargo<select id="usuario-cargo"><option>Engenheiro(a)</option><option>Auxiliar técnico</option><option>Administrativo</option><option>Financeiro</option><option>Outro</option></select></label>
                <label>Status<select id="usuario-status"><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label>
              </div>
              <div class="form-error" id="usuario-erro"></div>
              <p class="ajuda">Cadastro interno da equipe. O acesso ao painel é feito pelo login principal.</p>
            </div>
            <div class="modal-actions">
              <button type="button" class="sec" id="b-cancelar-usuario">Cancelar</button>
              <button type="button" id="b-salvar-usuario">Salvar usuário</button>
            </div>
          </div>
        </div>
      </section>

      <div class="modal" id="modal-colar" hidden>
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="colar-titulo">
          <div class="modal-head">
            <div><span class="page-kicker">Comparáveis</span><h3 id="colar-titulo">Colar do Excel</h3></div>
            <button type="button" class="icon-btn" id="b-fechar-colar" aria-label="Fechar">×</button>
          </div>
          <div class="modal-body">
            <p class="ajuda">Cole as linhas copiadas do Excel/Google Sheets (colunas separadas por tabulação) ou CSV. Ordem sem cabeçalho: Endereço, Fonte, Tipo (Oferta/Venda), Data, Área terreno, Área construída, Padrão, Conservação, Preço, [Valor unitário]. Se a primeira linha tiver cabeçalhos reconhecidos (end, fonte, tipo, data, at, ac, padrao, conserv, preco, vu), eles são usados.</p>
            <textarea id="colar-texto" rows="9" style="width:100%" placeholder="Rua A, 10	Imob X	Oferta	15/06/2026	250		250000"></textarea>
            <div class="form-error" id="colar-erro"></div>
          </div>
          <div class="modal-actions">
            <button type="button" class="sec" id="b-cancelar-colar">Cancelar</button>
            <button type="button" id="b-confirmar-colar">Importar comparáveis</button>
          </div>
        </div>
      </div>`;
    main.appendChild(views);
    const toastEl = document.createElement('div');
    toastEl.id = 'toast'; toastEl.className = 'toast'; toastEl.hidden = true;
    document.body.appendChild(toastEl);

    // hero
    const h1 = folha.querySelector(':scope > h1');
    if (h1) {
      const hero = document.createElement('div'); hero.className = 'hero';
      h1.parentNode.insertBefore(hero, h1); hero.appendChild(h1);
      const meta = document.createElement('div'); meta.className = 'hero-meta';
      meta.innerHTML = '<span class="chip">NBR 14653</span><span class="chip">Comparativo direto</span><span class="chip">Engenharia de avaliações</span><span class="chip" id="hero-status">Rascunho</span>';
      hero.appendChild(meta);
      const logo = document.createElement('img');
      logo.src = 'logo.png'; logo.alt = 'Kathleen Goulart'; logo.className = 'hero-logo';
      hero.appendChild(logo);
    }

    const resumo = document.createElement('div');
    resumo.className = 'form-summary';
    resumo.innerHTML = '<div class="fs-main"><span>Valor final</span><strong id="sum-res">—</strong></div>' +
      '<div class="fs-item"><span>Central</span><b id="sum-cen">—</b></div>' +
      '<div class="fs-item"><span>Precisão</span><b id="sum-prec">—</b></div>' +
      '<div class="fs-item"><span>Fundamentação</span><b id="sum-fund">—</b></div>' +
      '<div class="fs-item"><span>Amostra</span><b id="sum-n">—</b></div>' +
      '<div class="fs-item"><span>Conferência</span><b id="sum-conf">—</b></div>';
    const heroEl = folha.querySelector('.hero');
    if (heroEl) heroEl.insertAdjacentElement('afterend', resumo);
    else folha.insertBefore(resumo, folha.firstChild);

    // cards por seção
    const hs = [...folha.querySelectorAll(':scope > h2')];
    hs.forEach((h, i) => {
      const m = h.textContent.trim().match(/^(\d+\.)\s*(.*)$/);
      if (m) h.innerHTML = '<span class="sec-num">' + m[1].replace('.', '') + '</span><span class="sec-title" data-num="' + m[1] + '">' + esc(m[2]) + '</span>';
      const sec = document.createElement('section');
      sec.className = 'card'; sec.id = 'sec-' + (i + 1);
      h.parentNode.insertBefore(sec, h);
      let n = h.nextSibling;
      sec.appendChild(h);
      while (n && !(n.nodeType === 1 && n.tagName === 'H2')) {
        const next = n.nextSibling; sec.appendChild(n); n = next;
      }
    });

    // nav ativo
    const secs = [...document.querySelectorAll('.card[id^="sec-"]')];
    const updateNav = () => {
      if (document.body.dataset.view !== 'form') return;
      let cur = secs[0];
      secs.forEach(s => { if (s.getBoundingClientRect().top <= 120) cur = s; });
      document.querySelectorAll('#nav-secoes a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + cur.id));
    };
    window.__updateNav = updateNav;
    window.addEventListener('scroll', updateNav, { passive: true });
    const navMobile = document.getElementById('nav-mobile');
    if (navMobile) navMobile.onchange = () => {
      const v = navMobile.value; navMobile.value = '';
      if (!v) return;
      if (v.startsWith('view:')) { if (typeof setView === 'function') setView(v.slice(5)); }
      else { if (typeof setView === 'function') setView('form'); setTimeout(() => { const t = document.getElementById(v); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 90); }
    };
    setTimeout(updateNav, 60);
    syncResumo();
  }
  buildShell();

  // ===================== login (nuvem) =====================
  function showLoginGate() {
    const gate = document.getElementById('login-gate');
    if (!gate) return;
    const email = document.getElementById('login-email');
    if (email) email.value = (CLOUD_CFG && CLOUD_CFG.adminEmail) || '';
    const pass = document.getElementById('login-password');
    if (pass) pass.value = '';
    const err = document.getElementById('login-error');
    if (err) err.textContent = '';
    gate.hidden = false;
    document.body.classList.add('auth-locked');
    setTimeout(() => { const p = document.getElementById('login-password'); if (p) p.focus(); }, 80);
  }
  function hideLoginGate() {
    const gate = document.getElementById('login-gate');
    if (gate) gate.hidden = true;
    document.body.classList.remove('auth-locked');
  }
  function updateAuthMenu() {
    const cloud = !!(Server && Server.cloud);
    const logged = !!(Server && Server.key);
    const login = document.getElementById('b-login');
    const logout = document.getElementById('b-logout');
    const senha = document.getElementById('b-senha');
    if (login) login.style.display = (cloud && !logged) ? '' : 'none';
    if (logout) logout.style.display = (cloud && logged) ? '' : 'none';
    if (senha) senha.style.display = (cloud && logged) ? '' : 'none';
  }
  function buildLoginGate() {
    if (document.getElementById('login-gate')) return;
    const mm = CLOUD_CFG && CLOUD_CFG.url ? CLOUD_CFG.url.match(/^https:\/\/([^.]+)\.supabase\.co/) : null;
    const ref = mm ? mm[1] : '';
    const reset = ref ? 'https://supabase.com/dashboard/project/' + ref + '/auth/users' : 'https://supabase.com/dashboard';
    const gate = document.createElement('div');
    gate.className = 'login-gate';
    gate.id = 'login-gate';
    gate.hidden = true;
    const BR = Object.assign({ nome: 'Kathleen Goulart', subtitulo: 'Engenharia de Avaliações', logo: 'logo.png' }, CFG.marca || {});
    gate.innerHTML = `
      <div class="lg-brand">
        <div class="lg-brand-top"><img src="${esc(BR.logo || 'logo.png')}" alt="${esc(BR.nome || '')}"><div><b>${esc(BR.nome || '')}</b><span>${esc(BR.subtitulo || '')}</span></div></div>
        <div class="lg-hero">
          <h2>Engenharia com rigor técnico.</h2>
          <p>Plataforma de laudos, obras, vistorias e gestão de engenharia.</p>
          <ul>
            <li>Laudos de avaliação conforme NBR 14653</li>
            <li>Acompanhamento de obras, clientes, imóveis e documentos</li>
            <li>Sincronização segura entre seus computadores</li>
          </ul>
        </div>
        <div class="lg-foot">CREA 226.679/D · Três Pontas/MG · Uso profissional</div>
      </div>
      <div class="lg-panel">
        <form class="lg-card" id="login-form">
          <img class="lg-logo" src="${esc(BR.logo || 'logo.png')}" alt="${esc(BR.nome || '')}">
          <div class="lg-mobile-brand">${esc(BR.nome || '')} · ${esc(BR.subtitulo || '')}</div>
          <h1>Seja bem-vindo!</h1>
          <p>Entre com a conta da engenheira para acessar o painel.</p>
          <label for="login-email">E-mail</label>
          <input id="login-email" type="email" readonly autocomplete="username">
          <label for="login-password">Senha</label>
          <div class="lg-pass">
            <input id="login-password" type="password" autocomplete="current-password" placeholder="Sua senha">
            <button type="button" id="login-eye">Mostrar</button>
          </div>
          <div class="lg-error" id="login-error" role="alert"></div>
          <button type="submit" class="lg-submit" id="login-submit">Entrar</button>
          <button type="button" class="lg-skip" id="login-skip">Continuar sem sincronizar</button>
          <div class="lg-help">Esqueceu a senha? <a href="${reset}" target="_blank" rel="noopener">Redefinir no Supabase</a></div>
        </form>
      </div>`;
    document.body.appendChild(gate);
  }
  function bindLoginGate() {
    const form = document.getElementById('login-form');
    const pass = document.getElementById('login-password');
    const err = document.getElementById('login-error');
    const submit = document.getElementById('login-submit');
    const eye = document.getElementById('login-eye');
    const skip = document.getElementById('login-skip');
    if (!form) return;
    if (eye) eye.onclick = () => {
      const show = pass.type === 'password';
      pass.type = show ? 'text' : 'password';
      eye.textContent = show ? 'Ocultar' : 'Mostrar';
    };
    if (skip) skip.onclick = () => {
      try { localStorage.setItem('laudo_local_mode', '1'); } catch (e) { /* ignora */ }
      hideLoginGate();
      Server.key = '';
      setServerStatus(false);
      updateAuthMenu();
      avisa('Modo local. Entre na nuvem em ⋯ Mais → Entrar na nuvem.');
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const p = String(pass.value || '').trim();
      if (!p) { err.textContent = 'Informe a senha para entrar.'; pass.focus(); return; }
      submit.disabled = true; submit.textContent = 'Entrando...'; err.textContent = '';
      try {
        await Server.login(p);
        try { localStorage.removeItem('laudo_local_mode'); } catch (e) { /* ignora */ }
        pass.value = '';
        hideLoginGate();
        setServerStatus(true);
        updateAuthMenu();
        avisa('Nuvem conectada. Use “Sincronizar” e “Solicitações online”.');
      } catch (ex) {
        const m = String(ex && ex.message || '');
        err.textContent = /invalid|credencia|senha|login/i.test(m) ? 'E-mail ou senha incorretos. Verifique e tente novamente.' : ('Não foi possível entrar: ' + m);
        pass.focus();
      } finally {
        submit.disabled = false; submit.textContent = 'Entrar';
      }
    };
    const loginBtn = document.getElementById('b-login');
    if (loginBtn) loginBtn.onclick = () => { const menu = document.getElementById('more-panel'); if (menu) menu.classList.remove('open'); showLoginGate(); };
    const logoutBtn = document.getElementById('b-logout');
    if (logoutBtn) logoutBtn.onclick = () => {
      const menu = document.getElementById('more-panel'); if (menu) menu.classList.remove('open');
      if (!confirm('Sair da nuvem neste navegador? Os laudos locais continuam salvos.')) return;
      Cloud.clear();
      Server.key = '';
      setServerStatus(false);
      updateAuthMenu();
      showLoginGate();
    };
  }
  buildLoginGate();
  bindLoginGate();

  // ===================== persistence / UI =====================
  const form = $('#laudo'), msg = $('#msg'), selL = $('#sel-laudo'), selS = $('#status');
  const ler = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const gravar = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { alert('Não foi possível salvar: espaço do navegador cheio (provavelmente por causa das fotos). Faça um backup e remova fotos ou laudos antigos.'); return false; } };
  const avisa = t => { if (msg) msg.textContent = t; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const escA = t => esc(t);

  function coletarManual() {
    const m = {};
    $$('[name^="d["]').forEach(el => { if (el.dataset && el.dataset.manual === '1') m[el.name] = true; });
    rowsOf('amostra').forEach((tr, i) => { const vu = tr.querySelector('[data-k=vu]'); if (vu && vu.dataset.manual === '1') m['vu_' + i] = true; });
    return m;
  }
  function coletarAuto() {
    const m = {};
    $$('[name^="d["]').forEach(el => { if (el.dataset && el.dataset.auto === '1') m[el.name] = true; });
    return m;
  }

  function coletar() {
    const o = {};
    $$('[name^="d["]').forEach(el => {
      const m = el.name.match(/^d\[([^\]]+)\]$/); if (!m) return;
      if (el.type === 'radio') { if (el.checked) o[m[1]] = el.value; }
      else if (el.type === 'checkbox') o[m[1]] = el.checked ? (el.value || '1') : '';
      else o[m[1]] = el.value;
    });
    $$('table.dyn').forEach(t => {
      o[t.dataset.name] = [...t.querySelectorAll('tbody tr')].map(tr => {
        const r = {};
        tr.querySelectorAll('[data-k]').forEach(e => {
          if (e.type === 'checkbox') r[e.dataset.k] = e.checked ? (e.value || '1') : '';
          else r[e.dataset.k] = e.value;
        });
        return r;
      }).filter(r => Object.values(r).some(v => v !== ''));
    });
    o._fotos = fotos;
    o._docs = docs.map(d => ({ nome: d.nome, tipo: d.tipo }));
    o._manual = coletarManual();
    o._auto = coletarAuto();
    return o;
  }

  function restaurar(d) {
    d = d || {};
    const legacy = !d._manual;
    $$('[name^="d["]').forEach(el => {
      const m = el.name.match(/^d\[([^\]]+)\]$/); if (!m) return;
      const v = d[m[1]] !== undefined ? d[m[1]] : '';
      if (el.type === 'radio') el.checked = (el.value === v);
      else if (el.type === 'checkbox') el.checked = !!v && v !== '0';
      else el.value = v;
      const isLegacyManual = legacy && ['d[res_ext]', 'd[e_fund]', 'd[e_prec]'].includes(el.name) && String(el.value).trim() !== '';
      if ((d._manual && d._manual[el.name]) || isLegacyManual) el.dataset.manual = '1'; else delete el.dataset.manual;
      if (d._auto && d._auto[el.name]) el.dataset.auto = '1'; else delete el.dataset.auto;
    });
    $$('table.dyn').forEach(t => {
      const nome = t.dataset.name, rows = d[nome] || [], tb = t.querySelector('tbody');
      const min = MIN[nome] || 1;
      while (tb.children.length > Math.max(min, rows.length)) tb.lastElementChild.remove();
      while (tb.children.length < rows.length) { if (!addRow(nome, true)) break; }
      [...tb.children].forEach((tr, i) => {
        tr.querySelectorAll('[data-k]').forEach(e => {
          const v = rows[i] && rows[i][e.dataset.k] !== undefined ? rows[i][e.dataset.k] : '';
          if (e.type === 'checkbox') e.checked = !!v && v !== '0';
          else e.value = v;
          if (e.dataset.k === 'vu') {
            if ((d._manual && d._manual['vu_' + i]) || (legacy && String(e.value).trim() !== '')) e.dataset.manual = '1';
            else delete e.dataset.manual;
          }
          if (d._auto && d._auto[e.name]) e.dataset.auto = '1'; else delete e.dataset.auto;
        });
      });
    });
    fotos = (d._fotos || []).filter(f => f && /^data:image\//.test(f.src || ''));
    docs = d._docs || [];
    desenhaFotos();
    renumber();
    form.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function nomeDe(d) { return [d.num_laudo, (d.end || d.solicitante || '').slice(0, 40)].filter(Boolean).join(' — '); }

  function atualizaLista() {
    const db = ler(), ids = Object.keys(db).sort((a, b) => String(db[b].atualizado || '').localeCompare(String(db[a].atualizado || '')));
    selL.innerHTML = '<option value="">— laudo não salvo —</option>' + ids.map(i => {
      const l = db[i]; return '<option value="' + escA(i) + '"' + (i === atual ? ' selected' : '') + '>' + escA(l.nome || 'Sem número') + ' · ' + (l.status === 'final' ? 'Final' : 'Rascunho') + '</option>';
    }).join('');
    selL.value = atual || '';
  }

  function salvar(silencioso) {
    const d = coletar(), db = ler();
    if (!atual) atual = uid();
    db[atual] = { id: atual, nome: nomeDe(d), status: selS.value, atualizado: new Date().toISOString(), dados: d };
    if (gravar(db)) {
      atualizaLista();
      avisa((silencioso ? 'Salvo automaticamente ' : 'Salvo ') + new Date().toLocaleTimeString('pt-BR'));
      dirty = false;
      if (Server.mode && Server.key && (!Server.cloud || !silencioso)) {
        Server.req('/api/laudos/' + encodeURIComponent(atual), { method: 'PUT', body: JSON.stringify(db[atual]) }).catch(() => {});
      }
      return true;
    }
    return false;
  }

  function abrir(id) {
    if (timer) { clearTimeout(timer); timer = null; }
    if (dirty && !atual && !confirm('Há um laudo não salvo. Deseja descartar?')) return false;
    if (dirty && atual) { if (!salvar(true)) return false; }
    const db = ler();
    if (!id || !db[id]) {
      atual = null; restaurar(DEFAULTS); selS.value = 'rascunho';
      window.__ols = null; window.__modelos = [];
      renderOlsDiag(); renderModelos();
    } else {
      atual = id; restaurar(db[id].dados); selS.value = db[id].status || 'rascunho';
      if (checkedVal('tratamento') === 'estatistico' && rowsOf('amostra').some(tr => num(tr.querySelector('[data-k=vu]')) > 0)) {
        try { const r = runOLS(false); if (r && r.ok) tudo(); } catch (e) { /* ignora */ }
      }
    }
    document.body.classList.toggle('rascunho', selS.value !== 'final');
    atualizaLista(); avisa(''); dirty = false;
    return true;
  }

  // ---------- export / import ----------
  function baixa(nome, conteudo, tipo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo || 'application/json' }));
    a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function baixaData(nome, dataUrl) {
    const a = document.createElement('a'); a.href = dataUrl; a.download = nome || 'anexo';
    document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 800);
  }
  const slug = t => (t || 'laudo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'laudo';
  const csvCel = v => {
    let s = String(v === undefined || v === null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  };
  const csvNum = v => { const s = String(v == null ? '' : v); return s.includes('.') && !s.includes(',') ? s.replace('.', ',') : s; };

  $('#b-json').onclick = () => { const d = coletar(); baixa('laudo-' + slug(d.num_laudo) + '.json', JSON.stringify({ tipo: 'laudo', versao: 2, status: selS.value, dados: d }, null, 2), 'application/json'); };
  $('#b-backup').onclick = () => baixa('backup-laudos-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ tipo: 'backup', versao: 2, laudos: ler() }, null, 2), 'application/json');
  $('#b-import').onclick = () => $('#f-import').click();
  $('#f-import').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result), db = ler(); let n = 0, ultimo = null;
        if (j.tipo === 'backup' && j.laudos) { Object.values(j.laudos).forEach(l => { const id = uid(); db[id] = Object.assign({}, l, { id }); n++; ultimo = id; }); }
        else if (j.tipo === 'laudo' && j.dados) { const id = uid(); db[id] = { id, nome: nomeDe(j.dados), status: j.status || 'rascunho', atualizado: new Date().toISOString(), dados: j.dados }; n = 1; ultimo = id; }
        else if (j.tipo === 'solicitacao_cliente') { aplicarSolicitacao(j); return; }
        else throw new Error('formato');
        if (gravar(db)) { atualizaLista(); abrir(ultimo); avisa(n + ' laudo(s) importado(s).'); }
      } catch (err) { alert('Arquivo inválido. Use um .json exportado por este sistema.'); }
      e.target.value = '';
    };
    r.readAsText(f);
  };

  $('#b-csv').onclick = () => {
    const db = ler(), ls = Object.values(db); if (!ls.length) { alert('Nenhum laudo salvo.'); return; }
    const chaves = []; ls.forEach(l => { const dados = l.dados || {}; Object.keys(dados).forEach(k => { if (!Array.isArray(dados[k]) && !['_fotos', '_manual', '_docs'].includes(k) && !chaves.includes(k)) chaves.push(k); }); });
    const linhas = [['status', 'nome', 'atualizado', ...chaves].map(csvCel).join(';')];
    ls.forEach(l => { const dados = l.dados || {}; linhas.push([l.status, l.nome, l.atualizado, ...chaves.map(k => dados[k])].map(csvCel).join(';')); });
    baixa('laudos.csv', '\ufeff' + linhas.join('\r\n'), 'text/csv;charset=utf-8');
  };
  $('#b-csv-amostra').onclick = () => {
    const d = coletar(), cols = ['end', 'fonte', 'tipo', 'data', 'at', 'ac', 'padrao', 'conserv', 'preco', 'vu'];
    const linhas = [cols.map(csvCel).join(';')].concat((d.amostra || []).map(r => cols.map(c => csvCel(['preco', 'vu', 'at', 'ac'].includes(c) ? csvNum(r[c]) : r[c])).join(';')));
    baixa('amostra-' + slug(d.num_laudo) + '.csv', '\ufeff' + linhas.join('\r\n'), 'text/csv;charset=utf-8');
  };

  // ---------- client link / import ----------
  $('#b-link').onclick = () => {
    const cfg = window.LAUDO_CONFIG || {};
    const base = cfg.serverUrl
      ? new URL('cliente.html', cfg.serverUrl.endsWith('/') ? cfg.serverUrl : cfg.serverUrl + '/').href
      : new URL('cliente.html', location.href).href;
    const token = safeToken(((F('num_laudo') || {}).value || '').trim() || uid());
    const eng = ((F('ass_nome') || {}).value || (F('resp_tecnico') || {}).value || cfg.engenheiro || 'Engenharia de Avaliações').trim();
    const whats = ((F('eng_whats') || {}).value || cfg.whatsapp || '').replace(/\D/g, '');
    const params = new URLSearchParams({ t: token, e: eng, empresa: cfg.empresa || 'Avaliações Imobiliárias', c: cfg.cidade || 'Três Pontas/MG' });
    if (whats) params.set('w', whats);
    const url = base + '?' + params.toString();
    if (!cfg.serverUrl && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname)) {
      alert('Atenção: você está em localhost. O cliente não consegue acessar 127.0.0.1. Use o IP da rede (ex.: http://192.168.x.x:8787) ou publique com PUBLIC_URL.');
    } else if (location.protocol === 'file:') {
      alert('Atenção: este laudo está aberto como arquivo local. Para o cliente acessar, publique a pasta em um host (Cloudflare Pages, GitHub Pages, Netlify) e use o link gerado.');
    }
    try { const cp = navigator.clipboard.writeText(url); if (cp && cp.catch) cp.catch(() => {}); } catch (e) { /* ignore */ }
    prompt('Link do cliente (copie e envie):', url);
    avisa('Link do cliente gerado.');
  };
  $('#b-online-sol').onclick = () => {
    const menu = document.getElementById('more-panel'); if (menu) menu.classList.remove('open');
    setView('solicitacoes');
  };
  $('#b-sync').onclick = async () => {
    if (!Server.mode || !Server.key) { alert(Server.cloud ? 'Nuvem não conectada. Informe a senha do painel para importar solicitações.' : 'Servidor não conectado. Abra o painel pelo servidor e informe a senha.'); return; }
    try {
      const j = await Server.req('/api/laudos');
      const serverList = j.laudos || [];
      const smap = new Map(serverList.map(x => [x.id, x]));
      const db = ler();
      let baixados = 0, enviados = 0;
      for (const s of serverList) {
        const local = db[s.id];
        if (!local || String(s.atualizado || '') > String(local.atualizado || '')) {
          const full = await Server.req('/api/laudos/' + encodeURIComponent(s.id));
          if (full.laudo) { db[s.id] = full.laudo; baixados++; }
        }
      }
      for (const id of Object.keys(db)) {
        const s = smap.get(id);
        if (!s || String(db[id].atualizado || '') > String(s.atualizado || '')) {
          await Server.req('/api/laudos/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(db[id]) });
          enviados++;
        }
      }
      gravar(db);
      atualizaLista();
      document.dispatchEvent(new Event('laudos:sync'));
      avisa('Sincronização concluída: ' + baixados + ' baixado(s), ' + enviados + ' enviado(s).');
      alert('Sincronização concluída.\nBaixados do servidor: ' + baixados + '\nEnviados ao servidor: ' + enviados);
    } catch (e) { alert('Falha na sincronização: ' + e.message); }
  };
  const bSenha = document.getElementById('b-senha');
  if (bSenha) bSenha.onclick = async () => {
    if (!Server.cloud) { alert('A troca de senha está disponível no modo nuvem.'); return; }
    if (!Server.mode || !Server.key) { alert('Informe a senha do painel primeiro.'); return; }
    const p1 = prompt('Nova senha do painel (mínimo 8 caracteres):');
    if (!p1) return;
    if (p1.length < 8) { alert('Use pelo menos 8 caracteres.'); return; }
    const p2 = prompt('Repita a nova senha:');
    if (p1 !== p2) { alert('As senhas não conferem.'); return; }
    try {
      await Cloud.auth();
      await Cloud.raw('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: p1 }) });
      alert('Senha alterada com sucesso. Guarde a nova senha com segurança.');
    } catch (e) { alert('Não foi possível alterar a senha: ' + e.message); }
  };

  $('#b-import-cli').onclick = () => $('#f-import-cli').click();
  $('#f-import-cli').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result);
        if (j.tipo !== 'solicitacao_cliente') throw new Error('formato');
        aplicarSolicitacao(j);
      } catch (err) { alert('Arquivo de solicitação inválido. Use o .json gerado pelo formulário do cliente.'); }
      e.target.value = '';
    };
    r.readAsText(f);
  };
  function aplicarSolicitacao(j) {
    const c = j.dados || {};
    const hoje = todayISO();
    const endFull = c.end || '';
    const extras = [c.bairro, c.cidade].filter(Boolean).filter(x => !endFull.toLowerCase().includes(String(x).toLowerCase()));
    const d = {
      num_laudo: j.token || c.token || ('CLI-' + uid().toUpperCase()),
      solicitante: [c.solicitante_nome, c.solicitante_doc, c.solicitante_tel, c.solicitante_email].filter(Boolean).join(' · '),
      proprietario: c.solicitante_nome || '',
      finalidade: c.finalidade || '',
      data_base: c.data_ref ? fmtDate(c.data_ref) : '',
      data_ref_date: c.data_ref || hoje,
      data_vistoria: '',
      data_emissao: hoje,
      enc_data: hoje,
      end: [endFull, ...extras].filter(Boolean).join(' — '),
      tipo_imovel: c.tipo_imovel || '',
      matricula: c.matricula || '',
      cib: String(c.cib || '').trim().toUpperCase(),
      insc_mun: c.insc_mun || '',
      area_terreno: c.area_terreno || '',
      area_constr: c.area_constr || '',
      area_terreno_num: parseFloat(c.area_terreno) || '',
      area_constr_num: parseFloat(c.area_constr) || '',
      formato: c.formato || '',
      topografia: c.topografia || '',
      posicao: c.posicao || '',
      padrao_constr: c.padrao_constr || '',
      idade: c.idade || '',
      idade_efetiva: c.idade || '',
      heidecke: c.estado_heidecke || '',
      onus: c.onus || '',
      zoneamento: c.zoneamento || '',
      obs_divergencias: [
        c.observacoes,
        c.ocupacao ? 'Ocupação: ' + c.ocupacao : '',
        c.valor_ref ? 'Valor de referência: ' + c.valor_ref : '',
        c.solicitante_relacao ? 'Relação com o imóvel: ' + c.solicitante_relacao : '',
        c.lgpd ? 'Consentimento LGPD: sim (' + (j.criado_em || '') + ')' : ''
      ].filter(Boolean).join('\n'),
      documentos: (j.documentos || []).map(x => x.nome).filter(Boolean).join(', '),
      _fotos: (j.fotos || []).filter(f => f && /^data:image\//.test(f.src || '')),
      _manual: {}
    };
    const meaningful = ['num_laudo', 'solicitante', 'end', 'res_num'].some(n => valOf(n));
    if (atual && dirty) {
      if (confirm('Salvar o laudo atual antes de importar a solicitação?')) salvar(true);
    } else if (!atual && meaningful) {
      if (!confirm('Há dados não salvos. Importar a solicitação e substituir?')) return;
    }
    dirty = false;
    abrir('');
    const merged = Object.assign({}, DEFAULTS, d);
    merged._fotos = d._fotos || [];
    merged._manual = d._manual || {};
    restaurar(merged);
    fotos = d._fotos || [];
    docs = (j.documentos || []).filter(x => x && /^data:/.test(String(x.src || '')));
    desenhaFotos();
    dirty = true;
    salvar(false);
    avisa('Solicitação do cliente importada. Confira os dados e complete a vistoria.');
    if (docs.length && confirm('Baixar os ' + docs.length + ' anexo(s) enviados pelo cliente?')) {
      docs.forEach((x, i) => setTimeout(() => { if (x.src) baixaData(x.nome || ('anexo-' + i), x.src); }, i * 400));
    }
  }

  // ---------- photos ----------
  const lista = $('#foto-lista');
  const fotoMeta = f => {
    const partes = [];
    if (f.data) { const d = new Date(f.data); if (isFinite(d.getTime())) partes.push(d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })); }
    if (isFinite(f.lat) && isFinite(f.lon)) partes.push(Number(f.lat).toFixed(6) + ', ' + Number(f.lon).toFixed(6) + (f.acc ? ' (±' + Math.round(f.acc) + ' m)' : ''));
    return partes.join(' · ');
  };
  function desenhaFotos() {
    lista.innerHTML = fotos.map((f, i) => {
      const meta = fotoMeta(f);
      return '<div class="foto"><img src="' + escA(f.src) + '" alt=""><input type="text" data-i="' + i + '" value="' + escA(f.legenda || '') + '" placeholder="Legenda"><button type="button" class="fdel" data-del="' + i + '">Excluir</button>' + (meta ? '<div class="foto-meta">' + esc(meta) + '</div>' : '') + '</div>';
    }).join('');
  }
  function obterPosicao() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      let fim = false;
      const done = v => { if (!fim) { fim = true; resolve(v); } };
      try {
        navigator.geolocation.getCurrentPosition(
          p => done({ lat: +Number(p.coords.latitude).toFixed(6), lon: +Number(p.coords.longitude).toFixed(6), acc: Math.round(p.coords.accuracy || 0) }),
          () => done(null),
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
        );
      } catch (e) { done(null); }
      setTimeout(() => done(null), 9000);
    });
  }
  function reduz(file) {
    return new Promise((ok, erro) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const e = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = erro; img.src = url;
    });
  }
  $('#foto-enviar').onclick = async () => {
    const arq = $('#foto-arq'), leg = $('#foto-legenda').value;
    if (!arq.files || !arq.files.length) { alert('Selecione uma ou mais fotos.'); return; }
    const pos = await obterPosicao();
    const agora = new Date().toISOString();
    for (const f of arq.files) {
      try {
        const item = { src: await reduz(f), legenda: leg, data: agora };
        if (pos) { item.lat = pos.lat; item.lon = pos.lon; item.acc = pos.acc; }
        fotos.push(item);
      } catch (e) { alert('Não foi possível ler ' + f.name); }
    }
    arq.value = ''; desenhaFotos(); dirty = true; if (atual) salvar(true);
  };
  lista.addEventListener('click', e => { const i = e.target.dataset.del; if (i === undefined || !confirm('Excluir esta foto?')) return; fotos.splice(+i, 1); desenhaFotos(); dirty = true; if (atual) salvar(true); });
  lista.addEventListener('input', e => { if (e.target.dataset.i !== undefined) { fotos[+e.target.dataset.i].legenda = e.target.value; dirty = true; if (atual) { clearTimeout(timer); timer = setTimeout(() => salvar(true), 1500); } } });

  // ---------- print ----------
  const TITLE0 = document.title;
  function ajustaTextareas() {
    $$('textarea').forEach(t => {
      t.classList.toggle('print-empty', !String(t.value || '').trim());
      t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px';
    });
  }
  function printMeta() {
    const num = valOf('num_laudo'), end = valOf('end'), dt = valOf('data_emissao');
    document.title = 'Laudo ' + (num || '') + (end ? ' - ' + end : '');
    const ph = $('#print-header');
    if (ph) ph.textContent = 'Laudo nº ' + (num || '—') + ' · ' + (end || '—') + ' · ' + (dt ? fmtDate(dt) : '');
    let pf = document.getElementById('print-footer');
    if (!pf) { pf = document.createElement('div'); pf.id = 'print-footer'; pf.className = 'print-only print-footer'; $('.folha').appendChild(pf); }
    pf.textContent = [valOf('ass_nome'), valOf('ass_reg'), valOf('ass_art')].filter(Boolean).join(' · ');
    [['data_emissao','data_emissao_fmt'],['data_vistoria','data_vistoria_fmt'],['vist_data','vist_data_fmt'],['enc_data','enc_data_fmt'],['data_ref_date','data_ref_fmt']].forEach(([a,b]) => {
      const src = F(a), dst = document.getElementById(b); if (src && dst) dst.textContent = src.value ? ' ' + fmtDate(src.value) : '';
    });
    $$('table[data-name=amostra] tbody tr').forEach(tr => {
      const inp = tr.querySelector('[data-k=data]');
      if (!inp) return;
      let sp = tr.querySelector('.print-date');
      if (!sp) { sp = document.createElement('span'); sp.className = 'print-date print-only'; inp.parentNode.appendChild(sp); }
      sp.textContent = inp.value ? fmtDate(inp.value) : '';
      inp.classList.add('print-hide-date');
    });
  }
  window.addEventListener('beforeprint', () => { document.body.classList.toggle('rascunho', selS.value !== 'final'); ajustaTextareas(); printMeta(); });
  window.addEventListener('afterprint', () => { document.title = TITLE0; });
  $('#b-pdf').onclick = async () => {
    if (!atual) salvar(false); else if (dirty) salvar(true);
    await atualizaHash();
    alert('Na janela de impressão, escolha "Salvar como PDF" como destino, tamanho A4 e marque "Elementos gráficos de plano de fundo" para manter as cores das tabelas.');
    printMeta();
    window.print();
  };

  // ---------- events ----------
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.name === 'd[cib]') el.value = String(el.value || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 9);
    if (el.dataset && el.dataset.k === 'vu') el.dataset.manual = String(el.value || '').trim() === '' ? '' : '1';
    if (el.dataset && ['q', 'fo', 'fa', 'fc', 'fp', 'fl', 'ft', 'fat'].includes(el.dataset.k)) el.dataset.auto = '';
    if (el.dataset && el.dataset.k === 'fat') el.dataset.manual = String(el.value || '').trim() === '' ? '' : '1';
    if (['d[c_a]', 'd[c_q]'].includes(el.name)) el.dataset.auto = '';
    if (['d[res_ext]', 'd[e_fund]', 'd[e_prec]', 'd[res_num]'].includes(el.name)) el.dataset.manual = String(el.value || '').trim() === '' ? '' : '1';
    dirty = true;
    if (atual) {
      clearTimeout(timer);
      const id = atual;
      timer = setTimeout(() => { if (atual === id && dirty) salvar(true); }, 1500);
    } else avisa('Não salvo — clique em Salvar.');
    tudo();
  });
  ['v_cen','v_min','v_max','v_unit','v_adotado'].forEach(n => {
    const e = F(n); if (!e) return;
    e.addEventListener('input', () => { e.dataset.manual = String(e.value || '').trim() === '' ? '' : '1'; });
  });
  ['f2','f4','rg2','rg3','rg4','rg5','rg6','rg_extrap_grau'].forEach(n => {
    const e = F(n); if (!e) return;
    e.addEventListener('change', () => { e.dataset.manual = '1'; });
  });
  document.addEventListener('change', () => { tudo(); });
  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { addRow(add.dataset.add); return; }
    if (e.target.classList.contains('del')) {
      const tr = e.target.closest('tr'), tb = tr.parentNode;
      if (tb.children.length > 1) { tr.remove(); renumber(); tudo(); }
    }
  });
  function sampleSnapshot() {
    const details = rowsOf('detalhes');
    return rowsOf('amostra').map((tr, i) => {
      const g = k => String((tr.querySelector('[data-k=' + k + ']') || {}).value || '');
      const d = details[i];
      const dg = k => d ? String((d.querySelector('[data-k=' + k + ']') || {}).value || '') : '';
      return {
        end: g('end'), fonte: g('fonte'), tipo: g('tipo'), data: g('data'),
        at: g('at'), ac: g('ac'), padrao: g('padrao'), conserv: g('conserv'),
        preco: g('preco'), vu: g('vu'),
        detalhes: { idade: dg('idade'), conserv: dg('conserv'), esquina: dg('esquina'), topografia: dg('topografia'), distancia: dg('distancia') }
      };
    }).filter(r => r.end || r.preco);
  }
  const compKey = r => [r.end, r.preco, r.data].join('|');
  $('#b-salvar-comp').onclick = () => {
    const arr = sampleSnapshot();
    if (!arr.length) { alert('Preencha os comparáveis antes de salvar no banco.'); return; }
    let bank = [];
    try { bank = JSON.parse(localStorage.getItem('comparaveis_v1') || '[]'); } catch (e) { bank = []; }
    const map = new Map((Array.isArray(bank) ? bank : []).map(x => [compKey(x), x]));
    arr.forEach(x => map.set(compKey(x), x));
    bank = [...map.values()];
    try { localStorage.setItem('comparaveis_v1', JSON.stringify(bank)); } catch (e) { /* quota */ }
    if (Server.mode && Server.key) {
      Server.req('/api/comparaveis', { method: 'PUT', body: JSON.stringify(bank) }).catch(() => {});
    }
    if ($('#comp-status')) $('#comp-status').textContent = bank.length + ' comparável(is) no banco.';
    avisa('Comparáveis salvos no banco.');
  };
  $('#b-carregar-comp').onclick = async () => {
    let bank = [];
    try { bank = JSON.parse(localStorage.getItem('comparaveis_v1') || '[]'); } catch (e) { bank = []; }
    if (Server.mode && Server.key) {
      try {
        const j = await Server.req('/api/comparaveis');
        if (Array.isArray(j.comparaveis) && j.comparaveis.length) {
          const map = new Map([...(Array.isArray(bank) ? bank : []), ...j.comparaveis].map(x => [compKey(x), x]));
          bank = [...map.values()];
        }
      } catch (e) { /* usa local */ }
    }
    if (!Array.isArray(bank) || !bank.length) { alert('Banco de comparáveis vazio. Salve alguns comparáveis primeiro.'); return; }
    const existing = new Set(sampleSnapshot().map(compKey));
    const add = bank.filter(r => !existing.has(compKey(r)));
    if (!add.length) { alert('Todos os comparáveis do banco já estão neste laudo.'); return; }
    const start = rowsOf('amostra').length;
    while (rowsOf('amostra').length < start + add.length) { if (!addRow('amostra', true)) break; }
    ensureRows('detalhes', start + add.length);
    const samples = rowsOf('amostra'), details = rowsOf('detalhes');
    const put = (tr, k, v) => { const e = tr && tr.querySelector('[data-k=' + k + ']'); if (e) e.value = v == null ? '' : v; };
    add.forEach((r, j) => {
      const tr = samples[start + j], d = details[start + j];
      ['end', 'fonte', 'tipo', 'data', 'at', 'ac', 'padrao', 'conserv', 'preco', 'vu'].forEach(k => put(tr, k, r[k]));
      if (d && r.detalhes) ['idade', 'conserv', 'esquina', 'topografia', 'distancia'].forEach(k => put(d, k, r.detalhes[k]));
    });
    renumber(); tudo();
    if ($('#comp-status')) $('#comp-status').textContent = add.length + ' comparável(is) carregado(s).';
    avisa(add.length + ' comparável(is) carregado(s) do banco.');
  };
  // ---------- importar comparáveis (CSV / colar do Excel) ----------
  function parseNumImport(v) {
    let s = String(v == null ? '' : v).trim().replace(/R\$\s?/gi, '').replace(/\s/g, '');
    if (!s) return '';
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || (s.includes(',') && s.includes('.'))) s = s.replace(/\./g, '').replace(',', '.');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = Number(s);
    return isFinite(n) ? String(n) : '';
  }
  function parseDataImport(v) {
    const s = String(v || '').trim(); if (!s) return '';
    let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    return '';
  }
  function splitCsvLine(line) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  function splitImportLinhas(text) {
    return String(text || '').replace(/^\ufeff/, '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      if (l.includes('\t')) return l.split('\t').map(c => c.trim());
      if (l.includes(';')) return l.split(';').map(c => c.replace(/^"|"$/g, '').trim());
      return splitCsvLine(l);
    });
  }
  function importarComparaveisTexto(texto) {
    const rows = splitImportLinhas(texto);
    if (!rows.length) return 0;
    const alias = {
      end: ['end', 'endereço', 'endereco', 'endereço / bairro', 'endereco / bairro', 'imóvel', 'imovel', 'logradouro'],
      fonte: ['fonte', 'fonte e contato', 'contato', 'fonte/contato'],
      tipo: ['tipo', 'tipo (oferta/venda)', 'natureza'],
      data: ['data', 'data da coleta', 'data coleta'],
      at: ['at', 'área terreno', 'area terreno', 'área terreno (m²)', 'area terreno (m2)', 'terreno', 'área do terreno (m²)'],
      ac: ['ac', 'área constr.', 'area constr', 'área construída', 'area construida', 'área construída (m²)', 'area construida (m2)', 'construída', 'construida'],
      padrao: ['padrao', 'padrão', 'padrão construtivo', 'padrao construtivo'],
      conserv: ['conserv', 'conservação', 'conservacao', 'estado', 'estado de conservação'],
      preco: ['preco', 'preço', 'preço (r$)', 'preco (r$)', 'valor', 'valor (r$)'],
      vu: ['vu', 'valor unitário', 'valor unitario', 'valor unitário (r$/m²)', 'valor unitario (r$/m2)', 'r$/m²']
    };
    const head = rows[0].map(x => String(x || '').toLowerCase().trim());
    const idx = {};
    Object.entries(alias).forEach(([k, arr]) => { const i = head.findIndex(h => arr.includes(h)); if (i >= 0) idx[k] = i; });
    const temHeader = Object.keys(idx).length >= 3;
    const cols = temHeader ? idx : { end: 0, fonte: 1, tipo: 2, data: 3, at: 4, ac: 5, padrao: 6, conserv: 7, preco: 8, vu: 9 };
    const linhas = (temHeader ? rows.slice(1) : rows).filter(r => r.some(c => String(c || '').trim() !== ''));
    if (!linhas.length) return 0;
    const normTipo = v => { const s = String(v || '').toLowerCase(); if (/oferta/.test(s)) return 'Oferta'; if (/venda|transa/.test(s)) return 'Venda'; return ''; };
    const normPadrao = v => { const s = String(v || '').toLowerCase(); if (/baixo|popular|m[ií]nimo/.test(s)) return 'Baixo'; if (/alto|luxo/.test(s)) return 'Alto'; if (/normal|m[eé]dio/.test(s)) return 'Normal'; return ''; };
    const cell = (r, k) => cols[k] === undefined ? '' : String(r[cols[k]] == null ? '' : r[cols[k]]).trim();
    let importados = 0;
    for (const r of linhas) {
      const end = cell(r, 'end'), preco = parseNumImport(cell(r, 'preco')), vuRaw = parseNumImport(cell(r, 'vu'));
      const at = parseNumImport(cell(r, 'at')), ac = parseNumImport(cell(r, 'ac'));
      if (!end && !preco && !vuRaw) continue;
      let tr = rowsOf('amostra').find(x => [...x.querySelectorAll('[data-k]')].every(e => String(e.value || '').trim() === ''));
      if (!tr) tr = addRow('amostra', true);
      if (!tr) break;
      const put = (k, v) => { const e = tr.querySelector('[data-k=' + k + ']'); if (e) e.value = v == null ? '' : String(v); };
      put('end', end); put('fonte', cell(r, 'fonte')); put('tipo', normTipo(cell(r, 'tipo')));
      put('data', parseDataImport(cell(r, 'data'))); put('at', at); put('ac', ac);
      put('padrao', normPadrao(cell(r, 'padrao'))); put('conserv', cell(r, 'conserv'));
      put('preco', preco);
      const vuEl = tr.querySelector('[data-k=vu]');
      if (vuEl) { vuEl.value = vuRaw; if (vuRaw) vuEl.dataset.manual = '1'; else delete vuEl.dataset.manual; }
      importados++;
    }
    if (importados) {
      ensureRows('detalhes', rowsOf('amostra').length);
      ensureRows('homog', rowsOf('amostra').length);
      renumber(); autoFactors(); tudo();
    }
    return importados;
  }
  $('#b-import-csv').onclick = () => $('#f-import-csv').click();
  $('#f-import-csv').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const n = importarComparaveisTexto(r.result);
        if (n) { avisa(n + ' comparável(is) importado(s) do arquivo.'); showToast(n + ' comparável(is) importado(s).'); }
        else alert('Nenhum comparável reconhecido no arquivo. Confira as colunas (end; fonte; tipo; data; at; ac; padrao; conserv; preco).');
      } catch (err) { alert('Não foi possível importar o arquivo: ' + err.message); }
      e.target.value = '';
    };
    r.readAsText(f, 'utf-8');
  };
  const fecharColar = () => { const m = document.getElementById('modal-colar'); if (m) m.hidden = true; };
  $('#b-colar-comp').onclick = () => {
    const m = document.getElementById('modal-colar'); if (!m) return;
    const err = document.getElementById('colar-erro'); if (err) err.textContent = '';
    m.hidden = false;
    setTimeout(() => { const t = document.getElementById('colar-texto'); if (t) t.focus(); }, 60);
  };
  document.getElementById('b-fechar-colar')?.addEventListener('click', fecharColar);
  document.getElementById('b-cancelar-colar')?.addEventListener('click', fecharColar);
  document.getElementById('b-confirmar-colar')?.addEventListener('click', () => {
    const txt = String((document.getElementById('colar-texto') || {}).value || '');
    const err = document.getElementById('colar-erro');
    if (!txt.trim()) { if (err) err.textContent = 'Cole as linhas dos comparáveis.'; return; }
    const n = importarComparaveisTexto(txt);
    if (!n) { if (err) err.textContent = 'Nenhum comparável reconhecido. Confira as colunas.'; return; }
    fecharColar();
    const ta = document.getElementById('colar-texto'); if (ta) ta.value = '';
    avisa(n + ' comparável(is) importado(s) do Excel.'); showToast(n + ' comparável(is) importado(s).');
  });

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function atualizaHash() {
    try {
      if (!crypto || !crypto.subtle) { alert('Hash indisponível neste contexto. Use HTTPS ou localhost.'); return; }
      const d = coletar();
      delete d.hash_integridade;
      const h = await sha256Hex(JSON.stringify(d));
      if (F('hash_integridade')) F('hash_integridade').value = h;
      const el = document.getElementById('hash-print');
      if (el) el.textContent = 'Hash SHA-256 do laudo: ' + h;
    } catch (e) { alert('Não foi possível gerar o hash: ' + e.message); }
  }
  $('#b-hash').onclick = () => atualizaHash();
  $('#b-calcular').onclick = () => calcularTudo();
  $('#b-ols').onclick = () => calcularTudo('estatistico');
  $('#b-buscar-modelos').onclick = buscarModelos;
  const modelosLista = document.getElementById('modelos-lista');
  if (modelosLista) modelosLista.addEventListener('click', e => { const b = e.target.closest('[data-usar-modelo]'); if (b) usarModelo(+b.dataset.usarModelo); });

  // ---------- exportar Word (.doc) ----------
  async function exportarWord() {
    try {
      if (!atual) salvar(false); else if (dirty) salvar(true);
      await atualizaHash();
      const src = document.querySelector('.folha'); if (!src) return;
      const clone = src.cloneNode(true);
      clone.querySelectorAll('.noprint, .form-summary, .hero-meta, .hero-logo, .toast, .login-gate, template').forEach(e => e.remove());
      const srcCtrls = [...src.querySelectorAll('input, select, textarea')].filter(a => !a.closest('.noprint') && !a.closest('.form-summary'));
      const clnCtrls = [...clone.querySelectorAll('input, select, textarea')];
      for (let i = 0; i < srcCtrls.length; i++) {
        const a = srcCtrls[i], b = clnCtrls[i]; if (!b) continue;
        if (a.type === 'hidden') { b.remove(); continue; }
        if (a.type === 'radio') {
          const lab = a.closest('label');
          if (lab) {
            const labClone = b.closest('label');
            const txt = lab.textContent.replace(/☐|☑/g, '').trim();
            if (labClone) labClone.innerHTML = (a.checked ? '☑' : '☐') + ' ' + esc(txt);
            else b.replaceWith(document.createTextNode((a.checked ? '☑' : '☐') + ' ' + txt));
          } else b.replaceWith(document.createTextNode(a.checked ? '☑' : '☐'));
          continue;
        }
        if (a.type === 'checkbox') { b.replaceWith(document.createTextNode(a.checked ? '☑' : '☐')); continue; }
        if (a.tagName === 'SELECT') { const opt = a.options[a.selectedIndex]; b.replaceWith(document.createTextNode(opt ? opt.textContent.trim() : '')); continue; }
        if (a.tagName === 'TEXTAREA') { const d = document.createElement('div'); d.style.whiteSpace = 'pre-wrap'; d.textContent = a.value || ''; b.replaceWith(d); continue; }
        let val = a.value || '';
        if (a.type === 'date') val = fmtDate(val);
        b.replaceWith(document.createTextNode(val));
      }
      const logoAbs = new URL('logo.png', location.href).href;
      for (const img of [...clone.querySelectorAll('img')]) {
        const s = img.getAttribute('src') || '';
        if (/logo\.png/i.test(s)) {
          try { const r = await fetch(logoAbs); const bl = await r.blob(); img.src = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(bl); }); } catch (e) { img.remove(); }
        }
      }
      for (const svg of [...clone.querySelectorAll('svg')]) {
        try {
          const xml = new XMLSerializer().serializeToString(svg);
          const b64 = btoa(unescape(encodeURIComponent(xml)));
          const png = await new Promise((ok, err) => {
            const im = new Image();
            im.onload = () => { try { const vb = (svg.getAttribute('viewBox') || '0 0 640 280').split(/\s+/).map(Number); const c = document.createElement('canvas'); c.width = (vb[2] || 640) * 2; c.height = (vb[3] || 280) * 2; const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); } catch (e) { err(e); } };
            im.onerror = err; im.src = 'data:image/svg+xml;base64,' + b64;
          });
          const img = document.createElement('img'); img.src = png; img.width = 640; img.style.maxWidth = '100%'; svg.replaceWith(img);
        } catch (e) { svg.remove(); }
      }
      const titulo = 'Laudo ' + (valOf('num_laudo') || '') + (valOf('end') ? ' - ' + valOf('end') : '');
      const css = 'body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#111;line-height:1.4} h1{font-size:16pt;color:#1F3864} h2{font-size:13pt;color:#1F3864;border-bottom:1px solid #1F3864;padding-bottom:2px} h3{font-size:12pt;color:#1F3864} h4{font-size:11pt;color:#1F3864} table.t{border-collapse:collapse;width:100%;margin:6px 0} table.t td,table.t th{border:1px solid #8a94a6;padding:4px 6px;vertical-align:top} table.t th{background:#eef2f7} .formula{background:#f2f4f7;border-left:3px solid #1F3864;padding:6px 8px;font-family:Consolas,monospace;margin:6px 0} .grafico{margin:8px 0;page-break-inside:avoid} .grafico figcaption{font-size:9pt;color:#475467;font-weight:bold} .fotos{display:block} .foto{display:inline-block;width:48%;margin:4px 1%;vertical-align:top} .foto img{max-width:100%;height:auto} .foto-meta{font-size:8pt;color:#475467} .ajuda,.nota{font-size:9pt;color:#475467} .badge{font-weight:bold} .print-only{display:block} .folha{max-width:none;padding:0}';
      const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>' + css + '</style></head><body>' + clone.innerHTML + '</body></html>';
      baixa(slug(titulo) + '.doc', '\ufeff' + html, 'application/msword');
      avisa('Word exportado (.doc).');
    } catch (e) { alert('Não foi possível exportar o Word: ' + e.message); }
  }
  $('#b-word').onclick = exportarWord;
  $('#b-copiar-homog').onclick = () => {
    const samples = rowsOf('amostra').filter(tr => String(tr.querySelector('[data-k=vu]')?.value || '').trim() !== '');
    if (!samples.length) { alert('Preencha os valores unitários da amostra primeiro.'); return; }
    let homog = rowsOf('homog');
    if (homog.some(tr => String(tr.querySelector('[data-k=q]')?.value || '').trim() !== '') && !confirm('Substituir os valores unitários já lançados na homogeneização?')) return;
    while (homog.length < samples.length) { addRow('homog', true); homog = rowsOf('homog'); }
    samples.forEach((s, i) => {
      const tr = homog[i]; if (!tr) return;
      const q = s.querySelector('[data-k=vu]')?.value || '';
      const tipo = s.querySelector('[data-k=tipo]')?.value || '';
      tr.querySelector('[data-k=q]').value = q;
      const fo = tr.querySelector('[data-k=fo]');
      if (fo && String(fo.value).trim() === '') fo.value = tipo === 'Oferta' ? '0.90' : '1.00';
    });
    renumber(); tudo();
    avisa('Valores unitários copiados para a homogeneização. Confira os fatores.');
  };
  $('#b-chauvenet').onclick = detectChauvenet;

  // ---------- índices oficiais (BCB) e CUB (Sinduscon-MG) ----------
  const INDICE_SERIES = {
    'IPCA / IBGE':  { key: 'ipca',  codigo: 433, nome: 'IPCA/IBGE',   fonte: 'BCB SGS 433' },
    'IGP-M / FGV':  { key: 'igpm',  codigo: 189, nome: 'IGP-M/FGV',   fonte: 'BCB SGS 189' },
    'INCC / FGV':   { key: 'incc',  codigo: 192, nome: 'INCC-DI/FGV', fonte: 'BCB SGS 192' },
    'IGP-DI / FGV': { key: 'igpdi', codigo: 190, nome: 'IGP-DI/FGV',  fonte: 'BCB SGS 190' }
  };
  const MESES_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesLabel = ym => { const m = String(ym || '').match(/^(\d{4})-(\d{2})$/); return m ? MESES_PT[+m[2] - 1] + '/' + m[1] : String(ym || ''); };
  const addMes = (ym, n) => { const [y, m] = String(ym).split('-').map(Number); const t = y * 12 + (m - 1) + n; return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0'); };
  let INDICES = null;
  async function carregarIndices(forcar) {
    if (INDICES && !forcar) return INDICES;
    try {
      const r = await fetch('indices.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      INDICES = await r.json();
    } catch (e) { /* mantém o que houver */ }
    atualizaStatusIndices();
    return INDICES;
  }
  function atualizaStatusIndices() {
    const el = document.getElementById('indices-status');
    if (!el) return;
    if (!INDICES) { el.textContent = 'Índices offline: a busca ao vivo no BCB será usada.'; return; }
    const dt = INDICES.atualizado_em ? new Date(INDICES.atualizado_em).toLocaleDateString('pt-BR') : '';
    const cub = INDICES.cub ? ' · CUB ' + mesLabel(INDICES.cub.mes) + ' (' + INDICES.cub.fonte + ')' : '';
    const sinapi = INDICES.sinapi ? ' · SINAPI ' + mesLabel(INDICES.sinapi.mes) + ' (' + INDICES.sinapi.fonte + ')' : '';
    el.textContent = 'Índices de ' + dt + cub + sinapi + '.';
  }
  async function buscarSerieBCB(codigo) {
    const hoje = new Date();
    const ini = new Date(2015, 0, 1);
    const fmt = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const r = await fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.' + codigo + '/dados?formato=json&dataInicial=' + fmt(ini) + '&dataFinal=' + fmt(hoje), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const arr = await r.json();
    const out = {};
    (arr || []).forEach(it => {
      const m = String(it.data || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (!m) return;
      const v = Number(String(it.valor || '').replace(',', '.'));
      if (isFinite(v)) out[m[3] + '-' + m[2]] = v;
    });
    return out;
  }
  function fatorAcumulado(serie, mesIni, mesFim) {
    let f = 1, meses = 0, usadoAte = mesIni, faltou = false;
    for (let m = addMes(mesIni, 1); m <= mesFim; m = addMes(m, 1)) {
      if (serie[m] === undefined) { faltou = true; break; }
      f *= (1 + serie[m] / 100); meses++; usadoAte = m;
    }
    return { fator: f, meses, usadoAte, faltou };
  }
  async function atualizarIndice() {
    const sel = F('indice');
    const escolha = sel ? sel.value : '';
    const map = INDICE_SERIES[escolha];
    if (!map) { alert('Escolha um índice de atualização (IPCA, IGP-M, INCC ou IGP-DI) na seção 5.1.'); return; }
    const ref = String(valOf('data_ref_date') || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ref)) { alert('Informe a data de referência da avaliação (seção 5.1).'); return; }
    const btn = document.getElementById('b-atualizar-indice');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Buscando índice…'; }
    try {
      let serie = null, origem = '';
      try { serie = await buscarSerieBCB(map.codigo); origem = 'BCB ao vivo'; } catch (e) { serie = null; }
      if (!serie || !Object.keys(serie).length) {
        const ind = await carregarIndices();
        if (ind && ind.series && ind.series[map.key]) { serie = ind.series[map.key]; origem = 'indices.json'; }
      }
      if (!serie || !Object.keys(serie).length) throw new Error('não foi possível obter a série do índice');
      const samples = rowsOf('amostra');
      ensureRows('homog', samples.length);
      const hs = rowsOf('homog');
      let aplicados = 0, semData = 0, primeiro = '', ultimo = '';
      samples.forEach((s, i) => {
        const dt = String((s.querySelector('[data-k=data]') || {}).value || '').slice(0, 7);
        const h = hs[i]; if (!h) return;
        const inp = h.querySelector('[data-k=fat]'); if (!inp) return;
        if (!/^\d{4}-\d{2}$/.test(dt)) { semData++; return; }
        const r = fatorAcumulado(serie, dt, ref);
        inp.value = r.fator.toFixed(4);
        inp.dataset.auto = '1';
        delete inp.dataset.manual;
        aplicados++;
        if (!primeiro || dt < primeiro) primeiro = dt;
        if (!ultimo || r.usadoAte > ultimo) ultimo = r.usadoAte;
      });
      if (!aplicados) { alert('Preencha a data dos comparáveis na tabela 5 para calcular a atualização.'); return; }
      const fonte = map.nome + ' (' + map.fonte + ', ' + origem + ') — ' + mesLabel(primeiro) + ' a ' + mesLabel(ultimo) + (ultimo < ref ? ' (último índice disponível)' : '');
      if (F('indice_fonte')) F('indice_fonte').value = fonte;
      autoFactors();
      tudo();
      avisa(aplicados + ' comparável(is) atualizado(s) pelo ' + map.nome + (semData ? '; ' + semData + ' sem data.' : '.'));
    } catch (e) {
      alert('Não foi possível atualizar pelo índice: ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || 'Atualizar comparáveis pelo índice'; }
    }
  }
  async function buscarCubAuto() {
    const btn = document.getElementById('b-buscar-cub');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Buscando CUB…'; }
    try {
      const ind = await carregarIndices(true);
      const cub = ind && ind.cub;
      if (!cub || !cub.residencial) throw new Error('indices.json sem dados do CUB (rode scripts/atualizar-indices.mjs)');
      const padrao = String(valOf('padrao_constr') || 'Normal').toLowerCase();
      const chave = /baixo|popular|m[ií]nimo/.test(padrao) ? 'baixo' : /alto|luxo/.test(padrao) ? 'alto' : 'normal';
      const proj = cub.projeto_padrao || 'R-8';
      const tab = cub.residencial[chave] || {};
      const valor = tab[proj] != null ? tab[proj] : (tab['R-8'] != null ? tab['R-8'] : Object.values(tab).find(v => typeof v === 'number'));
      if (!(valor > 0)) throw new Error('valor do CUB não encontrado para o padrão ' + chave);
      if (F('cub')) { F('cub').value = String(valor); delete F('cub').dataset.manual; }
      if (F('cub_mes')) F('cub_mes').value = cub.mes || '';
      if (F('cub_fonte')) F('cub_fonte').value = (cub.fonte || 'Sinduscon-MG') + ' — ' + proj + ' ' + chave + ' (' + (cub.mes || '') + ')';
      const st = document.getElementById('cub-status');
      if (st) st.innerHTML = 'CUB de ' + esc(mesLabel(cub.mes)) + ' (' + esc(cub.fonte || '') + ', ' + esc(proj) + ' ' + esc(chave) + '): R$ ' + fmtNum(valor, 2) + '/m². <a href="' + esc(cub.pdf || 'https://sinduscon-mg.org.br/cub/') + '" target="_blank" rel="noopener">Ver tabela oficial (PDF)</a>';
      avisa('CUB preenchido: R$ ' + fmtNum(valor, 2) + '/m² (' + mesLabel(cub.mes) + ', ' + (cub.fonte || '') + ', ' + proj + ' ' + chave + ').');
      tudo();
    } catch (e) {
      alert('Não foi possível buscar o CUB: ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || 'Buscar CUB (Sinduscon-MG)'; }
    }
  }
  async function buscarSinapiAuto() {
    const btn = document.getElementById('b-buscar-sinapi');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Buscando SINAPI…'; }
    try {
      const ind = await carregarIndices(true);
      const s = ind && ind.sinapi;
      if (!s || !s.com_desoneracao) throw new Error('indices.json sem dados do SINAPI (rode scripts/atualizar-indices.mjs)');
      const valor = s.com_desoneracao.valor_m2;
      if (!(valor > 0)) throw new Error('valor do SINAPI não encontrado');
      if (F('cub')) { F('cub').value = String(valor); delete F('cub').dataset.manual; }
      if (F('cub_mes')) F('cub_mes').value = s.mes || '';
      if (F('cub_fonte')) F('cub_fonte').value = (s.fonte || 'SINAPI/IBGE') + ' — ' + (s.estado || 'MG') + ' (com desoneração, ' + (s.mes || '') + ')';
      const st = document.getElementById('cub-status');
      if (st) st.innerHTML = 'SINAPI de ' + esc(mesLabel(s.mes)) + ' (' + esc(s.fonte || '') + '/' + esc(s.estado || 'MG') + '): com desoneração R$ ' + fmtNum(valor, 2) + '/m²; sem desoneração R$ ' + fmtNum(s.sem_desoneracao ? s.sem_desoneracao.valor_m2 : NaN, 2) + '/m². <a href="https://sidra.ibge.gov.br/tabela/2296" target="_blank" rel="noopener">Ver tabela oficial (IBGE)</a>';
      avisa('SINAPI preenchido: R$ ' + fmtNum(valor, 2) + '/m² (' + mesLabel(s.mes) + ', ' + (s.fonte || 'SINAPI/IBGE') + '/' + (s.estado || 'MG') + ', com desoneração).');
      tudo();
    } catch (e) {
      alert('Não foi possível buscar o SINAPI: ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || 'Buscar SINAPI (IBGE-MG)'; }
    }
  }
  const bAtualizarIndice = document.getElementById('b-atualizar-indice');
  if (bAtualizarIndice) bAtualizarIndice.onclick = atualizarIndice;
  const bBuscarCub = document.getElementById('b-buscar-cub');
  if (bBuscarCub) bBuscarCub.onclick = buscarCubAuto;
  const bBuscarSinapi = document.getElementById('b-buscar-sinapi');
  if (bBuscarSinapi) bBuscarSinapi.onclick = buscarSinapiAuto;

  $('#b-cub').onclick = () => {
    const cub = N('cub'), area = N('cub_area'), fator = isFinite(N('cub_fator')) ? N('cub_fator') : 1;
    if (!(cub > 0) || !(area > 0)) { alert('Informe o CUB e a área para calcular a reedificação.'); return; }
    if (F('rh_vr')) F('rh_vr').value = (cub * area * fator).toFixed(2);
    if (F('idade_efetiva') && F('rh_idade') && !F('rh_idade').value) F('rh_idade').value = F('idade_efetiva').value;
    if (F('vida_util') && F('rh_vida') && !F('rh_vida').value) F('rh_vida').value = F('vida_util').value;
    if (F('heidecke') && F('rh_estado') && !F('rh_estado').value) F('rh_estado').value = F('heidecke').value;
    tudo();
    alert('Valor de reedificação calculado: ' + fmtBRL(cub * area * fator));
  };
  $('#b-rh-usar').onclick = () => {
    const r = rossCalc();
    if (!r) { alert('Preencha valor de reedificação, idade, vida útil e estado Heidecke.'); return; }
    if (F('c_b')) F('c_b').value = r.dep.toFixed(2);
    if (F('c_a') && !N('c_a') && N('area_constr_num') > 0) F('c_a').value = String(N('area_constr_num'));
    tudo();
    alert('V_benfeitorias preenchido com ' + fmtBRL(r.dep) + '. Confira se o valor unitário adotado é de terreno, para não duplicar a construção.');
  };

  $('#b-novo').onclick = () => { abrir(''); setView('form'); atualizaLista(); };
  selL.onchange = () => { if (!abrir(selL.value)) selL.value = atual || ''; };
  $('#b-salvar').onclick = () => salvar(false);
  selS.onchange = () => { document.body.classList.toggle('rascunho', selS.value !== 'final'); if (atual) { salvar(true); } dirty = true; if (typeof syncResumo === 'function') syncResumo(); };
  $('#b-del').onclick = () => excluirLaudo(atual);
  form.addEventListener('input', e => {
    if (!e.target.closest('.folha')) return;
    dirty = true;
    if (atual) {
      clearTimeout(timer);
      const id = atual;
      timer = setTimeout(() => { if (atual === id && dirty) salvar(true); }, 1500);
    }
  });

  // ===================== views / módulos =====================
  let currentView = 'form';
  let usuariosCache = [];
  let toastTimer = null;

  function showToast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function fmtDataHora(v) {
    if (!v) return '—';
    const d = new Date(v);
    if (!isFinite(d.getTime())) return String(v);
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  const VIEW_TITLES = { dashboard: 'Dashboard', laudos: 'Laudos', metodos: 'Avaliações — métodos e pareceres', referenciais: 'Banco de comparáveis e polos', obras: 'Obras', vistorias: 'Vistorias e Inspeções', clientes: 'Clientes', imoveis: 'Imóveis', documentos: 'Documentos', financeiro: 'Financeiro', form: 'Laudo de Avaliação', solicitacoes: 'Solicitações', usuarios: 'Usuários', config: 'Configurações' };
  function setView(name) {
    currentView = name;
    document.body.dataset.view = name;
    document.querySelectorAll('.view').forEach(v => { v.hidden = v.dataset.view !== name; });
    document.querySelectorAll('.module-link').forEach(a => a.classList.toggle('active', a.dataset.view === name));
    const tt = document.querySelector('.topbar-title');
    if (tt) tt.textContent = VIEW_TITLES[name] || 'Laudo de Avaliação';
    const nm = document.getElementById('nav-mobile'); if (nm) nm.value = '';
    if (name === 'laudos') renderLaudos();
    if (name === 'solicitacoes') renderSolicitacoes();
    if (name === 'usuarios') renderUsuarios();
    if (window.PlataformaViews && typeof window.PlataformaViews[name] === 'function') {
      try { window.PlataformaViews[name](); } catch (e) { console.error(e); }
    }
    if (name === 'form') setTimeout(() => { if (typeof window.__updateNav === 'function') window.__updateNav(); }, 90);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderLaudos() {
    const box = document.getElementById('laudos-lista');
    if (!box) return;
    const db = ler();
    const arr = Object.keys(db).map(id => {
      const l = db[id] || {}, d = l.dados || {};
      return {
        id, nome: l.nome || 'Sem número', status: l.status || 'rascunho', atualizado: l.atualizado || '',
        num: d.num_laudo || '', cli: d.solicitante || '', end: d.end || '', valor: d.res_num || ''
      };
    }).sort((a, b) => String(b.atualizado).localeCompare(String(a.atualizado)));
    const term = String((document.getElementById('laudo-busca') || {}).value || '').toLowerCase().trim();
    const status = String((document.getElementById('laudo-filtro') || {}).value || '');
    const filtered = arr.filter(x => (!status || x.status === status) && (!term || [x.nome, x.num, x.cli, x.end].join(' ').toLowerCase().includes(term)));
    const drafts = arr.filter(x => x.status !== 'final').length;
    const finals = arr.filter(x => x.status === 'final').length;
    const valued = arr.filter(x => String(x.valor || '').trim() !== '').length;
    const stats = document.getElementById('laudos-stats');
    if (stats) stats.innerHTML =
      '<div class="stat"><div class="stat-label">Total de laudos</div><div class="stat-value">' + arr.length + '</div><div class="stat-note">salvos neste painel</div></div>' +
      '<div class="stat"><div class="stat-label">Rascunhos</div><div class="stat-value">' + drafts + '</div><div class="stat-note">em elaboração</div></div>' +
      '<div class="stat"><div class="stat-label">Finalizados</div><div class="stat-value">' + finals + '</div><div class="stat-note">prontos para entrega</div></div>' +
      '<div class="stat"><div class="stat-label">Com valor calculado</div><div class="stat-value">' + valued + '</div><div class="stat-note">valor final preenchido</div></div>';
    const count = document.getElementById('laudo-count');
    if (count) count.textContent = filtered.length + ' de ' + arr.length + ' laudo(s)';
    if (!filtered.length) {
      box.innerHTML = '<div class="empty"><strong>' + (arr.length ? 'Nenhum laudo encontrado' : 'Nenhum laudo salvo ainda') + '</strong>' +
        '<p>' + (arr.length ? 'Ajuste a busca ou o filtro de status.' : 'Crie o primeiro laudo para começar a usar o sistema.') + '</p>' +
        (arr.length ? '' : '<button type="button" data-new>+ Novo laudo</button>') + '</div>';
      return;
    }
    box.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Laudo</th><th>Cliente / imóvel</th><th>Status</th><th>Atualizado</th><th>Valor final</th><th></th></tr></thead><tbody>' +
      filtered.map(x => {
        const cls = x.status === 'final' ? 'final' : 'draft';
        const label = x.status === 'final' ? 'Final' : 'Rascunho';
        return '<tr>' +
          '<td><div class="row-title">' + esc(x.nome) + '</div><div class="row-sub">' + esc(x.num || x.id) + '</div></td>' +
          '<td><div class="row-title">' + esc(x.cli || '—') + '</div><div class="row-sub">' + esc(x.end || '') + '</div></td>' +
          '<td><span class="status-badge ' + cls + '">' + label + '</span></td>' +
          '<td>' + fmtDataHora(x.atualizado) + '</td>' +
          '<td>' + esc(x.valor || '—') + '</td>' +
          '<td><div class="row-actions"><button type="button" class="sec" data-open="' + esc(x.id) + '">Abrir</button><button type="button" class="btn-danger" data-del="' + esc(x.id) + '">Excluir</button></div></td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function abrirLaudo(id) {
    if (abrir(id)) { setView('form'); atualizaLista(); }
  }

  function excluirLaudo(id) {
    if (!id) return;
    if (!confirm('Excluir este laudo? A cópia local e a cópia na nuvem serão removidas.')) return;
    const db = ler(); delete db[id]; gravar(db);
    if (Server.mode && Server.key) {
      Server.req('/api/laudos/' + encodeURIComponent(id), { method: 'DELETE' })
        .catch(() => showToast('Excluído localmente; sincronize para confirmar na nuvem.'));
    }
    if (atual === id) {
      if (timer) { clearTimeout(timer); timer = null; }
      dirty = false;
      atual = null;
      abrir('');
    }
    atualizaLista();
    if (currentView === 'laudos') renderLaudos();
    showToast('Laudo excluído.');
  }

  async function renderSolicitacoes() {
    const box = document.getElementById('solicitacoes-lista');
    if (!box) return;
    if (!Server.mode || !Server.key) {
      box.innerHTML = '<div class="empty"><strong>Entre na nuvem para ver as solicitações</strong><p>O cliente envia o formulário online; aqui você importa os dados para o laudo.</p><button type="button" id="b-sol-login">Entrar na nuvem</button></div>';
      return;
    }
    box.innerHTML = '<div class="empty">Carregando solicitações…</div>';
    try {
      const j = await Server.req('/api/solicitacoes');
      const list = j.solicitacoes || [];
      if (!list.length) {
        box.innerHTML = '<div class="empty"><strong>Nenhuma solicitação recebida</strong><p>Gere o link do cliente em um laudo e envie para ele preencher.</p><button type="button" class="sec" data-form>Ir para o formulário</button></div>';
        return;
      }
      box.innerHTML = '<div class="sol-grid">' + list.map(s => {
        const data = fmtDataHora(s.recebido_em || s.criado_em);
        return '<article class="sol-card">' +
          '<div class="sol-head"><div><b>' + esc(s.nome || 'Sem nome') + '</b><span>' + esc(s.token) + '</span></div><span class="status-badge draft">' + (s.fotos || 0) + ' foto(s)</span></div>' +
          '<div class="sol-meta">' + esc(s.endereco || 'Endereço não informado') + '</div>' +
          '<div class="sol-meta">' + esc(s.contato || 'Sem contato') + ' · ' + data + '</div>' +
          '<div class="sol-meta">' + (s.documentos || 0) + ' documento(s) anexado(s)</div>' +
          '<div class="sol-actions"><button type="button" data-import="' + esc(s.token) + '">Importar</button><button type="button" class="btn-danger" data-del="' + esc(s.token) + '">Excluir</button></div>' +
          '</article>';
      }).join('') + '</div>';
    } catch (e) {
      box.innerHTML = '<div class="empty"><strong>Não foi possível carregar</strong><p>' + esc(e.message) + '</p><button type="button" class="sec" id="b-sol-login">Entrar na nuvem</button></div>';
    }
  }

  async function importarSolicitacao(token) {
    try {
      const full = await Server.req('/api/solicitacoes/' + encodeURIComponent(token));
      if (full && full.solicitacao) {
        aplicarSolicitacao(full.solicitacao);
        setView('form');
        showToast('Solicitação importada. Confira os dados e complete a vistoria.');
      }
    } catch (e) {
      alert('Falha ao importar a solicitação: ' + e.message);
    }
  }

  async function excluirSolicitacao(token) {
    if (!token || !confirm('Excluir esta solicitação da nuvem?')) return;
    try {
      await Server.req('/api/solicitacoes/' + encodeURIComponent(token), { method: 'DELETE' });
      showToast('Solicitação excluída.');
      renderSolicitacoes();
    } catch (e) { alert('Falha ao excluir: ' + e.message); }
  }

  async function renderUsuarios() {
    const box = document.getElementById('usuarios-lista');
    if (!box) return;
    if (!Server.mode || !Server.key) {
      box.innerHTML = '<div class="empty"><strong>Entre na nuvem para gerenciar a equipe</strong><p>O cadastro de usuários fica disponível após o login.</p><button type="button" id="b-usuarios-login">Entrar na nuvem</button></div>';
      return;
    }
    box.innerHTML = '<div class="empty">Carregando usuários…</div>';
    try {
      const j = await Server.req('/api/usuarios');
      const list = j.usuarios || [];
      usuariosCache = list;
      if (!list.length) {
        box.innerHTML = '<div class="empty"><strong>Nenhum usuário cadastrado</strong><p>Cadastre a equipe do escritório para manter os contatos organizados.</p><button type="button" data-new-user>+ Novo usuário</button></div>';
        return;
      }
      box.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Usuário</th><th>Cargo</th><th>Telefone</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(u => {
          const active = u.status !== 'inativo';
          return '<tr>' +
            '<td><div class="row-title">' + esc(u.nome || 'Sem nome') + '</div><div class="row-sub">' + esc(u.email || 'sem e-mail') + '</div></td>' +
            '<td>' + esc(u.cargo || '—') + '</td>' +
            '<td>' + esc(u.telefone || '—') + '</td>' +
            '<td><span class="status-badge ' + (active ? 'final' : 'draft') + '">' + (active ? 'Ativo' : 'Inativo') + '</span></td>' +
            '<td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(u.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(u.id) + '">Excluir</button></div></td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
    } catch (e) {
      box.innerHTML = '<div class="empty"><strong>Não foi possível carregar</strong><p>' + esc(e.message) + '</p><button type="button" class="sec" id="b-usuarios-login">Entrar na nuvem</button></div>';
    }
  }

  function abrirModalUsuario(u) {
    const modal = document.getElementById('modal-usuario');
    if (!modal) return;
    const val = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    val('usuario-id', u && u.id);
    val('usuario-nome', u && u.nome);
    val('usuario-email', u && u.email);
    val('usuario-telefone', u && u.telefone);
    const cargo = document.getElementById('usuario-cargo');
    if (cargo) {
      if (u && u.cargo && ![...cargo.options].some(o => o.value === u.cargo)) {
        const o = document.createElement('option'); o.value = u.cargo; o.textContent = u.cargo; cargo.appendChild(o);
      }
      cargo.value = (u && u.cargo) || 'Engenheiro(a)';
    }
    const status = document.getElementById('usuario-status');
    if (status) status.value = (u && u.status) || 'ativo';
    const title = document.getElementById('usuario-titulo');
    if (title) title.textContent = u && u.id ? 'Editar usuário' : 'Novo usuário';
    const err = document.getElementById('usuario-erro');
    if (err) err.textContent = '';
    modal.hidden = false;
    setTimeout(() => { const el = document.getElementById('usuario-nome'); if (el) el.focus(); }, 60);
  }

  function fecharModalUsuario() {
    const modal = document.getElementById('modal-usuario');
    if (modal) modal.hidden = true;
  }

  async function salvarUsuario() {
    const err = document.getElementById('usuario-erro');
    const nome = String((document.getElementById('usuario-nome') || {}).value || '').trim();
    if (!nome) { if (err) err.textContent = 'Informe o nome do usuário.'; return; }
    if (!Server.mode || !Server.key) { if (err) err.textContent = 'Entre na nuvem para salvar.'; return; }
    const id = String((document.getElementById('usuario-id') || {}).value || '');
    const payload = {
      nome,
      email: String((document.getElementById('usuario-email') || {}).value || '').trim(),
      telefone: String((document.getElementById('usuario-telefone') || {}).value || '').trim(),
      cargo: (document.getElementById('usuario-cargo') || {}).value || '',
      status: (document.getElementById('usuario-status') || {}).value || 'ativo'
    };
    if (id) payload.id = id;
    const btn = document.getElementById('b-salvar-usuario');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Salvando…'; }
    try {
      await Server.req('/api/usuarios', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      fecharModalUsuario();
      showToast(id ? 'Usuário atualizado.' : 'Usuário cadastrado.');
      renderUsuarios();
    } catch (e) {
      if (err) err.textContent = e.message || 'Não foi possível salvar.';
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || 'Salvar usuário'; }
    }
  }

  async function excluirUsuario(id) {
    if (!id || !confirm('Excluir este usuário do cadastro da equipe?')) return;
    try {
      await Server.req('/api/usuarios/' + encodeURIComponent(id), { method: 'DELETE' });
      showToast('Usuário excluído.');
      renderUsuarios();
    } catch (e) { alert('Falha ao excluir: ' + e.message); }
  }

  function initViews() {
    document.querySelectorAll('.module-link').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      setView(a.dataset.view || 'form');
    }));
    document.querySelectorAll('#nav-secoes a').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const id = String(a.getAttribute('href') || '').replace('#', '');
      setView('form');
      setTimeout(() => { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 100);
    }));
    document.getElementById('b-novo-laudo')?.addEventListener('click', () => { abrir(''); setView('form'); atualizaLista(); });
    document.querySelectorAll('[data-metodo]').forEach(b => b.addEventListener('click', () => {
      if (window.MetodosModulo) { window.MetodosModulo.novo(b.dataset.metodo || null); setView('metodos'); }
    }));
    document.getElementById('b-laudos-sync')?.addEventListener('click', () => document.getElementById('b-sync')?.click());
    document.getElementById('laudo-busca')?.addEventListener('input', renderLaudos);
    document.getElementById('laudo-filtro')?.addEventListener('change', renderLaudos);
    document.getElementById('laudos-lista')?.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-new')) { abrir(''); setView('form'); atualizaLista(); return; }
      if (b.dataset.open) abrirLaudo(b.dataset.open);
      if (b.dataset.del) excluirLaudo(b.dataset.del);
    });
    document.getElementById('b-sol-refresh')?.addEventListener('click', renderSolicitacoes);
    document.getElementById('solicitacoes-lista')?.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'b-sol-login') { showLoginGate(); return; }
      if (b.hasAttribute('data-form')) { setView('form'); return; }
      if (b.dataset.import) importarSolicitacao(b.dataset.import);
      if (b.dataset.del) excluirSolicitacao(b.dataset.del);
    });
    document.getElementById('usuarios-lista')?.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'b-usuarios-login') { showLoginGate(); return; }
      if (b.hasAttribute('data-new-user')) { abrirModalUsuario(null); return; }
      if (b.dataset.edit) { const u = usuariosCache.find(x => x.id === b.dataset.edit); abrirModalUsuario(u); }
      if (b.dataset.del) excluirUsuario(b.dataset.del);
    });
    document.getElementById('b-novo-usuario')?.addEventListener('click', () => {
      if (!Server.mode || !Server.key) { showLoginGate(); return; }
      abrirModalUsuario(null);
    });
    document.getElementById('b-fechar-usuario')?.addEventListener('click', fecharModalUsuario);
    document.getElementById('b-cancelar-usuario')?.addEventListener('click', fecharModalUsuario);
    document.getElementById('b-salvar-usuario')?.addEventListener('click', salvarUsuario);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !document.getElementById('modal-usuario')?.hidden) fecharModalUsuario();
    });
    document.addEventListener('laudos:sync', () => { if (currentView === 'laudos') renderLaudos(); });
    setView('laudos');
  }

  // ---------- init ----------
  const hoje = todayISO();
  ['data_emissao', 'enc_data', 'data_ref_date'].forEach(n => { const e = F(n); if (e && !e.value) e.value = hoje; });
  ['st_n_col','st_n_uti','st_n_excl','st_media','st_s','st_cv','st_ic_min','st_ic_max','st_ca_min','st_ca_max','st_amp','st_grau','st_zcrit','c_total','r_amp','p_amp','p_grau','f_grau','f_pts','rg_grau','rg_pts'].forEach(n => { const e = F(n); if (e) e.readOnly = true; });
  DEFAULTS = coletar();
  renumber();
  atualizaLista();
  document.body.classList.add('rascunho');
  tudo();
  avisa('');
  initViews();
  carregarIndices();

  (async () => {
    try {
      const online = await Server.init();
      updateAuthMenu();
      if (!online) { setServerStatus(false); return; }
      if (Server.key) {
        setServerStatus(true);
        avisa((Server.cloud ? 'Nuvem conectada' : 'Servidor conectado') + '. Use “Sincronizar” e “Solicitações online”.');
        return;
      }
      setServerStatus(false);
      if (Server.cloud) {
        if (localStorage.getItem('laudo_local_mode') === '1') {
          avisa('Modo local. Entre na nuvem em ⋯ Mais → Entrar na nuvem.');
          return;
        }
        showLoginGate();
        return;
      }
      const p = prompt('Servidor conectado. Informe a senha do painel para sincronizar laudos e receber solicitações:');
      if (!p) { avisa('Servidor online; modo local. Informe a senha ao recarregar para sincronizar.'); return; }
      await Server.login(p);
      setServerStatus(true);
      updateAuthMenu();
      avisa('Servidor conectado. Use “Sincronizar” e “Solicitações online”.');
    } catch (e) {
      setServerStatus(false);
      updateAuthMenu();
      avisa((Server.cloud ? 'Nuvem online' : 'Servidor online') + ', mas sem autenticação: ' + e.message);
      if (Server.cloud) showLoginGate();
    }
    try { window.dispatchEvent(new Event('plataforma:conexao')); } catch (e) { /* ignora */ }
  })();

  // Núcleo exposto para os módulos da plataforma (dashboard, obras, clientes, imóveis, documentos, configurações)
  window.PlataformaCore = {
    get server() { return Server; },
    setView, toast: showToast, avisar: avisa, fmtBRL, fmtNum, fmtDate, esc,
    getLaudos: () => ler(),
    marca: CFG.marca || {},
    config: CFG
  };

  // PWA: service worker para uso offline no celular/tablet
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
