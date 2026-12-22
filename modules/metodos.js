/* ==========================================================================
   Laudos — métodos avançados e pareceres
   - Método evolutivo: terreno + custo de reedição das benfeitorias (CUB/SINAPI)
     com depreciação de Ross-Heideck e fator de comercialização
   - Avaliação rural (NBR 14653-3): terras nuas (R$/ha) com fatores de localização,
     aptidão e topografia + benfeitorias, máquinas e lavouras
   - PTAM: Parecer Técnico de Avaliação Mercadológica com pesquisa de comparáveis,
     média/min/máx unitários, valor estimado, faixa de valores e valor adotado
   - Emissão em PDF (impressão), Word (.doc) e Excel (.xls)
   Entidade: pareceres. Depende de core/plataforma.js, modules/plataforma.js,
   modules/obras.js (ObrasUI) e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum, num } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);

  const TIPOS = {
    evolutivo: { nome: 'Método evolutivo', curto: 'Evolutivo', desc: 'Terreno + custo de reedição das benfeitorias (CUB/SINAPI) com depreciação de Ross-Heideck e fator de comercialização.' },
    rural: { nome: 'Avaliação rural (NBR 14653-3)', curto: 'Rural', desc: 'Terras nuas por hectare com fatores de localização, aptidão e topografia, mais benfeitorias, máquinas e lavouras.' },
    ptam: { nome: 'PTAM — Parecer Técnico de Avaliação Mercadológica', curto: 'PTAM', desc: 'Pesquisa de comparáveis, valor unitário médio, valor estimado, faixa de valores e valor adotado.' }
  };
  const HEIDECKE = [
    { v: 1, t: '1 — Novo' }, { v: 1.5, t: '1,5 — Entre novo e regular' }, { v: 2, t: '2 — Regular' },
    { v: 2.5, t: '2,5 — Entre regular e reparos simples' }, { v: 3, t: '3 — Necessitando reparos simples' },
    { v: 3.5, t: '3,5 — Entre reparos simples e importantes' }, { v: 4, t: '4 — Necessitando reparos importantes' },
    { v: 4.5, t: '4,5 — Entre reparos importantes e sem valor' }, { v: 5, t: '5 — Sem valor' }
  ];
  const HEIDECKE_C = { 1: 0, 1.5: 0.0032, 2: 0.0252, 2.5: 0.0809, 3: 0.1810, 3.5: 0.3320, 4: 0.5260, 4.5: 0.7520, 5: 1 };
  const GRAUS = [{ v: '', t: '—' }, { v: 'I', t: 'Grau I' }, { v: 'II', t: 'Grau II' }, { v: 'III', t: 'Grau III' }];

  let parecerAtual = null;
  let draft = null;

  (function css() {
    if (document.getElementById('met-css')) return;
    const s = document.createElement('style'); s.id = 'met-css';
    s.textContent =
      '.eng .met-res{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:14px 16px}' +
      '@media(max-width:700px){.eng .met-res{grid-template-columns:1fr}}' +
      '.eng .met-res .box{border:1px solid var(--line);border-radius:9px;padding:11px 12px;background:#fff}' +
      '.eng .met-res .box span{display:block;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--muted)}' +
      '.eng .met-res .box b{display:block;font-family:"Plus Jakarta Sans","Inter",sans-serif;font-size:19px;letter-spacing:-.02em;margin-top:3px}' +
      '.eng .met-res .box.destaque{grid-column:1/-1;background:#faf8f4;border-color:var(--gold-line)}' +
      '.eng .met-res .box.destaque b{font-size:26px}' +
      '.eng .met-tabela input[type=number],.eng .met-tabela input[type=text],.eng .met-tabela input[type=date]{height:30px;font-size:11.5px;padding:3px 6px;width:100%;min-width:80px}' +
      '.eng .met-tabela td,.eng .met-tabela th{padding:7px 8px;font-size:11.5px}' +
      '.eng .met-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .met-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .met-inline{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap}' +
      '.eng .met-inline button{height:36px;font-size:11px;padding:0 10px}';
    document.head.appendChild(s);
  })();

  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const slug = t => String(t || 'parecer').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'parecer';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.metodos === 'function') window.PlataformaViews.metodos(); } catch (e) { /* ignora */ } };
  const tipoInfo = t => TIPOS[t] || TIPOS.evolutivo;

  // ---------- novo / estado ----------
  function novo(tipo) {
    parecerAtual = null; draft = null;
    if (!tipo || !TIPOS[tipo]) return;
    draft = {
      tipo, titulo: tipoInfo(tipo).nome, cliente_id: '', imovel_id: '', data_base: hojeISO(),
      responsavel: (CORE.config && CORE.config.engenheiro) || '', endereco: '', matricula: '', observacoes: ''
    };
    if (tipo === 'evolutivo') Object.assign(draft, { area_terreno: '', valor_unit_terreno: '', fator_localizacao: 1, area_construida: '', custo_unit: '', idade: '', vida_util: 50, estado: 2, fator_com: 100, grau_fund: '', grau_prec: '' });
    if (tipo === 'rural') Object.assign(draft, { municipio: '', area_ha: '', terra_ha: '', vu_ha: '', fat_loc: 1, fat_apt: 1, fat_topo: 1, bens: '', maquinas: '', lavouras: '', fator_com: 100, grau_fund: '', grau_prec: '' });
    if (tipo === 'ptam') Object.assign(draft, { finalidade: 'Conhecer o valor de mercado do imóvel', tipo_imovel: '', area: '', valor_adotado: '', comparaveis: [{ desc: '', area: '', valor: '', fonte: '', data: '' }] });
  }

  // ---------- cálculos ----------
  function calcParecer(p) {
    const out = { valor: 0 };
    if (!p) return out;
    if (p.tipo === 'evolutivo') {
      const at = nnum(p.area_terreno), vut = nnum(p.valor_unit_terreno), fl = nnum(p.fator_localizacao) || 1;
      const vt = at * vut * fl;
      const ac = nnum(p.area_construida), cu = nnum(p.custo_unit);
      const cb = ac * cu;
      const idade = nnum(p.idade), vida = nnum(p.vida_util) || 50, estado = nnum(p.estado) || 2;
      const x = Math.min(1, Math.max(0, vida > 0 ? idade / vida : 0));
      const a = 0.5 * (x + x * x);
      const c = HEIDECKE_C[estado] != null ? HEIDECKE_C[estado] : 0.0252;
      const kd = a + c * (1 - a);
      const cd = cb * kd;
      const sub = vt + cd;
      const fc = (nnum(p.fator_com) || 100) / 100;
      const valor = sub * fc;
      Object.assign(out, { vt, cb, kd, cd, sub, fc, valor, x, estado, c, dep: 1 - kd, valorM2: ac > 0 ? valor / ac : 0, idade, vida });
    } else if (p.tipo === 'rural') {
      const ha = nnum(p.terra_ha), vu = nnum(p.vu_ha);
      const fl = nnum(p.fat_loc) || 1, fa = nnum(p.fat_apt) || 1, ft = nnum(p.fat_topo) || 1;
      const vt = ha * vu * fl * fa * ft;
      const bens = nnum(p.bens), maq = nnum(p.maquinas), lav = nnum(p.lavouras);
      const sub = vt + bens + maq + lav;
      const fc = (nnum(p.fator_com) || 100) / 100;
      const valor = sub * fc;
      const areaTotal = nnum(p.area_ha) || ha;
      Object.assign(out, { vt, bens, maq, lav, sub, fc, valor, ha, vu, areaTotal, valorHa: areaTotal > 0 ? valor / areaTotal : 0, fl, fa, ft });
    } else {
      const comps = (p.comparaveis || []).map(c => ({ desc: c.desc || '', area: c.area, valor: c.valor, fonte: c.fonte || '', data: c.data || '', areaN: nnum(c.area), valorN: nnum(c.valor), vu: nnum(c.area) > 0 ? nnum(c.valor) / nnum(c.area) : 0 })).filter(c => c.areaN > 0 && c.valorN > 0 && c.vu > 0);
      const vus = comps.map(c => c.vu);
      const media = vus.length ? vus.reduce((s, v) => s + v, 0) / vus.length : 0;
      const min = vus.length ? Math.min(...vus) : 0, max = vus.length ? Math.max(...vus) : 0;
      const area = nnum(p.area);
      const estimado = media * area;
      const adotado = nnum(p.valor_adotado) || estimado;
      Object.assign(out, { comps, vus, media, min, max, area, estimado, faixaMin: min * area, faixaMax: max * area, valor: adotado, adotado });
    }
    return out;
  }

  // ---------- lista ----------
  async function renderMetodos() {
    const sec = document.querySelector('.view[data-view="metodos"]'); if (!sec) return;
    if (draft || parecerAtual) return renderBuilder(sec);
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Laudos — métodos avançados</span><h1>Avaliações e pareceres</h1><p>Método evolutivo, avaliação rural (NBR 14653-3) e PTAM.</p></div><div class="page-actions"><button type="button" class="sec" data-novo-tipo="evolutivo">+ Evolutivo</button><button type="button" class="sec" data-novo-tipo="rural">+ Rural (NBR 14653-3)</button><button type="button" id="met-novo-ptam">+ PTAM</button></div></div><div id="met-conteudo"><div class="panel"><div class="empty">Carregando pareceres…</div></div></div>';
    sec.querySelectorAll('[data-novo-tipo]').forEach(b => b.onclick = () => { novo(b.dataset.novoTipo); renderMetodos(); });
    sec.querySelector('#met-novo-ptam').onclick = () => { novo('ptam'); renderMetodos(); };
    const [res, cli, imv] = await Promise.all([P.listar('pareceres'), P.listar('clientes'), P.listar('imoveis')]);
    const box = sec.querySelector('#met-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(b.atualizado_em || b.data_base || '').localeCompare(String(a.atualizado_em || a.data_base || '')));
    const nomeCli = id => (cli.lista.find(c => c.id === id) || {}).nome || '';
    const nomeImv = id => { const i = imv.lista.find(x => x.id === id); return i ? (i.apelido || i.endereco || '') : ''; };
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><strong>Pareceres e avaliações salvas</strong><span class="panel-count">' + lista.length + ' registro(s)</span></div>' +
      (lista.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Tipo</th><th>Título</th><th>Cliente / imóvel</th><th>Data-base</th><th style="text-align:right">Valor</th><th></th></tr></thead><tbody>' + lista.map(p => '<tr><td><span class="plat-chip">' + esc(tipoInfo(p.tipo).curto) + '</span></td><td><div class="row-title">' + esc(p.titulo || '—') + '</div></td><td>' + esc([nomeCli(p.cliente_id), nomeImv(p.imovel_id)].filter(Boolean).join(' · ') || '—') + '</td><td>' + esc(dataBR(p.data_base)) + '</td><td style="text-align:right;font-weight:600">' + (nnum(p.valor) > 0 ? fmtBRL(nnum(p.valor)) : '—') + '</td><td><div class="row-actions"><button type="button" data-abrir="' + esc(p.id) + '">Abrir</button><button type="button" class="btn-danger" data-del="' + esc(p.id) + '">Excluir</button></div></td></tr>').join('') + '</tbody></table></div>' : vazio('Nenhum parecer salvo ainda', 'Crie um método evolutivo, uma avaliação rural (NBR 14653-3) ou um PTAM. Os documentos ficam salvos e podem ser emitidos em PDF, Word e Excel.', '')) + '</div>';
    box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => { parecerAtual = b.dataset.abrir; draft = null; renderMetodos(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este parecer?')) return; await P.excluir('pareceres', b.dataset.del); toast('Parecer excluído.'); renderMetodos(); });
  }

  // ---------- builder ----------
  async function renderBuilder(sec) {
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Avaliações</span><h1>Carregando…</h1></div></div>';
    if (parecerAtual && !draft) {
      const res = await P.listar('pareceres');
      const p = res.lista.find(x => x.id === parecerAtual);
      if (!p) { parecerAtual = null; return renderMetodos(); }
      draft = Object.assign({}, p.dados || {}, { id: p.id, tipo: p.tipo || (p.dados || {}).tipo, titulo: p.titulo || (p.dados || {}).titulo, cliente_id: p.cliente_id || (p.dados || {}).cliente_id, imovel_id: p.imovel_id || (p.dados || {}).imovel_id, data_base: p.data_base || (p.dados || {}).data_base, responsavel: p.responsavel || (p.dados || {}).responsavel });
      if (!Array.isArray(draft.comparaveis)) draft.comparaveis = [];
    }
    if (!draft) { parecerAtual = null; return renderMetodos(); }
    const [cli, imv] = await Promise.all([P.listar('clientes'), P.listar('imoveis')]);
    const info = tipoInfo(draft.tipo);
    const opcCli = [{ v: '', t: '— sem vínculo —' }].concat(cli.lista.map(c => ({ v: c.id, t: c.nome || 'Sem nome' })));
    const opcImv = [{ v: '', t: '— sem vínculo —' }].concat(imv.lista.map(i => ({ v: i.id, t: i.apelido || i.endereco || 'Sem nome' })));
    const d = draft;
    const numInp = (label, id, v, attrs, cls) => inp(label, id, v == null ? '' : v, Object.assign({ type: 'number', extra: 'step="any"' }, attrs || {}), cls);

    let html = '<div class="page-head"><div><button type="button" class="sec" id="met-voltar" style="margin-bottom:8px">← Avaliações</button><span class="page-kicker">Laudos — métodos avançados</span><h1>' + esc(info.nome) + '</h1><p>' + esc(info.desc) + '</p></div><div class="page-actions"><button type="button" class="sec" id="met-share">Compartilhar link</button><button type="button" class="sec" id="met-word">Word (.doc)</button><button type="button" class="sec" id="met-xls">Excel (.xls)</button><button type="button" class="sec" id="met-print">Imprimir / PDF</button><button type="button" id="met-salvar">Salvar</button></div></div>';
    html += '<div id="met-form">';

    // identificação
    html += '<div class="panel"><div class="panel-toolbar"><strong>1. Identificação</strong><span class="panel-count">' + esc(info.curto) + '</span></div><div style="padding:16px"><div class="plat-form-grid">' +
      inp('Título do documento *', 'f-titulo', d.titulo, null, 'full') +
      sel('Cliente / solicitante', 'f-cliente', d.cliente_id || '', opcCli) +
      sel('Imóvel (cadastro)', 'f-imovel', d.imovel_id || '', opcImv) +
      inp('Data-base', 'f-data', d.data_base || hojeISO(), { type: 'date' }) +
      inp('Responsável técnico', 'f-resp', d.responsavel || '') +
      inp('Endereço do imóvel', 'f-end', d.endereco, null, 'full') +
      inp('Matrícula', 'f-matricula', d.matricula);
    if (d.tipo === 'rural') html += inp('Município / UF', 'f-municipio', d.municipio) + numInp('Área total do imóvel (ha)', 'f-area-ha', d.area_ha);
    if (d.tipo === 'ptam') html += inp('Tipo de imóvel', 'f-tipo-imv', d.tipo_imovel) + numInp('Área total (m²)', 'f-area', d.area) + inp('Finalidade do parecer', 'f-finalidade', d.finalidade, null, 'full');
    html += '</div></div></div>';

    if (d.tipo === 'evolutivo') {
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>2. Terreno</strong><span class="panel-count">Vt = área × valor unitário × fator</span></div><div style="padding:16px"><div class="plat-form-grid">' +
        numInp('Área do terreno (m²)', 'f-area-t', d.area_terreno) + numInp('Valor unitário do terreno (R$/m²)', 'f-vu-t', d.valor_unit_terreno) +
        numInp('Fator de localização / ajustes (1,00 = neutro)', 'f-fat-loc', d.fator_localizacao != null ? d.fator_localizacao : 1) +
        '</div></div></div>';
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>3. Benfeitorias (custo de reedição)</strong><span class="panel-count">Cb = área × custo unitário</span></div><div style="padding:16px"><div class="plat-form-grid">' +
        numInp('Área construída (m²)', 'f-area-c', d.area_construida) +
        '<div style="display:flex;flex-direction:column;gap:4px"><label style="font-size:10.5px;font-weight:600;color:var(--ink-2)">Custo unitário de reedição (R$/m²)</label><div class="met-inline"><input id="f-custo" type="number" step="any" min="0" value="' + esc(d.custo_unit == null ? '' : d.custo_unit) + '" style="flex:1;min-width:120px;height:36px"><button type="button" class="sec" id="met-cub" title="Preencher com CUB/SINAPI do indices.json">Usar CUB/SINAPI</button></div></div>' +
        numInp('Idade aparente (anos)', 'f-idade', d.idade) + numInp('Vida útil (anos)', 'f-vida', d.vida_util != null ? d.vida_util : 50) +
        sel('Estado de conservação (Ross-Heideck)', 'f-estado', String(d.estado != null ? d.estado : 2), HEIDECKE.map(h => ({ v: String(h.v), t: h.t }))) +
        numInp('Fator de comercialização (%)', 'f-fator-com', d.fator_com != null ? d.fator_com : 100) +
        '</div></div></div>';
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>4. Resultado — método evolutivo</strong><span class="panel-count">V = (Vt + Cb × Kd) × Fc</span></div><div class="met-res">' +
        '<div class="box"><span>Valor do terreno (Vt)</span><b id="met-vt">—</b></div>' +
        '<div class="box"><span>Custo de reedição (Cb)</span><b id="met-cb">—</b></div>' +
        '<div class="box"><span>Depreciação (Ross-Heideck)</span><b id="met-kd">—</b></div>' +
        '<div class="box"><span>Valor depreciado (Cb × Kd)</span><b id="met-cd">—</b></div>' +
        '<div class="box"><span>Subtotal (Vt + Cb × Kd)</span><b id="met-sub">—</b></div>' +
        '<div class="box"><span>Fator de comercialização</span><b id="met-fc">—</b></div>' +
        '<div class="box destaque"><span>Valor de mercado pelo método evolutivo</span><b id="met-resultado">—</b></div>' +
        '</div></div>';
    } else if (d.tipo === 'rural') {
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>2. Terras nuas</strong><span class="panel-count">Vt = área × valor unitário × fatores</span></div><div style="padding:16px"><div class="plat-form-grid">' +
        numInp('Área de terras nuas (ha)', 'f-terra-ha', d.terra_ha) + numInp('Valor unitário das terras (R$/ha)', 'f-vu-ha', d.vu_ha) +
        numInp('Fator de localização / acesso (1,00 = neutro)', 'f-fat-loc', d.fat_loc != null ? d.fat_loc : 1) +
        numInp('Fator de aptidão do solo (1,00 = neutro)', 'f-fat-apt', d.fat_apt != null ? d.fat_apt : 1) +
        numInp('Fator de topografia / formato (1,00 = neutro)', 'f-fat-topo', d.fat_topo != null ? d.fat_topo : 1) +
        '</div></div></div>';
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>3. Benfeitorias, máquinas e lavouras</strong><span class="panel-count">valores em R$</span></div><div style="padding:16px"><div class="plat-form-grid">' +
        numInp('Benfeitorias (R$)', 'f-bens', d.bens) + numInp('Máquinas e implementos (R$)', 'f-maquinas', d.maquinas) +
        numInp('Lavouras / pastagens / culturas (R$)', 'f-lavouras', d.lavouras) + numInp('Fator de comercialização (%)', 'f-fator-com', d.fator_com != null ? d.fator_com : 100) +
        '</div></div></div>';
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>4. Resultado — avaliação rural</strong><span class="panel-count">NBR 14653-3</span></div><div class="met-res">' +
        '<div class="box"><span>Terras nuas (Vt)</span><b id="met-vt">—</b></div>' +
        '<div class="box"><span>Benfeitorias</span><b id="met-bens">—</b></div>' +
        '<div class="box"><span>Máquinas e implementos</span><b id="met-maq">—</b></div>' +
        '<div class="box"><span>Lavouras / pastagens</span><b id="met-lav">—</b></div>' +
        '<div class="box"><span>Subtotal</span><b id="met-sub">—</b></div>' +
        '<div class="box"><span>Fator de comercialização</span><b id="met-fc">—</b></div>' +
        '<div class="box destaque"><span>Valor total do imóvel rural</span><b id="met-resultado">—</b></div>' +
        '<div class="box"><span>Valor médio por hectare</span><b id="met-valor-ha">—</b></div>' +
        '</div></div>';
    } else {
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>2. Pesquisa de mercado</strong><span class="panel-count" id="met-comp-count">' + ((d.comparaveis || []).length) + ' comparável(is)</span><button type="button" id="met-comp-add" style="margin-left:10px">+ Adicionar comparável</button></div>' +
        '<div class="table-wrap"><table class="data-table met-tabela" id="met-comps"><thead><tr><th>Descrição / endereço</th><th style="width:105px">Área (m²)</th><th style="width:130px">Valor total (R$)</th><th style="width:110px">R$/m²</th><th style="width:140px">Fonte</th><th style="width:120px">Data</th><th></th></tr></thead><tbody>' +
        (d.comparaveis || []).map(c => compRowHtml(c)).join('') + '</tbody></table></div>' +
        '<div class="met-acoes"><button type="button" class="sec" id="met-calc">Calcular valor estimado</button><span class="ajuda" style="align-self:center">Informe área e valor total de cada comparável; o valor unitário (R$/m²) é calculado automaticamente.</span></div></div>';
      html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>3. Análise e resultado</strong><span class="panel-count">média unitária × área do imóvel</span></div><div class="met-res">' +
        '<div class="box"><span>Comparáveis válidos</span><b id="met-n">—</b></div>' +
        '<div class="box"><span>Valor unitário médio</span><b id="met-media">—</b></div>' +
        '<div class="box"><span>Mínimo / máximo unitário</span><b id="met-minmax" style="font-size:15px">—</b></div>' +
        '<div class="box"><span>Valor estimado (média × área)</span><b id="met-estimado">—</b></div>' +
        '<div class="box"><span>Faixa de valores (mín × área a máx × área)</span><b id="met-faixa" style="font-size:14px">—</b></div>' +
        '<div class="box"><span>Valor adotado (R$)</span><b><input id="f-valor-adotado" type="number" step="any" min="0" value="' + esc(d.valor_adotado == null ? '' : d.valor_adotado) + '" style="width:100%;height:34px;font-size:15px;font-weight:700"></b></div>' +
        '<div class="box destaque"><span>Valor de mercado adotado no PTAM</span><b id="met-resultado">—</b></div>' +
        '</div></div>';
    }

    // observações / graus
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>' + (d.tipo === 'ptam' ? '4. Considerações e conclusão' : '5. Fundamentação e observações') + '</strong><span class="panel-count">' + (d.tipo === 'ptam' ? 'PTAM' : 'NBR 14653') + '</span></div><div style="padding:16px">';
    if (d.tipo !== 'ptam') html += '<div class="plat-form-grid" style="margin-bottom:10px">' + sel('Grau de fundamentação', 'f-grau-fund', d.grau_fund || '', GRAUS) + sel('Grau de precisão', 'f-grau-prec', d.grau_prec || '', GRAUS) + '</div>';
    html += '<label style="display:block;font-size:10.5px;font-weight:600;color:var(--ink-2);margin-bottom:4px">' + (d.tipo === 'ptam' ? 'Considerações, premissas e ressalvas' : 'Observações, premissas e ressalvas') + '<textarea id="f-obs" rows="4" style="width:100%">' + esc(d.observacoes || '') + '</textarea></label></div></div>';
    html += '</div>';

    sec.innerHTML = html;

    // handlers
    sec.querySelector('#met-voltar').onclick = () => { parecerAtual = null; draft = null; renderMetodos(); };
    sec.querySelector('#met-salvar').onclick = () => salvarParecer(sec);
    const emitir = () => { coletar(sec); draft.valor = calcParecer(draft).valor; return parecerHtml(draft, cli.lista, imv.lista); };
    sec.querySelector('#met-print').onclick = () => imprimir(emitir());
    sec.querySelector('#met-word').onclick = () => wordDoc('Parecer-' + slug(draft.tipo + '-' + (draft.titulo || '')), emitir());
    sec.querySelector('#met-xls').onclick = () => excelDoc('Parecer-' + slug(draft.tipo + '-' + (draft.titulo || '')), parecerXlsHtml(draft, cli.lista, imv.lista));
    sec.querySelector('#met-share').onclick = () => {
      if (!window.PlataformaPortal) { alert('Módulo de portal indisponível.'); return; }
      if (!draft.id) { alert('Salve o parecer antes de gerar o link público.'); return; }
      const html = emitir();
      window.PlataformaPortal.publicar({ tipo: 'documento', refId: draft.id, titulo: draft.titulo || info.nome, html });
    };
    const form = sec.querySelector('#met-form');
    form.addEventListener('input', () => atualizarCalculo(sec));
    form.addEventListener('change', () => atualizarCalculo(sec));

    if (d.tipo === 'ptam') {
      sec.querySelector('#met-comp-add').onclick = () => { const tb = sec.querySelector('#met-comps tbody'); tb.insertAdjacentHTML('beforeend', compRowHtml({})); atualizarCalculo(sec); };
      sec.querySelector('#met-comps').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; const tr = b.closest('tr'); if (tr) { tr.remove(); atualizarCalculo(sec); } });
      sec.querySelector('#met-calc').onclick = () => {
        coletar(sec); const c = calcParecer(draft);
        const inpAd = sec.querySelector('#f-valor-adotado'); if (inpAd && c.estimado > 0) inpAd.value = r2(c.estimado);
        atualizarCalculo(sec);
      };
    }
    if (d.tipo === 'evolutivo') {
      sec.querySelector('#met-cub').onclick = () => abrirCubModal(sec);
    }
    atualizarCalculo(sec);
  }

  function compRowHtml(c) {
    c = c || {};
    return '<tr><td><input type="text" data-k="desc" value="' + esc(c.desc || '') + '" placeholder="Endereço / descrição do comparável"></td>' +
      '<td><input type="number" step="any" min="0" data-k="area" value="' + esc(c.area == null ? '' : c.area) + '"></td>' +
      '<td><input type="number" step="any" min="0" data-k="valor" value="' + esc(c.valor == null ? '' : c.valor) + '"></td>' +
      '<td data-k="vu" style="text-align:right;white-space:nowrap">—</td>' +
      '<td><input type="text" data-k="fonte" value="' + esc(c.fonte || '') + '" placeholder="Imobiliária / site / anúncio"></td>' +
      '<td><input type="date" data-k="data" value="' + esc(c.data || '') + '"></td>' +
      '<td><div class="row-actions"><button type="button" class="btn-danger" data-rm title="Remover">×</button></div></td></tr>';
  }

  function coletar(sec) {
    if (!draft) return;
    const g = id => { const e = sec.querySelector('#' + id); return e ? String(e.value || '').trim() : ''; };
    const gn = id => { const v = num(g(id)); return v == null ? '' : v; };
    Object.assign(draft, { titulo: g('f-titulo'), cliente_id: g('f-cliente'), imovel_id: g('f-imovel'), data_base: g('f-data'), responsavel: g('f-resp'), endereco: g('f-end'), matricula: g('f-matricula'), observacoes: (sec.querySelector('#f-obs') || {}).value || '' });
    if (draft.tipo === 'evolutivo') Object.assign(draft, { area_terreno: gn('f-area-t'), valor_unit_terreno: gn('f-vu-t'), fator_localizacao: gn('f-fat-loc') === '' ? 1 : gn('f-fat-loc'), area_construida: gn('f-area-c'), custo_unit: gn('f-custo'), idade: gn('f-idade'), vida_util: gn('f-vida') === '' ? 50 : gn('f-vida'), estado: gn('f-estado') === '' ? 2 : gn('f-estado'), fator_com: gn('f-fator-com') === '' ? 100 : gn('f-fator-com'), grau_fund: g('f-grau-fund'), grau_prec: g('f-grau-prec') });
    if (draft.tipo === 'rural') Object.assign(draft, { municipio: g('f-municipio'), area_ha: gn('f-area-ha'), terra_ha: gn('f-terra-ha'), vu_ha: gn('f-vu-ha'), fat_loc: gn('f-fat-loc') === '' ? 1 : gn('f-fat-loc'), fat_apt: gn('f-fat-apt') === '' ? 1 : gn('f-fat-apt'), fat_topo: gn('f-fat-topo') === '' ? 1 : gn('f-fat-topo'), bens: gn('f-bens'), maquinas: gn('f-maquinas'), lavouras: gn('f-lavouras'), fator_com: gn('f-fator-com') === '' ? 100 : gn('f-fator-com'), grau_fund: g('f-grau-fund'), grau_prec: g('f-grau-prec') });
    if (draft.tipo === 'ptam') {
      const comps = [...sec.querySelectorAll('#met-comps tbody tr')].map(tr => ({ desc: (tr.querySelector('[data-k=desc]') || {}).value || '', area: (tr.querySelector('[data-k=area]') || {}).value || '', valor: (tr.querySelector('[data-k=valor]') || {}).value || '', fonte: (tr.querySelector('[data-k=fonte]') || {}).value || '', data: (tr.querySelector('[data-k=data]') || {}).value || '' }));
      Object.assign(draft, { finalidade: g('f-finalidade'), tipo_imovel: g('f-tipo-imv'), area: gn('f-area'), valor_adotado: gn('f-valor-adotado'), comparaveis: comps });
    }
  }

  function atualizarCalculo(sec) {
    if (!draft) return;
    if (draft.tipo === 'ptam') {
      sec.querySelectorAll('#met-comps tbody tr').forEach(tr => { const a = nnum((tr.querySelector('[data-k=area]') || {}).value), v = nnum((tr.querySelector('[data-k=valor]') || {}).value); const cell = tr.querySelector('[data-k=vu]'); if (cell) cell.textContent = (a > 0 && v > 0) ? fmtBRL(v / a) : '—'; });
    }
    coletar(sec);
    const c = calcParecer(draft);
    const set = (id, txt) => { const e = sec.querySelector('#' + id); if (e) e.textContent = txt; };
    if (draft.tipo === 'evolutivo') {
      set('met-vt', fmtBRL(c.vt)); set('met-cb', fmtBRL(c.cb));
      set('met-kd', 'Kd ' + fmtNum(c.kd * 100, 1) + '% (depreciação ' + fmtNum(c.dep * 100, 1) + '%)');
      set('met-cd', fmtBRL(c.cd)); set('met-sub', fmtBRL(c.sub)); set('met-fc', fmtNum(c.fc * 100, 1) + '%');
      set('met-resultado', c.valor > 0 ? fmtBRL(c.valor) : '—');
    } else if (draft.tipo === 'rural') {
      set('met-vt', fmtBRL(c.vt)); set('met-bens', fmtBRL(c.bens)); set('met-maq', fmtBRL(c.maq)); set('met-lav', fmtBRL(c.lav)); set('met-sub', fmtBRL(c.sub)); set('met-fc', fmtNum(c.fc * 100, 1) + '%');
      set('met-resultado', c.valor > 0 ? fmtBRL(c.valor) : '—');
      set('met-valor-ha', c.areaTotal > 0 ? fmtBRL(c.valorHa) + ' /ha' : '—');
    } else {
      const cnt = sec.querySelector('#met-comp-count'); if (cnt) cnt.textContent = (draft.comparaveis || []).length + ' comparável(is)';
      set('met-n', String(c.comps.length));
      set('met-media', c.media > 0 ? fmtBRL(c.media) + ' /m²' : '—');
      set('met-minmax', c.vus.length ? fmtBRL(c.min) + ' / ' + fmtBRL(c.max) : '—');
      set('met-estimado', c.estimado > 0 ? fmtBRL(c.estimado) : '—');
      set('met-faixa', c.vus.length ? fmtBRL(c.faixaMin) + ' a ' + fmtBRL(c.faixaMax) : '—');
      set('met-resultado', c.valor > 0 ? fmtBRL(c.valor) : '—');
    }
  }

  async function abrirCubModal(sec) {
    let ind;
    try { const r = await fetch('indices.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); ind = await r.json(); }
    catch (e) { alert('Não foi possível carregar indices.json: ' + e.message); return; }
    const cub = ind.cub || {}, resN = (cub.residencial || {}).normal || {}, resB = (cub.residencial || {}).baixo || {};
    const sin = ind.sinapi || {};
    const opts = [];
    const proj = (cub.projeto_padrao && resN[cub.projeto_padrao]) ? cub.projeto_padrao : (Object.keys(resN)[0] || 'R-8');
    if (nnum(resN[proj]) > 0) opts.push({ v: resN[proj], t: 'CUB ' + proj + ' (normal) — ' + (cub.fonte || 'Sinduscon-MG') + ' ' + (cub.mes || '') + ': ' + fmtBRL(resN[proj]) + '/m²' });
    if (resN['R-1'] && nnum(resN['R-1']) !== nnum(resN[proj])) opts.push({ v: resN['R-1'], t: 'CUB R-1 (normal) — ' + (cub.mes || '') + ': ' + fmtBRL(resN['R-1']) + '/m²' });
    if (resB[proj] && nnum(resB[proj]) !== nnum(resN[proj])) opts.push({ v: resB[proj], t: 'CUB ' + proj + ' (baixo) — ' + (cub.mes || '') + ': ' + fmtBRL(resB[proj]) + '/m²' });
    const sCom = nnum(sin.com_desoneracao && sin.com_desoneracao.valor_m2), sSem = nnum(sin.sem_desoneracao && sin.sem_desoneracao.valor_m2);
    if (sCom > 0) opts.push({ v: sCom, t: 'SINAPI ' + (sin.estado || '') + ' com desoneração (' + (sin.mes || '') + '): ' + fmtBRL(sCom) + '/m²' });
    if (sSem > 0) opts.push({ v: sSem, t: 'SINAPI ' + (sin.estado || '') + ' sem desoneração (' + (sin.mes || '') + '): ' + fmtBRL(sSem) + '/m²' });
    if (!opts.length) { alert('indices.json sem valores de CUB/SINAPI.'); return; }
    abrirModal({
      kicker: 'Custo de reedição', titulo: 'Usar CUB / SINAPI', salvar: 'Aplicar custo unitário',
      corpo: sel('Referência (R$/m²)', 'f-ref', opts[0].v, opts.map(o => ({ v: String(o.v), t: o.t })), 'full') + '<p class="ajuda full" style="margin:0">Valores do mês publicado em indices.json (CUB Sinduscon-MG e SINAPI/IBGE). Aplicar substitui o custo unitário de reedição.</p>',
      salvar: async m => {
        coletar(sec);
        draft.custo_unit = nnum(val(m, 'f-ref'));
        toast('Custo unitário atualizado.');
        recarregar();
      }
    });
  }

  async function salvarParecer(sec) {
    coletar(sec);
    if (!draft.titulo) { alert('Informe o título do documento.'); return; }
    const c = calcParecer(draft);
    draft.valor = r2(c.valor);
    const dados = Object.assign({}, draft); delete dados.id;
    const item = { id: draft.id, tipo: draft.tipo, titulo: draft.titulo, cliente_id: draft.cliente_id || '', imovel_id: draft.imovel_id || '', data_base: draft.data_base || null, responsavel: draft.responsavel || '', valor: draft.valor, dados };
    const r = await P.salvar('pareceres', item);
    draft.id = (r.item && r.item.id) || draft.id; parecerAtual = draft.id;
    toast(r.sincronizado ? 'Parecer salvo e sincronizado.' : 'Parecer salvo neste navegador.');
    recarregar();
  }

  // ---------- documentos ----------
  const linhaInfo = (k, v) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v == null || v === '' ? '—' : v) + '</td></tr>';
  function parecerHtml(p, clientes, imoveis) {
    const cli = (clientes || []).find(c => c.id === p.cliente_id) || {};
    const imv = (imoveis || []).find(i => i.id === p.imovel_id) || {};
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const c = calcParecer(p);
    const end = p.endereco || imv.endereco || '';
    let sec = 0; const H = t => '<h2>' + (++sec) + '. ' + t + '</h2>';
    const titulo = p.tipo === 'evolutivo' ? 'LAUDO DE AVALIAÇÃO — MÉTODO EVOLUTIVO' : p.tipo === 'rural' ? 'LAUDO DE AVALIAÇÃO RURAL — NBR 14653-3' : 'PARECER TÉCNICO DE AVALIAÇÃO MERCADOLÓGICA — PTAM';
    let h = '<h1>' + titulo + '</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(p.titulo || '') + ' · data-base ' + esc(dataBR(p.data_base)) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    const ident = [['Título', p.titulo], ['Cliente / solicitante', cli.nome], ['Imóvel', imv.apelido || imv.endereco], ['Endereço', end], ['Matrícula', p.matricula || imv.matricula], ['Data-base', dataBR(p.data_base)], ['Responsável técnico', p.responsavel]];
    if (p.tipo === 'rural') ident.push(['Município / UF', p.municipio], ['Área total (ha)', nnum(p.area_ha) ? fmtNum(nnum(p.area_ha), 2) + ' ha' : '']);
    if (p.tipo === 'ptam') ident.push(['Tipo de imóvel', p.tipo_imovel], ['Área total (m²)', nnum(p.area) ? fmtNum(nnum(p.area), 2) + ' m²' : ''], ['Finalidade', p.finalidade]);
    h += H('Identificação') + '<table><tbody>' + ident.map(([k, v]) => linhaInfo(k, v)).join('') + '</tbody></table>';

    if (p.tipo === 'evolutivo') {
      h += H('Memória de cálculo') + '<table><thead><tr><th>Item</th><th>Critério</th><th>Valor</th></tr></thead><tbody>' +
        '<tr><td>Valor do terreno (Vt)</td><td>' + fmtNum(nnum(p.area_terreno), 2) + ' m² × ' + fmtBRL(nnum(p.valor_unit_terreno)) + '/m² × fator ' + fmtNum(nnum(p.fator_localizacao) || 1, 2) + '</td><td>' + fmtBRL(c.vt) + '</td></tr>' +
        '<tr><td>Custo de reedição das benfeitorias (Cb)</td><td>' + fmtNum(nnum(p.area_construida), 2) + ' m² × ' + fmtBRL(nnum(p.custo_unit)) + '/m²</td><td>' + fmtBRL(c.cb) + '</td></tr>' +
        '<tr><td>Depreciação (Ross-Heideck)</td><td>Idade ' + fmtNum(nnum(p.idade), 1) + ' anos / vida útil ' + fmtNum(nnum(p.vida_util) || 50, 1) + ' anos · estado ' + esc(String(p.estado != null ? p.estado : 2)) + ' → Kd ' + fmtNum(c.kd * 100, 1) + '%</td><td>' + fmtBRL(c.cd) + '</td></tr>' +
        '<tr><td>Subtotal (Vt + Cb × Kd)</td><td>—</td><td>' + fmtBRL(c.sub) + '</td></tr>' +
        '<tr><td>Fator de comercialização</td><td>' + fmtNum(c.fc * 100, 1) + '%</td><td>' + fmtBRL(c.valor) + '</td></tr>' +
        '</tbody></table>';
      h += H('Resultado') + '<p style="font-size:12pt"><b>Valor de mercado pelo método evolutivo: ' + fmtBRL(c.valor) + '</b>' + (c.valorM2 > 0 ? ' (' + fmtBRL(c.valorM2) + '/m² construído)' : '') + '</p>' + (nnum(p.area_construida) > 0 ? '<p>Valor do terreno: ' + fmtBRL(c.vt) + ' · Valor das benfeitorias depreciadas: ' + fmtBRL(c.cd) + '.</p>' : '');
      if (p.grau_fund || p.grau_prec) h += '<p><b>Graus:</b> fundamentação ' + esc(p.grau_fund || '—') + ' · precisão ' + esc(p.grau_prec || '—') + ' (NBR 14653-2).</p>';
    } else if (p.tipo === 'rural') {
      h += H('Terras nuas') + '<table><thead><tr><th>Item</th><th>Critério</th><th>Valor</th></tr></thead><tbody><tr><td>Terras nuas (Vt)</td><td>' + fmtNum(nnum(p.terra_ha), 2) + ' ha × ' + fmtBRL(nnum(p.vu_ha)) + '/ha × fatores ' + fmtNum(c.fl, 2) + ' (localização/acesso) × ' + fmtNum(c.fa, 2) + ' (aptidão) × ' + fmtNum(c.ft, 2) + ' (topografia)</td><td>' + fmtBRL(c.vt) + '</td></tr></tbody></table>';
      h += H('Benfeitorias, máquinas e lavouras') + '<table><thead><tr><th>Item</th><th>Valor</th></tr></thead><tbody><tr><td>Benfeitorias</td><td>' + fmtBRL(c.bens) + '</td></tr><tr><td>Máquinas e implementos</td><td>' + fmtBRL(c.maq) + '</td></tr><tr><td>Lavouras / pastagens / culturas</td><td>' + fmtBRL(c.lav) + '</td></tr><tr><td><b>Subtotal</b></td><td><b>' + fmtBRL(c.sub) + '</b></td></tr></tbody></table>';
      h += H('Resultado') + '<p style="font-size:12pt"><b>Valor total do imóvel rural: ' + fmtBRL(c.valor) + '</b>' + (c.valorHa > 0 ? ' (' + fmtBRL(c.valorHa) + '/ha)' : '') + '</p>' + '<p>Fator de comercialização aplicado: ' + fmtNum(c.fc * 100, 1) + '%.</p>';
      if (p.grau_fund || p.grau_prec) h += '<p><b>Graus (NBR 14653-3):</b> fundamentação ' + esc(p.grau_fund || '—') + ' · precisão ' + esc(p.grau_prec || '—') + '.</p>';
    } else {
      h += H('Pesquisa de mercado') + (c.comps.length ? '<table><thead><tr><th>#</th><th>Descrição / endereço</th><th>Área (m²)</th><th>Valor total</th><th>R$/m²</th><th>Fonte</th><th>Data</th></tr></thead><tbody>' + c.comps.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(x.desc || '') + '</td><td>' + fmtNum(x.areaN, 2) + '</td><td>' + fmtBRL(x.valorN) + '</td><td>' + fmtBRL(x.vu) + '</td><td>' + esc(x.fonte || '') + '</td><td>' + esc(dataBR(x.data)) + '</td></tr>').join('') + '</tbody></table>' : '<p>Nenhum comparável válido informado.</p>');
      h += H('Análise e valor de mercado') + '<table><tbody>' + linhaInfo('Comparáveis válidos', String(c.comps.length)) + linhaInfo('Valor unitário médio', c.media > 0 ? fmtBRL(c.media) + '/m²' : '') + linhaInfo('Valor unitário mínimo / máximo', c.vus.length ? fmtBRL(c.min) + '/m² a ' + fmtBRL(c.max) + '/m²' : '') + linhaInfo('Área do imóvel avaliando', nnum(p.area) ? fmtNum(nnum(p.area), 2) + ' m²' : '') + linhaInfo('Valor estimado (média × área)', c.estimado > 0 ? fmtBRL(c.estimado) : '') + linhaInfo('Faixa de valores (mín a máx)', c.vus.length ? fmtBRL(c.faixaMin) + ' a ' + fmtBRL(c.faixaMax) : '') + '</tbody></table><p style="font-size:12pt"><b>Valor de mercado adotado: ' + fmtBRL(c.valor) + '</b></p>';
    }
    if (p.observacoes) h += H(p.tipo === 'ptam' ? 'Considerações e conclusão' : 'Observações e premissas') + '<p style="white-space:pre-wrap">' + esc(p.observacoes) + '</p>';
    h += H('Assinaturas') + '<table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Responsável técnico</b><br>' + esc(p.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Cliente / solicitante</b><br>' + esc(cli.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '. Documento elaborado conforme a NBR 14653 e boas práticas de engenharia de avaliações; sujeito à conferência do responsável técnico.</p>';
    return h;
  }
  function parecerXlsHtml(p, clientes, imoveis) {
    const cli = (clientes || []).find(c => c.id === p.cliente_id) || {};
    const c = calcParecer(p);
    let h = '<p class="tit">' + esc(tipoInfo(p.tipo).nome) + ' — ' + esc(p.titulo || '') + '</p><p class="sub">' + esc(cli.nome || '') + ' · data-base ' + esc(dataBR(p.data_base)) + '</p>';
    if (p.tipo === 'evolutivo') h += '<table><thead><tr><th>Item</th><th>Valor</th></tr></thead><tbody><tr><td>Valor do terreno (Vt)</td><td>' + fmtNum(c.vt, 2) + '</td></tr><tr><td>Custo de reedição (Cb)</td><td>' + fmtNum(c.cb, 2) + '</td></tr><tr><td>Depreciação Kd</td><td>' + fmtNum(c.kd * 100, 1) + '%</td></tr><tr><td>Benfeitorias depreciadas</td><td>' + fmtNum(c.cd, 2) + '</td></tr><tr><td>Subtotal</td><td>' + fmtNum(c.sub, 2) + '</td></tr><tr><td>Fator de comercialização</td><td>' + fmtNum(c.fc * 100, 1) + '%</td></tr><tr><td><b>Valor de mercado</b></td><td><b>' + fmtNum(c.valor, 2) + '</b></td></tr></tbody></table>';
    else if (p.tipo === 'rural') h += '<table><thead><tr><th>Item</th><th>Valor</th></tr></thead><tbody><tr><td>Terras nuas</td><td>' + fmtNum(c.vt, 2) + '</td></tr><tr><td>Benfeitorias</td><td>' + fmtNum(c.bens, 2) + '</td></tr><tr><td>Máquinas</td><td>' + fmtNum(c.maq, 2) + '</td></tr><tr><td>Lavouras</td><td>' + fmtNum(c.lav, 2) + '</td></tr><tr><td>Subtotal</td><td>' + fmtNum(c.sub, 2) + '</td></tr><tr><td>Fator de comercialização</td><td>' + fmtNum(c.fc * 100, 1) + '%</td></tr><tr><td><b>Valor total</b></td><td><b>' + fmtNum(c.valor, 2) + '</b></td></tr><tr><td>Valor por hectare</td><td>' + fmtNum(c.valorHa, 2) + '</td></tr></tbody></table>';
    else h += '<table><thead><tr><th>#</th><th>Descrição</th><th>Área (m²)</th><th>Valor total</th><th>R$/m²</th><th>Fonte</th></tr></thead><tbody>' + c.comps.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(x.desc || '') + '</td><td>' + fmtNum(x.areaN, 2) + '</td><td>' + fmtNum(x.valorN, 2) + '</td><td>' + fmtNum(x.vu, 2) + '</td><td>' + esc(x.fonte || '') + '</td></tr>').join('') + '</tbody></table><p class="sub">Média unitária: ' + fmtNum(c.media, 2) + ' · Mín: ' + fmtNum(c.min, 2) + ' · Máx: ' + fmtNum(c.max, 2) + ' · Estimado: ' + fmtNum(c.estimado, 2) + ' · <b>Adotado: ' + fmtNum(c.valor, 2) + '</b></p>';
    return h;
  }
  const WORD_CSS = 'body{font-family:Calibri,Arial,sans-serif;font-size:10pt;color:#111} h1{font-size:15pt;color:#141416;margin:0 0 4px} h2{font-size:11.5pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:14px 0 6px} table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;font-size:8.5pt} th{background:#141416;color:#fff} .op-meta{color:#555;font-size:8pt}';
  function wordDoc(nome, bodyHtml) {
    try { const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(nome) + '</title><style>' + WORD_CSS + '</style></head><body>' + bodyHtml + '</body></html>'; baixarArquivo(nome + '.doc', '\ufeff' + doc, 'application/msword'); toast('Word exportado (.doc).'); } catch (e) { alert('Não foi possível exportar o Word: ' + e.message); }
  }
  const XLS_CSS = 'td,th{border:1px solid #999;padding:3px 6px;font-family:Arial;font-size:10pt;vertical-align:top} th{background:#141416;color:#fff} .tit{font-size:14pt;font-weight:bold;color:#141416} .sub{font-size:9pt;color:#555}';
  function excelDoc(nome, bodyHtml) {
    try { const doc = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>' + XLS_CSS + '</style></head><body>' + bodyHtml + '</body></html>'; baixarArquivo(nome + '.xls', '\ufeff' + doc, 'application/vnd.ms-excel'); toast('Excel exportado (.xls).'); } catch (e) { alert('Não foi possível exportar o Excel: ' + e.message); }
  }

  // ---------- registro ----------
  window.MetodosModulo = { novo, calcParecer, parecerHtml, parecerXlsHtml };
  P.registerView('metodos', renderMetodos);
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('.module-link[data-view="metodos"]'); if (a) { parecerAtual = null; draft = null; } }, true);
})();
