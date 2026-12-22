/* ==========================================================================
   Módulo CEF — Acompanhamento de obras financiadas pela Caixa Econômica Federal
   Modelo de referência: PCI (Proposta de Construção Individual) + PLS
   (Planilha de Levantamento de Serviços): 20 serviços com faixas de incidência,
   BDI (autônomo até 6% / construtora até 18%), cronograma físico-financeiro
   (parcelas de até 15%, última >= 5%) e PLS por parcela com relatório fotográfico.
   Emissão em PDF (impressão), Word (.doc) e Excel (.xls).
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtBRL, fmtNum } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);

  // 20 serviços fixos da PCI (modelo de referência CAIXA 2025) — faixas de incidência (%)
  const GRUPOS = [
    { id: 1, nome: 'Barracão, ligações provisórias (água/luz), projetos e aprovações', min: 1.13, max: 3.97 },
    { id: 2, nome: 'Infraestrutura (estacas, brocas, baldrames, sapatas)', min: 3.07, max: 7.43 },
    { id: 3, nome: 'Supraestrutura (vigas, pilares, cintas, escadas)', min: 12.17, max: 17.67 },
    { id: 4, nome: 'Paredes e painéis', min: 4.80, max: 10.67 },
    { id: 5, nome: 'Esquadrias', min: 4.16, max: 13.27 },
    { id: 6, nome: 'Vidros e plásticos', min: 0.00, max: 2.45 },
    { id: 7, nome: 'Coberturas (estrutura e telhas)', min: 0.00, max: 12.94 },
    { id: 8, nome: 'Impermeabilizações', min: 0.00, max: 10.10 },
    { id: 9, nome: 'Revestimentos internos', min: 6.81, max: 9.32 },
    { id: 10, nome: 'Forros', min: 0.00, max: 2.18 },
    { id: 11, nome: 'Revestimentos externos', min: 3.87, max: 5.30 },
    { id: 12, nome: 'Pinturas', min: 3.63, max: 6.47 },
    { id: 13, nome: 'Pisos', min: 8.41, max: 11.51 },
    { id: 14, nome: 'Acabamentos (soleiras, rodapés, peitoris etc.)', min: 1.01, max: 1.38 },
    { id: 15, nome: 'Instalações elétricas e telefônicas', min: 3.75, max: 4.85 },
    { id: 16, nome: 'Instalações hidráulicas', min: 3.63, max: 4.27 },
    { id: 17, nome: 'Instalações de esgoto e águas pluviais', min: 3.65, max: 4.30 },
    { id: 18, nome: 'Louças e metais', min: 4.14, max: 4.87 },
    { id: 19, nome: 'Complementos (limpeza final e calafete)', min: 0.24, max: 2.29 },
    { id: 20, nome: 'Outros (serviços adicionais: demolição, fundação especial, contenção, piscina etc.)', min: 0.00, max: 10.00 }
  ];
  const MODALIDADES = ['Construção individual (PCI)', 'Reforma e melhoria (PRM)', 'Conclusão / ampliação'];
  const REFS = ['SINAPI', 'CUB', 'ABNT NBR 12721', 'PINI', 'Preços de mercado'];

  (function css() {
    if (document.getElementById('cef-css')) return;
    const s = document.createElement('style'); s.id = 'cef-css';
    s.textContent = '.eng .cef-tabela th,.eng .cef-tabela td{padding:7px 8px;font-size:11.5px}' +
      '.eng .cef-tabela input[type=number]{width:112px;height:30px;padding:3px 6px;font-size:11.5px;text-align:right}' +
      '.eng .cef-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
      '.eng .cef-fora{color:#a15c07;font-weight:700}' +
      '.eng .cef-ok{color:#2f6b4f;font-weight:600}' +
      '.eng .cef-total td{font-weight:700;background:#faf8f4}' +
      '.eng .cef-banner{padding:10px 12px;border-radius:8px;font-size:11.5px;margin:0 0 10px;border:1px solid var(--line)}' +
      '.eng .cef-banner.ok{background:#eaf2ec;border-color:#c9dfd1;color:#23543d}' +
      '.eng .cef-banner.warn{background:#fdf6e7;border-color:#f1dcae;color:#8a4f06}' +
      '.eng .cef-secao{margin-top:14px}' +
      '.eng .cef-pls-linha{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid #eef1f5}' +
      '.eng .cef-pls-linha:last-child{border-bottom:0}' +
      '.eng .cef-pls-linha b{font-size:12px}' +
      '.eng .cef-pls-linha span{font-size:10.5px;color:var(--muted)}';
    document.head.appendChild(s);
  })();

  // ---------- cálculos ----------
  function calcCef(rec) {
    const custos = (rec && rec.custos) || {};
    const total = GRUPOS.reduce((s, g) => s + nnum(custos[g.id]), 0);
    const bdi = nnum(rec && rec.proposta && rec.proposta.bdi);
    const totalBdi = total * (1 + bdi / 100);
    const linhas = GRUPOS.map(g => {
      const c = nnum(custos[g.id]);
      const inc = total > 0 ? c / total * 100 : 0;
      const fora = total > 0 && c > 0 && (inc < g.min - 1e-9 || inc > g.max + 1e-9);
      return { g, custo: c, inc, fora };
    });
    return { total, bdi, totalBdi, linhas };
  }
  function bdiLimite(proposta) { return String((proposta || {}).executor || '').toLowerCase().includes('construtora') ? 18 : 6; }
  function calcCron(rec, totalBdi) {
    const cr = (Array.isArray(rec && rec.cronograma) ? rec.cronograma.slice() : []).sort((a, b) => String(a.mes || '').localeCompare(String(b.mes || '')));
    let acum = 0;
    const linhas = cr.map((p, i) => { const parc = nnum(p.parcela); acum += parc; return Object.assign({}, p, { parcela: parc, acumulado: acum, valor: parc / 100 * totalBdi, ultima: i === cr.length - 1 }); });
    const alertas = [];
    if (!cr.length) alertas.push('Nenhuma parcela cadastrada no cronograma CEF.');
    else {
      if (Math.abs(acum - 100) > 0.01) alertas.push('A soma das parcelas é ' + fmtNum(acum, 2) + '% (deve totalizar 100%).');
      const grandes = linhas.filter(l => l.parcela > 15.0001);
      if (grandes.length) alertas.push(grandes.length + ' parcela(s) acima de 15% (recomendação da CAIXA: etapas de até 15%).');
      const ult = linhas[linhas.length - 1];
      if (ult && ult.parcela < 5 - 1e-9) alertas.push('A última parcela tem ' + fmtNum(ult.parcela, 2) + '% (mínimo de 5% exigido pela CAIXA).');
      if (linhas.some(l => !/^\d{4}-\d{2}$/.test(l.mes || ''))) alertas.push('Informe o mês (AAAA-MM) de todas as parcelas.');
    }
    return { linhas, soma: acum, alertas };
  }
  function ultimaPls(rec) {
    const arr = Array.isArray(rec && rec.pls) ? rec.pls.slice() : [];
    arr.sort((a, b) => nnum(a.numero) - nnum(b.numero));
    return arr.length ? arr[arr.length - 1] : null;
  }
  function pctDeItens(itens) {
    const map = {}; (itens || []).forEach(it => { map[it.grupo_id] = nnum(it.pct); }); return map;
  }
  function calcPls(pls, rec) {
    const custos = (rec && rec.custos) || {};
    const bdiF = 1 + nnum(rec && rec.proposta && rec.proposta.bdi) / 100;
    const total = GRUPOS.reduce((s, g) => s + nnum(custos[g.id]), 0);
    let medido = 0, acumulado = 0, pctFis = 0;
    (pls.itens || []).forEach(it => {
      const c = nnum(custos[it.grupo_id] != null ? custos[it.grupo_id] : it.custo);
      const vt = c * bdiF;
      medido += (nnum(it.pct) - nnum(it.pct_anterior)) / 100 * vt;
      acumulado += nnum(it.pct) / 100 * vt;
      if (total > 0) pctFis += (nnum(it.pct) - nnum(it.pct_anterior)) / 100 * (c / total) * 100;
    });
    const totalBdi = total * bdiF;
    return { medido, acumulado, saldo: totalBdi - acumulado, pctFis, totalBdi };
  }
  function pctFisicoAcum(itens, rec) {
    const custos = (rec && rec.custos) || {};
    const total = GRUPOS.reduce((s, g) => s + nnum(custos[g.id]), 0);
    if (total <= 0) return 0;
    return (itens || []).reduce((s, it) => { const c = nnum(custos[it.grupo_id] != null ? custos[it.grupo_id] : it.custo); return s + nnum(it.pct) * c; }, 0) / total;
  }
  // mapeia etapas do cronograma da obra para os 20 grupos CEF (sugestão de custos)
  function grupoPorEtapa(nome) {
    const s = String(nome || '').toLowerCase();
    if (/barrac|provis|canteiro|projeto|aprova|liga[cç]/.test(s)) return 1;
    if (/funda|infra|estaca|broca|sapata|baldrame/.test(s)) return 2;
    if (/estrutur|supra|viga|pilar|cinta|escada|laje/.test(s)) return 3;
    if (/parede|alvenaria|painel|veda/.test(s)) return 4;
    if (/esquadri|porta|janela/.test(s)) return 5;
    if (/vidro|pl[aá]stic/.test(s)) return 6;
    if (/cobertur|telha|telhad/.test(s)) return 7;
    if (/impermeab/.test(s)) return 8;
    if (/forro/.test(s)) return 10;
    if (/revest.*extern|reboco extern|fachada/.test(s)) return 11;
    if (/revest|reboco|azulejo|porcelanato.*parede/.test(s)) return 9;
    if (/pintura/.test(s)) return 12;
    if (/piso|contrapiso|paviment/.test(s)) return 13;
    if (/acabament|soleira|rodap|peitoril|batente/.test(s)) return 14;
    if (/el[eé]tric|telefon|spda/.test(s)) return 15;
    if (/hidr[aá]ulic|[aá]gua fria|[aá]gua quente/.test(s)) return 16;
    if (/esgoto|pluvial|drenagem|sanit[aá]ri/.test(s)) return 17;
    if (/lou[cç]a|metal|torneira/.test(s)) return 18;
    if (/limpeza|complement|calafet/.test(s)) return 19;
    return 20;
  }
  function sugerirCustos(ctx) {
    const custos = {};
    (ctx.etapas || []).forEach(e => { const gid = grupoPorEtapa(e.nome); custos[gid] = nnum(custos[gid]) + nnum(e.valor) || nnum(e.valor); });
    return custos;
  }
  // sugestão de cronograma CEF a partir das datas/pesos das etapas da obra
  // regras CAIXA: soma 100%, cada parcela <= 15%, última parcela >= 5%
  function sugerirCronograma(ctx) {
    const etapas = ctx.etapas || [];
    const datas = etapas.flatMap(e => [e.data_inicio, e.data_fim]).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''))).map(x => new Date(x + 'T12:00:00'));
    if (!etapas.length || !datas.length) return [];
    const ini = new Date(Math.min(...datas)), fim = new Date(Math.max(...datas));
    const pesoTotal = etapas.reduce((s, e) => s + nnum(e.peso), 0) || 100;
    const prevAt = ref => etapas.reduce((s, e) => {
      const a = e.data_inicio ? new Date(e.data_inicio + 'T12:00:00') : null, b = e.data_fim ? new Date(e.data_fim + 'T12:00:00') : null;
      let p = 0;
      if (a && !b) p = ref >= a ? 100 : 0;
      else if (!a && b) p = ref >= b ? 100 : 0;
      else if (a && b) p = ref < a ? 0 : ref >= b ? 100 : (ref - a) / (b - a) * 100;
      return s + nnum(e.peso) * p;
    }, 0) / pesoTotal;
    const r2 = v => Math.round(v * 100) / 100;

    // 1) evolução mensal (%) entre o início e o fim das etapas
    const meses = [];
    let ant = 0, guard = 0;
    const d = new Date(ini.getFullYear(), ini.getMonth(), 1);
    while (d <= fim && guard++ < 120) {
      const ref = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      const prev = Math.max(ant, Math.min(100, prevAt(ref)));
      const delta = r2(prev - ant);
      const mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (delta > 0.01) meses.push({ mes, delta });
      ant = prev; d.setMonth(d.getMonth() + 1);
    }
    if (!meses.length) return [];
    // normaliza para somar exatamente 100%
    const somaMeses = meses.reduce((s, m) => s + m.delta, 0);
    meses.forEach(m => { m.delta = r2(m.delta / somaMeses * 100); });
    meses[meses.length - 1].delta = r2(meses[meses.length - 1].delta + (100 - meses.reduce((s, m) => s + m.delta, 0)));

    // 2) quebra cada mês em parcelas iguais de até 15% (evita sobras mínimas)
    let parcelas = [];
    meses.forEach(m => {
      const n = Math.max(1, Math.ceil(m.delta / 15 - 1e-9));
      const base = Math.floor(m.delta / n * 100) / 100;
      for (let i = 0; i < n; i++) parcelas.push({ mes: m.mes, parcela: i === n - 1 ? r2(m.delta - base * (n - 1)) : base });
    });

    // junta a parcela idx a uma vizinha e, se passar de 15%, divide em partes iguais
    const juntar = (idx) => {
      const j = idx > 0 ? idx - 1 : idx;
      const tot = r2(parcelas[j].parcela + parcelas[j + 1].parcela);
      const mes = parcelas[j].mes;
      parcelas.splice(j, 2);
      const n = Math.max(1, Math.ceil(tot / 15 - 1e-9));
      const base = Math.floor(tot / n * 100) / 100;
      const novas = [];
      for (let i = 0; i < n; i++) novas.push({ mes, parcela: i === n - 1 ? r2(tot - base * (n - 1)) : base });
      parcelas.splice(j, 0, ...novas);
    };

    // 3) elimina parcelas residuais (< 1%) juntando-as à vizinha
    for (let it = 0; it < 200 && parcelas.length > 1; it++) {
      const i = parcelas.findIndex(p => p.parcela < 1 - 1e-9);
      if (i === -1) break;
      juntar(i);
    }
    // 4) garante a última parcela >= 5%
    for (let it = 0; it < 200 && parcelas.length > 1 && parcelas[parcelas.length - 1].parcela < 5 - 1e-9; it++) {
      juntar(parcelas.length - 1);
    }
    // 5) ajuste final de arredondamento (soma exata 100%, nenhuma parcela > 15% e última >= 5%)
    let dif = r2(100 - parcelas.reduce((s, p) => s + p.parcela, 0));
    if (Math.abs(dif) >= 0.01) {
      const ordemIdx = parcelas.map((p, i) => i);
      if (dif < 0) ordemIdx.sort((a, b) => parcelas[b].parcela - parcelas[a].parcela); else ordemIdx.reverse();
      for (const i of ordemIdx) {
        if (Math.abs(dif) < 0.01) break;
        const pode = dif > 0 ? r2(15 - parcelas[i].parcela) : parcelas[i].parcela;
        const aplicar = r2(Math.sign(dif) * Math.min(Math.abs(dif), Math.max(0, pode)));
        if (aplicar !== 0) { parcelas[i].parcela = r2(parcelas[i].parcela + aplicar); dif = r2(dif - aplicar); }
      }
    }
    return parcelas.map((p, i) => ({ mes: p.mes, descricao: 'Parcela ' + (i + 1) + ' — execução da obra', parcela: p.parcela }));
  }

  // ---------- persistência ----------
  async function carregar(obraId) {
    const res = await P.listar('cef');
    const rec = res.lista.find(x => x.obra_id === obraId) || { obra_id: obraId, proposta: {}, custos: {}, cronograma: [], pls: [] };
    return { rec, erro: res.erro };
  }
  async function salvar(rec) {
    const r = await P.salvar('cef', rec);
    toast(r.sincronizado ? 'CEF salvo e sincronizado.' : 'CEF salvo neste navegador.');
    return r.item || rec;
  }

  // ---------- render da aba ----------
  async function renderAba(box, ctx) {
    box.innerHTML = '<div class="panel"><div class="empty">Carregando dados CEF…</div></div>';
    const { rec, erro } = await carregar(ctx.obra.id);
    if (!Array.isArray(ctx.orcamento)) {
      try { const o = await P.listar('orcamento'); ctx.orcamento = (o.lista || []).filter(x => x.obra_id === ctx.obra.id); } catch (e) { ctx.orcamento = []; }
    }
    if (!document.body.contains(box)) return;
    desenhar(box, ctx, rec, erro);
  }
  function recarregar(ctx) { const box = document.getElementById('obr-aba'); if (box) renderAba(box, ctx); }

  function desenhar(box, ctx, rec, erro) {
    rec.proposta = rec.proposta || {}; rec.custos = rec.custos || {}; rec.cronograma = Array.isArray(rec.cronograma) ? rec.cronograma : []; rec.pls = Array.isArray(rec.pls) ? rec.pls : [];
    const calc = calcCef(rec);
    const cron = calcCron(rec, calc.totalBdi);
    const pr = rec.proposta;
    const limBdi = bdiLimite(pr);
    const outRange = calc.linhas.filter(l => l.fora);
    const bdiAviso = calc.bdi > limBdi + 1e-9 ? '<div class="cef-banner warn"><b>BDI acima do limite de referência:</b> ' + fmtNum(calc.bdi, 2) + '% — máximo de ' + limBdi + '% para ' + (limBdi === 18 ? 'construtora' : 'profissional autônomo') + '.</div>' : '';
    const endereco = ctx.obra.endereco || (ctx.imovel && ctx.imovel.endereco) || '';
    const areaT = (ctx.imovel && ctx.imovel.area_terreno) || '';
    const areaC = (ctx.imovel && ctx.imovel.area_construida) || '';

    let html = (erro ? UI.avisoConexao({ erro }) : '') +
      '<div class="plat-aviso" style="background:#faf8f4;border-color:var(--line);color:var(--ink-2)"><b>Modelo de referência CAIXA:</b> PCI (Proposta de Construção Individual) + PLS (Planilha de Levantamento de Serviços). Os 20 serviços e as faixas de incidência seguem o modelo de referência de 2025 — confira sempre a versão vigente do formulário oficial com a agência/correspondente. Documento gerado é apoio; a assinatura é do proponente e do responsável técnico pela execução.</div>';

    // 1. Dados da proposta
    html += '<div class="panel"><div class="panel-toolbar"><strong>1. Proposta — identificação e dados da obra</strong><span class="panel-count">' + esc(pr.modalidade || MODALIDADES[0]) + '</span></div><div style="padding:16px"><div class="plat-form-grid">' +
      sel('Modalidade', 'c-modalidade', pr.modalidade || MODALIDADES[0], MODALIDADES) +
      sel('Executor da obra', 'c-executor', pr.executor || 'Profissional autônomo', ['Profissional autônomo', 'Construtora']) +
      inp('Proponente (nome) *', 'c-prop-nome', pr.proponente_nome) + inp('CPF do proponente', 'c-prop-cpf', pr.proponente_cpf) +
      inp('E-mail do proponente', 'c-prop-email', pr.proponente_email, { type: 'email' }) + inp('Telefone do proponente', 'c-prop-tel', pr.proponente_tel) +
      inp('RT do projeto (nome)', 'c-rtp-nome', pr.rt_projeto_nome) + inp('Registro do RT do projeto (CREA/CAU)', 'c-rtp-reg', pr.rt_projeto_registro) +
      inp('ART/RRT do projeto', 'c-rtp-art', pr.rt_projeto_art) + inp('RT da execução (nome)', 'c-rte-nome', pr.rt_exec_nome || (CORE.config && CORE.config.engenheiro) || '') +
      inp('Registro do RT da execução (CREA/CAU)', 'c-rte-reg', pr.rt_exec_registro) + inp('ART/RRT da execução', 'c-rte-art', pr.rt_exec_art) +
      inp('Construtora (se houver)', 'c-construtora', pr.construtora) + inp('Matrícula do imóvel', 'c-matricula', pr.matricula || (ctx.imovel && ctx.imovel.matricula) || '') +
      inp('Coordenadas geográficas (lat, long)', 'c-coord', pr.coordenadas || ((ctx.imovel && ctx.imovel.latitude) ? ctx.imovel.latitude + ', ' + ctx.imovel.longitude : '')) +
      inp('Valor do terreno (R$)', 'c-terreno', pr.valor_terreno, { type: 'number', extra: 'step="any"' }) +
      inp('Área do terreno (m²)', 'c-area-t', pr.area_terreno != null && pr.area_terreno !== '' ? pr.area_terreno : areaT, { type: 'number', extra: 'step="any"' }) +
      inp('Área construída (m²)', 'c-area-c', pr.area_construida != null && pr.area_construida !== '' ? pr.area_construida : areaC, { type: 'number', extra: 'step="any"' }) +
      inp('BDI (%) — máx. ' + limBdi + '%', 'c-bdi', pr.bdi != null ? pr.bdi : 0, { type: 'number', extra: 'step="any" min="0"' }) +
      sel('Referência de custo', 'c-ref', pr.ref_custo || 'SINAPI', REFS) +
      ta('Memorial descritivo (padrão de acabamento)', 'c-memorial', pr.memorial, 'full') +
      ta('Serviços e custos adicionais (piscina, muros, paisagismo etc.)', 'c-adicionais', pr.servicos_adicionais, 'full') +
      '</div><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="cef-salvar-proposta">Salvar dados da proposta</button><button type="button" class="sec" id="cef-pci-print">Imprimir PCI (PDF)</button><button type="button" class="sec" id="cef-pci-word">PCI em Word (.doc)</button><button type="button" class="sec" id="cef-pci-xls">PCI em Excel (.xls)</button></div><p class="ajuda" style="margin-top:8px">Endereço da obra: ' + esc(endereco || '—') + '. O BDI é aplicado sobre o custo dos serviços (autônomo até 6%; construtora até 18%).</p></div></div>';

    // 2. Custos e incidências
    html += '<div class="panel cef-secao"><div class="panel-toolbar"><strong>2. Custos e incidências (20 serviços)</strong><span class="panel-count">Custo total: ' + fmtBRL(calc.total) + '</span></div>' + bdiAviso + (outRange.length ? '<div class="cef-banner warn" style="margin:10px 16px"><b>' + outRange.length + ' serviço(s) fora da faixa de referência.</b> Apresente justificativa técnica abaixo (ex.: solo com baixa capacidade de carga, conforme sondagem).</div>' : '') +
      '<div class="table-wrap"><table class="data-table cef-tabela"><thead><tr><th>#</th><th>Serviço</th><th>Custo (R$)</th><th>Incidência</th><th>Faixa de referência</th><th>Situação</th></tr></thead><tbody>' +
      calc.linhas.map(l => '<tr><td>' + l.g.id + '</td><td>' + esc(l.g.nome) + '</td><td><input type="number" step="any" min="0" class="cef-custo" data-grupo="' + l.g.id + '" value="' + (l.custo ? l.custo : '') + '"></td><td class="cef-inc" data-grupo="' + l.g.id + '">' + (calc.total > 0 ? fmtNum(l.inc, 2) + '%' : '—') + '</td><td>' + fmtNum(l.g.min, 2) + '% a ' + fmtNum(l.g.max, 2) + '%</td><td class="cef-sit" data-grupo="' + l.g.id + '">' + (l.custo <= 0 ? '—' : (l.fora ? '<span class="cef-fora">Fora da faixa</span>' : '<span class="cef-ok">OK</span>')) + '</td></tr>').join('') +
      '<tr class="cef-total"><td></td><td>Custo total dos serviços</td><td id="cef-total-custo">' + fmtBRL(calc.total) + '</td><td>100%</td><td colspan="2">BDI ' + fmtNum(calc.bdi, 2) + '% → valor com BDI: <span id="cef-total-bdi">' + fmtBRL(calc.totalBdi) + '</span></td></tr>' +
      '</tbody></table></div><div style="padding:0 16px 16px"><label style="display:block;font-size:10.5px;font-weight:600;color:var(--ink-2);margin-bottom:4px">Justificativa técnica para serviços fora da faixa</label><textarea id="c-justificativa" rows="2" style="width:100%">' + esc(pr.justificativa || '') + '</textarea><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="cef-salvar-custos">Salvar custos e justificativa</button><button type="button" class="sec" id="cef-sugerir-custos">Sugerir custos pelas etapas do cronograma</button>' + (ctx.orcamento && ctx.orcamento.length ? '<button type="button" class="sec" id="cef-sugerir-orc">Sugerir custos pelo orçamento (' + ctx.orcamento.length + ' itens)</button>' : '') + '</div></div></div>';

    // 3. Cronograma CEF
    html += '<div class="panel cef-secao"><div class="panel-toolbar"><strong>3. Cronograma físico-financeiro (CEF)</strong><span class="panel-count">' + cron.linhas.length + ' parcela(s) · soma ' + fmtNum(cron.soma, 2) + '%</span><button type="button" id="cef-parc-nova" style="margin-left:10px">+ Nova parcela</button></div>' +
      (cron.alertas.length ? '<div class="cef-banner warn" style="margin:10px 16px"><b>Conferência do cronograma:</b> ' + cron.alertas.map(esc).join(' · ') + '</div>' : (cron.linhas.length ? '<div class="cef-banner ok" style="margin:10px 16px">Cronograma dentro das regras: soma 100%, parcelas de até 15% e última parcela ≥ 5%.</div>' : '')) +
      (cron.linhas.length ? '<div class="table-wrap"><table class="data-table cef-tabela"><thead><tr><th>Mês</th><th>Descrição</th><th>Parcela</th><th>Acumulado</th><th>Valor da parcela</th><th></th></tr></thead><tbody>' + cron.linhas.map((l, i) => '<tr><td>' + esc(l.mes || '—') + '</td><td>' + esc(l.descricao || '—') + '</td><td>' + fmtNum(l.parcela, 2) + '%' + (l.parcela > 15.0001 ? ' <span class="cef-fora">(&gt;15%)</span>' : '') + '</td><td>' + fmtNum(l.acumulado, 2) + '%</td><td>' + fmtBRL(l.valor) + '</td><td><div class="row-actions"><button type="button" class="sec" data-cr-edit="' + i + '">Editar</button><button type="button" class="btn-danger" data-cr-del="' + i + '">Excluir</button></div></td></tr>').join('') + '</tbody></table></div>' : vazio('Nenhuma parcela CEF', 'Cadastre as parcelas do cronograma físico-financeiro (mês, descrição e percentual) ou gere uma sugestão a partir das datas e pesos das etapas da obra.', '')) +
      '<div style="padding:12px 16px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sec" id="cef-gerar-cron">Gerar sugestão pelo cronograma da obra</button></div></div>';

    // 4. PLS
    const plsArr = rec.pls.slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    html += '<div class="panel cef-secao"><div class="panel-toolbar"><strong>4. PLS — Planilha de Levantamento de Serviços</strong><span class="panel-count">' + plsArr.length + ' PLS</span><button type="button" id="cef-pls-nova" style="margin-left:10px">+ Nova PLS</button></div>';
    if (!plsArr.length) html += vazio('Nenhuma PLS registrada', 'A cada parcela/etapa, registre a PLS com o percentual acumulado de cada serviço, o relatório fotográfico e as assinaturas do proponente e do RT de execução.', '');
    else html += plsArr.map(pl => {
      const c = calcPls(pl, rec);
      return '<div class="cef-pls-linha"><div><b>PLS nº ' + esc(pl.numero || '—') + ' — ' + esc(dataBR(pl.data)) + '</b><span>Físico CEF: ' + fmtNum(pctFisicoAcum(pl.itens, rec), 1) + '% · Medido: ' + fmtBRL(c.medido) + ' · Acumulado: ' + fmtBRL(c.acumulado) + ' · Saldo: ' + fmtBRL(c.saldo) + '</span></div><div class="row-actions"><button type="button" class="sec" data-pls-print="' + esc(pl.id) + '">Imprimir/PDF</button><button type="button" class="sec" data-pls-word="' + esc(pl.id) + '">Word</button><button type="button" class="sec" data-pls-xls="' + esc(pl.id) + '">Excel</button><button type="button" class="btn-danger" data-pls-del="' + esc(pl.id) + '">Excluir</button></div></div>';
    }).join('') + '</div>';

    box.innerHTML = html;

    // ----- handlers -----
    const salvarProposta = async () => {
      const p = Object.assign({}, rec.proposta, {
        modalidade: val(box, 'c-modalidade'), executor: val(box, 'c-executor'),
        proponente_nome: val(box, 'c-prop-nome'), proponente_cpf: val(box, 'c-prop-cpf'), proponente_email: val(box, 'c-prop-email'), proponente_tel: val(box, 'c-prop-tel'),
        rt_projeto_nome: val(box, 'c-rtp-nome'), rt_projeto_registro: val(box, 'c-rtp-reg'), rt_projeto_art: val(box, 'c-rtp-art'),
        rt_exec_nome: val(box, 'c-rte-nome'), rt_exec_registro: val(box, 'c-rte-reg'), rt_exec_art: val(box, 'c-rte-art'),
        construtora: val(box, 'c-construtora'), matricula: val(box, 'c-matricula'), coordenadas: val(box, 'c-coord'),
        valor_terreno: UI.num(val(box, 'c-terreno')), area_terreno: UI.num(val(box, 'c-area-t')), area_construida: UI.num(val(box, 'c-area-c')),
        bdi: nnum(UI.num(val(box, 'c-bdi'))), ref_custo: val(box, 'c-ref'), memorial: val(box, 'c-memorial'), servicos_adicionais: val(box, 'c-adicionais')
      });
      rec = await salvar(Object.assign({}, rec, { proposta: p }));
      recarregar(ctx);
    };
    box.querySelector('#cef-salvar-proposta').onclick = salvarProposta;

    // cálculo ao vivo dos custos
    const atualizarLive = () => {
      const custos = {}; box.querySelectorAll('.cef-custo').forEach(el => { custos[el.dataset.grupo] = nnum(el.value); });
      const c = calcCef({ custos, proposta: rec.proposta });
      box.querySelectorAll('.cef-inc').forEach(td => { const l = c.linhas.find(x => String(x.g.id) === td.dataset.grupo); td.textContent = c.total > 0 ? fmtNum(l.inc, 2) + '%' : '—'; });
      box.querySelectorAll('.cef-sit').forEach(td => { const l = c.linhas.find(x => String(x.g.id) === td.dataset.grupo); td.innerHTML = l.custo <= 0 ? '—' : (l.fora ? '<span class="cef-fora">Fora da faixa</span>' : '<span class="cef-ok">OK</span>'); });
      const tc = box.querySelector('#cef-total-custo'), tb = box.querySelector('#cef-total-bdi');
      if (tc) tc.textContent = fmtBRL(c.total); if (tb) tb.textContent = fmtBRL(c.totalBdi);
    };
    box.querySelectorAll('.cef-custo').forEach(el => el.addEventListener('input', atualizarLive));
    box.querySelector('#cef-salvar-custos').onclick = async () => {
      const custos = {}; box.querySelectorAll('.cef-custo').forEach(el => { const v = UI.num(el.value); if (v != null) custos[el.dataset.grupo] = v; });
      const p = Object.assign({}, rec.proposta, { justificativa: val(box, 'c-justificativa') });
      rec = await salvar(Object.assign({}, rec, { custos, proposta: p }));
      recarregar(ctx);
    };
    box.querySelector('#cef-sugerir-custos').onclick = async () => {
      const custos = sugerirCustos(ctx);
      if (!Object.keys(custos).length) { alert('Cadastre etapas com valor no cronograma da obra para usar a sugestão.'); return; }
      if (!confirm('Substituir os custos atuais pela sugestão baseada nas etapas do cronograma da obra?')) return;
      rec = await salvar(Object.assign({}, rec, { custos }));
      recarregar(ctx);
    };
    const btnOrc = box.querySelector('#cef-sugerir-orc');
    if (btnOrc) btnOrc.onclick = async () => {
      const custos = (window.ObrasFin && window.ObrasFin.custosCefDoOrcamento) ? window.ObrasFin.custosCefDoOrcamento(ctx.orcamento || []) : {};
      if (!Object.keys(custos).length) { alert('Nenhum item com valor no orçamento da obra.'); return; }
      if (!confirm('Substituir os custos atuais pela sugestão baseada no orçamento da obra (itens agrupados pela categoria CEF)?')) return;
      rec = await salvar(Object.assign({}, rec, { custos }));
      recarregar(ctx);
    };

    // cronograma CEF
    const abrirParcela = (idx) => {
      const p = idx != null ? rec.cronograma[idx] : {};
      abrirModal({
        kicker: 'CEF — Cronograma', titulo: idx != null ? 'Editar parcela' : 'Nova parcela', salvar: idx != null ? 'Salvar parcela' : 'Adicionar parcela',
        corpo: inp('Mês previsto (AAAA-MM) *', 'f-mes', p.mes || hojeISO().slice(0, 7), { type: 'month' }) + inp('Parcela (%) *', 'f-parcela', p.parcela != null ? p.parcela : '', { type: 'number', extra: 'step="any" min="0" max="100"' }) + inp('Descrição', 'f-desc', p.descricao || '', null, 'full'),
        salvar: async m => {
          const mes = val(m, 'f-mes'), parcela = UI.num(val(m, 'f-parcela'));
          if (!mes) throw new Error('Informe o mês previsto.');
          if (parcela == null || parcela <= 0) throw new Error('Informe o percentual da parcela.');
          const arr = rec.cronograma.slice();
          const item = { mes, parcela, descricao: val(m, 'f-desc') || ('Parcela ' + (idx != null ? idx + 1 : arr.length + 1)) };
          if (idx != null) arr[idx] = Object.assign({}, arr[idx], item); else arr.push(Object.assign({ id: P.uid('parc') }, item));
          rec = await salvar(Object.assign({}, rec, { cronograma: arr }));
          recarregar(ctx);
        }
      });
    };
    box.querySelector('#cef-parc-nova').onclick = () => abrirParcela(null);
    box.querySelectorAll('[data-cr-edit]').forEach(b => b.onclick = () => {
      const idx = +b.dataset.crEdit; const ord = rec.cronograma.map((p, i) => ({ p, i })).sort((a, b2) => String(a.p.mes || '').localeCompare(String(b2.p.mes || '')))[idx];
      if (ord) abrirParcela(ord.i);
    });
    box.querySelectorAll('[data-cr-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir esta parcela do cronograma CEF?')) return;
      const idx = +b.dataset.crDel; const ord = rec.cronograma.map((p, i) => ({ p, i })).sort((a, b2) => String(a.p.mes || '').localeCompare(String(b2.p.mes || '')))[idx];
      if (!ord) return;
      const arr = rec.cronograma.slice(); arr.splice(ord.i, 1);
      rec = await salvar(Object.assign({}, rec, { cronograma: arr }));
      recarregar(ctx);
    });
    box.querySelector('#cef-gerar-cron').onclick = async () => {
      const sug = sugerirCronograma(ctx);
      if (!sug.length) { alert('Cadastre datas de início/fim nas etapas do cronograma da obra para gerar a sugestão.'); return; }
      if (rec.cronograma.length && !confirm('Substituir o cronograma CEF atual pela sugestão gerada a partir das etapas da obra?')) return;
      rec = await salvar(Object.assign({}, rec, { cronograma: sug.map((p, i) => Object.assign({ id: P.uid('parc') }, p)) }));
      recarregar(ctx);
    };

    // PLS
    const abrirPls = () => {
      const ant = ultimaPls(rec); const pctAnt = ant ? pctDeItens(ant.itens) : {};
      const prox = rec.pls.reduce((m, x) => Math.max(m, nnum(x.numero)), 0) + 1;
      const linhas = GRUPOS.map(g => '<div class="med-linha"><div><b>' + g.id + '. ' + esc(g.nome) + '</b><span>Custo ' + fmtBRL(nnum(rec.custos[g.id])) + '</span></div><div class="med-inputs"><label>% anterior<input type="number" value="' + String(nnum(pctAnt[g.id])).replace(',', '.') + '" disabled></label><label>% atual<input id="pls_' + g.id + '" type="number" step="any" min="0" max="100" value="' + String(nnum(pctAnt[g.id])).replace(',', '.') + '"></label></div></div>').join('');
      abrirModal({
        kicker: 'CEF — PLS', titulo: 'Nova PLS nº ' + prox, salvar: 'Registrar PLS',
        corpo: '<div class="full"><div class="plat-form-grid">' + inp('Data da vistoria/declaração *', 'f-data', hojeISO(), { type: 'date' }) + inp('Número da PLS', 'f-num', prox, { type: 'number', extra: 'step="1"' }) + '</div></div><div class="full"><label>Percentual executado acumulado por serviço (%) — só serviços concluídos/materiais aplicados</label><div class="med-lista">' + linhas + '</div></div>' + ta('Ocorrências / observações', 'f-obs', '', 'full'),
        salvar: async m => {
          const data = val(m, 'f-data'); if (!data) throw new Error('Informe a data da PLS.');
          if (nnum(rec.custos && Object.values(rec.custos).reduce((s, v) => s + nnum(v), 0)) <= 0) throw new Error('Cadastre os custos dos serviços (PCI) antes de registrar a PLS.');
          const numero = nnum(UI.num(val(m, 'f-num'))) || prox;
          const itens = GRUPOS.map(g => { const el = m.querySelector('#pls_' + g.id); const p = Math.min(100, Math.max(0, nnum(el && el.value))); return { grupo_id: g.id, nome: g.nome, pct_anterior: nnum(pctAnt[g.id]), pct: p }; });
          const item = { id: P.uid('pls'), numero, data, itens, observacoes: val(m, 'f-obs') };
          rec = await salvar(Object.assign({}, rec, { pls: rec.pls.concat([item]) }));
          recarregar(ctx);
        }
      });
    };
    box.querySelector('#cef-pls-nova').onclick = abrirPls;
    box.querySelectorAll('[data-pls-print]').forEach(b => b.onclick = () => { const pl = rec.pls.find(x => x.id === b.dataset.plsPrint); if (pl) imprimir(plsHtml(ctx, rec, pl)); });
    box.querySelectorAll('[data-pls-word]').forEach(b => b.onclick = () => { const pl = rec.pls.find(x => x.id === b.dataset.plsWord); if (pl) wordDoc('PLS-' + pl.numero + '-' + slug(ctx.obra.nome), plsHtml(ctx, rec, pl)); });
    box.querySelectorAll('[data-pls-xls]').forEach(b => b.onclick = () => { const pl = rec.pls.find(x => x.id === b.dataset.plsXls); if (pl) excelDoc('PLS-' + pl.numero + '-' + slug(ctx.obra.nome), plsXlsHtml(ctx, rec, pl)); });
    box.querySelectorAll('[data-pls-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir esta PLS?')) return;
      rec = await salvar(Object.assign({}, rec, { pls: rec.pls.filter(x => x.id !== b.dataset.plsDel) }));
      recarregar(ctx);
    });

    // emissão PCI
    box.querySelector('#cef-pci-print').onclick = () => { if (!rec.proposta.proponente_nome) { if (!confirm('A proposta ainda não tem o nome do proponente. Gerar mesmo assim?')) return; } imprimir(pciHtml(ctx, rec)); };
    box.querySelector('#cef-pci-word').onclick = () => wordDoc('PCI-' + slug(ctx.obra.nome), pciHtml(ctx, rec));
    box.querySelector('#cef-pci-xls').onclick = () => excelDoc('PCI-' + slug(ctx.obra.nome), pciXlsHtml(ctx, rec));
  }

  // ---------- documentos ----------
  const slug = t => String(t || 'obra').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'obra';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const linhaInfo = (k, v) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v == null || v === '' ? '—' : v) + '</td></tr>';
  function pciHtml(ctx, rec) {
    const pr = rec.proposta || {}, calc = calcCef(rec), cron = calcCron(rec, calc.totalBdi);
    const cliente = ctx.cliente, imovel = ctx.imovel, obra = ctx.obra;
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    let h = '<h1>PROPOSTA DE CONSTRUÇÃO INDIVIDUAL — PCI</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(pr.modalidade || MODALIDADES[0]) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + ' · modelo de referência CAIXA (PCI/PLS)</p>';
    h += '<h2>1. Identificação do proponente</h2><table><tbody>' + linhaInfo('Proponente', pr.proponente_nome || (cliente && cliente.nome)) + linhaInfo('CPF', pr.proponente_cpf || (cliente && cliente.documento)) + linhaInfo('E-mail', pr.proponente_email || (cliente && cliente.email)) + linhaInfo('Telefone', pr.proponente_tel || (cliente && cliente.telefone)) + '</tbody></table>';
    h += '<h2>2. Responsáveis técnicos</h2><table><thead><tr><th>Função</th><th>Nome</th><th>Registro</th><th>ART/RRT</th></tr></thead><tbody>' +
      '<tr><td>Projeto de arquitetura</td><td>' + esc(pr.rt_projeto_nome || '—') + '</td><td>' + esc(pr.rt_projeto_registro || '—') + '</td><td>' + esc(pr.rt_projeto_art || '—') + '</td></tr>' +
      '<tr><td>Execução da obra</td><td>' + esc(pr.rt_exec_nome || '—') + '</td><td>' + esc(pr.rt_exec_registro || '—') + '</td><td>' + esc(pr.rt_exec_art || '—') + '</td></tr></tbody></table>';
    h += '<h2>3. Identificação do imóvel e dados do projeto</h2><table><tbody>' +
      linhaInfo('Obra', obra.nome) + linhaInfo('Endereço', obra.endereco || (imovel && imovel.endereco)) + linhaInfo('Matrícula', pr.matricula || (imovel && imovel.matricula)) +
      linhaInfo('Coordenadas geográficas', pr.coordenadas) + linhaInfo('Área do terreno (m²)', pr.area_terreno != null && pr.area_terreno !== '' ? fmtNum(pr.area_terreno, 2) : (imovel && imovel.area_terreno ? fmtNum(imovel.area_terreno, 2) : '')) +
      linhaInfo('Área construída (m²)', pr.area_construida != null && pr.area_construida !== '' ? fmtNum(pr.area_construida, 2) : (imovel && imovel.area_construida ? fmtNum(imovel.area_construida, 2) : '')) +
      linhaInfo('Valor do terreno (R$)', pr.valor_terreno ? fmtBRL(pr.valor_terreno) : '') + linhaInfo('Construtora', pr.construtora) + linhaInfo('Executor', pr.executor) +
      linhaInfo('Referência de custo', pr.ref_custo) + linhaInfo('BDI', fmtNum(calc.bdi, 2) + '%') + '</tbody></table>';
    h += '<h2>4. Memorial descritivo</h2><p style="white-space:pre-wrap">' + esc(pr.memorial || '—') + '</p>';
    h += '<h2>5. Custos e incidências</h2><table><thead><tr><th>#</th><th>Serviço</th><th>Custo (R$)</th><th>Incidência</th><th>Faixa de referência</th><th>Situação</th></tr></thead><tbody>' +
      calc.linhas.map(l => '<tr><td>' + l.g.id + '</td><td>' + esc(l.g.nome) + '</td><td>' + (l.custo > 0 ? fmtBRL(l.custo) : '—') + '</td><td>' + (calc.total > 0 ? fmtNum(l.inc, 2) + '%' : '—') + '</td><td>' + fmtNum(l.g.min, 2) + '% a ' + fmtNum(l.g.max, 2) + '%</td><td>' + (l.custo <= 0 ? '—' : (l.fora ? 'Fora da faixa' : 'OK')) + '</td></tr>').join('') +
      '<tr><td></td><td><b>Custo total dos serviços</b></td><td><b>' + fmtBRL(calc.total) + '</b></td><td>100%</td><td colspan="2">BDI ' + fmtNum(calc.bdi, 2) + '% → <b>' + fmtBRL(calc.totalBdi) + '</b></td></tr></tbody></table>' +
      (pr.justificativa ? '<p><b>Justificativa técnica:</b> ' + esc(pr.justificativa) + '</p>' : '') +
      (pr.servicos_adicionais ? '<p><b>Serviços e custos adicionais:</b> ' + esc(pr.servicos_adicionais) + '</p>' : '');
    h += '<h2>6. Cronograma físico-financeiro</h2>' + (cron.linhas.length ? '<table><thead><tr><th>Mês</th><th>Descrição</th><th>Parcela (%)</th><th>Acumulado (%)</th><th>Valor da parcela (R$)</th></tr></thead><tbody>' + cron.linhas.map(l => '<tr><td>' + esc(l.mes) + '</td><td>' + esc(l.descricao) + '</td><td>' + fmtNum(l.parcela, 2) + '%</td><td>' + fmtNum(l.acumulado, 2) + '%</td><td>' + fmtBRL(l.valor) + '</td></tr>').join('') + '<tr><td></td><td><b>Total</b></td><td><b>' + fmtNum(cron.soma, 2) + '%</b></td><td></td><td><b>' + fmtBRL(cron.linhas.reduce((s, l) => s + l.valor, 0)) + '</b></td></tr></tbody></table>' : '<p>Nenhuma parcela cadastrada.</p>');
    if (cron.alertas.length) h += '<p class="op-meta"><b>Alertas do cronograma:</b> ' + esc(cron.alertas.join(' · ')) + '</p>';
    h += '<h2>7. Assinaturas</h2><table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Proponente</b><br>' + esc(pr.proponente_nome || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Responsável técnico pela execução</b><br>' + esc(pr.rt_exec_nome || '') + ' — ' + esc(pr.rt_exec_registro || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '. Documento gerado conforme o modelo de referência da CAIXA (PCI/PLS) — confira a versão vigente do formulário oficial e os documentos exigidos pela agência.</p>';
    return h;
  }
  function fotosPeriodo(ctx, pls, plsAnterior) {
    const ini = plsAnterior && plsAnterior.data ? String(plsAnterior.data) : '';
    const fim = pls && pls.data ? String(pls.data) : '';
    const fotos = [];
    (ctx.rdos || []).forEach(r => {
      const d = String(r.data || '');
      if (fim && d > fim) return;
      if (ini && d <= ini) return;
      (Array.isArray(r.fotos) ? r.fotos : []).forEach(f => { if (f && f.src) fotos.push(Object.assign({ rdoData: r.data }, f)); });
    });
    return fotos;
  }
  function plsHtml(ctx, rec, pls) {
    const pr = rec.proposta || {}, calc = calcCef(rec), c = calcPls(pls, rec);
    const arr = rec.pls.slice().sort((a, b) => nnum(a.numero) - nnum(b.numero));
    const idx = arr.findIndex(x => x.id === pls.id);
    const anterior = idx > 0 ? arr[idx - 1] : null;
    const fotos = fotosPeriodo(ctx, pls, anterior);
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const itens = Array.isArray(pls.itens) ? pls.itens : [];
    let h = '<h1>PLANILHA DE LEVANTAMENTO DE SERVIÇOS — PLS nº ' + esc(pls.numero || '') + '</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(ctx.obra.nome || '') + ' · vistoria/declaração em ' + esc(dataBR(pls.data)) + ' · modelo de referência CAIXA (PCI/PLS)</p>';
    h += '<h2>1. Identificação</h2><table><tbody>' + linhaInfo('Obra', ctx.obra.nome) + linhaInfo('Endereço', ctx.obra.endereco || (ctx.imovel && ctx.imovel.endereco)) + linhaInfo('Proponente', pr.proponente_nome || (ctx.cliente && ctx.cliente.nome)) + linhaInfo('Matrícula', pr.matricula || (ctx.imovel && ctx.imovel.matricula)) + linhaInfo('Responsável técnico pela execução', (pr.rt_exec_nome || '') + (pr.rt_exec_registro ? ' — ' + pr.rt_exec_registro : '')) + linhaInfo('Referência de custo / BDI', (pr.ref_custo || '—') + ' / ' + fmtNum(calc.bdi, 2) + '%') + '</tbody></table>';
    h += '<h2>2. Serviços executados</h2><table><thead><tr><th>#</th><th>Serviço</th><th>Incidência</th><th>Custo (R$)</th><th>% anterior</th><th>% no período</th><th>% acumulado</th><th>Valor medido (R$)</th><th>Acumulado (R$)</th></tr></thead><tbody>' +
      itens.map(it => {
        const g = GRUPOS.find(x => x.id === nnum(it.grupo_id)) || { min: 0, max: 0 };
        const custo = nnum(rec.custos && rec.custos[it.grupo_id] != null ? rec.custos[it.grupo_id] : it.custo);
        const vt = custo * (1 + calc.bdi / 100);
        const pa = nnum(it.pct_anterior), pc = nnum(it.pct);
        return '<tr><td>' + it.grupo_id + '</td><td>' + esc(it.nome || '') + '</td><td>' + (calc.total > 0 ? fmtNum(custo / calc.total * 100, 2) + '%' : '—') + '</td><td>' + fmtBRL(custo) + '</td><td>' + fmtNum(pa, 2) + '%</td><td>' + fmtNum(pc - pa, 2) + '%</td><td>' + fmtNum(pc, 2) + '%</td><td>' + fmtBRL((pc - pa) / 100 * vt) + '</td><td>' + fmtBRL(pc / 100 * vt) + '</td></tr>';
      }).join('') + '</tbody></table>';
    h += '<p><b>Valor medido na PLS:</b> ' + fmtBRL(c.medido) + ' · <b>Acumulado:</b> ' + fmtBRL(c.acumulado) + ' · <b>Saldo:</b> ' + fmtBRL(c.saldo) + ' · <b>Evolução física (CEF):</b> ' + fmtNum(pctFisicoAcum(itens, rec), 1) + '%</p>';
    if (pls.observacoes) h += '<p><b>Ocorrências / observações:</b> ' + esc(pls.observacoes) + '</p>';
    h += '<h2>3. Relatório fotográfico</h2>' + (fotos.length ? '<div class="op-fotos">' + fotos.map(f => '<div class="op-foto"><img src="' + esc(f.src) + '" alt=""><div class="op-meta">' + esc([f.legenda, OU.fotoMeta(f)].filter(Boolean).join(' · ')) + '</div></div>').join('') + '</div>' : '<p class="op-meta">Nenhuma foto de RDO registrada no período desta PLS (inclua fotos no Diário de obra — fachada frontal, laterais e fundos).</p>');
    h += '<h2>4. Assinaturas</h2><table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Proponente</b><br>' + esc(pr.proponente_nome || (ctx.cliente && ctx.cliente.nome) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Responsável técnico pela execução</b><br>' + esc(pr.rt_exec_nome || '') + ' — ' + esc(pr.rt_exec_registro || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '. Entregar em PDF e Excel conforme a CAIXA; declaração de serviços efetivamente executados e materiais aplicados na obra.</p>';
    return h;
  }
  const WORD_CSS = 'body{font-family:Calibri,Arial,sans-serif;font-size:10pt;color:#111} h1{font-size:15pt;color:#141416;margin:0 0 4px} h2{font-size:11.5pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:14px 0 6px} table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;font-size:8.5pt} th{background:#141416;color:#fff} .op-meta{color:#555;font-size:8pt} .op-fotos{display:block} .op-foto{display:inline-block;width:31%;margin:2px;vertical-align:top;font-size:8pt} .op-foto img{width:100%;max-height:110px}';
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
  function pciXlsHtml(ctx, rec) {
    const pr = rec.proposta || {}, calc = calcCef(rec), cron = calcCron(rec, calc.totalBdi);
    let h = '<p class="tit">PROPOSTA DE CONSTRUÇÃO INDIVIDUAL — PCI</p><p class="sub">' + esc(ctx.obra.nome || '') + ' · ' + esc(pr.modalidade || MODALIDADES[0]) + ' · ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += '<table><tbody>' + linhaInfo('Proponente', pr.proponente_nome || (ctx.cliente && ctx.cliente.nome)) + linhaInfo('CPF', pr.proponente_cpf) + linhaInfo('E-mail', pr.proponente_email) + linhaInfo('Telefone', pr.proponente_tel) + linhaInfo('RT do projeto', (pr.rt_projeto_nome || '') + ' — ' + (pr.rt_projeto_registro || '')) + linhaInfo('RT da execução', (pr.rt_exec_nome || '') + ' — ' + (pr.rt_exec_registro || '')) + linhaInfo('Endereço', ctx.obra.endereco || (ctx.imovel && ctx.imovel.endereco)) + linhaInfo('Matrícula', pr.matricula) + linhaInfo('Coordenadas', pr.coordenadas) + linhaInfo('Executor / BDI', (pr.executor || '') + ' / ' + fmtNum(calc.bdi, 2) + '%') + linhaInfo('Referência de custo', pr.ref_custo) + '</tbody></table>';
    h += '<p class="tit">Custos e incidências</p><table><thead><tr><th>#</th><th>Serviço</th><th>Custo (R$)</th><th>Incidência (%)</th><th>Mín. (%)</th><th>Máx. (%)</th><th>Situação</th></tr></thead><tbody>' + calc.linhas.map(l => '<tr><td>' + l.g.id + '</td><td>' + esc(l.g.nome) + '</td><td>' + (l.custo > 0 ? fmtNum(l.custo, 2) : '') + '</td><td>' + (calc.total > 0 ? fmtNum(l.inc, 2) : '') + '</td><td>' + fmtNum(l.g.min, 2) + '</td><td>' + fmtNum(l.g.max, 2) + '</td><td>' + (l.custo <= 0 ? '' : (l.fora ? 'Fora da faixa' : 'OK')) + '</td></tr>').join('') + '<tr><td></td><td><b>Total</b></td><td><b>' + fmtNum(calc.total, 2) + '</b></td><td>100,00</td><td></td><td></td><td><b>BDI ' + fmtNum(calc.bdi, 2) + '% → ' + fmtNum(calc.totalBdi, 2) + '</b></td></tr></tbody></table>';
    h += '<p class="tit">Cronograma físico-financeiro</p>' + (cron.linhas.length ? '<table><thead><tr><th>Mês</th><th>Descrição</th><th>Parcela (%)</th><th>Acumulado (%)</th><th>Valor (R$)</th></tr></thead><tbody>' + cron.linhas.map(l => '<tr><td>' + esc(l.mes) + '</td><td>' + esc(l.descricao) + '</td><td>' + fmtNum(l.parcela, 2) + '</td><td>' + fmtNum(l.acumulado, 2) + '</td><td>' + fmtNum(l.valor, 2) + '</td></tr>').join('') + '</tbody></table>' : '<p>Nenhuma parcela cadastrada.</p>');
    h += '<p class="sub">Memorial: ' + esc(pr.memorial || '—') + '</p><p class="sub">Justificativa: ' + esc(pr.justificativa || '—') + '</p><p class="sub">Adicionais: ' + esc(pr.servicos_adicionais || '—') + '</p>';
    return h;
  }
  function plsXlsHtml(ctx, rec, pls) {
    const pr = rec.proposta || {}, calc = calcCef(rec), c = calcPls(pls, rec);
    const itens = Array.isArray(pls.itens) ? pls.itens : [];
    let h = '<p class="tit">PLANILHA DE LEVANTAMENTO DE SERVIÇOS — PLS nº ' + esc(pls.numero || '') + '</p><p class="sub">' + esc(ctx.obra.nome || '') + ' · ' + esc(dataBR(pls.data)) + ' · ' + esc(pr.proponente_nome || '') + '</p>';
    h += '<table><thead><tr><th>#</th><th>Serviço</th><th>Incidência (%)</th><th>Custo (R$)</th><th>% anterior</th><th>% período</th><th>% acumulado</th><th>Valor medido (R$)</th><th>Acumulado (R$)</th></tr></thead><tbody>' + itens.map(it => {
      const custo = nnum(rec.custos && rec.custos[it.grupo_id] != null ? rec.custos[it.grupo_id] : it.custo);
      const vt = custo * (1 + calc.bdi / 100); const pa = nnum(it.pct_anterior), pc = nnum(it.pct);
      return '<tr><td>' + it.grupo_id + '</td><td>' + esc(it.nome || '') + '</td><td>' + (calc.total > 0 ? fmtNum(custo / calc.total * 100, 2) : '') + '</td><td>' + fmtNum(custo, 2) + '</td><td>' + fmtNum(pa, 2) + '</td><td>' + fmtNum(pc - pa, 2) + '</td><td>' + fmtNum(pc, 2) + '</td><td>' + fmtNum((pc - pa) / 100 * vt, 2) + '</td><td>' + fmtNum(pc / 100 * vt, 2) + '</td></tr>';
    }).join('') + '</tbody></table><p class="sub">Medido: ' + fmtNum(c.medido, 2) + ' · Acumulado: ' + fmtNum(c.acumulado, 2) + ' · Saldo: ' + fmtNum(c.saldo, 2) + ' · Evolução física: ' + fmtNum(pctFisicoAcum(itens, rec), 1) + '%</p><p class="sub">Observações: ' + esc(pls.observacoes || '—') + '</p>';
    return h;
  }

  window.CefModulo = { renderAba, GRUPOS, calcCef, calcCron, calcPls };
})();
