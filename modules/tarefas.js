/* ==========================================================================
   Tarefas e pendências (punch list) — usado em Obras e Vistorias
   - Título, descrição, responsável, prazo, prioridade e status
   - Atraso calculado pelo prazo; concluir/reabrir com um clique
   - Entidade: tarefas (tabela obras_tarefas)
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc } = UI;
  const { nnum, hojeISO } = OU;
  const PRIORIDADES = ['Baixa', 'Média', 'Alta'];
  const STATUS = ['Pendente', 'Em andamento', 'Concluída'];

  (function css() {
    if (document.getElementById('tar-css')) return;
    const s = document.createElement('style'); s.id = 'tar-css';
    s.textContent = '.eng .status-badge.danger{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .tar-prio{display:inline-block;font-size:9.5px;font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap}' +
      '.eng .tar-prio.baixa{background:#eaf2ec;color:#23543d;border:1px solid #c9dfd1}' +
      '.eng .tar-prio.media{background:#fdf6e7;color:#8a4f06;border:1px solid #f1dcae}' +
      '.eng .tar-prio.alta{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .tar-resumo{padding:10px 16px;font-size:11.5px;color:var(--ink-2);border-bottom:1px solid #eef1f5;display:flex;gap:14px;flex-wrap:wrap}' +
      '.eng .tar-resumo b{color:var(--ink)}' +
      '.eng .tar-tabela th,.eng .tar-tabela td{padding:8px;font-size:11.5px}' +
      '.eng .tar-tabela .row-actions button{height:26px;padding:0 7px;font-size:10px}';
    document.head.appendChild(s);
  })();

  const diasAte = d => { if (!d) return null; const m = String(d).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const x = new Date(+m[1], +m[2] - 1, +m[3], 12); const h = new Date(); h.setHours(12, 0, 0, 0); return Math.round((x - h) / 86400000); };
  function statusTarefa(t) {
    if (t.status === 'Concluída') return { t: 'Concluída', cls: 'final' };
    const dias = diasAte(t.prazo);
    if (dias != null && dias < 0) return { t: 'Atrasada há ' + Math.abs(dias) + ' d', cls: 'danger' };
    if (t.status === 'Em andamento') return { t: 'Em andamento', cls: 'draft' };
    return { t: 'Pendente', cls: 'draft' };
  }
  const prioCls = p => /alta/i.test(p || '') ? 'alta' : /m[eé]dia/i.test(p || '') ? 'media' : 'baixa';
  const recarregarObras = () => { try { if (window.PlataformaViews && window.PlataformaViews.obras) window.PlataformaViews.obras(); } catch (e) { /* ignora */ } };
  const recarregarVistorias = () => { try { if (window.PlataformaViews && window.PlataformaViews.vistorias) window.PlataformaViews.vistorias(); } catch (e) { /* ignora */ } };

  function desenhar(box, lista, alvo, recarregar, titulo) {
    const todas = (lista || []).slice().sort((a, b) => {
      const ca = a.status === 'Concluída' ? 1 : 0, cb = b.status === 'Concluída' ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return String(a.prazo || '9999-99-99').localeCompare(String(b.prazo || '9999-99-99'));
    });
    const abertas = todas.filter(t => t.status !== 'Concluída');
    const atrasadas = abertas.filter(t => { const d = diasAte(t.prazo); return d != null && d < 0; });
    const concluidas = todas.filter(t => t.status === 'Concluída');
    let html = '<div class="panel"><div class="panel-toolbar"><strong>' + esc(titulo || 'Tarefas e pendências') + '</strong><span class="panel-count">' + todas.length + ' tarefa(s)</span><button type="button" id="tar-nova" style="margin-left:10px">+ Nova tarefa</button></div>';
    html += '<div class="tar-resumo"><span>Abertas: <b>' + abertas.length + '</b></span><span>Atrasadas: <b>' + atrasadas.length + '</b></span><span>Concluídas: <b>' + concluidas.length + '</b></span>' + (alvo.obra_id && !alvo.vistoria_id ? '<span>Inclui pendências geradas por vistorias vinculadas à obra.</span>' : '') + '</div>';
    if (!todas.length) html += vazio('Nenhuma tarefa registrada', 'Cadastre pendências com responsável, prazo e prioridade para acompanhar o que falta fazer (punch list).', '<button type="button" id="tar-nova2">+ Nova tarefa</button>');
    else html += '<div class="table-wrap"><table class="data-table tar-tabela"><thead><tr><th>Tarefa</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Status</th><th></th></tr></thead><tbody>' + todas.map(t => {
      const st = statusTarefa(t);
      return '<tr><td><div class="row-title">' + esc(t.titulo || '—') + '</div>' + (t.descricao ? '<div class="row-sub">' + esc(t.descricao) + '</div>' : '') + (t.origem ? '<div class="row-sub">Origem: ' + esc(t.origem) + '</div>' : '') + '</td><td>' + esc(t.responsavel || '—') + '</td><td>' + esc(t.prazo ? dataBR(t.prazo) : '—') + '</td><td><span class="tar-prio ' + prioCls(t.prioridade) + '">' + esc(t.prioridade || 'Baixa') + '</span></td><td><span class="status-badge ' + st.cls + '">' + esc(st.t) + '</span></td><td><div class="row-actions">' + (t.status === 'Concluída' ? '<button type="button" class="sec" data-reabrir="' + esc(t.id) + '">Reabrir</button>' : '<button type="button" data-concluir="' + esc(t.id) + '">Concluir</button>') + '<button type="button" class="sec" data-edit="' + esc(t.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(t.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div></div>';
    box.innerHTML = html;
    box.querySelectorAll('#tar-nova, #tar-nova2').forEach(b => b.onclick = () => abrirModalTarefa(alvo, null, recarregar));
    box.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => abrirModalTarefa(alvo, todas.find(t => t.id === b.dataset.edit), recarregar));
    box.querySelectorAll('[data-concluir]').forEach(b => b.onclick = async () => { const t = todas.find(x => x.id === b.dataset.concluir); if (!t) return; await P.salvar('tarefas', Object.assign({}, t, { status: 'Concluída', prazo: t.prazo || null })); toast('Tarefa concluída.'); recarregar(); });
    box.querySelectorAll('[data-reabrir]').forEach(b => b.onclick = async () => { const t = todas.find(x => x.id === b.dataset.reabrir); if (!t) return; await P.salvar('tarefas', Object.assign({}, t, { status: 'Pendente', prazo: t.prazo || null })); toast('Tarefa reaberta.'); recarregar(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta tarefa?')) return; await P.excluir('tarefas', b.dataset.del); toast('Tarefa excluída.'); recarregar(); });
  }

  function renderAba(box, ctx) { if (box) desenhar(box, ctx.tarefas || [], { obra_id: ctx.obra.id, origem: 'Obra' }, recarregarObras, 'Tarefas e pendências da obra'); }
  function renderVistoria(box, ctx) { if (box) desenhar(box, ctx.tarefasVst || [], { obra_id: ctx.v.obra_id || null, vistoria_id: ctx.v.id, origem: 'Vistoria' }, recarregarVistorias, 'Pendências da vistoria'); }

  function abrirModalTarefa(alvo, t, recarregar) {
    t = t || {};
    abrirModal({
      kicker: 'Tarefas', titulo: t.id ? 'Editar tarefa' : 'Nova tarefa', salvar: t.id ? 'Salvar alterações' : 'Adicionar tarefa',
      corpo: inp('Título *', 'f-titulo', t.titulo, null, 'full') + ta('Descrição', 'f-desc', t.descricao, 'full') +
        inp('Responsável', 'f-resp', t.responsavel) + inp('Prazo', 'f-prazo', t.prazo, { type: 'date' }) +
        sel('Prioridade', 'f-prio', t.prioridade || 'Média', PRIORIDADES) + sel('Status', 'f-status', t.status || 'Pendente', STATUS),
      salvar: async m => {
        const titulo = val(m, 'f-titulo'); if (!titulo) throw new Error('Informe o título da tarefa.');
        const r = await P.salvar('tarefas', {
          id: t.id, obra_id: alvo.obra_id || null, vistoria_id: alvo.vistoria_id || null,
          titulo, descricao: val(m, 'f-desc'), responsavel: val(m, 'f-resp'), prazo: val(m, 'f-prazo') || null,
          prioridade: val(m, 'f-prio'), status: val(m, 'f-status'), origem: t.origem || alvo.origem || 'Manual'
        });
        toast(r.sincronizado ? 'Tarefa salva e sincronizada.' : 'Tarefa salva neste navegador.');
        recarregar();
      }
    });
  }

  // cria tarefa rapidamente (ex.: a partir de patologia de vistoria)
  async function criar(obj) {
    const agora = new Date().toISOString();
    return P.salvar('tarefas', Object.assign({ obra_id: null, vistoria_id: null, titulo: 'Tarefa', descricao: '', responsavel: '', prazo: null, prioridade: 'Média', status: 'Pendente', origem: 'Manual' }, obj, { criado_em: obj.criado_em || agora }));
  }

  window.TarefasModulo = { renderAba, renderVistoria, abrirModal: abrirModalTarefa, criar, statusTarefa };
})();
