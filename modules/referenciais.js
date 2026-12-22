/* ==========================================================================
   Banco de comparáveis, coletor de anúncios e polos valorizantes
   - Coletor: cole o link + texto/HTML do anúncio e o sistema extrai preço,
     área, quartos, vagas, bairro, cidade/UF, tipo, contato e fonte
   - Banco de comparáveis compartilhado com o laudo (comparaveis_v1 + /api/comparaveis)
   - Exportação CSV no formato aceito pela importação do laudo
   - Polos valorizantes/desvalorizantes (lat/lon, raio) e mapa esquemático em SVG
   Entidade: polos. Depende de core/plataforma.js, modules/plataforma.js,
   modules/obras.js (ObrasUI) e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum, num } = UI;
  const { nnum, baixarArquivo, hojeISO } = OU;

  const BANK_KEY = 'comparaveis_v1';
  const TIPOS_POLO = ['Valorizante', 'Desvalorizante', 'Referência'];
  const TIPOS_IMOVEL = ['', 'Casa', 'Apartamento', 'Sobrado', 'Terreno', 'Chácara/Sítio', 'Galpão', 'Comercial', 'Outro'];
  const PADROES = ['', 'Baixo', 'Normal', 'Alto'];
  const UFS = ['', 'MG', 'SP', 'RJ', 'ES', 'GO', 'DF', 'BA', 'PR', 'SC', 'RS', 'MS', 'MT', 'PA', 'AM', 'CE', 'PE', 'PB', 'RN', 'AL', 'SE', 'PI', 'MA', 'TO', 'RO', 'AC', 'AP', 'RR'];

  (function css() {
    if (document.getElementById('ref-css')) return;
    const s = document.createElement('style'); s.id = 'ref-css';
    s.textContent = '.eng .ref-mapa{padding:14px 16px}' +
      '.eng .ref-mapa svg{width:100%;height:auto;display:block}' +
      '.eng .ref-lista{display:flex;flex-direction:column}' +
      '.eng .ref-polo{display:flex;gap:10px;align-items:flex-start;padding:10px 16px;border-bottom:1px solid #eef1f5}' +
      '.eng .ref-polo:last-child{border-bottom:0}' +
      '.eng .ref-polo .pl-main{flex:1;min-width:0}' +
      '.eng .ref-polo .pl-main b{display:block;font-size:12px}' +
      '.eng .ref-polo .pl-main span{font-size:10.5px;color:var(--muted)}' +
      '.eng .ref-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:middle}' +
      '.eng .ref-dot.v{background:#2f6b4f}.eng .ref-dot.d{background:#9b2c2c}.eng .ref-dot.r{background:#A9853F}' +
      '.eng .ref-tabela th,.eng .ref-tabela td{padding:8px;font-size:11.5px}' +
      '.eng .ref-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .ref-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .ref-acoes button{height:30px;font-size:11px;padding:0 10px}';
    document.head.appendChild(s);
  })();

  const uid = () => 'ref_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const compKey = r => [r.end, r.preco, r.data].join('|');
  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;

  function lerLocal() { try { const b = JSON.parse(localStorage.getItem(BANK_KEY) || '[]'); return Array.isArray(b) ? b : []; } catch (e) { return []; } }
  function gravarLocal(bank) { try { localStorage.setItem(BANK_KEY, JSON.stringify(bank)); } catch (e) { /* quota */ } }
  async function carregarBanco() {
    let bank = lerLocal();
    try {
      if (CORE.server && CORE.server.mode && CORE.server.key) {
        const j = await CORE.server.req('/api/comparaveis');
        if (Array.isArray(j.comparaveis) && j.comparaveis.length) {
          const map = new Map([...bank, ...j.comparaveis].map(x => [compKey(x), x]));
          bank = [...map.values()]; gravarLocal(bank);
        }
      }
    } catch (e) { /* usa local */ }
    return bank;
  }
  async function salvarBanco(bank) {
    gravarLocal(bank);
    try { if (CORE.server && CORE.server.mode && CORE.server.key) await CORE.server.req('/api/comparaveis', { method: 'PUT', body: JSON.stringify(bank) }); } catch (e) { /* fica local */ }
  }
  const recarregar = () => { try { if (window.PlataformaViews && window.PlataformaViews.referenciais) window.PlataformaViews.referenciais(); } catch (e) { /* ignora */ } };

  // ---------- coletor de anúncio (heurística sobre texto/HTML colado) ----------
  function extrairAnuncio(texto, url) {
    const out = { fonte: '', url: String(url || '').trim(), tipo_imovel: '', finalidade: 'Oferta', endereco: '', bairro: '', cidade: '', uf: '', ac: '', at: '', preco: '', quartos: '', vagas: '', contato: '', padrao: '', conserv: '', observacoes: '' };
    let raw = String(texto || '');
    let txt = raw;
    if (/<[a-z][\s\S]*>/i.test(raw)) { try { const d = new DOMParser().parseFromString(raw, 'text/html'); txt = (d.body && (d.body.innerText || d.body.textContent)) || raw; } catch (e) { /* usa texto */ } }
    txt = txt.replace(/\s+/g, ' ').trim();
    const low = txt.toLowerCase();
    const host = (() => { try { return new URL(out.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
    const mapFonte = [[/olx/, 'OLX'], [/vivareal/, 'Viva Real'], [/zapimoveis|zap\.com/, 'ZAP Imóveis'], [/imovelweb/, 'ImóvelWeb'], [/mercadolivre|mercadolibre/, 'Mercado Livre'], [/quintoandar/, 'QuintoAndar'], [/facebook|fb\./, 'Facebook'], [/netimoveis/, 'Netimóveis'], [/chavesnamao/, 'Chaves na Mão'], [/imovel/, 'Portal imobiliário']];
    for (const [re, nome] of mapFonte) if (re.test(host)) { out.fonte = nome; break; }
    if (!out.fonte && host) out.fonte = host;
    if (/apartamento|apto\b|flat/.test(low)) out.tipo_imovel = 'Apartamento';
    else if (/sobrado/.test(low)) out.tipo_imovel = 'Sobrado';
    else if (/casa/.test(low)) out.tipo_imovel = 'Casa';
    else if (/terreno|lote\b|gleba/.test(low)) out.tipo_imovel = 'Terreno';
    else if (/ch[aá]cara|s[ií]tio|fazenda/.test(low)) out.tipo_imovel = 'Chácara/Sítio';
    else if (/galp[aã]o/.test(low)) out.tipo_imovel = 'Galpão';
    else if (/sala|conjunto|loja/.test(low)) out.tipo_imovel = 'Comercial';
    if (/loca[cç][aã]o|aluguel|aluga-se|para alugar/.test(low)) out.finalidade = 'Locação'; else if (/venda|vende-se|à venda/.test(low)) out.finalidade = 'Venda';
    // preço: maior valor R$ encontrado (condomínio/IPTU costumam ser menores); trata "mil"
    const precos = [];
    const rePreco = /R\$\s*([\d][\d\.]*(?:,\d{1,2})?)\s*(mil|milh(?:ão|ões))?/gi;
    let m; while ((m = rePreco.exec(txt))) { let v = Number(String(m[1]).replace(/\./g, '').replace(',', '.')); if (!isFinite(v)) continue; if (m[2]) { if (/milh/i.test(m[2])) v *= 1000000; else if (/mil/i.test(m[2])) v *= 1000; } if (v >= 1000) precos.push(v); }
    if (!precos.length) { const mm = txt.match(/([\d\.]{2,})\s*mil\b/i); if (mm) { const v = Number(mm[1].replace(/\./g, '')); if (isFinite(v)) precos.push(v * 1000); } }
    if (precos.length) out.preco = Math.max(...precos);
    // áreas
    const toNum = s => { const n = Number(String(s || '').replace(',', '.')); return isFinite(n) ? n : ''; };
    const rot = '(?:área construída|area construida|área útil|area util|área privativa|area privativa|construída|construida)';
    const rotT = '(?:área do terreno|area do terreno|área total|area total|terreno|lote)';
    const mAc = txt.match(new RegExp('(\\d+(?:[.,]\\d+)?)\\s*m(?:²|2)?\\s*(?:de\\s+)?' + rot, 'i')) || txt.match(new RegExp(rot + '[^\\d,;]{0,16}(\\d+(?:[.,]\\d+)?)\\s*m(?:²|2)?', 'i'));
    const mAt = txt.match(new RegExp('(\\d+(?:[.,]\\d+)?)\\s*m(?:²|2)?\\s*(?:de\\s+)?' + rotT, 'i')) || txt.match(new RegExp(rotT + '[^\\d,;]{0,16}(\\d+(?:[.,]\\d+)?)\\s*m(?:²|2)?', 'i'));
    const areas = []; const reArea = /(\d+(?:[.,]\d+)?)\s*m(?:²|2|\b)/gi; while ((m = reArea.exec(txt))) { const v = toNum(m[1]); if (v !== '' && v >= 10 && v <= 100000) areas.push(v); }
    if (mAc) out.ac = toNum(mAc[1]);
    if (mAt) out.at = toNum(mAt[1]);
    if ((!out.ac || !out.at) && areas.length) {
      const mx = Math.max(...areas), mn = Math.min(...areas);
      if (out.tipo_imovel === 'Terreno') { if (!out.at) out.at = mx; }
      else if (areas.length >= 2) { if (!out.ac) out.ac = mn; if (!out.at) out.at = mx; }
      else if (!out.ac) out.ac = mx;
    }
    // quartos / vagas / contato
    let mm = txt.match(/(\d+)\s*(?:quartos?|qts?|dormit[oó]rios?|dorm\.?)/i); if (mm) out.quartos = mm[1];
    mm = txt.match(/(\d+)\s*vagas?/i); if (mm) out.vagas = mm[1];
    mm = txt.match(/(\(?\d{2}\)?\s?9?\d{4}[-.\s]?\d{4})/); if (mm) out.contato = mm[1].trim();
    // endereço
    mm = txt.match(/((?:Rua|Av\.?|Avenida|Alameda|Travessa|Praça|Pça\.?|Estrada|Rodovia)\s+[^,;\n]{3,60})/i); if (mm) out.endereco = mm[1].trim().replace(/\s+(?:-|–|—)\s*$/, '');
    // bairro
    mm = txt.match(/bairro[:\s]+([^,.;\n\-–]{2,40})/i);
    if (mm) out.bairro = mm[1].trim();
    else { mm = txt.match(/\b(Jardim|Vila|Residencial|Parque|Loteamento|Condom[ií]nio)\s+([A-ZÀ-Ú][A-Za-zÀ-ú]+(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][A-Za-zÀ-ú]+){0,2})/); if (mm) out.bairro = mm[0].trim(); else if (/\bCentro\b/.test(txt)) out.bairro = 'Centro'; }
    // cidade / UF
    const reCid = /([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+){0,2})\s*[\/\-–]\s*(MG|SP|RJ|ES|GO|DF|BA|PR|SC|RS|MS|MT|PA|AM|CE|PE|PB|RN|AL|SE|PI|MA|TO|RO|AC|AP|RR)\b/;
    mm = txt.match(reCid); if (mm) { out.cidade = mm[1].trim(); out.uf = mm[2]; }
    // padrão / conservação
    if (/alto padr[aã]o|luxo|sofisticad/.test(low)) out.padrao = 'Alto'; else if (/baixo padr[aã]o|popular/.test(low)) out.padrao = 'Baixo'; else if (/padr[aã]o normal|m[eé]dio padr[aã]o/.test(low)) out.padrao = 'Normal';
    if (/[oó]timo estado|[oó]tima conserva/.test(low)) out.conserv = 'Ótimo'; else if (/bom estado|bem conservad/.test(low)) out.conserv = 'Bom'; else if (/regular|reparos/.test(low)) out.conserv = 'Regular'; else if (/ruim|p[eé]ssimo/.test(low)) out.conserv = 'Ruim';
    return out;
  }

  // ---------- mapa SVG (polos + comparáveis) ----------
  function svgMapa(bank, polos) {
    const pts = [];
    (bank || []).forEach(r => { const la = Number(r.lat), lo = Number(r.lon); if (r.lat !== '' && r.lon !== '' && r.lat != null && r.lon != null && isFinite(la) && isFinite(lo)) pts.push({ lat: la, lon: lo }); });
    (polos || []).forEach(p => { const la = Number(p.lat), lo = Number(p.lon); if (p.lat !== '' && p.lon !== '' && p.lat != null && p.lon != null && isFinite(la) && isFinite(lo)) pts.push({ lat: la, lon: lo }); });
    if (!pts.length) return '';
    let minLat = Math.min(...pts.map(x => x.lat)), maxLat = Math.max(...pts.map(x => x.lat)), minLon = Math.min(...pts.map(x => x.lon)), maxLon = Math.max(...pts.map(x => x.lon));
    (polos || []).forEach(p => { const d = (nnum(p.raio) || 0) / 111320; const la = Number(p.lat), lo = Number(p.lon); if (isFinite(la) && isFinite(lo) && d > 0) { minLat = Math.min(minLat, la - d); maxLat = Math.max(maxLat, la + d); minLon = Math.min(minLon, lo - d); maxLon = Math.max(maxLon, lo + d); } });
    if (maxLat - minLat < 0.002) { maxLat += 0.001; minLat -= 0.001; }
    if (maxLon - minLon < 0.002) { maxLon += 0.001; minLon -= 0.001; }
    const W = 720, H = 420, pad = 36;
    const x = lon => pad + (W - pad * 2) * ((lon - minLon) / (maxLon - minLon));
    const y = lat => pad + (H - pad * 2) * (1 - (lat - minLat) / (maxLat - minLat));
    const GRAU_M = 111320;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img">';
    for (let i = 0; i <= 5; i++) {
      const gx = pad + (W - pad * 2) * i / 5, gy = pad + (H - pad * 2) * i / 5;
      s += '<line x1="' + gx.toFixed(1) + '" y1="' + pad + '" x2="' + gx.toFixed(1) + '" y2="' + (H - pad) + '" stroke="#eef1f5"/><line x1="' + pad + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pad) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5"/>';
    }
    (polos || []).forEach(p => {
      const la = Number(p.lat), lo = Number(p.lon); if (p.lat === '' || p.lon === '' || p.lat == null || p.lon == null || !isFinite(la) || !isFinite(lo)) return;
      const raioM = nnum(p.raio) || 0;
      const rx = raioM > 0 ? (W - pad * 2) * (raioM / GRAU_M) / (maxLon - minLon) : 14;
      const ry = raioM > 0 ? (H - pad * 2) * (raioM / GRAU_M) / (maxLat - minLat) : 14;
      const cor = /valoriz/i.test(p.tipo || '') ? '#2f6b4f' : /desvaloriz/i.test(p.tipo || '') ? '#9b2c2c' : '#A9853F';
      const cx = x(lo), cy = y(la);
      s += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + Math.min(230, Math.max(8, rx)).toFixed(1) + '" ry="' + Math.min(190, Math.max(8, ry)).toFixed(1) + '" fill="' + cor + '" fill-opacity="0.14" stroke="' + cor + '" stroke-width="1.5"/>';
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.5" fill="' + cor + '"/>';
      s += '<text x="' + (cx + 6).toFixed(1) + '" y="' + (cy - 6).toFixed(1) + '" font-size="10" font-weight="700" fill="' + cor + '">' + esc(String(p.nome || 'Polo').slice(0, 22)) + '</text>';
    });
    (bank || []).forEach(r => {
      const la = Number(r.lat), lo = Number(r.lon); if (r.lat === '' || r.lon === '' || r.lat == null || r.lon == null || !isFinite(la) || !isFinite(lo)) return;
      s += '<circle cx="' + x(lo).toFixed(1) + '" cy="' + y(la).toFixed(1) + '" r="4.5" fill="#141416" stroke="#fff" stroke-width="1.2"><title>' + esc((r.end || 'Comparável') + (nnum(r.vu) ? ' — ' + fmtBRL(nnum(r.vu)) + '/m²' : '')) + '</title></circle>';
    });
    s += '<text x="' + pad + '" y="' + (H - 10) + '" font-size="9.5" fill="#475467">● comparáveis · círculos: polos (verde valorizante · vermelho desvalorizante · dourado referência)</text>';
    s += '</svg>';
    return s;
  }

  // ---------- view ----------
  async function renderReferenciais() {
    const sec = document.querySelector('.view[data-view="referenciais"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Laudos e avaliações</span><h1>Banco de comparáveis</h1><p>Coletor de anúncios, banco de dados de mercado compartilhado com o laudo, polos valorizantes e mapa.</p></div><div class="page-actions"><button type="button" class="sec" id="ref-csv">Exportar CSV (para o laudo)</button><button type="button" class="sec" id="ref-novo">+ Novo comparável</button><button type="button" id="ref-coletar">Coletar anúncio</button></div></div><div id="ref-conteudo"><div class="panel"><div class="empty">Carregando banco de comparáveis…</div></div></div>';
    sec.querySelector('#ref-coletar').onclick = () => abrirColetor(sec);
    sec.querySelector('#ref-novo').onclick = () => abrirComparavelModal(sec, -1, null);
    sec.querySelector('#ref-csv').onclick = async () => { const bank = await carregarBanco(); exportarCsv(bank); };
    const [bank, polosR] = await Promise.all([carregarBanco(), P.listar('polos')]);
    const polos = polosR.lista || [];
    const box = sec.querySelector('#ref-conteudo'); if (!box) return;
    const vus = bank.map(r => nnum(r.vu) || (nnum(r.preco) && (nnum(r.ac) || nnum(r.at))) ? (nnum(r.vu) || nnum(r.preco) / (nnum(r.ac) || nnum(r.at))) : 0).filter(v => v > 0);
    const mediaVu = vus.length ? vus.reduce((s, v) => s + v, 0) / vus.length : 0;
    const minVu = vus.length ? Math.min(...vus) : 0, maxVu = vus.length ? Math.max(...vus) : 0;
    const nVal = polos.filter(p => /valoriz/i.test(p.tipo || '') && !/desvaloriz/i.test(p.tipo || '')).length;
    const nDes = polos.filter(p => /desvaloriz/i.test(p.tipo || '')).length;

    let html = '<div class="stats">' +
      '<div class="stat"><div class="stat-label">Comparáveis no banco</div><div class="stat-value">' + bank.length + '</div><div class="stat-note">' + bank.filter(r => /oferta/i.test(r.tipo || '')).length + ' oferta(s) · ' + bank.filter(r => /venda/i.test(r.tipo || '')).length + ' venda(s)</div></div>' +
      '<div class="stat"><div class="stat-label">Valor unitário médio</div><div class="stat-value" style="font-size:19px">' + (mediaVu > 0 ? fmtBRL(mediaVu) + '/m²' : '—') + '</div><div class="stat-note">' + (vus.length ? vus.length + ' comparável(is) com R$/m²' : 'informe área e preço') + '</div></div>' +
      '<div class="stat"><div class="stat-label">Faixa unitária</div><div class="stat-value" style="font-size:17px">' + (vus.length ? fmtBRL(minVu) + ' – ' + fmtBRL(maxVu) : '—') + '</div><div class="stat-note">mínimo e máximo do banco</div></div>' +
      '<div class="stat"><div class="stat-label">Polos cadastrados</div><div class="stat-value">' + polos.length + '</div><div class="stat-note">' + nVal + ' valorizante(s) · ' + nDes + ' desvalorizante(s)</div></div>' +
      '</div>';

    html += '<div class="panel"><div class="panel-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="ref-busca" type="text" placeholder="Buscar por endereço, bairro, cidade, fonte, tipo…"></div><span class="panel-count" id="ref-count"></span></div><div id="ref-lista"></div></div>';

    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Polos valorizantes e desvalorizantes</strong><span class="panel-count">' + polos.length + ' polo(s)</span><button type="button" id="ref-polo-novo" style="margin-left:10px">+ Novo polo</button></div><div class="plat-grid" style="margin:0">' +
      '<div class="ref-mapa" id="ref-mapa">' + (() => { const svg = svgMapa(bank, polos); return svg ? svg : '<div class="empty" style="padding:30px 10px"><strong>Mapa indisponível</strong><p>Informe latitude e longitude nos comparáveis e/ou polos (ex.: Google Maps → botão direito → copiar coordenadas) para plotar o mapa.</p></div>'; })() + '</div>' +
      '<div class="ref-lista" id="ref-polos">' + (polos.length ? polos.map(p => { const cls = /desvaloriz/i.test(p.tipo || '') ? 'd' : /valoriz/i.test(p.tipo || '') ? 'v' : 'r'; return '<div class="ref-polo"><div class="pl-main"><b><span class="ref-dot ' + cls + '"></span>' + esc(p.nome || 'Polo') + '</b><span>' + esc([p.tipo, nnum(p.raio) ? 'raio ' + fmtNum(nnum(p.raio), 0) + ' m' : '', (p.lat !== '' && p.lon !== '' && p.lat != null && p.lon != null) ? Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5) : '', p.observacoes].filter(Boolean).join(' · ') || '—') + '</span></div><div class="row-actions"><button type="button" class="sec" data-polo-edit="' + esc(p.id) + '">Editar</button><button type="button" class="btn-danger" data-polo-del="' + esc(p.id) + '">Excluir</button></div></div>'; }).join('') : '<div class="empty" style="padding:30px 16px"><strong>Nenhum polo cadastrado</strong><p>Cadastre polos (shopping, escola, aterro, indústria, área nobre) com latitude/longitude e raio de influência.</p></div>') + '</div></div></div>';

    box.innerHTML = html;

    const pintar = () => {
      const term = String((box.querySelector('#ref-busca') || {}).value || '').toLowerCase().trim();
      const idxList = bank.map((r, i) => ({ r, i })).filter(x => !term || [x.r.end, x.r.bairro, x.r.cidade, x.r.uf, x.r.fonte, x.r.tipo_imovel, x.r.tipo, x.r.observacoes, x.r.url].join(' ').toLowerCase().includes(term));
      box.querySelector('#ref-count').textContent = idxList.length + ' de ' + bank.length + ' comparável(is)';
      const listEl = box.querySelector('#ref-lista');
      if (!idxList.length) {
        listEl.innerHTML = vazio(bank.length ? 'Nenhum comparável encontrado' : 'Banco de comparáveis vazio', bank.length ? 'Ajuste a busca.' : 'Use o “Coletar anúncio” (cole o link e o texto do anúncio) ou cadastre comparáveis manualmente. O banco é o mesmo usado pelo laudo em “Carregar do banco”.', '');
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table ref-tabela"><thead><tr><th>Comparável</th><th>Data</th><th style="text-align:right">Área</th><th style="text-align:right">Preço</th><th style="text-align:right">R$/m²</th><th>Fonte</th><th></th></tr></thead><tbody>' + idxList.map(({ r, i }) => {
        const area = nnum(r.ac) || nnum(r.at); const vu = nnum(r.vu) || (area > 0 ? nnum(r.preco) / area : 0);
        const sub = [r.tipo_imovel, r.bairro, [r.cidade, r.uf].filter(Boolean).join('/'), r.quartos ? r.quartos + ' qto(s)' : '', r.vagas ? r.vagas + ' vaga(s)' : '', r.tipo].filter(Boolean).join(' · ');
        return '<tr><td><div class="row-title">' + esc(r.end || '—') + '</div>' + (sub ? '<div class="row-sub">' + esc(sub) + '</div>' : '') + '</td><td>' + esc(dataBR(r.data)) + '</td><td style="text-align:right">' + (area > 0 ? fmtNum(area, 2) + ' m²' : '—') + '</td><td style="text-align:right">' + (nnum(r.preco) > 0 ? fmtBRL(nnum(r.preco)) : '—') + '</td><td style="text-align:right;font-weight:600">' + (vu > 0 ? fmtBRL(vu) : '—') + '</td><td>' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.fonte || 'link') + '</a>' : esc(r.fonte || '—')) + '</td><td><div class="row-actions"><button type="button" class="sec" data-ref-edit="' + i + '">Editar</button><button type="button" class="btn-danger" data-ref-del="' + i + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.refEdit != null) abrirComparavelModal(sec, Number(b.dataset.refEdit), bank[Number(b.dataset.refEdit)]);
        if (b.dataset.refDel != null) {
          if (!confirm('Excluir este comparável do banco?')) return;
          const bank2 = (await carregarBanco()).filter((_, i) => i !== Number(b.dataset.refDel));
          await salvarBanco(bank2); toast('Comparável excluído.'); recarregar();
        }
      };
    };
    box.querySelector('#ref-busca').addEventListener('input', pintar);
    pintar();

    box.querySelector('#ref-polo-novo').onclick = () => abrirPoloModal(sec, null);
    box.querySelectorAll('[data-polo-edit]').forEach(b => b.onclick = () => abrirPoloModal(sec, polos.find(p => p.id === b.dataset.poloEdit)));
    box.querySelectorAll('[data-polo-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este polo?')) return; await P.excluir('polos', b.dataset.poloDel); toast('Polo excluído.'); recarregar(); });
  }

  // ---------- modais ----------
  function camposComparavel(d) {
    d = d || {};
    const tipoSel = d.tipo || 'Oferta';
    return inp('Endereço / descrição', 'f-end', d.end, null, 'full') +
      inp('Bairro', 'f-bairro', d.bairro) + inp('Cidade', 'f-cidade', d.cidade) + sel('UF', 'f-uf', d.uf || '', UFS) +
      sel('Tipo de imóvel', 'f-tipoimv', d.tipo_imovel || '', TIPOS_IMOVEL) + sel('Condição', 'f-tipo', tipoSel, ['Oferta', 'Venda']) +
      inp('Data da coleta', 'f-data', d.data || hojeISO(), { type: 'date' }) + inp('Fonte', 'f-fonte', d.fonte) +
      inp('Área construída (m²)', 'f-ac', d.ac, { type: 'number', extra: 'step="any" min="0"' }) + inp('Área do terreno (m²)', 'f-at', d.at, { type: 'number', extra: 'step="any" min="0"' }) +
      inp('Preço total (R$)', 'f-preco', d.preco, { type: 'number', extra: 'step="any" min="0"' }) + inp('Valor unitário (R$/m²) — opcional', 'f-vu', d.vu, { type: 'number', extra: 'step="any" min="0"' }) +
      sel('Padrão construtivo', 'f-padrao', d.padrao || '', PADROES) + inp('Conservação', 'f-conserv', d.conserv) +
      inp('Quartos', 'f-quartos', d.quartos, { type: 'number', extra: 'step="1" min="0"' }) + inp('Vagas', 'f-vagas', d.vagas, { type: 'number', extra: 'step="1" min="0"' }) +
      inp('URL do anúncio', 'f-url', d.url, null, 'full') + inp('Contato (telefone / e-mail)', 'f-contato', d.contato) +
      inp('Latitude (opcional)', 'f-lat', d.lat, { type: 'number', extra: 'step="any"' }) + inp('Longitude (opcional)', 'f-lon', d.lon, { type: 'number', extra: 'step="any"' }) +
      ta('Observações', 'f-obs', d.observacoes, 'full');
  }
  function preencherComparavel(m, d) {
    const set = (id, v) => { const e = m.querySelector('#' + id); if (e) e.value = v == null ? '' : v; };
    set('f-end', d.end); set('f-bairro', d.bairro); set('f-cidade', d.cidade); set('f-uf', d.uf || ''); set('f-tipoimv', TIPO_IMOVEL_SAFE(d.tipo_imovel)); set('f-tipo', d.tipo || 'Oferta'); set('f-data', d.data || hojeISO()); set('f-fonte', d.fonte);
    set('f-ac', d.ac); set('f-at', d.at); set('f-preco', d.preco); set('f-vu', d.vu); set('f-padrao', d.padrao || ''); set('f-conserv', d.conserv); set('f-quartos', d.quartos); set('f-vagas', d.vagas);
    set('f-url', d.url); set('f-contato', d.contato); set('f-lat', d.lat); set('f-lon', d.lon); set('f-obs', d.observacoes);
  }
  const TIPO_IMOVEL_SAFE = t => TIPOS_IMOVEL.includes(t) ? t : '';
  function coletarComparavel(m, base) {
    const g = id => { const e = m.querySelector('#' + id); return e ? String(e.value || '').trim() : ''; };
    const gn = id => { const v = num(g(id)); return v == null ? '' : v; };
    const end = g('f-end') || [g('f-bairro'), g('f-cidade')].filter(Boolean).join(', ');
    const ac = gn('f-ac'), at = gn('f-at'), preco = gn('f-preco');
    let vu = gn('f-vu');
    if ((vu === '' || vu == null) && preco > 0 && (ac > 0 || at > 0)) vu = r2(preco / (ac > 0 ? ac : at));
    const quartos = gn('f-quartos'), vagas = gn('f-vagas');
    return Object.assign({}, base || {}, {
      id: (base && base.id) || uid(), end, bairro: g('f-bairro'), cidade: g('f-cidade'), uf: g('f-uf'), tipo_imovel: g('f-tipoimv'), tipo: g('f-tipo'), data: g('f-data') || hojeISO(), fonte: g('f-fonte'),
      ac, at, preco, vu: vu === '' ? '' : vu, padrao: g('f-padrao'), conserv: g('f-conserv'), quartos, vagas, url: g('f-url'), contato: g('f-contato'),
      lat: g('f-lat'), lon: g('f-lon'), observacoes: g('f-obs'), detalhes: { quartos, vagas, url: g('f-url') }
    });
  }
  function abrirComparavelModal(sec, idx, d) {
    const novo = idx < 0;
    abrirModal({
      kicker: 'Banco de comparáveis', titulo: novo ? 'Novo comparável' : 'Editar comparável', salvar: novo ? 'Adicionar ao banco' : 'Salvar alterações',
      corpo: camposComparavel(d || {}),
      depois: m => { const p = m.querySelector('#f-preco'), a = m.querySelector('#f-ac'), t = m.querySelector('#f-at'), vu = m.querySelector('#f-vu'); const calc = () => { const pr = nnum(p.value), ar = nnum(a.value) || nnum(t.value); if (pr > 0 && ar > 0 && !vu.dataset.manual) vu.value = r2(pr / ar); }; [p, a, t].forEach(el => el.addEventListener('input', calc)); vu.addEventListener('input', () => { vu.dataset.manual = '1'; }); },
      salvar: async m => {
        const rec = coletarComparavel(m, d || null);
        if (!rec.end && !(rec.preco > 0)) throw new Error('Informe ao menos o endereço ou o preço do comparável.');
        const bank = await carregarBanco();
        if (novo) bank.push(rec); else if (idx >= 0 && idx < bank.length) bank[idx] = rec; else bank.push(rec);
        await salvarBanco(bank); toast('Comparável salvo no banco (' + bank.length + ' no total).'); recarregar();
      }
    });
  }
  function abrirColetor(sec) {
    abrirModal({
      kicker: 'Coletor de anúncios', titulo: 'Coletar dados de um anúncio', salvar: 'Adicionar ao banco',
      corpo: '<div class="full"><p class="ajuda" style="margin:0 0 6px">Abra o anúncio, copie o link e selecione/copie o texto da página (ou o HTML) e cole abaixo. O coletor extrai preço, áreas, quartos, vagas, bairro, cidade/UF, tipo, contato e a fonte pelo domínio. Confira e ajuste os campos antes de salvar.</p><label style="display:block;font-size:10.5px;font-weight:600;color:var(--ink-2);margin-bottom:4px">Texto ou HTML do anúncio</label><textarea id="f-anuncio" rows="4" placeholder="Cole aqui o texto do anúncio (ex.: Casa à venda no Bairro Centro, 3 quartos, 120 m², R$ 450.000 — Três Pontas/MG…)"></textarea><div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="sec" id="f-extrair">Extrair dados do anúncio</button><span class="ajuda" id="f-extrair-msg"></span></div></div>' +
        '<div class="full" style="border-top:1px solid var(--line);padding-top:10px;margin-top:4px"></div>' +
        camposComparavel({}),
      depois: m => {
        const btn = m.querySelector('#f-extrair'), msg = m.querySelector('#f-extrair-msg'), taEl = m.querySelector('#f-anuncio');
        btn.onclick = () => {
          const txt = taEl.value.trim(); const url = val(m, 'f-url');
          if (!txt && !url) { msg.textContent = 'Cole o texto do anúncio e/ou informe a URL.'; return; }
          const d = extrairAnuncio(txt, url);
          const end = d.endereco || [d.bairro, d.cidade].filter(Boolean).join(', ') || (d.tipo_imovel ? d.tipo_imovel + (d.bairro ? ' — ' + d.bairro : '') : '');
          preencherComparavel(m, { end, bairro: d.bairro, cidade: d.cidade, uf: d.uf, tipo_imovel: d.tipo_imovel, tipo: d.finalidade === 'Locação' ? 'Oferta' : d.finalidade, data: hojeISO(), fonte: d.fonte, ac: d.ac, at: d.at, preco: d.preco, padrao: d.padrao, conserv: d.conserv, quartos: d.quartos, vagas: d.vagas, url: d.url, contato: d.contato });
          const p = m.querySelector('#f-preco'), a = m.querySelector('#f-ac'), t = m.querySelector('#f-at'), vu = m.querySelector('#f-vu'); const pr = nnum(p.value), ar = nnum(a.value) || nnum(t.value); if (pr > 0 && ar > 0) vu.value = r2(pr / ar);
          const achou = [d.preco ? 'preço' : '', (d.ac || d.at) ? 'área' : '', d.tipo_imovel ? 'tipo' : '', d.bairro || d.cidade ? 'local' : ''].filter(Boolean);
          msg.textContent = achou.length ? 'Extraído: ' + achou.join(', ') + '. Revise os campos abaixo.' : 'Não encontrei dados reconhecíveis; preencha manualmente.';
        };
      },
      salvar: async m => {
        const rec = coletarComparavel(m, null);
        if (!rec.end && !(rec.preco > 0)) throw new Error('Informe ao menos o endereço ou o preço do comparável.');
        const bank = await carregarBanco(); bank.push(rec); await salvarBanco(bank);
        toast('Comparável adicionado ao banco (' + bank.length + ' no total).'); recarregar();
      }
    });
  }
  function abrirPoloModal(sec, p) {
    p = p || {};
    abrirModal({
      kicker: 'Polos valorizantes / desvalorizantes', titulo: p.id ? 'Editar polo' : 'Novo polo', salvar: p.id ? 'Salvar alterações' : 'Adicionar polo',
      corpo: inp('Nome do polo *', 'f-nome', p.nome, null, 'full') + sel('Tipo', 'f-tipo', p.tipo || 'Valorizante', TIPOS_POLO) +
        inp('Latitude', 'f-lat', p.lat, { type: 'number', extra: 'step="any"' }) + inp('Longitude', 'f-lon', p.lon, { type: 'number', extra: 'step="any"' }) +
        inp('Raio de influência (m)', 'f-raio', p.raio, { type: 'number', extra: 'step="any" min="0"' }) + inp('Observações', 'f-obs', p.observacoes, null, 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome do polo.');
        const r = await P.salvar('polos', { id: p.id, nome, tipo: val(m, 'f-tipo'), lat: num(val(m, 'f-lat')) != null ? num(val(m, 'f-lat')) : '', lon: num(val(m, 'f-lon')) != null ? num(val(m, 'f-lon')) : '', raio: nnum(num(val(m, 'f-raio'))), observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Polo salvo e sincronizado.' : 'Polo salvo neste navegador.'); recarregar();
      }
    });
  }

  // ---------- CSV para o laudo ----------
  function exportarCsv(bank) {
    if (!bank.length) { alert('Banco de comparáveis vazio.'); return; }
    const head = ['Endereço', 'Fonte', 'Tipo', 'Data', 'Área terreno', 'Área construída', 'Padrão', 'Conservação', 'Preço', 'Valor unitário'];
    const escCsv = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const linhas = bank.map(r => [r.end, [r.fonte, r.contato].filter(Boolean).join(' '), r.tipo || 'Oferta', r.data || '', r.at || '', r.ac || '', r.padrao || '', r.conserv || '', r.preco || '', r.vu || ''].map(escCsv).join(';'));
    const csv = '\ufeff' + head.map(escCsv).join(';') + '\n' + linhas.join('\n');
    baixarArquivo('comparaveis-para-laudo.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV exportado: importe no laudo em 5. Diagnóstico de mercado → Importar CSV/colar.');
  }

  window.ReferenciaisModulo = { extrairAnuncio, svgMapa, exportarCsv };
  P.registerView('referenciais', renderReferenciais);
})();
