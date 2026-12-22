/* ==========================================================================
   Qualidade — FVS/FVM, não conformidades e plano de manutenção (NBR 5674)
   - FVS (Ficha de Verificação de Serviço) e FVM (Ficha de Verificação de Material)
     com modelos de checklist por serviço; itens Conforme / Não conforme / N/A
   - Cada item "Não conforme" gera automaticamente uma Não Conformidade (NC)
     com responsável, prazo, status e ação corretiva
   - Plano de manutenção (NBR 5674) na vistoria: sistema, atividade,
     periodicidade, última/próxima execução e registro de execução
   Entidades: fvs, nc, manutencao. Depende de core/plataforma.js,
   modules/plataforma.js, modules/obras.js (ObrasUI) e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtNum, num } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;

  const FVS_TIPOS = [{ v: 'FVS', t: 'FVS — Verificação de Serviço' }, { v: 'FVM', t: 'FVM — Verificação de Material' }];
  const SIT = [{ v: '', t: '—' }, { v: 'Conforme', t: 'Conforme' }, { v: 'Não conforme', t: 'Não conforme' }, { v: 'N/A', t: 'N/A' }];
  const NC_STATUS = ['Aberta', 'Em tratamento', 'Resolvida'];
  const SERVICOS = ['Serviços preliminares', 'Fundação', 'Estrutura', 'Alvenaria', 'Cobertura', 'Impermeabilização', 'Instalações hidrossanitárias', 'Instalações elétricas', 'Esquadrias', 'Acabamentos', 'Geral / outros'];
  const FVS_TEMPLATES = {
    'Serviços preliminares': ['Projetos, ART/RRT e alvarás disponíveis no canteiro', 'Locação, gabarito e marcos topográficos conferidos', 'Canteiro organizado, com instalações provisórias e sinalização'],
    'Fundação': ['Sondagem e capacidade do solo conferidas com o projeto', 'Locação, nível e prumos da fundação', 'Armaduras, cobrimento e espaçadores conforme projeto', 'Concreto: fck, slump, lançamento e cura'],
    'Estrutura': ['Formas e escoramentos (estabilidade, nível e estanqueidade)', 'Armaduras conforme projeto e espaçadores', 'Concreto lançado e adensado sem segregação', 'Cura e desforma no prazo especificado'],
    'Alvenaria': ['Marcação, prumo e nível das paredes', 'Amarração, juntas e graute conforme projeto', 'Vergas e contravergas instaladas', 'Instalações embutidas antes do revestimento'],
    'Cobertura': ['Estrutura do telhado e fixações', 'Telhamento, calhas, rufos e condutores', 'Subcobertura e estanqueidade'],
    'Impermeabilização': ['Superfície limpa, seca, regularizada e com caimento', 'Manta/pintura e rodapés conforme sistema', 'Teste de estanqueidade (lâmina) aprovado'],
    'Instalações hidrossanitárias': ['Tubulações e conexões conforme projeto', 'Teste de pressão e estanqueidade', 'Caimentos, caixas de inspeção e ventilação'],
    'Instalações elétricas': ['Eletrodutos, caixas e cabeamento conforme projeto', 'Quadro de distribuição, disjuntores e aterramento', 'Testes de continuidade e isolamento'],
    'Esquadrias': ['Medidas, prumo e nível dos vãos', 'Fixação, vedação e funcionamento das esquadrias'],
    'Acabamentos': ['Reboco e massa única (planeza e aderência)', 'Pisos e revestimentos (caimento, nivelamento e rejunte)', 'Pintura (camadas e uniformidade)'],
    'Geral / outros': ['Conformidade com o projeto e memorial descritivo', 'Limpeza e proteção dos serviços executados']
  };
  const FVM_TEMPLATE = ['Material conforme especificação, catálogo e memorial', 'Nota fiscal e certificado de qualidade disponíveis', 'Armazenamento, integridade e validade'];
  const SISTEMAS_MANUT = ['Estrutura', 'Alvenarias e vedações', 'Cobertura', 'Impermeabilização', 'Instalações hidrossanitárias', 'Instalações elétricas', 'Esquadrias', 'Acabamentos', 'Elevadores', 'Prevenção e combate a incêndio', 'Áreas externas', 'Outros'];
  const PERIODICIDADES = ['Semanal', 'Quinzenal', 'Mensal', 'Bimestral', 'Trimestral', 'Semestral', 'Anual', 'Bienal'];
  const PERIOD_DIAS = { 'Semanal': 7, 'Quinzenal': 15, 'Mensal': 30, 'Bimestral': 60, 'Trimestral': 90, 'Semestral': 180, 'Anual': 365, 'Bienal': 730 };

  let fvsAtual = null;

  (function css() {
    if (document.getElementById('qual-css')) return;
    const s = document.createElement('style'); s.id = 'qual-css';
    s.textContent = '.eng .qual-check select{height:30px;font-size:11px;width:128px;padding:2px 4px}' +
      '.eng .qual-check input[type=text]{height:30px;font-size:11.5px;width:100%;min-width:170px;padding:3px 6px}' +
      '.eng .qual-check td,.eng .qual-check th{padding:7px 8px;font-size:11.5px}' +
      '.eng .qual-check .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .qual-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .qual-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .status-badge.danger{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .qual-chip{display:inline-block;font-size:9.5px;font-weight:700;border-radius:6px;padding:2px 7px;white-space:nowrap;background:#f2f2f2;border:1px solid #ddd;color:#333}';
    document.head.appendChild(s);
  })();

  const addDays = (iso, dias) => { const d = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date(); d.setDate(d.getDate() + dias); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const diasAte = d => { if (!d) return null; const m = String(d).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const x = new Date(+m[1], +m[2] - 1, +m[3], 12); const h = new Date(); h.setHours(12, 0, 0, 0); return Math.round((x - h) / 86400000); };
  function calcFvs(f) {
    const itens = Array.isArray(f.itens) ? f.itens : [];
    const aval = itens.filter(i => i.situacao && i.situacao !== 'N/A');
    const conf = aval.filter(i => i.situacao === 'Conforme').length;
    const nc = aval.filter(i => i.situacao === 'Não conforme').length;
    const pct = aval.length ? conf / aval.length * 100 : 0;
    const status = !aval.length ? { t: 'Aberta', cls: 'draft' } : nc > 0 ? { t: nc + ' pendência(s)', cls: 'danger' } : { t: 'Aprovada', cls: 'final' };
    return { itens, aval, conf, nc, pct, status };
  }
  function ncStatus(n) {
    if (n.status === 'Resolvida') return { t: 'Resolvida', cls: 'final' };
    if (n.status === 'Em tratamento') return { t: 'Em tratamento', cls: 'draft' };
    const d = diasAte(n.prazo);
    if (d != null && d < 0) return { t: 'Aberta (atrasada ' + Math.abs(d) + ' d)', cls: 'danger' };
    return { t: 'Aberta', cls: 'draft' };
  }
  function manutStatus(m) {
    const d = diasAte(m.proxima_execucao);
    if (d != null && d < 0) return { t: 'Atrasada há ' + Math.abs(d) + ' d', cls: 'danger' };
    if (d != null && d <= 30) return { t: 'Vence em ' + d + ' d', cls: 'draft' };
    return { t: 'Programada', cls: 'final' };
  }
  const recarregarObras = () => { try { if (window.PlataformaViews && window.PlataformaViews.obras) window.PlataformaViews.obras(); } catch (e) { /* ignora */ } };
  const recarregarVistorias = () => { try { if (window.PlataformaViews && window.PlataformaViews.vistorias) window.PlataformaViews.vistorias(); } catch (e) { /* ignora */ } };

  // ==========================================================================
  // ABA QUALIDADE DA OBRA (FVS/FVM + não conformidades)
  // ==========================================================================
  function renderAba(box, ctx) {
    if (!box) return;
    const fvsLista = (ctx.fvs || []).slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    const ncs = (ctx.nc || []).slice().sort((a, b) => String(a.prazo || '9999-99-99').localeCompare(String(b.prazo || '9999-99-99')));
    if (fvsAtual) {
      const f = fvsLista.find(x => x.id === fvsAtual);
      if (f) return renderFvsDetalhe(box, ctx, f);
      fvsAtual = null;
    }
    const nomeEtapa = id => { const e = (ctx.etapas || []).find(x => x.id === id); return e ? e.nome : ''; };
    let html = '<div class="panel"><div class="panel-toolbar"><strong>FVS / FVM — Fichas de verificação</strong><span class="panel-count">' + fvsLista.length + ' ficha(s)</span><button type="button" id="fvs-nova" style="margin-left:10px">+ Nova FVS / FVM</button></div>';
    if (!fvsLista.length) html += vazio('Nenhuma ficha registrada', 'Use FVS (serviço) e FVM (material) para verificar a conformidade dos serviços. Itens “Não conforme” geram não conformidades automaticamente.', '<button type="button" id="fvs-nova2">+ Nova FVS / FVM</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Ficha</th><th>Data</th><th>Conformidade</th><th>Status</th><th></th></tr></thead><tbody>' + fvsLista.map(f => {
      const c = calcFvs(f);
      return '<tr><td><div class="row-title"><span class="qual-chip">' + esc(f.tipo || 'FVS') + '</span> ' + esc(f.servico || '—') + '</div><div class="row-sub">' + esc([f.responsavel, nomeEtapa(f.etapa_id) ? 'Etapa: ' + nomeEtapa(f.etapa_id) : ''].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(dataBR(f.data)) + '</td><td><div class="row-title">' + (c.aval.length ? fmtNum(c.pct, 1) + '%' : '—') + '</div><div class="row-sub">' + c.conf + ' conforme(s) · ' + c.nc + ' não conforme(s)</div></td><td><span class="status-badge ' + c.status.cls + '">' + esc(c.status.t) + '</span></td><td><div class="row-actions"><button type="button" data-fvs-abrir="' + esc(f.id) + '">Abrir</button><button type="button" class="sec" data-fvs-edit="' + esc(f.id) + '">Editar</button><button type="button" class="btn-danger" data-fvs-del="' + esc(f.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';
    html += '</div>';

    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Não conformidades</strong><span class="panel-count">' + ncs.length + ' registro(s)</span><button type="button" id="nc-nova" style="margin-left:10px">+ Nova NC</button></div>';
    if (!ncs.length) html += vazio('Nenhuma não conformidade', 'Não conformidades são geradas ao marcar itens “Não conforme” nas FVS/FVM ou podem ser cadastradas manualmente, com responsável, prazo e ação corretiva.', '<button type="button" id="nc-nova2">+ Nova NC</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Descrição / local</th><th>Responsável</th><th>Prazo</th><th>Status</th><th></th></tr></thead><tbody>' + ncs.map(n => {
      const st = ncStatus(n);
      return '<tr><td><div class="row-title">' + esc(n.descricao || '—') + '</div><div class="row-sub">' + esc([n.local, n.acao_corretiva ? 'Ação: ' + n.acao_corretiva : '', n.fvs_id ? 'gerada por FVS/FVM' : ''].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(n.responsavel || '—') + '</td><td>' + esc(n.prazo ? dataBR(n.prazo) : '—') + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions">' + (n.status !== 'Resolvida' ? '<button type="button" data-nc-resolver="' + esc(n.id) + '">Resolver</button>' : '<button type="button" class="sec" data-nc-reabrir="' + esc(n.id) + '">Reabrir</button>') + '<button type="button" class="sec" data-nc-edit="' + esc(n.id) + '">Editar</button><button type="button" class="btn-danger" data-nc-del="' + esc(n.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';
    html += '</div>';
    box.innerHTML = html;

    box.querySelectorAll('#fvs-nova, #fvs-nova2').forEach(b => b.onclick = () => abrirFvsModal(ctx, null));
    box.querySelectorAll('[data-fvs-abrir]').forEach(b => b.onclick = () => { fvsAtual = b.dataset.fvsAbrir; recarregarObras(); });
    box.querySelectorAll('[data-fvs-edit]').forEach(b => b.onclick = () => abrirFvsModal(ctx, fvsLista.find(x => x.id === b.dataset.fvsEdit)));
    box.querySelectorAll('[data-fvs-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta FVS/FVM? As não conformidades geradas serão mantidas.')) return; await P.excluir('fvs', b.dataset.fvsDel); toast('Ficha excluída.'); recarregarObras(); });
    box.querySelectorAll('#nc-nova, #nc-nova2').forEach(b => b.onclick = () => abrirNcModal(ctx, null));
    box.querySelectorAll('[data-nc-edit]').forEach(b => b.onclick = () => abrirNcModal(ctx, ncs.find(x => x.id === b.dataset.ncEdit)));
    box.querySelectorAll('[data-nc-resolver]').forEach(b => b.onclick = async () => { const n = ncs.find(x => x.id === b.dataset.ncResolver); if (!n) return; await P.salvar('nc', Object.assign({}, n, { status: 'Resolvida', prazo: n.prazo || null })); toast('Não conformidade resolvida.'); recarregarObras(); });
    box.querySelectorAll('[data-nc-reabrir]').forEach(b => b.onclick = async () => { const n = ncs.find(x => x.id === b.dataset.ncReabrir); if (!n) return; await P.salvar('nc', Object.assign({}, n, { status: 'Aberta', prazo: n.prazo || null })); toast('Não conformidade reaberta.'); recarregarObras(); });
    box.querySelectorAll('[data-nc-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta não conformidade?')) return; await P.excluir('nc', b.dataset.ncDel); toast('NC excluída.'); recarregarObras(); });
  }

  function abrirFvsModal(ctx, f) {
    f = f || {};
    const novo = !f.id;
    const etapas = ctx.etapas || [];
    const etapaOpts = [{ v: '', t: '— sem vínculo —' }].concat(etapas.map(e => ({ v: e.id, t: e.nome || 'Etapa' })));
    abrirModal({
      kicker: 'Qualidade — FVS/FVM', titulo: novo ? 'Nova FVS / FVM' : 'Editar ficha', salvar: novo ? 'Criar ficha e abrir checklist' : 'Salvar alterações',
      corpo: sel('Tipo *', 'f-tipo', f.tipo || 'FVS', FVS_TIPOS) + sel('Serviço / material *', 'f-servico', f.servico || 'Estrutura', SERVICOS) +
        inp('Data', 'f-data', f.data || hojeISO(), { type: 'date' }) + inp('Responsável técnico', 'f-resp', f.responsavel || (CORE.config && CORE.config.engenheiro) || '') +
        sel('Etapa do cronograma', 'f-etapa', f.etapa_id || '', etapaOpts) +
        ta('Observações', 'f-obs', f.observacoes, 'full'),
      salvar: async m => {
        const tipo = val(m, 'f-tipo'), servico = val(m, 'f-servico');
        const base = tipo === 'FVM' ? FVM_TEMPLATE : (FVS_TEMPLATES[servico] || FVS_TEMPLATES['Geral / outros']);
        const itens = novo ? base.map(item => ({ id: P.uid('fvi'), item, situacao: '', obs: '', nc_id: null })) : (Array.isArray(f.itens) ? f.itens : []);
        const r = await P.salvar('fvs', { id: f.id, obra_id: ctx.obra.id, tipo, servico, etapa_id: val(m, 'f-etapa') || null, data: val(m, 'f-data') || hojeISO(), responsavel: val(m, 'f-resp'), itens, observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Ficha salva e sincronizada.' : 'Ficha salva neste navegador.');
        if (novo) fvsAtual = (r.item && r.item.id) || '';
        recarregarObras();
      }
    });
  }

  function renderFvsDetalhe(box, ctx, f) {
    const c = calcFvs(f);
    let html = '<div class="panel"><div class="panel-toolbar"><button type="button" class="sec" id="fvs-voltar">← Fichas</button><strong>' + esc(f.tipo || 'FVS') + ' — ' + esc(f.servico || '') + '</strong><span class="panel-count">' + esc(dataBR(f.data)) + ' · ' + (c.aval.length ? fmtNum(c.pct, 1) + '% conforme' : 'sem itens avaliados') + '</span><button type="button" class="sec" id="fvs-print" style="margin-left:10px">Imprimir ficha</button></div>';
    html += '<div class="table-wrap"><table class="data-table qual-check"><thead><tr><th>Item de verificação</th><th style="width:140px">Situação</th><th>Observação</th></tr></thead><tbody>' + c.itens.map(it => '<tr data-item="' + esc(it.id) + '" data-nome="' + esc(it.item || '') + '" data-nc="' + esc(it.nc_id || '') + '"><td>' + esc(it.item || '—') + (it.nc_id ? ' <span class="qual-chip">NC gerada</span>' : '') + '</td><td><select aria-label="Situação">' + SIT.map(o => '<option value="' + esc(o.v) + '"' + (String(it.situacao || '') === o.v ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('') + '</select></td><td><input type="text" value="' + esc(it.obs || '') + '" placeholder="Observações do item"></td></tr>').join('') + '</tbody></table></div>';
    html += '<div class="qual-acoes"><button type="button" id="fvs-salvar-check">Salvar verificação</button><button type="button" class="sec" id="fvs-todos-ok">Marcar todos como conformes</button><span class="ajuda" style="align-self:center">Itens “Não conforme” geram automaticamente uma não conformidade (NC) com responsável e prazo a definir. Itens marcados como “Não conforme” não geram NC duplicada.</span></div>';
    if (f.observacoes) html += '<p class="ajuda" style="padding:10px 16px;margin:0">Observações: ' + esc(f.observacoes) + '</p>';
    html += '</div>';
    box.innerHTML = html;
    box.querySelector('#fvs-voltar').onclick = () => { fvsAtual = null; recarregarObras(); };
    box.querySelector('#fvs-print').onclick = () => imprimir(fvsHtml(ctx, f));
    const salvarCheck = async () => {
      const rows = [...box.querySelectorAll('table.qual-check tr[data-item]')];
      const itens = [];
      for (const tr of rows) {
        const it = { id: tr.dataset.item, item: tr.dataset.nome || '', situacao: (tr.querySelector('select') || {}).value || '', obs: ((tr.querySelector('input[type=text]') || {}).value || '').trim(), nc_id: tr.dataset.nc || null };
        if (it.situacao === 'Não conforme' && !it.nc_id) {
          const r = await P.salvar('nc', { obra_id: ctx.obra.id, fvs_id: f.id, descricao: it.item + (it.obs ? ' — ' + it.obs : ''), local: f.servico || f.tipo || 'Obra', responsavel: f.responsavel || '', prazo: null, status: 'Aberta', acao_corretiva: '' });
          it.nc_id = (r.item && r.item.id) || null;
        }
        itens.push(it);
      }
      const r = await P.salvar('fvs', Object.assign({}, f, { itens, data: f.data || null }));
      toast(r.sincronizado ? 'Verificação salva e sincronizada.' : 'Verificação salva neste navegador.');
      fvsAtual = null; recarregarObras();
    };
    box.querySelector('#fvs-salvar-check').onclick = salvarCheck;
    box.querySelector('#fvs-todos-ok').onclick = async () => { box.querySelectorAll('table.qual-check tr[data-item] select').forEach(s => { s.value = 'Conforme'; }); await salvarCheck(); };
  }

  function abrirNcModal(ctx, n) {
    n = n || {};
    abrirModal({
      kicker: 'Qualidade — Não conformidade', titulo: n.id ? 'Editar não conformidade' : 'Nova não conformidade', salvar: n.id ? 'Salvar alterações' : 'Registrar NC',
      corpo: inp('Descrição da não conformidade *', 'f-desc', n.descricao, null, 'full') +
        inp('Local / serviço', 'f-local', n.local) + inp('Responsável', 'f-resp', n.responsavel || '') +
        inp('Prazo', 'f-prazo', n.prazo, { type: 'date' }) + sel('Status', 'f-status', n.status || 'Aberta', NC_STATUS) +
        ta('Ação corretiva', 'f-acao', n.acao_corretiva, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Descreva a não conformidade.');
        const r = await P.salvar('nc', { id: n.id, obra_id: ctx.obra.id, fvs_id: n.fvs_id || null, descricao: desc, local: val(m, 'f-local'), responsavel: val(m, 'f-resp'), prazo: val(m, 'f-prazo') || null, status: val(m, 'f-status'), acao_corretiva: val(m, 'f-acao') });
        toast(r.sincronizado ? 'Não conformidade salva e sincronizada.' : 'Não conformidade salva neste navegador.');
        recarregarObras();
      }
    });
  }

  function fvsHtml(ctx, f) {
    const c = calcFvs(f), marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    let h = '<h1>' + esc(f.tipo || 'FVS') + ' — FICHA DE VERIFICAÇÃO</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(ctx.obra.nome || '') + ' · ' + esc(f.servico || '') + ' · ' + esc(dataBR(f.data)) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += '<table><tbody><tr><th style="width:30%">Obra</th><td>' + esc(ctx.obra.nome || '') + '</td></tr><tr><th>Ficha</th><td>' + esc((f.tipo || 'FVS') + ' — ' + (f.servico || '')) + '</td></tr><tr><th>Data</th><td>' + esc(dataBR(f.data)) + '</td></tr><tr><th>Responsável</th><td>' + esc(f.responsavel || '') + '</td></tr><tr><th>Resultado</th><td>' + (c.aval.length ? fmtNum(c.pct, 1) + '% conforme (' + c.conf + ' conforme(s), ' + c.nc + ' não conforme(s))' : 'Não avaliada') + '</td></tr></tbody></table>';
    h += '<h2>Itens de verificação</h2><table><thead><tr><th>#</th><th>Item</th><th>Situação</th><th>Observação</th></tr></thead><tbody>' + c.itens.map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it.item || '') + '</td><td>' + esc(it.situacao || '—') + '</td><td>' + esc(it.obs || '') + '</td></tr>').join('') + '</tbody></table>';
    if (f.observacoes) h += '<p><b>Observações:</b> ' + esc(f.observacoes) + '</p>';
    h += '<p style="margin-top:30px">______________________________________<br><b>Responsável técnico</b><br>' + esc(f.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</p><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + new Date().toLocaleDateString('pt-BR') + '.</p>';
    return h;
  }

  // ==========================================================================
  // PLANO DE MANUTENÇÃO (NBR 5674) — painel na vistoria
  // ==========================================================================
  function renderManutencao(box, ctx) {
    if (!box) return;
    const v = ctx.v;
    const lista = (ctx.manutencao || []).slice().sort((a, b) => String(a.proxima_execucao || '9999-99-99').localeCompare(String(b.proxima_execucao || '9999-99-99')));
    let html = '<div class="panel"><div class="panel-toolbar"><strong>Plano de manutenção (NBR 5674)</strong><span class="panel-count">' + lista.length + ' atividade(s)</span><button type="button" id="man-nova" style="margin-left:10px">+ Nova atividade</button></div>';
    if (!lista.length) html += vazio('Nenhuma atividade de manutenção', 'Programe atividades preventivas por sistema (periodicidade, responsável e próxima execução) conforme a NBR 5674.', '<button type="button" id="man-nova2">+ Nova atividade</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Sistema / atividade</th><th>Periodicidade</th><th>Responsável</th><th>Última</th><th>Próxima</th><th>Status</th><th></th></tr></thead><tbody>' + lista.map(m => {
      const st = manutStatus(m);
      return '<tr><td><div class="row-title">' + esc(m.atividade || '—') + '</div><div class="row-sub">' + esc([m.sistema, m.observacoes].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(m.periodicidade || '—') + '</td><td>' + esc(m.responsavel || '—') + '</td><td>' + esc(m.ultima_execucao ? dataBR(m.ultima_execucao) : '—') + '</td><td>' + esc(m.proxima_execucao ? dataBR(m.proxima_execucao) : '—') + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions"><button type="button" data-man-exec="' + esc(m.id) + '" title="Registrar execução hoje e recalcular a próxima">Executar</button><button type="button" class="sec" data-man-edit="' + esc(m.id) + '">Editar</button><button type="button" class="btn-danger" data-man-del="' + esc(m.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('#man-nova, #man-nova2').forEach(b => b.onclick = () => abrirManutModal(ctx, null));
    box.querySelectorAll('[data-man-edit]').forEach(b => b.onclick = () => abrirManutModal(ctx, lista.find(x => x.id === b.dataset.manEdit)));
    box.querySelectorAll('[data-man-exec]').forEach(b => b.onclick = async () => {
      const m = lista.find(x => x.id === b.dataset.manExec); if (!m) return;
      const hoje = hojeISO(), dias = PERIOD_DIAS[m.periodicidade] || 365;
      await P.salvar('manutencao', Object.assign({}, m, { ultima_execucao: hoje, proxima_execucao: addDays(hoje, dias) }));
      toast('Execução registrada; próxima em ' + dataBR(addDays(hoje, dias)) + '.'); recarregarVistorias();
    });
    box.querySelectorAll('[data-man-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta atividade do plano de manutenção?')) return; await P.excluir('manutencao', b.dataset.manDel); toast('Atividade excluída.'); recarregarVistorias(); });
  }
  function abrirManutModal(ctx, m) {
    m = m || {};
    const v = ctx.v;
    abrirModal({
      kicker: 'Plano de manutenção (NBR 5674)', titulo: m.id ? 'Editar atividade' : 'Nova atividade de manutenção', salvar: m.id ? 'Salvar alterações' : 'Adicionar atividade',
      corpo: sel('Sistema', 'f-sistema', m.sistema || SISTEMAS_MANUT[0], SISTEMAS_MANUT) + inp('Atividade *', 'f-atividade', m.atividade, null, 'full') +
        sel('Periodicidade', 'f-period', m.periodicidade || 'Anual', PERIODICIDADES) + inp('Responsável', 'f-resp', m.responsavel || '') +
        inp('Última execução', 'f-ultima', m.ultima_execucao, { type: 'date' }) + inp('Próxima execução', 'f-proxima', m.proxima_execucao, { type: 'date' }) +
        ta('Observações', 'f-obs', m.observacoes, 'full'),
      depois: modal => {
        const p = modal.querySelector('#f-period'), u = modal.querySelector('#f-ultima'), pr = modal.querySelector('#f-proxima');
        const calc = () => { if (u.value && !pr.dataset.manual) pr.value = addDays(u.value, PERIOD_DIAS[p.value] || 365); };
        p.addEventListener('change', calc); u.addEventListener('change', calc);
        pr.addEventListener('input', () => { pr.dataset.manual = '1'; });
      },
      salvar: async modal => {
        const ativ = val(modal, 'f-atividade'); if (!ativ) throw new Error('Informe a atividade de manutenção.');
        const period = val(modal, 'f-period'), ultima = val(modal, 'f-ultima') || null;
        let proxima = val(modal, 'f-proxima') || null;
        if (!proxima && ultima) proxima = addDays(ultima, PERIOD_DIAS[period] || 365);
        const r = await P.salvar('manutencao', { id: m.id, cliente_id: v.cliente_id || '', imovel_id: v.imovel_id || '', vistoria_id: v.id, sistema: val(modal, 'f-sistema'), atividade: ativ, periodicidade: period, responsavel: val(modal, 'f-resp'), ultima_execucao: ultima, proxima_execucao: proxima, observacoes: val(modal, 'f-obs') });
        toast(r.sincronizado ? 'Atividade salva e sincronizada.' : 'Atividade salva neste navegador.');
        recarregarVistorias();
      }
    });
  }

  window.QualidadeModulo = { renderAba, renderManutencao, fvsHtml, calcFvs, PERIOD_DIAS };
})();
