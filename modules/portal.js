/* ==========================================================================
   Portal público — links de acompanhamento de obra e documentos
   Publica o conteúdo em /api/portal (servidor local ou Supabase) e devolve o
   link portal.html?t=<token>. Republicar com o mesmo token atualiza o link.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI;
  if (!P || !UI) return;
  const { abrirModal, toast, esc } = UI;

  const baseUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const gerarToken = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  function mostrarLink(link, titulo, tipo) {
    abrirModal({
      kicker: 'Portal online', titulo: 'Link público gerado', salvar: 'Copiar link',
      corpo: '<div class="full"><p class="ajuda" style="margin:0 0 8px">Compartilhe este link com o cliente — a página abre sem login e mostra ' + esc(tipo === 'obra' ? 'o acompanhamento da obra' : 'o documento') + '. Ao republicar, o mesmo link é atualizado.</p><input id="portal-link" type="text" readonly value="' + esc(link) + '" style="width:100%;height:38px;font-size:12px"><p class="ajuda" style="margin:8px 0 0">' + esc(titulo || '') + '</p></div>',
      salvar: async m => {
        const el = m.querySelector('#portal-link');
        try { el.select(); el.setSelectionRange(0, 99999); await navigator.clipboard.writeText(link); toast('Link copiado.'); }
        catch (e) { try { el.select(); document.execCommand('copy'); toast('Link copiado.'); } catch (e2) { toast('Selecione e copie o link.'); } }
      }
    });
  }

  async function publicar(opts) {
    const st = P.status ? P.status() : {};
    if (!st.conectado) { alert('Para gerar o link público, entre na nuvem (Supabase) ou use o servidor local com a senha de administrador.'); return null; }
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    const subtitulo = (CORE.marca && CORE.marca.subtitulo) || '';
    const chaveToken = 'plat_portal_' + P.tenant + '_' + (opts.tipo || 'documento') + '_' + (opts.refId || opts.titulo || 'x');
    let token = opts.token || '';
    if (!token) { try { token = localStorage.getItem(chaveToken) || ''; } catch (e) { /* ignora */ } }
    if (!token) token = gerarToken();
    const payload = {
      token, empresa: P.tenant, tipo: opts.tipo || 'documento', ref_id: opts.refId || '',
      titulo: opts.titulo || '', marca, subtitulo, html: opts.html || '', atualizado_em: new Date().toISOString()
    };
    try {
      const r = await CORE.server.req('/api/portal', { method: 'POST', body: JSON.stringify(payload) });
      const tk = (r && r.item && r.item.token) || token;
      try { localStorage.setItem(chaveToken, tk); } catch (e) { /* ignora */ }
      const link = baseUrl() + 'portal.html?t=' + encodeURIComponent(tk);
      mostrarLink(link, opts.titulo, opts.tipo);
      return link;
    } catch (e) {
      alert('Não foi possível publicar o link: ' + ((e && e.message) || e));
      return null;
    }
  }

  window.PlataformaPortal = { publicar, baseUrl };
})();
