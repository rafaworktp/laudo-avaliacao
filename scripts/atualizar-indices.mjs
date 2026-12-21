/*
 * Atualiza indices.json com:
 *  - séries mensais do BCB SGS (IPCA, IGP-M, INCC-DI, IGP-DI)
 *  - CUB/m² do Sinduscon-MG (tabela mais recente publicada no site)
 *  - SINAPI/MG do IBGE (custo médio m² com e sem desoneração + número-índice)
 *
 * Uso:
 *   node scripts/atualizar-indices.mjs
 *
 * Sem dependências externas (Node 18+). Em caso de falha em uma fonte,
 * mantém os dados anteriores daquele bloco (se indices.json existir).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'indices.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TIMEOUT = 30000;

const SERIES = {
  ipca:  { codigo: 433, nome: 'IPCA / IBGE',  fonte: 'BCB SGS 433' },
  igpm:  { codigo: 189, nome: 'IGP-M / FGV',  fonte: 'BCB SGS 189' },
  incc:  { codigo: 192, nome: 'INCC-DI / FGV', fonte: 'BCB SGS 192' },
  igpdi: { codigo: 190, nome: 'IGP-DI / FGV', fonte: 'BCB SGS 190' }
};

const MESES = {
  janeiro: 1, fevereiro: 2, marco: 3, março: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12
};

async function fetchTexto(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, ...(opts.headers || {}) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return opts.buffer ? Buffer.from(await r.arrayBuffer()) : await r.text();
  } finally {
    clearTimeout(t);
  }
}

function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function bcbDate(d) {
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

async function buscarSerie(codigo) {
  const hoje = new Date();
  const inicio = new Date(2015, 0, 1);
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados?formato=json&dataInicial=${bcbDate(inicio)}&dataFinal=${bcbDate(hoje)}`;
  const txt = await fetchTexto(url);
  const arr = JSON.parse(txt);
  const out = {};
  for (const item of arr) {
    const m = String(item.data || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) continue;
    const v = Number(String(item.valor || '').replace(',', '.'));
    if (!isFinite(v)) continue;
    out[m[3] + '-' + m[2]] = v;
  }
  return out;
}

/* ---------- CUB / Sinduscon-MG ---------- */

function extrairTextoPdf(buf) {
  const s = buf.toString('latin1');
  let pos = 0, out = '';
  while (true) {
    const a = s.indexOf('stream', pos);
    if (a < 0) break;
    const b = s.indexOf('endstream', a);
    if (b < 0) break;
    let start = a + 6;
    if (s[start] === '\r') start++;
    if (s[start] === '\n') start++;
    const raw = buf.subarray(start, b);
    try { out += inflateSync(raw).toString('latin1') + '\n'; }
    catch (e) {
      try { out += inflateSync(raw.subarray(0)).toString('latin1') + '\n'; } catch (e2) { /* stream não comprimido ou imagem */ }
    }
    pos = b + 9;
  }
  // strings literais dos content streams: (...) com escapes octais e \( \)
  const partes = [];
  const re = /\(((?:\\.|[^()\\])*)\)/g;
  let m;
  while ((m = re.exec(out))) {
    let t = m[1]
      .replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)))
      .replace(/\\([()\\])/g, '$1')
      .replace(/\\n/g, ' ').replace(/\\r/g, ' ').replace(/\\t/g, ' ');
    partes.push(t);
  }
  return partes.join(' ').replace(/\s+/g, ' ');
}

function acharLinkCub(html) {
  const re = /https:\/\/sinduscon-mg\.org\.br\/wp-content\/uploads\/\d{4}\/\d{2}\/tabela_cub_([a-zç]+)_(\d{4})(?:-\d+)?\.pdf/gi;
  let melhor = null, m;
  while ((m = re.exec(html))) {
    const mes = MESES[String(m[1] || '').toLowerCase()];
    const ano = Number(m[2]);
    if (!mes || !ano) continue;
    const chave = ano * 100 + mes;
    if (!melhor || chave > melhor.chave) melhor = { chave, ano, mes, url: m[0] };
  }
  return melhor;
}

function parseNum(txt) {
  return Number(String(txt).replace(/\./g, '').replace(',', '.'));
}

function parseCub(texto) {
  const limpo = texto.replace(/\s+/g, ' ');
  const ini = limpo.search(/PROJETOS\s*-\s*PADR[ÃA]O\s+RESIDENCIAIS/i);
  const fim = limpo.search(/PROJETOS\s*-\s*PADR[ÃA]O\s+COMERCIAIS/i);
  if (ini < 0) throw new Error('seção de projetos residenciais não encontrada no PDF');
  const seg = limpo.slice(ini, fim > ini ? fim : ini + 4000);
  const pares = [];
  const re = /\b(R-1|R-8|R-16|PP-4|PIS)\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/g;
  let m;
  while ((m = re.exec(seg))) pares.push({ projeto: m[1].toUpperCase(), valor: parseNum(m[2]) });
  const esperado = [
    ['baixo', 'R-1'], ['normal', 'R-1'], ['alto', 'R-1'],
    ['baixo', 'PP-4'], ['normal', 'PP-4'], ['alto', 'R-8'],
    ['baixo', 'R-8'], ['normal', 'R-8'], ['alto', 'R-16'],
    ['baixo', 'PIS'], ['normal', 'R-16']
  ];
  const residencial = { baixo: {}, normal: {}, alto: {} };
  let ok = pares.length >= esperado.length;
  for (let i = 0; ok && i < esperado.length; i++) {
    if (pares[i].projeto !== esperado[i][1]) { ok = false; break; }
  }
  if (ok) {
    esperado.forEach(([padrao, projeto], i) => { residencial[padrao][projeto] = pares[i].valor; });
  } else {
    // layout mudou: guarda a lista bruta e usa o primeiro valor de cada padrão como referência
    residencial.bruto = pares;
    const porNome = {};
    pares.forEach(p => { (porNome[p.projeto] = porNome[p.projeto] || []).push(p.valor); });
    if (porNome['R-8'] && porNome['R-8'].length >= 3) {
      residencial.baixo['R-8'] = porNome['R-8'][0];
      residencial.normal['R-8'] = porNome['R-8'][1];
      residencial.alto['R-8'] = porNome['R-8'][2];
    }
  }
  return residencial;
}

async function buscarCub() {
  const html = await fetchTexto('https://sinduscon-mg.org.br/cub/tabela-do-cub');
  const link = acharLinkCub(html);
  if (!link) throw new Error('link da tabela CUB não encontrado');
  const pdf = await fetchTexto(link.url, { buffer: true });
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('resposta não é PDF');
  const texto = extrairTextoPdf(pdf);
  const residencial = parseCub(texto);
  return {
    mes: link.ano + '-' + String(link.mes).padStart(2, '0'),
    fonte: 'Sinduscon-MG',
    projeto_padrao: 'R-8',
    pdf: link.url,
    residencial
  };
}

/* ---------- SINAPI / IBGE ---------- */

async function buscarSinapi(uf = 31) {
  const base = 'https://servicodados.ibge.gov.br/api/v3/agregados';
  const pegar = async (agregado, varId) => {
    const txt = await fetchTexto(`${base}/${agregado}/periodos/-2/variaveis/${varId}?localidades=N3[${uf}]`);
    const arr = JSON.parse(txt);
    const r = arr && arr[0] && arr[0].resultados && arr[0].resultados[0];
    const serie = r && r.series && r.series[0] && r.series[0].serie;
    if (!serie) throw new Error('série SINAPI vazia');
    const meses = Object.keys(serie).sort();
    const ult = meses[meses.length - 1];
    return { mes: ult.slice(0, 4) + '-' + ult.slice(4, 6), valor: Number(serie[ult]) };
  };
  const [valorCom, indiceCom, varCom, valorSem, indiceSem, varSem] = await Promise.all([
    pegar(2296, 48), pegar(2296, 49), pegar(2296, 1196),
    pegar(6586, 9327), pegar(6586, 9330), pegar(6586, 9333)
  ]);
  return {
    mes: valorCom.mes,
    fonte: 'SINAPI/IBGE',
    estado: 'MG',
    uf,
    com_desoneracao: { valor_m2: valorCom.valor, indice: indiceCom.valor, variacao_mes: varCom.valor },
    sem_desoneracao: { valor_m2: valorSem.valor, indice: indiceSem.valor, variacao_mes: varSem.valor }
  };
}

/* ---------- main ---------- */

async function main() {
  let atual = {};
  try { atual = JSON.parse(await readFile(OUT, 'utf8')); } catch (e) { atual = {}; }
  const out = {
    atualizado_em: new Date().toISOString(),
    fontes: {
      series: 'BCB SGS (api.bcb.gov.br)',
      cub: 'Sinduscon-MG (sinduscon-mg.org.br/cub)',
      sinapi: 'SINAPI/IBGE (servicodados.ibge.gov.br)'
    },
    series: { ...(atual.series || {}) },
    series_nomes: SERIES,
    cub: atual.cub || null,
    sinapi: atual.sinapi || null
  };
  let falhas = 0;

  for (const [chave, def] of Object.entries(SERIES)) {
    try {
      const serie = await buscarSerie(def.codigo);
      if (!Object.keys(serie).length) throw new Error('série vazia');
      out.series[chave] = serie;
      console.log(`[ok] ${chave} (${def.fonte}): ${Object.keys(serie).length} meses, último ${Object.keys(serie).sort().pop()}`);
    } catch (e) {
      falhas++;
      console.warn(`[aviso] ${chave} (${def.fonte}): ${e.message} — mantendo dados anteriores`);
    }
  }

  try {
    out.cub = await buscarCub();
    console.log(`[ok] CUB ${out.cub.mes}: R-8 normal = ${out.cub.residencial.normal['R-8']}`);
  } catch (e) {
    falhas++;
    console.warn(`[aviso] CUB Sinduscon-MG: ${e.message} — mantendo dados anteriores`);
  }

  try {
    out.sinapi = await buscarSinapi(31);
    console.log(`[ok] SINAPI ${out.sinapi.mes} (MG): com desoneração R$ ${out.sinapi.com_desoneracao.valor_m2}/m²; sem desoneração R$ ${out.sinapi.sem_desoneracao.valor_m2}/m²`);
  } catch (e) {
    falhas++;
    console.warn(`[aviso] SINAPI/IBGE: ${e.message} — mantendo dados anteriores`);
  }

  await writeFile(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');
  console.log(`indices.json gravado (${new Date().toISOString()}). Avisos: ${falhas}`);
}

main().catch(e => { console.error('Falha inesperada:', e); process.exit(1); });
