/* ==========================================================================
   Fase 1 — Módulo Obras (MVP)
   - Cronograma físico-financeiro (etapas, pesos, valores, prazos, curva S)
   - Diário de obra (RDO) offline com fotos (data/hora + GPS)
   - Medições (boletim por etapa, acumulado, saldo)
   - Relatórios: imprimir/PDF, Word (.doc) e portal do cliente (.html)
   Depende de core/plataforma.js, modules/plataforma.js e app.js (PlataformaCore).
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI;
  if (!P || !UI) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, dataHora, num, toast, esc, fmtBRL, fmtNum } = UI;
  const $ = s => document.querySelector(s);
  const hojeISO = () => new Date().toISOString().slice(0, 10);
  const nnum = v => { const n = Number(v); return isFinite(n) ? n : 0; };
  const slug = t => String(t || 'obra').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'obra';
  const STATUS_OBRA = ['Planejamento', 'Em andamento', 'Paralisada', 'Concluída', 'Cancelada'];
  const CLIMAS = ['Bom', 'Nublado', 'Chuva fraca', 'Chuva forte', 'Instável'];
  let obraAtual = null;
  let abaAtual = 'cronograma';

  // ---------- CSS ----------
  (function css() {
    if (document.getElementById('obras-css')) return;
    const s = document.createElement('style'); s.id = 'obras-css';
    s.textContent =
      '.eng .obr-progress{height:7px;border-radius:99px;background:#efe9db;overflow:hidden;min-width:80px}' +
      '.eng .obr-progress i{display:block;height:100%;background:linear-gradient(90deg,#C6A15B,#A9853F);border-radius:99px}' +
      '.eng .obr-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}' +
      '.eng .obr-tabs button{background:#fff;color:var(--ink-2);border:1px solid var(--line-strong);box-shadow:none}' +
      '.eng .obr-tabs button.ativa{background:#141416;color:#fff;border-color:#141416}' +
      '.eng .obr-rdo-lista{display:flex;flex-direction:column}' +
      '.eng .obr-rdo{padding:12px 16px;border-bottom:1px solid #eef1f5}' +
      '.eng .obr-rdo:last-child{border-bottom:0}' +
      '.eng .obr-rdo-head{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:4px}' +
      '.eng .obr-rdo p{margin:4px 0;font-size:12px}' +
      '.eng .obr-rdo-meta{font-size:11px;color:var(--muted)}' +
      '.eng .obr-rdo-fotos{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
      '.eng .obr-rdo-foto{width:120px}' +
      '.eng .obr-rdo-foto img{width:100%;height:80px;object-fit:cover;border-radius:6px;border:1px solid var(--line)}' +
      '.eng .obr-rdo-foto span{display:block;font-size:9px;color:var(--muted);margin-top:2px;line-height:1.3}' +
      '.eng .rdo-fotos-edit{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
      '.eng .rdo-foto-edit{position:relative;width:110px}' +
      '.eng .rdo-foto-edit img{width:100%;height:76px;object-fit:cover;border-radius:6px;border:1px solid var(--line)}' +
      '.eng .rdo-foto-edit span{display:block;font-size:8.5px;color:var(--muted);line-height:1.25;margin-top:2px}' +
      '.eng .rdo-foto-edit button{position:absolute;top:2px;right:2px;height:22px;width:22px;padding:0;font-size:12px;line-height:1}' +
      '.eng .obr-tabela th,.eng .obr-tabela td{padding:10px 8px}' +
      '.eng .obr-tabela .row-actions{gap:4px}' +
      '.eng .obr-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .med-lista{display:flex;flex-direction:column;gap:6px;margin-top:6px}' +
      '.eng .med-linha{display:flex;justify-content:space-between;gap:10px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:#fff}' +
      '.eng .med-linha b{display:block;font-size:12px}' +
      '.eng .med-linha span{font-size:10.5px;color:var(--muted)}' +
      '.eng .med-inputs{display:flex;gap:8px}' +
      '.eng .med-inputs label{display:flex;flex-direction:column;font-size:9.5px;gap:2px;color:var(--muted)}' +
      '.eng .med-inputs input{width:78px;height:32px;padding:4px 6px;font-size:11.5px}' +
      '#obra-print{display:none}' +
      '@media print{' +
      '  body.printing-obra{background:#fff !important}' +
      '  body.printing-obra > *:not(#obra-print){display:none !important}' +
      '  body.printing-obra #obra-print{display:block !important}' +
      '  #obra-print{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#111;line-height:1.4}' +
      '  #obra-print h1{font-size:16pt;color:#141416;margin:0 0 4px;border:0;padding:0}' +
      '  #obra-print h2{font-size:12pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:16px 0 6px;display:block}' +
      '  #obra-print table{width:100%;border-collapse:collapse;margin:6px 0;font-size:9pt}' +
      '  #obra-print th,#obra-print td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;background:#fff;color:#111}' +
      '  #obra-print th{background:#141416 !important;color:#fff !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '  #obra-print .op-meta{color:#555;font-size:8.5pt}' +
      '  #obra-print .op-rdo{border-bottom:1px solid #ddd;padding:6px 0;break-inside:avoid}' +
      '  #obra-print .op-rdo p{margin:3px 0}' +
      '  #obra-print .op-fotos{display:flex;flex-wrap:wrap;gap:6px}' +
      '  #obra-print .op-foto{width:31%;font-size:8pt}' +
      '  #obra-print .op-foto img{width:100%;max-height:110px;object-fit:cover}' +
      '  #obra-print .op-svg svg{max-width:100%;height:auto}' +
      '  @page{size:A4;margin:14mm}' +
      '}';
    document.head.appendChild(s);
  })();

  // ---------- cálculos ----------
  const parseD = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null; const d = new Date(s + 'T12:00:00'); return isFinite(d.getTime()) ? d : null; };
  const fmtD = d => d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() : '—';
  const valorEtapa = (e, obra) => { const v = nnum(e.valor); if (v > 0) return v; const vt = nnum(obra && obra.valor_contratado); return vt > 0 ? nnum(e.peso) / 100 * vt : 0; };
  const pesoEtapa = e => nnum(e.peso);
  function calcResumo(etapas, obra) {
    const pesoTotal = etapas.reduce((s, e) => s + pesoEtapa(e), 0);
    const valorContrato = nnum(obra && obra.valor_contratado);
    const valorEtapas = etapas.reduce((s, e) => s + valorEtapa(e, obra), 0);
    const baseValor = valorContrato > 0 ? valorContrato : valorEtapas;
    const pctFisico = pesoTotal > 0 ? etapas.reduce((s, e) => s + Math.min(100, Math.max(0, nnum(e.pct_executado))) * pesoEtapa(e), 0) / pesoTotal : 0;
    const valorMedido = etapas.reduce((s, e) => s + Math.min(100, Math.max(0, nnum(e.pct_executado))) / 100 * valorEtapa(e, obra), 0);
    return { pesoTotal, valorContrato, valorEtapas, baseValor, pctFisico, valorMedido, saldo: baseValor - valorMedido };
  }
  // contrato atualizado pelos aditivos aprovados (valor e prazo)
  function calcContrato(obra, aditivos, baseFallback) {
    const original = nnum(obra && obra.valor_contratado) > 0 ? nnum(obra.valor_contratado) : nnum(baseFallback);
    const aprov = (aditivos || []).filter(a => String(a.status || '').toLowerCase() === 'aprovado');
    const aditivosValor = Math.round(aprov.reduce((s, a) => s + nnum(a.valor), 0) * 100) / 100;
    const aditivosDias = aprov.reduce((s, a) => s + nnum(a.dias), 0);
    const atualizado = Math.round((original + aditivosValor) * 100) / 100;
    let prazoAtualizado = (obra && obra.data_fim) || null;
    if (prazoAtualizado && /^\d{4}-\d{2}-\d{2}$/.test(String(prazoAtualizado)) && aditivosDias) {
      const d = new Date(prazoAtualizado + 'T12:00:00');
      d.setDate(d.getDate() + aditivosDias);
      prazoAtualizado = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    return { original, aditivosValor, aditivosDias, atualizado, prazoAtualizado };
  }
  function pctPrevisto(e, ref) {
    const ini = parseD(e.data_inicio), fim = parseD(e.data_fim);
    if (!ini && !fim) return 0;
    if (ini && ref < ini) return 0;
    if (fim && ref >= fim) return 100;
    if (ini && fim && fim > ini) return Math.min(100, Math.max(0, (ref - ini) / (fim - ini) * 100));
    return ini && ref >= ini ? 100 : 0;
  }
  function mesesEntre(a, b) {
    const out = []; const d = new Date(a.getFullYear(), a.getMonth(), 1); const end = new Date(b.getFullYear(), b.getMonth(), 1); let g = 0;
    while (d <= end && g++ < 120) { out.push(new Date(d)); d.setMonth(d.getMonth() + 1); }
    return out;
  }
  function curvaS(obra, etapas, medicoes) {
    const pesoTotal = etapas.reduce((s, e) => s + pesoEtapa(e), 0);
    if (!etapas.length || pesoTotal <= 0) return { prev: [], real: [] };
    const datas = etapas.flatMap(e => [parseD(e.data_inicio), parseD(e.data_fim)]).filter(Boolean);
    const hoje = new Date();
    const ini = datas.length ? new Date(Math.min(...datas)) : hoje;
    const fim = datas.length ? new Date(Math.max(...datas)) : hoje;
    const fimEf = fim > hoje ? fim : hoje;
    const prev = mesesEntre(ini, fimEf).map(m => {
      const ref = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      const v = etapas.reduce((s, e) => s + pesoEtapa(e) * pctPrevisto(e, ref), 0) / pesoTotal;
      return { d: ref, v };
    });
    const real = [];
    const acum = {};
    (medicoes || []).slice().sort((a, b) => String(a.data || '').localeCompare(String(b.data || ''))).forEach(m => {
      (m.itens || []).forEach(it => { if (it && it.etapa_id) acum[it.etapa_id] = nnum(it.pct); });
      const dt = parseD(m.data); if (!dt) return;
      const v = etapas.reduce((s, e) => s + pesoEtapa(e) * nnum(acum[e.id]), 0) / pesoTotal;
      real.push({ d: dt, v, label: 'Medição ' + (m.numero || '') });
    });
    const vAtual = etapas.reduce((s, e) => s + pesoEtapa(e) * nnum(e.pct_executado), 0) / pesoTotal;
    if (vAtual > 0 && (!real.length || Math.abs(real[real.length - 1].v - vAtual) > 0.01)) real.push({ d: hoje, v: vAtual, label: 'Atual' });
    return { prev, real };
  }
  function svgCurvaS(cur, opts) {
    opts = opts || {};
    const W = opts.w || 640, H = opts.h || 280, mL = 46, mR = 16, mT = 16, mB = 34;
    const prev = cur.prev || [], real = cur.real || [];
    if (!prev.length && !real.length) return '';
    const all = prev.concat(real);
    const t0 = Math.min(...all.map(p => p.d.getTime())), t1 = Math.max(...all.map(p => p.d.getTime()));
    const x = t => mL + (W - mL - mR) * (t1 > t0 ? (t - t0) / (t1 - t0) : 0.5);
    const y = v => mT + (H - mT - mB) * (1 - Math.min(100, Math.max(0, v)) / 100);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    for (let i = 0; i <= 4; i++) { const v = i * 25, yy = y(v); s += '<line x1="' + mL + '" y1="' + yy.toFixed(1) + '" x2="' + (W - mR) + '" y2="' + yy.toFixed(1) + '" stroke="#e5e7eb"/><text x="' + (mL - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="#475467">' + v + '%</text>'; }
    const nLab = Math.min(6, Math.max(2, Math.ceil((W - mL - mR) / 120)));
    for (let i = 0; i <= nLab; i++) { const t = t0 + (t1 - t0) * i / nLab, d = new Date(t); s += '<text x="' + x(t).toFixed(1) + '" y="' + (H - mB + 16) + '" text-anchor="middle" font-size="10" fill="#475467">' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2) + '</text>'; }
    const path = arr => arr.map((p, i) => (i ? 'L' : 'M') + x(p.d.getTime()).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
    if (prev.length > 1) s += '<path d="' + path(prev) + '" fill="none" stroke="#A9853F" stroke-width="2.5" stroke-dasharray="6 4"/>';
    if (real.length > 1) s += '<path d="' + path(real) + '" fill="none" stroke="#141416" stroke-width="2.5"/>';
    prev.forEach(p => { s += '<circle cx="' + x(p.d.getTime()).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="2.4" fill="#A9853F"/>'; });
    real.forEach(p => { s += '<circle cx="' + x(p.d.getTime()).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="3.6" fill="#141416"><title>' + esc((p.label ? p.label + ': ' : '') + fmtNum(p.v, 1) + '%') + '</title></circle>'; });
    s += '<line x1="' + mL + '" y1="' + y(0) + '" x2="' + (W - mR) + '" y2="' + y(0) + '" stroke="#475467"/>';
    s += '<text x="' + (W - mR) + '" y="' + (mT + 10) + '" text-anchor="end" font-size="10" fill="#A9853F">- - previsto</text>';
    s += '<text x="' + (W - mR) + '" y="' + (mT + 24) + '" text-anchor="end" font-size="10" fill="#141416">—— realizado</text>';
    s += '</svg>';
    return s;
  }
  // Gantt simples: barras por etapa (início–fim), preenchimento = % executado, linha de hoje
  function svgGantt(etapas) {
    const arr = (etapas || []).filter(e => parseD(e.data_inicio) || parseD(e.data_fim));
    if (!arr.length) return '';
    const rows = arr.map(e => {
      let a = parseD(e.data_inicio), b = parseD(e.data_fim);
      if (!a && b) a = b; if (!b && a) b = a;
      if (b < a) { const t = a; a = b; b = t; }
      return { e, a, b, exec: Math.min(100, Math.max(0, nnum(e.pct_executado))) };
    });
    const t0 = Math.min(...rows.map(r => r.a.getTime())), t1raw = Math.max(...rows.map(r => r.b.getTime()));
    const t1 = Math.max(t1raw, t0 + 86400000);
    const W = 760, labelW = 150, mR = 14, mT = 26, rowH = 28, mB = 28;
    const H = mT + rows.length * rowH + mB;
    const x = t => labelW + (W - labelW - mR) * ((t - t0) / (t1 - t0));
    const hoje = Date.now();
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" style="width:100%;height:auto">';
    const d0 = new Date(t0); let cur = new Date(d0.getFullYear(), d0.getMonth(), 1), guard = 0;
    while (cur.getTime() <= t1 && guard++ < 80) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      const xa = Math.max(labelW, x(Math.max(cur.getTime(), t0))), xb = Math.min(W - mR, x(Math.min(next.getTime(), t1)));
      if (xb > xa + 4) {
        s += '<line x1="' + xa.toFixed(1) + '" y1="' + (mT - 6) + '" x2="' + xa.toFixed(1) + '" y2="' + (H - mB) + '" stroke="#eef1f5"/>';
        s += '<text x="' + ((xa + xb) / 2).toFixed(1) + '" y="' + (mT - 12) + '" text-anchor="middle" font-size="9.5" fill="#475467">' + String(cur.getMonth() + 1).padStart(2, '0') + '/' + String(cur.getFullYear()).slice(2) + '</text>';
      }
      cur = next;
    }
    rows.forEach((r, i) => {
      const y = mT + i * rowH, bh = 14, yy = y + (rowH - bh) / 2;
      const xa = x(r.a.getTime()), xb = Math.max(xa + 3, x(r.b.getTime()));
      const late = r.exec < 100 && r.b.getTime() < hoje;
      s += '<text x="0" y="' + (y + rowH / 2 + 3.5).toFixed(1) + '" font-size="10.5" fill="#141416">' + esc(String(r.e.nome || 'Etapa').slice(0, 23)) + '</text>';
      s += '<rect x="' + xa.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + (xb - xa).toFixed(1) + '" height="' + bh + '" rx="4" fill="' + (late ? '#f3c6c6' : '#e8dfca') + '"/>';
      if (r.exec > 0) s += '<rect x="' + xa.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + Math.max(2, (xb - xa) * r.exec / 100).toFixed(1) + '" height="' + bh + '" rx="4" fill="' + (late ? '#9b2c2c' : '#A9853F') + '"/>';
      s += '<title>' + esc(r.e.nome || '') + ': ' + fmtD(r.a) + ' a ' + fmtD(r.b) + ' · ' + fmtNum(r.exec, 1) + '% executado</title>';
    });
    if (hoje >= t0 && hoje <= t1) { const xh = x(hoje); s += '<line x1="' + xh.toFixed(1) + '" y1="' + (mT - 6) + '" x2="' + xh.toFixed(1) + '" y2="' + (H - mB) + '" stroke="#141416" stroke-width="1.5" stroke-dasharray="4 3"/><text x="' + (xh + 4).toFixed(1) + '" y="' + (H - mB + 12) + '" font-size="9" fill="#141416">hoje</text>'; }
    s += '<text x="' + labelW + '" y="' + (H - 6) + '" font-size="9" fill="#475467">Barras: período previsto · preenchimento: % executado · vermelho: etapa atrasada</text>';
    s += '</svg>';
    return s;
  }
  function calcMedicao(m, etapas, obra) {
    const itens = Array.isArray(m.itens) ? m.itens : [];
    let medido = 0, acumulado = 0;
    itens.forEach(it => {
      const et = etapas.find(e => e.id === it.etapa_id);
      const vt = it.valor_etapa != null ? nnum(it.valor_etapa) : (et ? valorEtapa(et, obra) : 0);
      medido += (nnum(it.pct) - nnum(it.pct_anterior)) / 100 * vt;
      acumulado += nnum(it.pct) / 100 * vt;
    });
    return { medido, acumulado };
  }
  const pctFisicoMedicao = (m, etapas, pesoTotal) => {
    const itens = Array.isArray(m.itens) ? m.itens : [];
    return pesoTotal > 0 ? itens.reduce((s, it) => { const e = etapas.find(x => x.id === it.etapa_id); return s + (e ? pesoEtapa(e) * nnum(it.pct) : 0); }, 0) / pesoTotal : 0;
  };

  // ---------- fotos (redução + GPS) ----------
  const fotoMeta = f => {
    const p = [];
    if (f.data) { const d = new Date(f.data); if (isFinite(d.getTime())) p.push(d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })); }
    if (isFinite(f.lat) && isFinite(f.lon)) p.push(Number(f.lat).toFixed(6) + ', ' + Number(f.lon).toFixed(6) + (f.acc ? ' (±' + Math.round(f.acc) + ' m)' : ''));
    return p.join(' · ');
  };
  function reduzirFoto(file, meta) {
    return new Promise((ok, erro) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const e = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        // carimbo com legenda, data/hora e GPS gravados na própria imagem
        if (meta) {
          const linhas = [];
          if (meta.legenda) linhas.push(String(meta.legenda));
          const quando = meta.data ? new Date(meta.data) : new Date();
          if (isFinite(quando.getTime())) linhas.push(quando.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
          if (isFinite(meta.lat) && isFinite(meta.lon)) linhas.push(Number(meta.lat).toFixed(6) + ', ' + Number(meta.lon).toFixed(6) + (meta.acc ? ' (±' + Math.round(meta.acc) + ' m)' : ''));
          if (linhas.length) {
            const fs = Math.max(11, Math.round(c.width / 44)), pad = Math.round(fs * 0.55), lh = Math.round(fs * 1.35), hBar = linhas.length * lh + pad * 2;
            x.fillStyle = 'rgba(15,15,17,0.62)'; x.fillRect(0, c.height - hBar, c.width, hBar);
            x.fillStyle = '#fff'; x.font = '600 ' + fs + 'px Arial, Helvetica, sans-serif'; x.textBaseline = 'top';
            linhas.forEach((t, i) => { x.fillText(t, pad, c.height - hBar + pad + i * lh, c.width - pad * 2); });
          }
        }
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = erro; img.src = url;
    });
  }
  function obterPosicao() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      let fim = false; const done = v => { if (!fim) { fim = true; resolve(v); } };
      try { navigator.geolocation.getCurrentPosition(p => done({ lat: +Number(p.coords.latitude).toFixed(6), lon: +Number(p.coords.longitude).toFixed(6), acc: Math.round(p.coords.accuracy || 0) }), () => done(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }); } catch (e) { done(null); }
      setTimeout(() => done(null), 9000);
    });
  }

  // ---------- lista de obras ----------
  async function renderObras() {
    const sec = document.querySelector('.view[data-view="obras"]'); if (!sec) return;
    if (obraAtual) return renderObraDetalhe(sec);
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Módulo</span><h1>Obras</h1><p>Cronograma físico-financeiro, diário de obra, medições e relatórios.</p></div><div class="page-actions"><button type="button" id="obr-novo">+ Nova obra</button></div></div><div id="obr-conteudo"><div class="panel"><div class="empty">Carregando obras…</div></div></div>';
    sec.querySelector('#obr-novo').onclick = () => abrirObraModal(null);
    const [res, cli, imv, etp] = await Promise.all([P.listar('obras'), P.listar('clientes'), P.listar('imoveis'), P.listar('etapas')]);
    const box = sec.querySelector('#obr-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(b.atualizado_em || '').localeCompare(String(a.atualizado_em || '')));
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="obr-busca" type="text" placeholder="Buscar por obra, cliente, imóvel, responsável…"></div><span class="panel-count" id="obr-count"></span></div><div id="obr-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#obr-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(o => !term || [o.nome, o.tipo, o.status, o.responsavel, o.endereco, (cli.lista.find(c => c.id === o.cliente_id) || {}).nome, (imv.lista.find(i => i.id === o.imovel_id) || {}).apelido].join(' ').toLowerCase().includes(term));
      box.querySelector('#obr-count').textContent = filtrada.length + ' de ' + lista.length + ' obra(s)';
      const listEl = box.querySelector('#obr-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhuma obra encontrada' : 'Nenhuma obra cadastrada ainda', lista.length ? 'Ajuste a busca.' : 'Cadastre a primeira obra para acompanhar cronograma, diário, medições e relatórios.', lista.length ? '' : '<button type="button" data-novo>+ Nova obra</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirObraModal(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Obra</th><th>Status</th><th>Execução</th><th>Contrato</th><th></th></tr></thead><tbody>' + filtrada.map(o => {
        const ets = etp.lista.filter(e => e.obra_id === o.id);
        const r = calcResumo(ets, o);
        const vinculo = [(cli.lista.find(c => c.id === o.cliente_id) || {}).nome, (imv.lista.find(i => i.id === o.imovel_id) || {}).apelido].filter(Boolean).join(' · ');
        const cls = /conclu/i.test(o.status || '') ? 'final' : 'draft';
        return '<tr><td><div class="row-title">' + esc(o.nome || '—') + '</div><div class="row-sub">' + esc([vinculo, o.tipo, o.responsavel].filter(Boolean).join(' · ') || '—') + '</div></td><td><span class="status-badge ' + cls + '">' + esc(o.status || 'Planejamento') + '</span></td><td><div class="obr-progress"><i style="width:' + Math.min(100, r.pctFisico).toFixed(1) + '%"></i></div><div class="row-sub">' + fmtNum(r.pctFisico, 1) + '%</div></td><td>' + esc(r.baseValor > 0 ? fmtBRL(r.baseValor) : '—') + '</td><td><div class="row-actions"><button type="button" data-abrir="' + esc(o.id) + '">Abrir</button><button type="button" class="sec" data-edit="' + esc(o.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(o.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.abrir) { obraAtual = b.dataset.abrir; abaAtual = 'cronograma'; renderObras(); }
        if (b.dataset.edit) abrirObraModal(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) {
          const o = lista.find(x => x.id === b.dataset.del);
          if (!confirm('Excluir a obra ' + (o ? o.nome : '') + ' e seus registros (etapas, RDO, medições, CEF, orçamento e financeiro)?')) return;
          for (const ent of ['etapas', 'rdo', 'medicoes', 'cef', 'orcamento', 'aditivos', 'lancamentos', 'tarefas', 'fvs', 'nc', 'compras', 'estoque']) {
            const deps = (await P.listar(ent)).lista.filter(x => x.obra_id === b.dataset.del);
            for (const d of deps) await P.excluir(ent, d.id);
          }
          await P.excluir('obras', b.dataset.del);
          toast('Obra excluída.'); renderObras();
        }
      };
    };
    box.querySelector('#obr-busca').addEventListener('input', pintar);
    pintar();
  }

  // ---------- modal de obra (editar/criar) ----------
  async function abrirObraModal(o) {
    o = o || {};
    const [cli, imv] = await Promise.all([P.listar('clientes'), P.listar('imoveis')]);
    const opcoes = (lista, campo) => [{ v: '', t: '— sem vínculo —' }].concat(lista.map(x => ({ v: x.id, t: x[campo] || 'Sem nome' })));
    abrirModal({
      kicker: 'Obras', titulo: o.id ? 'Editar obra' : 'Nova obra', salvar: o.id ? 'Salvar alterações' : 'Cadastrar obra',
      corpo: inp('Nome da obra *', 'f-nome', o.nome, null, 'full') + sel('Cliente', 'f-cliente', o.cliente_id || '', opcoes(cli.lista, 'nome')) + sel('Imóvel', 'f-imovel', o.imovel_id || '', opcoes(imv.lista, 'apelido')) + sel('Tipo de obra', 'f-tipo', o.tipo || 'Construção', ['Construção', 'Reforma', 'Ampliação', 'Regularização', 'Infraestrutura', 'Outro']) + sel('Status', 'f-status', o.status || 'Planejamento', STATUS_OBRA) + inp('Valor contratado (R$)', 'f-valor', o.valor_contratado, { type: 'number', extra: 'step="any"' }) + inp('Data de início', 'f-inicio', o.data_inicio, { type: 'date' }) + inp('Previsão de término', 'f-fim', o.data_fim, { type: 'date' }) + inp('Responsável técnico', 'f-resp', o.responsavel || (CORE.config && CORE.config.engenheiro) || '') + inp('ART / RRT', 'f-art', o.art) + inp('Endereço da obra', 'f-end', o.endereco, null, 'full') + ta('Observações', 'f-obs', o.observacoes, 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome da obra.');
        const r = await P.salvar('obras', { id: o.id, nome, cliente_id: val(m, 'f-cliente'), imovel_id: val(m, 'f-imovel'), tipo: val(m, 'f-tipo'), status: val(m, 'f-status'), valor_contratado: num(val(m, 'f-valor')), data_inicio: val(m, 'f-inicio') || null, data_fim: val(m, 'f-fim') || null, responsavel: val(m, 'f-resp'), art: val(m, 'f-art'), endereco: val(m, 'f-end'), observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Obra salva e sincronizada.' : 'Obra salva neste navegador.');
        renderObras();
      }
    });
  }

  // ---------- detalhe da obra ----------
  async function renderObraDetalhe(sec) {
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Obras</span><h1>Carregando obra…</h1></div></div>';
    const [obrasR, cli, imv, etapasR, rdoR, medR, orcR, adtR, lctR, tarR, fvsR, ncR, cmpR, estR] = await Promise.all([P.listar('obras'), P.listar('clientes'), P.listar('imoveis'), P.listar('etapas'), P.listar('rdo'), P.listar('medicoes'), P.listar('orcamento'), P.listar('aditivos'), P.listar('lancamentos'), P.listar('tarefas'), P.listar('fvs'), P.listar('nc'), P.listar('compras'), P.listar('estoque')]);
    const obra = obrasR.lista.find(o => o.id === obraAtual);
    if (!obra) { obraAtual = null; return renderObras(); }
    const ctx = {
      obra,
      cliente: cli.lista.find(c => c.id === obra.cliente_id),
      imovel: imv.lista.find(i => i.id === obra.imovel_id),
      etapas: etapasR.lista.filter(e => e.obra_id === obra.id).sort((a, b) => nnum(a.ordem) - nnum(b.ordem)),
      rdos: rdoR.lista.filter(r => r.obra_id === obra.id).sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))),
      medicoes: medR.lista.filter(m => m.obra_id === obra.id).sort((a, b) => nnum(a.numero) - nnum(b.numero)),
      orcamento: orcR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => nnum(a.ordem) - nnum(b.ordem) || String(a.descricao || '').localeCompare(String(b.descricao || ''))),
      aditivos: adtR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => nnum(a.numero) - nnum(b.numero)),
      lancamentos: lctR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))),
      tarefas: tarR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(a.prazo || '9999-99-99').localeCompare(String(b.prazo || '9999-99-99'))),
      fvs: fvsR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))),
      nc: ncR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(a.prazo || '9999-99-99').localeCompare(String(b.prazo || '9999-99-99'))),
      compras: cmpR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(b.data || '').localeCompare(String(a.data || ''))),
      estoque: estR.lista.filter(x => x.obra_id === obra.id).sort((a, b) => String(a.descricao || '').localeCompare(String(b.descricao || ''), 'pt-BR'))
    };
    ctx.resumo = calcResumo(ctx.etapas, obra);
    ctx.contrato = calcContrato(obra, ctx.aditivos, ctx.resumo.baseValor);
    ctx.resumo.contratoAtualizado = ctx.contrato.atualizado;
    ctx.resumo.saldo = ctx.contrato.atualizado - ctx.resumo.valorMedido;
    const res = ctx.resumo;
    const fim = parseD(ctx.contrato.prazoAtualizado || obra.data_fim), dias = fim ? Math.ceil((fim - new Date()) / 86400000) : null;
    const notaContrato = ctx.contrato.aditivosValor
      ? 'original ' + fmtBRL(ctx.contrato.original) + (ctx.contrato.aditivosValor >= 0 ? ' + aditivos ' : ' − aditivos ') + fmtBRL(Math.abs(ctx.contrato.aditivosValor))
      : ([obra.tipo, obra.art ? 'ART ' + obra.art : ''].filter(Boolean).join(' · ') || '—');
    sec.innerHTML = '<div class="page-head"><div><button type="button" class="sec" id="obr-voltar" style="margin-bottom:8px">← Obras</button><span class="page-kicker">Acompanhamento de obra</span><h1>' + esc(obra.nome || 'Obra') + '</h1><p>' + esc([ctx.cliente && ctx.cliente.nome, ctx.imovel && (ctx.imovel.apelido || ctx.imovel.endereco), obra.endereco].filter(Boolean).join(' · ') || 'Sem vínculos') + '</p></div><div class="page-actions"><button type="button" class="sec" id="obr-editar">Editar obra</button><button type="button" id="obr-relatorio-topo">Relatório</button></div></div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-label">Valor contratado</div><div class="stat-value" style="font-size:19px">' + (ctx.contrato.atualizado > 0 ? fmtBRL(ctx.contrato.atualizado) : '—') + '</div><div class="stat-note">' + esc(notaContrato) + '</div></div>' +
        '<div class="stat"><div class="stat-label">Execução física</div><div class="stat-value">' + fmtNum(res.pctFisico, 1) + '%</div><div class="stat-note"><div class="obr-progress"><i style="width:' + Math.min(100, Math.max(0, res.pctFisico)).toFixed(1) + '%"></i></div></div></div>' +
        '<div class="stat"><div class="stat-label">Valor medido</div><div class="stat-value" style="font-size:19px">' + (res.valorMedido > 0 ? fmtBRL(res.valorMedido) : '—') + '</div><div class="stat-note">saldo: ' + (ctx.contrato.atualizado > 0 ? fmtBRL(res.saldo) : '—') + '</div></div>' +
        '<div class="stat"><div class="stat-label">Status / prazo</div><div class="stat-value" style="font-size:16px">' + esc(obra.status || 'Planejamento') + '</div><div class="stat-note">' + esc([obra.data_inicio ? dataBR(obra.data_inicio) : '', (ctx.contrato.prazoAtualizado || obra.data_fim) ? dataBR(ctx.contrato.prazoAtualizado || obra.data_fim) : '', ctx.contrato.aditivosDias ? (ctx.contrato.aditivosDias > 0 ? '+' : '') + ctx.contrato.aditivosDias + ' dia(s) de aditivo' : '', dias !== null ? (dias >= 0 ? dias + ' dia(s) restante(s)' : Math.abs(dias) + ' dia(s) em atraso') : ''].filter(Boolean).join(' → ') || '—') + '</div></div>' +
      '</div>' +
      '<div class="obr-tabs" id="obr-tabs"><button type="button" data-aba="cronograma" class="' + (abaAtual === 'cronograma' ? 'ativa' : '') + '">Cronograma</button><button type="button" data-aba="orcamento" class="' + (abaAtual === 'orcamento' ? 'ativa' : '') + '">Orçamento' + (ctx.orcamento.length ? ' (' + ctx.orcamento.length + ')' : '') + '</button><button type="button" data-aba="rdo" class="' + (abaAtual === 'rdo' ? 'ativa' : '') + '">Diário de obra (' + ctx.rdos.length + ')</button><button type="button" data-aba="medicoes" class="' + (abaAtual === 'medicoes' ? 'ativa' : '') + '">Medições (' + ctx.medicoes.length + ')</button><button type="button" data-aba="tarefas" class="' + (abaAtual === 'tarefas' ? 'ativa' : '') + '">Tarefas' + (ctx.tarefas.length ? ' (' + ctx.tarefas.length + ')' : '') + '</button><button type="button" data-aba="qualidade" class="' + (abaAtual === 'qualidade' ? 'ativa' : '') + '">Qualidade' + ((ctx.fvs.length + ctx.nc.length) ? ' (' + (ctx.fvs.length + ctx.nc.length) + ')' : '') + '</button><button type="button" data-aba="compras" class="' + (abaAtual === 'compras' ? 'ativa' : '') + '">Compras' + (ctx.compras.length ? ' (' + ctx.compras.length + ')' : '') + '</button><button type="button" data-aba="financeiro" class="' + (abaAtual === 'financeiro' ? 'ativa' : '') + '">Financeiro</button><button type="button" data-aba="cef" class="' + (abaAtual === 'cef' ? 'ativa' : '') + '">CEF (Caixa)</button><button type="button" data-aba="relatorios" class="' + (abaAtual === 'relatorios' ? 'ativa' : '') + '">Relatórios</button></div>' +
      '<div id="obr-aba"></div>';
    sec.querySelector('#obr-voltar').onclick = () => { obraAtual = null; renderObras(); };
    sec.querySelector('#obr-editar').onclick = () => abrirObraModal(obra);
    sec.querySelector('#obr-relatorio-topo').onclick = () => { abaAtual = 'relatorios'; renderObraDetalhe(sec); };
    sec.querySelectorAll('#obr-tabs button').forEach(b => b.onclick = () => { abaAtual = b.dataset.aba; renderObraDetalhe(sec); });
    renderAba(sec.querySelector('#obr-aba'), ctx);
  }

  function renderAba(box, ctx) {
    if (!box) return;
    if (abaAtual === 'rdo') return renderAbaRdo(box, ctx);
    if (abaAtual === 'medicoes') return renderAbaMedicoes(box, ctx);
    if (abaAtual === 'tarefas') { if (window.TarefasModulo) return window.TarefasModulo.renderAba(box, ctx); return; }
    if (abaAtual === 'qualidade') { if (window.QualidadeModulo) return window.QualidadeModulo.renderAba(box, ctx); return; }
    if (abaAtual === 'compras') { if (window.ComprasModulo) return window.ComprasModulo.renderAba(box, ctx); return; }
    if (abaAtual === 'orcamento') { if (window.ObrasFin) return window.ObrasFin.renderOrcamento(box, ctx); return; }
    if (abaAtual === 'financeiro') { if (window.ObrasFin) return window.ObrasFin.renderFinanceiro(box, ctx); return; }
    if (abaAtual === 'cef') { if (window.CefModulo) return window.CefModulo.renderAba(box, ctx); return; }
    if (abaAtual === 'relatorios') return renderAbaRelatorios(box, ctx);
    return renderAbaCronograma(box, ctx);
  }

  // ---------- cronograma ----------
  function renderAbaCronograma(box, ctx) {
    const { obra, etapas } = ctx, res = ctx.resumo, hoje = new Date();
    let html = '<div class="panel"><div class="panel-toolbar"><strong>Cronograma físico-financeiro</strong><span class="panel-count">' + etapas.length + ' etapa(s) · peso total ' + fmtNum(res.pesoTotal, 1) + '%</span><button type="button" id="etp-nova" style="margin-left:10px">+ Nova etapa</button></div>';
    if (!etapas.length) {
      html += vazio('Nenhuma etapa cadastrada', 'Cadastre as etapas do cronograma com peso, valor e prazos para acompanhar a execução e gerar a curva S.', '<button type="button" id="etp-nova2">+ Nova etapa</button>');
    } else {
      html += '<div class="table-wrap"><table class="data-table obr-tabela"><thead><tr><th>Etapa</th><th>Valor</th><th>% prev.</th><th>% exec.</th><th></th></tr></thead><tbody>' + etapas.map(e => {
        const prev = pctPrevisto(e, hoje), exec = Math.min(100, Math.max(0, nnum(e.pct_executado)));
        const atrasada = prev - exec > 10 && prev < 100;
        const sit = exec >= 100 ? 'Concluída' : exec > 0 ? (atrasada ? 'Atrasada' : 'Em andamento') : (prev > 0 ? 'Atrasada' : 'Pendente');
        return '<tr><td><div class="row-title">' + esc(e.nome || '—') + ' <span class="status-badge ' + (exec >= 100 ? 'final' : 'draft') + '">' + sit + '</span></div><div class="row-sub">' + esc(['Peso ' + fmtNum(nnum(e.peso), 1) + '%', e.data_inicio ? dataBR(e.data_inicio) : '', e.data_fim ? dataBR(e.data_fim) : '', e.observacoes].filter(Boolean).join(' · ')) + '</div></td><td>' + fmtBRL(valorEtapa(e, obra)) + '</td><td>' + fmtNum(prev, 1) + '%</td><td><div class="row-title">' + fmtNum(exec, 1) + '%</div><div class="obr-progress"><i style="width:' + exec.toFixed(1) + '%"></i></div></td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(e.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(e.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    html += '</div>';
    const svg = svgCurvaS(curvaS(obra, etapas, ctx.medicoes));
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Curva S — previsto × realizado</strong><span class="panel-count">% físico acumulado</span></div><div style="padding:12px 16px">' + (svg ? '<figure class="grafico">' + svg + '<figcaption>Curva S da obra: previsto (tracejado dourado) × realizado (linha preta; pontos = medições).</figcaption></figure>' : vazio('Sem dados para a curva S', 'Cadastre datas nas etapas e/ou registre medições.')) + '</div></div>';
    const gantt = svgGantt(etapas);
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Gantt do cronograma</strong><span class="panel-count">' + etapas.length + ' etapa(s)</span></div><div style="padding:12px 16px">' + (gantt ? '<figure class="grafico">' + gantt + '<figcaption>Linha do tempo das etapas: barras = período previsto; preenchimento dourado = execução; vermelho = etapa atrasada; linha tracejada = hoje.</figcaption></figure>' : vazio('Sem datas para o Gantt', 'Cadastre início e fim nas etapas para gerar a linha do tempo.')) + '</div></div>';
    box.innerHTML = html;
    box.querySelectorAll('#etp-nova, #etp-nova2').forEach(b => b.onclick = () => abrirEtapaModal(ctx, null));
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => abrirEtapaModal(ctx, etapas.find(e => e.id === b.dataset.edit)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta etapa do cronograma?')) return; await P.excluir('etapas', b.dataset.del); toast('Etapa excluída.'); renderObras(); });
  }
  function abrirEtapaModal(ctx, e) {
    e = e || {};
    const obra = ctx.obra;
    const somaPesos = ctx.etapas.filter(x => x.id !== e.id).reduce((s, x) => s + nnum(x.peso), 0);
    const pesoPadrao = e.id ? nnum(e.peso) : Math.max(0, Math.round((100 - somaPesos) * 10) / 10);
    const valorPadrao = e.id ? nnum(e.valor) : (nnum(obra.valor_contratado) > 0 ? Math.round(pesoPadrao / 100 * nnum(obra.valor_contratado) * 100) / 100 : '');
    const maxOrdem = ctx.etapas.reduce((m, x) => Math.max(m, nnum(x.ordem)), 0);
    abrirModal({
      kicker: 'Cronograma', titulo: e.id ? 'Editar etapa' : 'Nova etapa', salvar: e.id ? 'Salvar alterações' : 'Adicionar etapa',
      corpo: inp('Nome da etapa *', 'f-nome', e.nome, null, 'full') + inp('Peso (%)', 'f-peso', pesoPadrao, { type: 'number', extra: 'step="any" min="0" max="100"' }) + inp('Valor (R$)', 'f-valor', valorPadrao, { type: 'number', extra: 'step="any"' }) + inp('Início previsto', 'f-inicio', e.data_inicio, { type: 'date' }) + inp('Fim previsto', 'f-fim', e.data_fim, { type: 'date' }) + inp('% executado (manual, se não usar medições)', 'f-exec', e.id ? nnum(e.pct_executado) : 0, { type: 'number', extra: 'step="any" min="0" max="100"' }) + inp('Ordem', 'f-ordem', e.id ? (e.ordem || 1) : (maxOrdem + 1), { type: 'number', extra: 'step="1" min="1"' }) + ta('Observações', 'f-obs', e.observacoes, 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome da etapa.');
        const r = await P.salvar('etapas', { id: e.id, obra_id: obra.id, nome, peso: num(val(m, 'f-peso')), valor: num(val(m, 'f-valor')), data_inicio: val(m, 'f-inicio') || null, data_fim: val(m, 'f-fim') || null, pct_executado: Math.min(100, Math.max(0, nnum(num(val(m, 'f-exec'))))), ordem: nnum(num(val(m, 'f-ordem'))) || (maxOrdem + 1), observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Etapa salva e sincronizada.' : 'Etapa salva neste navegador.');
        renderObras();
      }
    });
  }

  // ---------- RDO ----------
  function renderAbaRdo(box, ctx) {
    const { rdos } = ctx;
    let html = '<div class="panel"><div class="panel-toolbar"><strong>Diário de obra (RDO)</strong><span class="panel-count">' + rdos.length + ' registro(s)</span><button type="button" id="rdo-novo" style="margin-left:10px">+ Novo RDO</button></div>';
    if (!rdos.length) html += vazio('Nenhum RDO registrado', 'Registre o diário de obra com data, clima, equipe, atividades, ocorrências e fotos com GPS — funciona offline e sincroniza depois.', '<button type="button" id="rdo-novo2">+ Novo RDO</button>');
    else html += '<div class="obr-rdo-lista">' + rdos.map(r => {
      const fotos = Array.isArray(r.fotos) ? r.fotos : [];
      return '<div class="obr-rdo"><div class="obr-rdo-head"><div><b>' + esc(dataBR(r.data)) + '</b> <span class="plat-chip">' + esc(r.clima || '—') + '</span></div><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(r.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(r.id) + '">Excluir</button></div></div>' +
        (r.atividades ? '<p><b>Atividades:</b> ' + esc(r.atividades) + '</p>' : '') +
        ((r.equipe || r.equipamentos) ? '<div class="obr-rdo-meta">' + esc([r.equipe ? 'Equipe: ' + r.equipe : '', r.equipamentos ? 'Equipamentos: ' + r.equipamentos : ''].filter(Boolean).join(' · ')) + '</div>' : '') +
        (r.ocorrencias ? '<p><b>Ocorrências:</b> ' + esc(r.ocorrencias) + '</p>' : '') +
        (fotos.length ? '<div class="obr-rdo-fotos">' + fotos.map(f => '<div class="obr-rdo-foto"><img src="' + esc(f.src) + '" alt=""><span>' + esc([f.legenda, fotoMeta(f)].filter(Boolean).join(' · ')) + '</span></div>').join('') + '</div>' : '') +
        '</div>';
    }).join('') + '</div>';
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('#rdo-novo, #rdo-novo2').forEach(b => b.onclick = () => abrirRdoModal(ctx, null));
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => abrirRdoModal(ctx, rdos.find(r => r.id === b.dataset.edit)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este RDO?')) return; await P.excluir('rdo', b.dataset.del); toast('RDO excluído.'); renderObras(); });
  }
  function abrirRdoModal(ctx, r) {
    r = r || {};
    let fotos = Array.isArray(r.fotos) ? r.fotos.slice() : [];
    abrirModal({
      kicker: 'Diário de obra', titulo: r.id ? 'Editar RDO' : 'Novo RDO', salvar: r.id ? 'Salvar alterações' : 'Registrar RDO',
      corpo: inp('Data *', 'f-data', r.data || hojeISO(), { type: 'date' }) + sel('Clima', 'f-clima', r.clima || 'Bom', CLIMAS) + inp('Equipe (efetivo / função)', 'f-equipe', r.equipe) + inp('Equipamentos', 'f-equip', r.equipamentos) + ta('Atividades do dia *', 'f-ativ', r.atividades, 'full') + ta('Ocorrências / pendências', 'f-ocorr', r.ocorrencias, 'full') +
        '<div class="full"><label>Fotos (data/hora, GPS e legenda gravados na imagem)</label><input type="text" id="rdo-legenda" placeholder="Legenda das fotos (opcional) — ex.: concretagem da fundação" style="width:100%;margin-bottom:6px"><input type="file" id="rdo-arq" accept="image/*" multiple style="padding:6px"><div id="rdo-fotos" class="rdo-fotos-edit"></div></div>',
      depois: modal => {
        const arq = modal.querySelector('#rdo-arq'), boxF = modal.querySelector('#rdo-fotos');
        const pintar = () => { boxF.innerHTML = fotos.map((f, i) => '<div class="rdo-foto-edit"><img src="' + esc(f.src) + '" alt=""><span>' + esc(fotoMeta(f) || f.legenda || '') + '</span><button type="button" data-rm="' + i + '" class="btn-danger">×</button></div>').join(''); boxF.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { fotos.splice(+b.dataset.rm, 1); pintar(); }); };
        pintar();
        arq.addEventListener('change', async () => {
          if (!arq.files || !arq.files.length) return;
          const pos = await obterPosicao(); const agora = new Date().toISOString();
          const legenda = ((modal.querySelector('#rdo-legenda') || {}).value || '').trim();
          for (const f of arq.files) { try { const item = { legenda, data: agora }; if (pos) { item.lat = pos.lat; item.lon = pos.lon; item.acc = pos.acc; } item.src = await reduzirFoto(f, item); fotos.push(item); } catch (e) { /* ignora */ } }
          arq.value = ''; const lg = modal.querySelector('#rdo-legenda'); if (lg) lg.value = ''; pintar();
        });
      },
      salvar: async modal => {
        const data = val(modal, 'f-data'), atividades = val(modal, 'f-ativ');
        if (!data) throw new Error('Informe a data do RDO.');
        if (!atividades) throw new Error('Descreva as atividades do dia.');
        const r2 = await P.salvar('rdo', { id: r.id, obra_id: ctx.obra.id, data, clima: val(modal, 'f-clima'), equipe: val(modal, 'f-equipe'), equipamentos: val(modal, 'f-equip'), atividades, ocorrencias: val(modal, 'f-ocorr'), fotos });
        toast(r2.sincronizado ? 'RDO salvo e sincronizado.' : 'RDO salvo neste navegador.');
        renderObras();
      }
    });
  }

  // ---------- medições ----------
  function renderAbaMedicoes(box, ctx) {
    const { obra, etapas, medicoes } = ctx, res = ctx.resumo;
    let html = '<div class="panel"><div class="panel-toolbar"><strong>Medições</strong><span class="panel-count">' + medicoes.length + ' medição(ões)</span><button type="button" id="med-nova" style="margin-left:10px">+ Nova medição</button></div>';
    if (!medicoes.length) html += vazio('Nenhuma medição registrada', 'Registre medições periódicas com o percentual executado de cada etapa para gerar boletins e acompanhar o valor medido e o saldo.', '<button type="button" id="med-nova2">+ Nova medição</button>');
    else {
      html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Medição</th><th>Data</th><th>% físico</th><th>Valor medido</th><th>Acumulado</th><th>Saldo</th><th></th></tr></thead><tbody>' + medicoes.map(m => {
        const c = calcMedicao(m, etapas, obra), pf = pctFisicoMedicao(m, etapas, res.pesoTotal);
        return '<tr><td><div class="row-title">Medição nº ' + esc(m.numero || '—') + '</div><div class="row-sub">' + esc(m.observacoes || '') + '</div></td><td>' + esc(dataBR(m.data)) + '</td><td>' + fmtNum(pf, 1) + '%</td><td>' + fmtBRL(c.medido) + '</td><td>' + fmtBRL(c.acumulado) + '</td><td>' + fmtBRL(res.contratoAtualizado - c.acumulado) + '</td><td><div class="row-actions"><button type="button" class="sec" data-print="' + esc(m.id) + '">Boletim</button><button type="button" class="btn-danger" data-del="' + esc(m.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('#med-nova, #med-nova2').forEach(b => b.onclick = () => abrirMedicaoModal(ctx));
    box.querySelectorAll('[data-print]').forEach(b => b.onclick = () => { const m = medicoes.find(x => x.id === b.dataset.print); if (m) imprimirObra(relatorioMedicaoHtml(ctx, m)); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir esta medição? O percentual executado das etapas será recalculado pela medição anterior.')) return;
      await P.excluir('medicoes', b.dataset.del);
      try {
        const lr = await P.listar('lancamentos');
        for (const l of (lr.lista || []).filter(x => x.origem === 'medicao' && x.medicao_id === b.dataset.del && x.status !== 'Pago')) await P.excluir('lancamentos', l.id);
      } catch (e) { /* ignora */ }
      const rest = medicoes.filter(x => x.id !== b.dataset.del).sort((a, c) => nnum(a.numero) - nnum(c.numero));
      for (const e of etapas) {
        let p = 0;
        for (const m of rest) { const it = (m.itens || []).find(x => x.etapa_id === e.id); if (it) p = nnum(it.pct); }
        if (nnum(e.pct_executado) !== p) await P.salvar('etapas', Object.assign({}, e, { pct_executado: p }));
      }
      toast('Medição excluída; etapas recalculadas.'); renderObras();
    });
  }
  function abrirMedicaoModal(ctx) {
    const { obra, etapas, medicoes } = ctx;
    if (!etapas.length) { alert('Cadastre as etapas do cronograma antes de registrar uma medição.'); return; }
    const prox = medicoes.reduce((m, x) => Math.max(m, nnum(x.numero)), 0) + 1;
    const linhas = etapas.map(e => '<div class="med-linha"><div><b>' + esc(e.nome) + '</b><span>' + fmtNum(nnum(e.peso), 1) + '% · ' + fmtBRL(valorEtapa(e, obra)) + '</span></div><div class="med-inputs"><label>% anterior<input type="number" value="' + String(nnum(e.pct_executado)).replace(',', '.') + '" disabled></label><label>% atual<input id="med_' + esc(e.id) + '" type="number" step="any" min="0" max="100" value="' + String(nnum(e.pct_executado)).replace(',', '.') + '"></label></div></div>').join('');
    abrirModal({
      kicker: 'Medições', titulo: 'Nova medição nº ' + prox, salvar: 'Registrar medição',
      corpo: '<div class="full"><div class="plat-form-grid">' + inp('Data da medição *', 'f-data', hojeISO(), { type: 'date' }) + inp('Número', 'f-num', prox, { type: 'number', extra: 'step="1"' }) + '</div></div><div class="full"><label>Percentual executado acumulado por etapa (%)</label><div class="med-lista">' + linhas + '</div></div>' + ta('Observações', 'f-obs', '', 'full'),
      salvar: async m => {
        const data = val(m, 'f-data'); if (!data) throw new Error('Informe a data da medição.');
        const numero = nnum(num(val(m, 'f-num'))) || prox;
        const itens = []; let mudou = false;
        for (const e of etapas) {
          const el = m.querySelector('#med_' + e.id), p = Math.min(100, Math.max(0, nnum(el && el.value))), pa = nnum(e.pct_executado);
          itens.push({ etapa_id: e.id, nome: e.nome, peso: nnum(e.peso), valor_etapa: valorEtapa(e, obra), pct_anterior: pa, pct: p });
          if (Math.abs(p - pa) > 1e-9) mudou = true;
        }
        if (!mudou) throw new Error('Informe um percentual diferente do anterior em pelo menos uma etapa.');
        for (let i = 0; i < etapas.length; i++) { const e = etapas[i], p = itens[i].pct; if (Math.abs(p - nnum(e.pct_executado)) > 1e-9) await P.salvar('etapas', Object.assign({}, e, { pct_executado: p })); }
        const r = await P.salvar('medicoes', { obra_id: obra.id, numero, data, itens, observacoes: val(m, 'f-obs') });
        const medido = calcMedicao({ itens }, etapas, obra).medido;
        if (medido > 0) {
          const medicaoId = (r.item && r.item.id) || '';
          await P.salvar('lancamentos', {
            obra_id: obra.id, tipo: 'Receita', categoria: 'Recebimento de medição', descricao: 'Recebimento da medição nº ' + numero,
            data, valor: Math.round(medido * 100) / 100, status: 'Pendente', forma_pagamento: 'PIX', origem: 'medicao', medicao_id: medicaoId,
            observacoes: 'Gerado automaticamente ao registrar a medição nº ' + numero + '.'
          });
        }
        toast(r.sincronizado ? 'Medição registrada e sincronizada.' + (medido > 0 ? ' Receita a receber criada no Financeiro.' : '') : 'Medição registrada neste navegador.' + (medido > 0 ? ' Receita a receber criada no Financeiro.' : ''));
        renderObras();
      }
    });
  }

  // ---------- relatórios ----------
  function renderAbaRelatorios(box, ctx) {
    box.innerHTML = '<div class="plat-grid">' +
      '<div class="panel"><div class="panel-toolbar"><strong>Relatório de acompanhamento</strong></div><div style="padding:16px;display:flex;flex-direction:column;gap:10px"><p class="ajuda">Resumo da obra, cronograma, curva S, medições e diário de obra com fotos.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="rel-print">Imprimir / PDF</button><button type="button" class="sec" id="rel-word">Exportar Word (.doc)</button></div></div></div>' +
      '<div class="panel"><div class="panel-toolbar"><strong>Portal do cliente</strong></div><div style="padding:16px;display:flex;flex-direction:column;gap:10px"><p class="ajuda">Gere um link público (abre no celular do cliente, sem login) com andamento, cronograma, curva S, medições e fotos. Republicar atualiza o mesmo link. Você também pode baixar o arquivo HTML para enviar sem internet.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="rel-portal-link">Publicar portal online (link)</button><button type="button" class="sec" id="rel-portal">Baixar portal (.html)</button></div></div></div>' +
      '</div>';
    box.querySelector('#rel-print').onclick = () => imprimirObra(relatorioObraHtml(ctx));
    box.querySelector('#rel-word').onclick = () => exportarObraWord(ctx);
    box.querySelector('#rel-portal').onclick = () => baixarPortalCliente(ctx);
    box.querySelector('#rel-portal-link').onclick = () => publicarPortalObra(ctx);
  }
  function resumoHtml(ctx) {
    const { obra, cliente, imovel, resumo: r } = ctx;
    const c = ctx.contrato || {};
    const rows = [
      ['Obra', obra.nome], ['Cliente', cliente ? cliente.nome : '—'], ['Imóvel', imovel ? (imovel.apelido || imovel.endereco) : '—'],
      ['Endereço', obra.endereco || (imovel && imovel.endereco) || '—'], ['Tipo', obra.tipo || '—'], ['Status', obra.status || '—'],
      ['Responsável técnico', obra.responsavel || '—'], ['ART/RRT', obra.art || '—'],
      ['Contrato', r.baseValor > 0 ? fmtBRL(r.baseValor) : '—']
    ];
    if (c.aditivosValor) { rows.push(['Aditivos aprovados', fmtBRL(c.aditivosValor)]); rows.push(['Contrato atualizado', fmtBRL(c.atualizado)]); }
    rows.push(['Período', [obra.data_inicio ? dataBR(obra.data_inicio) : '', (c.prazoAtualizado || obra.data_fim) ? dataBR(c.prazoAtualizado || obra.data_fim) : ''].filter(Boolean).join(' a ') || '—']);
    if (c.aditivosDias) rows.push(['Prorrogação (aditivos)', (c.aditivosDias > 0 ? '+' : '') + c.aditivosDias + ' dia(s)']);
    rows.push(['Execução física', fmtNum(r.pctFisico, 1) + '%'], ['Valor medido acumulado', fmtBRL(r.valorMedido)], ['Saldo', fmtBRL(r.saldo)]);
    return '<table><tbody>' + rows.map(([k, v]) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v || '—') + '</td></tr>').join('') + '</tbody></table>';
  }
  function cronogramaHtml(ctx) {
    const { obra, etapas } = ctx, hoje = new Date();
    if (!etapas.length) return '<p>Nenhuma etapa cadastrada.</p>';
    return '<table><thead><tr><th>Etapa</th><th>Peso</th><th>Valor</th><th>Início</th><th>Fim</th><th>% prev.</th><th>% exec.</th></tr></thead><tbody>' + etapas.map(e => '<tr><td>' + esc(e.nome) + '</td><td>' + fmtNum(nnum(e.peso), 1) + '%</td><td>' + fmtBRL(valorEtapa(e, obra)) + '</td><td>' + esc(dataBR(e.data_inicio)) + '</td><td>' + esc(dataBR(e.data_fim)) + '</td><td>' + fmtNum(pctPrevisto(e, hoje), 1) + '%</td><td>' + fmtNum(nnum(e.pct_executado), 1) + '%</td></tr>').join('') + '</tbody></table>';
  }
  function medicoesHtml(ctx) {
    const { etapas, obra, medicoes } = ctx;
    if (!medicoes.length) return '<p>Nenhuma medição registrada.</p>';
    return '<table><thead><tr><th>Nº</th><th>Data</th><th>% físico</th><th>Valor medido</th><th>Acumulado</th><th>Saldo</th><th>Observações</th></tr></thead><tbody>' + medicoes.map(m => { const c = calcMedicao(m, etapas, obra); return '<tr><td>' + esc(m.numero || '—') + '</td><td>' + esc(dataBR(m.data)) + '</td><td>' + fmtNum(pctFisicoMedicao(m, etapas, ctx.resumo.pesoTotal), 1) + '%</td><td>' + fmtBRL(c.medido) + '</td><td>' + fmtBRL(c.acumulado) + '</td><td>' + fmtBRL((ctx.resumo.contratoAtualizado || ctx.resumo.baseValor) - c.acumulado) + '</td><td>' + esc(m.observacoes || '') + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function rdosHtml(ctx, comFotos) {
    if (!ctx.rdos.length) return '<p>Nenhum RDO registrado.</p>';
    return ctx.rdos.slice(0, 20).map(r => {
      const fotos = Array.isArray(r.fotos) ? r.fotos : [];
      return '<div class="op-rdo"><p><b>' + esc(dataBR(r.data)) + '</b> · ' + esc(r.clima || '—') + (r.equipe ? ' · Equipe: ' + esc(r.equipe) : '') + (r.equipamentos ? ' · Equipamentos: ' + esc(r.equipamentos) : '') + '</p>' + (r.atividades ? '<p>' + esc(r.atividades) + '</p>' : '') + (r.ocorrencias ? '<p><i>Ocorrências:</i> ' + esc(r.ocorrencias) + '</p>' : '') + (comFotos && fotos.length ? '<div class="op-fotos">' + fotos.map(f => '<div class="op-foto"><img src="' + esc(f.src) + '" alt=""><div class="op-meta">' + esc(fotoMeta(f) || f.legenda || '') + '</div></div>').join('') + '</div>' : '') + '</div>';
    }).join('');
  }
  function relatorioObraHtml(ctx) {
    const svg = svgCurvaS(curvaS(ctx.obra, ctx.etapas, ctx.medicoes));
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const OF = window.ObrasFin;
    const extra = OF ? ((OF.orcamentoRelatorioHtml && OF.orcamentoRelatorioHtml(ctx)) || '') + ((OF.financeiroRelatorioHtml && OF.financeiroRelatorioHtml(ctx)) || '') : '';
    return '<h1>Relatório de Acompanhamento de Obra</h1><p class="op-meta">' + esc(marca) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>' +
      '<h2>1. Identificação e resumo</h2>' + resumoHtml(ctx) +
      '<h2>2. Cronograma físico-financeiro</h2>' + cronogramaHtml(ctx) +
      (svg ? '<h2>3. Curva S — previsto × realizado</h2><div class="op-svg">' + svg + '</div>' : '') +
      '<h2>4. Medições</h2>' + medicoesHtml(ctx) +
      '<h2>5. Diário de obra (RDO)</h2>' + rdosHtml(ctx, true) + extra;
  }
  function relatorioMedicaoHtml(ctx, m) {
    const { obra, etapas, cliente } = ctx;
    const itens = Array.isArray(m.itens) ? m.itens : [];
    const c = calcMedicao(m, etapas, obra);
    return '<h1>Boletim de Medição nº ' + esc(m.numero || '') + '</h1><p class="op-meta">' + esc(obra.nome || '') + ' · ' + esc(cliente ? cliente.nome : '') + ' · data ' + esc(dataBR(m.data)) + '</p>' +
      '<table><thead><tr><th>Etapa</th><th>Peso</th><th>Valor</th><th>% anterior</th><th>% atual</th><th>Valor medido</th><th>Acumulado</th></tr></thead><tbody>' + itens.map(it => { const e = etapas.find(x => x.id === it.etapa_id); const vt = it.valor_etapa != null ? nnum(it.valor_etapa) : (e ? valorEtapa(e, obra) : 0); return '<tr><td>' + esc(it.nome || (e && e.nome) || '—') + '</td><td>' + fmtNum(nnum(it.peso), 1) + '%</td><td>' + fmtBRL(vt) + '</td><td>' + fmtNum(nnum(it.pct_anterior), 1) + '%</td><td>' + fmtNum(nnum(it.pct), 1) + '%</td><td>' + fmtBRL((nnum(it.pct) - nnum(it.pct_anterior)) / 100 * vt) + '</td><td>' + fmtBRL(nnum(it.pct) / 100 * vt) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p><b>Valor medido na medição:</b> ' + fmtBRL(c.medido) + ' · <b>Acumulado:</b> ' + fmtBRL(c.acumulado) + ' · <b>Saldo:</b> ' + fmtBRL((ctx.resumo.contratoAtualizado || ctx.resumo.baseValor) - c.acumulado) + '</p>' + (m.observacoes ? '<p><b>Observações:</b> ' + esc(m.observacoes) + '</p>' : '');
  }
  function imprimirObra(html) {
    let el = document.getElementById('obra-print');
    if (!el) { el = document.createElement('div'); el.id = 'obra-print'; document.body.appendChild(el); }
    el.innerHTML = html;
    document.body.classList.add('printing-obra');
    const limpar = () => document.body.classList.remove('printing-obra');
    window.addEventListener('afterprint', limpar, { once: true });
    setTimeout(() => { try { window.print(); } catch (e) { limpar(); } setTimeout(limpar, 800); }, 200);
  }
  function baixarArquivo(nome, conteudo, tipo) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo || 'application/json' })); a.download = nome;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function svgParaPng(svgStr) {
    return new Promise((ok, err) => {
      const b64 = btoa(unescape(encodeURIComponent(svgStr)));
      const im = new Image();
      im.onload = () => { try { const m = svgStr.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/); const w = m ? +m[1] : 640, h = m ? +m[2] : 280; const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); } catch (e) { err(e); } };
      im.onerror = err; im.src = 'data:image/svg+xml;base64,' + b64;
    });
  }
  async function exportarObraWord(ctx) {
    try {
      const svg = svgCurvaS(curvaS(ctx.obra, ctx.etapas, ctx.medicoes));
      let chart = '';
      if (svg) { try { chart = '<img src="' + (await svgParaPng(svg)) + '" width="640" style="max-width:100%">'; } catch (e) { chart = ''; } }
      let body = relatorioObraHtml(ctx);
      body = body.replace(/<div class="op-svg">[\s\S]*?<\/div>/, chart ? '<div class="op-svg">' + chart + '</div>' : '');
      const css = 'body{font-family:Calibri,Arial,sans-serif;font-size:10pt;color:#111} h1{font-size:16pt;color:#141416;margin:0 0 4px} h2{font-size:12pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:14px 0 6px} table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;font-size:9pt} th{background:#141416;color:#fff} .op-meta{color:#555;font-size:8.5pt} .op-rdo{border-bottom:1px solid #ddd;padding:6px 0} .op-rdo p{margin:3px 0} .op-fotos{display:block} .op-foto{display:inline-block;width:31%;margin:2px;vertical-align:top;font-size:8pt} .op-foto img{width:100%;max-height:110px}';
      const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Relatório de Obra - ' + esc(ctx.obra.nome || '') + '</title><style>' + css + '</style></head><body>' + body + '</body></html>';
      baixarArquivo(slug(ctx.obra.nome || 'obra') + '-relatorio.doc', '\ufeff' + doc, 'application/msword');
      toast('Word exportado (.doc).');
    } catch (e) { alert('Não foi possível exportar o Word: ' + e.message); }
  }
  const PORTAL_CSS = 'body{margin:0;background:#f7f5f0;color:#141416;font-family:Inter,"Segoe UI",Arial,sans-serif;font-size:14px;line-height:1.5}' +
    'header{background:#141416;color:#fff;padding:16px 24px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}header img{width:44px;height:44px;border-radius:50%;background:#f7f1e3;border:2px solid #C6A15B;object-fit:contain}header b{display:block;font-size:16px}header span{display:block;font-size:10px;color:#C6A15B;text-transform:uppercase;letter-spacing:.1em}header em{margin-left:auto;font-style:normal;font-size:11px;color:#bdb7ab}' +
    'main{max-width:920px;margin:0 auto;padding:24px 18px 60px}.kicker{font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#A9853F;margin:0}h1{margin:4px 0 16px;font-size:26px;letter-spacing:-.02em}' +
    'h2{font-size:15px;margin:26px 0 8px;padding-bottom:4px;border-bottom:2px solid #C6A15B}' +
    '.resumo{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr;gap:10px;margin:14px 0}.resumo>div{background:#fff;border:1px solid #e8e3d9;border-radius:10px;padding:12px}.resumo span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#6f6b63;font-weight:600}.resumo b{display:block;font-size:17px;margin-top:4px}.resumo .big{background:#f7f1e3}.resumo .big b{font-size:24px}' +
    '.bar{height:8px;border-radius:99px;background:#e8e3d9;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:linear-gradient(90deg,#C6A15B,#A9853F)}' +
    'table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e8e3d9;border-radius:8px;overflow:hidden;font-size:12.5px;margin:8px 0}th,td{padding:7px 9px;border-bottom:1px solid #eef1f5;text-align:left;vertical-align:top}th{background:#faf8f4;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#6f6b63}tr:last-child td{border-bottom:0}' +
    'svg{max-width:100%;height:auto;background:#fff;border:1px solid #e8e3d9;border-radius:8px;padding:6px}' +
    '.op-rdo{background:#fff;border:1px solid #e8e3d9;border-radius:10px;padding:12px 14px;margin:10px 0}.op-rdo p{margin:4px 0}.op-meta{color:#6f6b63;font-size:11px}' +
    '.op-fotos{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.op-foto{width:31%}.op-foto img{width:100%;height:130px;object-fit:cover;border-radius:6px}.op-foto .op-meta{margin-top:2px}' +
    'footer{text-align:center;color:#6f6b63;font-size:11px;margin-top:30px}' +
    '@media(max-width:700px){.resumo{grid-template-columns:1fr 1fr}.op-foto{width:47%}}';
  async function montarPortal(ctx) {
    const svg = svgCurvaS(curvaS(ctx.obra, ctx.etapas, ctx.medicoes), { w: 720, h: 300 });
    let logo = '';
    try { const r = await fetch((CORE.marca && CORE.marca.logo) || 'logo.png'); const b = await r.blob(); logo = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }); } catch (e) { /* sem logo */ }
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia', sub = (CORE.marca && CORE.marca.subtitulo) || '';
    const r = ctx.resumo;
    const info = [['Cliente', ctx.cliente && ctx.cliente.nome], ['Imóvel', ctx.imovel && (ctx.imovel.apelido || ctx.imovel.endereco)], ['Endereço', ctx.obra.endereco], ['Tipo', ctx.obra.tipo], ['Status', ctx.obra.status], ['Período', [ctx.obra.data_inicio ? dataBR(ctx.obra.data_inicio) : '', (ctx.contrato && ctx.contrato.prazoAtualizado) || ctx.obra.data_fim].filter(Boolean).join(' a ')], ['Responsável técnico', ctx.obra.responsavel]].filter(x => x[1]);
    const inner = '<header class="pobra"><img src="' + logo + '" alt=""><div><b>' + esc(marca) + '</b><span>' + esc(sub) + '</span></div><em>Atualizado em ' + esc(new Date().toLocaleDateString('pt-BR')) + '</em></header>' +
      '<main><p class="kicker">Acompanhamento de obra</p><h1>' + esc(ctx.obra.nome || '') + '</h1>' +
      '<section class="resumo"><div class="big"><span>Execução física</span><b>' + fmtNum(r.pctFisico, 1) + '%</b><div class="bar"><i style="width:' + Math.min(100, r.pctFisico).toFixed(1) + '%"></i></div></div><div><span>Valor contratado</span><b>' + fmtBRL(r.contratoAtualizado || r.baseValor) + '</b></div><div><span>Valor medido</span><b>' + fmtBRL(r.valorMedido) + '</b></div><div><span>Saldo</span><b>' + fmtBRL(r.saldo) + '</b></div></section>' +
      '<section><h2>Dados da obra</h2><table><tbody>' + info.map(([k, v]) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') + '</tbody></table></section>' +
      '<section><h2>Cronograma</h2>' + cronogramaHtml(ctx) + '</section>' +
      (svg ? '<section><h2>Curva S — previsto × realizado</h2>' + svg + '</section>' : '') +
      '<section><h2>Medições</h2>' + medicoesHtml(ctx) + '</section>' +
      '<section><h2>Diário de obra</h2>' + rdosHtml(ctx, true) + '</section>' +
      '<footer>Documento gerado automaticamente por ' + esc(marca) + '. Valores sujeitos à conferência do responsável técnico.</footer></main>';
    const full = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acompanhamento de Obra — ' + esc(ctx.obra.nome || '') + '</title><style>' + PORTAL_CSS + '</style></head><body>' + inner + '</body></html>';
    return { inner, full, marca, sub };
  }
  async function baixarPortalCliente(ctx) {
    try { const p = await montarPortal(ctx); baixarArquivo('portal-obra-' + slug(ctx.obra.nome || 'obra') + '.html', p.full, 'text/html;charset=utf-8'); toast('Portal do cliente gerado (.html).'); }
    catch (e) { alert('Não foi possível gerar o portal: ' + e.message); }
  }
  async function publicarPortalObra(ctx) {
    if (!window.PlataformaPortal) { alert('Módulo de portal indisponível.'); return; }
    try { const p = await montarPortal(ctx); await window.PlataformaPortal.publicar({ tipo: 'obra', refId: ctx.obra.id, titulo: 'Acompanhamento — ' + (ctx.obra.nome || 'Obra'), html: p.inner }); }
    catch (e) { alert('Não foi possível publicar: ' + e.message); }
  }

  // ---------- registro e boot ----------
  window.ObrasUI = { imprimir: imprimirObra, baixarArquivo, fotoMeta, dataBR, dataHora, calcResumo, valorEtapa, nnum, hojeISO, esc, fmtBRL, fmtNum };
  P.registerView('obras', renderObras);
  // clicar no menu Obras volta para a lista
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('.module-link[data-view="obras"]'); if (a) obraAtual = null; }, true);
})();
