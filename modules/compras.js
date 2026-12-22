/* ==========================================================================
   Compras, cotações (mapa comparativo), estoque e importação de NF-e (XML)
   - Compras com cotações de fornecedores (mapa comparativo, melhor preço)
   - Aprovação e recebimento: gera despesa a pagar no Financeiro da obra e
     atualiza o estoque quando o material é estocado
   - Estoque simples por obra com mínimo e movimentações (entrada/saída)
   - Importação de NF-e (XML): extrai emitente, número, total e itens;
     registra a compra como recebida, lança a despesa e dá entrada no estoque
   Entidades: compras, estoque. Depende de core/plataforma.js,
   modules/plataforma.js, modules/obras.js (ObrasUI) e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum, num } = UI;
  const { nnum, hojeISO } = OU;

  const CATEGORIAS = ['Material', 'Mão de obra', 'Equipamento', 'Serviços terceirizados', 'Taxas e licenças', 'Administração', 'Outros'];
  const STATUS_COMPRA = ['Cotação', 'Aprovada', 'Recebida', 'Cancelada'];
  const UNIDADES = ['un', 'm²', 'm³', 'm', 'kg', 't', 'saco', 'barra', 'peça', 'vb', 'l'];
  let compraSel = null;

  (function css() {
    if (document.getElementById('cmp-css')) return;
    const s = document.createElement('style'); s.id = 'cmp-css';
    s.textContent = '.eng .cmp-tabela th,.eng .cmp-tabela td{padding:8px;font-size:11.5px}' +
      '.eng .cmp-tabela input[type=text],.eng .cmp-tabela input[type=number],.eng .cmp-tabela input[type=date],.eng .cmp-tabela select{height:30px;font-size:11.5px;padding:3px 6px;width:100%;min-width:70px}' +
      '.eng .cmp-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .cmp-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .cmp-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .cmp-melhor td{background:#f3f8f4}' +
      '.eng .cmp-chip{display:inline-block;font-size:9.5px;font-weight:700;border-radius:6px;padding:2px 7px;white-space:nowrap;background:#f2f2f2;border:1px solid #ddd;color:#333}' +
      '.eng .cmp-chip.ok{background:#eaf2ec;color:#23543d;border-color:#c9dfd1}' +
      '.eng .cmp-chip.fora{background:#fdf6e7;color:#8a4f06;border-color:#f1dcae}' +
      '.eng .status-badge.danger{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}';
    document.head.appendChild(s);
  })();

  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const numXml = s => { let t = String(s == null ? '' : s).trim(); if (!t) return 0; if (t.includes(',') && !t.includes('.')) t = t.replace(',', '.'); else if (t.includes('.') && t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const n = Number(t); return isFinite(n) ? n : 0; };
  const statusCompra = c => {
    if (c.status === 'Recebida') return { t: 'Recebida', cls: 'final' };
    if (c.status === 'Aprovada') return { t: 'Aprovada', cls: 'final' };
    if (c.status === 'Cancelada') return { t: 'Cancelada', cls: 'cancel' };
    return { t: 'Em cotação', cls: 'draft' };
  };
  const melhorFornecedor = c => {
    const fs = (c.fornecedores || []).filter(f => nnum(f.preco_unitario) > 0);
    if (!fs.length) return null;
    return fs.slice().sort((a, b) => nnum(a.preco_unitario) - nnum(b.preco_unitario))[0];
  };
  const recarregar = () => { try { if (window.PlataformaViews && window.PlataformaViews.obras) window.PlataformaViews.obras(); } catch (e) { /* ignora */ } };

  function renderAba(box, ctx) {
    if (!box) return;
    const compras = (ctx.compras || []).slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    const estoque = (ctx.estoque || []).slice().sort((a, b) => String(a.descricao || '').localeCompare(String(b.descricao || ''), 'pt-BR'));
    const selCompra = compraSel ? compras.find(c => c.id === compraSel) : null;
    const emAberto = compras.filter(c => c.status === 'Cotação' || c.status === 'Aprovada').length;
    const abaixoMin = estoque.filter(e => nnum(e.minimo) > 0 && nnum(e.quantidade) < nnum(e.minimo)).length;

    let html = '<div class="stats">' +
      '<div class="stat"><div class="stat-label">Compras em aberto</div><div class="stat-value">' + emAberto + '</div><div class="stat-note">' + compras.length + ' compra(s) no total</div></div>' +
      '<div class="stat"><div class="stat-label">Itens em estoque</div><div class="stat-value">' + estoque.length + '</div><div class="stat-note">' + (abaixoMin ? abaixoMin + ' abaixo do mínimo' : 'nenhum abaixo do mínimo') + '</div></div>' +
      '<div class="stat"><div class="stat-label">Valor aprovado</div><div class="stat-value" style="font-size:19px">' + fmtBRL(compras.filter(c => c.status === 'Aprovada' || c.status === 'Recebida').reduce((s, c) => s + nnum(c.valor_aprovado), 0)) + '</div><div class="stat-note">compras aprovadas/recebidas</div></div>' +
      '<div class="stat"><div class="stat-label">Fornecedores</div><div class="stat-value">' + new Set(compras.flatMap(c => (c.fornecedores || []).map(f => f.nome).filter(Boolean))).size + '</div><div class="stat-note">cotações registradas</div></div>' +
      '</div>';

    // compras
    html += '<div class="panel"><div class="panel-toolbar"><strong>Compras e cotações</strong><span class="panel-count">' + compras.length + ' compra(s)</span><button type="button" id="cmp-nova" style="margin-left:10px">+ Nova compra</button><button type="button" class="sec" id="cmp-nfe" style="margin-left:6px">Importar NF-e (XML)</button><input type="file" id="cmp-nfe-arq" accept=".xml,text/xml,application/xml" style="display:none"></div>';
    if (!compras.length) html += vazio('Nenhuma compra registrada', 'Cadastre compras com cotações de fornecedores (mapa comparativo), aprove a melhor proposta, registre o recebimento (gera despesa no Financeiro e entrada no estoque) ou importe uma NF-e em XML.', '<button type="button" id="cmp-nova2">+ Nova compra</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Compra</th><th>Data</th><th style="text-align:right">Qtd × unit.</th><th>Cotações</th><th style="text-align:right">Melhor / escolhido</th><th>Status</th><th></th></tr></thead><tbody>' + compras.map(c => {
      const st = statusCompra(c); const fs = (c.fornecedores || []).filter(f => nnum(f.preco_unitario) > 0);
      const melhor = melhorFornecedor(c);
      const escNome = c.fornecedor_escolhido || (melhor && melhor.nome) || '';
      const escVal = c.valor_aprovado != null && c.valor_aprovado !== '' ? nnum(c.valor_aprovado) : (melhor ? nnum(c.quantidade) * nnum(melhor.preco_unitario) : 0);
      return '<tr><td><div class="row-title">' + esc(c.descricao || '—') + '</div><div class="row-sub">' + esc([c.categoria, c.estoque === false ? 'sem estoque' : 'para estoque', (c.itens || []).length ? (c.itens || []).length + ' item(ns) NF-e' : ''].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(dataBR(c.data)) + '</td><td style="text-align:right">' + fmtNum(nnum(c.quantidade), 2) + ' ' + esc(c.unidade || '') + '</td><td>' + (fs.length ? fs.length + ' fornecedor(es)' : '—') + '</td><td style="text-align:right">' + (escVal > 0 ? '<b>' + fmtBRL(escVal) + '</b>' + (escNome ? '<div class="row-sub">' + esc(escNome) + '</div>' : '') : '—') + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions"><button type="button" class="sec" data-cmp-sel="' + esc(c.id) + '">Cotações</button><button type="button" class="sec" data-cmp-edit="' + esc(c.id) + '">Editar</button><button type="button" class="btn-danger" data-cmp-del="' + esc(c.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';

    // mapa comparativo da compra selecionada
    if (selCompra) {
      const fs = (selCompra.fornecedores || []).filter(f => String(f.nome || '').trim() || nnum(f.preco_unitario) > 0);
      const melhor = melhorFornecedor(selCompra);
      const qtd = nnum(selCompra.quantidade) || 1;
      html += '<div style="padding:14px 16px;border-top:1px solid var(--line);background:#fcfbf8"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px"><strong>Mapa comparativo — ' + esc(selCompra.descricao || '') + '</strong><span class="panel-count" style="margin-left:0">' + fmtNum(qtd, 2) + ' ' + esc(selCompra.unidade || '') + '</span><button type="button" class="sec" id="cmp-fechar-mapa" style="margin-left:auto;height:28px;font-size:10.5px;padding:0 9px">Fechar mapa</button></div>';
      if (!fs.length) html += '<p class="ajuda" style="margin:0">Nenhuma cotação cadastrada. Edite a compra e adicione fornecedores com preço unitário e prazo.</p>';
      else {
        const ordenados = fs.slice().sort((a, b) => nnum(a.preco_unitario) - nnum(b.preco_unitario));
        html += '<div class="table-wrap" style="border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#fff"><table class="data-table cmp-tabela"><thead><tr><th>Fornecedor</th><th style="text-align:right">Preço unit.</th><th style="text-align:right">Total (' + fmtNum(qtd, 2) + ' ' + esc(selCompra.unidade || '') + ')</th><th>Prazo</th><th>Observação</th><th></th></tr></thead><tbody>' + ordenados.map(f => {
          const tot = qtd * nnum(f.preco_unitario);
          const melhorRow = melhor && f === melhor;
          const escolhido = selCompra.fornecedor_escolhido && selCompra.fornecedor_escolhido === f.nome;
          return '<tr class="' + (melhorRow ? 'cmp-melhor' : '') + '"><td><b>' + esc(f.nome || '—') + '</b>' + (escolhido ? ' <span class="cmp-chip ok">escolhido</span>' : '') + (melhorRow && !escolhido ? ' <span class="cmp-chip ok">melhor preço</span>' : '') + '</td><td style="text-align:right">' + fmtBRL(nnum(f.preco_unitario)) + '</td><td style="text-align:right"><b>' + fmtBRL(tot) + '</b></td><td>' + esc(f.prazo || '—') + '</td><td>' + esc(f.observacao || '—') + '</td><td><div class="row-actions">' + (selCompra.status !== 'Recebida' && selCompra.status !== 'Cancelada' && !escolhido ? '<button type="button" class="sec" data-cmp-escolher="' + esc(f.nome || '') + '">Escolher</button>' : '') + '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
        html += '<div class="cmp-acoes" style="border-top:1px solid var(--line);background:transparent;padding:10px 0 0">' + (selCompra.status !== 'Recebida' && selCompra.status !== 'Cancelada' ? '<button type="button" id="cmp-aprovar">Aprovar compra</button><button type="button" class="sec" id="cmp-receber">Registrar recebimento (despesa + estoque)</button>' : '') + (selCompra.status === 'Recebida' ? '<span class="ajuda">Compra recebida: despesa lançada no Financeiro' + (selCompra.estoque === false ? '.' : ' e material incorporado ao estoque.') + '</span>' : '') + '</div>';
      }
      html += '</div>';
    }
    html += '</div>';

    // estoque
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Estoque da obra</strong><span class="panel-count">' + estoque.length + ' item(ns)' + (abaixoMin ? ' · ' + abaixoMin + ' abaixo do mínimo' : '') + '</span><button type="button" id="est-novo" style="margin-left:10px">+ Novo item</button></div>';
    if (!estoque.length) html += vazio('Estoque vazio', 'Cadastre materiais estocados ou dê entrada automática importando uma NF-e (XML) ou registrando o recebimento de uma compra.', '<button type="button" id="est-novo2">+ Novo item</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Material</th><th>Local</th><th style="text-align:right">Quantidade</th><th style="text-align:right">Mínimo</th><th>Situação</th><th></th></tr></thead><tbody>' + estoque.map(e => {
      const abaixo = nnum(e.minimo) > 0 && nnum(e.quantidade) < nnum(e.minimo);
      return '<tr><td><div class="row-title">' + esc(e.descricao || '—') + '</div>' + (e.observacoes ? '<div class="row-sub">' + esc(e.observacoes) + '</div>' : '') + '</td><td>' + esc(e.local || '—') + '</td><td style="text-align:right"><b>' + fmtNum(nnum(e.quantidade), 2) + '</b> ' + esc(e.unidade || '') + '</td><td style="text-align:right">' + (nnum(e.minimo) > 0 ? fmtNum(nnum(e.minimo), 2) : '—') + '</td><td><span class="cmp-chip ' + (abaixo ? 'fora' : 'ok') + '">' + (abaixo ? 'Abaixo do mínimo' : 'OK') + '</span></td><td><div class="row-actions"><button type="button" class="sec" data-est-mov="' + esc(e.id) + '">Movimentar</button><button type="button" class="sec" data-est-edit="' + esc(e.id) + '">Editar</button><button type="button" class="btn-danger" data-est-del="' + esc(e.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';
    html += '</div>';

    box.innerHTML = html;

    // handlers
    box.querySelectorAll('#cmp-nova, #cmp-nova2').forEach(b => b.onclick = () => abrirCompraModal(ctx, null));
    box.querySelectorAll('[data-cmp-sel]').forEach(b => b.onclick = () => { compraSel = b.dataset.cmpSel; recarregar(); });
    const fecharMapa = box.querySelector('#cmp-fechar-mapa'); if (fecharMapa) fecharMapa.onclick = () => { compraSel = null; recarregar(); };
    box.querySelectorAll('[data-cmp-edit]').forEach(b => b.onclick = () => abrirCompraModal(ctx, compras.find(c => c.id === b.dataset.cmpEdit)));
    box.querySelectorAll('[data-cmp-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta compra?')) return; await P.excluir('compras', b.dataset.cmpDel); toast('Compra excluída.'); if (compraSel === b.dataset.cmpDel) compraSel = null; recarregar(); });
    box.querySelectorAll('[data-cmp-escolher]').forEach(b => b.onclick = async () => {
      if (!selCompra) return;
      const nome = b.dataset.cmpEscolher; const f = (selCompra.fornecedores || []).find(x => x.nome === nome); if (!f) return;
      const valor = r2(nnum(selCompra.quantidade) * nnum(f.preco_unitario));
      await P.salvar('compras', Object.assign({}, selCompra, { fornecedor_escolhido: nome, valor_aprovado: valor }));
      toast('Fornecedor escolhido: ' + nome + '.'); recarregar();
    });
    const btnAprovar = box.querySelector('#cmp-aprovar');
    if (btnAprovar) btnAprovar.onclick = async () => {
      if (!selCompra) return;
      const f = (selCompra.fornecedores || []).find(x => x.nome === selCompra.fornecedor_escolhido) || melhorFornecedor(selCompra);
      if (!f) { alert('Cadastre ao menos uma cotação com preço para aprovar a compra.'); return; }
      const valor = r2(nnum(selCompra.quantidade) * nnum(f.preco_unitario));
      await P.salvar('compras', Object.assign({}, selCompra, { status: 'Aprovada', fornecedor_escolhido: f.nome, valor_aprovado: valor }));
      toast('Compra aprovada: ' + f.nome + ' — ' + fmtBRL(valor) + '.'); recarregar();
    };
    const btnReceber = box.querySelector('#cmp-receber');
    if (btnReceber) btnReceber.onclick = () => receberCompra(ctx, selCompra);
    const nfeBtn = box.querySelector('#cmp-nfe'), nfeArq = box.querySelector('#cmp-nfe-arq');
    if (nfeBtn && nfeArq) {
      nfeBtn.onclick = () => nfeArq.click();
      nfeArq.addEventListener('change', () => { const f = nfeArq.files && nfeArq.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { nfeArq.value = ''; importarNfe(ctx, String(fr.result || '')); }; fr.readAsText(f, 'utf-8'); });
    }
    box.querySelectorAll('#est-novo, #est-novo2').forEach(b => b.onclick = () => abrirEstoqueModal(ctx, null));
    box.querySelectorAll('[data-est-edit]').forEach(b => b.onclick = () => abrirEstoqueModal(ctx, estoque.find(e => e.id === b.dataset.estEdit)));
    box.querySelectorAll('[data-est-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este item do estoque?')) return; await P.excluir('estoque', b.dataset.estDel); toast('Item excluído.'); recarregar(); });
    box.querySelectorAll('[data-est-mov]').forEach(b => b.onclick = () => abrirMovModal(ctx, estoque.find(e => e.id === b.dataset.estMov)));
  }

  function abrirCompraModal(ctx, c) {
    c = c || {};
    const forn = Array.isArray(c.fornecedores) ? c.fornecedores.slice() : [];
    const fornRow = (f) => { f = f || {}; return '<tr><td><input type="text" data-k="nome" value="' + esc(f.nome || '') + '" placeholder="Fornecedor"></td><td><input type="number" step="any" min="0" data-k="preco" value="' + esc(f.preco_unitario == null ? '' : f.preco_unitario) + '"></td><td><input type="text" data-k="prazo" value="' + esc(f.prazo || '') + '" placeholder="Ex.: 5 dias / à vista"></td><td><input type="text" data-k="obs" value="' + esc(f.observacao || '') + '"></td><td><div class="row-actions"><button type="button" class="btn-danger" data-rm title="Remover">×</button></div></td></tr>'; };
    abrirModal({
      kicker: 'Compras', titulo: c.id ? 'Editar compra' : 'Nova compra', salvar: c.id ? 'Salvar alterações' : 'Cadastrar compra',
      corpo: inp('Descrição / material *', 'f-desc', c.descricao, null, 'full') +
        sel('Categoria', 'f-cat', c.categoria || 'Material', CATEGORIAS) + sel('Unidade', 'f-un', c.unidade || 'un', UNIDADES) +
        inp('Quantidade *', 'f-qtd', c.quantidade != null ? c.quantidade : 1, { type: 'number', extra: 'step="any" min="0"' }) +
        inp('Data', 'f-data', c.data || hojeISO(), { type: 'date' }) +
        sel('Controlar estoque', 'f-estoque', c.estoque === false ? 'Não' : 'Sim', ['Sim', 'Não']) +
        sel('Status', 'f-status', c.status || 'Cotação', STATUS_COMPRA) +
        '<div class="full"><label style="display:block;font-size:10.5px;font-weight:600;color:var(--ink-2);margin-bottom:4px">Cotações de fornecedores (mapa comparativo)</label><div class="table-wrap" style="border:1px solid var(--line);border-radius:8px"><table class="data-table cmp-tabela" id="cmp-forn"><thead><tr><th>Fornecedor</th><th style="width:110px">Preço unit. (R$)</th><th style="width:120px">Prazo</th><th>Observação</th><th></th></tr></thead><tbody>' + forn.map(fornRow).join('') + '</tbody></table></div><div style="margin-top:6px"><button type="button" class="sec" id="cmp-forn-add">+ Fornecedor</button></div></div>' +
        ta('Observações', 'f-obs', c.observacoes, 'full'),
      depois: m => {
        const tb = m.querySelector('#cmp-forn tbody');
        m.querySelector('#cmp-forn-add').onclick = () => { tb.insertAdjacentHTML('beforeend', fornRow({})); };
        m.querySelector('#cmp-forn').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; const tr = b.closest('tr'); if (tr) tr.remove(); });
      },
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe a descrição da compra.');
        const qtd = num(val(m, 'f-qtd')); if (qtd == null || qtd <= 0) throw new Error('Informe a quantidade.');
        const fornecedores = [...m.querySelectorAll('#cmp-forn tbody tr')].map(tr => ({ nome: ((tr.querySelector('[data-k=nome]') || {}).value || '').trim(), preco_unitario: nnum((tr.querySelector('[data-k=preco]') || {}).value), prazo: ((tr.querySelector('[data-k=prazo]') || {}).value || '').trim(), observacao: ((tr.querySelector('[data-k=obs]') || {}).value || '').trim() })).filter(f => f.nome || f.preco_unitario > 0);
        const status = val(m, 'f-status');
        const escolhido = c.fornecedor_escolhido && fornecedores.some(f => f.nome === c.fornecedor_escolhido) ? c.fornecedor_escolhido : '';
        const fEsc = fornecedores.find(f => f.nome === escolhido);
        const valorAprovado = fEsc ? r2(qtd * nnum(fEsc.preco_unitario)) : (c.valor_aprovado != null && c.valor_aprovado !== '' ? nnum(c.valor_aprovado) : null);
        const r = await P.salvar('compras', { id: c.id, obra_id: ctx.obra.id, descricao: desc, categoria: val(m, 'f-cat'), unidade: val(m, 'f-un'), quantidade: qtd, estoque: val(m, 'f-estoque') !== 'Não', data: val(m, 'f-data') || hojeISO(), status, fornecedores, fornecedor_escolhido: escolhido, valor_aprovado: valorAprovado, itens: Array.isArray(c.itens) ? c.itens : [], observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Compra salva e sincronizada.' : 'Compra salva neste navegador.');
        compraSel = (r.item && r.item.id) || compraSel;
        recarregar();
      }
    });
  }

  async function receberCompra(ctx, c) {
    if (!c || c.status === 'Recebida') return;
    const f = (c.fornecedores || []).find(x => x.nome === c.fornecedor_escolhido) || melhorFornecedor(c);
    if (!f) { alert('Escolha um fornecedor (ou cadastre uma cotação com preço) antes de registrar o recebimento.'); return; }
    const valor = r2(nnum(c.quantidade) * nnum(f.preco_unitario));
    if (!confirm('Registrar o recebimento de "' + (c.descricao || '') + '"?\n\nFornecedor: ' + f.nome + '\nValor: ' + fmtBRL(valor) + '\nSerá criada uma despesa a pagar no Financeiro' + (c.estoque === false ? '.' : ' e o material será incorporado ao estoque.'))) return;
    const hoje = hojeISO();
    await P.salvar('lancamentos', { obra_id: ctx.obra.id, tipo: 'Despesa', categoria: c.categoria || 'Material', descricao: 'Compra: ' + (c.descricao || '') + ' — ' + f.nome, data: hoje, valor, status: 'Pendente', forma_pagamento: 'PIX', fornecedor: f.nome, documento: '', observacoes: 'Gerado pelo recebimento da compra.', origem: 'compra', compra_id: c.id });
    if (c.estoque !== false) await entradaEstoque(ctx, c.descricao, c.unidade || 'un', nnum(c.quantidade), c.id);
    await P.salvar('compras', Object.assign({}, c, { status: 'Recebida', fornecedor_escolhido: f.nome, valor_aprovado: valor }));
    toast('Recebimento registrado: despesa criada e estoque atualizado.');
    recarregar();
  }

  async function entradaEstoque(ctx, descricao, unidade, quantidade, origemId) {
    const res = await P.listar('estoque');
    const atual = (res.lista || []).find(e => e.obra_id === ctx.obra.id && String(e.descricao || '').trim().toLowerCase() === String(descricao || '').trim().toLowerCase() && String(e.unidade || '') === String(unidade || ''));
    if (atual) await P.salvar('estoque', Object.assign({}, atual, { quantidade: r2(nnum(atual.quantidade) + nnum(quantidade)) }));
    else await P.salvar('estoque', { obra_id: ctx.obra.id, descricao, unidade, quantidade: r2(nnum(quantidade)), minimo: 0, local: '', observacoes: origemId ? 'Entrada automática (compra/NF-e).' : '' });
  }

  // ---------- NF-e (XML) ----------
  function parseNfeXml(texto) {
    const doc = new DOMParser().parseFromString(String(texto || ''), 'application/xml');
    if (!doc || doc.getElementsByTagName('parsererror').length) throw new Error('Arquivo XML inválido.');
    const all = tag => [...doc.getElementsByTagName('*')].filter(e => e.localName === tag);
    const first = tag => { const a = all(tag); return a.length ? String(a[0].textContent || '').trim() : ''; };
    const getIn = (el, tag) => { const e = [...el.getElementsByTagName('*')].find(x => x.localName === tag); return e ? String(e.textContent || '').trim() : ''; };
    const emit = all('emit')[0];
    const emitente = emit ? (getIn(emit, 'xNome') || 'Fornecedor') : 'Fornecedor';
    const nNF = first('nNF'), dhEmi = first('dhEmi') || first('dEmi'), vNF = numXml(first('vNF'));
    const inf = all('infNFe')[0]; const chave = inf ? String(inf.getAttribute('Id') || '').replace(/^NFe/i, '') : '';
    const itens = all('det').map(det => {
      const qtd = numXml(getIn(det, 'qCom')), vUn = numXml(getIn(det, 'vUnCom')), vProd = numXml(getIn(det, 'vProd'));
      return { codigo: getIn(det, 'cProd'), descricao: getIn(det, 'xProd') || 'Item', unidade: getIn(det, 'uCom') || 'un', quantidade: qtd || 1, valor_unitario: vUn || (qtd ? vProd / qtd : vProd), total: vProd || (qtd * vUn) };
    });
    if (!itens.length && !vNF) throw new Error('Nenhum item ou valor encontrado no XML da NF-e.');
    return { emitente, numero: nNF || '—', data: dhEmi ? dhEmi.slice(0, 10) : hojeISO(), total: vNF || r2(itens.reduce((s, i) => s + i.total, 0)), chave, itens };
  }

  async function importarNfe(ctx, texto) {
    let nfe;
    try { nfe = parseNfeXml(texto); } catch (e) { alert('Não foi possível ler a NF-e: ' + e.message); return; }
    const resumo = 'NF-e nº ' + nfe.numero + ' — ' + nfe.emitente + '\nData: ' + dataBR(nfe.data) + '\nTotal: ' + fmtBRL(nfe.total) + '\nItens: ' + nfe.itens.length + '\n\nImportar como compra recebida, lançar a despesa a pagar no Financeiro e dar entrada no estoque?';
    if (!confirm(resumo)) return;
    const desc = 'NF-e nº ' + nfe.numero + ' — ' + nfe.emitente;
    const compra = await P.salvar('compras', {
      obra_id: ctx.obra.id, descricao: desc, categoria: 'Material', unidade: 'vb', quantidade: 1, estoque: true, data: nfe.data, status: 'Recebida',
      fornecedores: [{ nome: nfe.emitente, preco_unitario: nfe.total, prazo: 'NF-e', observacao: nfe.chave ? 'Chave ' + nfe.chave.slice(0, 12) + '…' : '' }],
      fornecedor_escolhido: nfe.emitente, valor_aprovado: r2(nfe.total), itens: nfe.itens, observacoes: 'Importada de XML' + (nfe.chave ? ' — chave ' + nfe.chave : '')
    });
    await P.salvar('lancamentos', { obra_id: ctx.obra.id, tipo: 'Despesa', categoria: 'Material', descricao: 'NF-e nº ' + nfe.numero + ' — ' + nfe.emitente, data: nfe.data, valor: r2(nfe.total), status: 'Pendente', forma_pagamento: 'PIX', fornecedor: nfe.emitente, documento: 'NF-e ' + nfe.numero, observacoes: 'Importada do XML da NF-e.', origem: 'nfe', compra_id: (compra.item && compra.item.id) || '' });
    for (const it of nfe.itens) await entradaEstoque(ctx, it.descricao, it.unidade || 'un', nnum(it.quantidade), (compra.item && compra.item.id) || '');
    toast('NF-e importada: compra recebida, despesa lançada e ' + nfe.itens.length + ' item(ns) no estoque.');
    compraSel = (compra.item && compra.item.id) || null;
    recarregar();
  }

  // ---------- estoque ----------
  function abrirEstoqueModal(ctx, e) {
    e = e || {};
    abrirModal({
      kicker: 'Estoque da obra', titulo: e.id ? 'Editar item do estoque' : 'Novo item de estoque', salvar: e.id ? 'Salvar alterações' : 'Adicionar item',
      corpo: inp('Material / descrição *', 'f-desc', e.descricao, null, 'full') +
        sel('Unidade', 'f-un', e.unidade || 'un', UNIDADES) + inp('Quantidade', 'f-qtd', e.quantidade != null ? e.quantidade : 0, { type: 'number', extra: 'step="any"' }) +
        inp('Estoque mínimo', 'f-min', e.minimo != null ? e.minimo : 0, { type: 'number', extra: 'step="any" min="0"' }) + inp('Local (depósito, galpão…)', 'f-local', e.local) +
        inp('Observações', 'f-obs', e.observacoes, null, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe o material/descrição.');
        const r = await P.salvar('estoque', { id: e.id, obra_id: ctx.obra.id, descricao: desc, unidade: val(m, 'f-un'), quantidade: nnum(num(val(m, 'f-qtd'))), minimo: nnum(num(val(m, 'f-min'))), local: val(m, 'f-local'), observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Item salvo e sincronizado.' : 'Item salvo neste navegador.');
        recarregar();
      }
    });
  }
  function abrirMovModal(ctx, e) {
    if (!e) return;
    abrirModal({
      kicker: 'Estoque — movimentação', titulo: e.descricao || 'Movimentar estoque', salvar: 'Registrar movimentação',
      corpo: sel('Tipo *', 'f-tipo', 'Entrada', ['Entrada', 'Saída']) + inp('Quantidade *', 'f-qtd', '', { type: 'number', extra: 'step="any" min="0"' }) +
        '<div class="full ajuda">Saldo atual: <b>' + fmtNum(nnum(e.quantidade), 2) + ' ' + esc(e.unidade || '') + '</b></div>' + inp('Motivo / observação', 'f-motivo', '', null, 'full'),
      salvar: async m => {
        const qtd = num(val(m, 'f-qtd')); if (qtd == null || qtd <= 0) throw new Error('Informe a quantidade.');
        const tipo = val(m, 'f-tipo');
        if (tipo === 'Saída' && qtd > nnum(e.quantidade) + 1e-9) throw new Error('Quantidade maior que o saldo em estoque (' + fmtNum(nnum(e.quantidade), 2) + ' ' + (e.unidade || '') + ').');
        const novo = tipo === 'Saída' ? r2(nnum(e.quantidade) - qtd) : r2(nnum(e.quantidade) + qtd);
        const obs = [e.observacoes, tipo + ' de ' + fmtNum(qtd, 2) + ' ' + (e.unidade || '') + ' em ' + dataBR(hojeISO()) + (val(m, 'f-motivo') ? ' — ' + val(m, 'f-motivo') : '')].filter(Boolean).join(' · ').slice(0, 500);
        await P.salvar('estoque', Object.assign({}, e, { quantidade: novo, observacoes: obs }));
        toast('Movimentação registrada. Novo saldo: ' + fmtNum(novo, 2) + ' ' + (e.unidade || '') + '.');
        recarregar();
      }
    });
  }

  window.ComprasModulo = { renderAba, parseNfeXml };
})();
