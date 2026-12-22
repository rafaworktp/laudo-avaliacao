/* ==========================================================================
   Módulo Financeiro do escritório (honorários, propostas, contratos e recibos)
   - Lançamentos por cliente/obra: proposta, contrato, honorários, nota fiscal, outro
   - Status: pendente, recebido (pago), vencido (calculado), cancelado
   - Totais: emitido, recebido, a receber, vencido
   - Ação "Receber" (marca como pago), recibo em PDF/Word e relação em PDF/Excel
   Entidade: honorarios. Depende de core/plataforma.js, modules/plataforma.js,
   modules/obras.js (ObrasUI) e app.js.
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
  const TIPOS_CLIENTE = ['Pessoa física', 'Pessoa jurídica'];

  (function css() {
    if (document.getElementById('esc-css')) return;
    const s = document.createElement('style'); s.id = 'esc-css';
    s.textContent = '.eng .status-badge.danger{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .esc-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .esc-acoes button{height:30px;font-size:11px;padding:0 10px}';
    document.head.appendChild(s);
  })();

  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const slug = t => String(t || 'recibo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'recibo';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const diasAte = d => { if (!d) return null; const m = String(d).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const x = new Date(+m[1], +m[2] - 1, +m[3], 12); const h = new Date(); h.setHours(12, 0, 0, 0); return Math.round((x - h) / 86400000); };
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
    const emitido = r2(recebido + aReceber);
    return { emitido, recebido, aReceber, vencido, count: lista.length };
  }
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.financeiro === 'function') window.PlataformaViews.financeiro(); } catch (e) { /* ignora */ } };

  async function renderFinanceiro() {
    const sec = document.querySelector('.view[data-view="financeiro"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Escritório</span><h1>Financeiro</h1><p>Honorários, propostas, contratos, notas fiscais e recibos por cliente e obra.</p></div><div class="page-actions"><button type="button" id="hon-novo">+ Novo lançamento</button></div></div><div id="hon-conteudo"><div class="panel"><div class="empty">Carregando lançamentos…</div></div></div>';
    sec.querySelector('#hon-novo').onclick = () => abrirHonModal(null);
    const [res, cli, obr] = await Promise.all([P.listar('honorarios'), P.listar('clientes'), P.listar('obras')]);
    const box = sec.querySelector('#hon-conteudo'); if (!box) return;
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
        listEl.innerHTML = vazio(lista.length ? 'Nenhum lançamento encontrado' : 'Nenhum lançamento cadastrado ainda', lista.length ? 'Ajuste a busca ou o filtro de status.' : 'Registre honorários, propostas, contratos e notas fiscais para acompanhar o que foi recebido, o que está a receber e o que está vencido.', lista.length ? '' : '<button type="button" data-novo>+ Novo lançamento</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirHonModal(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Lançamento</th><th>Cliente / obra</th><th>Emissão</th><th>Vencimento</th><th style="text-align:right">Valor</th><th>Status</th><th></th></tr></thead><tbody>' + filtrada.map(h => {
        const st = statusHon(h);
        const sub = [h.tipo, h.numero ? 'nº ' + h.numero : '', h.forma_pagamento].filter(Boolean).join(' · ');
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
          observacoes: val(m, 'f-obs')
        });
        toast(r.sincronizado ? 'Lançamento salvo e sincronizado.' : 'Lançamento salvo neste navegador.');
        recarregar();
      }
    });
  }

  // ---------- documentos ----------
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

  window.EscritorioModulo = { calcHonorarios, statusHon, reciboHtml, relacaoHonHtml };
  P.registerView('financeiro', renderFinanceiro);
})();
