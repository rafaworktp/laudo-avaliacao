/* ==========================================================================
   Módulo Financeiro do escritório
   - Lançamentos: honorários, propostas, contratos, notas fiscais e recibos
   - Propostas comerciais: itens (com catálogo de serviços), parcelas por etapa,
     PDF/Word, aprovação e conversão em obra + recebíveis (honorários)
   - Catálogo de serviços: CRUD reutilizado na montagem das propostas
   Entidades: honorarios, propostas, servicos.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum, num } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);

  const TIPOS = ['Honorários', 'Proposta', 'Contrato', 'Nota fiscal', 'Outro'];
  const STATUS = ['Pendente', 'Pago', 'Cancelado'];
  const FORMAS = ['PIX', 'Transferência', 'Dinheiro', 'Cheque', 'Cartão', 'Boleto'];
  const TIPOS_SRV = ['Projeto', 'Laudo', 'Vistoria', 'Consultoria', 'Acompanhamento de obra', 'Outro'];
  const UNIDADES_SRV = ['un', 'm²', 'h', 'mês', 'vb', '%'];
  const STATUS_PROPOSTA = ['Rascunho', 'Enviada', 'Aprovada', 'Recusada'];
  let finAba = 'lanc';
  let propostaAtual = null;
  let draftProp = null;

  (function css() {
    if (document.getElementById('esc-css')) return;
    const s = document.createElement('style'); s.id = 'esc-css';
    s.textContent = '.eng .status-badge.danger{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .esc-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .esc-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .prp-tabela th,.eng .prp-tabela td{padding:7px 8px;font-size:11.5px}' +
      '.eng .prp-tabela input[type=text],.eng .prp-tabela input[type=number],.eng .prp-tabela input[type=date]{height:30px;font-size:11.5px;padding:3px 6px;width:100%;min-width:70px}' +
      '.eng .prp-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .prp-acoes{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;padding:10px 16px;border-bottom:1px solid var(--line);background:#fcfbf8}' +
      '.eng .prp-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .prp-acoes label{display:flex;flex-direction:column;gap:2px;font-size:9.5px;font-weight:600;color:var(--muted)}' +
      '.eng .prp-acoes input,.eng .prp-acoes select{height:30px;font-size:11px;width:auto;min-width:110px}' +
      '.eng .prp-total td{font-weight:700;background:#faf8f4}' +
      '.eng .prp-resumo{display:flex;gap:14px;flex-wrap:wrap;padding:10px 16px;font-size:11.5px;color:var(--ink-2);border-top:1px solid var(--line)}' +
      '.eng .prp-resumo b{color:var(--ink)}';
    document.head.appendChild(s);
  })();

  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const slug = t => String(t || 'recibo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'recibo';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const diasAte = d => { if (!d) return null; const m = String(d).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const x = new Date(+m[1], +m[2] - 1, +m[3], 12); const h = new Date(); h.setHours(12, 0, 0, 0); return Math.round((x - h) / 86400000); };
  const addDays = (iso, dias) => { const d = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date(); d.setDate(d.getDate() + dias); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addMonths = (iso, meses) => { const base = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date(); const dia = base.getDate(); const d = new Date(base.getFullYear(), base.getMonth() + meses, 1, 12); const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ultimo)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function statusHon(h) {
    if (h.status === 'Pago') return { t: 'Recebido', cls: 'final' };
    if (h.status === 'Cancelado') return { t: 'Cancelado', cls: 'cancel' };
    const dias = diasAte(h.data_vencimento);
    if (dias != null && dias < 0) return { t: 'Vencido há ' + Math.abs(dias) + ' d', cls: 'danger' };
    return { t: 'Pendente', cls: 'draft' };
  }
  function calcHonorarios(lista) {
    const ativos = lista.filter(h => h.status !== 'Cancelado');
    const recebido = r2(ativos.filter(h => h.status === 'Pago').reduce((s, h) => s + nnum(h.valor), 0));
    const pendentes = ativos.filter(h => h.status !== 'Pago');
    const aReceber = r2(pendentes.reduce((s, h) => s + nnum(h.valor), 0));
    const vencido = r2(pendentes.filter(h => { const d = diasAte(h.data_vencimento); return d != null && d < 0; }).reduce((s, h) => s + nnum(h.valor), 0));
    return { emitido: r2(recebido + aReceber), recebido, aReceber, vencido, count: lista.length };
  }
  const totalProposta = p => r2((p.itens || []).reduce((s, it) => s + nnum(it.quantidade) * nnum(it.preco_unitario), 0));
  const statusProposta = p => {
    if (p.convertida) return { t: 'Convertida', cls: 'final' };
    if (p.status === 'Aprovada') return { t: 'Aprovada', cls: 'final' };
    if (p.status === 'Recusada') return { t: 'Recusada', cls: 'cancel' };
    return { t: p.status || 'Rascunho', cls: 'draft' };
  };
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.financeiro === 'function') window.PlataformaViews.financeiro(); } catch (e) { /* ignora */ } };

  // ==========================================================================
  // SHELL (abas: Lançamentos | Propostas e contratos | Catálogo de serviços)
  // ==========================================================================
  async function renderFinanceiro() {
    const sec = document.querySelector('.view[data-view="financeiro"]'); if (!sec) return;
    if (propostaAtual || draftProp) return renderPropostaBuilder(sec);
    const acao = finAba === 'lanc' ? '<button type="button" id="hon-novo">+ Novo lançamento</button>' : finAba === 'prop' ? '<button type="button" id="prp-nova">+ Nova proposta</button>' : '<button type="button" id="srv-novo">+ Novo serviço</button>';
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Escritório</span><h1>Financeiro</h1><p>Honorários, propostas comerciais, contratos, catálogo de serviços e recibos.</p></div><div class="page-actions">' + acao + '</div></div>' +
      '<div class="obr-tabs" id="fin-tabs"><button type="button" data-faba="lanc" class="' + (finAba === 'lanc' ? 'ativa' : '') + '">Lançamentos</button><button type="button" data-faba="prop" class="' + (finAba === 'prop' ? 'ativa' : '') + '">Propostas e contratos</button><button type="button" data-faba="serv" class="' + (finAba === 'serv' ? 'ativa' : '') + '">Catálogo de serviços</button></div>' +
      '<div id="fin-conteudo"><div class="panel"><div class="empty">Carregando…</div></div></div>';
    sec.querySelectorAll('#fin-tabs button').forEach(b => b.onclick = () => { finAba = b.dataset.faba; renderFinanceiro(); });
    if (finAba === 'lanc') { sec.querySelector('#hon-novo').onclick = () => abrirHonModal(null); renderLancamentos(sec); }
    else if (finAba === 'prop') { sec.querySelector('#prp-nova').onclick = () => novoProposta(); renderPropostas(sec); }
    else { sec.querySelector('#srv-novo').onclick = () => abrirServicoModal(null); renderServicos(sec); }
  }

  // ==========================================================================
  // LANÇAMENTOS (honorários, propostas, contratos, notas e recibos)
  // ==========================================================================
  async function renderLancamentos(sec) {
    const box = sec.querySelector('#fin-conteudo'); if (!box) return;
    box.innerHTML = '<div class="panel"><div class="empty">Carregando lançamentos…</div></div>';
    const [res, cli, obr] = await Promise.all([P.listar('honorarios'), P.listar('clientes'), P.listar('obras')]);
    if (!document.body.contains(box)) return;
    const lista = res.lista.slice().sort((a, b) => String(b.data_emissao || '').localeCompare(String(a.data_emissao || '')) || String(a.descricao || '').localeCompare(String(b.descricao || '')));
    const t = calcHonorarios(lista);
    box.innerHTML = UI.avisoConexao(res) +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-label">Total emitido</div><div class="stat-value" style="font-size:19px">' + fmtBRL(t.emitido) + '</div><div class="stat-note">' + lista.filter(h => h.status !== 'Cancelado').length + ' lançamento(s) ativo(s)</div></div>' +
        '<div class="stat"><div class="stat-label">Recebido</div><div class="stat-value" style="font-size:19px">' + fmtBRL(t.recebido) + '</div><div class="stat-note">' + (t.emitido > 0 ? fmtNum(t.recebido / t.emitido * 100, 1) + '% do emitido' : '—') + '</div></div>' +
        '<div class="stat"><div class="stat-label">A receber</div><div class="stat-value" style="font-size:19px">' + fmtBRL(t.aReceber) + '</div><div class="stat-note">inclui vencidos</div></div>' +
        '<div class="stat"><div class="stat-label">Vencido</div><div class="stat-value" style="font-size:19px">' + fmtBRL(t.vencido) + '</div><div class="stat-note">' + (t.vencido > 0 ? 'cobrar / regularizar' : 'nenhum valor em atraso') + '</div></div>' +
      '</div>' +
      '<div class="panel"><div class="panel-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="hon-busca" type="text" placeholder="Buscar por cliente, descrição, tipo, número…"></div><select id="hon-filtro" aria-label="Filtrar status"><option value="">Todos os status</option><option value="Pendente">Pendentes</option><option value="Vencido">Vencidos</option><option value="Pago">Recebidos</option><option value="Cancelado">Cancelados</option></select><span class="panel-count" id="hon-count"></span></div><div id="hon-lista"></div><div class="esc-acoes"><button type="button" class="sec" id="hon-rel-print">Imprimir relação (PDF)</button><button type="button" class="sec" id="hon-rel-xls">Relação em Excel (.xls)</button></div></div>';

    const nomeCli = id => (cli.lista.find(c => c.id === id) || {}).nome || '';
    const nomeObra = id => (obr.lista.find(o => o.id === id) || {}).nome || '';
    const pintar = () => {
      const term = String((box.querySelector('#hon-busca') || {}).value || '').toLowerCase().trim();
      const fStatus = String((box.querySelector('#hon-filtro') || {}).value || '');
      const filtrada = lista.filter(h => {
        const st = statusHon(h);
        const okStatus = !fStatus || (fStatus === 'Vencido' ? st.cls === 'danger' : (fStatus === 'Pago' ? h.status === 'Pago' : h.status === fStatus));
        return okStatus && (!term || [h.descricao, h.tipo, h.numero, h.observacoes, nomeCli(h.cliente_id), nomeObra(h.obra_id)].join(' ').toLowerCase().includes(term));
      });
      box.querySelector('#hon-count').textContent = filtrada.length + ' de ' + lista.length + ' lançamento(s)';
      const listEl = box.querySelector('#hon-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhum lançamento encontrado' : 'Nenhum lançamento cadastrado ainda', lista.length ? 'Ajuste a busca ou o filtro de status.' : 'Registre honorários, propostas, contratos e notas fiscais — ou converta uma proposta aprovada em obra e recebíveis.', lista.length ? '' : '<button type="button" data-novo>+ Novo lançamento</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirHonModal(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Lançamento</th><th>Cliente / obra</th><th>Emissão</th><th>Vencimento</th><th style="text-align:right">Valor</th><th>Status</th><th></th></tr></thead><tbody>' + filtrada.map(h => {
        const st = statusHon(h);
        const sub = [h.tipo, h.numero ? 'nº ' + h.numero : '', h.forma_pagamento, h.proposta_id ? 'origem: proposta' : ''].filter(Boolean).join(' · ');
        const vinculo = [nomeCli(h.cliente_id), nomeObra(h.obra_id)].filter(Boolean).join(' · ') || '—';
        return '<tr><td><div class="row-title">' + esc(h.descricao || '—') + '</div><div class="row-sub">' + esc(sub || '—') + '</div></td><td>' + esc(vinculo) + '</td><td>' + esc(dataBR(h.data_emissao)) + '</td><td>' + esc(h.data_vencimento ? dataBR(h.data_vencimento) : '—') + '</td><td style="text-align:right;font-weight:600">' + fmtBRL(nnum(h.valor)) + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions">' + (h.status === 'Pendente' ? '<button type="button" data-receber="' + esc(h.id) + '">Receber</button>' : '') + (h.status === 'Pago' ? '<button type="button" class="sec" data-recibo="' + esc(h.id) + '">Recibo</button>' : '') + '<button type="button" class="sec" data-edit="' + esc(h.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(h.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.receber) {
          const h = lista.find(x => x.id === b.dataset.receber); if (!h) return;
          if (!confirm('Marcar como recebido o lançamento "' + (h.descricao || '') + '" (' + fmtBRL(nnum(h.valor)) + ')?')) return;
          const r = await P.salvar('honorarios', Object.assign({}, h, { status: 'Pago', data_pagamento: hojeISO(), data_vencimento: h.data_vencimento || null }));
          toast(r.sincronizado ? 'Recebimento registrado e sincronizado.' : 'Recebimento registrado.'); recarregar();
        }
        if (b.dataset.recibo) { const h = lista.find(x => x.id === b.dataset.recibo); if (h) imprimir(reciboHtml(h, cli.lista, obr.lista)); }
        if (b.dataset.edit) abrirHonModal(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) {
          const h = lista.find(x => x.id === b.dataset.del);
          if (!confirm('Excluir o lançamento ' + (h ? h.descricao : '') + '?')) return;
          await P.excluir('honorarios', b.dataset.del); toast('Lançamento excluído.'); recarregar();
        }
      };
    };
    box.querySelector('#hon-busca').addEventListener('input', pintar);
    box.querySelector('#hon-filtro').addEventListener('change', pintar);
    box.querySelector('#hon-rel-print').onclick = () => imprimir(relacaoHonHtml(lista, cli.lista, obr.lista));
    box.querySelector('#hon-rel-xls').onclick = () => excelDoc('Financeiro-' + slug((CORE.marca && CORE.marca.nome) || 'escritorio'), relacaoHonXlsHtml(lista, cli.lista, obr.lista));
    pintar();
  }

  async function abrirHonModal(h) {
    h = h || {};
    const [cli, obr] = await Promise.all([P.listar('clientes'), P.listar('obras')]);
    const opc = (lista, campo) => [{ v: '', t: '— sem vínculo —' }].concat(lista.map(x => ({ v: x.id, t: x[campo] || 'Sem nome' })));
    abrirModal({
      kicker: 'Financeiro', titulo: h.id ? 'Editar lançamento' : 'Novo lançamento', salvar: h.id ? 'Salvar alterações' : 'Registrar lançamento',
      corpo: sel('Tipo *', 'f-tipo', h.tipo || 'Honorários', TIPOS) + inp('Número (proposta / contrato / NF)', 'f-num', h.numero) +
        inp('Descrição *', 'f-desc', h.descricao, null, 'full') +
        sel('Cliente', 'f-cliente', h.cliente_id || '', opc(cli.lista, 'nome')) + sel('Obra (opcional)', 'f-obra', h.obra_id || '', opc(obr.lista, 'nome')) +
        inp('Valor (R$) *', 'f-valor', h.valor != null ? h.valor : '', { type: 'number', extra: 'step="any" min="0"' }) +
        inp('Data de emissão', 'f-emissao', h.data_emissao || hojeISO(), { type: 'date' }) +
        inp('Vencimento', 'f-venc', h.data_vencimento, { type: 'date' }) +
        sel('Status', 'f-status', h.status || 'Pendente', STATUS) +
        sel('Forma de pagamento', 'f-forma', h.forma_pagamento || 'PIX', FORMAS) +
        inp('Data do pagamento (se recebido)', 'f-pag', h.data_pagamento, { type: 'date' }) +
        ta('Observações', 'f-obs', h.observacoes, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe a descrição do lançamento.');
        const valor = num(val(m, 'f-valor')); if (valor == null || valor <= 0) throw new Error('Informe um valor maior que zero.');
        const status = val(m, 'f-status');
        const r = await P.salvar('honorarios', {
          id: h.id, tipo: val(m, 'f-tipo'), numero: val(m, 'f-num'), descricao: desc,
          cliente_id: val(m, 'f-cliente'), obra_id: val(m, 'f-obra'), valor,
          data_emissao: val(m, 'f-emissao') || null, data_vencimento: val(m, 'f-venc') || null,
          status, forma_pagamento: val(m, 'f-forma'), data_pagamento: status === 'Pago' ? (val(m, 'f-pag') || hojeISO()) : (val(m, 'f-pag') || null),
          observacoes: val(m, 'f-obs'), proposta_id: h.proposta_id || null
        });
        toast(r.sincronizado ? 'Lançamento salvo e sincronizado.' : 'Lançamento salvo neste navegador.');
        recarregar();
      }
    });
  }

  // ==========================================================================
  // PROPOSTAS COMERCIAIS
  // ==========================================================================
  function novoProposta() {
    propostaAtual = null;
    draftProp = { titulo: '', numero: '', cliente_id: '', obra_id: '', data: hojeISO(), validade: addDays(hojeISO(), 15), status: 'Rascunho', descricao: '', observacoes: '', itens: [], parcelas: [], convertida: false };
    recarregar();
  }
  async function renderPropostas(sec) {
    const box = sec.querySelector('#fin-conteudo'); if (!box) return;
    box.innerHTML = '<div class="panel"><div class="empty">Carregando propostas…</div></div>';
    const [res, cli, obr] = await Promise.all([P.listar('propostas'), P.listar('clientes'), P.listar('obras')]);
    if (!document.body.contains(box)) return;
    const lista = (res.lista || []).slice().sort((a, b) => String(b.data || b.atualizado_em || '').localeCompare(String(a.data || a.atualizado_em || '')));
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><strong>Propostas comerciais</strong><span class="panel-count">' + lista.length + ' proposta(s)</span></div>' +
      (lista.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Proposta</th><th>Cliente</th><th>Data / validade</th><th style="text-align:right">Valor</th><th>Status</th><th></th></tr></thead><tbody>' + lista.map(p => {
        const cliN = (cli.lista.find(c => c.id === p.cliente_id) || {}).nome || '—'; const st = statusProposta(p);
        return '<tr><td><div class="row-title">' + esc(p.titulo || '—') + '</div><div class="row-sub">' + esc([p.numero ? 'nº ' + p.numero : '', (p.itens || []).length + ' item(ns)', (p.parcelas || []).length + ' parcela(s)', p.convertida ? 'convertida em obra/recebíveis' : ''].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(cliN) + '</td><td>' + esc(dataBR(p.data)) + '<div class="row-sub">val. ' + esc(p.validade ? dataBR(p.validade) : '—') + '</div></td><td style="text-align:right;font-weight:600">' + fmtBRL(totalProposta(p)) + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions"><button type="button" data-prp-abrir="' + esc(p.id) + '">Abrir</button><button type="button" class="sec" data-prp-print="' + esc(p.id) + '">PDF</button><button type="button" class="btn-danger" data-prp-del="' + esc(p.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>' : vazio('Nenhuma proposta cadastrada', 'Monte propostas com itens do catálogo de serviços e parcelas por etapa. Ao aprovar, converta em obra e gere os recebíveis no Financeiro.', '')) + '</div>';
    box.querySelectorAll('[data-prp-abrir]').forEach(b => b.onclick = () => { propostaAtual = b.dataset.prpAbrir; draftProp = null; recarregar(); });
    box.querySelectorAll('[data-prp-print]').forEach(b => b.onclick = () => { const p = lista.find(x => x.id === b.dataset.prpPrint); if (p) imprimir(propostaHtml(p, cli.lista, obr.lista)); });
    box.querySelectorAll('[data-prp-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta proposta?')) return; await P.excluir('propostas', b.dataset.prpDel); toast('Proposta excluída.'); renderPropostas(sec); });
  }

  async function renderPropostaBuilder(sec) {
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Financeiro</span><h1>Carregando proposta…</h1></div></div>';
    if (propostaAtual && !draftProp) {
      const res = await P.listar('propostas');
      const p = (res.lista || []).find(x => x.id === propostaAtual);
      if (!p) { propostaAtual = null; return renderFinanceiro(); }
      draftProp = Object.assign({}, p, { itens: Array.isArray(p.itens) ? p.itens.slice() : [], parcelas: Array.isArray(p.parcelas) ? p.parcelas.slice() : [] });
    }
    if (!draftProp) { propostaAtual = null; return renderFinanceiro(); }
    const [cli, obr, srvR] = await Promise.all([P.listar('clientes'), P.listar('obras'), P.listar('servicos')]);
    const servicos = srvR.lista || [];
    const d = draftProp;
    const opcCli = [{ v: '', t: '— sem vínculo —' }].concat(cli.lista.map(c => ({ v: c.id, t: c.nome || 'Sem nome' })));
    const opcObra = [{ v: '', t: '— sem vínculo (cria obra ao converter) —' }].concat(obr.lista.map(o => ({ v: o.id, t: o.nome || 'Sem nome' })));
    const catOpts = servicos.length ? servicos.map(s => ({ v: s.id, t: (s.nome || '') + ' — ' + fmtBRL(nnum(s.preco_unitario)) + '/' + (s.unidade || 'un') })) : [{ v: '', t: '— catálogo de serviços vazio —' }];

    let html = '<div class="page-head"><div><button type="button" class="sec" id="prp-voltar" style="margin-bottom:8px">← Propostas</button><span class="page-kicker">Financeiro — proposta comercial</span><h1>' + esc(d.titulo || 'Nova proposta') + '</h1><p>' + esc([d.numero ? 'nº ' + d.numero : '', d.convertida ? 'convertida em obra e recebíveis' : 'status: ' + (d.status || 'Rascunho')].filter(Boolean).join(' · ')) + '</p></div><div class="page-actions">' +
      (d.convertida ? '<button type="button" class="sec" id="prp-ver-lanc">Ver lançamentos</button>' : '<button type="button" id="prp-converter">Aprovar e converter (obra + recebíveis)</button>') +
      '<button type="button" class="sec" id="prp-word">Word (.doc)</button><button type="button" class="sec" id="prp-print">Imprimir / PDF</button><button type="button" class="sec" id="prp-salvar">Salvar</button></div></div><div id="prp-form">';

    html += '<div class="panel"><div class="panel-toolbar"><strong>1. Identificação e escopo</strong><span class="panel-count">' + esc(statusProposta(d).t) + '</span></div><div style="padding:16px"><div class="plat-form-grid">' +
      inp('Título da proposta *', 'f-titulo', d.titulo, null, 'full') +
      inp('Número', 'f-numero', d.numero) + sel('Status', 'f-status', d.status || 'Rascunho', STATUS_PROPOSTA) +
      sel('Cliente', 'f-cliente', d.cliente_id || '', opcCli) + sel('Obra (opcional)', 'f-obra', d.obra_id || '', opcObra) +
      inp('Data', 'f-data', d.data || hojeISO(), { type: 'date' }) + inp('Validade da proposta', 'f-validade', d.validade, { type: 'date' }) +
      '<label class="full">Escopo / descrição dos serviços<textarea id="f-descricao" rows="3">' + esc(d.descricao || '') + '</textarea></label>' +
      '<label class="full">Observações e condições gerais<textarea id="f-obs" rows="2">' + esc(d.observacoes || '') + '</textarea></label>' +
      '</div></div></div>';

    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>2. Itens e serviços</strong><span class="panel-count" id="prp-itens-count">' + (d.itens || []).length + ' item(ns)</span></div>' +
      '<div class="prp-acoes"><label>Adicionar do catálogo de serviços<select id="prp-cat-sel">' + catOpts.map(o => '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>').join('') + '</select></label><button type="button" class="sec" id="prp-cat-add">Adicionar serviço</button><button type="button" class="sec" id="prp-item-add">+ Item manual</button></div>' +
      '<div class="table-wrap"><table class="data-table prp-tabela" id="prp-itens"><thead><tr><th>Descrição</th><th style="width:70px">Un.</th><th style="width:86px">Qtd</th><th style="width:126px">Preço unit. (R$)</th><th style="width:120px;text-align:right">Total</th><th></th></tr></thead><tbody>' + (d.itens || []).map(it => itemRowHtml(it)).join('') + '</tbody><tfoot><tr class="prp-total"><td colspan="4">Total da proposta</td><td style="text-align:right" id="prp-total">—</td><td></td></tr></tfoot></table></div>' +
      '<div class="prp-resumo"><span>Total da proposta: <b id="prp-total2">—</b></span><span>Parcelas: <b id="prp-parc-soma">—</b></span><span id="prp-parc-aviso"></span></div></div>';

    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>3. Parcelas / condições de pagamento</strong><span class="panel-count" id="prp-parc-count">' + (d.parcelas || []).length + ' parcela(s)</span></div>' +
      '<div class="prp-acoes"><label>Nº de parcelas<input id="prp-nparc" type="number" min="1" max="36" step="1" value="3" style="width:76px"></label><label>1º vencimento<input id="prp-1venc" type="date" value="' + esc(addDays(d.data || hojeISO(), 30)) + '"></label><button type="button" class="sec" id="prp-gerar-parc">Gerar parcelas iguais</button><button type="button" class="sec" id="prp-parc-add">+ Parcela manual</button></div>' +
      '<div class="table-wrap"><table class="data-table prp-tabela" id="prp-parcelas"><thead><tr><th>Descrição / etapa</th><th style="width:140px">Valor (R$)</th><th style="width:150px">Vencimento</th><th></th></tr></thead><tbody>' + (d.parcelas || []).map(p => parcelaRowHtml(p)).join('') + '</tbody></table></div></div>';

    html += '</div>';

    sec.innerHTML = html;

    // handlers
    sec.querySelector('#prp-voltar').onclick = () => { propostaAtual = null; draftProp = null; recarregar(); };
    sec.querySelector('#prp-salvar').onclick = () => salvarProposta(sec);
    const emitir = () => { coletarProposta(sec); return propostaHtml(draftProp, cli.lista, obr.lista); };
    sec.querySelector('#prp-print').onclick = () => imprimir(emitir());
    sec.querySelector('#prp-word').onclick = () => wordDoc('Proposta-' + slug(draftProp.titulo || 'proposta'), emitir());
    const btnConv = sec.querySelector('#prp-converter'); if (btnConv) btnConv.onclick = () => converterProposta(sec);
    const btnVer = sec.querySelector('#prp-ver-lanc'); if (btnVer) btnVer.onclick = () => { finAba = 'lanc'; propostaAtual = null; draftProp = null; recarregar(); };

    const form = sec.querySelector('#prp-form');
    form.addEventListener('input', () => atualizarProposta(sec));
    form.addEventListener('change', () => atualizarProposta(sec));
    sec.querySelector('#prp-item-add').onclick = () => { sec.querySelector('#prp-itens tbody').insertAdjacentHTML('beforeend', itemRowHtml({})); atualizarProposta(sec); };
    sec.querySelector('#prp-cat-add').onclick = () => {
      const selEl = sec.querySelector('#prp-cat-sel'); const s = servicos.find(x => x.id === (selEl && selEl.value));
      if (!s) { alert('Catálogo de serviços vazio. Cadastre serviços na aba “Catálogo de serviços”.'); return; }
      sec.querySelector('#prp-itens tbody').insertAdjacentHTML('beforeend', itemRowHtml({ descricao: s.nome, unidade: s.unidade || 'un', quantidade: 1, preco_unitario: s.preco_unitario }));
      atualizarProposta(sec);
    };
    sec.querySelector('#prp-parc-add').onclick = () => { sec.querySelector('#prp-parcelas tbody').insertAdjacentHTML('beforeend', parcelaRowHtml({})); atualizarProposta(sec); };
    sec.querySelector('#prp-gerar-parc').onclick = () => {
      coletarProposta(sec);
      const total = totalProposta(draftProp);
      if (total <= 0) { alert('Adicione itens com valor antes de gerar as parcelas.'); return; }
      const n = Math.max(1, Math.min(36, Math.round(nnum(num(val(sec, 'prp-nparc'))) || 3)));
      const venc = val(sec, 'prp-1venc') || addDays(draftProp.data || hojeISO(), 30);
      const base = Math.floor(total / n * 100) / 100;
      const parcelas = [];
      for (let i = 0; i < n; i++) parcelas.push({ descricao: n === 1 ? 'Pagamento único' : 'Parcela ' + (i + 1) + '/' + n, valor: i === n - 1 ? r2(total - base * (n - 1)) : base, vencimento: addMonths(venc, i) });
      draftProp.parcelas = parcelas;
      recarregar();
    };
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-rm]'); if (!b) return;
      const tr = b.closest('tr'); if (tr) { tr.remove(); atualizarProposta(sec); }
    });
    atualizarProposta(sec);
  }
  function itemRowHtml(it) {
    it = it || {};
    return '<tr><td><input type="text" data-k="descricao" value="' + esc(it.descricao || '') + '" placeholder="Descrição do serviço"></td>' +
      '<td><input type="text" data-k="unidade" value="' + esc(it.unidade || 'un') + '"></td>' +
      '<td><input type="number" step="any" min="0" data-k="quantidade" value="' + esc(it.quantidade == null ? 1 : it.quantidade) + '"></td>' +
      '<td><input type="number" step="any" min="0" data-k="preco_unitario" value="' + esc(it.preco_unitario == null ? '' : it.preco_unitario) + '"></td>' +
      '<td data-k="total" style="text-align:right;white-space:nowrap">—</td>' +
      '<td><div class="row-actions"><button type="button" class="btn-danger" data-rm title="Remover">×</button></div></td></tr>';
  }
  function parcelaRowHtml(p) {
    p = p || {};
    return '<tr><td><input type="text" data-k="descricao" value="' + esc(p.descricao || '') + '" placeholder="Ex.: Parcela 1/3 — entrega do projeto"></td>' +
      '<td><input type="number" step="any" min="0" data-k="valor" value="' + esc(p.valor == null ? '' : p.valor) + '"></td>' +
      '<td><input type="date" data-k="vencimento" value="' + esc(p.vencimento || '') + '"></td>' +
      '<td><div class="row-actions"><button type="button" class="btn-danger" data-rm title="Remover">×</button></div></td></tr>';
  }
  function coletarProposta(sec) {
    if (!draftProp) return;
    const g = id => { const e = sec.querySelector('#' + id); return e ? String(e.value || '').trim() : ''; };
    const itens = [...sec.querySelectorAll('#prp-itens tbody tr')].map(tr => ({ descricao: (tr.querySelector('[data-k=descricao]') || {}).value || '', unidade: (tr.querySelector('[data-k=unidade]') || {}).value || 'un', quantidade: nnum((tr.querySelector('[data-k=quantidade]') || {}).value), preco_unitario: nnum((tr.querySelector('[data-k=preco_unitario]') || {}).value) })).filter(it => it.descricao.trim() || it.preco_unitario > 0);
    const parcelas = [...sec.querySelectorAll('#prp-parcelas tbody tr')].map(tr => ({ descricao: (tr.querySelector('[data-k=descricao]') || {}).value || '', valor: nnum((tr.querySelector('[data-k=valor]') || {}).value), vencimento: (tr.querySelector('[data-k=vencimento]') || {}).value || '' })).filter(p => p.valor > 0 || p.descricao.trim());
    Object.assign(draftProp, {
      titulo: g('f-titulo'), numero: g('f-numero'), status: g('f-status'), cliente_id: g('f-cliente'), obra_id: g('f-obra'),
      data: g('f-data') || '', validade: g('f-validade') || '', descricao: (sec.querySelector('#f-descricao') || {}).value || '', observacoes: (sec.querySelector('#f-obs') || {}).value || '',
      itens, parcelas
    });
  }
  function atualizarProposta(sec) {
    if (!draftProp) return;
    sec.querySelectorAll('#prp-itens tbody tr').forEach(tr => { const q = nnum((tr.querySelector('[data-k=quantidade]') || {}).value), pu = nnum((tr.querySelector('[data-k=preco_unitario]') || {}).value); const cell = tr.querySelector('[data-k=total]'); if (cell) cell.textContent = (q > 0 && pu > 0) ? fmtBRL(q * pu) : '—'; });
    coletarProposta(sec);
    const total = totalProposta(draftProp);
    const somaP = r2((draftProp.parcelas || []).reduce((s, p) => s + nnum(p.valor), 0));
    const set = (id, txt) => { const e = sec.querySelector('#' + id); if (e) e.textContent = txt; };
    set('prp-total', fmtBRL(total)); set('prp-total2', fmtBRL(total)); set('prp-parc-soma', fmtBRL(somaP));
    set('prp-itens-count', (draftProp.itens || []).length + ' item(ns)'); set('prp-parc-count', (draftProp.parcelas || []).length + ' parcela(s)');
    const aviso = sec.querySelector('#prp-parc-aviso');
    if (aviso) aviso.innerHTML = (somaP > 0 && Math.abs(somaP - total) > 0.05) ? '<span style="color:#a15c07;font-weight:600">A soma das parcelas difere do total da proposta em ' + fmtBRL(Math.abs(somaP - total)) + '.</span>' : '';
  }
  async function salvarProposta(sec) {
    coletarProposta(sec);
    if (!draftProp.titulo) { alert('Informe o título da proposta.'); return; }
    const item = { id: draftProp.id, cliente_id: draftProp.cliente_id || '', obra_id: draftProp.obra_id || '', numero: draftProp.numero, titulo: draftProp.titulo, descricao: draftProp.descricao, data: draftProp.data || null, validade: draftProp.validade || null, status: draftProp.status || 'Rascunho', itens: draftProp.itens, parcelas: draftProp.parcelas, observacoes: draftProp.observacoes, convertida: !!draftProp.convertida, convertida_em: draftProp.convertida_em || null };
    const r = await P.salvar('propostas', item);
    draftProp.id = (r.item && r.item.id) || draftProp.id; propostaAtual = draftProp.id;
    toast(r.sincronizado ? 'Proposta salva e sincronizada.' : 'Proposta salva neste navegador.');
    recarregar();
  }
  async function converterProposta(sec) {
    coletarProposta(sec);
    if (!draftProp.titulo) { alert('Informe o título da proposta.'); return; }
    if (draftProp.convertida) { alert('Esta proposta já foi convertida.'); return; }
    const total = totalProposta(draftProp);
    const parcelas = (draftProp.parcelas || []).filter(p => nnum(p.valor) > 0);
    if (!parcelas.length) { alert('Adicione ao menos uma parcela com valor (use “Gerar parcelas iguais” ou “Parcela manual”).'); return; }
    const somaP = r2(parcelas.reduce((s, p) => s + nnum(p.valor), 0));
    if (Math.abs(somaP - total) > 0.05 && !confirm('A soma das parcelas (' + fmtBRL(somaP) + ') difere do total da proposta (' + fmtBRL(total) + '). Continuar mesmo assim?')) return;
    if (!confirm('Aprovar a proposta e converter em obra + recebíveis?\n\nSerão criados ' + parcelas.length + ' lançamento(s) a receber no Financeiro' + (draftProp.obra_id ? ' (vinculados à obra selecionada).' : ' e uma nova obra será cadastrada com o valor de ' + fmtBRL(total) + '.'))) return;
    let obraId = draftProp.obra_id;
    if (!obraId) {
      const o = await P.salvar('obras', { nome: draftProp.titulo, cliente_id: draftProp.cliente_id || '', tipo: 'Outro', status: 'Planejamento', valor_contratado: r2(total), data_inicio: hojeISO(), data_fim: null, responsavel: (CORE.config && CORE.config.engenheiro) || '', art: '', endereco: '', observacoes: 'Obra criada a partir da proposta ' + (draftProp.numero || draftProp.titulo) + '.' });
      obraId = (o.item && o.item.id) || '';
    }
    const agora = new Date().toISOString();
    let i = 0;
    for (const parc of parcelas) {
      i++;
      await P.salvar('honorarios', {
        tipo: 'Honorários', numero: (draftProp.numero || 'PROP') + '-' + i,
        descricao: draftProp.titulo + ' — ' + (parc.descricao || 'Parcela ' + i),
        cliente_id: draftProp.cliente_id || '', obra_id: obraId || '', valor: r2(nnum(parc.valor)),
        data_emissao: draftProp.data || hojeISO(), data_vencimento: parc.vencimento || null,
        status: 'Pendente', forma_pagamento: 'PIX', observacoes: 'Gerado pela proposta ' + (draftProp.numero || draftProp.titulo) + '.', proposta_id: draftProp.id || ''
      });
    }
    draftProp = Object.assign({}, draftProp, { status: 'Aprovada', obra_id: obraId, convertida: true, convertida_em: agora });
    const r = await P.salvar('propostas', { id: draftProp.id, cliente_id: draftProp.cliente_id || '', obra_id: obraId, numero: draftProp.numero, titulo: draftProp.titulo, descricao: draftProp.descricao, data: draftProp.data || null, validade: draftProp.validade || null, status: 'Aprovada', itens: draftProp.itens, parcelas: draftProp.parcelas, observacoes: draftProp.observacoes, convertida: true, convertida_em: agora });
    draftProp.id = (r.item && r.item.id) || draftProp.id; propostaAtual = draftProp.id;
    toast('Proposta convertida: obra e ' + parcelas.length + ' recebível(is) gerados no Financeiro.');
    recarregar();
  }

  // ==========================================================================
  // CATÁLOGO DE SERVIÇOS
  // ==========================================================================
  async function renderServicos(sec) {
    const box = sec.querySelector('#fin-conteudo'); if (!box) return;
    box.innerHTML = '<div class="panel"><div class="empty">Carregando catálogo de serviços…</div></div>';
    const res = await P.listar('servicos');
    if (!document.body.contains(box)) return;
    const lista = (res.lista || []).slice().sort((a, b) => String(a.categoria || '').localeCompare(String(b.categoria || ''), 'pt-BR') || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><strong>Catálogo de serviços</strong><span class="panel-count">' + lista.length + ' serviço(s)</span></div>' +
      (lista.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Serviço</th><th>Categoria</th><th>Unidade</th><th style="text-align:right">Preço unit.</th><th></th></tr></thead><tbody>' + lista.map(s => '<tr><td><div class="row-title">' + esc(s.nome || '—') + '</div>' + (s.descricao ? '<div class="row-sub">' + esc(s.descricao) + '</div>' : '') + '</td><td>' + esc(s.categoria || '—') + '</td><td>' + esc(s.unidade || '—') + '</td><td style="text-align:right;font-weight:600">' + fmtBRL(nnum(s.preco_unitario)) + '</td><td><div class="row-actions"><button type="button" class="sec" data-srv-edit="' + esc(s.id) + '">Editar</button><button type="button" class="btn-danger" data-srv-del="' + esc(s.id) + '">Excluir</button></div></td></tr>').join('') + '</tbody></table></div>' : vazio('Catálogo vazio', 'Cadastre seus serviços (projetos, laudos, vistorias, consultorias, acompanhamento de obra) com preço e unidade para agilizar as propostas.', '')) + '</div>';
    box.querySelectorAll('[data-srv-edit]').forEach(b => b.onclick = () => abrirServicoModal(lista.find(x => x.id === b.dataset.srvEdit)));
    box.querySelectorAll('[data-srv-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este serviço do catálogo?')) return; await P.excluir('servicos', b.dataset.srvDel); toast('Serviço excluído.'); renderServicos(sec); });
  }
  function abrirServicoModal(s) {
    s = s || {};
    abrirModal({
      kicker: 'Catálogo de serviços', titulo: s.id ? 'Editar serviço' : 'Novo serviço', salvar: s.id ? 'Salvar alterações' : 'Adicionar serviço',
      corpo: inp('Nome do serviço *', 'f-nome', s.nome, null, 'full') +
        sel('Categoria', 'f-cat', s.categoria || 'Projeto', TIPOS_SRV) + sel('Unidade', 'f-un', s.unidade || 'un', UNIDADES_SRV) +
        inp('Preço unitário (R$) *', 'f-preco', s.preco_unitario != null ? s.preco_unitario : '', { type: 'number', extra: 'step="any" min="0"' }) +
        ta('Descrição / escopo padrão', 'f-desc', s.descricao, 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome do serviço.');
        const preco = num(val(m, 'f-preco')); if (preco == null || preco < 0) throw new Error('Informe o preço unitário.');
        const r = await P.salvar('servicos', { id: s.id, nome, categoria: val(m, 'f-cat'), unidade: val(m, 'f-un'), preco_unitario: preco, descricao: val(m, 'f-desc') });
        toast(r.sincronizado ? 'Serviço salvo e sincronizado.' : 'Serviço salvo neste navegador.');
        const sec = document.querySelector('.view[data-view="financeiro"]'); if (sec) renderServicos(sec);
      }
    });
  }

  // ==========================================================================
  // DOCUMENTOS (recibo, relação, proposta)
  // ==========================================================================
  const linhaInfo = (k, v) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v == null || v === '' ? '—' : v) + '</td></tr>';
  const valorExtenso = v => {
    try {
      const n = Math.round(Number(v) || 0);
      const un = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
      const dz = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
      const cen = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
      const ate999 = x => { if (x === 0) return ''; if (x === 100) return 'cem'; if (x < 20) return un[x]; if (x < 100) return dz[Math.floor(x / 10)] + (x % 10 ? ' e ' + un[x % 10] : ''); const c = Math.floor(x / 100), r = x % 100; return cen[c] + (r ? ' e ' + ate999(r) : ''); };
      const mil = x => { const m = Math.floor(x / 1000), r = x % 1000; let s = ''; if (m === 1) s = 'mil'; else if (m > 1) s = ate999(m) + ' mil'; if (r) s += (s ? ' e ' : '') + ate999(r); return s; };
      let txt = '';
      if (n >= 1000000) { txt = mil(Math.floor(n / 1000000)) + ' milhão(ões)'; const r = n % 1000000; if (r) txt += ' e ' + (r >= 1000 ? mil(r) : ate999(r)); }
      else if (n >= 1000) txt = mil(n);
      else txt = ate999(n);
      return '( ' + txt + ' reais )';
    } catch (e) { return ''; }
  };
  function reciboHtml(h, clientes, obras) {
    const c = (clientes || []).find(x => x.id === h.cliente_id) || {};
    const o = (obras || []).find(x => x.id === h.obra_id) || {};
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const num = h.numero || String(h.id || '').slice(-6).toUpperCase();
    return '<h1>RECIBO DE HONORÁRIOS</h1><p class="op-meta">' + esc(marca) + ' · recibo nº ' + esc(num) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>' +
      '<p style="font-size:11pt;line-height:1.7">Recebi de <b>' + esc(c.nome || '—') + '</b>' + (c.documento ? ', CPF/CNPJ ' + esc(c.documento) : '') + ', a importância de <b>' + fmtBRL(nnum(h.valor)) + '</b> ' + esc(valorExtenso(h.valor)) + ', referente a <b>' + esc(h.descricao || h.tipo || 'serviços de engenharia') + '</b>' + (o.nome ? ', obra ' + esc(o.nome) : '') + ', pago em ' + esc(dataBR(h.data_pagamento || hojeISO())) + (h.forma_pagamento ? ' via ' + esc(h.forma_pagamento) : '') + '.</p>' +
      '<table><tbody>' + linhaInfo('Cliente', c.nome) + linhaInfo('Documento', c.documento) + linhaInfo('Referente a', h.descricao) + linhaInfo('Tipo / número', [h.tipo, h.numero].filter(Boolean).join(' · ')) + linhaInfo('Valor', fmtBRL(nnum(h.valor))) + linhaInfo('Forma de pagamento', h.forma_pagamento) + linhaInfo('Data do pagamento', dataBR(h.data_pagamento || hojeISO())) + '</tbody></table>' +
      '<p class="op-meta">Para clareza, firmo o presente recibo.</p>' +
      '<table><tbody><tr><td style="width:50%;padding-top:40px">______________________________________<br><b>' + esc((CORE.config && CORE.config.engenheiro) || marca) + '</b><br>' + esc((CORE.config && CORE.config.registro) || 'Responsável técnico') + '</td><td style="padding-top:40px">______________________________________<br><b>Cliente</b><br>' + esc(c.nome || '') + '</td></tr></tbody></table>' +
      '<p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '.</p>';
  }
  function propostaHtml(p, clientes, obras) {
    const c = (clientes || []).find(x => x.id === p.cliente_id) || {};
    const o = (obras || []).find(x => x.id === p.obra_id) || {};
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const total = totalProposta(p);
    let sec = 0; const H = t => '<h2>' + (++sec) + '. ' + t + '</h2>';
    let h = '<h1>' + (p.convertida ? 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS' : 'PROPOSTA COMERCIAL') + '</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(p.titulo || '') + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += H('Identificação') + '<table><tbody>' + linhaInfo('Proposta / contrato', [p.numero, p.titulo].filter(Boolean).join(' — ')) + linhaInfo('Cliente / contratante', c.nome) + linhaInfo('Documento do cliente', c.documento) + linhaInfo('Obra vinculada', o.nome) + linhaInfo('Data', dataBR(p.data)) + linhaInfo('Validade da proposta', dataBR(p.validade)) + linhaInfo('Status', statusProposta(p).t) + '</tbody></table>';
    if (p.descricao) h += H('Escopo dos serviços') + '<p style="white-space:pre-wrap">' + esc(p.descricao) + '</p>';
    h += H('Itens e valores') + ((p.itens || []).length ? '<table><thead><tr><th>#</th><th>Descrição</th><th>Un.</th><th>Qtd</th><th>Preço unit.</th><th>Total</th></tr></thead><tbody>' + p.itens.map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it.descricao || '') + '</td><td>' + esc(it.unidade || '') + '</td><td>' + fmtNum(nnum(it.quantidade), 2) + '</td><td>' + fmtBRL(nnum(it.preco_unitario)) + '</td><td>' + fmtBRL(nnum(it.quantidade) * nnum(it.preco_unitario)) + '</td></tr>').join('') + '<tr><td colspan="5"><b>Total da proposta</b></td><td><b>' + fmtBRL(total) + '</b></td></tr></tbody></table>' : '<p>Nenhum item informado.</p>');
    if ((p.parcelas || []).length) h += H('Condições de pagamento') + '<table><thead><tr><th>#</th><th>Parcela / etapa</th><th>Vencimento</th><th>Valor</th></tr></thead><tbody>' + p.parcelas.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(x.descricao || '') + '</td><td>' + esc(dataBR(x.vencimento)) + '</td><td>' + fmtBRL(nnum(x.valor)) + '</td></tr>').join('') + '<tr><td colspan="3"><b>Total parcelado</b></td><td><b>' + fmtBRL((p.parcelas || []).reduce((s, x) => s + nnum(x.valor), 0)) + '</b></td></tr></tbody></table>';
    if (p.observacoes) h += H('Observações e condições gerais') + '<p style="white-space:pre-wrap">' + esc(p.observacoes) + '</p>';
    h += H('Assinaturas') + '<table><tbody><tr><td style="width:50%;padding-top:36px">______________________________________<br><b>' + esc((CORE.config && CORE.config.engenheiro) || marca) + '</b><br>Responsável técnico</td><td style="padding-top:36px">______________________________________<br><b>Cliente / contratante</b><br>' + esc(c.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '.</p>';
    return h;
  }
  function relacaoHonHtml(lista, clientes, obras) {
    const t = calcHonorarios(lista);
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const nomeCli = id => (clientes.find(c => c.id === id) || {}).nome || '';
    const nomeObra = id => (obras.find(o => o.id === id) || {}).nome || '';
    let h = '<h1>RELAÇÃO FINANCEIRA — HONORÁRIOS E CONTRATOS</h1><p class="op-meta">' + esc(marca) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += '<table><tbody>' + linhaInfo('Total emitido', fmtBRL(t.emitido)) + linhaInfo('Recebido', fmtBRL(t.recebido)) + linhaInfo('A receber', fmtBRL(t.aReceber)) + linhaInfo('Vencido', fmtBRL(t.vencido)) + '</tbody></table>';
    h += '<table><thead><tr><th>Emissão</th><th>Tipo / nº</th><th>Descrição</th><th>Cliente / obra</th><th>Vencimento</th><th>Valor</th><th>Status</th></tr></thead><tbody>' + lista.slice().sort((a, b) => String(a.data_emissao || '').localeCompare(String(b.data_emissao || ''))).map(x => { const st = statusHon(x); return '<tr><td>' + esc(dataBR(x.data_emissao)) + '</td><td>' + esc([x.tipo, x.numero].filter(Boolean).join(' nº ')) + '</td><td>' + esc(x.descricao || '') + '</td><td>' + esc([nomeCli(x.cliente_id), nomeObra(x.obra_id)].filter(Boolean).join(' · ')) + '</td><td>' + esc(dataBR(x.data_vencimento)) + '</td><td>' + fmtBRL(nnum(x.valor)) + '</td><td>' + esc(st.t) + '</td></tr>'; }).join('') + '</tbody></table>';
    return h;
  }
  function relacaoHonXlsHtml(lista, clientes, obras) {
    const t = calcHonorarios(lista);
    const nomeCli = id => (clientes.find(c => c.id === id) || {}).nome || '';
    const nomeObra = id => (obras.find(o => o.id === id) || {}).nome || '';
    let h = '<p class="tit">FINANCEIRO — HONORÁRIOS E CONTRATOS</p><p class="sub">Emitido ' + fmtNum(t.emitido, 2) + ' · Recebido ' + fmtNum(t.recebido, 2) + ' · A receber ' + fmtNum(t.aReceber, 2) + ' · Vencido ' + fmtNum(t.vencido, 2) + '</p>';
    h += '<table><thead><tr><th>Emissão</th><th>Tipo</th><th>Número</th><th>Descrição</th><th>Cliente</th><th>Obra</th><th>Vencimento</th><th>Valor</th><th>Status</th></tr></thead><tbody>' + lista.map(x => '<tr><td>' + esc(dataBR(x.data_emissao)) + '</td><td>' + esc(x.tipo || '') + '</td><td>' + esc(x.numero || '') + '</td><td>' + esc(x.descricao || '') + '</td><td>' + esc(nomeCli(x.cliente_id)) + '</td><td>' + esc(nomeObra(x.obra_id)) + '</td><td>' + esc(dataBR(x.data_vencimento)) + '</td><td>' + fmtNum(nnum(x.valor), 2) + '</td><td>' + esc(statusHon(x).t) + '</td></tr>').join('') + '</tbody></table>';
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

  window.EscritorioModulo = { calcHonorarios, statusHon, reciboHtml, relacaoHonHtml, propostaHtml, totalProposta };
  P.registerView('financeiro', renderFinanceiro);
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('.module-link[data-view="financeiro"]'); if (a) { propostaAtual = null; draftProp = null; } }, true);
})();
