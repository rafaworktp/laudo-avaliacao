/* ==========================================================================
   Módulo Vistorias e Inspeções
   - Vistoria de entrada/saída, inspeção periódica, segurança, cautelar de vizinhança
   - Checklist por grupo (estrutura, cobertura, instalações, acabamentos, áreas externas)
   - Registro de patologias (local, severidade, descrição, recomendação)
   - Fotos com legenda, data/hora e GPS (offline-first, sincroniza depois)
   - Relatório de vistoria em PDF (impressão), Word (.doc) e Excel (.xls)
   Entidade: vistorias (JSONB itens/patologias/fotos). Depende de core/plataforma.js,
   modules/plataforma.js, modules/obras.js (ObrasUI) e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtNum } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);
  let vistoriaAtual = null;

  const TIPOS = ['Vistoria de entrada', 'Vistoria de saída', 'Inspeção periódica', 'Inspeção de segurança', 'Vistoria cautelar de vizinhança', 'Outra'];
  const SITUACOES = [{ v: '', t: '—' }, { v: 'OK', t: 'OK' }, { v: 'Atenção', t: 'Atenção' }, { v: 'Problema', t: 'Problema' }, { v: 'N/A', t: 'N/A' }];
  const PARECERES = ['Aprovado', 'Aprovado com ressalvas', 'Reprovado', 'Em análise'];
  const SEVERIDADES = ['Baixa', 'Média', 'Alta', 'Crítica'];
  const GRUPOS = ['Estrutura', 'Cobertura', 'Instalações hidrossanitárias', 'Instalações elétricas', 'Esquadrias e vedações', 'Acabamentos', 'Áreas externas', 'Geral'];
  const CHECKLIST_PADRAO = [
    ['Estrutura', 'Fundação / infraestrutura aparente (recalques, trincas)'],
    ['Estrutura', 'Pilares, vigas e lajes (fissuras, flechas, corrosão)'],
    ['Estrutura', 'Alvenaria e paredes (fissuras, trincas, deslocamentos)'],
    ['Cobertura', 'Telhado, calhas e rufos (telhas, fixações, vazamentos)'],
    ['Cobertura', 'Forro e laje de cobertura (infiltrações e manchas)'],
    ['Instalações hidrossanitárias', 'Tubulações, registros e vazamentos aparentes'],
    ['Instalações hidrossanitárias', 'Caixa d\'água, reservatórios e bombas'],
    ['Instalações hidrossanitárias', 'Esgoto e águas pluviais (drenagem e caimentos)'],
    ['Instalações elétricas', 'Quadro de distribuição, disjuntores e aterramento'],
    ['Instalações elétricas', 'Tomadas, interruptores e fiação aparente'],
    ['Instalações elétricas', 'SPDA / para-raios (se aplicável)'],
    ['Esquadrias e vedações', 'Portas, janelas, ferragens e vedações'],
    ['Acabamentos', 'Revestimentos internos e externos (descolamento, trincas)'],
    ['Acabamentos', 'Pisos, soleiras e rodapés'],
    ['Acabamentos', 'Pintura (bolhas, mofo, descascamento)'],
    ['Acabamentos', 'Louças, metais e bancadas'],
    ['Áreas externas', 'Muros, calçadas, acessos e portões'],
    ['Áreas externas', 'Impermeabilização aparente, quintal e drenagem']
  ];

  // ---------- CSS ----------
  (function css() {
    if (document.getElementById('vst-css')) return;
    const s = document.createElement('style'); s.id = 'vst-css';
    s.textContent =
      '.eng .vst-check select{height:30px;font-size:11px;width:112px;padding:2px 4px}' +
      '.eng .vst-check input[type=text]{height:30px;font-size:11.5px;width:100%;min-width:170px;padding:3px 6px}' +
      '.eng .vst-check td{padding:7px 8px}' +
      '.eng .vst-check th{padding:8px}' +
      '.eng .vst-grupo td{background:#faf8f4;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);padding:6px 8px}' +
      '.eng .vst-fotos{display:flex;flex-wrap:wrap;gap:10px;padding:14px 16px}' +
      '.eng .vst-foto{width:176px;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#fff;position:relative}' +
      '.eng .vst-foto img{width:100%;height:124px;object-fit:cover;display:block}' +
      '.eng .vst-foto .vst-foto-cap{padding:6px 8px;font-size:9.5px;color:var(--muted);line-height:1.3;min-height:34px}' +
      '.eng .vst-foto .vst-foto-cap b{display:block;color:var(--ink);font-size:10.5px;font-weight:600;margin-bottom:2px}' +
      '.eng .vst-foto .vst-foto-rm{position:absolute;top:4px;right:4px;height:24px;width:24px;padding:0;font-size:12px;line-height:1;border-radius:6px}' +
      '.eng .vst-acoes{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);background:#fcfbf8}' +
      '.eng .vst-acoes button{height:30px;font-size:11px;padding:0 10px}' +
      '.eng .vst-upload{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px 16px 0}' +
      '.eng .vst-upload input[type=text]{height:34px;min-width:220px;flex:1 1 220px}' +
      '.eng .vst-upload input[type=file]{height:34px;flex:0 1 260px;padding:5px}' +
      '.eng .vst-upload button{height:34px;font-size:11px;padding:0 12px}' +
      '.eng .vst-sev{display:inline-block;font-size:9.5px;font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap}' +
      '.eng .vst-sev.baixa{background:#eaf2ec;color:#23543d;border:1px solid #c9dfd1}' +
      '.eng .vst-sev.media{background:#fdf6e7;color:#8a4f06;border:1px solid #f1dcae}' +
      '.eng .vst-sev.alta{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .vst-sev.critica{background:#9b2c2c;color:#fff;border:1px solid #9b2c2c}';
    document.head.appendChild(s);
  })();

  // ---------- cálculos ----------
  function calcVistoria(v) {
    const itens = Array.isArray(v.itens) ? v.itens : [];
    const aplic = itens.filter(i => i.situacao && i.situacao !== 'N/A');
    const ok = aplic.filter(i => i.situacao === 'OK').length;
    const atencao = aplic.filter(i => i.situacao === 'Atenção').length;
    const problema = aplic.filter(i => i.situacao === 'Problema').length;
    const sem = itens.filter(i => !i.situacao).length;
    const pct = aplic.length ? ok / aplic.length * 100 : 0;
    const patologias = Array.isArray(v.patologias) ? v.patologias : [];
    const fotos = Array.isArray(v.fotos) ? v.fotos : [];
    return { itens, aplic, ok, atencao, problema, sem, pct, patologias, fotos };
  }
  const parecerCls = p => /aprovado$/i.test(p || '') ? 'final' : /reprov/i.test(p || '') ? 'cancel' : 'draft';
  const sevCls = s => { const t = String(s || '').toLowerCase(); return /cr[ií]t/i.test(t) ? 'critica' : /alta/i.test(t) ? 'alta' : /m[eé]dia/i.test(t) ? 'media' : 'baixa'; };
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.vistorias === 'function') window.PlataformaViews.vistorias(); } catch (e) { /* ignora */ } };

  // ---------- fotos (redução + GPS) ----------
  const fotoMeta = f => {
    const p = [];
    if (f.data) { const d = new Date(f.data); if (isFinite(d.getTime())) p.push(d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })); }
    if (isFinite(f.lat) && isFinite(f.lon)) p.push(Number(f.lat).toFixed(6) + ', ' + Number(f.lon).toFixed(6) + (f.acc ? ' (±' + Math.round(f.acc) + ' m)' : ''));
    return p.join(' · ');
  };
  function reduzirFoto(file) {
    return new Promise((ok, erro) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const e = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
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

  // ---------- lista ----------
  async function renderVistorias() {
    const sec = document.querySelector('.view[data-view="vistorias"]'); if (!sec) return;
    if (vistoriaAtual) return renderDetalhe(sec);
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Módulo</span><h1>Vistorias e Inspeções</h1><p>Checklists, patologias, fotos com GPS e relatório técnico de vistoria.</p></div><div class="page-actions"><button type="button" id="vst-novo">+ Nova vistoria</button></div></div><div id="vst-conteudo"><div class="panel"><div class="empty">Carregando vistorias…</div></div></div>';
    sec.querySelector('#vst-novo').onclick = () => abrirVistoriaModal(null);
    const [res, cli, imv, obr] = await Promise.all([P.listar('vistorias'), P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    const box = sec.querySelector('#vst-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(b.data || b.atualizado_em || '').localeCompare(String(a.data || a.atualizado_em || '')));
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="vst-busca" type="text" placeholder="Buscar por vistoria, cliente, imóvel, endereço…"></div><span class="panel-count" id="vst-count"></span></div><div id="vst-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#vst-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(v => !term || [v.tipo, v.endereco, v.responsavel, v.parecer, (cli.lista.find(c => c.id === v.cliente_id) || {}).nome, (imv.lista.find(i => i.id === v.imovel_id) || {}).apelido].join(' ').toLowerCase().includes(term));
      box.querySelector('#vst-count').textContent = filtrada.length + ' de ' + lista.length + ' vistoria(s)';
      const listEl = box.querySelector('#vst-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhuma vistoria encontrada' : 'Nenhuma vistoria cadastrada ainda', lista.length ? 'Ajuste a busca.' : 'Cadastre a primeira vistoria para usar o checklist de inspeção, registrar patologias e fotos com GPS e emitir o relatório.', lista.length ? '' : '<button type="button" data-novo>+ Nova vistoria</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirVistoriaModal(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Vistoria</th><th>Data</th><th>Conformidade</th><th>Parecer</th><th></th></tr></thead><tbody>' + filtrada.map(v => {
        const c = calcVistoria(v);
        const vinculo = [(cli.lista.find(x => x.id === v.cliente_id) || {}).nome, (imv.lista.find(x => x.id === v.imovel_id) || {}).apelido || (imv.lista.find(x => x.id === v.imovel_id) || {}).endereco, v.endereco].filter(Boolean).join(' · ') || '—';
        return '<tr><td><div class="row-title">' + esc(v.tipo || 'Vistoria') + '</div><div class="row-sub">' + esc(vinculo) + '</div></td><td>' + esc(dataBR(v.data)) + '</td><td><div class="row-title">' + (c.aplic.length ? fmtNum(c.pct, 1) + '%' : '—') + '</div><div class="row-sub">' + c.ok + ' OK · ' + c.atencao + ' atenção · ' + c.problema + ' problema(s)</div></td><td>' + (v.parecer ? '<span class="status-badge ' + parecerCls(v.parecer) + '">' + esc(v.parecer) + '</span>' : '—') + '</td><td><div class="row-actions"><button type="button" data-abrir="' + esc(v.id) + '">Abrir</button><button type="button" class="sec" data-edit="' + esc(v.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(v.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.abrir) { vistoriaAtual = b.dataset.abrir; renderVistorias(); }
        if (b.dataset.edit) abrirVistoriaModal(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) {
          const v = lista.find(x => x.id === b.dataset.del);
          if (!confirm('Excluir a vistoria ' + (v ? v.tipo : '') + '?')) return;
          await P.excluir('vistorias', b.dataset.del); toast('Vistoria excluída.'); renderVistorias();
        }
      };
    };
    box.querySelector('#vst-busca').addEventListener('input', pintar);
    pintar();
  }

  async function abrirVistoriaModal(v) {
    v = v || {};
    const [cli, imv, obr] = await Promise.all([P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    const opc = (lista, campo) => [{ v: '', t: '— sem vínculo —' }].concat(lista.map(x => ({ v: x.id, t: x[campo] || 'Sem nome' })));
    const novo = !v.id;
    abrirModal({
      kicker: 'Vistorias', titulo: novo ? 'Nova vistoria' : 'Editar vistoria', salvar: novo ? 'Cadastrar e abrir checklist' : 'Salvar alterações',
      corpo: sel('Tipo de vistoria *', 'f-tipo', v.tipo || TIPOS[0], TIPOS) +
        inp('Data *', 'f-data', v.data || hojeISO(), { type: 'date' }) +
        sel('Cliente', 'f-cliente', v.cliente_id || '', opc(cli.lista, 'nome')) +
        sel('Imóvel', 'f-imovel', v.imovel_id || '', opc(imv.lista, 'apelido')) +
        sel('Obra (opcional)', 'f-obra', v.obra_id || '', opc(obr.lista, 'nome')) +
        inp('Endereço do imóvel vistoriado', 'f-end', v.endereco, null, 'full') +
        inp('Responsável técnico', 'f-resp', v.responsavel || (CORE.config && CORE.config.engenheiro) || '') +
        sel('Parecer', 'f-parecer', v.parecer || 'Em análise', PARECERES) +
        ta('Observações gerais', 'f-obs', v.observacoes, 'full'),
      salvar: async m => {
        const data = val(m, 'f-data'); if (!data) throw new Error('Informe a data da vistoria.');
        const itens = novo ? CHECKLIST_PADRAO.map(([grupo, item]) => ({ id: P.uid('vit'), grupo, item, situacao: '', obs: '' })) : (Array.isArray(v.itens) ? v.itens : []);
        const r = await P.salvar('vistorias', {
          id: v.id, tipo: val(m, 'f-tipo'), data, cliente_id: val(m, 'f-cliente'), imovel_id: val(m, 'f-imovel'), obra_id: val(m, 'f-obra'),
          endereco: val(m, 'f-end'), responsavel: val(m, 'f-resp'), parecer: val(m, 'f-parecer'), observacoes: val(m, 'f-obs'),
          itens, patologias: Array.isArray(v.patologias) ? v.patologias : [], fotos: Array.isArray(v.fotos) ? v.fotos : []
        });
        toast(r.sincronizado ? 'Vistoria salva e sincronizada.' : 'Vistoria salva neste navegador.');
        if (novo) { vistoriaAtual = (r.item && r.item.id) || (r.item || {}).id; }
        renderVistorias();
      }
    });
  }

  // ---------- detalhe ----------
  async function renderDetalhe(sec) {
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Vistorias</span><h1>Carregando vistoria…</h1></div></div>';
    const [res, cli, imv, obr] = await Promise.all([P.listar('vistorias'), P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    const v = res.lista.find(x => x.id === vistoriaAtual);
    if (!v) { vistoriaAtual = null; return renderVistorias(); }
    const ctx = { v, cliente: cli.lista.find(c => c.id === v.cliente_id), imovel: imv.lista.find(i => i.id === v.imovel_id), obra: obr.lista.find(o => o.id === v.obra_id) };
    const c = calcVistoria(v);
    const itens = c.itens;
    const vinculo = [ctx.cliente && ctx.cliente.nome, ctx.imovel && (ctx.imovel.apelido || ctx.imovel.endereco), v.endereco].filter(Boolean).join(' · ') || 'Sem vínculos';
    const grupos = [];
    itens.forEach(it => { if (!grupos.includes(it.grupo || 'Geral')) grupos.push(it.grupo || 'Geral'); });

    let html = '<div class="page-head"><div><button type="button" class="sec" id="vst-voltar" style="margin-bottom:8px">← Vistorias</button><span class="page-kicker">Vistoria e inspeção</span><h1>' + esc(v.tipo || 'Vistoria') + '</h1><p>' + esc([dataBR(v.data), vinculo, v.responsavel].filter(Boolean).join(' · ')) + '</p></div><div class="page-actions"><button type="button" class="sec" id="vst-editar">Editar dados</button><button type="button" id="vst-relatorio">Relatório (PDF)</button></div></div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-label">Conformidade</div><div class="stat-value">' + (c.aplic.length ? fmtNum(c.pct, 1) + '%' : '—') + '</div><div class="stat-note">' + c.ok + ' OK · ' + c.atencao + ' atenção · ' + c.problema + ' problema(s) · ' + (c.itens.length - c.aplic.length) + ' sem/N/A</div></div>' +
        '<div class="stat"><div class="stat-label">Itens do checklist</div><div class="stat-value">' + c.itens.length + '</div><div class="stat-note">' + grupos.length + ' grupo(s) inspecionado(s)</div></div>' +
        '<div class="stat"><div class="stat-label">Patologias</div><div class="stat-value">' + c.patologias.length + '</div><div class="stat-note">' + c.patologias.filter(p => /alta|cr[ií]t/i.test(p.severidade || '')).length + ' de severidade alta/crítica</div></div>' +
        '<div class="stat"><div class="stat-label">Parecer</div><div class="stat-value" style="font-size:16px">' + esc(v.parecer || 'Em análise') + '</div><div class="stat-note">' + c.fotos.length + ' foto(s) com GPS</div></div>' +
      '</div>';

    // checklist
    html += '<div class="panel"><div class="panel-toolbar"><strong>Checklist de inspeção</strong><span class="panel-count">' + c.itens.length + ' item(ns) · ' + (c.aplic.length ? fmtNum(c.pct, 1) + '% conforme' : 'sem itens avaliados') + '</span><button type="button" class="sec" id="vst-item-novo" style="margin-left:10px">+ Novo item</button></div>';
    if (!itens.length) html += vazio('Checklist vazio', 'Adicione itens de inspeção para avaliar a edificação.', '<button type="button" id="vst-item-novo2">+ Novo item</button>');
    else {
      html += '<div class="table-wrap"><table class="data-table vst-check"><thead><tr><th>Item</th><th style="width:128px">Situação</th><th>Observação</th><th></th></tr></thead><tbody>';
      grupos.forEach(g => {
        html += '<tr class="vst-grupo"><td colspan="4">' + esc(g) + '</td></tr>';
        itens.filter(it => (it.grupo || 'Geral') === g).forEach(it => {
          html += '<tr data-item="' + esc(it.id) + '" data-grupo="' + esc(it.grupo || 'Geral') + '" data-nome="' + esc(it.item || '') + '"><td>' + esc(it.item || '—') + '</td><td><select aria-label="Situação">' + SITUACOES.map(o => '<option value="' + esc(o.v) + '"' + (String(it.situacao || '') === o.v ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('') + '</select></td><td><input type="text" value="' + esc(it.obs || '') + '" placeholder="Observações do item"></td><td><div class="row-actions"><button type="button" class="btn-danger" data-item-del="' + esc(it.id) + '">×</button></div></td></tr>';
        });
      });
      html += '</tbody></table></div>';
      html += '<div class="vst-acoes"><button type="button" id="vst-salvar-check">Salvar checklist</button><button type="button" class="sec" id="vst-todos-ok">Marcar todos como OK</button><span class="ajuda" style="align-self:center">Use N/A para itens não aplicáveis. A conformidade considera apenas itens avaliados (OK, Atenção ou Problema).</span></div>';
    }
    html += '</div>';

    // patologias
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Patologias e ocorrências</strong><span class="panel-count">' + c.patologias.length + ' registro(s)</span><button type="button" id="vst-pat-nova" style="margin-left:10px">+ Nova patologia</button></div>';
    if (!c.patologias.length) html += vazio('Nenhuma patologia registrada', 'Registre fissuras, infiltrações, trincas, descolamentos e outras ocorrências com local, severidade e recomendação.', '<button type="button" id="vst-pat-nova2">+ Nova patologia</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Local</th><th>Descrição</th><th>Severidade</th><th>Recomendação</th><th></th></tr></thead><tbody>' + c.patologias.map(p => '<tr><td><div class="row-title">' + esc(p.local || '—') + '</div></td><td>' + esc(p.descricao || '—') + '</td><td><span class="vst-sev ' + sevCls(p.severidade) + '">' + esc(p.severidade || 'Baixa') + '</span></td><td>' + esc(p.recomendacao || '—') + '</td><td><div class="row-actions"><button type="button" class="sec" data-pat-edit="' + esc(p.id) + '">Editar</button><button type="button" class="btn-danger" data-pat-del="' + esc(p.id) + '">Excluir</button></div></td></tr>').join('') + '</tbody></table></div>';
    html += '</div>';

    // fotos
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Registro fotográfico</strong><span class="panel-count">' + c.fotos.length + ' foto(s)</span></div>' +
      '<div class="vst-upload"><input type="text" id="vst-foto-legenda" placeholder="Legenda das fotos (ex.: fachada, infiltração no forro)"><input type="file" id="vst-fotos-arq" accept="image/*" multiple><button type="button" id="vst-fotos-add">Adicionar fotos</button></div>' +
      (c.fotos.length ? '<div class="vst-fotos">' + c.fotos.map((f, i) => '<div class="vst-foto"><img src="' + esc(f.src) + '" alt=""><button type="button" class="btn-danger vst-foto-rm" data-foto-rm="' + i + '" title="Remover foto">×</button><div class="vst-foto-cap"><b>' + esc(f.legenda || 'Foto ' + (i + 1)) + '</b>' + esc(fotoMeta(f)) + '</div></div>').join('') + '</div>' : '<p class="ajuda" style="padding:10px 16px 14px;margin:0">Nenhuma foto adicionada. As fotos são reduzidas e salvas com legenda, data/hora e coordenadas GPS (quando autorizado).</p>') +
      '</div>';

    // parecer + emissão
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Parecer técnico e emissão</strong><span class="panel-count">' + esc(v.parecer || 'Em análise') + '</span></div><div style="padding:14px 16px"><div class="plat-form-grid">' + sel('Parecer', 'vst-parecer', v.parecer || 'Em análise', PARECERES) + '<label>Observações gerais<textarea id="vst-obs" rows="3">' + esc(v.observacoes || '') + '</textarea></label></div><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="vst-salvar-parecer">Salvar parecer</button><button type="button" class="sec" id="vst-word">Word (.doc)</button><button type="button" class="sec" id="vst-xls">Excel (.xls)</button><button type="button" class="sec" id="vst-print">Imprimir / PDF</button></div></div></div>';

    sec.innerHTML = html;

    // handlers
    sec.querySelector('#vst-voltar').onclick = () => { vistoriaAtual = null; renderVistorias(); };
    sec.querySelector('#vst-editar').onclick = () => abrirVistoriaModal(v);
    sec.querySelector('#vst-relatorio').onclick = () => imprimir(relatorioVistoriaHtml(ctx));
    sec.querySelector('#vst-print').onclick = () => imprimir(relatorioVistoriaHtml(ctx));
    sec.querySelector('#vst-word').onclick = () => wordDoc('Vistoria-' + slug(v.tipo + '-' + dataBR(v.data)), relatorioVistoriaHtml(ctx));
    sec.querySelector('#vst-xls').onclick = () => excelDoc('Vistoria-' + slug(v.tipo + '-' + dataBR(v.data)), vistoriaXlsHtml(ctx));

    const salvarChecklist = async () => {
      const novas = [...sec.querySelectorAll('#obr-aba, .view[data-view="vistorias"] table.vst-check tr[data-item]')].map(tr => ({
        id: tr.dataset.item, grupo: tr.dataset.grupo || 'Geral', item: tr.dataset.nome || '',
        situacao: (tr.querySelector('select') || {}).value || '', obs: ((tr.querySelector('input[type=text]') || {}).value || '').trim()
      }));
      const r = await P.salvar('vistorias', Object.assign({}, v, { itens: novas, data: v.data || null }));
      toast(r.sincronizado ? 'Checklist salvo e sincronizado.' : 'Checklist salvo neste navegador.');
      recarregar();
    };
    const btnSalvar = sec.querySelector('#vst-salvar-check'); if (btnSalvar) btnSalvar.onclick = salvarChecklist;
    const btnTodos = sec.querySelector('#vst-todos-ok');
    if (btnTodos) btnTodos.onclick = async () => { sec.querySelectorAll('table.vst-check tr[data-item] select').forEach(s => { s.value = 'OK'; }); await salvarChecklist(); };
    sec.querySelectorAll('#vst-item-novo, #vst-item-novo2').forEach(b => b.onclick = () => abrirItemModal(ctx));
    sec.querySelectorAll('[data-item-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Remover este item do checklist?')) return;
      const r = await P.salvar('vistorias', Object.assign({}, v, { itens: itens.filter(x => x.id !== b.dataset.itemDel), data: v.data || null }));
      toast('Item removido.'); recarregar();
    });
    sec.querySelectorAll('#vst-pat-nova, #vst-pat-nova2').forEach(b => b.onclick = () => abrirPatologiaModal(ctx, null));
    sec.querySelectorAll('[data-pat-edit]').forEach(b => b.onclick = () => abrirPatologiaModal(ctx, c.patologias.find(p => p.id === b.dataset.patEdit)));
    sec.querySelectorAll('[data-pat-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir esta patologia?')) return;
      await P.salvar('vistorias', Object.assign({}, v, { patologias: c.patologias.filter(p => p.id !== b.dataset.patDel), data: v.data || null }));
      toast('Patologia excluída.'); recarregar();
    });
    const arq = sec.querySelector('#vst-fotos-arq');
    if (arq) {
      const legendaEl = sec.querySelector('#vst-foto-legenda');
      const addFotos = async () => {
        if (!arq.files || !arq.files.length) { alert('Selecione uma ou mais fotos.'); return; }
        const pos = await obterPosicao(); const agora = new Date().toISOString();
        const novas = c.fotos.slice(); const legenda = (legendaEl.value || '').trim();
        for (const f of arq.files) { try { const item = { src: await reduzirFoto(f), legenda, data: agora }; if (pos) { item.lat = pos.lat; item.lon = pos.lon; item.acc = pos.acc; } novas.push(item); } catch (e) { /* ignora */ } }
        arq.value = ''; legendaEl.value = '';
        const r = await P.salvar('vistorias', Object.assign({}, v, { fotos: novas, data: v.data || null }));
        toast(novas.length - c.fotos.length + ' foto(s) adicionada(s).');
        recarregar();
      };
      sec.querySelector('#vst-fotos-add').onclick = addFotos;
      arq.addEventListener('change', () => { if (arq.files && arq.files.length) addFotos(); });
    }
    sec.querySelectorAll('[data-foto-rm]').forEach(b => b.onclick = async () => {
      if (!confirm('Remover esta foto?')) return;
      const novas = c.fotos.filter((_, i) => i !== Number(b.dataset.fotoRm));
      await P.salvar('vistorias', Object.assign({}, v, { fotos: novas, data: v.data || null }));
      toast('Foto removida.'); recarregar();
    });
    sec.querySelector('#vst-salvar-parecer').onclick = async () => {
      const r = await P.salvar('vistorias', Object.assign({}, v, { parecer: val(sec, 'vst-parecer'), observacoes: (sec.querySelector('#vst-obs') || {}).value || '', data: v.data || null }));
      toast(r.sincronizado ? 'Parecer salvo e sincronizado.' : 'Parecer salvo neste navegador.');
      recarregar();
    };
  }

  function abrirItemModal(ctx) {
    const v = ctx.v;
    const grupos = [];
    (v.itens || []).forEach(it => { if (!grupos.includes(it.grupo || 'Geral')) grupos.push(it.grupo || 'Geral'); });
    GRUPOS.forEach(g => { if (!grupos.includes(g)) grupos.push(g); });
    abrirModal({
      kicker: 'Checklist de vistoria', titulo: 'Novo item do checklist', salvar: 'Adicionar item',
      corpo: sel('Grupo', 'f-grupo', 'Geral', grupos) + inp('Descrição do item *', 'f-item', '', null, 'full'),
      salvar: async m => {
        const item = val(m, 'f-item'); if (!item) throw new Error('Descreva o item de inspeção.');
        const itens = (v.itens || []).concat([{ id: P.uid('vit'), grupo: val(m, 'f-grupo'), item, situacao: '', obs: '' }]);
        await P.salvar('vistorias', Object.assign({}, v, { itens, data: v.data || null }));
        toast('Item adicionado.'); recarregar();
      }
    });
  }
  function abrirPatologiaModal(ctx, p) {
    p = p || {};
    abrirModal({
      kicker: 'Vistorias — Patologias', titulo: p.id ? 'Editar patologia' : 'Nova patologia', salvar: p.id ? 'Salvar alterações' : 'Adicionar patologia',
      corpo: inp('Local (ambiente / elemento) *', 'f-local', p.local, null, 'full') + sel('Severidade', 'f-sev', p.severidade || 'Média', SEVERIDADES) + inp('Data da observação', 'f-data', p.data || ctx.v.data || hojeISO(), { type: 'date' }) + ta('Descrição da patologia *', 'f-desc', p.descricao, 'full') + ta('Recomendação / providência', 'f-rec', p.recomendacao, 'full'),
      salvar: async m => {
        const local = val(m, 'f-local'), desc = val(m, 'f-desc');
        if (!local) throw new Error('Informe o local da patologia.');
        if (!desc) throw new Error('Descreva a patologia.');
        const item = { id: p.id || P.uid('pat'), local, severidade: val(m, 'f-sev'), data: val(m, 'f-data') || null, descricao: desc, recomendacao: val(m, 'f-rec') };
        const arr = (ctx.v.patologias || []).slice();
        const idx = arr.findIndex(x => x.id === item.id);
        if (idx >= 0) arr[idx] = item; else arr.push(item);
        await P.salvar('vistorias', Object.assign({}, ctx.v, { patologias: arr, data: ctx.v.data || null }));
        toast('Patologia salva.'); recarregar();
      }
    });
  }

  // ---------- documentos ----------
  const slug = t => String(t || 'vistoria').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'vistoria';
  const dt = () => new Date().toLocaleDateString('pt-BR');
  const linhaInfo = (k, v) => '<tr><th style="width:30%">' + esc(k) + '</th><td>' + esc(v == null || v === '' ? '—' : v) + '</td></tr>';
  const escopoTexto = tipo => {
    const t = String(tipo || '');
    if (/entrada/i.test(t)) return 'Registro do estado de conservação do imóvel na data de entrega/ocupação, para comparação futura e proteção das partes.';
    if (/sa[ií]da/i.test(t)) return 'Registro do estado de conservação do imóvel na data de devolução/desocupação, confrontando-o com o estado de entrada.';
    if (/seguran/i.test(t)) return 'Inspeção de segurança de elementos estruturais, instalações e condições de uso, com identificação de riscos e recomendações.';
    if (/cautelar|vizinhan/i.test(t)) return 'Vistoria cautelar de vizinhança para registrar as condições dos imóveis lindeiros antes de obras, resguardando o responsável técnico e o proprietário.';
    return 'Inspeção técnica periódica das condições físicas e de conservação do imóvel, com registro de patologias e recomendações.';
  };
  function relatorioVistoriaHtml(ctx) {
    const { v, cliente, imovel, obra } = ctx, c = calcVistoria(v);
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    let h = '<h1>RELATÓRIO DE VISTORIA E INSPEÇÃO</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(v.tipo || 'Vistoria') + ' · ' + esc(dataBR(v.data)) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += '<h2>1. Identificação</h2><table><tbody>' + linhaInfo('Tipo de vistoria', v.tipo) + linhaInfo('Data', dataBR(v.data)) + linhaInfo('Cliente / solicitante', cliente && cliente.nome) + linhaInfo('Imóvel', imovel && (imovel.apelido || imovel.endereco)) + linhaInfo('Obra vinculada', obra && obra.nome) + linhaInfo('Endereço', v.endereco || (imovel && imovel.endereco) || (obra && obra.endereco)) + linhaInfo('Responsável técnico', v.responsavel) + linhaInfo('Parecer', v.parecer) + '</tbody></table>';
    h += '<h2>2. Objetivo e escopo</h2><p>' + esc(escopoTexto(v.tipo)) + '</p><p class="op-meta">A inspeção é visual e assistemática, limitada às condições observáveis na data, sem ensaios destrutivos ou abertura de elementos. O parecer não substitui laudos estruturais específicos quando indicados.</p>';
    h += '<h2>3. Checklist de inspeção</h2>';
    if (!c.itens.length) h += '<p>Nenhum item de checklist registrado.</p>';
    else {
      const grupos = []; c.itens.forEach(it => { const g = it.grupo || 'Geral'; if (!grupos.includes(g)) grupos.push(g); });
      h += '<table><thead><tr><th>Grupo / item</th><th>Situação</th><th>Observação</th></tr></thead><tbody>';
      grupos.forEach(g => {
        h += '<tr><td colspan="3"><b>' + esc(g) + '</b></td></tr>';
        c.itens.filter(it => (it.grupo || 'Geral') === g).forEach(it => { h += '<tr><td>' + esc(it.item || '') + '</td><td>' + esc(it.situacao || '—') + '</td><td>' + esc(it.obs || '') + '</td></tr>'; });
      });
      h += '</tbody></table><p><b>Conformidade:</b> ' + (c.aplic.length ? fmtNum(c.pct, 1) + '%' : '—') + ' (' + c.ok + ' OK · ' + c.atencao + ' atenção · ' + c.problema + ' problema(s) · ' + (c.itens.length - c.aplic.length) + ' sem avaliação/N/A)</p>';
    }
    h += '<h2>4. Patologias e ocorrências</h2>';
    if (!c.patologias.length) h += '<p>Nenhuma patologia registrada.</p>';
    else h += '<table><thead><tr><th>Local</th><th>Descrição</th><th>Severidade</th><th>Recomendação</th></tr></thead><tbody>' + c.patologias.map(p => '<tr><td>' + esc(p.local || '') + '</td><td>' + esc(p.descricao || '') + '</td><td>' + esc(p.severidade || '') + '</td><td>' + esc(p.recomendacao || '') + '</td></tr>').join('') + '</tbody></table>';
    h += '<h2>5. Registro fotográfico</h2>' + (c.fotos.length ? '<div class="op-fotos">' + c.fotos.map((f, i) => '<div class="op-foto"><img src="' + esc(f.src) + '" alt=""><div class="op-meta">' + esc([f.legenda || 'Foto ' + (i + 1), fotoMeta(f)].filter(Boolean).join(' · ')) + '</div></div>').join('') + '</div>' : '<p class="op-meta">Nenhuma foto registrada.</p>');
    h += '<h2>6. Parecer e conclusão</h2><p><b>Parecer:</b> ' + esc(v.parecer || 'Em análise') + '</p>' + (v.observacoes ? '<p><b>Observações gerais:</b> ' + esc(v.observacoes) + '</p>' : '') + '<p class="op-meta">Recomenda-se a reavaliação dos itens classificados como Atenção ou Problema e a execução das providências indicadas no prazo sugerido pelo responsável técnico.</p>';
    h += '<h2>7. Assinaturas</h2><table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Responsável técnico</b><br>' + esc(v.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Cliente / solicitante</b><br>' + esc(cliente && cliente.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '.</p>';
    return h;
  }
  function vistoriaXlsHtml(ctx) {
    const { v, cliente } = ctx, c = calcVistoria(v);
    let h = '<p class="tit">VISTORIA — ' + esc(v.tipo || '') + '</p><p class="sub">' + esc(cliente && cliente.nome || '') + ' · ' + esc(dataBR(v.data)) + ' · ' + esc(v.parecer || '') + '</p>';
    h += '<table><thead><tr><th>Grupo</th><th>Item</th><th>Situação</th><th>Observação</th></tr></thead><tbody>' + c.itens.map(it => '<tr><td>' + esc(it.grupo || '') + '</td><td>' + esc(it.item || '') + '</td><td>' + esc(it.situacao || '') + '</td><td>' + esc(it.obs || '') + '</td></tr>').join('') + '</tbody></table>';
    if (c.patologias.length) h += '<p class="sub"><b>Patologias</b></p><table><thead><tr><th>Local</th><th>Descrição</th><th>Severidade</th><th>Recomendação</th></tr></thead><tbody>' + c.patologias.map(p => '<tr><td>' + esc(p.local || '') + '</td><td>' + esc(p.descricao || '') + '</td><td>' + esc(p.severidade || '') + '</td><td>' + esc(p.recomendacao || '') + '</td></tr>').join('') + '</tbody></table>';
    return h;
  }
  const WORD_CSS = 'body{font-family:Calibri,Arial,sans-serif;font-size:10pt;color:#111} h1{font-size:15pt;color:#141416;margin:0 0 4px} h2{font-size:11.5pt;color:#141416;border-bottom:2px solid #C6A15B;padding-bottom:2px;margin:14px 0 6px} table{border-collapse:collapse;width:100%;margin:6px 0} th,td{border:1px solid #8f8a80;padding:3px 5px;text-align:left;vertical-align:top;font-size:8.5pt} th{background:#141416;color:#fff} .op-meta{color:#555;font-size:8pt} .op-fotos{display:block} .op-foto{display:inline-block;width:31%;margin:2px;vertical-align:top;font-size:8pt} .op-foto img{width:100%;max-height:110px}';
  function wordDoc(nome, bodyHtml) {
    try { const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(nome) + '</title><style>' + WORD_CSS + '</style></head><body>' + bodyHtml + '</body></html>'; baixarArquivo(nome + '.doc', '\ufeff' + doc, 'application/msword'); toast('Word exportado (.doc).'); } catch (e) { alert('Não foi possível exportar o Word: ' + e.message); }
  }
  const XLS_CSS = 'td,th{border:1px solid #999;padding:3px 6px;font-family:Arial;font-size:10pt;vertical-align:top} th{background:#141416;color:#fff} .tit{font-size:14pt;font-weight:bold;color:#141416} .sub{font-size:9pt;color:#555}';
  function excelDoc(nome, bodyHtml) {
    try { const doc = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>' + XLS_CSS + '</style></head><body>' + bodyHtml + '</body></html>'; baixarArquivo(nome + '.xls', '\ufeff' + doc, 'application/vnd.ms-excel'); toast('Excel exportado (.xls).'); } catch (e) { alert('Não foi possível exportar o Excel: ' + e.message); }
  }

  // ---------- registro ----------
  window.VistoriasModulo = { calcVistoria, relatorioVistoriaHtml, CHECKLIST_PADRAO };
  P.registerView('vistorias', renderVistorias);
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('.module-link[data-view="vistorias"]'); if (a) vistoriaAtual = null; }, true);
})();
