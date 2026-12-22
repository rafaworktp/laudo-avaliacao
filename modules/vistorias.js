/* ==========================================================================
   Módulo Vistorias e Inspeções (com NBR 16747)
   - Modelos de checklist: vistoria de imóvel, inspeção predial (NBR 16747) e obra
   - Checklist com situação OK/Atenção/Problema/N/A, observação e fotos vinculadas
   - Patologias/irregularidades: anomalia × falha, origem (endógena, exógena,
     natural, funcional, uso/operação/manutenção), severidade, matriz GUT
     (G×U×T 1–125), patamar de prioridade (1/2/3) e recomendação
   - Dados da inspeção: norma, nível, anamnese, documentação, manutenção (NBR 5674)
   - Fotos com legenda, data/hora e GPS gravados na imagem; vínculo ao item
   - Pendências/tarefas da vistoria (punch list) e geração de tarefa da patologia
   - Link público (portal.html) e relatório em PDF, Word (.doc) e Excel (.xls)
   Entidade: vistorias. Depende de core/plataforma.js, modules/plataforma.js,
   modules/obras.js (ObrasUI), modules/tarefas.js, modules/portal.js e app.js.
   ========================================================================== */
(function () {
  'use strict';
  const P = window.Plataforma, CORE = window.PlataformaCore || {}, UI = window.PlataformaUI, OU = window.ObrasUI;
  if (!P || !UI || !OU) return;
  const { abrirModal, val, inp, sel, ta, vazio, dataBR, toast, esc, fmtNum, num } = UI;
  const { nnum, imprimir, baixarArquivo, hojeISO } = OU;
  const $ = s => document.querySelector(s);
  let vistoriaAtual = null;

  const TIPOS = ['Vistoria de entrada', 'Vistoria de saída', 'Inspeção periódica', 'Inspeção de segurança', 'Inspeção predial (NBR 16747)', 'Vistoria cautelar de vizinhança', 'Fiscalização de obra', 'Outra'];
  const SITUACOES = [{ v: '', t: '—' }, { v: 'OK', t: 'OK' }, { v: 'Atenção', t: 'Atenção' }, { v: 'Problema', t: 'Problema' }, { v: 'N/A', t: 'N/A' }];
  const PARECERES = ['Aprovado', 'Aprovado com ressalvas', 'Reprovado', 'Em análise'];
  const SEVERIDADES = ['Baixa', 'Média', 'Alta', 'Crítica'];
  const GRUPOS = ['Documentação e manutenção', 'Estrutura', 'Cobertura', 'Impermeabilização', 'Instalações hidrossanitárias', 'Instalações elétricas', 'Esquadrias e vedações', 'Acabamentos', 'Áreas comuns e externas', 'Áreas externas', 'Serviços preliminares', 'Fundação e estrutura', 'Segurança e organização', 'Geral'];
  const MODELOS = [
    { v: 'imovel', t: 'Vistoria de imóvel (padrão)' },
    { v: 'predial', t: 'Inspeção predial — NBR 16747' },
    { v: 'obra', t: 'Fiscalização de obra' }
  ];
  const NORMAS = ['NBR 16747 — Inspeção predial', 'Vistoria de imóvel (NBR 14653)', 'Fiscalização de obra', 'Outra'];
  const NIVEIS = ['', 'Nível 1', 'Nível 2', 'Nível 3'];
  const CLASSIF = ['', 'Anomalia', 'Falha'];
  const ORIGENS = ['', 'Endógena', 'Exógena', 'Natural', 'Funcional', 'Uso / operação / manutenção'];
  const PRIORIDADES = ['', 'Prioridade 1', 'Prioridade 2', 'Prioridade 3'];
  const GUT_OPTS = [{ v: '', t: '—' }, { v: '1', t: '1' }, { v: '2', t: '2' }, { v: '3', t: '3' }, { v: '4', t: '4' }, { v: '5', t: '5' }];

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
  const CHECKLIST_PREDIAL = [
    ['Documentação e manutenção', 'Documentação técnica (projetos, manual de uso, operação e manutenção)'],
    ['Documentação e manutenção', 'Registros de manutenção preventiva e corretiva (NBR 5674)'],
    ['Documentação e manutenção', 'Alvarás, AVCB/CLCB e laudos de inspeção anteriores'],
    ['Documentação e manutenção', 'Anamnese: histórico de reformas, alterações de uso e problemas conhecidos'],
    ['Estrutura', 'Fundações e elementos estruturais aparentes (recalques, fissuras)'],
    ['Estrutura', 'Pilares, vigas e lajes (fissuras, flechas, corrosão)'],
    ['Estrutura', 'Alvenarias e vedações (trincas, deslocamentos)'],
    ['Cobertura', 'Telhado, calhas, rufos e condutores'],
    ['Impermeabilização', 'Impermeabilização de lajes, reservatórios e áreas molhadas'],
    ['Instalações hidrossanitárias', 'Instalações hidrossanitárias (vazamentos, reservatórios, bombas)'],
    ['Instalações elétricas', 'Instalações elétricas (quadros, aterramento, SPDA)'],
    ['Instalações elétricas', 'Instalações de gás, incêndio e segurança (se aplicável)'],
    ['Instalações elétricas', 'Elevadores e equipamentos de transporte (se aplicável)'],
    ['Esquadrias e vedações', 'Portas, janelas, ferragens e vedações'],
    ['Acabamentos', 'Revestimentos internos e externos (descolamento, trincas)'],
    ['Acabamentos', 'Pisos, soleiras e rodapés'],
    ['Acabamentos', 'Pintura (bolhas, mofo, descascamento)'],
    ['Áreas comuns e externas', 'Circulações, escadas e corrimãos'],
    ['Áreas comuns e externas', 'Muros, calçadas, acessos e portões'],
    ['Áreas comuns e externas', 'Drenagem, quintais e áreas externas']
  ];
  const CHECKLIST_OBRA = [
    ['Serviços preliminares', 'Canteiro, barracão e ligações provisórias'],
    ['Serviços preliminares', 'Projetos, ART/RRT e alvarás no canteiro'],
    ['Fundação e estrutura', 'Fundação e locação da obra'],
    ['Fundação e estrutura', 'Estrutura (pilares, vigas, lajes, escoramentos)'],
    ['Fundação e estrutura', 'Controle tecnológico do concreto (fck, ensaios)'],
    ['Estrutura', 'Alvenarias e vedações'],
    ['Cobertura', 'Cobertura e impermeabilizações'],
    ['Instalações hidrossanitárias', 'Instalações hidrossanitárias'],
    ['Instalações elétricas', 'Instalações elétricas'],
    ['Esquadrias e vedações', 'Esquadrias e ferragens'],
    ['Acabamentos', 'Revestimentos, pisos e pintura'],
    ['Acabamentos', 'Louças, metais e bancadas'],
    ['Segurança e organização', 'EPIs, EPCs e proteções coletivas'],
    ['Segurança e organização', 'Andaimes, escadas e plataformas de trabalho'],
    ['Segurança e organização', 'Sinalização e isolamento de áreas de risco'],
    ['Segurança e organização', 'Organização, limpeza e resíduos']
  ];
  const MODELOS_ITENS = { imovel: CHECKLIST_PADRAO, predial: CHECKLIST_PREDIAL, obra: CHECKLIST_OBRA };

  // ---------- CSS ----------
  (function css() {
    if (document.getElementById('vst-css')) return;
    const s = document.createElement('style'); s.id = 'vst-css';
    s.textContent =
      '.eng .vst-check select{height:30px;font-size:11px;width:112px;padding:2px 4px}' +
      '.eng .vst-check input[type=text]{height:30px;font-size:11.5px;width:100%;min-width:170px;padding:3px 6px}' +
      '.eng .vst-check td{padding:7px 8px}' +
      '.eng .vst-check th{padding:8px}' +
      '.eng .vst-check .row-actions button{height:26px;padding:0 7px;font-size:10px}' +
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
      '.eng .vst-upload input[type=text]{height:34px;min-width:200px;flex:1 1 200px}' +
      '.eng .vst-upload select{height:34px;min-width:190px;flex:0 1 240px}' +
      '.eng .vst-upload input[type=file]{height:34px;flex:0 1 220px;padding:5px}' +
      '.eng .vst-upload button{height:34px;font-size:11px;padding:0 12px}' +
      '.eng .vst-sev{display:inline-block;font-size:9.5px;font-weight:700;border-radius:999px;padding:2px 8px;white-space:nowrap}' +
      '.eng .vst-sev.baixa{background:#eaf2ec;color:#23543d;border:1px solid #c9dfd1}' +
      '.eng .vst-sev.media{background:#fdf6e7;color:#8a4f06;border:1px solid #f1dcae}' +
      '.eng .vst-sev.alta{background:#fdecec;color:#9b2c2c;border:1px solid #f3c6c6}' +
      '.eng .vst-sev.critica{background:#9b2c2c;color:#fff;border:1px solid #9b2c2c}' +
      '.eng .vst-prio{display:inline-block;font-size:9.5px;font-weight:700;border-radius:6px;padding:2px 7px;white-space:nowrap}' +
      '.eng .vst-prio.p1{background:#9b2c2c;color:#fff}' +
      '.eng .vst-prio.p2{background:#fdf6e7;color:#8a4f06;border:1px solid #f1dcae}' +
      '.eng .vst-prio.p3{background:#eaf2ec;color:#23543d;border:1px solid #c9dfd1}' +
      '.eng .vst-gut{display:inline-block;font-size:10px;font-weight:700;border-radius:6px;padding:2px 6px;background:#f2f2f2;border:1px solid #ddd;color:#333}' +
      '.eng .vst-check .vst-fotos-item{font-size:9.5px;color:var(--muted);font-weight:600;margin-left:4px;white-space:nowrap}';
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
    const prioridades = { p1: patologias.filter(p => p.prioridade === 'Prioridade 1').length, p2: patologias.filter(p => p.prioridade === 'Prioridade 2').length, p3: patologias.filter(p => p.prioridade === 'Prioridade 3').length };
    return { itens, aplic, ok, atencao, problema, sem, pct, patologias, fotos, prioridades };
  }
  const parecerCls = p => /aprovado$/i.test(p || '') ? 'final' : /reprov/i.test(p || '') ? 'cancel' : 'draft';
  const sevCls = s => { const t = String(s || '').toLowerCase(); return /cr[ií]t/i.test(t) ? 'critica' : /alta/i.test(t) ? 'alta' : /m[eé]dia/i.test(t) ? 'media' : 'baixa'; };
  const prioCls = p => p === 'Prioridade 1' ? 'p1' : p === 'Prioridade 2' ? 'p2' : p === 'Prioridade 3' ? 'p3' : '';
  const recarregar = () => { try { if (window.PlataformaViews && typeof window.PlataformaViews.vistorias === 'function') window.PlataformaViews.vistorias(); } catch (e) { /* ignora */ } };
  const gutDe = p => { const g = nnum(p.g), u = nnum(p.u), t = nnum(p.t); return (g > 0 && u > 0 && t > 0) ? g * u * t : (nnum(p.gut) || 0); };

  // ---------- assistente técnico de patologias (base local por palavras-chave) ----------
  const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const KB_PATOLOGIAS = [
    { re: /corrosao|ferrugem|armadura|oxidac/, descricao: 'Corrosão de armadura com manchas de oxidação e/ou lascamento do concreto de cobrimento, comprometendo a seção da armadura e a durabilidade do elemento.', causa: 'Cobrimento insuficiente, umidade/infiltração e carbonatação do concreto.', recomendacao: 'Remover o concreto degradado até a armadura sadia, tratar a armadura (limpeza e inibidor de corrosão), recompor com argamassa de reparo estrutural e restabelecer a proteção superficial. Avaliar necessidade de reforço estrutural.', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 1', severidade: 'Alta' },
    { re: /fissura|trinca|rachadura|fenda/, descricao: 'Fissura/trinca em elemento construtivo, com abertura e extensão a confirmar em campo; verificar se é ativa (movimentação) ou estabilizada.', causa: 'Retração de materiais, movimentação estrutural, recalque diferencial ou falha de execução.', recomendacao: 'Monitorar a abertura com fissurômetro; investigar causa estrutural quando ativa; reparar após estabilização com tratamento adequado (selante flexível, costura/grampeamento se ativa).', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 2', severidade: 'Média' },
    { re: /infiltra|vazamento|umidade|mofo|bolor|goteira/, descricao: 'Manifestação de infiltração/umidade com manchas, bolor e/ou degradação de revestimentos, indicando falha de estanqueidade.', causa: 'Falha de impermeabilização, vedação de esquadrias, calhas/rufos, tubulações ou caimentos inadequados.', recomendacao: 'Identificar e corrigir a origem (impermeabilização, calhas, tubulações, rejuntes), aguardar a secagem e recuperar revestimento e pintura; verificar reincidência após período de chuvas.', classificacao: 'Anomalia', origem: 'Exógena', prioridade: 'Prioridade 2', severidade: 'Média' },
    { re: /descolamento|desplacamento|bolha|empolamento|reboco|revestimento|azulejo/, descricao: 'Descolamento/empolamento de revestimento com perda de aderência, risco de desplacamento e queda de placas.', causa: 'Umidade, execução inadequada (base sem tratamento/limpeza), envelhecimento ou movimentação do substrato.', recomendacao: 'Remover os trechos comprometidos, tratar a base, refazer o revestimento com técnica adequada e verificar a origem da umidade antes do reparo.', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 2', severidade: 'Média' },
    { re: /pintura|descasc|mancha/, descricao: 'Degradação da pintura com descascamento, manchas e/ou mofo, comprometendo a proteção e o acabamento.', causa: 'Umidade, envelhecimento natural, preparo inadequado da superfície ou tinta de baixa qualidade.', recomendacao: 'Corrigir a causa (umidade), lixar/remover partes soltas, aplicar fundo preparador e repintar com tinta adequada.', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 3', severidade: 'Baixa' },
    { re: /piso|soleira|rodape|ceramic|porcelanato|contrapiso|desnivel/, descricao: 'Anomalia em piso/revestimento de piso com peças soltas, trincadas ou desnível, podendo causar acidentes e acúmulo de água.', causa: 'Falha de assentamento, base desnivelada, movimentação ou umidade ascendente.', recomendacao: 'Verificar caimentos e caixa de inspeção; substituir peças comprometidas, refazer rejunte e corrigir a base quando necessário.', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 3', severidade: 'Baixa' },
    { re: /telha|calha|rufo|cobertura|telhad|madeiramento/, descricao: 'Anomalia na cobertura (telhas deslocadas/quebradas, calhas/rufos obstruídos ou madeiramento comprometido), com risco de vazamentos.', causa: 'Falta de manutenção, fixação inadequada, obstrução de calhas ou deterioração do madeiramento.', recomendacao: 'Substituir telhas danificadas, refazer fixações e vedação de rufos, limpar calhas e tratar/substituir o madeiramento comprometido; testar estanqueidade.', classificacao: 'Anomalia', origem: 'Funcional', prioridade: 'Prioridade 2', severidade: 'Média' },
    { re: /porta|janela|esquadria|ferragem|batente|dobradic/, descricao: 'Anomalia em esquadria (porta/janela) com desalinhamento, emperramento, ferragens danificadas ou falha de vedação.', causa: 'Desgaste natural, fixação inadequada, movimentação da estrutura ou falta de regulagem.', recomendacao: 'Regular as ferragens, substituir componentes danificados, corrigir a fixação e renovar a vedação (silicone/borrachas).', classificacao: 'Anomalia', origem: 'Funcional', prioridade: 'Prioridade 3', severidade: 'Baixa' },
    { re: /eletric|tomada|disjuntor|fiacao|quadro|curto|choque/, descricao: 'Irregularidade em instalação elétrica (quadro, disjuntores, fiação ou tomadas), com risco à segurança dos usuários.', causa: 'Instalação inadequada, sobrecarga, ausência de aterramento/DR ou envelhecimento dos materiais.', recomendacao: 'Isolar a área e acionar eletricista habilitado; revisar quadro, aterramento, DR/DPS e bitolas conforme NBR 5410; refazer conexões e identificar circuitos.', classificacao: 'Falha', origem: 'Uso / operação / manutenção', prioridade: 'Prioridade 1', severidade: 'Crítica' },
    { re: /hidraulic|agua|caixa d|reservat|bomba|registro|torneira|esgoto/, descricao: 'Anomalia em instalação hidrossanitária (vazamentos, reservatório ou bomba) com perda de água e risco de infiltração.', causa: 'Desgaste de componentes, falta de manutenção, falha de vedação ou pressão excessiva.', recomendacao: 'Estancar o vazamento, revisar registros/conexões e reservatório, testar bomba e verificar a estanqueidade do sistema.', classificacao: 'Falha', origem: 'Uso / operação / manutenção', prioridade: 'Prioridade 2', severidade: 'Média' },
    { re: /estrutur|viga|pilar|laje|flecha|recalque|abatimento/, descricao: 'Anomalia estrutural (viga, pilar ou laje) com fissuras, flechas ou sinais de recalque, demandando avaliação técnica detalhada.', causa: 'Sobrecarga, recalque de fundação, falha de execução/projeto ou deterioração.', recomendacao: 'Interditar a área se houver risco; realizar inspeção estrutural detalhada, ensaios e projeto de reforço/reparo por profissional habilitado.', classificacao: 'Anomalia', origem: 'Endógena', prioridade: 'Prioridade 1', severidade: 'Alta' }
  ];
  function sugerirPatologia(texto) {
    const t = normTxt(texto);
    for (const k of KB_PATOLOGIAS) if (k.re.test(t)) return k;
    return { descricao: 'Registro técnico da anomalia constatada em vistoria, com localização, extensão e características a detalhar conforme observação de campo.', causa: 'A confirmar em avaliação técnica complementar.', recomendacao: 'Avaliar a causa e a extensão, programar reparo conforme orientação técnica e monitorar a evolução.', classificacao: 'Anomalia', origem: '', prioridade: 'Prioridade 3', severidade: 'Baixa' };
  }

  // ---------- fotos (redução + carimbo + GPS) ----------
  const fotoMeta = f => {
    const p = [];
    if (f.data) { const d = new Date(f.data); if (isFinite(d.getTime())) p.push(d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })); }
    if (isFinite(f.lat) && isFinite(f.lon)) p.push(Number(f.lat).toFixed(6) + ', ' + Number(f.lon).toFixed(6) + (f.acc ? ' (±' + Math.round(f.acc) + ' m)' : ''));
    return p.join(' · ');
  };
  function reduzirFoto(file, meta) {
    return new Promise((ok, erro) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const e = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        if (meta) {
          const linhas = [];
          if (meta.legenda) linhas.push(String(meta.legenda));
          if (meta.itemNome) linhas.push('Item: ' + String(meta.itemNome).slice(0, 70));
          const quando = meta.data ? new Date(meta.data) : new Date();
          if (isFinite(quando.getTime())) linhas.push(quando.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
          if (isFinite(meta.lat) && isFinite(meta.lon)) linhas.push(Number(meta.lat).toFixed(6) + ', ' + Number(meta.lon).toFixed(6) + (meta.acc ? ' (±' + Math.round(meta.acc) + ' m)' : ''));
          if (linhas.length) {
            const fs = Math.max(11, Math.round(c.width / 44)), pad = Math.round(fs * 0.55), lh = Math.round(fs * 1.35), hBar = linhas.length * lh + pad * 2;
            x.fillStyle = 'rgba(15,15,17,0.62)'; x.fillRect(0, c.height - hBar, c.width, hBar);
            x.fillStyle = '#fff'; x.font = '600 ' + fs + 'px Arial, Helvetica, sans-serif'; x.textBaseline = 'top';
            linhas.forEach((t, i) => { x.fillText(t, pad, c.height - hBar + pad + i * lh, c.width - pad * 2); });
          }
        }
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
    sec.innerHTML = '<div class="page-head"><div><span class="page-kicker">Módulo</span><h1>Vistorias e Inspeções</h1><p>Checklists, patologias, NBR 16747, fotos com GPS e relatório técnico de vistoria.</p></div><div class="page-actions"><button type="button" id="vst-novo">+ Nova vistoria</button></div></div><div id="vst-conteudo"><div class="panel"><div class="empty">Carregando vistorias…</div></div></div>';
    sec.querySelector('#vst-novo').onclick = () => abrirVistoriaModal(null);
    const [res, cli, imv, obr] = await Promise.all([P.listar('vistorias'), P.listar('clientes'), P.listar('imoveis'), P.listar('obras')]);
    const box = sec.querySelector('#vst-conteudo'); if (!box) return;
    const lista = res.lista.slice().sort((a, b) => String(b.data || b.atualizado_em || '').localeCompare(String(a.data || a.atualizado_em || '')));
    box.innerHTML = UI.avisoConexao(res) + '<div class="panel"><div class="panel-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="vst-busca" type="text" placeholder="Buscar por vistoria, cliente, imóvel, endereço…"></div><span class="panel-count" id="vst-count"></span></div><div id="vst-lista"></div></div>';
    const pintar = () => {
      const term = String((box.querySelector('#vst-busca') || {}).value || '').toLowerCase().trim();
      const filtrada = lista.filter(v => !term || [v.tipo, v.endereco, v.responsavel, v.parecer, v.norma, (cli.lista.find(c => c.id === v.cliente_id) || {}).nome, (imv.lista.find(i => i.id === v.imovel_id) || {}).apelido].join(' ').toLowerCase().includes(term));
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
        return '<tr><td><div class="row-title">' + esc(v.tipo || 'Vistoria') + '</div><div class="row-sub">' + esc([v.norma, vinculo].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(dataBR(v.data)) + '</td><td><div class="row-title">' + (c.aplic.length ? fmtNum(c.pct, 1) + '%' : '—') + '</div><div class="row-sub">' + c.ok + ' OK · ' + c.atencao + ' atenção · ' + c.problema + ' problema(s)</div></td><td>' + (v.parecer ? '<span class="status-badge ' + parecerCls(v.parecer) + '">' + esc(v.parecer) + '</span>' : '—') + '</td><td><div class="row-actions"><button type="button" data-abrir="' + esc(v.id) + '">Abrir</button><button type="button" class="sec" data-edit="' + esc(v.id) + '">Editar</button><button type="button" class="btn-danger" data-del="' + esc(v.id) + '">Excluir</button></div></td></tr>';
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
    const normaAtual = v.norma || (/predial|inspe/i.test(v.tipo || '') ? 'NBR 16747 — Inspeção predial' : 'Vistoria de imóvel (NBR 14653)');
    abrirModal({
      kicker: 'Vistorias', titulo: novo ? 'Nova vistoria' : 'Editar vistoria', salvar: novo ? 'Cadastrar e abrir checklist' : 'Salvar alterações',
      corpo: sel('Tipo de vistoria *', 'f-tipo', v.tipo || TIPOS[0], TIPOS) +
        inp('Data *', 'f-data', v.data || hojeISO(), { type: 'date' }) +
        (novo ? sel('Modelo de checklist', 'f-modelo', 'imovel', MODELOS) : '') +
        sel('Norma / finalidade', 'f-norma', normaAtual, NORMAS) +
        sel('Cliente', 'f-cliente', v.cliente_id || '', opc(cli.lista, 'nome')) +
        sel('Imóvel', 'f-imovel', v.imovel_id || '', opc(imv.lista, 'apelido')) +
        sel('Obra (opcional)', 'f-obra', v.obra_id || '', opc(obr.lista, 'nome')) +
        inp('Endereço do imóvel vistoriado', 'f-end', v.endereco, null, 'full') +
        inp('Responsável técnico', 'f-resp', v.responsavel || (CORE.config && CORE.config.engenheiro) || '') +
        sel('Parecer', 'f-parecer', v.parecer || 'Em análise', PARECERES) +
        ta('Observações gerais', 'f-obs', v.observacoes, 'full'),
      depois: m => {
        if (!novo) return;
        const mod = m.querySelector('#f-modelo'), nor = m.querySelector('#f-norma'), tip = m.querySelector('#f-tipo');
        if (mod) mod.addEventListener('change', () => {
          if (mod.value === 'predial') { nor.value = 'NBR 16747 — Inspeção predial'; if (tip.value === TIPOS[0]) tip.value = 'Inspeção predial (NBR 16747)'; }
          else if (mod.value === 'obra') { nor.value = 'Fiscalização de obra'; if (tip.value === TIPOS[0]) tip.value = 'Fiscalização de obra'; }
          else { nor.value = 'Vistoria de imóvel (NBR 14653)'; }
        });
      },
      salvar: async m => {
        const data = val(m, 'f-data'); if (!data) throw new Error('Informe a data da vistoria.');
        const modelo = val(m, 'f-modelo') || 'imovel';
        const base = MODELOS_ITENS[modelo] || CHECKLIST_PADRAO;
        const itens = novo ? base.map(([grupo, item]) => ({ id: P.uid('vit'), grupo, item, situacao: '', obs: '' })) : (Array.isArray(v.itens) ? v.itens : []);
        const r = await P.salvar('vistorias', {
          id: v.id, tipo: val(m, 'f-tipo'), data, norma: val(m, 'f-norma'), cliente_id: val(m, 'f-cliente'), imovel_id: val(m, 'f-imovel'), obra_id: val(m, 'f-obra'),
          endereco: val(m, 'f-end'), responsavel: val(m, 'f-resp'), parecer: val(m, 'f-parecer'), observacoes: val(m, 'f-obs'),
          nivel: v.nivel || '', anamnese: v.anamnese || '', documentos: v.documentos || '', manutencao: v.manutencao || '',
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
    const [res, cli, imv, obr, tarR, manR] = await Promise.all([P.listar('vistorias'), P.listar('clientes'), P.listar('imoveis'), P.listar('obras'), P.listar('tarefas'), P.listar('manutencao')]);
    const v = res.lista.find(x => x.id === vistoriaAtual);
    if (!v) { vistoriaAtual = null; return renderVistorias(); }
    const ctx = { v, cliente: cli.lista.find(c => c.id === v.cliente_id), imovel: imv.lista.find(i => i.id === v.imovel_id), obra: obr.lista.find(o => o.id === v.obra_id) };
    ctx.tarefasVst = (tarR.lista || []).filter(t => t.vistoria_id === v.id).sort((a, b) => String(a.prazo || '9999-99-99').localeCompare(String(b.prazo || '9999-99-99')));
    ctx.manutencao = (manR.lista || []).filter(m => m.vistoria_id === v.id).sort((a, b) => String(a.proxima_execucao || '9999-99-99').localeCompare(String(b.proxima_execucao || '9999-99-99')));
    const c = calcVistoria(v);
    const itens = c.itens;
    const nomeItem = id => { const it = itens.find(x => x.id === id); return it ? it.item : ''; };
    const vinculo = [ctx.cliente && ctx.cliente.nome, ctx.imovel && (ctx.imovel.apelido || ctx.imovel.endereco), v.endereco].filter(Boolean).join(' · ') || 'Sem vínculos';
    const grupos = [];
    itens.forEach(it => { if (!grupos.includes(it.grupo || 'Geral')) grupos.push(it.grupo || 'Geral'); });
    const nPrio = c.prioridades.p1 + c.prioridades.p2 + c.prioridades.p3;

    let html = '<div class="page-head"><div><button type="button" class="sec" id="vst-voltar" style="margin-bottom:8px">← Vistorias</button><span class="page-kicker">Vistoria e inspeção</span><h1>' + esc(v.tipo || 'Vistoria') + '</h1><p>' + esc([dataBR(v.data), v.norma, vinculo, v.responsavel].filter(Boolean).join(' · ')) + '</p></div><div class="page-actions"><button type="button" class="sec" id="vst-editar">Editar dados</button><button type="button" class="sec" id="vst-share">Compartilhar link</button><button type="button" id="vst-relatorio">Relatório (PDF)</button></div></div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-label">Conformidade</div><div class="stat-value">' + (c.aplic.length ? fmtNum(c.pct, 1) + '%' : '—') + '</div><div class="stat-note">' + c.ok + ' OK · ' + c.atencao + ' atenção · ' + c.problema + ' problema(s) · ' + (c.itens.length - c.aplic.length) + ' sem/N/A</div></div>' +
        '<div class="stat"><div class="stat-label">Itens do checklist</div><div class="stat-value">' + c.itens.length + '</div><div class="stat-note">' + grupos.length + ' grupo(s) inspecionado(s)</div></div>' +
        '<div class="stat"><div class="stat-label">Patologias</div><div class="stat-value">' + c.patologias.length + '</div><div class="stat-note">' + (nPrio ? c.prioridades.p1 + ' P1 · ' + c.prioridades.p2 + ' P2 · ' + c.prioridades.p3 + ' P3' : c.patologias.filter(p => /alta|cr[ií]t/i.test(p.severidade || '')).length + ' de severidade alta/crítica') + '</div></div>' +
        '<div class="stat"><div class="stat-label">Parecer</div><div class="stat-value" style="font-size:16px">' + esc(v.parecer || 'Em análise') + '</div><div class="stat-note">' + c.fotos.length + ' foto(s) · ' + ctx.tarefasVst.length + ' pendência(s)</div></div>' +
      '</div>';

    // dados da inspeção / NBR 16747
    html += '<div class="panel"><div class="panel-toolbar"><strong>Dados da inspeção e metodologia</strong><span class="panel-count">' + esc(v.norma || 'NBR 16747') + '</span></div><div style="padding:14px 16px"><div class="plat-form-grid">' +
      sel('Norma / finalidade', 'vst-norma', v.norma || NORMAS[0], NORMAS) + sel('Nível de inspeção (NBR 16747)', 'vst-nivel', v.nivel || '', NIVEIS) +
      '<label class="full">Anamnese (histórico, reformas, uso, problemas conhecidos)<textarea id="vst-anamnese" rows="2">' + esc(v.anamnese || '') + '</textarea></label>' +
      '<label class="full">Documentação solicitada × disponibilizada (projetos, manual de uso, manutenção, alvarás, laudos anteriores)<textarea id="vst-documentos" rows="2">' + esc(v.documentos || '') + '</textarea></label>' +
      '<label class="full">Avaliação da manutenção e uso (NBR 5674)<textarea id="vst-manutencao" rows="2">' + esc(v.manutencao || '') + '</textarea></label>' +
      '</div><div style="margin-top:10px"><button type="button" id="vst-salvar-nbr">Salvar dados da inspeção</button></div></div></div>';

    // checklist
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Checklist de inspeção</strong><span class="panel-count">' + c.itens.length + ' item(ns) · ' + (c.aplic.length ? fmtNum(c.pct, 1) + '% conforme' : 'sem itens avaliados') + '</span><button type="button" class="sec" id="vst-item-novo" style="margin-left:10px">+ Novo item</button></div>';
    if (!itens.length) html += vazio('Checklist vazio', 'Adicione itens de inspeção para avaliar a edificação.', '<button type="button" id="vst-item-novo2">+ Novo item</button>');
    else {
      html += '<div class="table-wrap"><table class="data-table vst-check"><thead><tr><th>Item</th><th style="width:128px">Situação</th><th>Observação</th><th></th></tr></thead><tbody>';
      grupos.forEach(g => {
        html += '<tr class="vst-grupo"><td colspan="4">' + esc(g) + '</td></tr>';
        itens.filter(it => (it.grupo || 'Geral') === g).forEach(it => {
          const nf = c.fotos.filter(f => f.item_id === it.id).length;
          html += '<tr data-item="' + esc(it.id) + '" data-grupo="' + esc(it.grupo || 'Geral') + '" data-nome="' + esc(it.item || '') + '"><td>' + esc(it.item || '—') + (nf ? '<span class="vst-fotos-item">· ' + nf + ' foto(s)</span>' : '') + '</td><td><select aria-label="Situação">' + SITUACOES.map(o => '<option value="' + esc(o.v) + '"' + (String(it.situacao || '') === o.v ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('') + '</select></td><td><input type="text" value="' + esc(it.obs || '') + '" placeholder="Observações do item"></td><td><div class="row-actions"><button type="button" class="sec" data-item-pat="' + esc(it.id) + '" title="Registrar patologia a partir deste item">Patologia</button><button type="button" class="btn-danger" data-item-del="' + esc(it.id) + '" title="Remover item">×</button></div></td></tr>';
        });
      });
      html += '</tbody></table></div>';
      html += '<div class="vst-acoes"><button type="button" id="vst-salvar-check">Salvar checklist</button><button type="button" class="sec" id="vst-todos-ok">Marcar todos como OK</button><span class="ajuda" style="align-self:center">Use N/A para itens não aplicáveis. A conformidade considera apenas itens avaliados (OK, Atenção ou Problema). Use “Patologia” para classificar a irregularidade (NBR 16747 / GUT).</span></div>';
    }
    html += '</div>';

    // patologias
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Patologias e irregularidades</strong><span class="panel-count">' + c.patologias.length + ' registro(s)' + (nPrio ? ' · ' + c.prioridades.p1 + ' P1 · ' + c.prioridades.p2 + ' P2 · ' + c.prioridades.p3 + ' P3' : '') + '</span><button type="button" id="vst-pat-nova" style="margin-left:10px">+ Nova patologia</button></div>';
    if (!c.patologias.length) html += vazio('Nenhuma patologia registrada', 'Registre fissuras, infiltrações, trincas, descolamentos e outras ocorrências com local, classificação (anomalia/falha), origem, GUT, prioridade e recomendação.', '<button type="button" id="vst-pat-nova2">+ Nova patologia</button>');
    else html += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Local e descrição</th><th>Classificação / origem</th><th>GUT</th><th>Prioridade</th><th>Recomendação</th><th></th></tr></thead><tbody>' + c.patologias.map(p => {
      const gut = gutDe(p);
      const itemVinc = p.item_id ? nomeItem(p.item_id) : '';
      return '<tr><td><div class="row-title">' + esc(p.local || '—') + '</div><div class="row-sub">' + esc(p.descricao || '') + (itemVinc ? ' · Item: ' + esc(itemVinc.slice(0, 60)) : '') + ' · <span class="vst-sev ' + sevCls(p.severidade) + '">' + esc(p.severidade || 'Baixa') + '</span></div></td><td>' + esc(p.classificacao || '—') + (p.origem ? '<div class="row-sub">' + esc(p.origem) + '</div>' : '') + '</td><td>' + (gut ? '<span class="vst-gut">' + gut + '</span>' + (nnum(p.g) ? '<div class="row-sub">' + nnum(p.g) + '×' + nnum(p.u) + '×' + nnum(p.t) + '</div>' : '') : '—') + '</td><td>' + (p.prioridade ? '<span class="vst-prio ' + prioCls(p.prioridade) + '">' + esc(p.prioridade) + '</span>' : '—') + '</td><td>' + esc(p.recomendacao || '—') + '</td><td><div class="row-actions"><button type="button" class="sec" data-pat-edit="' + esc(p.id) + '">Editar</button>' + (window.TarefasModulo ? '<button type="button" class="sec" data-pat-tarefa="' + esc(p.id) + '" title="Criar tarefa/pendência a partir da patologia">→ Tarefa</button>' : '') + '<button type="button" class="btn-danger" data-pat-del="' + esc(p.id) + '">Excluir</button></div></td></tr>';
    }).join('') + '</tbody></table></div>';
    html += '</div>';

    // fotos
    const itemOpts = [{ v: '', t: '— sem vínculo com item —' }].concat(itens.map(it => ({ v: it.id, t: (it.grupo || 'Geral') + ' — ' + String(it.item || '').slice(0, 52) })));
    html += '<div class="panel" style="margin-top:12px"><div class="panel-toolbar"><strong>Registro fotográfico</strong><span class="panel-count">' + c.fotos.length + ' foto(s)</span></div>' +
      '<div class="vst-upload"><input type="text" id="vst-foto-legenda" placeholder="Legenda das fotos (ex.: fachada, infiltração no forro)"><select id="vst-foto-item" aria-label="Vincular ao item">' + itemOpts.map(o => '<option value="' + esc(o.v) + '">' + esc(o.t) + '</option>').join('') + '</select><input type="file" id="vst-fotos-arq" accept="image/*" multiple><button type="button" id="vst-fotos-add">Adicionar fotos</button></div>' +
      (c.fotos.length ? '<div class="vst-fotos">' + c.fotos.map((f, i) => '<div class="vst-foto"><img src="' + esc(f.src) + '" alt=""><button type="button" class="btn-danger vst-foto-rm" data-foto-rm="' + i + '" title="Remover foto">×</button><div class="vst-foto-cap"><b>' + esc(f.legenda || 'Foto ' + (i + 1)) + '</b>' + (f.item_id && nomeItem(f.item_id) ? 'Item: ' + esc(nomeItem(f.item_id).slice(0, 56)) + '<br>' : '') + esc(fotoMeta(f)) + '</div></div>').join('') + '</div>' : '<p class="ajuda" style="padding:10px 16px 14px;margin:0">Nenhuma foto adicionada. As fotos são reduzidas com legenda, data/hora e coordenadas GPS gravadas na própria imagem (quando autorizado) e podem ser vinculadas a um item do checklist.</p>') +
      '</div>';

    // tarefas da vistoria
    html += '<div id="vst-tarefas-box" style="margin-top:12px"></div>';
    // plano de manutenção (NBR 5674)
    html += '<div id="vst-manut-box" style="margin-top:12px"></div>';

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
    sec.querySelector('#vst-share').onclick = () => {
      if (!window.PlataformaPortal) { alert('Módulo de portal indisponível.'); return; }
      window.PlataformaPortal.publicar({ tipo: 'documento', refId: v.id, titulo: 'Relatório de vistoria — ' + (v.tipo || ''), html: relatorioVistoriaHtml(ctx) });
    };
    sec.querySelector('#vst-salvar-nbr').onclick = async () => {
      const r = await P.salvar('vistorias', Object.assign({}, v, {
        norma: val(sec, 'vst-norma'), nivel: val(sec, 'vst-nivel'),
        anamnese: (sec.querySelector('#vst-anamnese') || {}).value || '',
        documentos: (sec.querySelector('#vst-documentos') || {}).value || '',
        manutencao: (sec.querySelector('#vst-manutencao') || {}).value || '', data: v.data || null
      }));
      toast(r.sincronizado ? 'Dados da inspeção salvos e sincronizados.' : 'Dados da inspeção salvos neste navegador.');
      recarregar();
    };

    const salvarChecklist = async () => {
      const novas = [...sec.querySelectorAll('table.vst-check tr[data-item]')].map(tr => ({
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
      await P.salvar('vistorias', Object.assign({}, v, { itens: itens.filter(x => x.id !== b.dataset.itemDel), data: v.data || null }));
      toast('Item removido.'); recarregar();
    });
    sec.querySelectorAll('[data-item-pat]').forEach(b => b.onclick = () => {
      const it = itens.find(x => x.id === b.dataset.itemPat); if (!it) return;
      abrirPatologiaModal(ctx, { local: (it.grupo || 'Geral') + ' — ' + it.item, descricao: it.item + (it.obs ? ' — ' + it.obs : ''), severidade: it.situacao === 'Problema' ? 'Alta' : 'Média', item_id: it.id, data: v.data || hojeISO() });
    });
    sec.querySelectorAll('#vst-pat-nova, #vst-pat-nova2').forEach(b => b.onclick = () => abrirPatologiaModal(ctx, null));
    sec.querySelectorAll('[data-pat-edit]').forEach(b => b.onclick = () => abrirPatologiaModal(ctx, c.patologias.find(p => p.id === b.dataset.patEdit)));
    sec.querySelectorAll('[data-pat-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir esta patologia?')) return;
      await P.salvar('vistorias', Object.assign({}, v, { patologias: c.patologias.filter(p => p.id !== b.dataset.patDel), data: v.data || null }));
      toast('Patologia excluída.'); recarregar();
    });
    sec.querySelectorAll('[data-pat-tarefa]').forEach(b => b.onclick = async () => {
      const p = c.patologias.find(x => x.id === b.dataset.patTarefa); if (!p || !window.TarefasModulo) return;
      const prio = /alta|cr[ií]t/i.test(p.severidade || '') ? 'Alta' : /m[eé]dia/i.test(p.severidade || '') ? 'Média' : 'Baixa';
      await window.TarefasModulo.criar({
        obra_id: v.obra_id || null, vistoria_id: v.id, origem: 'Vistoria',
        titulo: ((p.local ? p.local + ' — ' : '') + (p.descricao || 'Pendência de vistoria')).slice(0, 110),
        descricao: [p.descricao, p.recomendacao ? 'Recomendação: ' + p.recomendacao : '', p.prioridade ? 'Prioridade: ' + p.prioridade : ''].filter(Boolean).join(' · '),
        responsavel: v.responsavel || '', prazo: null, prioridade: prio, status: 'Pendente'
      });
      toast('Tarefa criada a partir da patologia.'); recarregar();
    });
    const arq = sec.querySelector('#vst-fotos-arq');
    if (arq) {
      const legendaEl = sec.querySelector('#vst-foto-legenda'), itemEl = sec.querySelector('#vst-foto-item');
      const addFotos = async () => {
        if (!arq.files || !arq.files.length) { alert('Selecione uma ou mais fotos.'); return; }
        const pos = await obterPosicao(); const agora = new Date().toISOString();
        const novas = c.fotos.slice(); const legenda = (legendaEl.value || '').trim();
        const itemId = (itemEl && itemEl.value) || '';
        const itemNome = itemId ? nomeItem(itemId) : '';
        for (const f of arq.files) {
          try {
            const item = { legenda, data: agora, item_id: itemId || null };
            if (pos) { item.lat = pos.lat; item.lon = pos.lon; item.acc = pos.acc; }
            item.src = await reduzirFoto(f, { legenda, itemNome, data: agora, lat: item.lat, lon: item.lon, acc: item.acc });
            novas.push(item);
          } catch (e) { /* ignora */ }
        }
        arq.value = ''; legendaEl.value = ''; if (itemEl) itemEl.value = '';
        await P.salvar('vistorias', Object.assign({}, v, { fotos: novas, data: v.data || null }));
        toast((novas.length - c.fotos.length) + ' foto(s) adicionada(s).');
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
    const boxTar = sec.querySelector('#vst-tarefas-box');
    if (boxTar && window.TarefasModulo) window.TarefasModulo.renderVistoria(boxTar, ctx);
    const boxMan = sec.querySelector('#vst-manut-box');
    if (boxMan && window.QualidadeModulo) window.QualidadeModulo.renderManutencao(boxMan, ctx);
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
    const g0 = p.g != null && p.g !== '' ? String(p.g) : '', u0 = p.u != null && p.u !== '' ? String(p.u) : '', t0 = p.t != null && p.t !== '' ? String(p.t) : '';
    const gutTxt = (nnum(g0) > 0 && nnum(u0) > 0 && nnum(t0) > 0) ? 'GUT = ' + (nnum(g0) * nnum(u0) * nnum(t0)) + ' (1 a 125)' : 'GUT: informe gravidade, urgência e tendência (1 a 5).';
    abrirModal({
      kicker: 'Vistorias — Patologias', titulo: p.id ? 'Editar patologia' : 'Nova patologia', salvar: p.id ? 'Salvar alterações' : 'Adicionar patologia',
      corpo: inp('Local (ambiente / elemento) *', 'f-local', p.local, null, 'full') +
        sel('Severidade', 'f-sev', p.severidade || 'Média', SEVERIDADES) + inp('Data da observação', 'f-data', p.data || ctx.v.data || hojeISO(), { type: 'date' }) +
        sel('Classificação (NBR 16747)', 'f-classif', p.classificacao || '', CLASSIF) + sel('Origem', 'f-origem', p.origem || '', ORIGENS) +
        sel('Patamar de prioridade', 'f-prio', p.prioridade || '', PRIORIDADES) +
        sel('Gravidade (G)', 'f-g', g0, GUT_OPTS) + sel('Urgência (U)', 'f-u', u0, GUT_OPTS) + sel('Tendência (T)', 'f-t', t0, GUT_OPTS) +
        '<div class="full ajuda" id="f-gut-txt" style="margin-top:-2px">' + esc(gutTxt) + '</div>' +
        '<div class="full" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="sec" id="f-sugerir">Sugerir texto técnico</button><span class="ajuda">Assistente local: analisa palavras-chave (fissura, infiltração, mofo, corrosão, elétrica…) e sugere descrição, causa provável, recomendação e classificação. Revise antes de salvar.</span></div>' +
        ta('Descrição da patologia *', 'f-desc', p.descricao, 'full') + ta('Recomendação / providência', 'f-rec', p.recomendacao, 'full'),
      depois: m => {
        const calcGut = () => { const g = nnum(val(m, 'f-g')), u = nnum(val(m, 'f-u')), t = nnum(val(m, 'f-t')); const el = m.querySelector('#f-gut-txt'); if (el) el.textContent = (g > 0 && u > 0 && t > 0) ? 'GUT = ' + (g * u * t) + ' (1 a 125) — use como ferramenta auxiliar de priorização' : 'GUT: informe gravidade, urgência e tendência (1 a 5).'; };
        ['f-g', 'f-u', 'f-t'].forEach(id => { const e = m.querySelector('#' + id); if (e) e.addEventListener('change', calcGut); });
        const btnSug = m.querySelector('#f-sugerir');
        if (btnSug) btnSug.onclick = () => {
          const nota = val(m, 'f-desc');
          const s = sugerirPatologia([val(m, 'f-local'), nota].join(' '));
          m.querySelector('#f-desc').value = nota.length >= 8 ? (s.descricao + ' Observação de campo: ' + nota) : s.descricao;
          if (!val(m, 'f-rec')) m.querySelector('#f-rec').value = s.recomendacao + (s.causa ? ' Causa provável: ' + s.causa : '');
          if (!val(m, 'f-classif')) m.querySelector('#f-classif').value = s.classificacao;
          if (!val(m, 'f-origem') && s.origem) m.querySelector('#f-origem').value = s.origem;
          if (!val(m, 'f-prio')) m.querySelector('#f-prio').value = s.prioridade;
          if (s.severidade) m.querySelector('#f-sev').value = s.severidade;
        };
      },
      salvar: async m => {
        const local = val(m, 'f-local'), desc = val(m, 'f-desc');
        if (!local) throw new Error('Informe o local da patologia.');
        if (!desc) throw new Error('Descreva a patologia.');
        const g = num(val(m, 'f-g')), u = num(val(m, 'f-u')), t = num(val(m, 'f-t'));
        const gut = (g != null && u != null && t != null) ? g * u * t : null;
        const item = { id: p.id || P.uid('pat'), local, severidade: val(m, 'f-sev'), data: val(m, 'f-data') || null, classificacao: val(m, 'f-classif'), origem: val(m, 'f-origem'), prioridade: val(m, 'f-prio'), g: g != null ? g : '', u: u != null ? u : '', t: t != null ? t : '', gut, descricao: desc, recomendacao: val(m, 'f-rec'), item_id: p.item_id || null };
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
    if (/predial/i.test(t)) return 'Inspeção predial sistêmica, com análise documental, anamnese, vistoria dos sistemas construtivos, classificação das irregularidades (anomalias e falhas), recomendações e prioridades conforme a ABNT NBR 16747.';
    if (/entrada/i.test(t)) return 'Registro do estado de conservação do imóvel na data de entrega/ocupação, para comparação futura e proteção das partes.';
    if (/sa[ií]da/i.test(t)) return 'Registro do estado de conservação do imóvel na data de devolução/desocupação, confrontando-o com o estado de entrada.';
    if (/seguran/i.test(t)) return 'Inspeção de segurança de elementos estruturais, instalações e condições de uso, com identificação de riscos e recomendações.';
    if (/cautelar|vizinhan/i.test(t)) return 'Vistoria cautelar de vizinhança para registrar as condições dos imóveis lindeiros antes de obras, resguardando o responsável técnico e o proprietário.';
    if (/obra/i.test(t)) return 'Fiscalização técnica de obra, com verificação de serviços executados, conformidade com projetos, segurança do canteiro e recomendações.';
    return 'Inspeção técnica periódica das condições físicas e de conservação do imóvel, com registro de patologias e recomendações.';
  };
  function relatorioVistoriaHtml(ctx) {
    const { v, cliente, imovel, obra } = ctx, c = calcVistoria(v);
    const marca = (CORE.marca && CORE.marca.nome) || 'Engenharia';
    let sec = 0; const H = t => '<h2>' + (++sec) + '. ' + t + '</h2>';
    let h = '<h1>RELATÓRIO DE VISTORIA E INSPEÇÃO</h1><p class="op-meta">' + esc(marca) + ' · ' + esc(v.tipo || 'Vistoria') + ' · ' + esc(dataBR(v.data)) + ' · emitido em ' + esc(new Date().toLocaleString('pt-BR')) + '</p>';
    h += H('Identificação') + '<table><tbody>' + linhaInfo('Tipo de vistoria', v.tipo) + linhaInfo('Norma / finalidade', v.norma) + linhaInfo('Nível de inspeção', v.nivel) + linhaInfo('Data', dataBR(v.data)) + linhaInfo('Cliente / solicitante', cliente && cliente.nome) + linhaInfo('Imóvel', imovel && (imovel.apelido || imovel.endereco)) + linhaInfo('Obra vinculada', obra && obra.nome) + linhaInfo('Endereço', v.endereco || (imovel && imovel.endereco) || (obra && obra.endereco)) + linhaInfo('Responsável técnico', v.responsavel) + linhaInfo('Parecer', v.parecer) + '</tbody></table>';
    h += H('Objetivo e escopo') + '<p>' + esc(escopoTexto(v.tipo)) + '</p><p class="op-meta">A inspeção é visual e assistemática, limitada às condições observáveis na data, sem ensaios destrutivos ou abertura de elementos. O parecer não substitui laudos estruturais específicos quando indicados.</p>';
    if (v.anamnese || v.documentos) h += H('Anamnese e documentação') + '<table><tbody>' + (v.anamnese ? linhaInfo('Anamnese', v.anamnese) : '') + (v.documentos ? linhaInfo('Documentação solicitada × disponibilizada', v.documentos) : '') + '</tbody></table>';
    h += H('Checklist de inspeção');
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
    h += H('Patologias e irregularidades');
    if (!c.patologias.length) h += '<p>Nenhuma patologia registrada.</p>';
    else h += '<table><thead><tr><th>Local</th><th>Descrição</th><th>Classificação / origem</th><th>GUT</th><th>Prioridade</th><th>Recomendação</th></tr></thead><tbody>' + c.patologias.map(p => { const gut = gutDe(p); return '<tr><td>' + esc(p.local || '') + '</td><td>' + esc(p.descricao || '') + '</td><td>' + esc([p.classificacao, p.origem].filter(Boolean).join(' / ')) + '</td><td>' + (gut ? String(gut) : '—') + '</td><td>' + esc(p.prioridade || '—') + '</td><td>' + esc(p.recomendacao || '') + '</td></tr>'; }).join('') + '</tbody></table>';
    if (c.patologias.length) {
      h += H('Lista de prioridades (NBR 16747)');
      const listaP = c.patologias.slice().sort((a, b) => { const pa = (a.prioridade || 'Prioridade 9'), pb = (b.prioridade || 'Prioridade 9'); return pa.localeCompare(pb) || gutDe(b) - gutDe(a); });
      h += '<table><thead><tr><th>Prioridade</th><th>Local / descrição</th><th>GUT</th><th>Recomendação</th></tr></thead><tbody>' + listaP.map(p => '<tr><td>' + esc(p.prioridade || 'Não classificada') + '</td><td>' + esc(p.local || '') + ' — ' + esc(p.descricao || '') + '</td><td>' + (gutDe(p) ? String(gutDe(p)) : '—') + '</td><td>' + esc(p.recomendacao || '') + '</td></tr>').join('') + '</tbody></table><p class="op-meta">Prioridade 1: risco à saúde/segurança ou à funcionalidade; Prioridade 2: perda parcial de desempenho; Prioridade 3: ação programável. A matriz GUT (G×U×T, 1–125) é ferramenta auxiliar de ordenação.</p>';
    }
    if (v.manutencao) h += H('Avaliação da manutenção e uso (NBR 5674)') + '<p style="white-space:pre-wrap">' + esc(v.manutencao) + '</p>';
    if (ctx.manutencao && ctx.manutencao.length) h += H('Plano de manutenção preventiva (NBR 5674)') + '<table><thead><tr><th>Sistema</th><th>Atividade</th><th>Periodicidade</th><th>Responsável</th><th>Última</th><th>Próxima</th></tr></thead><tbody>' + ctx.manutencao.map(m => '<tr><td>' + esc(m.sistema || '') + '</td><td>' + esc(m.atividade || '') + '</td><td>' + esc(m.periodicidade || '') + '</td><td>' + esc(m.responsavel || '') + '</td><td>' + esc(m.ultima_execucao ? dataBR(m.ultima_execucao) : '—') + '</td><td>' + esc(m.proxima_execucao ? dataBR(m.proxima_execucao) : '—') + '</td></tr>').join('') + '</tbody></table>';
    h += H('Registro fotográfico') + (c.fotos.length ? '<div class="op-fotos">' + c.fotos.map((f, i) => { const it = f.item_id ? (c.itens.find(x => x.id === f.item_id) || {}).item : ''; return '<div class="op-foto"><img src="' + esc(f.src) + '" alt=""><div class="op-meta">' + esc([f.legenda || 'Foto ' + (i + 1), it ? 'Item: ' + it : '', fotoMeta(f)].filter(Boolean).join(' · ')) + '</div></div>'; }).join('') + '</div>' : '<p class="op-meta">Nenhuma foto registrada.</p>');
    h += H('Parecer e conclusão') + '<p><b>Parecer:</b> ' + esc(v.parecer || 'Em análise') + '</p>' + (v.observacoes ? '<p><b>Observações gerais:</b> ' + esc(v.observacoes) + '</p>' : '') + '<p class="op-meta">Recomenda-se a reavaliação dos itens classificados como Atenção ou Problema e a execução das providências indicadas nos patamares de prioridade.</p>';
    h += H('Assinaturas') + '<table><tbody><tr><td style="width:50%;padding-top:34px">______________________________________<br><b>Responsável técnico</b><br>' + esc(v.responsavel || (CORE.config && CORE.config.engenheiro) || '') + '</td><td style="padding-top:34px">______________________________________<br><b>Cliente / solicitante</b><br>' + esc(cliente && cliente.nome || '') + '</td></tr></tbody></table><p class="op-meta">' + esc((CORE.config && CORE.config.cidade) || '') + ', ' + dt() + '.</p>';
    return h;
  }
  function vistoriaXlsHtml(ctx) {
    const { v, cliente } = ctx, c = calcVistoria(v);
    let h = '<p class="tit">VISTORIA — ' + esc(v.tipo || '') + '</p><p class="sub">' + esc(cliente && cliente.nome || '') + ' · ' + esc(dataBR(v.data)) + ' · ' + esc([v.norma, v.parecer].filter(Boolean).join(' · ')) + '</p>';
    h += '<table><thead><tr><th>Grupo</th><th>Item</th><th>Situação</th><th>Observação</th></tr></thead><tbody>' + c.itens.map(it => '<tr><td>' + esc(it.grupo || '') + '</td><td>' + esc(it.item || '') + '</td><td>' + esc(it.situacao || '') + '</td><td>' + esc(it.obs || '') + '</td></tr>').join('') + '</tbody></table>';
    if (c.patologias.length) h += '<p class="sub"><b>Patologias</b></p><table><thead><tr><th>Local</th><th>Descrição</th><th>Severidade</th><th>Classificação</th><th>Origem</th><th>G</th><th>U</th><th>T</th><th>GUT</th><th>Prioridade</th><th>Recomendação</th></tr></thead><tbody>' + c.patologias.map(p => '<tr><td>' + esc(p.local || '') + '</td><td>' + esc(p.descricao || '') + '</td><td>' + esc(p.severidade || '') + '</td><td>' + esc(p.classificacao || '') + '</td><td>' + esc(p.origem || '') + '</td><td>' + esc(String(p.g != null ? p.g : '')) + '</td><td>' + esc(String(p.u != null ? p.u : '')) + '</td><td>' + esc(String(p.t != null ? p.t : '')) + '</td><td>' + (gutDe(p) || '') + '</td><td>' + esc(p.prioridade || '') + '</td><td>' + esc(p.recomendacao || '') + '</td></tr>').join('') + '</tbody></table>';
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
  window.VistoriasModulo = { calcVistoria, relatorioVistoriaHtml, CHECKLIST_PADRAO, CHECKLIST_PREDIAL, CHECKLIST_OBRA, sugerirPatologia };
  P.registerView('vistorias', renderVistorias);
  document.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('.module-link[data-view="vistorias"]'); if (a) vistoriaAtual = null; }, true);
})();
