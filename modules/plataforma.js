/* ==========================================================================
   Módulos da plataforma (Fase 0):
   Dashboard · Clientes · Imóveis · Obras · Documentos · Configurações
   Depende de core/plataforma.js (window.Plataforma) e app.js (window.PlataformaCore).
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma;
  const CORE = window.PlataformaCore || {};
  if (!P) return;
  const $ = s => document.querySelector(s);
  const esc = CORE.esc || (t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fmtBRL = CORE.fmtBRL || (v => 'R$ ' + (Number(v) || 0).toFixed(2));
  const fmtNum = CORE.fmtNum || (v => String(v == null ? '' : v));
  const toast = CORE.toast || (() => {});
  const setView = CORE.setView || (() => {});
  const dataBR = v => { if (!v) return '—'; const m = String(v).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v); };
  const dataHora = v => { if (!v) return '—'; const d = new Date(v); return isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : String(v); };
  const num = v => { const s = String(v == null ? '' : v).trim(); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; };
  const val = (m, id) => { const e = m.querySelector('#' + id); return e ? String(e.value || '').trim() : ''; };
  const inp = (label, id, v, attrs, cls) => '<label' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(label) + '<input id="' + id + '" type="' + ((attrs && attrs.type) || 'text') + '" value="' + esc(v == null ? '' : v) + '" ' + ((attrs && attrs.extra) || '') + '></label>';
  const sel = (label, id, v, opcoes, cls) => '<label' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(label) + '<select id="' + id + '">' + opcoes.map(o => { const ov = typeof o === 'string' ? o : o.v, ot = typeof o === 'string' ? o : o.t; return '<option value="' + esc(ov) + '"' + (String(v == null ? '' : v) === String(ov) ? ' selected' : '') + '>' + esc(ot) + '</option>'; }).join('') + '</select></label>';
  const ta = (label, id, v, cls) => '<label' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(label) + '<textarea id="' + id + '" rows="3">' + esc(v || '') + '</textarea></label>';
  const vazio = (titulo, texto, botao) => '<div class="empty"><strong>' + esc(titulo) + '</strong><p>' + esc(texto) + '</p>' + (botao || '') + '</div>';
  const lupa = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
  const nomeCliente = (clientes, id) => { const c = (clientes || []).find(x => x.id === id); return c ? (c.nome || '') : ''; };
  const nomeImovel = (imoveis, id) => { const i = (imoveis || []).find(x => x.id === id); return i ? (i.apelido || i.endereco || '') : ''; };
  const nomeObra = (obras, id) => { const o = (obras || []).find(x => x.id === id); return o ? (o.nome || '') : ''; };
  const opcoesDe = (lista, campo, vazioTxt) => [{ v: '', t: vazioTxt || '— sem vínculo —' }].concat((lista || []).map(x => ({ v: x.id, t: x[campo] || 'Sem nome' })));

  // ---------- CSS específico da plataforma ----------
  (function css() {
    if (document.getElementById('plataforma-css')) return;
    const s = document.createElement('style'); s.id = 'plataforma-css';
    s.textContent = '.eng .plat-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;margin-top:12px}' +
      '@media(max-width:980px){.eng .plat-grid{grid-template-columns:1fr}}' +
      '.eng .plat-modulos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:14px 16px}' +
      '@media(max-width:720px){.eng .plat-modulos{grid-template-columns:1fr 1fr}}' +
      '.eng .plat-mod{text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:3px;background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:12px;height:auto;box-shadow:none;white-space:normal;line-height:1.3}' +
      '.eng .plat-mod:hover{background:var(--surface-2);border-color:var(--gold)}' +
      '.eng .plat-mod b{font-size:12.5px;font-weight:650}' +
      '.eng .plat-mod em{font-style:normal;font-size:10px;color:var(--gold-2);font-weight:700}' +
      '.eng .plat-mod span{font-size:10.5px;color:var(--muted);font-weight:400}' +
      '.eng .plat-lista{display:flex;flex-direction:column}' +
      '.eng .plat-linha{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid #eef1f5}' +
      '.eng .plat-linha:last-child{border-bottom:0}' +
      '.eng .plat-linha .pl-main{flex:1;min-width:0}' +
      '.eng .plat-linha .pl-main b{display:block;font-size:12px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.eng .plat-linha .pl-main span{font-size:10.5px;color:var(--muted)}' +
      '.eng .plat-aviso{margin:0 0 12px;padding:9px 12px;border-radius:8px;background:var(--gold-soft);border:1px solid var(--gold-line);color:#6b5322;font-size:11px}' +
      '.eng .plat-chip{display:inline-block;font-size:10px;padding:2px 8px;border-radius:999px;background:var(--gold-soft);color:#6b5322;border:1px solid var(--gold-line);font-weight:600;white-space:nowrap}' +
      '.eng .plat-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}' +
      '@media(max-width:600px){.eng .plat-form-grid{grid-template-columns:1fr}}' +
      '.eng .plat-form-grid label{display:flex;flex-direction:column;gap:4px;font-size:10.5px;font-weight:600;color:var(--ink-2)}' +
      '.eng .plat-form-grid label.full{grid-column:1/-1}' +
      '.eng .plat-form-grid input,.eng .plat-form-grid select,.eng .plat-form-grid textarea{height:36px;font-size:12px;width:100%}' +
      '.eng .plat-form-grid textarea{height:auto}' +
      '.eng .plat-form-grid input[type=color]{padding:2px 4px;width:100%}';
    document.head.appendChild(s);
  })();

  // ---------- views ----------
  const VIEWS = ['dashboard', 'clientes', 'imoveis', 'obras', 'documentos', 'config', 'vistorias', 'financeiro', 'metodos', 'referenciais'];
  function garantirViews() {
    const box = document.querySelector('.views'); if (!box) return;
    VIEWS.forEach(v => {
      if (!box.querySelector('.view[data-view="' + v + '"]')) {
        const s = document.createElement('section'); s.className = 'view page-view'; s.dataset.view = v; s.hidden = true; box.appendChild(s);
      }
    });
  }

  function avisoConexao(res) {
    const st = P.status();
    if (res && res.erro) return '<div class="plat-aviso"><b>Sem sincronização:</b> ' + esc(res.erro) + '. Os dados continuam salvos neste navegador. No modo nuvem, crie as tabelas com o script <code>supabase/plataforma.sql</code>.</div>';
    if (!st.conectado) return '<div class="plat-aviso">Modo local: os cadastros ficam salvos neste navegador. Entre na nuvem (ou use o servidor local) para sincronizar entre computadores.</div>';
    return '';
  }

  // ---------- modal e helpers ----------
  function fecharModal() { const m = document.getElementById('plat-modal'); if (m) m.remove(); }
  function abrirModal(opts) {
    fecharModal();
    const m = document.createElement('div');
    m.className = 'modal'; m.id = 'plat-modal';
    m.innerHTML = '<div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="page-kicker">' + esc(opts.kicker || 'Cadastro') + '</span><h3>' + esc(opts.titulo) + '</h3></div><button type="button" class="icon-btn" data-fechar aria-label="Fechar">×</button></div><div class="modal-body"><div class="plat-form-grid">' + opts.corpo + '</div><div class="form-error" id="plat-erro"></div></div><div class="modal-actions"><button type="button" class="sec" data-fechar>Cancelar</button><button type="button" id="plat-salvar">' + esc(opts.salvar || 'Salvar') + '</button></div></div>';
    document.body.appendChild(m);
    m.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', fecharModal));
    m.addEventListener('click', e => { if (e.target === m) fecharModal(); });
    const btn = m.querySelector('#plat-salvar');
    btn.addEventListener('click', async () => {
      const err = m.querySelector('#plat-erro'); err.textContent = '';
      btn.disabled = true; const old = btn.textContent; btn.textContent = 'Salvando…';
      try { const r = await opts.salvar(m); if (r !== false) fecharModal(); }
      catch (e) { err.textContent = (e && e.message) || 'Não foi possível salvar.'; }
      finally { btn.disabled = false; btn.textContent = old; }
    });
    if (opts.depois) opts.depois(m);
    setTimeout(() => { const f = m.querySelector('.modal-body input, .modal-body select, .modal-body textarea'); if (f) f.focus(); }, 60);
    return m;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });
  async function salvarEnt(ent, obj) {
    const r = await P.salvar(ent, obj);
    toast(r.sincronizado ? 'Salvo e sincronizado.' : 'Salvo neste navegador.');
    return r;
  }
  function ligarCep(m, cepId, mapa) {
    const el = m.querySelector('#' + cepId); if (!el) return;
    el.addEventListener('blur', async () => {
      const cep = el.value.replace(/\D/g, ''); if (cep.length !== 8) return;
      try {
        const r = await fetch('https://brasilapi.com.br/api/cep/v2/' + cep, { cache: 'no-store' });
        if (!r.ok) return;
        const j = await r.json();
        const set = (k, v) => { const e = mapa[k] && m.querySelector('#' + mapa[k]); if (e && v) e.value = v; };
        set('endereco', j.street); set('bairro', j.neighborhood); set('cidade', j.city); set('uf', j.state);
        if (mapa.cidadeUf) { const e = m.querySelector('#' + mapa.cidadeUf); if (e) e.value = [j.city, j.state].filter(Boolean).join('/'); }
      } catch (e) { /* silencioso */ }
    });
  }
  function abrirLaudoDoDashboard(id) {
    const selL = document.getElementById('sel-laudo');
    if (selL) { selL.value = id; selL.dispatchEvent(new Event('change', { bubbles: true })); }
    setView('form');
  }
  function novoLaudo() {
    setView('form');
    const b = document.getElementById('b-novo'); if (b) b.click();
  }

  // ===================== DASHBOARD =====================
  async function renderDashboard() {
    const sec = document.querySelector('.view[data-view="dashboard"]'); if (!sec) return;
    const st = P.status();
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Visão geral</span><h1>Dashboard</h1><p>Laudos, obras e cadastros do escritório em um só lugar.</p></div><div class="page-actions"><button type="button" class="sec" data-go="clientes">Clientes</button><button type="button" class="sec" data-go="obras">Obras</button><button type="button" data-novo-laudo>+ Novo laudo</button></div></div><div id="dash-conteudo"><div class="panel"><div class="empty">Carregando painel…</div></div></div>';
    sec.querySelector('[data-novo-laudo]').onclick = novoLaudo;
    sec.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setView(b.dataset.go));
    const [cli, imv, obr, doc, vst, hon, par] = await Promise.all([P.listar('clientes'), P.listar('imoveis'), P.listar('obras'), P.listar('documentos'), P.listar('vistorias'), P.listar('honorarios'), P.listar('pareceres')]);
    const box = sec.querySelector('#dash-conteudo'); if (!box) return;
    const laudos = (CORE.getLaudos && CORE.getLaudos()) || {};
    const arr = Object.keys(laudos).map(id => Object.assign({ id }, laudos[id] || {}));
    const rasc = arr.filter(l => l.status !== 'final').length, fin = arr.length - rasc;
    const valorTotal = arr.reduce((s, l) => { const v = Number(String((l.dados || {}).res_num || '').replace(',', '.')); return s + (isFinite(v) ? v : 0); }, 0);
    const obrasAtivas = obr.lista.filter(o => !/conclu|encerrad|cancel/i.test(o.status || '')).length;
    const erro = cli.erro || imv.erro || obr.erro || doc.erro || vst.erro || hon.erro || par.erro;
    const modulos = [
      { view: 'laudos', nome: 'Laudos e Avaliações', desc: 'NBR 14653 · fatores, OLS, índices, CIB/Sinter', qtd: arr.length + ' laudo(s)' },
      { view: 'metodos', nome: 'Métodos avançados e pareceres', desc: 'Evolutivo, rural (NBR 14653-3) e PTAM', qtd: par.lista.length + ' parecer(es)' },
      { view: 'obras', nome: 'Acompanhamento de Obras', desc: 'Cronograma, RDO, medições, CEF, orçamento e financeiro', qtd: obr.lista.length + ' obra(s)' },
      { view: 'vistorias', nome: 'Vistorias e Inspeções', desc: 'Checklist, patologias, fotos GPS e relatório', qtd: vst.lista.length + ' vistoria(s)' },
      { view: 'clientes', nome: 'Clientes', desc: 'Pessoas físicas e jurídicas', qtd: cli.lista.length + ' cliente(s)' },
      { view: 'imoveis', nome: 'Imóveis', desc: 'Matrícula, CIB, áreas, endereço', qtd: imv.lista.length + ' imóvel(is)' },
      { view: 'documentos', nome: 'Documentos e ART/RRT', desc: 'Matrículas, IPTU, ART, contratos, validade', qtd: doc.lista.length + ' documento(s)' },
      { view: 'financeiro', nome: 'Financeiro do escritório', desc: 'Honorários, propostas, contratos e recibos', qtd: hon.lista.length + ' lançamento(s)' },
      { view: 'config', nome: 'Configurações', desc: 'Marca, backup e conexão', qtd: st.modo }
    ];
    const ultimos = arr.slice().sort((a, b) => String(b.atualizado || '').localeCompare(String(a.atualizado || ''))).slice(0, 5);
    box.innerHTML = avisoConexao({ erro }) +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-label">Laudos</div><div class="stat-value">' + arr.length + '</div><div class="stat-note">' + rasc + ' rascunho(s) · ' + fin + ' finalizado(s)</div></div>' +
        '<div class="stat"><div class="stat-label">Valor avaliado</div><div class="stat-value" style="font-size:19px">' + (valorTotal > 0 ? fmtBRL(valorTotal) : '—') + '</div><div class="stat-note">soma dos valores finais</div></div>' +
        '<div class="stat"><div class="stat-label">Obras ativas</div><div class="stat-value">' + obrasAtivas + '</div><div class="stat-note">' + obr.lista.length + ' obra(s) cadastrada(s)</div></div>' +
        '<div class="stat"><div class="stat-label">Cadastros</div><div class="stat-value">' + (cli.lista.length + imv.lista.length) + '</div><div class="stat-note">' + cli.lista.length + ' cliente(s) · ' + imv.lista.length + ' imóvel(is)</div></div>' +
      '</div>' +
      '<div class="plat-grid">' +
        '<div class="panel"><div class="panel-toolbar"><strong>Módulos</strong><span class="panel-count">tenant: ' + esc(st.tenant) + '</span></div><div class="plat-modulos">' +
          modulos.map(m => '<button type="button" class="plat-mod" data-go="' + m.view + '"><b>' + esc(m.nome) + '</b><em>' + esc(m.qtd) + '</em><span>' + esc(m.desc) + '</span></button>').join('') +
        '</div></div>' +
        '<div class="panel"><div class="panel-toolbar"><strong>Últimos laudos</strong><span class="panel-count">' + arr.length + ' no total</span></div>' +
          (ultimos.length ? '<div class="plat-lista">' + ultimos.map(l => '<div class="plat-linha"><div class="pl-main"><b>' + esc(l.nome || l.id) + '</b><span>' + esc(dataHora(l.atualizado)) + '</span></div><span class="status-badge ' + (l.status === 'final' ? 'final' : 'draft') + '">' + (l.status === 'final' ? 'Final' : 'Rascunho') + '</span><button type="button" class="sec" data-abrir-laudo="' + esc(l.id) + '">Abrir</button></div>').join('') + '</div>' : vazio('Nenhum laudo ainda', 'Crie o primeiro laudo no módulo Laudos.')) +
        '</div>' +
      '</div>' +
      '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Obras recentes</strong><span class="panel-count">' + obr.lista.length + ' cadastrada(s)</span></div>' +
        (obr.lista.length ? '<div class="plat-lista">' + obr.lista.slice(0, 5).map(o => '<div class="plat-linha"><div class="pl-main"><b>' + esc(o.nome || 'Obra') + '</b><span>' + esc([nomeCliente(cli.lista, o.cliente_id), o.tipo, o.valor_contratado ? fmtBRL(o.valor_contratado) : ''].filter(Boolean).join(' · ')) + '</span></div><span class="plat-chip">' + esc(o.status || 'Planejamento') + '</span></div>').join('') + '</div>' : vazio('Nenhuma obra cadastrada', 'Cadastre obras no módulo Obras (cronograma, RDO e medições chegam na próxima etapa).')) +
      '</div>';
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setView(b.dataset.go));
    box.querySelectorAll('[data-abrir-laudo]').forEach(b => b.onclick = () => abrirLaudoDoDashboard(b.dataset.abrirLaudo));
  }

  // ===================== CLIENTES =====================
  async function renderClientes() {
    const sec = document.querySelector('.view[data-view="clientes"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Cadastros</span><h1>Clientes</h1><p>Pessoas físicas e jurídicas atendidas pelo escritório.</p></div><div class="page-actions"><button type="button" id="cli-novo">+ Novo cliente</button></div></div><div id="cli-conteudo"><div class="panel"><div class="empty">Carregando clientes…</div></div></div>';
    sec.querySelector('#cli-novo').onclick = () => abrirCliente(null);
    const res = await P.listar('clientes');
    const box = sec.querySelector('#cli-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
    box.innerHTML = avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><div class="search">' + lupa + '<input id="cli-busca" type="text" placeholder="Buscar por nome, documento, cidade…"></div><span class="panel-count" id="cli-count"></span></div><div id="cli-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#cli-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(c => !term || [c.nome, c.documento, c.telefone, c.email, c.cidade, c.endereco].join(' ').toLowerCase().includes(term));
      box.querySelector('#cli-count').textContent = filtrada.length + ' de ' + lista.length + ' cliente(s)';
      const listEl = box.querySelector('#cli-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado ainda', lista.length ? 'Ajuste a busca.' : 'Cadastre o primeiro cliente para vincular laudos, imóveis e obras.', lista.length ? '' : '<button type="button" data-novo>+ Novo cliente</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirCliente(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>Contato</th><th>Cidade</th><th>Atualizado</th><th></th></tr></thead><tbody>' + filtrada.map(c => '<tr><td><div class="row-title">' + esc(c.nome || '—') + '</div><div class="row-sub">' + esc([c.tipo, c.documento].filter(Boolean).join(' · ') || '—') + '</div></td><td><div class="row-title">' + esc(c.telefone || '—') + '</div><div class="row-sub">' + esc(c.email || '') + '</div></td><td>' + esc(c.cidade || '—') + '</td><td>' + esc(dataHora(c.atualizado_em)) + '</td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(c.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(c.id) + '">Excluir</button></div></td></tr>').join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.edit) abrirCliente(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) { const c = lista.find(x => x.id === b.dataset.del); if (!confirm('Excluir o cliente ' + (c ? c.nome : '') + '?')) return; const r = await P.excluir('clientes', b.dataset.del); toast(r.sincronizado ? 'Cliente excluído.' : 'Cliente excluído deste navegador.'); renderClientes(); }
      };
    };
    box.querySelector('#cli-busca').addEventListener('input', pintar);
    pintar();
  }
  function abrirCliente(c) {
    c = c || {};
    abrirModal({
      kicker: 'Clientes', titulo: c.id ? 'Editar cliente' : 'Novo cliente', salvar: c.id ? 'Salvar alterações' : 'Cadastrar cliente',
      corpo: inp('Nome completo *', 'f-nome', c.nome) + sel('Tipo', 'f-tipo', c.tipo || 'Pessoa física', ['Pessoa física', 'Pessoa jurídica']) + inp('CPF / CNPJ', 'f-doc', c.documento) + inp('Telefone / WhatsApp', 'f-tel', c.telefone) + inp('E-mail', 'f-email', c.email, { type: 'email' }) + inp('CEP (preenche endereço)', 'f-cep', c.cep) + inp('Endereço', 'f-end', c.endereco, null, 'full') + inp('Cidade / UF', 'f-cidade', c.cidade) + inp('Observações', 'f-obs', c.observacoes, null, 'full'),
      depois: m => ligarCep(m, 'f-cep', { endereco: 'f-end', cidadeUf: 'f-cidade' }),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome do cliente.');
        await salvarEnt('clientes', { id: c.id, nome, tipo: val(m, 'f-tipo'), documento: val(m, 'f-doc'), telefone: val(m, 'f-tel'), email: val(m, 'f-email'), cep: val(m, 'f-cep'), endereco: val(m, 'f-end'), cidade: val(m, 'f-cidade'), observacoes: val(m, 'f-obs') });
        renderClientes();
      }
    });
  }

  // ===================== IMÓVEIS =====================
  async function renderImoveis() {
    const sec = document.querySelector('.view[data-view="imoveis"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Cadastros</span><h1>Imóveis</h1><p>Imóveis e empreendimentos vinculados a clientes, laudos e obras.</p></div><div class="page-actions"><button type="button" id="imv-novo">+ Novo imóvel</button></div></div><div id="imv-conteudo"><div class="panel"><div class="empty">Carregando imóveis…</div></div></div>';
    sec.querySelector('#imv-novo').onclick = () => abrirImovel(null);
    const [res, cli] = await Promise.all([P.listar('imoveis'), P.listar('clientes')]);
    const box = sec.querySelector('#imv-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(a.apelido || a.endereco || '').localeCompare(String(b.apelido || b.endereco || ''), 'pt-BR'));
    box.innerHTML = avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><div class="search">' + lupa + '<input id="imv-busca" type="text" placeholder="Buscar por apelido, endereço, CIB, cliente…"></div><span class="panel-count" id="imv-count"></span></div><div id="imv-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#imv-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(i => !term || [i.apelido, i.endereco, i.bairro, i.cidade, i.cib, i.matricula, i.tipo, nomeCliente(cli.lista, i.cliente_id)].join(' ').toLowerCase().includes(term));
      box.querySelector('#imv-count').textContent = filtrada.length + ' de ' + lista.length + ' imóvel(is)';
      const listEl = box.querySelector('#imv-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhum imóvel encontrado' : 'Nenhum imóvel cadastrado ainda', lista.length ? 'Ajuste a busca.' : 'Cadastre o primeiro imóvel para vincular laudos, obras e documentos.', lista.length ? '' : '<button type="button" data-novo>+ Novo imóvel</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirImovel(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Imóvel</th><th>Cliente</th><th>CIB</th><th>Área</th><th></th></tr></thead><tbody>' + filtrada.map(i => {
        const areas = [i.area_terreno ? 'Terreno ' + fmtNum(i.area_terreno, 2) + ' m²' : '', i.area_construida ? 'Constr. ' + fmtNum(i.area_construida, 2) + ' m²' : ''].filter(Boolean).join(' · ') || '—';
        return '<tr><td><div class="row-title">' + esc(i.apelido || '—') + '</div><div class="row-sub">' + esc([i.tipo, i.endereco, i.bairro, i.cidade].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(nomeCliente(cli.lista, i.cliente_id) || '—') + '</td><td>' + esc(i.cib || '—') + '</td><td>' + esc(areas) + '</td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(i.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(i.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.edit) abrirImovel(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) { const i = lista.find(x => x.id === b.dataset.del); if (!confirm('Excluir o imóvel ' + (i ? i.apelido : '') + '?')) return; const r = await P.excluir('imoveis', b.dataset.del); toast(r.sincronizado ? 'Imóvel excluído.' : 'Imóvel excluído deste navegador.'); renderImoveis(); }
      };
    };
    box.querySelector('#imv-busca').addEventListener('input', pintar);
    pintar();
  }
  async function abrirImovel(im) {
    im = im || {};
    const cli = await P.listar('clientes');
    const cidadePadrao = CORE.config && CORE.config.cidade ? String(CORE.config.cidade).replace(/\/.*$/, '') : '';
    abrirModal({
      kicker: 'Imóveis', titulo: im.id ? 'Editar imóvel' : 'Novo imóvel', salvar: im.id ? 'Salvar alterações' : 'Cadastrar imóvel',
      corpo: inp('Apelido / identificação *', 'f-apelido', im.apelido, null, 'full') + sel('Tipo', 'f-tipo', im.tipo || 'Casa', ['Casa', 'Apartamento', 'Terreno', 'Sala comercial', 'Galpão', 'Imóvel rural', 'Outro']) + sel('Cliente', 'f-cliente', im.cliente_id || '', opcoesDe(cli.lista, 'nome')) + inp('CEP (preenche endereço)', 'f-cep', im.cep) + inp('Endereço', 'f-end', im.endereco, null, 'full') + inp('Bairro', 'f-bairro', im.bairro) + inp('Cidade', 'f-cidade', im.cidade || cidadePadrao) + inp('UF', 'f-uf', im.uf || 'MG', { extra: 'maxlength="2" style="text-transform:uppercase"' }) + inp('CIB (Sinter/RFB)', 'f-cib', im.cib, { extra: 'maxlength="9" placeholder="AAAAAAA-D" style="text-transform:uppercase"' }) + inp('Matrícula', 'f-matricula', im.matricula) + inp('Área do terreno (m²)', 'f-at', im.area_terreno, { type: 'number', extra: 'step="any"' }) + inp('Área construída (m²)', 'f-ac', im.area_construida, { type: 'number', extra: 'step="any"' }) + inp('Latitude', 'f-lat', im.latitude, { type: 'number', extra: 'step="any"' }) + inp('Longitude', 'f-lon', im.longitude, { type: 'number', extra: 'step="any"' }) + ta('Observações', 'f-obs', im.observacoes, 'full'),
      depois: m => ligarCep(m, 'f-cep', { endereco: 'f-end', bairro: 'f-bairro', cidade: 'f-cidade', uf: 'f-uf' }),
      salvar: async m => {
        const apelido = val(m, 'f-apelido'); if (!apelido) throw new Error('Informe um apelido/identificação para o imóvel.');
        const cib = val(m, 'f-cib').toUpperCase();
        if (cib && !/^[A-Z0-9]{7}-[A-Z0-9]$/.test(cib)) throw new Error('CIB fora do formato AAAAAAA-D (ex.: QWE1234-5).');
        await salvarEnt('imoveis', { id: im.id, apelido, tipo: val(m, 'f-tipo'), cliente_id: val(m, 'f-cliente'), cep: val(m, 'f-cep'), endereco: val(m, 'f-end'), bairro: val(m, 'f-bairro'), cidade: val(m, 'f-cidade'), uf: val(m, 'f-uf').toUpperCase(), cib, matricula: val(m, 'f-matricula'), area_terreno: num(val(m, 'f-at')), area_construida: num(val(m, 'f-ac')), latitude: num(val(m, 'f-lat')), longitude: num(val(m, 'f-lon')), observacoes: val(m, 'f-obs') });
        renderImoveis();
      }
    });
  }

  // ===================== OBRAS =====================
  const STATUS_OBRA = ['Planejamento', 'Em andamento', 'Paralisada', 'Concluída', 'Cancelada'];
  async function renderObras() {
    const sec = document.querySelector('.view[data-view="obras"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Módulo</span><h1>Obras</h1><p>Cadastro e acompanhamento das obras do escritório.</p></div><div class="page-actions"><button type="button" id="obr-novo">+ Nova obra</button></div></div><div id="obr-conteudo"><div class="panel"><div class="empty">Carregando obras…</div></div></div>';
    sec.querySelector('#obr-novo').onclick = () => abrirObra(null);
    const [res, cli, imv] = await Promise.all([P.listar('obras'), P.listar('clientes'), P.listar('imoveis')]);
    const box = sec.querySelector('#obr-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(b.atualizado_em || '').localeCompare(String(a.atualizado_em || '')));
    box.innerHTML = avisoConexao(res) + '<div class="plat-aviso" style="background:#faf8f4;border-color:var(--line);color:var(--ink-2)"><b>Próxima etapa do módulo Obras:</b> cronograma físico-financeiro, diário de obra (RDO offline com fotos GPS), medições e relatórios PDF/Word. Por enquanto, cadastre a obra e seus dados contratuais.</div><div class="panel"><div class="panel-toolbar"><div class="search">' + lupa + '<input id="obr-busca" type="text" placeholder="Buscar por obra, cliente, imóvel, responsável…"></div><span class="panel-count" id="obr-count"></span></div><div id="obr-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#obr-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(o => !term || [o.nome, o.tipo, o.status, o.responsavel, o.endereco, nomeCliente(cli.lista, o.cliente_id), nomeImovel(imv.lista, o.imovel_id)].join(' ').toLowerCase().includes(term));
      box.querySelector('#obr-count').textContent = filtrada.length + ' de ' + lista.length + ' obra(s)';
      const listEl = box.querySelector('#obr-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhuma obra encontrada' : 'Nenhuma obra cadastrada ainda', lista.length ? 'Ajuste a busca.' : 'Cadastre a primeira obra para começar o acompanhamento.', lista.length ? '' : '<button type="button" data-novo>+ Nova obra</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirObra(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Obra</th><th>Cliente / Imóvel</th><th>Status</th><th>Contrato</th><th></th></tr></thead><tbody>' + filtrada.map(o => {
        const vinculo = [nomeCliente(cli.lista, o.cliente_id), nomeImovel(imv.lista, o.imovel_id)].filter(Boolean).join(' · ') || '—';
        const contrato = [o.valor_contratado ? fmtBRL(o.valor_contratado) : '', (o.data_inicio || o.data_fim) ? dataBR(o.data_inicio) + ' → ' + dataBR(o.data_fim) : ''].filter(Boolean).join(' · ') || '—';
        const cls = /conclu/i.test(o.status || '') ? 'final' : 'draft';
        return '<tr><td><div class="row-title">' + esc(o.nome || '—') + '</div><div class="row-sub">' + esc([o.tipo, o.endereco, o.responsavel, o.art ? 'ART ' + o.art : ''].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(vinculo) + '</td><td><span class="status-badge ' + cls + '">' + esc(o.status || 'Planejamento') + '</span></td><td>' + esc(contrato) + '</td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(o.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(o.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.edit) abrirObra(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) { const o = lista.find(x => x.id === b.dataset.del); if (!confirm('Excluir a obra ' + (o ? o.nome : '') + '?')) return; const r = await P.excluir('obras', b.dataset.del); toast(r.sincronizado ? 'Obra excluída.' : 'Obra excluída deste navegador.'); renderObras(); }
      };
    };
    box.querySelector('#obr-busca').addEventListener('input', pintar);
    pintar();
  }
  async function abrirObra(o) {
    o = o || {};
    const [cli, imv] = await Promise.all([P.listar('clientes'), P.listar('imoveis')]);
    abrirModal({
      kicker: 'Obras', titulo: o.id ? 'Editar obra' : 'Nova obra', salvar: o.id ? 'Salvar alterações' : 'Cadastrar obra',
      corpo: inp('Nome da obra *', 'f-nome', o.nome, null, 'full') + sel('Cliente', 'f-cliente', o.cliente_id || '', opcoesDe(cli.lista, 'nome')) + sel('Imóvel', 'f-imovel', o.imovel_id || '', opcoesDe(imv.lista, 'apelido')) + sel('Tipo de obra', 'f-tipo', o.tipo || 'Construção', ['Construção', 'Reforma', 'Ampliação', 'Regularização', 'Infraestrutura', 'Outro']) + sel('Status', 'f-status', o.status || 'Planejamento', STATUS_OBRA) + inp('Valor contratado (R$)', 'f-valor', o.valor_contratado, { type: 'number', extra: 'step="any"' }) + inp('Data de início', 'f-inicio', o.data_inicio, { type: 'date' }) + inp('Previsão de término', 'f-fim', o.data_fim, { type: 'date' }) + inp('Responsável técnico', 'f-resp', o.responsavel || (CORE.config && CORE.config.engenheiro) || '') + inp('ART / RRT', 'f-art', o.art) + inp('Endereço da obra', 'f-end', o.endereco, null, 'full') + ta('Observações', 'f-obs', o.observacoes, 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome da obra.');
        await salvarEnt('obras', { id: o.id, nome, cliente_id: val(m, 'f-cliente'), imovel_id: val(m, 'f-imovel'), tipo: val(m, 'f-tipo'), status: val(m, 'f-status'), valor_contratado: num(val(m, 'f-valor')), data_inicio: val(m, 'f-inicio') || null, data_fim: val(m, 'f-fim') || null, responsavel: val(m, 'f-resp'), art: val(m, 'f-art'), endereco: val(m, 'f-end'), observacoes: val(m, 'f-obs') });
        renderObras();
      }
    });
  }

  // ===================== DOCUMENTOS =====================
  const TIPOS_DOC = ['Matrícula', 'IPTU', 'CIB', 'ART / RRT', 'Contrato', 'Proposta', 'Projeto', 'Certidão', 'Escritura', 'Nota fiscal', 'Outro'];
  const diasAte = d => { if (!d) return null; const m = String(d).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const dt = new Date(+m[1], +m[2] - 1, +m[3], 12); const h = new Date(); h.setHours(12, 0, 0, 0); return Math.round((dt - h) / 86400000); };
  function validadeBadge(d) {
    const dias = diasAte(d.validade);
    if (dias == null) return '<span class="row-sub">—</span>';
    if (dias < 0) return '<span class="status-badge cancel">Vencido</span> <span class="row-sub">' + esc(dataBR(d.validade)) + '</span>';
    if (dias <= 30) return '<span class="status-badge draft">Vence em ' + dias + ' d</span> <span class="row-sub">' + esc(dataBR(d.validade)) + '</span>';
    return esc(dataBR(d.validade));
  }
  async function renderDocumentos() {
    const sec = document.querySelector('.view[data-view="documentos"]'); if (!sec) return;
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Cadastros</span><h1>Documentos e ART/RRT</h1><p>Matrículas, IPTU, ART/RRT, contratos, propostas, notas e certidões, com controle de validade.</p></div><div class="page-actions"><button type="button" id="doc-novo">+ Novo documento</button></div></div><div id="doc-conteudo"><div class="panel"><div class="empty">Carregando documentos…</div></div></div>';
    sec.querySelector('#doc-novo').onclick = () => abrirDocumento(null);
    const [res, cli, imv, obr] = await Promise.all([P.listar('documentos'), P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    const box = sec.querySelector('#doc-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
    const venc = lista.filter(d => { const x = diasAte(d.validade); return x != null && x < 0; }).length;
    const prox = lista.filter(d => { const x = diasAte(d.validade); return x != null && x >= 0 && x <= 30; }).length;
    const alerta = (venc || prox) ? '<div class="plat-aviso"><b>Atenção à validade:</b> ' + [venc ? venc + ' documento(s) vencido(s)' : '', prox ? prox + ' vencendo em até 30 dias' : ''].filter(Boolean).join(' e ') + '.</div>' : '';
    box.innerHTML = avisoConexao(res) + alerta + '<div class="panel"><div class="panel-toolbar"><div class="search">' + lupa + '<input id="doc-busca" type="text" placeholder="Buscar por nome, tipo, número…"></div><span class="panel-count" id="doc-count"></span></div><div id="doc-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#doc-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(d => !term || [d.nome, d.tipo, d.numero, d.observacoes, nomeCliente(cli.lista, d.cliente_id), nomeImovel(imv.lista, d.imovel_id), nomeObra(obr.lista, d.obra_id)].join(' ').toLowerCase().includes(term));
      box.querySelector('#doc-count').textContent = filtrada.length + ' de ' + lista.length + ' documento(s)';
      const listEl = box.querySelector('#doc-lista');
      if (!filtrada.length) {
        listEl.innerHTML = vazio(lista.length ? 'Nenhum documento encontrado' : 'Nenhum documento cadastrado ainda', lista.length ? 'Ajuste a busca.' : 'Registre matrículas, IPTU, ART/RRT, contratos, propostas e certidões vinculados a clientes, imóveis e obras.', lista.length ? '' : '<button type="button" data-novo>+ Novo documento</button>');
        const b = listEl.querySelector('[data-novo]'); if (b) b.onclick = () => abrirDocumento(null);
        return;
      }
      listEl.innerHTML = '<div class="table-wrap"><table class="data-table"><thead><tr><th>Documento</th><th>Vinculado a</th><th>Data</th><th>Validade</th><th></th></tr></thead><tbody>' + filtrada.map(d => {
        const vinculo = [nomeCliente(cli.lista, d.cliente_id), nomeImovel(imv.lista, d.imovel_id), nomeObra(obr.lista, d.obra_id)].filter(Boolean).join(' · ') || '—';
        return '<tr><td><div class="row-title">' + esc(d.nome || '—') + '</div><div class="row-sub">' + esc([d.tipo, d.numero, d.observacoes].filter(Boolean).join(' · ') || '—') + '</div></td><td>' + esc(vinculo) + '</td><td>' + esc(dataBR(d.data)) + '</td><td>' + validadeBadge(d) + '</td><td><div class="row-actions"><button type="button" class="sec" data-edit="' + esc(d.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(d.id) + '">Excluir</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      listEl.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.edit) abrirDocumento(lista.find(x => x.id === b.dataset.edit));
        if (b.dataset.del) { const d = lista.find(x => x.id === b.dataset.del); if (!confirm('Excluir o documento ' + (d ? d.nome : '') + '?')) return; const r = await P.excluir('documentos', b.dataset.del); toast(r.sincronizado ? 'Documento excluído.' : 'Documento excluído deste navegador.'); renderDocumentos(); }
      };
    };
    box.querySelector('#doc-busca').addEventListener('input', pintar);
    pintar();
  }
  async function abrirDocumento(d) {
    d = d || {};
    const [cli, imv, obr] = await Promise.all([P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    abrirModal({
      kicker: 'Documentos', titulo: d.id ? 'Editar documento' : 'Novo documento', salvar: d.id ? 'Salvar alterações' : 'Cadastrar documento',
      corpo: sel('Tipo', 'f-tipo', d.tipo || 'Matrícula', TIPOS_DOC) + inp('Data do documento', 'f-data', d.data, { type: 'date' }) + inp('Validade (se houver)', 'f-validade', d.validade, { type: 'date' }) + inp('Nome / descrição *', 'f-nome', d.nome, null, 'full') + inp('Número', 'f-numero', d.numero) + inp('Observações', 'f-obs', d.observacoes) + sel('Cliente', 'f-cliente', d.cliente_id || '', opcoesDe(cli.lista, 'nome')) + sel('Imóvel', 'f-imovel', d.imovel_id || '', opcoesDe(imv.lista, 'apelido')) + sel('Obra', 'f-obra', d.obra_id || '', opcoesDe(obr.lista, 'nome'), 'full'),
      salvar: async m => {
        const nome = val(m, 'f-nome'); if (!nome) throw new Error('Informe o nome/descrição do documento.');
        await salvarEnt('documentos', { id: d.id, tipo: val(m, 'f-tipo'), nome, numero: val(m, 'f-numero'), data: val(m, 'f-data') || null, validade: val(m, 'f-validade') || null, cliente_id: val(m, 'f-cliente'), imovel_id: val(m, 'f-imovel'), obra_id: val(m, 'f-obra'), observacoes: val(m, 'f-obs') });
        renderDocumentos();
      }
    });
  }

  // ===================== CONFIGURAÇÕES =====================
  function renderConfig() {
    const sec = document.querySelector('.view[data-view="config"]'); if (!sec) return;
    const st = P.status(); const m = P.marca();
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Sistema</span><h1>Configurações</h1><p>Marca do escritório, conexão e backup da plataforma.</p></div></div>' +
      '<div class="plat-grid">' +
        '<div class="panel"><div class="panel-toolbar"><strong>Marca do escritório</strong><span class="panel-count">white-label</span></div><div style="padding:16px"><div class="plat-form-grid">' +
          inp('Nome', 'cfg-nome', m.nome) + inp('Subtítulo', 'cfg-sub', m.subtitulo) + inp('Logo (arquivo ou URL)', 'cfg-logo', m.logo, null, 'full') + inp('Cor primária', 'cfg-primaria', m.corPrimaria, { type: 'color' }) + inp('Cor destaque', 'cfg-destaque', m.corDestaque, { type: 'color' }) + inp('Cor de fundo', 'cfg-fundo', m.corFundo, { type: 'color' }) +
        '</div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" id="cfg-salvar">Salvar marca</button><button type="button" class="sec" id="cfg-restaurar">Restaurar padrão</button></div><p class="ajuda" style="margin-top:8px">A marca é aplicada no painel e na tela de login. Para mudar o padrão de fábrica, edite <code>config.js</code>.</p></div></div>' +
        '<div class="panel"><div class="panel-toolbar"><strong>Conexão e dados</strong></div><div style="padding:16px;display:flex;flex-direction:column;gap:10px">' +
          '<div class="plat-linha" style="padding:0;border:0"><div class="pl-main"><b>Modo atual</b><span>' + esc(st.modo) + (st.conectado ? ' · conectado' : ' · sem sincronização') + '</span></div><span class="plat-chip">' + esc(st.tenant) + '</span></div>' +
          '<p class="ajuda">Os cadastros da plataforma (clientes, imóveis, obras, documentos) ficam salvos no navegador e sincronizam automaticamente quando há servidor local ou Supabase configurado. No modo nuvem, crie as tabelas com o script <code>supabase/plataforma.sql</code>.</p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sec" id="cfg-export">Exportar backup (.json)</button><button type="button" class="sec" id="cfg-import">Importar backup</button><input type="file" id="cfg-file" accept=".json" style="display:none"></div>' +
          '<p class="ajuda" id="cfg-status"></p>' +
        '</div></div>' +
      '</div>';
    sec.querySelector('#cfg-salvar').onclick = () => {
      P.salvarMarca({ nome: val(sec, 'cfg-nome'), subtitulo: val(sec, 'cfg-sub'), logo: val(sec, 'cfg-logo') || 'logo.png', corPrimaria: val(sec, 'cfg-primaria'), corDestaque: val(sec, 'cfg-destaque'), corFundo: val(sec, 'cfg-fundo') });
      toast('Marca atualizada.');
    };
    sec.querySelector('#cfg-restaurar').onclick = () => { P.restaurarMarca(); toast('Marca padrão restaurada.'); renderConfig(); };
    sec.querySelector('#cfg-export').onclick = () => {
      const dados = P.exportarBackup();
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'plataforma-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      sec.querySelector('#cfg-status').textContent = 'Backup exportado com ' + P.entidades.reduce((s, e) => s + P.cache(e).length, 0) + ' registro(s).';
    };
    sec.querySelector('#cfg-import').onclick = () => sec.querySelector('#cfg-file').click();
    sec.querySelector('#cfg-file').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { try { const n = P.importarBackup(JSON.parse(r.result)); toast(n + ' registro(s) importado(s).'); sec.querySelector('#cfg-status').textContent = n + ' registro(s) importado(s) do backup.'; } catch (err) { alert('Arquivo inválido.'); } e.target.value = ''; };
      r.readAsText(f);
    };
  }

  // helpers compartilhados com outros módulos (ex.: modules/obras.js)
  window.PlataformaUI = { abrirModal, fecharModal, val, inp, sel, ta, vazio, avisoConexao, salvarEnt, ligarCep, dataBR, dataHora, num, toast, esc, fmtBRL, fmtNum };

  // ---------- boot ----------
  garantirViews();
  P.registerView('dashboard', renderDashboard);
  P.registerView('clientes', renderClientes);
  P.registerView('imoveis', renderImoveis);
  P.registerView('obras', renderObras);
  P.registerView('documentos', renderDocumentos);
  P.registerView('config', renderConfig);
  P.aplicarMarca();
  window.addEventListener('plataforma:conexao', () => {
    const v = document.body.dataset.view;
    if (v && P.views[v]) { try { P.views[v](); } catch (e) { /* ignora */ } }
  });
  setTimeout(() => { try { setView('dashboard'); } catch (e) { /* ignora */ } }, 0);
})();
