/* ==========================================================================
   Obras — Fase 2: Orçamento e Financeiro
   - Planilha orçamentária (itens, quantitativos, preços unitários, BDI, total)
   - Curva ABC e resumos por categoria e por etapa (integração com o cronograma)
   - Importação de planilha CSV / colar do Excel
   - Referências CUB (Sinduscon-MG) e SINAPI (IBGE) do indices.json
   - Aditivos e reajustes (valor, prazo, supressão) — contrato atualizado
   - Lançamentos financeiros (despesas, receitas, pedidos/compras) e prestação de contas
   - Emissão em PDF (impressão), Word (.doc) e Excel (.xls)
   Depende de core/plataforma.js, modules/plataforma.js, modules/obras.js e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum, num } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);

  // 20 categorias alinhadas aos grupos da PCI/CEF (modelo CAIXA)
  const CATEGORIAS = [
    { nome: 'Serviços preliminares', cef: 1 },
    { nome: 'Fundação', cef: 2 },
    { nome: 'Estrutura', cef: 3 },
    { nome: 'Alvenaria / paredes', cef: 4 },
    { nome: 'Esquadrias', cef: 5 },
    { nome: 'Vidros', cef: 6 },
    { nome: 'Cobertura', cef: 7 },
    { nome: 'Impermeabilização', cef: 8 },
    { nome: 'Revestimento interno', cef: 9 },
    { nome: 'Forros', cef: 10 },
    { nome: 'Revestimento externo', cef: 11 },
    { nome: 'Pintura', cef: 12 },
    { nome: 'Pisos', cef: 13 },
    { nome: 'Acabamentos', cef: 14 },
    { nome: 'Instalações elétricas', cef: 15 },
    { nome: 'Instalações hidráulicas', cef: 16 },
    { nome: 'Esgoto e águas pluviais', cef: 17 },
    { nome: 'Louças e metais', cef: 18 },
    { nome: 'Limpeza e complementos', cef: 19 },
    { nome: 'Outros', cef: 20 }
  ];
  const CAT_NOMES = CATEGORIAS.map(c => c.nome);
  const UNIDADES = ['un', 'm²', 'm³', 'm', 'vb', 'kg', 't', 'h', 'mês'];
  const TIPOS_ADITIVO = ['Aditivo de valor', 'Aditivo de prazo', 'Aditivo misto', 'Reajuste', 'Supressão'];
  const STATUS_ADITIVO = ['Aprovado', 'Em análise', 'Reprovado'];
  const CAT_DESPESA = ['Material', 'Mão de obra', 'Equipamento', 'Serviços terceirizados', 'Taxas e licenças', 'Administração', 'Outros'];
  const CAT_RECEITA = ['Recebimento de medição', 'Adiantamento', 'Outros'];
  const FORMAS = ['PIX', 'Transferência', 'Dinheiro', 'Cheque', 'Cartão', 'Boleto'];
  const STATUS_DESPESA = [{ v: 'Pago', t: 'Pago' }, { v: 'Pendente', t: 'A pagar' }, { v: 'Pedido', t: 'Pedido (compra)' }, { v: 'Cancelado', t: 'Cancelado' }];
  const STATUS_RECEITA = [{ v: 'Pago', t: 'Recebido' }, { v: 'Pendente', t: 'A receber' }, { v: 'Cancelado', t: 'Cancelado' }];
  let filtroFin = 'todos';

  // ---------- CSS ----------
  (function css() {
    if (document.getElementById('orcf-css')) return;
    const s = document.createElement('style'); s.id = 'orcf-css';
    s.textContent =
      '.eng .orcf-secao{margin-top:12px}' +
      '.eng .orcf-tabela th,.eng .orcf-tabela td{padding:8px;font-size:11.5px}' +
      '.eng .orcf-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .orcf-total td{font-weight:700;background:#faf8f4}' +
      '.eng .orcf-acoes{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;padding:10px 16px;border-bottom:1px solid var(--line);background:#fcfbf8}' +
      '.eng .orcf-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .orcf-acoes-fim{border-bottom:0;border-top:1px solid var(--line);border-radius:0 0 10px 10px}' +
      '.eng .orcf-bdi{display:flex;flex-direction:column;gap:2px;font-size:9.5px;font-weight:600;color:var(--muted)}' +
      '.eng .orcf-bdi input{width:86px;height:30px;padding:3px 6px;font-size:11.5px;text-align:right}' +
      '.eng .orcf-abc{display:inline-block;width:24px;height:24px;line-height:22px;text-align:center;border-radius:6px;font-size:10.5px;font-weight:700}' +
      '.eng .orcf-abc.a{background:#eaf2ec;color:#23543d;border:1px solid #c9dfd1}' +
      '.eng .orcf-abc.b{background:#fdf6e7;color:#8a4f06;border:1px solid #f1dcae}' +
      '.eng .orcf-abc.c{background:#f2f2f2;color:#555;border:1px solid #ddd}' +
      '.eng .orcf-bar{height:8px;border-radius:99px;background:#efe9db;overflow:hidden;min-width:70px}' +
      '.eng .orcf-bar i{display:block;height:100%;background:linear-gradient(90deg,#C6A15B,#A9853F);border-radius:99px}' +
      '.eng .orcf-resumo-linha{display:flex;gap:14px;flex-wrap:wrap;padding:12px 16px;font-size:11.5px;color:var(--ink-2);border-bottom:1px solid #eef1f5}' +
      '.eng .orcf-resumo-linha b{color:var(--ink)}' +
      '.eng .orcf-resumo-linha2{border-top:1px dashed var(--line);border-bottom:0}' +
      '.eng .orcf-nota{padding:12px 16px;font-size:11.5px;color:var(--muted);border-bottom:1px solid #eef1f5}' +
      '.eng .orcf-ok{color:#2f6b4f;font-weight:600}' +
      '.eng .orcf-fora{color:#a15c07;font-weight:700}' +
      '.eng .orcf-refs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:12px 16px 8px}' +
      '@media(max-width:820px){.eng .orcf-refs{grid-template-columns:1fr}}' +
      '.eng .orcf-ref{border:1px solid var(--line);border-radius:9px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:6px;align-items:flex-start}' +
      '.eng .orcf-ref-val{font-family:"Plus Jakarta Sans","Inter",sans-serif;font-size:18px;font-weight:700;letter-spacing:-.02em}' +
      '.eng .orcf-ref-tot{font-size:11px;color:var(--ink-2)}' +
      '.eng .orcf-ref button{height:28px;font-size:10.5px;padding:0 9px}' +
      '.eng .status-badge.cancel{background:#f2f2f2;color:#666;border:1px solid #ddd}' +
      '.eng .orcf-tabela input[type=number]{width:112px;height:30px;padding:3px 6px;font-size:11.5px;text-align:right}';
    document.head.appendChild(s);
  })();

  // ---------- utilidades ----------
  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const slug = t => String(t || 'obra').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'obra';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const parseNumBR = s => {
    let t = String(s == null ? '' : s).trim().replace(/R\$/gi, '').replace(/\s/g, '');
    if (!t) return null;
    if (t.includes(',') && t.includes('.')) t = t.replace(/\./g, '').replace(',', '.');
    else if (t.includes(',')) t = t.replace(',', '.');
    const n = Number(t); return isFinite(n) ? n : null;
  };
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.obras === 'function') window.PlataformaViews.obras(); } catch (e) { /* ignora */ } };

  // mapeia texto livre (nome de etapa, descrição) para uma das 20 categorias CEF
  function categoriaPorTexto(txt) {
    const s = normTxt(txt);
    if (/barrac|provis|canteiro|projeto|aprova|ligac|prelim|instalacao provisoria/.test(s)) return 'Serviços preliminares';
    if (/funda|infra|estaca|broca|sapata|baldrame|terraplen|escavac/.test(s)) return 'Fundação';
    if (/estrutur|supra|viga|pilar|cinta|escada|laje/.test(s)) return 'Estrutura';
    if (/parede|alvenaria|painel|veda|bloco/.test(s)) return 'Alvenaria / paredes';
    if (/esquadri|porta|janela/.test(s)) return 'Esquadrias';
    if (/vidro|plastico/.test(s)) return 'Vidros';
    if (/cobertur|telha|telhad|madeiramento/.test(s)) return 'Cobertura';
    if (/impermeab/.test(s)) return 'Impermeabilização';
    if (/forro/.test(s)) return 'Forros';
    if (/revest.*extern|reboco extern|fachada|chapisco.*extern/.test(s)) return 'Revestimento externo';
    if (/revest|reboco|azulejo|ceramica.*parede/.test(s)) return 'Revestimento interno';
    if (/pintura|pintar|tinta/.test(s)) return 'Pintura';
    if (/piso|contrapiso|paviment|porcelanato/.test(s)) return 'Pisos';
    if (/acabament|soleira|rodape|peitoril|batente|gesso/.test(s)) return 'Acabamentos';
    if (/eletric|telefon|spda|iluminac|tomada/.test(s)) return 'Instalações elétricas';
    if (/esgoto|pluvial|drenagem/.test(s)) return 'Esgoto e águas pluviais';
    if (/hidr|agua fria|agua quente|reservatorio/.test(s)) return 'Instalações hidráulicas';
    if (/louca|metal|torneira|vaso|pia|chuveiro/.test(s)) return 'Louças e metais';
    if (/limpeza|complement|calafet|massa unica/.test(s)) return 'Limpeza e complementos';
    return 'Outros';
  }
  function categoriaDe(txt) {
    const t = normTxt(txt);
    if (!t) return 'Outros';
    const exata = CATEGORIAS.find(c => normTxt(c.nome) === t);
    if (exata) return exata.nome;
    const parcial = CATEGORIAS.find(c => c.nome !== 'Outros' && (t.includes(normTxt(c.nome)) || normTxt(c.nome).includes(t)));
    if (parcial) return parcial.nome;
    return categoriaPorTexto(txt);
  }

  // ---------- cálculos ----------
  function calcOrcamento(itens, obra) {
    const arr = (itens || []).map(it => {
      const qtd = nnum(it.quantidade), pu = nnum(it.preco_unitario);
      return { item: it, total: r2(qtd * pu) };
    });
    const custoDireto = r2(arr.reduce((s, x) => s + x.total, 0));
    const bdi = nnum(obra && obra.bdi_orcamento);
    const totalBdi = r2(custoDireto * (1 + bdi / 100));
    const linhas = arr.map(x => Object.assign({}, x, { pct: custoDireto > 0 ? x.total / custoDireto * 100 : 0 }));
    const ord = linhas.slice().sort((a, b) => b.total - a.total);
    let acum = 0;
    const abc = ord.map(x => {
      const classe = x.total <= 0 ? 'C' : (acum < 80 - 1e-9 ? 'A' : acum < 95 - 1e-9 ? 'B' : 'C');
      acum += x.pct;
      return Object.assign({}, x, { acumulado: Math.min(100, acum), classe });
    });
    const classes = { A: { n: 0, total: 0, pct: 0 }, B: { n: 0, total: 0, pct: 0 }, C: { n: 0, total: 0, pct: 0 } };
    abc.forEach(x => { const c = classes[x.classe]; c.n++; c.total += x.total; });
    Object.keys(classes).forEach(k => { classes[k].total = r2(classes[k].total); classes[k].pct = custoDireto > 0 ? classes[k].total / custoDireto * 100 : 0; });
    const catMap = {};
    linhas.forEach(x => { const c = x.item.categoria || 'Outros'; if (!catMap[c]) catMap[c] = { categoria: c, itens: 0, total: 0 }; catMap[c].itens++; catMap[c].total += x.total; });
    const porCategoria = Object.keys(catMap).map(k => { const c = catMap[k]; return { categoria: c.categoria, itens: c.itens, total: r2(c.total), pct: custoDireto > 0 ? c.total / custoDireto * 100 : 0 }; }).sort((a, b) => b.total - a.total);
    const porEtapa = {};
    linhas.forEach(x => { if (x.item.etapa_id) porEtapa[x.item.etapa_id] = r2(nnum(porEtapa[x.item.etapa_id]) + x.total); });
    const semEtapa = r2(linhas.filter(x => !x.item.etapa_id).reduce((s, x) => s + x.total, 0));
    return { linhas, custoDireto, bdi, totalBdi, abc, classes, porCategoria, porEtapa, semEtapa };
  }
  function calcContrato(obra, aditivos, baseFallback) {
    const original = nnum(obra && obra.valor_contratado) > 0 ? nnum(obra.valor_contratado) : nnum(baseFallback);
    const aprov = (aditivos || []).filter(a => String(a.status || '').toLowerCase() === 'aprovado');
    const aditivosValor = r2(aprov.reduce((s, a) => s + nnum(a.valor), 0));
    const aditivosDias = aprov.reduce((s, a) => s + nnum(a.dias), 0);
    const atualizado = r2(original + aditivosValor);
    let prazoAtualizado = (obra && obra.data_fim) || null;
    if (prazoAtualizado && /^\d{4}-\d{2}-\d{2}$/.test(String(prazoAtualizado)) && aditivosDias) {
      const d = new Date(prazoAtualizado + 'T12:00:00');
      d.setDate(d.getDate() + aditivosDias);
      prazoAtualizado = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    return { original, aditivosValor, aditivosDias, atualizado, prazoAtualizado };
  }
  function statusInfo(l) {
    if (l.tipo === 'Receita') {
      if (l.status === 'Pago') return { t: 'Recebido', cls: 'final' };
      if (l.status === 'Cancelado') return { t: 'Cancelado', cls: 'cancel' };
      return { t: 'A receber', cls: 'draft' };
    }
    if (l.status === 'Pago') return { t: 'Pago', cls: 'final' };
    if (l.status === 'Pedido') return { t: 'Pedido (compra)', cls: 'draft' };
    if (l.status === 'Cancelado') return { t: 'Cancelado', cls: 'cancel' };
    return { t: 'A pagar', cls: 'draft' };
  }
  const aditivoStatus = s => /aprov/i.test(s || '') ? { t: 'Aprovado', cls: 'final' } : /reprov/i.test(s || '') ? { t: 'Reprovado', cls: 'cancel' } : { t: s || 'Em análise', cls: 'draft' };
  function calcFinanceiro(ctx) {
    const obra = ctx.obra || {};
    const aditivos = ctx.aditivos || [], lancs = ctx.lancamentos || [], itens = ctx.orcamento || [];
    const contrato = ctx.contrato || calcContrato(obra, aditivos, ctx.resumo && ctx.resumo.baseValor);
    const ativos = lancs.filter(l => l.status !== 'Cancelado');
    const despesas = ativos.filter(l => l.tipo === 'Despesa');
    const receitas = ativos.filter(l => l.tipo === 'Receita');
    const recebido = r2(receitas.filter(l => l.status === 'Pago').reduce((s, l) => s + nnum(l.valor), 0));
    const aReceber = r2(receitas.filter(l => l.status !== 'Pago').reduce((s, l) => s + nnum(l.valor), 0));
    const despPagas = r2(despesas.filter(l => l.status === 'Pago').reduce((s, l) => s + nnum(l.valor), 0));
    const despAPagar = r2(despesas.filter(l => l.status === 'Pendente').reduce((s, l) => s + nnum(l.valor), 0));
    const comprasPedido = r2(despesas.filter(l => l.status === 'Pedido').reduce((s, l) => s + nnum(l.valor), 0));
    const despTotais = r2(despPagas + despAPagar + comprasPedido);
    const receitasTotais = r2(recebido + aReceber);
    const saldoCaixa = r2(recebido - despPagas);
    const resultadoPrev = r2(receitasTotais - despTotais);
    const orc = calcOrcamento(itens, obra);
    const consumidoPct = orc.totalBdi > 0 ? despTotais / orc.totalBdi * 100 : null;
    const medido = ctx.resumo ? nnum(ctx.resumo.valorMedido) : 0;
    const catMap = {};
    despesas.forEach(l => { const c = l.categoria || 'Outros'; catMap[c] = nnum(catMap[c]) + nnum(l.valor); });
    const porCategoriaDespesa = Object.keys(catMap).map(c => ({ categoria: c, total: r2(catMap[c]) })).sort((a, b) => b.total - a.total).map(x => Object.assign(x, { pct: despTotais > 0 ? x.total / despTotais * 100 : 0 }));
    return { contrato, recebido, aReceber, receitasTotais, despPagas, despAPagar, comprasPedido, despTotais, saldoCaixa, resultadoPrev, orc, consumidoPct, medido, aReceberMedicao: r2(medido - recebido), porCategoriaDespesa };
  }
  // custos por grupo CEF a partir do orçamento (usado na aba CEF)
  function custosCefDoOrcamento(itens) {
    const map = {}; CATEGORIAS.forEach(c => { map[c.nome] = c.cef; });
    const custos = {};
    (itens || []).forEach(it => {
      const tot = nnum(it.quantidade) * nnum(it.preco_unitario);
      if (tot <= 0) return;
      let gid = map[it.categoria];
      if (!gid) gid = 20;
      custos[gid] = r2(nnum(custos[gid]) + tot);
    });
    return custos;
  }

  // ==========================================================================
  // ABA ORÇAMENTO
  // ==========================================================================
  function renderOrcamento(box, ctx) {
    const itens = (ctx.orcamento || []).slice().sort((a, b) => nnum(a.ordem) - nnum(b.ordem) || String(a.descricao || '').localeCompare(String(b.descricao || '')));
    const calc = calcOrcamento(itens, ctx.obra);
    const contrato = ctx.contrato || calcContrato(ctx.obra, ctx.aditivos, ctx.resumo && ctx.resumo.baseValor);
    const diff = contrato.atualizado > 0 ? calc.totalBdi - contrato.atualizado : null;
    const etapas = ctx.etapas || [];
    const nomeEtapa = id => { const e = etapas.find(x => x.id === id); return e ? e.nome : ''; };
    const cls = calc.classes;

    let html = '<div class="stats">' +
      '<div class="stat"><div class="stat-label">Custo direto</div><div class="stat-value" style="font-size:19px">' + fmtBRL(calc.custoDireto) + '</div><div class="stat-note">' + itens.length + ' item(ns) no orçamento</div></div>' +
      '<div class="stat"><div class="stat-label">Total com BDI</div><div class="stat-value" style="font-size:19px">' + fmtBRL(calc.totalBdi) + '</div><div class="stat-note">BDI ' + fmtNum(calc.bdi, 2) + '%</div></div>' +
      '<div class="stat"><div class="stat-label">Contrato atualizado</div><div class="stat-value" style="font-size:19px">' + (contrato.atualizado > 0 ? fmtBRL(contrato.atualizado) : '—') + '</div><div class="stat-note">' + (diff == null ? 'sem valor contratado' : (Math.abs(diff) < 0.005 ? 'orçamento igual ao contrato' : 'orçamento ' + (diff > 0 ? 'acima' : 'abaixo') + ' do contrato em ' + fmtBRL(Math.abs(diff)) + ' (' + fmtNum(Math.abs(diff) / contrato.atualizado * 100, 1) + '%)')) + '</div></div>' +
      '<div class="stat"><div class="stat-label">Curva ABC</div><div class="stat-value" style="font-size:19px">A ' + cls.A.n + ' · B ' + cls.B.n + ' · C ' + cls.C.n + '</div><div class="stat-note">Classe A = ' + fmtNum(cls.A.pct, 1) + '% do valor (' + fmtBRL(cls.A.total) + ')</div></div>' +
      '</div>';

    // planilha
    html += '<div class="panel"><div class="panel-toolbar"><strong>Planilha orçamentária</strong><span class="panel-count">' + itens.length + ' item(ns) · custo direto ' + fmtBRL(calc.custoDireto) + '</span><button type="button" id="orc-novo" style="margin-left:10px">+ Novo item</button></div>' +
      '<div class="orcf-acoes"><button type="button" class="sec" id="orc-import">Importar planilha (CSV/Excel)</button><button type="button" class="sec" id="orc-etapas">Gerar pelas etapas do cronograma</button><label class="orcf-bdi">BDI (%)<input id="orc-bdi" type="number" step="any" min="0" value="' + String(nnum(ctx.obra.bdi_orcamento)).replace(',', '.') + '"></label><button type="button" class="sec" id="orc-salvar-bdi">Aplicar BDI</button></div>';
    if (!itens.length) html += vazio('Nenhum item no orçamento', 'Adicione serviços manualmente, importe uma planilha (CSV ou colando do Excel) ou gere os itens a partir das etapas do cronograma.', '<button type="button" id="orc-novo2">+ Novo item</button>');
    else html += '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>#</th><th>Descrição</th><th>Un.</th><th style="text-align:right">Qtd</th><th style="text-align:right">Preço unit.</th><th style="text-align:right">Total</th><th style="text-align:right">%</th><th></th></tr></thead><tbody>' +
      calc.linhas.map(l => {
        const it = l.item; const sub = [it.codigo, it.categoria, it.etapa_id ? 'Etapa: ' + nomeEtapa(it.etapa_id) : ''].filter(Boolean).join(' · ');
        return '<tr><td>' + esc(it.ordem || '') + '</td><td><div class="row-title">' + esc(it.descricao || '—') + '</div>' + (sub ? '<div class="row-sub">' + esc(sub) + '</div>' : '') + '</td><td>' + esc(it.unidade || '—') + '</td><td style="text-align:right">' + fmtNum(nnum(it.quantidade), 2) + '</td><td style="text-align:right">' + fmtBRL(nnum(it.preco_unitario)) + '</td><td style="text-align:right">' + fmtBRL(l.total) + '</td><td style="text-align:right">' + fmtNum(l.pct, 2) + '%</td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(it.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(it.id) + '">Excluir</button></div></td></tr>';
      }).join('') +
      '<tr class="orcf-total"><td colspan="5">Custo direto</td><td style="text-align:right">' + fmtBRL(calc.custoDireto) + '</td><td style="text-align:right">100%</td><td></td></tr>' +
      '<tr class="orcf-total"><td colspan="5">BDI (' + fmtNum(calc.bdi, 2) + '%)</td><td style="text-align:right">' + fmtBRL(calc.totalBdi - calc.custoDireto) + '</td><td></td><td></td></tr>' +
      '<tr class="orcf-total"><td colspan="5">Total com BDI</td><td style="text-align:right">' + fmtBRL(calc.totalBdi) + '</td><td></td><td></td></tr>' +
      '</tbody></table></div>';
    html += '<div class="orcf-acoes orcf-acoes-fim"><button type="button" class="sec" id="orc-print">Imprimir / PDF</button><button type="button" class="sec" id="orc-word">Word (.doc)</button><button type="button" class="sec" id="orc-xls">Excel (.xls)</button></div></div>';

    if (itens.length) {
      html += '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Curva ABC</strong><span class="panel-count">A: ' + cls.A.n + ' (' + fmtNum(cls.A.pct, 1) + '%) · B: ' + cls.B.n + ' (' + fmtNum(cls.B.pct, 1) + '%) · C: ' + cls.C.n + ' (' + fmtNum(cls.C.pct, 1) + '%)</span></div>' +
        '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>#</th><th>Item</th><th style="text-align:right">Total</th><th style="text-align:right">%</th><th style="text-align:right">% acumulado</th><th>Classe</th></tr></thead><tbody>' +
        calc.abc.map((l, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(l.item.descricao || '—') + '</td><td style="text-align:right">' + fmtBRL(l.total) + '</td><td style="text-align:right">' + fmtNum(l.pct, 2) + '%</td><td style="text-align:right">' + fmtNum(l.acumulado, 2) + '%</td><td><span class="orcf-abc ' + l.classe.toLowerCase() + '">' + l.classe + '</span></td></tr>').join('') +
        '</tbody></table></div><p class="ajuda" style="padding:10px 16px;margin:0">Classe A: itens que representam até 80% do custo; B: até 95%; C: os demais. Priorize a conferência e o controle dos itens da classe A.</p></div>';

      html += '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Resumo por categoria</strong><span class="panel-count">' + calc.porCategoria.length + ' categoria(s)</span></div><div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Categoria</th><th>Itens</th><th style="text-align:right">Total</th><th style="text-align:right">%</th><th style="width:22%"></th></tr></thead><tbody>' +
        calc.porCategoria.map(c => '<tr><td>' + esc(c.categoria) + '</td><td>' + c.itens + '</td><td style="text-align:right">' + fmtBRL(c.total) + '</td><td style="text-align:right">' + fmtNum(c.pct, 1) + '%</td><td><div class="orcf-bar"><i style="width:' + Math.min(100, Math.max(0, c.pct)).toFixed(1) + '%"></i></div></td></tr>').join('') +
        '</tbody></table></div></div>';
    }

    // resumo por etapa / integração com o cronograma
    if (etapas.length || itens.length) {
      html += '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Resumo por etapa (cronograma)</strong><span class="panel-count">' + etapas.length + ' etapa(s)</span>' + (etapas.length ? '<button type="button" class="sec" id="orc-sync" style="margin-left:10px">Sincronizar valores das etapas</button>' : '<button type="button" id="orc-criar-etapas" style="margin-left:10px">Criar etapas pelas categorias</button>') + '</div>';
      if (!etapas.length) html += '<div class="orcf-nota">A obra ainda não tem etapas no cronograma. Crie as etapas a partir das categorias do orçamento para gerar o cronograma físico-financeiro e a curva S.</div>';
      else {
        html += '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Etapa</th><th style="text-align:right">Itens vinculados</th><th style="text-align:right">Orçado vinculado</th><th style="text-align:right">Valor no cronograma</th><th>Situação</th></tr></thead><tbody>' +
          etapas.map(e => {
            const o = r2(nnum(calc.porEtapa[e.id])), atual = nnum(valorEtapaLocal(e, ctx.obra)), n = itens.filter(x => x.etapa_id === e.id).length;
            return '<tr><td>' + esc(e.nome || '—') + '</td><td style="text-align:right">' + n + '</td><td style="text-align:right">' + (o > 0 ? fmtBRL(o) : '—') + '</td><td style="text-align:right">' + fmtBRL(atual) + '</td><td>' + (o > 0 ? (Math.abs(o - atual) < 0.01 ? '<span class="orcf-ok">Sincronizado</span>' : '<span class="orcf-fora">Diferente do orçamento</span>') : '—') + '</td></tr>';
          }).join('') +
          (calc.semEtapa > 0 ? '<tr><td><i>Sem etapa vinculada</i></td><td style="text-align:right">' + itens.filter(x => !x.etapa_id).length + '</td><td style="text-align:right">' + fmtBRL(calc.semEtapa) + '</td><td style="text-align:right">—</td><td>—</td></tr>' : '') +
          '</tbody></table></div>';
      }
      html += '<p class="ajuda" style="padding:10px 16px;margin:0">Vincule os itens às etapas no cadastro do item. Ao sincronizar, o valor e o peso (%) de cada etapa são atualizados; etapas sem itens vinculados mantêm o valor atual. Os custos do orçamento também podem alimentar a PCI/CEF na aba <b>CEF (Caixa)</b> → “Sugerir custos pelo orçamento”.</p></div>';
    }

    html += '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Catálogo de composições</strong><span class="panel-count" id="orc-cat-count">carregando…</span><button type="button" id="orc-cat-novo" style="margin-left:10px">+ Nova composição</button><button type="button" class="sec" id="orc-cat-import" style="margin-left:6px">Importar CSV</button></div><div id="orc-cat-box"><div class="ajuda" style="padding:12px 16px;margin:0">Carregando catálogo…</div></div></div>';

    html += '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Referências CUB / SINAPI</strong><span class="panel-count">indices.json</span></div><div id="orc-ref-box"><div class="ajuda" style="padding:12px 16px;margin:0">Carregando referências…</div></div></div>';

    box.innerHTML = html;

    // handlers
    box.querySelectorAll('#orc-novo, #orc-novo2').forEach(b => b.onclick = () => abrirItemModal(ctx, null));
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => abrirItemModal(ctx, itens.find(x => x.id === b.dataset.edit)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este item do orçamento?')) return; await P.excluir('orcamento', b.dataset.del); toast('Item excluído.'); recarregar(); });
    const btnBdi = box.querySelector('#orc-salvar-bdi');
    if (btnBdi) btnBdi.onclick = async () => {
      const v = num(val(box, 'orc-bdi'));
      if (v == null || v < 0) { alert('Informe um BDI válido (%).'); return; }
      const r = await P.salvar('obras', Object.assign({}, ctx.obra, { bdi_orcamento: v, data_inicio: ctx.obra.data_inicio || null, data_fim: ctx.obra.data_fim || null }));
      toast(r.sincronizado ? 'BDI salvo e sincronizado.' : 'BDI salvo neste navegador.');
      recarregar();
    };
    const imp = box.querySelector('#orc-import'); if (imp) imp.onclick = () => abrirImportarModal(ctx);
    const gep = box.querySelector('#orc-etapas'); if (gep) gep.onclick = () => gerarPelasEtapas(ctx);
    const syn = box.querySelector('#orc-sync'); if (syn) syn.onclick = () => sincronizarCronograma(ctx);
    const cri = box.querySelector('#orc-criar-etapas'); if (cri) cri.onclick = () => criarEtapasCategorias(ctx);
    const pr = box.querySelector('#orc-print'); if (pr) pr.onclick = () => imprimir(orcamentoHtml(ctx));
    const wd = box.querySelector('#orc-word'); if (wd) wd.onclick = () => wordDoc('Orcamento-' + slug(ctx.obra.nome), orcamentoHtml(ctx));
    const xl = box.querySelector('#orc-xls'); if (xl) xl.onclick = () => excelDoc('Orcamento-' + slug(ctx.obra.nome), orcamentoXlsHtml(ctx));
    carregarRefs(box, ctx);
    carregarCatalogo(box, ctx);
  }
  function valorEtapaLocal(e, obra) { const v = nnum(e.valor); if (v > 0) return v; const vt = nnum(obra && obra.valor_contratado); return vt > 0 ? nnum(e.peso) / 100 * vt : 0; }

  function abrirItemModal(ctx, e) {
    e = e || {};
    const etapas = ctx.etapas || [];
    const unidadeAtual = e.unidade || 'un';
    const unidades = UNIDADES.includes(unidadeAtual) ? UNIDADES : [unidadeAtual].concat(UNIDADES);
    const catAtual = e.categoria || 'Outros';
    const cats = CAT_NOMES.includes(catAtual) ? CAT_NOMES : [catAtual].concat(CAT_NOMES);
    const maxOrdem = (ctx.orcamento || []).reduce((m, x) => Math.max(m, nnum(x.ordem)), 0);
    abrirModal({
      kicker: 'Orçamento', titulo: e.id ? 'Editar item' : 'Novo item do orçamento', salvar: e.id ? 'Salvar alterações' : 'Adicionar item',
      corpo: inp('Descrição do serviço *', 'f-desc', e.descricao, null, 'full') +
        sel('Categoria (grupo CEF)', 'f-cat', catAtual, cats) +
        sel('Etapa do cronograma', 'f-etapa', e.etapa_id || '', [{ v: '', t: '— sem vínculo —' }].concat(etapas.map(x => ({ v: x.id, t: x.nome || 'Etapa' })))) +
        inp('Código / referência (SINAPI, composição…)', 'f-cod', e.codigo) +
        sel('Unidade', 'f-un', unidadeAtual, unidades) +
        inp('Quantidade *', 'f-qtd', e.quantidade != null && e.quantidade !== '' ? e.quantidade : '', { type: 'number', extra: 'step="any" min="0"' }) +
        inp('Preço unitário (R$) *', 'f-preco', e.preco_unitario != null && e.preco_unitario !== '' ? e.preco_unitario : '', { type: 'number', extra: 'step="any" min="0"' }) +
        ta('Observações', 'f-obs', e.observacoes, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe a descrição do serviço.');
        const qtd = num(val(m, 'f-qtd')), preco = num(val(m, 'f-preco'));
        if (qtd == null || qtd < 0) throw new Error('Informe a quantidade.');
        if (preco == null || preco < 0) throw new Error('Informe o preço unitário.');
        const r = await P.salvar('orcamento', {
          id: e.id, obra_id: ctx.obra.id, etapa_id: val(m, 'f-etapa') || null,
          ordem: e.id ? (nnum(e.ordem) || maxOrdem + 1) : maxOrdem + 1,
          codigo: val(m, 'f-cod'), descricao: desc, categoria: val(m, 'f-cat'), unidade: val(m, 'f-un'),
          quantidade: qtd, preco_unitario: preco, observacoes: val(m, 'f-obs')
        });
        toast(r.sincronizado ? 'Item salvo e sincronizado.' : 'Item salvo neste navegador.');
        recarregar();
      }
    });
  }

  // ---------- importação CSV / Excel ----------
  function splitLinha(line, delim) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim()); return out;
  }
  function parsePlanilha(texto, ctx, catalogo) {
    const linhas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.replace(/^\uFEFF/, '').trim()).filter(Boolean);
    const out = { itens: [], ignoradas: 0, naoEncontrados: [] };
    if (!linhas.length) return out;
    const delim = linhas.some(l => l.includes('\t')) ? '\t' : (linhas.some(l => l.includes(';')) ? ';' : ',');
    const rows = linhas.map(l => splitLinha(l, delim));
    const sinonimos = {
      descricao: ['descricao', 'descricao do servico', 'desc', 'servico', 'servicos', 'item', 'atividade', 'discriminacao', 'especificacao'],
      categoria: ['categoria', 'grupo', 'cat', 'grupo cef'],
      etapa: ['etapa', 'etapa do cronograma', 'fase'],
      codigo: ['codigo', 'cod', 'codigo sinapi', 'sinapi', 'banco', 'referencia', 'composicao', 'codigo da composicao', 'cod.'],
      unidade: ['unidade', 'un', 'und', 'medida'],
      quantidade: ['quantidade', 'qtd', 'qnt', 'quant'],
      preco: ['preco unitario', 'preco unit', 'preco', 'valor unitario', 'valor unit', 'unitario', 'pu', 'vu'],
      total: ['total', 'valor total', 'subtotal']
    };
    const hdr = rows[0].map(c => normTxt(c));
    const acha = nome => hdr.findIndex(c => sinonimos[nome].includes(c));
    const mapa = {};
    let inicio = 0;
    if ((acha('descricao') >= 0 || acha('codigo') >= 0) && (acha('quantidade') >= 0 || acha('preco') >= 0 || acha('total') >= 0)) {
      Object.keys(sinonimos).forEach(k => { const i = acha(k); if (i >= 0) mapa[k] = i; });
      inicio = 1;
    } else {
      // ordem padrão: Descrição; Unidade; Quantidade; Preço unitário; Categoria; Etapa; Código
      mapa.descricao = 0; mapa.unidade = 1; mapa.quantidade = 2; mapa.preco = 3; mapa.categoria = 4; mapa.etapa = 5; mapa.codigo = 6;
    }
    const etapas = ctx.etapas || [];
    const catIdx = {};
    (catalogo || []).forEach(c => { const k = String(c.codigo || '').trim().toLowerCase(); if (k) catIdx[k] = c; });
    for (let r = inicio; r < rows.length; r++) {
      const cols = rows[r];
      const g = k => (mapa[k] != null && cols[mapa[k]] != null) ? String(cols[mapa[k]]).trim() : '';
      const codigo = g('codigo');
      const cat = codigo ? catIdx[codigo.toLowerCase()] : null;
      let desc = g('descricao');
      let qtd = parseNumBR(g('quantidade')), preco = parseNumBR(g('preco'));
      const total = parseNumBR(g('total'));
      // planilha SINAPI (código + quantidade): resolve descrição/unidade/preço/categoria pelo catálogo
      if (!desc && cat) desc = cat.descricao || '';
      if (!desc) { if (codigo) out.naoEncontrados.push(codigo); else out.ignoradas++; continue; }
      if (preco == null && total != null) { if (qtd && qtd > 0) preco = total / qtd; else { qtd = 1; preco = total; } }
      if (preco == null && cat) preco = nnum(cat.preco_unitario);
      if (preco == null) { out.ignoradas++; continue; }
      if (qtd == null || qtd <= 0) qtd = 1;
      const catTxt = g('categoria');
      const categoria = catTxt ? categoriaDe(catTxt) : (cat && cat.categoria ? (CAT_NOMES.includes(cat.categoria) ? cat.categoria : categoriaDe(cat.categoria)) : categoriaPorTexto(desc));
      const unidade = g('unidade') || (cat && cat.unidade) || 'un';
      const etTxt = normTxt(g('etapa'));
      let etapa_id = null;
      if (etTxt) {
        const e = etapas.find(x => normTxt(x.nome) === etTxt) || etapas.find(x => normTxt(x.nome).includes(etTxt) || etTxt.includes(normTxt(x.nome)));
        if (e) etapa_id = e.id;
      }
      out.itens.push({ descricao: desc, categoria, etapa_id, codigo, unidade, quantidade: qtd, preco_unitario: r2(preco) });
    }
    return out;
  }
  async function abrirImportarModal(ctx) {
    let catalogo = [];
    try { const r = await P.listar('catalogo'); catalogo = r.lista || []; } catch (e) { catalogo = []; }
    const exemplo = 'Descrição;Unidade;Quantidade;Preço unitário;Categoria;Etapa\nFundação em estacas broca;m;120;85,00;Fundação;Fundação\nAlvenaria de bloco cerâmico;m²;220;72,50;Alvenaria / paredes;Estrutura';
    const exemploNfe = 'Código;Quantidade\n93364;120\n94500;220';
    abrirModal({
      kicker: 'Orçamento', titulo: 'Importar planilha (CSV, Excel ou SINAPI)', salvar: 'Importar itens',
      corpo: '<div class="full"><p class="ajuda" style="margin:0 0 6px">Cole as linhas copiadas do Excel (separadas por tabulação) ou o conteúdo de um arquivo CSV. Com cabeçalho, as colunas são identificadas pelo nome (Descrição, Categoria, Etapa, Código, Unidade, Quantidade, Preço unitário, Total). Sem cabeçalho, use a ordem: <b>Descrição; Unidade; Quantidade; Preço unitário; Categoria; Etapa; Código</b>.</p><p class="ajuda" style="margin:0 0 6px"><b>Planilha SINAPI:</b> aceita também <b>Código; Quantidade</b> (e, opcionalmente, Unidade e Preço) — os itens são resolvidos pelo <b>catálogo de composições</b> (' + catalogo.length + ' composição(ões) cadastrada(s)), usando descrição, unidade, categoria e preço do catálogo.</p><input type="file" id="imp-arq" accept=".csv,.txt,.tsv" style="padding:6px;margin-bottom:8px"><textarea id="imp-txt" rows="9" placeholder="' + esc(exemplo) + '\n\nSINAPI:\n' + esc(exemploNfe) + '" style="width:100%;font-family:ui-monospace,Consolas,monospace;font-size:11px"></textarea><div id="imp-prev" class="ajuda" style="margin-top:6px"></div></div>',
      depois: m => {
        const taEl = m.querySelector('#imp-txt'), prev = m.querySelector('#imp-prev'), arq = m.querySelector('#imp-arq');
        const atualizar = () => {
          const p = parsePlanilha(taEl.value, ctx, catalogo);
          const tot = p.itens.reduce((s, x) => s + x.quantidade * x.preco_unitario, 0);
          prev.innerHTML = taEl.value.trim() ? '<b>' + p.itens.length + ' item(ns) reconhecido(s)</b> · total ' + fmtBRL(tot) + (p.ignoradas ? ' · ' + p.ignoradas + ' linha(s) ignorada(s)' : '') + (p.naoEncontrados.length ? '<br><span style="color:#a15c07">Códigos não encontrados no catálogo (' + p.naoEncontrados.length + '): ' + esc(p.naoEncontrados.slice(0, 12).join(', ')) + (p.naoEncontrados.length > 12 ? '…' : '') + '. Cadastre-os no catálogo ou informe descrição/preço.</span>' : '') : '';
        };
        taEl.addEventListener('input', atualizar);
        arq.addEventListener('change', () => { const f = arq.files && arq.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { taEl.value = String(fr.result || ''); atualizar(); }; fr.readAsText(f, 'utf-8'); });
        atualizar();
      },
      salvar: async m => {
        const p = parsePlanilha(m.querySelector('#imp-txt').value, ctx, catalogo);
        if (!p.itens.length) throw new Error('Nenhum item reconhecido. Verifique as colunas, o separador (; ou tabulação) e o catálogo de composições.');
        let ordem = (ctx.orcamento || []).reduce((mx, x) => Math.max(mx, nnum(x.ordem)), 0);
        for (const it of p.itens) {
          ordem++;
          await P.salvar('orcamento', { obra_id: ctx.obra.id, ordem, descricao: it.descricao, categoria: it.categoria, etapa_id: it.etapa_id, codigo: it.codigo, unidade: it.unidade, quantidade: it.quantidade, preco_unitario: it.preco_unitario });
        }
        toast(p.itens.length + ' item(ns) importado(s).' + (p.naoEncontrados.length ? ' ' + p.naoEncontrados.length + ' código(s) não encontrado(s) no catálogo.' : ''));
        recarregar();
      }
    });
  }

  // ---------- integração com cronograma ----------
  async function gerarPelasEtapas(ctx) {
    const etapas = ctx.etapas || [];
    if (!etapas.length) { alert('Cadastre as etapas do cronograma primeiro.'); return; }
    const existentes = new Set((ctx.orcamento || []).map(i => i.etapa_id).filter(Boolean));
    const faltam = etapas.filter(e => !existentes.has(e.id));
    if (!faltam.length) { alert('Todas as etapas já possuem itens de orçamento vinculados.'); return; }
    if (!confirm('Criar itens de orçamento para ' + faltam.length + ' etapa(s) sem itens vinculados, usando o valor de cada etapa no cronograma?')) return;
    let ordem = (ctx.orcamento || []).reduce((m, x) => Math.max(m, nnum(x.ordem)), 0);
    for (const e of faltam) {
      ordem++;
      await P.salvar('orcamento', { obra_id: ctx.obra.id, etapa_id: e.id, ordem, codigo: '', descricao: e.nome, categoria: categoriaPorTexto(e.nome), unidade: 'vb', quantidade: 1, preco_unitario: r2(valorEtapaLocal(e, ctx.obra)), observacoes: 'Gerado a partir da etapa do cronograma.' });
    }
    toast(faltam.length + ' item(ns) criado(s) a partir das etapas.');
    recarregar();
  }
  async function sincronizarCronograma(ctx) {
    const etapas = ctx.etapas || [];
    if (!etapas.length) { alert('Cadastre etapas no cronograma primeiro.'); return; }
    const itens = ctx.orcamento || [];
    const somaPorEtapa = {};
    itens.forEach(it => { if (it.etapa_id) somaPorEtapa[it.etapa_id] = nnum(somaPorEtapa[it.etapa_id]) + nnum(it.quantidade) * nnum(it.preco_unitario); });
    if (!Object.keys(somaPorEtapa).length) { alert('Vincule os itens do orçamento às etapas (edite o item → Etapa do cronograma).'); return; }
    if (!confirm('Atualizar valor e peso (%) das etapas com base nos itens do orçamento vinculados? As etapas sem itens vinculados mantêm o valor atual.')) return;
    const vals = etapas.map(e => { const s = nnum(somaPorEtapa[e.id]); return { e, v: s > 0 ? s : valorEtapaLocal(e, ctx.obra) }; });
    const base = vals.reduce((s, x) => s + x.v, 0);
    const pesos = vals.map(x => base > 0 ? Math.round(x.v / base * 10000) / 100 : 0);
    if (pesos.length && base > 0) {
      const dif = Math.round((100 - pesos.reduce((s, p) => s + p, 0)) * 100) / 100;
      if (Math.abs(dif) >= 0.01) {
        let mi = 0; for (let i = 1; i < vals.length; i++) if (vals[i].v > vals[mi].v) mi = i;
        pesos[mi] = Math.round((pesos[mi] + dif) * 100) / 100;
      }
    }
    for (let i = 0; i < vals.length; i++) {
      const e = vals[i].e, novoV = r2(vals[i].v), novoP = pesos[i];
      if (Math.abs(nnum(e.valor) - novoV) > 0.001 || Math.abs(nnum(e.peso) - novoP) > 0.001) {
        await P.salvar('etapas', Object.assign({}, e, { valor: novoV, peso: novoP, data_inicio: e.data_inicio || null, data_fim: e.data_fim || null }));
      }
    }
    toast('Cronograma sincronizado com o orçamento.');
    recarregar();
  }
  async function criarEtapasCategorias(ctx) {
    if ((ctx.etapas || []).length) { alert('A obra já possui etapas. Use "Sincronizar valores das etapas".'); return; }
    const calc = calcOrcamento(ctx.orcamento || [], ctx.obra);
    const cats = calc.porCategoria.filter(c => c.total > 0);
    if (!cats.length) { alert('Cadastre itens no orçamento primeiro.'); return; }
    if (!confirm('Criar ' + cats.length + ' etapa(s) no cronograma a partir das categorias do orçamento?')) return;
    const pesos = cats.map(c => calc.custoDireto > 0 ? Math.round(c.total / calc.custoDireto * 10000) / 100 : 0);
    const dif = Math.round((100 - pesos.reduce((s, p) => s + p, 0)) * 100) / 100;
    if (Math.abs(dif) >= 0.01 && pesos.length) pesos[0] = Math.round((pesos[0] + dif) * 100) / 100;
    let i = 0;
    for (const c of cats) {
      const r = await P.salvar('etapas', { obra_id: ctx.obra.id, ordem: ++i, nome: c.categoria, peso: pesos[i - 1], valor: r2(c.total), data_inicio: null, data_fim: null, pct_executado: 0, observacoes: 'Criada a partir do orçamento.' });
      const etapaId = r.item && r.item.id;
      if (etapaId) {
        for (const it of (ctx.orcamento || [])) {
          if (!it.etapa_id && (it.categoria || 'Outros') === c.categoria) await P.salvar('orcamento', Object.assign({}, it, { etapa_id: etapaId }));
        }
      }
    }
    toast(cats.length + ' etapa(s) criada(s) a partir do orçamento.');
    recarregar();
  }

  // ---------- catálogo de composições (global do escritório) ----------
  const FONTES_CAT = ['SINAPI', 'Própria', 'CUB', 'SBC', 'Outra'];
  function parseInsumosTexto(texto) {
    return String(texto || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const p = l.includes(';') ? l.split(';') : l.split('\t');
      const codigo = String(p[0] || '').trim(), descricao = String(p[1] || '').trim(), unidade = String(p[2] || '').trim() || 'un';
      const coef = parseNumBR(p[3]), preco = parseNumBR(p[4]);
      if (!descricao && !codigo) return null;
      return { codigo, descricao: descricao || codigo, unidade, coeficiente: coef == null ? 1 : coef, preco_unitario: preco == null ? 0 : preco };
    }).filter(Boolean);
  }
  const custoInsumos = ins => (ins || []).reduce((s, i) => s + nnum(i.coeficiente) * nnum(i.preco_unitario), 0);
  const insumosTexto = ins => (ins || []).map(i => [i.codigo || '', i.descricao || '', i.unidade || '', String(i.coeficiente == null ? '' : i.coeficiente).replace('.', ','), String(i.preco_unitario == null ? '' : i.preco_unitario).replace('.', ',')].join(';')).join('\n');
  async function carregarCatalogo(box, ctx) {
    const alvo = box.querySelector('#orc-cat-box'); if (!alvo) return;
    let res;
    try { res = await P.listar('catalogo'); } catch (e) { res = { lista: P.cache('catalogo') || [] }; }
    if (!document.body.contains(alvo)) return;
    const lista = (res.lista || []).slice().sort((a, b) => String(a.categoria || '').localeCompare(String(b.categoria || ''), 'pt-BR') || String(a.descricao || '').localeCompare(String(b.descricao || ''), 'pt-BR'));
    const count = box.querySelector('#orc-cat-count'); if (count) count.textContent = lista.length + ' composição(ões)';
    const pintar = () => {
      const term = String((alvo.querySelector('#orc-cat-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(c => !term || [c.codigo, c.descricao, c.categoria, c.unidade, c.fonte, c.observacoes].join(' ').toLowerCase().includes(term));
      const listEl = alvo.querySelector('#orc-cat-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhuma composição encontrada' : 'Catálogo vazio', lista.length ? 'Ajuste a busca.' : 'Cadastre composições próprias ou referências SINAPI/CUB para reutilizar rapidamente no orçamento das obras.', lista.length ? '' : '<button type="button" data-cat-novo>+ Nova composição</button>');
        const b = listEl.querySelector('[data-cat-novo]'); if (b) b.onclick = () => abrirCatalogoModal(ctx, null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Código</th><th>Descrição</th><th>Categoria</th><th>Un.</th><th style="text-align:right">Preço unit.</th><th>Fonte</th><th></th></tr></thead><tbody>' + filtrada.map(c => { const ins = Array.isArray(c.insumos) ? c.insumos : []; const subTxt = [c.observacoes, ins.length ? ins.length + ' insumo(s) — custo ' + fmtBRL(custoInsumos(ins)) : ''].filter(Boolean).join(' · '); return '<tr><td>' + esc(c.codigo || '—') + '</td><td><div class="row-title">' + esc(c.descricao || '—') + '</div>' + (subTxt ? '<div class="row-sub">' + esc(subTxt) + '</div>' : '') + '</td><td>' + esc(c.categoria || '—') + '</td><td>' + esc(c.unidade || '—') + '</td><td style="text-align:right">' + fmtBRL(nnum(c.preco_unitario)) + '</td><td>' + esc(c.fonte || '—') + '</td><td><div class="row-actions"><button type="button" data-cat-usar="' + esc(c.id) + '">Usar no orçamento</button><button type="button" class="sec" data-cat-edit="' + esc(c.id) + '">Editar</button><button type="button" class="btn-danger" data-cat-del="' + esc(c.id) + '">Excluir</button></div></td></tr>'; }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.catUsar) {
          const c = lista.find(x => x.id === b.dataset.catUsar); if (!c) return;
          abrirItemModal(ctx, { descricao: c.descricao, categoria: CAT_NOMES.includes(c.categoria) ? c.categoria : 'Outros', unidade: c.unidade || 'un', preco_unitario: nnum(c.preco_unitario), codigo: c.codigo || '' });
        }
        if (b.dataset.catEdit) abrirCatalogoModal(ctx, lista.find(x => x.id === b.dataset.catEdit));
        if (b.dataset.catDel) { if (!confirm('Excluir esta composição do catálogo?')) return; await P.excluir('catalogo', b.dataset.catDel); toast('Composição excluída.'); carregarCatalogo(box, ctx); }
      };
    };
    alvo.innerHTML = '<div class="orcf-acoes" style="border-top:0"><div class="search" style="flex:1 1 260px;max-width:420px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="orc-cat-busca" type="text" placeholder="Buscar no catálogo por código, descrição, categoria…"></div></div><div id="orc-cat-lista"></div>';
    alvo.querySelector('#orc-cat-busca').addEventListener('input', pintar);
    pintar();
    const btnNovo = box.querySelector('#orc-cat-novo'); if (btnNovo) btnNovo.onclick = () => abrirCatalogoModal(ctx, null);
    const btnImp = box.querySelector('#orc-cat-import'); if (btnImp) btnImp.onclick = () => abrirImportarCatalogo(ctx);
  }
  function abrirCatalogoModal(ctx, c) {
    c = c || {};
    const unAtual = c.unidade || 'un';
    const unidades = UNIDADES.includes(unAtual) ? UNIDADES : [unAtual].concat(UNIDADES);
    const catAtual = CAT_NOMES.includes(c.categoria) ? c.categoria : 'Outros';
    abrirModal({
      kicker: 'Catálogo de composições', titulo: c.id ? 'Editar composição' : 'Nova composição', salvar: c.id ? 'Salvar alterações' : 'Adicionar ao catálogo',
      corpo: inp('Descrição do serviço *', 'f-desc', c.descricao, null, 'full') +
        sel('Categoria (grupo CEF)', 'f-cat', catAtual, CAT_NOMES) + sel('Fonte', 'f-fonte', c.fonte || 'Própria', FONTES_CAT) +
        inp('Código / referência (SINAPI, SBC, própria…)', 'f-cod', c.codigo) + sel('Unidade', 'f-un', unAtual, unidades) +
        inp('Preço unitário (R$) *', 'f-preco', c.preco_unitario != null ? c.preco_unitario : '', { type: 'number', extra: 'step="any" min="0"' }) +
        ta('Insumos da composição (opcional — um por linha: código;descrição;unidade;coeficiente;preço)', 'f-insumos', insumosTexto(c.insumos), 'full') +
        ta('Observações', 'f-obs', c.observacoes, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe a descrição da composição.');
        const preco = num(val(m, 'f-preco')); if (preco == null || preco < 0) throw new Error('Informe o preço unitário.');
        const r = await P.salvar('catalogo', { id: c.id, codigo: val(m, 'f-cod'), descricao: desc, categoria: val(m, 'f-cat'), fonte: val(m, 'f-fonte'), unidade: val(m, 'f-un'), preco_unitario: preco, insumos: parseInsumosTexto((m.querySelector('#f-insumos') || {}).value || ''), observacoes: val(m, 'f-obs') });
        toast(r.sincronizado ? 'Composição salva e sincronizada.' : 'Composição salva neste navegador.');
        const box = document.getElementById('obr-aba'); if (box && ctx) carregarCatalogo(box, ctx);
      }
    });
  }
  function parseCatalogo(texto) {
    const linhas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.replace(/^\uFEFF/, '').trim()).filter(Boolean);
    const out = { itens: [], ignoradas: 0 }; if (!linhas.length) return out;
    const delim = linhas.some(l => l.includes('\t')) ? '\t' : (linhas.some(l => l.includes(';')) ? ';' : ',');
    const rows = linhas.map(l => splitLinha(l, delim));
    const hdr = rows[0].map(x => normTxt(x));
    const acha = (arr) => hdr.findIndex(h => arr.includes(h));
    const sinon = { codigo: ['codigo', 'cod', 'referencia'], descricao: ['descricao', 'desc', 'servico', 'item', 'composicao'], unidade: ['unidade', 'un', 'und'], preco: ['preco', 'preco unitario', 'valor', 'pu', 'valor unitario'], categoria: ['categoria', 'grupo', 'grupo cef'], fonte: ['fonte', 'banco', 'origem'] };
    const mapa = {}; let ini = 0;
    if (acha(sinon.descricao) >= 0 && acha(sinon.preco) >= 0) { Object.keys(sinon).forEach(k => { const i = acha(sinon[k]); if (i >= 0) mapa[k] = i; }); ini = 1; }
    else { mapa.codigo = 0; mapa.descricao = 1; mapa.unidade = 2; mapa.preco = 3; mapa.categoria = 4; mapa.fonte = 5; }
    for (let r = ini; r < rows.length; r++) {
      const cols = rows[r]; const g = k => (mapa[k] != null && cols[mapa[k]] != null) ? String(cols[mapa[k]]).trim() : '';
      const desc = g('descricao'); const preco = parseNumBR(g('preco'));
      if (!desc || preco == null) { out.ignoradas++; continue; }
      const catTxt = g('categoria'); const fonte = g('fonte');
      out.itens.push({ codigo: g('codigo'), descricao: desc, unidade: g('unidade') || 'un', preco_unitario: r2(preco), categoria: catTxt ? categoriaDe(catTxt) : categoriaPorTexto(desc), fonte: FONTES_CAT.find(f => normTxt(f) === normTxt(fonte)) || (fonte || 'Própria') });
    }
    return out;
  }
  function abrirImportarCatalogo(ctx) {
    const exemplo = 'Código;Descrição;Unidade;Preço;Categoria;Fonte\n93364;Fundação em estacas broca;m;85,00;Fundação;SINAPI\nPR-001;Alvenaria de bloco cerâmico;m²;72,50;Alvenaria / paredes;Própria';
    abrirModal({
      kicker: 'Catálogo de composições', titulo: 'Importar composições (CSV ou Excel)', salvar: 'Importar',
      corpo: '<div class="full"><p class="ajuda" style="margin:0 0 6px">Cole as linhas copiadas do Excel ou o conteúdo de um CSV. Com cabeçalho, as colunas são identificadas pelo nome (Código, Descrição, Unidade, Preço, Categoria, Fonte). Sem cabeçalho, use a ordem: <b>Código; Descrição; Unidade; Preço; Categoria; Fonte</b>.</p><textarea id="imp-cat" rows="8" placeholder="' + esc(exemplo) + '" style="width:100%;font-family:ui-monospace,Consolas,monospace;font-size:11px"></textarea><div id="imp-cat-prev" class="ajuda" style="margin-top:6px"></div></div>',
      depois: m => {
        const taEl = m.querySelector('#imp-cat'), prev = m.querySelector('#imp-cat-prev');
        const at = () => { const p = parseCatalogo(taEl.value); prev.innerHTML = taEl.value.trim() ? '<b>' + p.itens.length + ' composição(ões) reconhecida(s)</b>' + (p.ignoradas ? ' · ' + p.ignoradas + ' linha(s) ignorada(s)' : '') : ''; };
        taEl.addEventListener('input', at); at();
      },
      salvar: async m => {
        const p = parseCatalogo(m.querySelector('#imp-cat').value);
        if (!p.itens.length) throw new Error('Nenhuma composição reconhecida. Verifique as colunas e o separador (; ou tabulação).');
        for (const it of p.itens) await P.salvar('catalogo', it);
        toast(p.itens.length + ' composição(ões) importada(s).');
        const box = document.getElementById('obr-aba'); if (box && ctx) carregarCatalogo(box, ctx);
      }
    });
  }

  // ---------- referências CUB / SINAPI ----------
  async function carregarRefs(box, ctx) {
    const alvo = box.querySelector('#orc-ref-box'); if (!alvo) return;
    try {
      const r = await fetch('indices.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const ind = await r.json();
      if (!document.body.contains(alvo)) return;
      const area = nnum(ctx.imovel && ctx.imovel.area_construida);
      const cub = ind.cub || {};
      const res = (cub.residencial || {}).normal || (cub.residencial || {}).baixo || {};
      const cubProj = (cub.projeto_padrao && res[cub.projeto_padrao]) ? cub.projeto_padrao : (Object.keys(res)[0] || '');
      const cubVal = nnum(res[cubProj]);
      const sin = ind.sinapi || {};
      const sinCom = nnum(sin.com_desoneracao && sin.com_desoneracao.valor_m2);
      const sinSem = nnum(sin.sem_desoneracao && sin.sem_desoneracao.valor_m2);
      const cards = [];
      const addCard = (titulo, sub, valM2, chave) => {
        if (valM2 <= 0) return;
        cards.push('<div class="orcf-ref"><div class="stat-label">' + esc(titulo) + '</div><div class="orcf-ref-val">' + fmtBRL(valM2) + ' /m²</div><div class="stat-note">' + esc(sub) + '</div>' + (area > 0 ? '<div class="orcf-ref-tot">Área ' + fmtNum(area, 2) + ' m² → <b>' + fmtBRL(valM2 * area) + '</b></div>' : '') + '<button type="button" class="sec" data-ref="' + chave + '">Adicionar como item</button></div>');
      };
      addCard('CUB ' + cubProj + ' — ' + (cub.fonte || 'CUB'), (cub.mes || '') + (area > 0 ? '' : ' · informe a área construída no imóvel para ver o total'), cubVal, 'cub');
      addCard('SINAPI ' + (sin.estado || '') + ' — com desoneração', (sin.mes || '') + ' · ' + (sin.fonte || 'SINAPI'), sinCom, 'sin_com');
      addCard('SINAPI ' + (sin.estado || '') + ' — sem desoneração', (sin.mes || '') + ' · ' + (sin.fonte || 'SINAPI'), sinSem, 'sin_sem');
      if (!cards.length) { alvo.innerHTML = ''; return; }
      alvo.innerHTML = '<div class="orcf-refs">' + cards.join('') + '</div><p class="ajuda" style="padding:0 16px 12px;margin:0">Valores de referência do mês publicado em <code>indices.json</code> (CUB Sinduscon-MG e SINAPI/IBGE). “Adicionar como item” abre o cadastro de item preenchido — confira categoria, área e preço antes de salvar.</p>';
      alvo.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => {
        const k = b.dataset.ref;
        if (k === 'cub') abrirItemModal(ctx, { descricao: 'Construção — referência CUB ' + cubProj + ' (' + (cub.mes || '') + ')', categoria: 'Outros', unidade: 'm²', quantidade: area || '', preco_unitario: cubVal, codigo: 'CUB ' + cubProj });
        else abrirItemModal(ctx, { descricao: 'Construção — referência SINAPI ' + (sin.estado || '') + ' (' + (sin.mes || '') + ') ' + (k === 'sin_com' ? 'com' : 'sem') + ' desoneração', categoria: 'Outros', unidade: 'm²', quantidade: area || '', preco_unitario: k === 'sin_com' ? sinCom : sinSem, codigo: 'SINAPI' });
      });
    } catch (e) {
      alvo.innerHTML = '<div class="ajuda" style="padding:12px 16px;margin:0">Não foi possível carregar as referências CUB/SINAPI (indices.json).</div>';
    }
  }

  // ==========================================================================
  // ABA FINANCEIRO
  // ==========================================================================
  function renderFinanceiro(box, ctx) {
    const fin = calcFinanceiro(ctx);
    const contrato = fin.contrato, orc = fin.orc;
    const etapas = ctx.etapas || [];
    const nomeEtapa = id => { const e = etapas.find(x => x.id === id); return e ? e.nome : ''; };
    const aditivos = (ctx.aditivos || []).slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    const todosLanc = (ctx.lancamentos || []).slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    const filtrados = todosLanc.filter(l => filtroFin === 'todos' || (filtroFin === 'despesas' ? l.tipo === 'Despesa' : l.tipo === 'Receita'));

    let html = '<div class="stats">' +
      '<div class="stat"><div class="stat-label">Contrato atualizado</div><div class="stat-value" style="font-size:19px">' + fmtBRL(contrato.atualizado) + '</div><div class="stat-note">' + (contrato.aditivosValor ? 'original ' + fmtBRL(contrato.original) + (contrato.aditivosValor >= 0 ? ' + aditivos ' : ' − aditivos ') + fmtBRL(Math.abs(contrato.aditivosValor)) : 'sem aditivos aprovados') + '</div></div>' +
      '<div class="stat"><div class="stat-label">Recebido</div><div class="stat-value" style="font-size:19px">' + fmtBRL(fin.recebido) + '</div><div class="stat-note">a receber: ' + fmtBRL(fin.aReceber) + '</div></div>' +
      '<div class="stat"><div class="stat-label">Despesas pagas</div><div class="stat-value" style="font-size:19px">' + fmtBRL(fin.despPagas) + '</div><div class="stat-note">a pagar: ' + fmtBRL(fin.despAPagar) + ' · pedidos: ' + fmtBRL(fin.comprasPedido) + '</div></div>' +
      '<div class="stat"><div class="stat-label">Saldo em caixa</div><div class="stat-value" style="font-size:19px">' + fmtBRL(fin.saldoCaixa) + '</div><div class="stat-note">resultado previsto: ' + fmtBRL(fin.resultadoPrev) + '</div></div>' +
      '</div>';

    // orçamento × realizado
    const orcEtapa = {}; (ctx.orcamento || []).forEach(it => { if (it.etapa_id) orcEtapa[it.etapa_id] = nnum(orcEtapa[it.etapa_id]) + nnum(it.quantidade) * nnum(it.preco_unitario); });
    const despEtapa = {}; todosLanc.filter(l => l.tipo === 'Despesa' && l.status !== 'Cancelado').forEach(l => { const k = l.etapa_id || ''; despEtapa[k] = nnum(despEtapa[k]) + nnum(l.valor); });
    let htmlOrc = '<div class="panel"><div class="panel-toolbar"><strong>Orçamento × realizado</strong><span class="panel-count">' + (orc.custoDireto > 0 ? 'orçamento ' + fmtBRL(orc.totalBdi) + ' · despesas ' + fmtBRL(fin.despTotais) : 'sem orçamento cadastrado') + '</span></div>';
    if (orc.custoDireto > 0) {
      const consumido = fin.consumidoPct == null ? 0 : fin.consumidoPct;
      const saldoOrc = r2(orc.totalBdi - fin.despTotais);
      htmlOrc += '<div class="orcf-resumo-linha"><span>Orçamento (com BDI ' + fmtNum(orc.bdi, 2) + '%): <b>' + fmtBRL(orc.totalBdi) + '</b></span><span>Despesas comprometidas: <b>' + fmtBRL(fin.despTotais) + '</b></span><span>Consumido: <b>' + fmtNum(consumido, 1) + '%</b></span><span>Saldo orçamentário: <b>' + fmtBRL(saldoOrc) + '</b></span></div><div style="padding:0 16px 12px"><div class="orcf-bar" style="height:10px"><i style="width:' + Math.min(100, Math.max(0, consumido)).toFixed(1) + '%;' + (consumido > 100 ? 'background:#b54708' : '') + '"></i></div></div>';
      const rows = [];
      etapas.forEach(e => { const o = r2(nnum(orcEtapa[e.id])), d = r2(nnum(despEtapa[e.id])); if (o > 0 || d > 0) rows.push({ nome: e.nome || '—', o, d }); });
      const oSem = r2(orc.semEtapa), dSem = r2(nnum(despEtapa['']));
      if (oSem > 0 || dSem > 0) rows.push({ nome: 'Sem etapa vinculada', o: oSem, d: dSem });
      if (rows.length) htmlOrc += '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Etapa</th><th style="text-align:right">Orçado</th><th style="text-align:right">Realizado</th><th style="text-align:right">% consumido</th><th style="text-align:right">Saldo</th></tr></thead><tbody>' +
        rows.map(x => { const p = x.o > 0 ? x.d / x.o * 100 : null; return '<tr><td>' + esc(x.nome) + '</td><td style="text-align:right">' + (x.o > 0 ? fmtBRL(x.o) : '—') + '</td><td style="text-align:right">' + (x.d > 0 ? fmtBRL(x.d) : '—') + '</td><td style="text-align:right">' + (p == null ? '—' : fmtNum(p, 1) + '%') + '</td><td style="text-align:right">' + (x.o > 0 ? fmtBRL(x.o - x.d) : '—') + '</td></tr>'; }).join('') +
        '</tbody></table></div>';
    } else {
      htmlOrc += '<div class="orcf-nota">Sem orçamento cadastrado. Cadastre os itens na aba <b>Orçamento</b> para comparar orçado × realizado por etapa.</div>';
    }
    if (fin.medido > 0) htmlOrc += '<div class="orcf-resumo-linha orcf-resumo-linha2"><span>Medido acumulado (medições): <b>' + fmtBRL(fin.medido) + '</b></span><span>Recebido: <b>' + fmtBRL(fin.recebido) + '</b></span><span>A receber por medições: <b>' + fmtBRL(fin.medido - fin.recebido) + '</b></span></div>';
    htmlOrc += '</div>';

    // aditivos
    let htmlAdt = '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Aditivos e reajustes (contrato)</strong><span class="panel-count">' + aditivos.length + ' registro(s)</span><button type="button" id="adt-novo" style="margin-left:10px">+ Novo aditivo</button></div>';
    htmlAdt += '<div class="orcf-resumo-linha"><span>Contrato: <b>' + fmtBRL(contrato.original) + '</b></span><span>Aditivos aprovados: <b>' + fmtBRL(contrato.aditivosValor) + '</b></span><span>Contrato atualizado: <b>' + fmtBRL(contrato.atualizado) + '</b></span><span>Prazo: <b>' + esc([ctx.obra.data_inicio ? dataBR(ctx.obra.data_inicio) : '', contrato.prazoAtualizado ? dataBR(contrato.prazoAtualizado) : '—'].filter(Boolean).join(' a ')) + '</b>' + (contrato.aditivosDias ? ' (' + (contrato.aditivosDias > 0 ? '+' : '') + contrato.aditivosDias + ' dia(s))' : '') + '</span></div>';
    if (!aditivos.length) htmlAdt += vazio('Nenhum aditivo registrado', 'Registre aditivos de valor, prazo, reajuste ou supressão. Somente aditivos com status “Aprovado” alteram o contrato atualizado.', '<button type="button" id="adt-novo2">+ Novo aditivo</button>');
    else htmlAdt += '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Descrição</th><th style="text-align:right">Valor</th><th style="text-align:right">Dias</th><th>Status</th><th></th></tr></thead><tbody>' +
      aditivos.map(a => { const st = aditivoStatus(a.status); return '<tr><td>' + esc(a.numero || '—') + '</td><td>' + esc(a.tipo || '—') + '</td><td>' + esc(dataBR(a.data)) + '</td><td>' + esc(a.descricao || '—') + '</td><td style="text-align:right">' + (nnum(a.valor) !== 0 ? fmtBRL(nnum(a.valor)) : '—') + '</td><td style="text-align:right">' + (nnum(a.dias) !== 0 ? (nnum(a.dias) > 0 ? '+' : '') + nnum(a.dias) : '—') + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions"><button type="button" class="sec" data-adt-edit="' + esc(a.id) + '">Editar</button><button type="button" class="btn-danger" data-adt-del="' + esc(a.id) + '">Excluir</button></div></td></tr>'; }).join('') +
      '</tbody></table></div>';
    htmlAdt += '</div>';

    // lançamentos
    let htmlLct = '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Lançamentos financeiros</strong><span class="panel-count">' + filtrados.length + ' de ' + todosLanc.length + ' lançamento(s)</span><select id="fin-filtro" aria-label="Filtrar lançamentos"><option value="todos"' + (filtroFin === 'todos' ? ' selected' : '') + '>Todos</option><option value="despesas"' + (filtroFin === 'despesas' ? ' selected' : '') + '>Despesas</option><option value="receitas"' + (filtroFin === 'receitas' ? ' selected' : '') + '>Receitas</option></select><button type="button" id="lct-novo" style="margin-left:10px">+ Novo lançamento</button></div>' +
      '<div class="orcf-acoes"><button type="button" class="sec" id="fin-print">Imprimir / PDF</button><button type="button" class="sec" id="fin-word">Word (.doc)</button><button type="button" class="sec" id="fin-xls">Excel (.xls)</button></div>';
    if (!todosLanc.length) htmlLct += vazio('Nenhum lançamento registrado', 'Registre receitas (recebimentos de medições, adiantamentos) e despesas (materiais, mão de obra, equipamentos, pedidos/compras) para acompanhar o caixa e a prestação de contas.', '<button type="button" id="lct-novo2">+ Novo lançamento</button>');
    else if (!filtrados.length) htmlLct += vazio('Nenhum lançamento neste filtro', 'Altere o filtro para ver todos os lançamentos.', '');
    else htmlLct += '<div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th>Etapa</th><th style="text-align:right">Valor</th><th>Status</th><th></th></tr></thead><tbody>' +
      filtrados.map(l => {
        const st = statusInfo(l);
        const sub = [l.fornecedor, l.documento ? 'Doc. ' + l.documento : '', l.forma_pagamento, l.origem === 'medicao' ? 'gerado pela medição' : '', l.observacoes].filter(Boolean).join(' · ');
        return '<tr><td>' + esc(dataBR(l.data)) + '</td><td>' + esc(l.tipo || '—') + '</td><td>' + esc(l.categoria || '—') + '</td><td><div class="row-title">' + esc(l.descricao || '—') + '</div>' + (sub ? '<div class="row-sub">' + esc(sub) + '</div>' : '') + '</td><td>' + esc(l.etapa_id ? nomeEtapa(l.etapa_id) : '—') + '</td><td style="text-align:right;color:' + (l.tipo === 'Receita' ? '#23543d' : 'inherit') + ';font-weight:600">' + (l.tipo === 'Receita' ? '+' : '−') + ' ' + fmtBRL(Math.abs(nnum(l.valor))) + '</td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions"><button type="button" class="sec" data-lct-edit="' + esc(l.id) + '">Editar</button><button type="button" class="btn-danger" data-lct-del="' + esc(l.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
    htmlLct += '</div>';

    // despesas por categoria
    let htmlCat = '';
    if (fin.porCategoriaDespesa.length) {
      htmlCat = '<div class="panel orcf-secao"><div class="panel-toolbar"><strong>Despesas por categoria</strong><span class="panel-count">Total ' + fmtBRL(fin.despTotais) + '</span></div><div class="table-wrap"><table class="data-table orcf-tabela"><thead><tr><th>Categoria</th><th style="text-align:right">Total</th><th style="text-align:right">%</th><th style="width:22%"></th></tr></thead><tbody>' +
        fin.porCategoriaDespesa.map(c => '<tr><td>' + esc(c.categoria) + '</td><td style="text-align:right">' + fmtBRL(c.total) + '</td><td style="text-align:right">' + fmtNum(c.pct, 1) + '%</td><td><div class="orcf-bar"><i style="width:' + Math.min(100, Math.max(0, c.pct)).toFixed(1) + '%"></i></div></td></tr>').join('') +
        '</tbody></table></div></div>';
    }

    box.innerHTML = html + htmlOrc + htmlAdt + htmlLct + htmlCat;

    // handlers
    box.querySelectorAll('#adt-novo, #adt-novo2').forEach(b => b.onclick = () => abrirAditivoModal(ctx, null));
    box.querySelectorAll('[data-adt-edit]').forEach(b => b.onclick = () => abrirAditivoModal(ctx, aditivos.find(x => x.id === b.dataset.adtEdit)));
    box.querySelectorAll('[data-adt-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este aditivo?')) return; await P.excluir('aditivos', b.dataset.adtDel); toast('Aditivo excluído.'); recarregar(); });
    box.querySelectorAll('#lct-novo, #lct-novo2').forEach(b => b.onclick = () => abrirLancamentoModal(ctx, null));
    box.querySelectorAll('[data-lct-edit]').forEach(b => b.onclick = () => abrirLancamentoModal(ctx, todosLanc.find(x => x.id === b.dataset.lctEdit)));
    box.querySelectorAll('[data-lct-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este lançamento?')) return; await P.excluir('lancamentos', b.dataset.lctDel); toast('Lançamento excluído.'); recarregar(); });
    const selF = box.querySelector('#fin-filtro'); if (selF) selF.onchange = () => { filtroFin = selF.value; renderFinanceiro(box, ctx); };
    const fpr = box.querySelector('#fin-print'); if (fpr) fpr.onclick = () => imprimir(prestacaoHtml(ctx));
    const fwd = box.querySelector('#fin-word'); if (fwd) fwd.onclick = () => wordDoc('Financeiro-' + slug(ctx.obra.nome), prestacaoHtml(ctx));
    const fxl = box.querySelector('#fin-xls'); if (fxl) fxl.onclick = () => excelDoc('Financeiro-' + slug(ctx.obra.nome), prestacaoXlsHtml(ctx));
  }

  function abrirAditivoModal(ctx, a) {
    a = a || {};
    const prox = (ctx.aditivos || []).reduce((m, x) => Math.max(m, nnum(x.numero)), 0) + 1;
    abrirModal({
      kicker: 'Financeiro — Contrato', titulo: a.id ? 'Editar aditivo' : 'Novo aditivo', salvar: a.id ? 'Salvar alterações' : 'Adicionar aditivo',
      corpo: inp('Número', 'f-num', a.id ? a.numero : prox, { type: 'number', extra: 'step="1" min="1"' }) +
        sel('Tipo', 'f-tipo', a.tipo || 'Aditivo de valor', TIPOS_ADITIVO) +
        inp('Data', 'f-data', a.data || hojeISO(), { type: 'date' }) +
        sel('Status', 'f-status', a.status || 'Aprovado', STATUS_ADITIVO) +
        inp('Valor do aditivo (R$) — negativo para supressão', 'f-valor', a.valor != null ? a.valor : '', { type: 'number', extra: 'step="any"' }) +
        inp('Dias de prorrogação (negativo para reduzir)', 'f-dias', a.dias != null ? a.dias : '', { type: 'number', extra: 'step="1"' }) +
        ta('Descrição / objeto do aditivo *', 'f-desc', a.descricao, 'full') + ta('Observações', 'f-obs', a.observacoes, 'full'),
      salvar: async m => {
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Descreva o aditivo.');
        const r = await P.salvar('aditivos', {
          id: a.id, obra_id: ctx.obra.id, numero: nnum(num(val(m, 'f-num'))) || prox, tipo: val(m, 'f-tipo'),
          data: val(m, 'f-data') || null, status: val(m, 'f-status'),
          valor: nnum(num(val(m, 'f-valor'))), dias: nnum(num(val(m, 'f-dias'))),
          descricao: desc, observacoes: val(m, 'f-obs')
        });
        toast(r.sincronizado ? 'Aditivo salvo e sincronizado.' : 'Aditivo salvo neste navegador.');
        recarregar();
      }
    });
  }

  function abrirLancamentoModal(ctx, l) {
    l = l || {};
    const tipo0 = l.tipo || 'Despesa';
    const cats0 = tipo0 === 'Receita' ? CAT_RECEITA : CAT_DESPESA;
    const cat0 = l.categoria && cats0.includes(l.categoria) ? l.categoria : cats0[0];
    const statusBase = tipo => tipo === 'Receita' ? STATUS_RECEITA : STATUS_DESPESA;
    const st0 = l.status && statusBase(tipo0).some(o => o.v === l.status) ? l.status : 'Pago';
    const etapaOpts = [{ v: '', t: '— sem vínculo —' }].concat((ctx.etapas || []).map(x => ({ v: x.id, t: x.nome || 'Etapa' })));
    abrirModal({
      kicker: 'Financeiro', titulo: l.id ? 'Editar lançamento' : 'Novo lançamento', salvar: l.id ? 'Salvar alterações' : 'Registrar lançamento',
      corpo: sel('Tipo *', 'f-tipo', tipo0, ['Despesa', 'Receita']) +
        sel('Categoria', 'f-cat', cat0, cats0) +
        inp('Descrição *', 'f-desc', l.descricao, null, 'full') +
        inp('Data *', 'f-data', l.data || hojeISO(), { type: 'date' }) +
        inp('Valor (R$) *', 'f-valor', l.valor != null ? l.valor : '', { type: 'number', extra: 'step="any" min="0"' }) +
        sel('Status', 'f-status', st0, statusBase(tipo0)) +
        sel('Forma de pagamento', 'f-forma', l.forma_pagamento || 'PIX', FORMAS) +
        inp('Fornecedor / cliente', 'f-forn', l.fornecedor) +
        inp('Documento (NF / recibo / pedido)', 'f-doc', l.documento) +
        sel('Etapa do cronograma', 'f-etapa', l.etapa_id || '', etapaOpts) +
        ta('Observações', 'f-obs', l.observacoes, 'full'),
      depois: m => {
        const tipoEl = m.querySelector('#f-tipo');
        tipoEl.addEventListener('change', () => {
          const t = tipoEl.value;
          const catEl = m.querySelector('#f-cat'); const catAtual = catEl.value;
          const cats = t === 'Receita' ? CAT_RECEITA : CAT_DESPESA;
          catEl.innerHTML = cats.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
          catEl.value = cats.includes(catAtual) ? catAtual : cats[0];
          const stEl = m.querySelector('#f-status'); const stAtual = stEl.value;
          const opts = statusBase(t);
          stEl.innerHTML = opts.map(o => '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>').join('');
          if (!opts.some(o => o.v === stAtual)) stEl.value = 'Pago';
        });
      },
      salvar: async m => {
        const tipo = val(m, 'f-tipo');
        const desc = val(m, 'f-desc'); if (!desc) throw new Error('Informe a descrição do lançamento.');
        const data = val(m, 'f-data'); if (!data) throw new Error('Informe a data do lançamento.');
        const valor = num(val(m, 'f-valor')); if (valor == null || valor <= 0) throw new Error('Informe um valor maior que zero.');
        const r = await P.salvar('lancamentos', {
          id: l.id, obra_id: ctx.obra.id, etapa_id: val(m, 'f-etapa') || null, tipo,
          categoria: val(m, 'f-cat'), descricao: desc, data, valor,
          status: val(m, 'f-status'), forma_pagamento: val(m, 'f-forma'),
          fornecedor: val(m, 'f-forn'), documento: val(m, 'f-doc'), observacoes: val(m, 'f-obs')
        });
        toast(r.sincronizado ? 'Lançamento salvo e sincronizado.' : 'Lançamento salvo neste navegador.');
        recarregar();
      }
    });
  }

  // ==========================================================================
  // DOCUMENTOS (PDF / Word / Excel)
  // ==========================================================================
  const linhaInfo = (k, v) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v == null || v === '' ? '—' : v) + '</td></tr>';
  const WORD_CSS = 'body{font-family:Calibri,Arial,sans-serif;font-size:10pt;color:#111} h1{font-size:15pt;color:#141416;margin:0 0 4px} h2{font-size:11.5pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:14px 0 6px} table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;font-size:8.5pt} th{background:#141416;color:#fff} .op-meta{color:#555;font-size:8pt}';
  function wordDoc(nome, bodyHtml) {
    try {
      const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(nome) + '</title><style>' + WORD_CSS + '</style></head><body>' + bodyHtml + '</body></html>';
      baixarArquivo(nome + '.doc', '\ufeff' + doc, 'application/msword');
      toast('Word exportado (.doc).');
    } catch (e) { alert('Não foi possível exportar o Word: ' + e.message); }
  }
  const XLS_CSS = 'td,th{border:1px solid #999;padding:3px 6px;font-family:Arial;font-size:10pt;vertical-align:top} th{background:#141416;color:#fff} .tit{font-size:14pt;font-weight:bold;color:#141416} .sub{font-size:9pt;color:#555}';
  function excelDoc(nome, bodyHtml) {
    try {
      const doc = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>' + XLS_CSS + '</style></head><body>' + bodyHtml + '</body></html>';
      baixarArquivo(nome + '.xls', '\ufeff' + doc, 'application/vnd.ms-excel');
      toast('Excel exportado (.xls).');
    } catch (e) { alert('Não foi possível exportar o Excel: ' + e.message); }
  }

  function orcamentoHtml(ctx) {
    const itens = (ctx.orcamento || []).slice().sort((a, b) => nnum(a.ordem) - nnum(b.ordem) || String(a.descricao || '').localeCompare(String(b.descricao || '')));
    const calc = calcOrcamento(itens, ctx.obra);
    const contrato = ctx.contrato || calcContrato(ctx.obra, ctx.aditivos, ctx.resumo && ctx.resumo.baseValor);
    const diff = contrato.atualizado > 0 ? calc.totalBdi - contrato.atualizado : null;
    const etapas = ctx.etapas || [];
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    let sec = 0; const H = t => '<h2>' + (++sec) + '. ' + t + '</h2>';
    let h = '<h1>PLANILHA ORÇAMENTÁRIA DA OBRA</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(ctx.obra.nome || '') + (ctx.cliente ? ' · ' + esc(ctx.cliente.nome) : '') + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += H('Resumo') + '<table><tbody>' + linhaInfo('Obra', ctx.obra.nome) + linhaInfo('Cliente', ctx.cliente && ctx.cliente.nome) + linhaInfo('Endereço', ctx.obra.endereco || (ctx.imovel && ctx.imovel.endereco)) + linhaInfo('Itens', String(itens.length)) + linhaInfo('Custo direto', fmtBRL(calc.custoDireto)) + linhaInfo('BDI', fmtNum(calc.bdi, 2) + '%') + linhaInfo('Total com BDI', fmtBRL(calc.totalBdi)) + linhaInfo('Contrato atualizado', contrato.atualizado > 0 ? fmtBRL(contrato.atualizado) : '') + (diff != null ? linhaInfo('Diferença orçamento × contrato', fmtBRL(diff)) : '') + '</tbody></table>';
    h += H('Planilha orçamentária') + (itens.length ? '<table><thead><tr><th>#</th><th>Código</th><th>Descrição</th><th>Categoria</th><th>Etapa</th><th>Un.</th><th>Qtd</th><th>Preço unit.</th><th>Total</th><th>%</th></tr></thead><tbody>' +
      calc.linhas.map(l => { const it = l.item; const e = etapas.find(x => x.id === it.etapa_id); return '<tr><td>' + esc(it.ordem || '') + '</td><td>' + esc(it.codigo || '') + '</td><td>' + esc(it.descricao || '') + '</td><td>' + esc(it.categoria || '') + '</td><td>' + esc(e ? e.nome : '') + '</td><td>' + esc(it.unidade || '') + '</td><td>' + fmtNum(nnum(it.quantidade), 2) + '</td><td>' + fmtBRL(nnum(it.preco_unitario)) + '</td><td>' + fmtBRL(l.total) + '</td><td>' + fmtNum(l.pct, 2) + '%</td></tr>'; }).join('') +
      '<tr><td colspan="8"><b>Custo direto</b></td><td><b>' + fmtBRL(calc.custoDireto) + '</b></td><td>100%</td></tr><tr><td colspan="8"><b>Total com BDI (' + fmtNum(calc.bdi, 2) + '%)</b></td><td><b>' + fmtBRL(calc.totalBdi) + '</b></td><td></td></tr></tbody></table>' : '<p>Nenhum item cadastrado.</p>');
    if (itens.length) {
      const cls = calc.classes;
      h += H('Curva ABC') + '<table><thead><tr><th>#</th><th>Item</th><th>Total</th><th>%</th><th>% acumulado</th><th>Classe</th></tr></thead><tbody>' + calc.abc.map((l, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(l.item.descricao || '') + '</td><td>' + fmtBRL(l.total) + '</td><td>' + fmtNum(l.pct, 2) + '%</td><td>' + fmtNum(l.acumulado, 2) + '%</td><td>' + l.classe + '</td></tr>').join('') + '</tbody></table><p class="op-meta">Classe A: ' + cls.A.n + ' item(ns), ' + fmtBRL(cls.A.total) + ' (' + fmtNum(cls.A.pct, 1) + '%) · Classe B: ' + cls.B.n + ' item(ns), ' + fmtBRL(cls.B.total) + ' (' + fmtNum(cls.B.pct, 1) + '%) · Classe C: ' + cls.C.n + ' item(ns), ' + fmtBRL(cls.C.total) + ' (' + fmtNum(cls.C.pct, 1) + '%).</p>';
      h += H('Resumo por categoria') + '<table><thead><tr><th>Categoria</th><th>Itens</th><th>Total</th><th>%</th></tr></thead><tbody>' + calc.porCategoria.map(c => '<tr><td>' + esc(c.categoria) + '</td><td>' + c.itens + '</td><td>' + fmtBRL(c.total) + '</td><td>' + fmtNum(c.pct, 1) + '%</td></tr>').join('') + '</tbody></table>';
      if (etapas.length) h += H('Resumo por etapa') + '<table><thead><tr><th>Etapa</th><th>Itens vinculados</th><th>Orçado vinculado</th><th>Valor no cronograma</th></tr></thead><tbody>' + etapas.map(e => '<tr><td>' + esc(e.nome || '') + '</td><td>' + itens.filter(x => x.etapa_id === e.id).length + '</td><td>' + (nnum(calc.porEtapa[e.id]) > 0 ? fmtBRL(nnum(calc.porEtapa[e.id])) : '—') + '</td><td>' + fmtBRL(valorEtapaLocal(e, ctx.obra)) + '</td></tr>').join('') + (calc.semEtapa > 0 ? '<tr><td><i>Sem etapa vinculada</i></td><td>' + itens.filter(x => !x.etapa_id).length + '</td><td>' + fmtBRL(calc.semEtapa) + '</td><td>—</td></tr>' : '') + '</tbody></table>';
    }
    h += H('Assinaturas') + '<table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Responsável técnico</b><br>' + esc(ctx.obra.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Cliente / contratante</b><br>' + esc(ctx.cliente && ctx.cliente.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '. Valores de referência CUB/SINAPI quando indicados no código do item; conferir quantitativos e preços antes da contratação.</p>';
    return h;
  }
  function orcamentoXlsHtml(ctx) {
    const itens = (ctx.orcamento || []).slice().sort((a, b) => nnum(a.ordem) - nnum(b.ordem) || String(a.descricao || '').localeCompare(String(b.descricao || '')));
    const calc = calcOrcamento(itens, ctx.obra);
    const contrato = ctx.contrato || calcContrato(ctx.obra, ctx.aditivos, ctx.resumo && ctx.resumo.baseValor);
    let h = '<p class="tit">PLANILHA ORÇAMENTÁRIA — ' + esc(ctx.obra.nome || '') + '</p><p class="sub">' + esc(ctx.cliente && ctx.cliente.nome || '') + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + ' · BDI ' + fmtNum(calc.bdi, 2) + '%</p>';
    h += '<table><thead><tr><th>#</th><th>Código</th><th>Descrição</th><th>Categoria</th><th>Un.</th><th>Qtd</th><th>Preço unit.</th><th>Total</th><th>%</th><th>Classe ABC</th></tr></thead><tbody>' + calc.linhas.map(l => { const a = calc.abc.find(x => x.item === l.item); return '<tr><td>' + esc(l.item.ordem || '') + '</td><td>' + esc(l.item.codigo || '') + '</td><td>' + esc(l.item.descricao || '') + '</td><td>' + esc(l.item.categoria || '') + '</td><td>' + esc(l.item.unidade || '') + '</td><td>' + fmtNum(nnum(l.item.quantidade), 2) + '</td><td>' + fmtNum(nnum(l.item.preco_unitario), 2) + '</td><td>' + fmtNum(l.total, 2) + '</td><td>' + fmtNum(l.pct, 2) + '</td><td>' + (a ? a.classe : '') + '</td></tr>'; }).join('') + '<tr><td></td><td></td><td><b>Custo direto</b></td><td></td><td></td><td></td><td></td><td><b>' + fmtNum(calc.custoDireto, 2) + '</b></td><td>100,00</td><td></td></tr><tr><td></td><td></td><td><b>Total com BDI</b></td><td></td><td></td><td></td><td></td><td><b>' + fmtNum(calc.totalBdi, 2) + '</b></td><td></td><td></td></tr></tbody></table>';
    h += '<p class="sub">Contrato atualizado: ' + fmtNum(contrato.atualizado, 2) + ' · Curva ABC — A: ' + fmtNum(calc.classes.A.pct, 1) + '% · B: ' + fmtNum(calc.classes.B.pct, 1) + '% · C: ' + fmtNum(calc.classes.C.pct, 1) + '%</p>';
    return h;
  }

  function prestacaoHtml(ctx) {
    const fin = calcFinanceiro(ctx);
    const obra = ctx.obra || {}, marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const aditivos = (ctx.aditivos || []).slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    const lancs = (ctx.lancamentos || []).slice().sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
    let sec = 0; const H = t => '<h2>' + (++sec) + '. ' + t + '</h2>';
    let h = '<h1>PRESTAÇÃO DE CONTAS — RELATÓRIO FINANCEIRO DA OBRA</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(obra.nome || '') + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += H('Identificação') + '<table><tbody>' + linhaInfo('Obra', obra.nome) + linhaInfo('Cliente', ctx.cliente && ctx.cliente.nome) + linhaInfo('Endereço', obra.endereco || (ctx.imovel && ctx.imovel.endereco)) + linhaInfo('Responsável técnico', obra.responsavel) + linhaInfo('Contrato original', fmtBRL(fin.contrato.original)) + linhaInfo('Contrato atualizado', fmtBRL(fin.contrato.atualizado)) + linhaInfo('Prazo', [obra.data_inicio ? dataBR(obra.data_inicio) : '', fin.contrato.prazoAtualizado ? dataBR(fin.contrato.prazoAtualizado) : ''].filter(Boolean).join(' a ') || '—') + '</tbody></table>';
    h += H('Resumo financeiro') + '<table><tbody>' + linhaInfo('Recebido', fmtBRL(fin.recebido)) + linhaInfo('A receber', fmtBRL(fin.aReceber)) + linhaInfo('Despesas pagas', fmtBRL(fin.despPagas)) + linhaInfo('Despesas a pagar', fmtBRL(fin.despAPagar)) + linhaInfo('Pedidos / compras em aberto', fmtBRL(fin.comprasPedido)) + linhaInfo('Despesas comprometidas (total)', fmtBRL(fin.despTotais)) + linhaInfo('Saldo em caixa (recebido − despesas pagas)', fmtBRL(fin.saldoCaixa)) + linhaInfo('Resultado previsto', fmtBRL(fin.resultadoPrev)) + (fin.medido > 0 ? linhaInfo('Medido acumulado (medições)', fmtBRL(fin.medido)) + linhaInfo('A receber por medições (medido − recebido)', fmtBRL(fin.medido - fin.recebido)) : '') + (fin.orc.totalBdi > 0 ? linhaInfo('Orçamento (com BDI ' + fmtNum(fin.orc.bdi, 2) + '%)', fmtBRL(fin.orc.totalBdi)) + linhaInfo('Consumido do orçamento', fmtNum(fin.consumidoPct, 1) + '%') + linhaInfo('Saldo orçamentário', fmtBRL(fin.orc.totalBdi - fin.despTotais)) : '') + '</tbody></table>';
    if (aditivos.length) h += H('Aditivos e reajustes') + '<table><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Descrição</th><th>Valor</th><th>Dias</th><th>Status</th></tr></thead><tbody>' + aditivos.map(a => '<tr><td>' + esc(a.numero || '') + '</td><td>' + esc(a.tipo || '') + '</td><td>' + esc(dataBR(a.data)) + '</td><td>' + esc(a.descricao || '') + '</td><td>' + (nnum(a.valor) ? fmtBRL(nnum(a.valor)) : '—') + '</td><td>' + (nnum(a.dias) ? (nnum(a.dias) > 0 ? '+' : '') + nnum(a.dias) : '—') + '</td><td>' + esc(a.status || '') + '</td></tr>').join('') + '</tbody></table>';
    if (fin.porCategoriaDespesa.length) h += H('Despesas por categoria') + '<table><thead><tr><th>Categoria</th><th>Total</th><th>%</th></tr></thead><tbody>' + fin.porCategoriaDespesa.map(c => '<tr><td>' + esc(c.categoria) + '</td><td>' + fmtBRL(c.total) + '</td><td>' + fmtNum(c.pct, 1) + '%</td></tr>').join('') + '</tbody></table>';
    h += H('Lançamentos') + (lancs.length ? '<table><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th>Fornecedor / Cliente</th><th>Valor</th><th>Status</th></tr></thead><tbody>' + lancs.map(l => { const st = statusInfo(l); return '<tr><td>' + esc(dataBR(l.data)) + '</td><td>' + esc(l.tipo || '') + '</td><td>' + esc(l.categoria || '') + '</td><td>' + esc(l.descricao || '') + '</td><td>' + esc(l.fornecedor || '') + '</td><td>' + fmtBRL(nnum(l.valor)) + '</td><td>' + esc(st.t) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Nenhum lançamento registrado.</p>');
    h += H('Assinaturas') + '<table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Responsável técnico</b><br>' + esc(obra.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Cliente / contratante</b><br>' + esc(ctx.cliente && ctx.cliente.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '. Documento gerado a partir dos lançamentos registrados no sistema; sujeito à conferência do responsável técnico.</p>';
    return h;
  }
  function prestacaoXlsHtml(ctx) {
    const fin = calcFinanceiro(ctx);
    const aditivos = (ctx.aditivos || []).slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    const lancs = (ctx.lancamentos || []).slice().sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
    let h = '<p class="tit">PRESTAÇÃO DE CONTAS — ' + esc(ctx.obra.nome || '') + '</p><p class="sub">' + esc(ctx.cliente && ctx.cliente.nome || '') + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += '<table><tbody><tr><th>Contrato original</th><td>' + fmtNum(fin.contrato.original, 2) + '</td></tr><tr><th>Contrato atualizado</th><td>' + fmtNum(fin.contrato.atualizado, 2) + '</td></tr><tr><th>Recebido</th><td>' + fmtNum(fin.recebido, 2) + '</td></tr><tr><th>A receber</th><td>' + fmtNum(fin.aReceber, 2) + '</td></tr><tr><th>Despesas pagas</th><td>' + fmtNum(fin.despPagas, 2) + '</td></tr><tr><th>Despesas a pagar</th><td>' + fmtNum(fin.despAPagar, 2) + '</td></tr><tr><th>Pedidos / compras em aberto</th><td>' + fmtNum(fin.comprasPedido, 2) + '</td></tr><tr><th>Saldo em caixa</th><td>' + fmtNum(fin.saldoCaixa, 2) + '</td></tr><tr><th>Resultado previsto</th><td>' + fmtNum(fin.resultadoPrev, 2) + '</td></tr>' + (fin.orc.totalBdi > 0 ? '<tr><th>Orçamento (com BDI)</th><td>' + fmtNum(fin.orc.totalBdi, 2) + '</td></tr><tr><th>Consumido do orçamento (%)</th><td>' + fmtNum(fin.consumidoPct, 1) + '</td></tr>' : '') + '</tbody></table>';
    if (aditivos.length) h += '<p class="sub"><b>Aditivos</b></p><table><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Descrição</th><th>Valor</th><th>Dias</th><th>Status</th></tr></thead><tbody>' + aditivos.map(a => '<tr><td>' + esc(a.numero || '') + '</td><td>' + esc(a.tipo || '') + '</td><td>' + esc(dataBR(a.data)) + '</td><td>' + esc(a.descricao || '') + '</td><td>' + fmtNum(nnum(a.valor), 2) + '</td><td>' + nnum(a.dias) + '</td><td>' + esc(a.status || '') + '</td></tr>').join('') + '</tbody></table>';
    if (lancs.length) h += '<p class="sub"><b>Lançamentos</b></p><table><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th>Fornecedor / Cliente</th><th>Valor</th><th>Status</th></tr></thead><tbody>' + lancs.map(l => { const st = statusInfo(l); return '<tr><td>' + esc(dataBR(l.data)) + '</td><td>' + esc(l.tipo || '') + '</td><td>' + esc(l.categoria || '') + '</td><td>' + esc(l.descricao || '') + '</td><td>' + esc(l.fornecedor || '') + '</td><td>' + fmtNum(nnum(l.valor), 2) + '</td><td>' + esc(st.t) + '</td></tr>'; }).join('') + '</tbody></table>';
    return h;
  }

  // seções para o relatório de acompanhamento (PDF/Word da aba Relatórios)
  function orcamentoRelatorioHtml(ctx) {
    const itens = (ctx.orcamento || []).slice().sort((a, b) => nnum(a.ordem) - nnum(b.ordem));
    if (!itens.length) return '';
    const calc = calcOrcamento(itens, ctx.obra);
    const contrato = ctx.contrato || calcContrato(ctx.obra, ctx.aditivos, ctx.resumo && ctx.resumo.baseValor);
    const diff = contrato.atualizado > 0 ? calc.totalBdi - contrato.atualizado : null;
    let h = '<h2>6. Orçamento</h2>';
    h += '<table><tbody>' + linhaInfo('Itens do orçamento', String(itens.length)) + linhaInfo('Custo direto', fmtBRL(calc.custoDireto)) + linhaInfo('BDI', fmtNum(calc.bdi, 2) + '%') + linhaInfo('Total com BDI', fmtBRL(calc.totalBdi)) + linhaInfo('Contrato atualizado', contrato.atualizado > 0 ? fmtBRL(contrato.atualizado) : '') + (diff != null ? linhaInfo('Diferença orçamento × contrato', fmtBRL(diff)) : '') + linhaInfo('Curva ABC', 'A: ' + calc.classes.A.n + ' item(ns) — ' + fmtNum(calc.classes.A.pct, 1) + '% · B: ' + calc.classes.B.n + ' — ' + fmtNum(calc.classes.B.pct, 1) + '% · C: ' + calc.classes.C.n + ' — ' + fmtNum(calc.classes.C.pct, 1) + '%') + '</tbody></table>';
    if (calc.porCategoria.length) h += '<p><b>Resumo por categoria:</b></p><table><thead><tr><th>Categoria</th><th>Itens</th><th>Total</th><th>%</th></tr></thead><tbody>' + calc.porCategoria.map(c => '<tr><td>' + esc(c.categoria) + '</td><td>' + c.itens + '</td><td>' + fmtBRL(c.total) + '</td><td>' + fmtNum(c.pct, 1) + '%</td></tr>').join('') + '</tbody></table>';
    const top = calc.abc.slice(0, 10);
    if (top.length) h += '<p><b>Principais itens do orçamento (maiores valores):</b></p><table><thead><tr><th>#</th><th>Item</th><th>Total</th><th>%</th><th>Classe</th></tr></thead><tbody>' + top.map((l, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(l.item.descricao || '') + '</td><td>' + fmtBRL(l.total) + '</td><td>' + fmtNum(l.pct, 2) + '%</td><td>' + l.classe + '</td></tr>').join('') + '</tbody></table>';
    return h;
  }
  function financeiroRelatorioHtml(ctx) {
    const tem = (ctx.aditivos && ctx.aditivos.length) || (ctx.lancamentos && ctx.lancamentos.length);
    if (!tem) return '';
    const fin = calcFinanceiro(ctx);
    const aditivos = (ctx.aditivos || []).slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    const lancs = (ctx.lancamentos || []).slice().sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
    let h = '<h2>7. Financeiro</h2>';
    h += '<table><tbody>' + linhaInfo('Contrato original', fmtBRL(fin.contrato.original)) + linhaInfo('Aditivos aprovados', fmtBRL(fin.contrato.aditivosValor)) + linhaInfo('Contrato atualizado', fmtBRL(fin.contrato.atualizado)) + linhaInfo('Recebido', fmtBRL(fin.recebido)) + linhaInfo('A receber', fmtBRL(fin.aReceber)) + linhaInfo('Despesas pagas', fmtBRL(fin.despPagas)) + linhaInfo('Despesas a pagar', fmtBRL(fin.despAPagar)) + linhaInfo('Pedidos / compras em aberto', fmtBRL(fin.comprasPedido)) + linhaInfo('Saldo em caixa', fmtBRL(fin.saldoCaixa)) + linhaInfo('Resultado previsto', fmtBRL(fin.resultadoPrev)) + (fin.orc.totalBdi > 0 ? linhaInfo('Orçamento (com BDI)', fmtBRL(fin.orc.totalBdi)) + linhaInfo('Consumido do orçamento', fmtNum(fin.consumidoPct, 1) + '%') : '') + '</tbody></table>';
    if (aditivos.length) h += '<p><b>Aditivos:</b></p><table><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Descrição</th><th>Valor</th><th>Dias</th><th>Status</th></tr></thead><tbody>' + aditivos.map(a => '<tr><td>' + esc(a.numero || '') + '</td><td>' + esc(a.tipo || '') + '</td><td>' + esc(dataBR(a.data)) + '</td><td>' + esc(a.descricao || '') + '</td><td>' + (nnum(a.valor) ? fmtBRL(nnum(a.valor)) : '—') + '</td><td>' + (nnum(a.dias) ? (nnum(a.dias) > 0 ? '+' : '') + nnum(a.dias) : '—') + '</td><td>' + esc(a.status || '') + '</td></tr>').join('') + '</tbody></table>';
    if (lancs.length) h += '<p><b>Lançamentos:</b></p><table><thead><tr><th>Data</th><th>Tipo</th><th>Categoria</th><th>Descrição</th><th>Fornecedor / Cliente</th><th>Valor</th><th>Status</th></tr></thead><tbody>' + lancs.map(l => { const st = statusInfo(l); return '<tr><td>' + esc(dataBR(l.data)) + '</td><td>' + esc(l.tipo || '') + '</td><td>' + esc(l.categoria || '') + '</td><td>' + esc(l.descricao || '') + '</td><td>' + esc(l.fornecedor || '') + '</td><td>' + fmtBRL(nnum(l.valor)) + '</td><td>' + esc(st.t) + '</td></tr>'; }).join('') + '</tbody></table>';
    return h;
  }

  // ---------- registro ----------
  window.ObrasFin = {
    renderOrcamento, renderFinanceiro, CATEGORIAS, calcOrcamento, calcContrato, calcFinanceiro,
    custosCefDoOrcamento, parsePlanilha, orcamentoHtml, prestacaoHtml,
    orcamentoRelatorioHtml, financeiroRelatorioHtml
  };
})();
