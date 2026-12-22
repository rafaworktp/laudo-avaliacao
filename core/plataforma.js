/* ==========================================================================
   Núcleo da plataforma de engenharia (Fase 0)
   - tenant (empresa) e marca (white-label)
   - cadastros compartilhados: clientes, imóveis, obras, documentos
   - persistência local (localStorage) + sincronização com servidor local/Supabase
   Carregado depois do app.js; usa window.PlataformaCore (login/servidor/formatação).
   ========================================================================== */
(function () {
  'use strict';
  const CFG = window.LAUDO_CONFIG || {};
  const CORE = window.PlataformaCore || {};
  const ENTIDADES = ['clientes', 'imoveis', 'obras', 'documentos', 'etapas', 'rdo', 'medicoes', 'cef', 'orcamento', 'aditivos', 'lancamentos', 'vistorias', 'honorarios', 'pareceres', 'catalogo', 'tarefas', 'propostas', 'servicos', 'fvs', 'nc', 'manutencao', 'compras', 'estoque', 'polos'];
  const PREFIX = 'plat_';

  function lerLS(chave, fallback) {
    try { const v = JSON.parse(localStorage.getItem(PREFIX + chave) || 'null'); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function gravarLS(chave, val) {
    try { localStorage.setItem(PREFIX + chave, JSON.stringify(val)); return true; } catch (e) { return false; }
  }

  const Plataforma = {
    tenant: String(CFG.tenant || 'kathleen'),
    entidades: ENTIDADES,
    views: {},

    registerView(name, fn) {
      if (typeof fn !== 'function') return;
      this.views[name] = fn;
      window.PlataformaViews = window.PlataformaViews || {};
      window.PlataformaViews[name] = fn;
    },

    uid(prefixo) { return (prefixo || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },

    // ---------- marca / white-label ----------
    marca() {
      const base = Object.assign({ nome: 'Kathleen Goulart', subtitulo: 'Engenharia de Avaliações', logo: 'logo.png', corPrimaria: '#141416', corDestaque: '#C6A15B', corFundo: '#F7F5F0' }, CFG.marca || {});
      return Object.assign(base, lerLS('config_v1', {}));
    },
    salvarMarca(obj) { gravarLS('config_v1', obj || {}); this.aplicarMarca(); },
    restaurarMarca() { try { localStorage.removeItem(PREFIX + 'config_v1'); } catch (e) { /* ignora */ } this.aplicarMarca(); },
    aplicarMarca() {
      const m = this.marca();
      const setTxt = (sel, txt) => document.querySelectorAll(sel).forEach(e => { e.textContent = txt; });
      setTxt('.brand .name', m.nome); setTxt('.brand .sub', m.subtitulo);
      setTxt('.lg-brand-top b', m.nome); setTxt('.lg-brand-top span', m.subtitulo);
      setTxt('.lg-mobile-brand', m.nome + ' · ' + m.subtitulo);
      document.querySelectorAll('.brand .mark img, .lg-brand-top img, .lg-logo').forEach(img => { img.src = m.logo || 'logo.png'; img.alt = m.nome || ''; });
      const r = document.documentElement.style;
      if (m.corDestaque) r.setProperty('--gold', m.corDestaque);
      if (m.corPrimaria) { r.setProperty('--brand', m.corPrimaria); r.setProperty('--ink', m.corPrimaria); }
      if (m.corFundo) r.setProperty('--bg', m.corFundo);
    },

    // ---------- dados (cache local + sincronização) ----------
    cache(ent) { const v = lerLS(ent + '_v1', []); return Array.isArray(v) ? v : []; },
    salvarCache(ent, lista) { return gravarLS(ent + '_v1', lista || []); },

    async listar(ent) {
      const local = this.cache(ent);
      const srv = CORE.server;
      if (srv && srv.mode && srv.key) {
        try {
          const j = await srv.req('/api/' + ent);
          const lista = Array.isArray(j && j.lista) ? j.lista : [];
          this.salvarCache(ent, lista);
          return { lista, origem: srv.cloud ? 'nuvem' : 'servidor', erro: null };
        } catch (e) {
          return { lista: local, origem: 'local', erro: (e && e.message) || String(e) };
        }
      }
      return { lista: local, origem: 'local', erro: null };
    },

    async salvar(ent, obj) {
      const agora = new Date().toISOString();
      const item = Object.assign({}, obj, { empresa: this.tenant, atualizado_em: agora });
      if (!item.id) item.id = this.uid({ clientes: 'cli', imoveis: 'imv', obras: 'obr', documentos: 'doc', etapas: 'etp', rdo: 'rdo', medicoes: 'med', cef: 'cef', orcamento: 'orc', aditivos: 'adt', lancamentos: 'lct', vistorias: 'vst', honorarios: 'hon', pareceres: 'par', catalogo: 'cat', tarefas: 'tar', propostas: 'prp', servicos: 'srv', fvs: 'fvs', nc: 'nc', manutencao: 'man', compras: 'cmp', estoque: 'est', polos: 'pol' }[ent] || 'reg');
      if (!item.criado_em) item.criado_em = agora;
      delete item._synced;
      const local = this.cache(ent);
      const idx = local.findIndex(x => x.id === item.id);
      if (idx >= 0) local[idx] = item; else local.push(item);
      this.salvarCache(ent, local);
      const srv = CORE.server;
      if (srv && srv.mode && srv.key) {
        try {
          const j = await srv.req('/api/' + ent + '/' + encodeURIComponent(item.id), { method: 'PUT', body: JSON.stringify(item) });
          const salvo = Object.assign({}, (j && j.item) || item, { _synced: true });
          const l2 = this.cache(ent); const i2 = l2.findIndex(x => x.id === item.id); if (i2 >= 0) l2[i2] = salvo; this.salvarCache(ent, l2);
          return { ok: true, item: salvo, sincronizado: true, erro: null };
        } catch (e) {
          return { ok: true, item, sincronizado: false, erro: (e && e.message) || String(e) };
        }
      }
      return { ok: true, item, sincronizado: false, erro: null };
    },

    async excluir(ent, id) {
      const local = this.cache(ent).filter(x => x.id !== id);
      this.salvarCache(ent, local);
      const srv = CORE.server;
      if (srv && srv.mode && srv.key) {
        try { await srv.req('/api/' + ent + '/' + encodeURIComponent(id), { method: 'DELETE' }); return { ok: true, sincronizado: true, erro: null }; }
        catch (e) { return { ok: true, sincronizado: false, erro: (e && e.message) || String(e) }; }
      }
      return { ok: true, sincronizado: false, erro: null };
    },

    exportarBackup() {
      const dados = { tipo: 'plataforma_backup', versao: 1, tenant: this.tenant, exportado_em: new Date().toISOString(), marca: this.marca() };
      ENTIDADES.forEach(e => { dados[e] = this.cache(e); });
      return dados;
    },
    importarBackup(dados) {
      if (!dados || typeof dados !== 'object') return 0;
      let n = 0;
      ENTIDADES.forEach(e => { if (Array.isArray(dados[e])) { this.salvarCache(e, dados[e]); n += dados[e].length; } });
      if (dados.marca && typeof dados.marca === 'object') { gravarLS('config_v1', dados.marca); this.aplicarMarca(); }
      return n;
    },

    status() {
      const srv = CORE.server;
      return {
        tenant: this.tenant,
        modo: srv ? (srv.cloud ? 'nuvem' : (srv.mode ? 'servidor local' : 'local')) : 'local',
        conectado: !!(srv && srv.mode && srv.key),
        nuvem: !!(srv && srv.cloud)
      };
    }
  };

  window.Plataforma = Plataforma;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Plataforma.aplicarMarca());
  else Plataforma.aplicarMarca();
})();
