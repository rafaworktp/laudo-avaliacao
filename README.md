# LaudoAvaliacao — sistema de laudo de avaliação imobiliária

Aplicação web para elaborar laudos de avaliação de imóveis urbanos pelo método comparativo direto (NBR 14653-1:2019 / NBR 14653-2:2011), com:

- **plataforma de engenharia (Fase 0)**: Dashboard, Laudos, Obras, Clientes, Imóveis, Documentos e Configurações (marca/white-label), com tenant `empresa` desde já;
- **Módulo Obras (Fase 1)**: cronograma físico-financeiro com curva S, diário de obra (RDO) offline com fotos GPS, medições com boletim, relatório PDF/Word e portal do cliente em HTML; **acompanhamento CEF (Caixa)** no modelo **PCI + PLS** (20 serviços com faixas de incidência, BDI, cronograma de parcelas, PLS por parcela com fotos e emissão em PDF/Word/Excel);
- **Módulo Obras (Fase 2 — Orçamento e Financeiro)**: planilha orçamentária com quantitativos, preços unitários, BDI e **curva ABC**; importação CSV/Excel; referências CUB/SINAPI; **catálogo de composições**; integração com o cronograma (sincronizar etapas), com a CEF e com o financeiro (medição gera receita a receber); **aditivos e reajustes** (valor/prazo); **lançamentos financeiros** (despesas, receitas, pedidos/compras) e **prestação de contas** em PDF/Word/Excel;
- **Módulo Vistorias e Inspeções**: vistoria de entrada/saída, inspeção periódica, segurança e cautelar de vizinhança; checklist por grupos, patologias com severidade e recomendação, fotos com GPS, conformidade e relatório em PDF/Word/Excel;
- **Laudos — métodos avançados e pareceres**: **método evolutivo** (terreno + custo de reedição CUB/SINAPI com Ross-Heideck e fator de comercialização), **avaliação rural (NBR 14653-3)** (terras nuas por hectare, benfeitorias, máquinas e lavouras) e **PTAM** (comparáveis, valor unitário médio, faixa de valores e valor adotado), com emissão em PDF/Word/Excel;
- **Documentos e ART/RRT + Financeiro do escritório**: controle de validade dos documentos (ART/RRT, certidões, contratos, propostas, notas) com alertas de vencimento; honorários/propostas/contratos com status, baixa de recebimento, **recibo** e relação financeira em PDF/Excel; **propostas comerciais** com catálogo de serviços, itens e parcelas por etapa, aprovadas e convertidas em obra + recebíveis;
- **Lote 2**: **Vistorias NBR 16747** (anomalia/falha, origem, matriz GUT, prioridade 1/2/3, modelos de checklist, foto vinculada ao item e pendências), **portal do cliente online** (link público de obra, parecer, vistoria e proposta), **Gantt** e **tarefas/punch list** nas obras, e **fotos com carimbo** de legenda/data/GPS gravado na imagem;
- **Lote 3 (itens 6 a 10)**: **Qualidade** (FVS/FVM, não conformidades automáticas e plano de manutenção NBR 5674), **compras e cotações** com mapa comparativo + **estoque** + **importação de NF-e (XML)**, **importação SINAPI (código × quantidade)** e catálogo com insumos, **banco de comparáveis** com coletor de anúncios, polos valorizantes e mapa, **assinatura eletrônica no portal**, **assistente local de patologias** e atalhos PWA;
- **cálculo automático** por fatores ou por regressão linear (OLS);
- **busca de modelos** (combinações de variáveis × linear/semilog/log-log, ordenadas por R² ajustado) e **pressupostos estatísticos** (Shapiro-Wilk, Jarque-Bera, Breusch-Pagan, White, correlação/VIF, resíduos > 2σ, Cook, sinais esperados);
- **gráficos automáticos no laudo** (qh por comparável, boxplot, observado × previsto, resíduos padronizados);
- **importação de comparáveis por CSV ou colando do Excel** e **exportação do laudo em Word (.doc)**;
- **conferência com “para subir de grau”** (o que falta para atingir o próximo grau);
- **PWA offline** com fotos de vistoria com data/hora e **coordenadas GPS**;
- **atualização automática** dos comparáveis por índices oficiais do BCB (IPCA, IGP-M, INCC-DI, IGP-DI), com fator por comparável (coluna **Fat**);
- **CUB** (Sinduscon-MG) e **SINAPI** (IBGE/MG) buscados automaticamente para a reedificação;
- **CIB — Cadastro Imobiliário Brasileiro (Sinter/RFB)** no laudo e no formulário do cliente, com validação do formato `AAAAAAA-D` e link para o Visualizador do Sinter;
- **link do cliente** com formulário online (busca de endereço por CEP via BrasilAPI);
- **nuvem Supabase** para receber solicitações, guardar laudos e comparáveis;
- banco de comparáveis reutilizável;
- conferência normativa, memória de cálculo, hash de integridade e PDF por impressão.

---

## Acesso

| Item | Endereço |
|---|---|
| Painel | `https://rafaworktp.github.io/laudo-avaliacao/` |
| Formulário do cliente | gerado em **Link do cliente** |
| Backend | Supabase — projeto `laudo-avaliacao`, região `sa-east-1` (São Paulo) |

**Login do painel:** e-mail `kathleengoulart@hotmail.com` + senha definida no provisionamento.
O painel abre em uma **tela de login dedicada** (e-mail fixo + senha). Use **Continuar sem sincronizar**
para trabalhar só neste navegador; depois, **⋯ Mais → Entrar na nuvem**.
Troque a senha em **⋯ Mais → Alterar senha**.

> A senha **não** fica no código nem no GitHub. A chave `anon` do Supabase é pública por
> projeto e só permite o envio do formulário; a leitura dos dados exige login (RLS).

---

## 1. Uso diário

1. Abra o painel e entre com a senha.
2. Na aba **Laudos**, crie um novo laudo ou abra um existente.
3. No **Formulário**, preencha os dados, importe uma solicitação ou gere o **Link do cliente**.
4. Clique em **Calcular tudo**, confira a **Conferência** e gere o **PDF**.
5. Na aba **Solicitações**, importe os pedidos enviados pelos clientes.
6. Na aba **Usuários**, cadastre a equipe do escritório.
7. Em outro computador: **⋯ Mais → Sincronizar** baixa os laudos da nuvem.

### Modo local (servidor Node)

O `server.js` continua disponível como alternativa sem depender do Supabase:

1. Execute **`iniciar.bat`** (ou `node server.js`).
2. O painel detecta o servidor local por `/api/health` e passa a usá-lo automaticamente, **mesmo com o bloco `supabase` preenchido em `config.js`** (no GitHub Pages/Cloudflare, onde não existe `/api`, o modo nuvem continua sendo usado).
3. Acesse `http://127.0.0.1:8787/index.html` e informe a senha (padrão `laudo123`; para trocar, defina `ADMIN_PASSWORD` antes de iniciar).
4. No modo local, o formulário do cliente (`cliente.html`) também envia para o servidor local (`/api/solicitacoes`), e os módulos Laudos, Solicitações, Usuários e o banco de comparáveis funcionam gravando em `data/`.

No modo local, o cliente precisa estar na mesma rede ou usar um túnel/HTTPS.

---

## 2. Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Painel do engenheiro (layout moderno, laudo, cálculos, conferência, PDF). |
| `app.js` | Motor de cálculo, OLS, persistência, layout, link, importação e banco de comparáveis. |
| `cliente.html` | Formulário público do cliente (dados, fotos, documentos, LGPD). |
| `config.js` | Empresa, engenheiro, cidade, WhatsApp e credenciais públicas do Supabase. |
| `logo.png` | Logo da engenheira (sidebar, hero, timbre e formulário do cliente). |
| `indices.json` | Séries mensais do BCB (IPCA, IGP-M, INCC-DI, IGP-DI), CUB (Sinduscon-MG) e SINAPI (IBGE/MG) usados na atualização automática. |
| `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` | PWA: instalação no celular/desktop e cache offline do app (service worker). |
| `core/plataforma.js` | Núcleo da plataforma: tenant, marca (white-label), dados de clientes/imóveis/obras/documentos com cache local + sincronização. |
| `modules/plataforma.js` | Módulos Dashboard, Clientes, Imóveis, Obras, Documentos e Configurações. |
| `modules/obras.js` | Módulo Obras (Fase 1): cronograma/curva S, RDO offline com fotos GPS, medições, relatórios e portal do cliente. |
| `modules/cef.js` | Módulo CEF (Caixa): PCI (Proposta de Construção Individual) + PLS (Planilha de Levantamento de Serviços), custos/incidências, cronograma CEF e emissão em PDF/Word/Excel. |
| `modules/orcamento.js` | Obras Fase 2: orçamento (planilha, BDI, curva ABC, importação CSV/Excel, CUB/SINAPI), catálogo de composições, aditivos, lançamentos financeiros e prestação de contas. |
| `modules/vistorias.js` | Módulo Vistorias e Inspeções: checklist (3 modelos), NBR 16747 (anomalia/falha, origem, GUT, prioridade), patologias, fotos GPS com carimbo e vínculo ao item, pendências e relatório técnico. |
| `modules/escritorio.js` | Financeiro do escritório: lançamentos/honorários, propostas comerciais (itens, parcelas, conversão em obra + recebíveis), catálogo de serviços, recibos e relação financeira. |
| `modules/tarefas.js` | Tarefas e pendências (punch list) compartilhadas entre Obras e Vistorias. |
| `modules/qualidade.js` | Qualidade: FVS/FVM (fichas de verificação), não conformidades e plano de manutenção NBR 5674. |
| `modules/compras.js` | Compras e cotações (mapa comparativo), estoque da obra e importação de NF-e (XML). |
| `modules/referenciais.js` | Banco de comparáveis (coletor de anúncios, CSV para o laudo) e polos valorizantes/desvalorizantes com mapa SVG. |
| `modules/portal.js` + `portal.html` | Portal do cliente online: publica obra/documentos por link público (token), com assinatura eletrônica simples. |
| `modules/metodos.js` | Laudos — métodos avançados: evolutivo, rural (NBR 14653-3) e PTAM (com link público). |
| `supabase/plataforma.sql` | Script SQL para criar as tabelas `clientes`, `imoveis`, `obras`, `documentos` no Supabase (com RLS para autenticados). |
| `supabase/obras.sql` | Script SQL para criar as tabelas `obras_etapas`, `obras_rdo` e `obras_medicoes` no Supabase (com RLS). |
| `supabase/cef.sql` | Script SQL para criar a tabela `obras_cef` (dados PCI/PLS por obra, JSONB, com RLS). |
| `supabase/orcamento.sql` | Script SQL para criar as tabelas `obras_orcamento`, `obras_aditivos` e `obras_lancamentos` (Fase 2, com RLS). |
| `supabase/vistorias.sql`, `supabase/escritorio.sql`, `supabase/pareceres.sql`, `supabase/catalogo.sql` | Tabelas `vistorias` (com campos NBR 16747), `honorarios` (+ coluna `validade` em documentos), `pareceres` e `obras_catalogo` (com RLS). |
| `supabase/tarefas.sql`, `supabase/propostas.sql`, `supabase/portal.sql` | Tabelas `obras_tarefas`, `propostas` + `escritorio_servicos` (+ `proposta_id` em honorarios) e `portal_links` (+ assinaturas e RPCs `obter_portal`/`assinar_portal`). |
| `supabase/qualidade.sql`, `supabase/compras.sql`, `supabase/referenciais.sql` | Tabelas `obras_fvs`, `obras_nao_conformidades`, `plano_manutencao`, `obras_compras`, `obras_estoque` e `polos`; coluna `insumos` em `obras_catalogo`. |
| `scripts/atualizar-indices.mjs` | Busca os índices no BCB, o CUB no Sinduscon-MG e o SINAPI no IBGE e regrava `indices.json`. |
| `.github/workflows/atualizar-indices.yml` | Executa o script semanalmente (segunda-feira) e commita `indices.json` se houver mudança. |
| `server.js` | Servidor Node.js opcional (modo local/legado), com laudos, solicitações, comparáveis e usuários em `data/`. |
| `iniciar.bat` | Atalho para Windows: sobe o servidor local e abre o painel. |
| `Dockerfile` | Imagem opcional para Render/Railway/Fly/VPS. |
| `DEPLOY.md` | Guia de publicação e infraestrutura. |
| `README.md` | Este guia. |

---

## 3. Publicação e infraestrutura

### Frontend — GitHub Pages

- Repositório: `https://github.com/rafaworktp/laudo-avaliacao` (público).
- Pages: branch `main`, pasta raiz (`/`).
- Para atualizar: `git add .`, `git commit -m "..."`, `git push`. O Pages republica sozinho.
- Arquivos estáticos: `index.html`, `app.js`, `cliente.html`, `config.js`, `logo.png`.
- Não há segredo no repositório. A chave `anon` é pública por design.

### Backend — Supabase

- Projeto: `laudo-avaliacao` (`vztgdmxjykipuzdovbld`), região `sa-east-1`.
- Tabelas: `solicitacoes_meta`, `solicitacao_partes`, `laudos_meta`, `laudo_partes`, `comparaveis`.
- Funções RPC: `salvar_solicitacao_parte`, `registrar_solicitacao`.
- RLS:
  - `anon` só executa as RPCs de envio do formulário;
  - `authenticated` (login da engenheira) lê e grava solicitações, laudos e comparáveis;
  - leitura anônima retorna vazio; escrita anônima é bloqueada.
- Fotos e PDFs grandes são divididos em partes de **700 KB**, evitando limites de payload.
- A chave `service_role` **nunca** vai para o frontend.

### Servidor Node (opcional)

Se preferir hospedar o `server.js`:

1. Envie a pasta para Render/Railway/Fly/VPS ou use o `Dockerfile`.
2. Configure `ADMIN_PASSWORD`, `PUBLIC_URL` e um disco persistente em `/app/data`.
3. Remova o bloco `supabase` de `config.js` para o painel usar a API local.
4. Use HTTPS.

---

## 4. Cálculo automático — “inseriu os dados, sai o cálculo”

O botão **Calcular tudo** executa a cadeia inteira:

1. Sincroniza os comparáveis com a homogeneização e os detalhes.
2. Preenche automaticamente:
   - `Fo` (0,90 para oferta; 1,00 para venda);
   - `Fa` (área, expoente 0,20 para terreno e 0,125 para construção);
   - `Fc` (Ross-Heidecke: conservação/idade do comparável em relação ao avaliando);
   - `Fp` (padrão construtivo);
   - `Fl` e `Ft` (1,00; revise se houver dado específico).
3. Calcula `qh`, média, desvio, CV, IC 80%, campo de arbítrio e intervalo admissível.
4. Se houver dados suficientes, roda a **regressão OLS** e seleciona as variáveis significativas.
5. Preenche o valor central, o valor final, o valor unitário, os graus e a memória.
6. Mostra um resumo do resultado.

Os fatores automáticos são **sugestões técnicas**. O painel de conferência e a memória mostram o que foi usado; o engenheiro pode sobrescrever qualquer campo.

### Base do valor unitário

- **Terreno:** preço ÷ área do terreno.
- **Construção:** preço ÷ área construída.
- **Automática:** terreno para “Terreno/Lote/Gleba”; construção para “Casa/Apartamento/Sala/Galpão”.

### Graus e precisão

- Precisão: IC 80% **original** (nunca o campo de arbítrio).
- Intervalo admissível: interseção entre IC e campo de arbítrio (±15%).
- Fatores: 4 itens, 10/6/4 pontos, itens 2 e 4 obrigatórios.
- Regressão: 6 itens, 16/10/6 pontos, itens 2/4/5/6 obrigatórios e pré-requisitos 9.2.1.1.
- Extrapolação: nenhuma no grau III; uma variável até 15% no II; até 20% no I.
- Micronumerosidade: 3 / 10% de n / 10 por categoria.
- Saneamento: Chauvenet, com motivo e recálculo de n.

---

## 5. Regressão OLS interna

A seção **7.4.4.4** mostra a matriz gerada a partir dos comparáveis e dos detalhes.

- Variável dependente: **VU (R$/m²)**.
- Variáveis candidatas: área, idade, padrão, conservação, esquina e distância.
- Modelos: linear, semilog (`ln VU`) e log-log.
- O sistema calcula:
  - coeficientes, erros-padrão, t, p e VIF;
  - R², R² ajustado, F, p(F), erro-padrão e Durbin-Watson;
  - resíduos, alavancagem e distância de Cook;
  - previsão do avaliando e IC 80% em reais.
- Seleção **backward**: variáveis com p > 10% são removidas uma a uma; a memória registra as removidas.
- O grau da regressão é calculado na seção 8.1.1; se faltar um pré-requisito, o grau é limitado.

### Detalhes dos comparáveis

Preencha a tabela **5.0.1** (idade, conservação 1–5, esquina, topografia, distância) na mesma ordem da tabela 5. Esses dados alimentam o OLS e o fator de conservação.

> Se a matriz for singular (variáveis colineares), o sistema avisa e o cálculo automático cai para fatores. Preencha mais variáveis ou remova dados redundantes.

---

## 5.1 Índices, CUB e SINAPI automáticos

**Atualização dos comparáveis (seção 5.1 do painel):**

- Escolha o índice em **Índice de atualização adotado**: IPCA/IBGE, IGP-M/FGV, INCC/FGV ou IGP-DI/FGV.
- Clique em **Atualizar comparáveis pelo índice**. O painel busca a série mensal ao vivo no BCB SGS (com fallback para `indices.json`), calcula o fator acumulado da data de cada comparável (coluna **Data** da tabela 5) até a data de referência e preenche a coluna **Fat** da tabela 7.2.
- O `qh` passa a ser `q × Fat × Fo × Fl × Fa × Fp × Fc × Ft`. Se **Fat** ficar vazio, vale o **fator global** (`fat_data`).
- O índice, a fonte, o período e os fatores por comparável entram na memória de cálculo; a conferência deixa de alertar sobre comparáveis com mais de 12 meses quando há fator aplicado.
- Depois clique em **Calcular tudo** para atualizar o valor final.

**CUB e SINAPI (seção 2.1 do painel):**

- **Buscar CUB (Sinduscon-MG)**: pega o CUB/m² mais recente publicado no site do Sinduscon-MG (projeto R-8 do padrão construtivo do avaliando: Baixo/Normal/Alto) e preenche CUB, mês/ano e fonte.
- **Buscar SINAPI (IBGE-MG)**: pega o custo médio m² do SINAPI para Minas Gerais (com desoneração; o valor sem desoneração aparece na mensagem) e preenche os mesmos campos.
- Os dois valores são editáveis; confira o documento oficial (link exibido ao lado do botão) e sobrescreva se adotar outro projeto-padrão.

**Como os dados são mantidos:**

- `indices.json` guarda as séries mensais do BCB (IPCA, IGP-M, INCC-DI, IGP-DI desde 2015), o CUB mais recente e o SINAPI/MG.
- O workflow `.github/workflows/atualizar-indices.yml` roda toda segunda-feira e faz commit do `indices.json` quando algo muda (o GitHub Pages republica sozinho).
- Para atualizar manualmente: `npm run atualizar:indices` (ou `node scripts/atualizar-indices.mjs`). Se uma fonte falhar, o script mantém os dados anteriores daquele bloco.
- Fontes: `api.bcb.gov.br` (SGS), `sinduscon-mg.org.br/cub` (PDF oficial) e `servicodados.ibge.gov.br` (SINAPI, tabelas 2296 e 6586).

## 5.2 Busca de modelos, pressupostos e gráficos

- **Buscar melhores modelos** (seção 7.4.4.4): testa todas as combinações de variáveis disponíveis (até o limite n/3) nos modelos linear, semilog e log-log, e lista as 12 melhores por R² ajustado, com p(t) máximo, p(F), amplitude e grau estimado. O botão **Usar** aplica o modelo escolhido (ajuste direto, sem seleção backward).
- **Pressupostos estatísticos (OLS)** ficam na tabela logo abaixo do botão:
  - normalidade dos resíduos: **Shapiro-Wilk** (Royston, mesma formulação do scipy) e **Jarque-Bera**;
  - homocedasticidade: **Breusch-Pagan** (Koenker) e **White** (termos quadráticos e cruzados, sem termos redundantes);
  - multicolinearidade: VIF e matriz de correlação (alerta para |r| > 0,80);
  - outliers: resíduo padronizado > 2σ; pontos influentes: Cook > 1 e leverage > 2p/n;
  - sinais esperados dos coeficientes (Idade −, Padrão +, Conservação −, Esquina +, Distância −).
  Os resultados entram na conferência (alertas), na memória de cálculo e na tabela impressa.
- **Gráficos automáticos (SVG)** na seção 7.5:
  - por fatores: barras dos qh por comparável (com linha da média) e boxplot da distribuição;
  - por regressão: observado × previsto (com reta de 45°) e resíduos padronizados por observação (±2σ).
- **Para subir de grau** (na conferência): mostra o grau atual, o próximo grau e exatamente o que falta (pontuação, itens obrigatórios, n mínimo, amplitude do IC, pré-requisitos 9.2.1.1).

## 5.3 Importar comparáveis (CSV / Excel) e exportar Word

- **Importar comparáveis (CSV)** e **Colar do Excel** (seção 5): aceitam CSV com `;` ou `,`, texto separado por tabulação e cabeçalhos reconhecidos (`end, fonte, tipo, data, at, ac, padrao, conserv, preco, vu`) ou colunas na ordem padrão. Datas `dd/mm/aaaa` ou `aaaa-mm-dd`; valores no formato brasileiro (`250.000,00`) são convertidos. As linhas são adicionadas à tabela 5 e o cálculo é atualizado.
- **Exportar Word (.doc)** (menu ⋯ Mais): gera um documento HTML compatível com Word, com os valores dos campos, tabelas, textos, fotos e gráficos convertidos para imagem (o arquivo abre no Word e pode ser salvo como .docx). O PDF continua sendo gerado pela impressão do navegador.

## 5.4 PWA e fotos com GPS

- O app registra `sw.js` e pode ser instalado no celular/desktop (Adicionar à tela inicial / Instalar app). O app shell fica em cache para abrir offline; `indices.json` usa rede primeiro e cache como reserva. APIs externas (BCB, IBGE, BrasilAPI) não são interceptadas.
- Ao adicionar fotos no laudo, o navegador solicita a localização e tenta gravar **data/hora e coordenadas GPS (com precisão em metros)** em cada foto; a legenda e esses dados aparecem no registro fotográfico e são salvos junto com o laudo. Sem permissão de localização, grava apenas a data/hora.

---

## 6. Link do cliente e envio online

1. **Link do cliente** gera uma URL com token, engenheiro, empresa, cidade e WhatsApp.
2. O cliente abre `cliente.html`, preenche, anexa fotos/documentos e aceita a LGPD. O campo **CEP** tem busca automática de endereço via BrasilAPI (`cep`, `end`, `bairro`, `cidade/UF`); o campo **CIB** é opcional e é importado para a seção 2 do laudo.
3. Clique em **Enviar online**. O cliente recebe um protocolo. Quando o painel está sendo servido pelo `server.js` local, o envio vai para o próprio servidor; no GitHub Pages, vai para o Supabase.
4. No painel, use **⋯ Mais → Solicitações online** para listar e importar.
5. O laudo é criado com os dados, fotos e documentos; os anexos podem ser baixados.
6. O consentimento LGPD fica registrado nas observações.

> O envio online usa o Supabase e funciona mesmo que o computador da engenheira esteja desligado.
> Sem internet, o cliente ainda pode baixar o `.json` e enviar por WhatsApp/e-mail.

### Privacidade

- O link é público, mas o token é aleatório.
- O cliente anônimo **não consegue listar nem ler** outras solicitações.
- Os dados ficam em região brasileira (São Paulo) e trafegam por HTTPS.
- Para LGPD, informe a finalidade, mantenha o consentimento e apague solicitações antigas.

---

## 7. Banco de comparáveis

- **Salvar comparáveis no banco:** guarda os comparáveis atuais (com os detalhes de regressão) no navegador e na nuvem.
- **Carregar comparáveis do banco:** traz os comparáveis para o laudo atual, sem duplicar.
- O banco é compartilhado entre laudos e sincroniza via tabela `comparaveis`.

---

## 8. Persistência, backup e sincronização

- **Local:** cada navegador guarda os laudos no `localStorage`.
- **Nuvem:** laudos e solicitações são gravados em partes de 700 KB no Supabase.
- **Sincronizar:** baixa laudos mais novos e envia os locais mais novos.
- **Salvar:** o botão **Salvar** envia o laudo para a nuvem (o autosave mantém apenas a cópia local, para não gastar dados).
- **Solicitações:** metadados em `solicitacoes_meta`; conteúdo em `solicitacao_partes`.
- **Backup:** **⋯ Mais → Backup de todos** baixa um JSON com todos os laudos locais.
- **Excluir laudo:** remove do navegador e da nuvem (com confirmação).

### Limites do plano gratuito do Supabase

- 500 MB de banco, 5 GB de tráfego e pausa do projeto após **7 dias sem uso**.
- Para uso profissional contínuo, considere o plano Pro e configure backup/alertas.
- Fotos e PDFs grandes consomem espaço; faça limpeza periódica de solicitações antigas.

---

## 9. Segurança

- Troque a senha do painel em **⋯ Mais → Alterar senha**.
- Ative 2FA na conta Supabase e no GitHub.
- Não compartilhe a chave `service_role`; ela não está no frontend.
- Use HTTPS (GitHub Pages e Supabase já fornecem).
- Faça backup regular (**Backup de todos**).
- O sistema é single-tenant: um login por escritório/empresa.
- Se uma senha foi compartilhada em conversa, troque-a.

---

## 10. Layout e uso

- **Tela de login** no estilo SeuManualPro: faixa teal com logo, formulário centralizado, campos sublinhados e botão verde-escuro.
- **Menu lateral** com **Laudos**, **Formulário**, **Solicitações** e **Usuários**; as seções do laudo ficam num submenu.
- **Laudos**: lista com busca, filtro, status, valor, abertura e exclusão.
- **Usuários**: cadastro da equipe (nome, e-mail, telefone, cargo e status) no Supabase.
- **Solicitações**: lista de pedidos online com importação e exclusão.
- **Identidade visual na paleta da logo**: preto onyx (#141416), dourado champanhe (#C6A15B) e off-white (#F7F5F0), com sidebar escura, detalhes dourados e a mesma paleta no formulário do cliente e no laudo impresso. A logo é um selo circular preto com anel dourado, tipografia branca e skyline dourado.
- **Logo** no sidebar, na tela de login, no timbre impresso e no formulário do cliente.
- Cards por seção, tabelas compactas, fórmulas em bloco técnico.
- Barra superior com ações principais; ações secundárias em **⋯ Mais**.
- Layout responsivo: em telas menores, o menu de módulos vira um seletor.
- Impressão A4: sem sidebar/topbar, com timbre, cabeçalho, tabelas, memória de cálculo e hash.
- **Gerar PDF:** escolha “Salvar como PDF”, A4 e “Elementos gráficos de plano de fundo”.

### Trocar a logo

Substitua `logo.png` por outra imagem **quadrada**, de preferência com fundo transparente e a marca centralizada. A imagem é usada automaticamente no sidebar, na tela de login, no timbre e no formulário do cliente.

### Hash de integridade

- **Gerar hash SHA-256** calcula o hash do conteúdo atual (sem o próprio campo).
- O hash é impresso no laudo e pode ser conferido contra o JSON.
- **Não é assinatura ICP-Brasil/PAdES.** Para assinatura legal, integre um provedor de certificado (ex.: Vidaas/ICP-Brasil) e PDF/A.

---

## 11. O que ainda depende de terceiros

- **PAdES/ICP-Brasil:** exige certificado e provedor; o sistema entrega hash e espaço para assinatura externa.
- **CUB, SINAPI e índices:** CUB (Sinduscon-MG), SINAPI/MG (IBGE) e IPCA/IGP-M/INCC-DI/IGP-DI (BCB) são buscados automaticamente pelo script/workflow; para outra praça ou outro projeto-padrão, informe manualmente ou ajuste `scripts/atualizar-indices.mjs`.
- **Sinter/CIB:** o Visualizador do Sinter (`cadastroimobiliario.economia.gov.br`) exige login gov.br (prata/ouro) e não oferece API pública de consulta; o sistema registra o CIB informado, valida o formato `AAAAAAA-D`, alerta na conferência quando ausente ou inválido e oferece o link de consulta. A partir de jan/2027 o CIB passa a ser obrigatório nas operações imobiliárias (LC 214/2025).
- **PDF determinístico:** hoje é gerado pela impressão do navegador. Para PDF/A com paginação fixa, usar uma biblioteca/serviço de PDF.
- **Multiusuário com perfis:** o módulo **Usuários** mantém o cadastro da equipe (nuvem ou servidor local); o acesso ao painel usa o login principal. Para contas individuais com papéis, criar usuários no Supabase Auth e políticas RLS por perfil.

---

## 12. Testes realizados

- Fatores: 5 comparáveis → média 2.013,33; s 29,82; IC 1.992,89–2.033,78; amplitude 2,0% → precisão III.
- Fatores: 12 comparáveis com fatores automáticos → valor final calculado e grau II.
- OLS: 12 comparáveis, seleção backward (área; idade/esquina removidas por p > 10%) → R² 0,9248; F 122,99; previsão R$ 405.216,78; IC 400.060,17–410.373,40; precisão III; fundamentação II.
- Regressão: 18 pontos, itens 2/4/5/6 em III e 9.2.1.1 completo → III; sem um pré-requisito → II.
- Extrapolação: 350 m² contra amostra 100–300 m², desvio 10% → item 4 grau II.
- Micronumerosidade: n = 5, ni = 2 → mínimo 3 → alerta.
- Chauvenet: [1000, 1010, 990, 1005, 1500] → 1500 excluído; n = 4; média 1.001,25.
- Ross-Heidecke: R$ 200.000, 30/60 anos, estado 2,5 → Kd 42,56%; depreciado R$ 114.887,50.
- Extenso: R$ 1.000.001,00 → “um milhão e um real”.
- Nuvem: cliente preenche → `Enviar online` → protocolo; painel lista e importa; campos conferidos.
- Nuvem: laudo com foto de 713 KB → 2 partes no Supabase; leitura/reconstrução exata.
- Sincronização: 2 laudos baixados, 0 reenviados após normalização de datas; exclusão remove metadados e partes.
- RLS: leitura anônima retorna vazio; escrita anônima é bloqueada (`401`).
- Login: tela no estilo SeuManualPro; senha errada mostra erro inline; senha correta entra; modo local persiste após recarregar.
- Módulos: Laudos (criar, listar, buscar, abrir e excluir), Usuários (CRUD no Supabase), Solicitações (listar, importar e excluir) e Formulário.
- Layout: menu lateral, faixa teal, cards, tabelas, modais e toasts; cliente com cabeçalho claro e formulário em cards.
- Responsivo: em telas menores, o menu de módulos vira um seletor e as ações secundárias ficam em “Mais”.
- Impressão: timbre com logo, números de seção, sem sidebar/topbar, A4.
- Fatores (revalidado): 5 comparáveis de terreno → qh 867,78 / 1.100,00 / 1.026,73 / 1.134,24 / 1.094,04; média 1.044,56; s 106,22; IC 80% 971,73–1.117,38; amplitude 13,9% → precisão III; valor final R$ 313.368,00. Conferido por cálculo independente.
- OLS (revalidado): 12 comparáveis sintéticos, modelo linear, n = 12, k = 3 → coeficientes 1.434,7116 + 3,9305·Área − 21,7534·Idade − 58,6616·Esquina; R² 0,9898; R² ajustado 0,9860; F 259,9354; DW 1,0501; previsão R$ 307.283,35; IC 80% R$ 297.684,50–316.882,20; amplitude 6,2% → precisão III. Conferido por cálculo independente.
- Ross-Heidecke: R$ 200.000, 30/60 anos, estado 2,5 → Kd 42,56%, depreciado R$ 114.887,50; Fc de comparáveis (10 anos/estado 2 e 40 anos/estado 4) → 0,8123 e 3,3933; Fp Normal/Alto 0,8000 e Normal/Baixo 1,2500.
- Chauvenet (revalidado): [1000, 1010, 990, 1005, 1500] → 1500 excluído; n = 4; média 1.001,25; s 8,54; amplitude 1,4% → III.
- Índices BCB: atualização por IPCA de comparáveis em nov/2025, jan/2026 e mai/2026 até dez/2026 → fatores 1,0482, 1,0413 e 1,0123 (último índice disponível nov/2026); qh e estatísticas recalculados; fator global 1,10 e fator por linha 1,00 aplicados corretamente.
- CUB/SINAPI: Sinduscon-MG nov/2026 R-8 normal R$ 2.575,15/m² (reedificação de 180 m² = R$ 463.527,00); SINAPI/MG nov/2026 com desoneração R$ 1.868,82/m² e sem desoneração R$ 1.967,43/m² (reedificação de 180 m² = R$ 336.387,60).
- Sinter/CIB: campo CIB no laudo e no formulário do cliente; normalização para maiúsculas; conferência alerta CIB ausente e formato inválido (`AAAAAAA-D`); importação da solicitação preenche o CIB.
- Busca de modelos (OLS): 12 modelos retornados no conjunto sintético; modelo semilog (Área, Idade, Esquina) com R² ajustado 0,9984; aplicação do 2º modelo (semilog Área, Idade) → R² ajustado 0,9890, previsão R$ 300.696,24, grau II.
- Pressupostos OLS conferidos contra scipy 1.18/numpy 2.5 no mesmo conjunto: Shapiro-Wilk W 0,9454 p 0,5715; Jarque-Bera 0,3411 p 0,8432; Breusch-Pagan LM 5,4023 p 0,1446; White LM 10,4229 gl 8 p 0,2366; resíduos padronizados e Cook idênticos.
- Gráficos: fatores geram 2 SVGs (barras dos qh e boxplot); regressão gera 2 SVGs (observado × previsto e resíduos); exportação Word converte os gráficos em PNG.
- Importação: colar do Excel (tabulação) e CSV com `;` + cabeçalho + número `250.000,00` → 5 comparáveis importados, média 1.044,56, valor R$ 313.368,00.
- Word: exportação gera `.doc` (~124 KB) sem inputs/templates/SVG remanescentes, com logo, gráficos, memória de cálculo e tabelas.
- PWA: service worker ativo, cache `laudo-avaliacao-v2` com index, app, cliente, config, logo, ícones, índices e manifest.
- Fotos com GPS: geolocalização simulada (-21,2531 / -45,0752 ±14 m) → metadados exibidos (“21/12/2026 18:27 · -21.253100, -45.075200 (±14 m)”) e persistidos no laudo salvo.
- Conferência “Para subir de grau”: grau II → III mostrou “9 de 10 pontos” e “Item 2 (n): n = 5 → precisa n ≥ 12”.
- API local (`server.js`): 33 verificações — health, login (senha certa/errada), laudos, solicitações, comparáveis, usuários (CRUD), bloqueio de `server.js`, `data/`, `.git`, `package.json` e 404.
- Modo local x nuvem: painel servido por `server.js` usa o servidor local (login por senha, laudos, solicitações, usuários); servidor estático (sem `/api/health`) cai para o login da nuvem; `cliente.html` local envia online para `/api/solicitacoes` e importa no painel; busca de CEP preenche endereço/bairro/cidade.

---

## 13. Referências normativas

- ABNT NBR 14653-1:2019 — procedimentos gerais.
- ABNT NBR 14653-2:2011 — imóveis urbanos.
- IBAPE/SP — Norma para avaliação de imóveis urbanos (2011).
- NBR 12721 / CUB — custos de construção.
- Sinter / CIB — Cadastro Imobiliário Brasileiro (Receita Federal; IN RFB nº 2.030/2021; LC nº 214/2025).
- CPC art. 473 — laudo judicial (quando aplicável).
- LGPD — Lei 13.709/2018.

---

## 14. Aviso

Ferramenta de apoio. O laudo deve ser elaborado, conferido e assinado por profissional habilitado (engenheiro civil/arquiteto com ART/RRT). Confirme sempre a edição vigente das normas e a responsabilidade técnica pelo resultado.

---

## 15. Plataforma de engenharia — Fase 0

O sistema deixou de ser apenas um laudo e passou a ser uma **plataforma modular** (single-tenant da Kathleen hoje, com `empresa`/`tenant` e marca configurável para virar produto depois).

### Módulos no menu
- **Dashboard**: totais de laudos (rascunhos/finalizados), valor avaliado, obras ativas, cadastros, atalhos para os módulos, últimos laudos e obras recentes.
- **Laudos** e **Formulário**: o módulo de laudo existente (NBR 14653) continua igual.
- **Obras**: cadastro da obra (cliente, imóvel, tipo, status, valor contratado, datas, responsável, ART/RRT, endereço, observações). Próxima etapa: cronograma físico-financeiro, diário de obra (RDO offline com fotos GPS), medições e relatórios.
- **Clientes**: CRUD de pessoas físicas/jurídicas (documento, contato, endereço, CEP automático).
- **Imóveis**: CRUD com tipo, cliente vinculado, endereço (CEP automático), CIB (validação `AAAAAAA-D`), matrícula, áreas, coordenadas.
- **Documentos**: registro de matrículas, IPTU, CIB, ART/RRT, contratos, projetos, certidões e escrituras vinculados a cliente/imóvel/obra.
- **Solicitações** e **Usuários**: módulos de nuvem já existentes.
- **Configurações**: marca do escritório (nome, subtítulo, logo, cores — aplicada no painel/login), status da conexão, exportar/importar backup dos cadastros da plataforma.

### Onde os dados ficam
- **Cache local** (localStorage `plat_*`) sempre atualizado — funciona offline e no modo “sem sincronizar”.
- **Servidor local** (`server.js`): arquivos `data/clientes.json`, `imoveis.json`, `obras.json`, `documentos.json` via `/api/clientes`, `/api/imoveis`, `/api/obras`, `/api/documentos`.
- **Supabase (nuvem)**: as mesmas rotas usam as tabelas `clientes`, `imoveis`, `obras`, `documentos`. Para criá-las, abra **Supabase → SQL Editor** e execute o conteúdo de `supabase/plataforma.sql` (cria tabelas, RLS para autenticados, grants e índices). Sem as tabelas, o modo nuvem continua funcionando com cache local e avisa “Sem sincronização”.
- Cada registro leva `empresa: 'kathleen'` (tenant definido em `config.js`).

### Marca (white-label)
`config.js` ganhou `tenant` e `marca` (`nome`, `subtitulo`, `logo`, `corPrimaria`, `corDestaque`, `corFundo`). Em **Configurações** é possível sobrescrever a marca neste navegador (salva em `plat_config_v1`) e restaurar o padrão. O nome/subtítulo/logo do sidebar e da tela de login já usam essa configuração.

### Testes da Fase 0
- API local: 24 verificações (GET/PUT/DELETE de clientes, imóveis, obras e documentos, com e sem chave, e campo `empresa`) — todas passaram.
- UI: cadastro de cliente, imóvel (vinculado ao cliente, CIB normalizado `QWE1234-5`, áreas), obra (cliente/imóvel vinculados, valor R$ 350.000, datas), documento; edição de obra; exclusão de documento; dashboard atualizado (1 obra ativa, 1 cliente, 1 imóvel).
- Configurações: alteração do subtítulo da marca refletiu no sidebar e “Restaurar padrão” reverteu; exportação/importação de backup disponíveis.
- Módulo de laudo existente segue acessível (Laudos, Formulário) sem regressões.
- Supabase (nuvem): `supabase/plataforma.sql` aplicado no projeto `laudo-avaliacao`; login autenticado OK; CRUD nas 4 tabelas OK (201/200/204); leitura anônima bloqueada (401).
- Supabase (Fase 1): `supabase/obras.sql` aplicado; CRUD autenticado OK em `obras_etapas`, `obras_rdo` e `obras_medicoes` (201/200/204); anon bloqueado (401).

---

## 16. Módulo Obras — Fase 1 (MVP)

Dentro de **Obras**, o botão **Abrir** entra no acompanhamento da obra com quatro abas:

- **Cronograma**: etapas com nome, peso (%), valor (R$), datas previstas, % previsto (linear pelo período) e % executado; situação (Pendente / Em andamento / Atrasada / Concluída); totais de peso; **curva S** (previsto tracejado dourado × realizado preto, com pontos nas medições).
- **Diário de obra (RDO)**: registros com data, clima, equipe, equipamentos, atividades, ocorrências e **fotos com data/hora e GPS** (reduzidas e salvas no registro). Funciona offline (cache local) e sincroniza depois.
- **Medições**: cada medição informa o % acumulado por etapa; o sistema calcula o valor medido na medição, o acumulado e o saldo, atualiza o % executado das etapas e gera o **Boletim de Medição** (impressão/PDF). Excluir uma medição recalcula as etapas pela medição anterior.
- **Relatórios**: **Imprimir/PDF** (relatório de acompanhamento com resumo, cronograma, curva S, medições e RDOs com fotos), **Exportar Word (.doc)** (gráfico convertido para PNG) e **Portal do cliente (.html)** — arquivo HTML independente, com a marca do escritório, andamento, cronograma, curva S, medições e fotos, para enviar ao cliente sem precisar de servidor.

As entidades novas usam os endpoints `/api/etapas`, `/api/rdo` e `/api/medicoes` (arquivos `data/etapas.json`, `data/rdo.json`, `data/medicoes.json` no modo local; tabelas `obras_etapas`, `obras_rdo`, `obras_medicoes` no Supabase).

### Testes da Fase 1
- Obra de teste R$ 300.000 com 3 etapas (Fundação 30% / R$ 90.000; Estrutura 40% / R$ 120.000; Acabamento 30% / R$ 90.000): peso total 100%, curva S gerada.
- RDO com foto e GPS simulado (−21,2531 / −45,0752 ±12 m): foto e metadados exibidos e salvos.
- Medição 1 (Fundação 100%, Estrutura 25%): 40,0% físico, R$ 120.000,00 medido, saldo R$ 180.000,00. Medição 2 (Estrutura 60%, Acabamento 10%): 57,0% físico, R$ 51.000,00 na medição, acumulado R$ 171.000,00, saldo R$ 129.000,00. Boletim de Medição nº 1 conferido.
- Relatórios: impressão preenche o relatório completo; Word (.doc) com título, curva S em PNG e RDOs; portal do cliente (.html) autocontido com logo, curva S, fotos e medições.

---

## 17. Módulo CEF — acompanhamento de obras da Caixa

Baseado no modelo de referência da CAIXA para financiamento de construção: **PCI (Proposta de Construção Individual)** + **PLS (Planilha de Levantamento de Serviços)**. A aba **CEF (Caixa)** fica dentro do acompanhamento de cada obra (Obras → Abrir → CEF) e tem quatro blocos:

- **1. Proposta (PCI)**: modalidade (construção individual / reforma e melhoria / conclusão-ampliação), executor (profissional autônomo — BDI até 6% — ou construtora — BDI até 18%), proponente (nome, CPF, e-mail, telefone), responsáveis técnicos de projeto e execução (nome, CREA/CAU, ART/RRT), construtora, matrícula, coordenadas, áreas, valor do terreno, referência de custo (SINAPI/CUB/ABNT NBR 12721/PINI/mercado), memorial descritivo e serviços adicionais. Emissão da **PCI em PDF (impressão), Word (.doc) e Excel (.xls)**.
- **2. Custos e incidências**: os **20 serviços fixos** da PCI (barracão/projetos, infraestrutura, supraestrutura, paredes, esquadrias, vidros, coberturas, impermeabilizações, revestimentos internos, forros, revestimentos externos, pinturas, pisos, acabamentos, instalações elétricas, hidráulicas, esgoto/pluviais, louças e metais, complementos, outros), com cálculo automático da **incidência (%)** de cada serviço, comparação com as **faixas mínima/máxima de referência** (modelo 2025), alerta de BDI acima do limite, campo de **justificativa técnica** para itens fora da faixa e botão para **sugerir custos pelas etapas do cronograma da obra**.
- **3. Cronograma físico-financeiro CEF**: parcelas com mês (AAAA-MM), descrição e percentual, com valor calculado sobre o total com BDI; conferência automática das regras da CAIXA (**soma 100%**, **cada parcela ≤ 15%**, **última parcela ≥ 5%**); botão **Gerar sugestão pelo cronograma da obra** (distribui a evolução física mensal das etapas, quebra em parcelas iguais de até 15%, elimina sobras mínimas e garante a última parcela ≥ 5%).
- **4. PLS**: uma PLS por parcela/vistoria, com número, data, percentual **acumulado** por serviço (o % anterior é preenchido automaticamente pela PLS anterior), ocorrências e **relatório fotográfico** com as fotos dos RDOs do período. Calcula físico CEF, valor medido, acumulado e saldo. Emissão de cada **PLS em PDF (impressão), Word (.doc) e Excel (.xls)**.

As entidades usam o endpoint `/api/cef` (`data/cef.json` no modo local; tabela `obras_cef` no Supabase — aplicar `supabase/cef.sql`). Excluir uma obra remove também o registro CEF vinculado.

### Testes do módulo CEF
- Obra de teste R$ 300.000 (Fundação 30% / R$ 90.000; Estrutura 40% / R$ 120.000; Acabamento 30% / R$ 90.000), BDI 6% → total com BDI R$ 318.000,00.
- Sugestão de custos pelas etapas: grupos 2, 3 e 14 com R$ 90.000 / R$ 120.000 / R$ 90.000; 3 serviços fora da faixa sinalizados e justificativa salva.
- Sugestão de cronograma: 10 parcelas entre 12/2026 e 06/2027, soma 100,00%, todas ≤ 15% e última 7,52% (≥ 5%).
- PLS nº 1 (fundação 100%, estrutura 100%, acabamentos 50%): físico CEF 85,0%, medido R$ 270.300,00, saldo R$ 47.700,00. PLS nº 2 (acabamentos 100%): medido R$ 47.700,00, acumulado R$ 318.000,00, saldo R$ 0,00, físico 100%.
- Emissões: PCI e PLS em PDF (impressão), Word (.doc) e Excel (.xls) gerados; registro sincronizado em `/api/cef`.

---

## 18. Módulo Obras — Fase 2: Orçamento e Financeiro

Novas abas dentro do acompanhamento de cada obra: **Orçamento** e **Financeiro**.

### Orçamento
- **Planilha orçamentária**: itens com descrição, código/referência (SINAPI, composição), categoria (20 grupos alinhados aos serviços da PCI/CEF), unidade, quantidade, preço unitário, total e % do custo; **BDI (%)** editável (salvo na obra) com total com BDI; comparação com o contrato atualizado (aditivos aprovados).
- **Curva ABC**: itens ordenados por valor, % individual e acumulado, classes **A** (até 80% do custo), **B** (até 95%) e **C** (demais), com totais por classe.
- **Resumos**: por categoria e por etapa do cronograma (itens vinculados × valor da etapa, com situação sincronizado/diferente).
- **Importação**: modal para colar do Excel (tabulação) ou carregar CSV, com cabeçalho reconhecido por sinônimos (Descrição, Categoria, Etapa, Código, Unidade, Quantidade, Preço unitário, Total) ou ordem padrão `Descrição; Unidade; Quantidade; Preço unitário; Categoria; Etapa; Código`; números no formato brasileiro; prévia de itens reconhecidos e total antes de importar.
- **Referências CUB / SINAPI**: lê `indices.json` (CUB Sinduscon-MG e SINAPI/IBGE do mês), mostra o valor por m² e o total para a área construída do imóvel, com botão “Adicionar como item” preenchendo o cadastro.
- **Integração com o cronograma**: “Gerar pelas etapas do cronograma” cria itens para etapas ainda sem itens vinculados; “Sincronizar valores das etapas” recalcula valor e peso (%) das etapas a partir dos itens vinculados (etapas sem itens mantêm o valor); “Criar etapas pelas categorias” gera o cronograma inicial a partir das categorias do orçamento (quando a obra ainda não tem etapas) e vincula os itens.
- **Integração com a CEF**: na aba CEF (Caixa), o botão **“Sugerir custos pelo orçamento”** agrupa os itens do orçamento pelos 20 grupos da PCI.
- **Emissão**: PDF (impressão), Word (.doc) e Excel (.xls) com resumo, planilha, curva ABC e resumos por categoria/etapa.

### Financeiro
- **Aditivos e reajustes**: número, tipo (aditivo de valor, de prazo, misto, reajuste, supressão), data, valor (negativo para supressão), dias de prorrogação e status (aprovado, em análise, reprovado). Somente os **aprovados** alteram o contrato atualizado e o prazo; o topo da obra mostra o valor contratado atualizado e o novo prazo.
- **Lançamentos financeiros**: despesas e receitas com data, categoria (material, mão de obra, equipamento, serviços terceirizados, taxas, administração, outros / recebimento de medição, adiantamento, outros), descrição, valor, status (**pago/recebido**, **a pagar/a receber**, **pedido (compra)** ou **cancelado**), forma de pagamento, fornecedor/cliente, documento (NF/recibo/pedido) e vínculo opcional à etapa do cronograma; filtro por despesas/receitas.
- **Resumo**: contrato atualizado, recebido, a receber, despesas pagas, a pagar, pedidos/compras em aberto, saldo em caixa (recebido − pago) e resultado previsto; **orçamento × realizado** (com BDI) com % consumido, saldo orçamentário e comparação por etapa; **medições × recebimentos**; **despesas por categoria**.
- **Prestação de contas**: PDF (impressão), Word (.doc) e Excel (.xls) com identificação, resumo financeiro, aditivos, despesas por categoria e lançamentos.
- **Relatório de acompanhamento**: as seções 6 (Orçamento) e 7 (Financeiro) são incluídas automaticamente no relatório da obra (PDF e Word) quando houver orçamento/aditivos/lançamentos.

As entidades usam os endpoints `/api/orcamento`, `/api/aditivos` e `/api/lancamentos` (`data/orcamento.json`, `data/aditivos.json`, `data/lancamentos.json` no modo local; tabelas `obras_orcamento`, `obras_aditivos` e `obras_lancamentos` no Supabase — aplicar `supabase/orcamento.sql`). Excluir uma obra remove também esses registros.

### Testes da Fase 2
- Obra de teste R$ 400.000 (etapas Fundação 20% / R$ 80.000, Estrutura 35% / R$ 140.000, Alvenaria 15% / R$ 60.000, Acabamento 30% / R$ 120.000).
- Importação de planilha com 7 itens (Fundação, Estrutura, Alvenaria, Revestimento interno, Pintura, Pisos, Instalações elétricas): custo direto R$ 107.840,00; BDI 12% → total R$ 120.780,80; curva ABC A=5 itens (81,2%), B=2, C=0.
- Sincronização do cronograma: Fundação R$ 10.200,00 (6,0%), Estrutura R$ 23.400,00 (13,8%), Alvenaria R$ 15.950,00 (9,4%), Acabamento mantido R$ 120.000,00 (70,8%) — pesos somam 100%.
- CEF: “Sugerir custos pelo orçamento” → grupos 2, 3, 4, 9, 12, 13 e 15 com R$ 10.200 / 23.400 / 15.950 / 15.960 / 10.080 / 14.250 / 18.000 (total R$ 107.840,00).
- Aditivos: valor +R$ 25.000 e prazo +30 dias aprovados (reajuste de R$ 9.000 em análise ignorado) → contrato R$ 425.000,00 e prazo 30/10/2027.
- Lançamentos: recebido R$ 80.000, a receber R$ 60.000; despesas pagas R$ 32.000, a pagar R$ 18.000, pedidos R$ 22.000 (cancelada ignorada); saldo em caixa R$ 48.000, resultado previsto R$ 68.000; consumido do orçamento 59,6%; despesas por categoria Material 75% / Mão de obra 25%.
- Importação sem cabeçalho (2 itens, R$ 4.700,00) e criação de etapas pelas categorias (Pintura 63,8% / Esquadrias 36,2%) conferidas; “Gerar pelas etapas” criou o item Acabamento vinculado à etapa.
- Emissões: orçamento, prestação de contas e relatório de acompanhamento em PDF (impressão), Word e Excel gerados; filtros de lançamentos (2 receitas / 5 despesas) conferidos.
- Supabase: `supabase/orcamento.sql` aplicado; CRUD autenticado OK em `obras_orcamento`, `obras_aditivos` e `obras_lancamentos` (201/200/204); anon bloqueado (401).

---

## 19. Módulos complementares (Vistorias, Financeiro, Métodos avançados e evoluções de Obras)

### 19.1 Vistorias e Inspeções (`modules/vistorias.js`)
- Menu **Vistorias**: lista com busca e cadastro (tipo, data, cliente, imóvel, obra, endereço, responsável, parecer).
- **Checklist de inspeção** com 18 itens padrão em 7 grupos (estrutura, cobertura, instalações hidrossanitárias, elétricas, esquadrias/vedações, acabamentos, áreas externas), situação **OK / Atenção / Problema / N/A** e observação; permite adicionar/remover itens e “Marcar todos como OK”.
- **Patologias** com local, severidade (baixa/média/alta/crítica), descrição e recomendação.
- **Fotos** reduzidas com legenda, data/hora e GPS; conformidade calculada (OK ÷ itens avaliados).
- **Relatório de vistoria** em PDF (impressão), Word (.doc) e Excel (.xls), com identificação, objetivo/escopo, checklist, patologias, fotos, parecer e assinaturas.
- Entidade `vistorias` (`/api/vistorias`; tabela `vistorias` — `supabase/vistorias.sql`).

### 19.2 Documentos e ART/RRT + Financeiro do escritório (`modules/escritorio.js`)
- **Documentos**: novos tipos (ART/RRT, proposta, nota fiscal etc.), campo **validade**, coluna de validade com badges “Vencido”/“Vence em X d” e aviso no topo com a contagem de vencidos e a vencer em até 30 dias.
- **Financeiro** (menu próprio): lançamentos de honorários, propostas, contratos, notas fiscais e outros, vinculados a cliente e obra, com valor, emissão, vencimento, status (pendente/recebido/vencido calculado/cancelado), forma de pagamento e data de pagamento.
- Totais de **emitido, recebido, a receber e vencido**; ação **Receber** (baixa do título); filtro por status e busca.
- **Recibo de honorários** (PDF/impressão, com valor por extenso) e **relação financeira** em PDF e Excel.
- Entidade `honorarios` (`/api/honorarios`; tabela `honorarios` — `supabase/escritorio.sql`, que também adiciona `validade` em `documentos`).

### 19.3 Laudos — métodos avançados e pareceres (`modules/metodos.js`)
Acessível pelo menu **Avaliações** e pelo painel “Métodos avançados e pareceres” na tela **Laudos**.
- **Método evolutivo**: Vt = área do terreno × valor unitário × fator de localização; Cb = área construída × custo unitário de reedição (botão “Usar CUB/SINAPI” lê o `indices.json`: CUB R-8/R-1/baixo e SINAPI com/sem desoneração); depreciação de Ross-Heideck (idade/vida útil/estado de conservação); V = (Vt + Cb × Kd) × fator de comercialização; graus de fundamentação e precisão; resultado e memória de cálculo.
- **Avaliação rural (NBR 14653-3)**: terras nuas (área em ha × valor unitário R$/ha × fatores de localização/acesso, aptidão e topografia) + benfeitorias, máquinas/implementos e lavouras/pastagens; fator de comercialização; valor total e valor por hectare; graus NBR 14653-3.
- **PTAM**: identificação e finalidade, pesquisa de mercado com comparáveis (descrição, área, valor total, R$/m² automático, fonte, data), média/min/máximo unitários, valor estimado, faixa de valores e valor adotado editável; considerações e conclusão.
- Documentos salvos (entidade `pareceres`), reabertos para edição e emitidos em **PDF, Word (.doc) e Excel (.xls)**.
- Endpoint `/api/pareceres`; tabela `pareceres` (`supabase/pareceres.sql`).

### 19.4 Evoluções de Obras
- **Catálogo de composições** (`/api/catalogo`; tabela `obras_catalogo` — `supabase/catalogo.sql`): painel dentro de **Orçamento → Catálogo de composições** com busca, cadastro (código, descrição, categoria CEF, fonte SINAPI/Própria/CUB/SBC, unidade, preço), importação CSV/Excel e ação **“Usar no orçamento”** (abre o item já preenchido).
- **Medição → financeiro**: ao registrar uma medição com valor medido > 0, o sistema cria automaticamente uma **receita a receber** “Recebimento da medição nº X” no Financeiro da obra (categoria Recebimento de medição, origem “medição”); excluir a medição remove a receita vinculada se ainda não estiver paga. Colunas `origem` e `medicao_id` adicionadas em `obras_lancamentos`.
- **Pendências ainda não implementadas** (opcionais do roadmap): portal do cliente online com link público e multiempresa/SaaS.

### Testes dos módulos complementares
- **Vistorias**: 18 itens padrão; “Marcar todos OK” + 1 item alterado para Problema → conformidade 94,4% (17 OK · 1 problema); patologia “Infiltração no forro” (severidade Alta) salva; relatório PDF com checklist, patologia e parecer “Aprovado com ressalvas”; Word/Excel gerados; lista exibiu 94,4% e parecer.
- **Documentos**: aviso “1 documento(s) vencido(s) e 1 vencendo em até 30 dias” e badges conferidos.
- **Financeiro**: honorários R$ 5.000 (vencido) + proposta R$ 3.000 (recebida) → emitido R$ 8.000, recebido R$ 3.000, a receber R$ 5.000, vencido R$ 5.000; após “Receber” → recebido R$ 8.000 (100%), a receber e vencido R$ 0; recibo de R$ 3.000,00 com extenso “( três mil reais )” e relação financeira conferidos; Excel gerado.
- **Método evolutivo**: terreno 250 m² × R$ 350 = R$ 87.500; benfeitorias 150 m² × R$ 2.575,15 = R$ 386.272,50; idade 10/50 anos e estado 2 → Kd 14,2% → R$ 54.918,68; total R$ 142.418,68. Modal CUB/SINAPI com 5 referências (CUB R-8 R$ 2.575,15/m²).
- **Rural**: 50 ha × R$ 20.000/ha = R$ 1.000.000 + benfeitorias R$ 50.000 = R$ 1.050.000,00 (R$ 17.500,00/ha em 60 ha); relatório com NBR 14653-3.
- **PTAM**: comparáveis 120 m²/R$ 240.000 (R$ 2.000/m²) e 180 m²/R$ 378.000 (R$ 2.100/m²) → média R$ 2.050/m², estimado R$ 307.500,00, faixa R$ 300.000–315.000; valor adotado R$ 307.500,00; relatório e Word/Excel gerados.
- **Obras**: medição com Fundação 100% (R$ 100.000,00) criou receita a receber de R$ 100.000,00 (“gerado pela medição”); exclusão da medição removeu a receita pendente; catálogo com composição SINAPI R$ 85,00/m → item de orçamento 100 m = R$ 8.500,00; importação de 2 composições por CSV conferida (3 no total).
- **Supabase**: `vistorias`, `honorarios`, `pareceres`, `obras_catalogo` e novas colunas aplicadas; CRUD autenticado 201/200/204 e anon 401 conferidos.

---

## 20. Lote 2 — Vistorias NBR 16747, Propostas → Contrato, Portal Online, Tarefas/Gantt e Fotos com Carimbo

### 20.1 Vistorias — NBR 16747
- **Modelos de checklist** na criação: Vistoria de imóvel (18 itens), Inspeção predial NBR 16747 (20 itens, incluindo documentação/manutenção e sistemas) e Fiscalização de obra (16 itens). Ao escolher o modelo predial, tipo e norma são ajustados automaticamente.
- **Dados da inspeção**: norma/finalidade, nível de inspeção (1/2/3), anamnese, documentação solicitada × disponibilizada e avaliação da manutenção e uso (NBR 5674).
- **Patologias/irregularidades**: classificação **Anomalia/Falha**, origem (**endógena, exógena, natural, funcional, uso/operação/manutenção**), severidade, **matriz GUT** (G×U×T, 1–125, com cálculo ao vivo), **patamar de prioridade 1/2/3** e recomendação. Botão “Patologia” em cada item do checklist abre o registro já preenchido e vinculado ao item.
- **Fotos**: legenda, data/hora e GPS **gravados na própria imagem** (carimbo) e **vínculo a um item do checklist** (contador de fotos no item e no relatório).
- **Pendências**: painel de tarefas da vistoria (punch list) e botão “→ Tarefa” em cada patologia (prioridade derivada da severidade; a tarefa aparece também na aba Tarefas da obra quando houver obra vinculada).
- **Relatório**: identificação, objetivo/escopo, anamnese/documentação, checklist, patologias com classificação/origem/GUT/prioridade, **lista de prioridades**, avaliação da manutenção, fotos (com item), parecer e assinaturas — PDF, Word e Excel. Botão **Compartilhar link** gera página pública.

### 20.2 Propostas comerciais → contrato/obra → recebíveis
- No **Financeiro**, novas abas: **Lançamentos** | **Propostas e contratos** | **Catálogo de serviços**.
- **Catálogo de serviços**: CRUD (nome, categoria, unidade, preço unitário, descrição).
- **Proposta**: identificação (título, número, cliente, obra, data, validade, status), escopo, itens (manuais ou adicionados do catálogo, com quantidade, preço unitário e total automático), **parcelas** (manuais ou “Gerar parcelas iguais” com nº de parcelas e 1º vencimento mensal), alerta de divergência entre soma das parcelas e total; PDF/Word com proposta ou contrato.
- **Aprovar e converter**: marca a proposta como aprovada/convertida, cria a obra (quando não houver obra vinculada, com o valor total) e gera **um lançamento a receber no Financeiro por parcela** (honorários, status pendente, vencimento da parcela, vínculo `proposta_id`). Botão “Ver lançamentos”.

### 20.3 Portal do cliente online
- Botão **Compartilhar link / Publicar portal online** em: Obras → Relatórios (portal de acompanhamento com resumo, cronograma, curva S, medições e diário com fotos), Vistorias (relatório) e Avaliações (evolutivo/rural/PTAM).
- O conteúdo é publicado por token em `portal_links` (servidor local em `data/portal.json`; Supabase via RPC pública `obter_portal`), e aberto em `portal.html?t=<token>` sem login, responsivo e com botão Imprimir/PDF. Ao republicar o mesmo registro no mesmo navegador, o token é reaproveitado (o link exibido continua o mesmo e o conteúdo é atualizado).

### 20.4 Gantt e tarefas/punch list
- **Gantt do cronograma** na aba Cronograma: barras por etapa (início–fim), preenchimento pelo % executado, linha de hoje e destaque em vermelho para etapas atrasadas.
- **Aba Tarefas** na obra e painel de pendências na vistoria: título, descrição, responsável, prazo, prioridade (baixa/média/alta) e status (pendente/em andamento/concluída), com atraso calculado, concluir/reabrir em um clique e resumo (abertas, atrasadas, concluídas).

### 20.5 Fotos com carimbo
- No RDO (Obras) e nas Vistorias, as fotos são reduzidas e recebem **carimbo na própria imagem** com legenda, data/hora e coordenadas GPS (± precisão), além dos metadados no registro.

### Testes do Lote 2
- **Vistorias NBR 16747**: modelo predial criou 20 itens; 19 OK + 1 Problema → conformidade 95,0%; patologia via item (Anomalia/Exógena/Prioridade 1, G 5 × U 4 × T 3 → GUT 60) salva; foto com carimbo (JPEG com GPS −21,253100 / −45,075200 ±12 m) vinculada ao item “Telhado, calhas, rufos e condutores” (contador 1 foto no item); tarefa gerada a partir da patologia (prioridade Alta); relatório com NBR 16747, patologia, GUT 60 e Lista de prioridades; link público abriu o relatório no portal.
- **Portal obra**: link público exibiu “Construção Casa Ana”, resumo, cronograma, curva S e RDO “Concretagem da fundação” com a foto carimbada; endpoint `/api/portal-publico` OK.
- **Propostas**: catálogo com 2 serviços; proposta com Laudo R$ 2.500 + Vistoria R$ 800 = R$ 3.300; 3 parcelas iguais de R$ 1.100 (10/01, 10/02, 10/03/2027); PDF conferido; conversão criou a obra “Avaliação e vistoria — Casa Centro” (R$ 3.300,00) e 3 lançamentos “origem: proposta” no Financeiro (emitido R$ 3.300, a receber R$ 3.300).
- **Tarefas/Gantt**: Gantt com barras e linha de hoje; tarefa “Comprar esquadrias” (Alta, 30/12/2026) concluída (abertas 0, concluídas 1).
- **RDO com carimbo**: foto reduzida com legenda, data/hora e GPS gravados (JPEG 6.915 caracteres) e legenda exibida no RDO.
- **Supabase**: `obras_tarefas`, `propostas`, `escritorio_servicos`, `portal_links` e colunas `vistorias.norma/nivel/anamnese/documentos/manutencao` e `honorarios.proposta_id` aplicadas; CRUD autenticado 201/200/204, anon 401 e RPC pública `obter_portal` retornando o conteúdo do token.

---

## 21. Lote 3 — Qualidade, Compras/Estoque/NF-e, SINAPI, Comparáveis/Polos e Assinatura/Assistente/PWA

### 21.1 Qualidade — FVS/FVM e não conformidades (Obras → aba Qualidade)
- **FVS** (Ficha de Verificação de Serviço) e **FVM** (Ficha de Verificação de Material) com modelos de itens por serviço (serviços preliminares, fundação, estrutura, alvenaria, cobertura, impermeabilização, instalações, esquadrias, acabamentos, geral) e de material.
- Itens com situação **Conforme / Não conforme / N/A** e observação; itens “Não conforme” **geram automaticamente uma não conformidade (NC)** vinculada à ficha.
- **Não conformidades** com descrição, local, responsável, prazo, status (Aberta / Em tratamento / Resolvida, com atraso calculado) e ação corretiva; ações Resolver/Reabrir.
- Impressão da ficha FVS/FVM (PDF).

### 21.2 Plano de manutenção (NBR 5674) — painel na Vistoria
- Atividades por sistema (estrutura, coberturas, instalações, elevadores, incêndio etc.) com periodicidade (semanal a bienal), responsável, última e próxima execução.
- A próxima execução é calculada pela periodicidade; **Executar** registra a data de hoje e recalcula a próxima; status Programada / Vence em X dias / Atrasada. Incluído no relatório da vistoria.

### 21.3 Compras, cotações, estoque e NF-e XML (Obras → aba Compras)
- **Compras** com cotações de fornecedores (preço unitário, prazo, observação) e **mapa comparativo** (total por fornecedor, melhor preço destacado, escolher fornecedor, aprovar).
- **Registrar recebimento**: gera **despesa a pagar** no Financeiro da obra (origem compra) e dá **entrada automática no estoque** (quando controlado).
- **Estoque** por obra: quantidade, mínimo, local, status OK/Abaixo do mínimo, movimentações de entrada/saída com motivo.
- **Importação de NF-e (XML)**: lê emitente, número, data, valor total, chave e itens (descrição, unidade, quantidade, valor); cria a compra como **Recebida**, lança a despesa a pagar (origem NF-e, documento NF-e nº) e dá entrada dos itens no estoque.

### 21.4 Importação SINAPI e catálogo com insumos (Obras → Orçamento)
- **Importação de planilha SINAPI** no formato `Código; Quantidade` (opcionalmente Unidade e Preço): os itens são resolvidos pelo **catálogo de composições** (descrição, unidade, categoria CEF e preço); códigos não encontrados são listados na prévia para cadastro.
- **Catálogo com insumos**: cada composição pode ter insumos (`código;descrição;unidade;coeficiente;preço` por linha), com custo dos insumos exibido no catálogo.

### 21.5 Banco de comparáveis, coletor de anúncios e polos (menu Comparáveis)
- **Coletor de anúncios**: cole o link e o texto/HTML do anúncio; o sistema extrai preço, áreas (construída/terreno), quartos, vagas, bairro, cidade/UF, tipo de imóvel, padrão, conservação, contato e a fonte pelo domínio — campos revisáveis antes de salvar.
- **Banco de comparáveis** compartilhado com o laudo (`comparaveis_v1` + `/api/comparaveis`), com busca, edição, exclusão e **Exportar CSV** no formato aceito pela importação do laudo.
- **Polos valorizantes/desvalorizantes/referência** (latitude, longitude, raio de influência) e **mapa esquemático em SVG** plotando comparáveis e polos.

### 21.6 Assinatura eletrônica no portal, assistente de patologias e PWA
- **Portal (`portal.html`)**: seção de **assinaturas eletrônicas simples** (nome, CPF, assinatura de próprio punho opcional no canvas) com registro de data/hora e **código de verificação SHA-256**; lista de signatários exibida no portal e no PDF impresso. No Supabase usa a RPC `assinar_portal`; no servidor local, `/api/portal-assinar`.
- **Assistente local de patologias** (Vistorias): botão “Sugerir texto técnico” analisa palavras-chave (fissura/trinca, infiltração/mofo, descolamento, corrosão, piso, cobertura, esquadrias, elétrica, hidráulica, estrutural) e preenche descrição técnica, causa provável, recomendação, classificação, origem, prioridade e severidade — revisão do profissional antes de salvar.
- **PWA**: atalhos no manifesto (Vistorias, Obras, Financeiro, Comparáveis) e service worker **v12**.
- **Não implementado neste lote** (permanece como evolução futura): aplicativo mobile nativo (a PWA cobre uso em celular/offline) e multiempresa/SaaS com RLS por empresa e autoatendimento.

### Testes do Lote 3
- **Qualidade**: FVS Estrutura com 1 Conforme e 1 Não conforme → 50% conforme, 1 pendência; NC gerada automaticamente (“Armaduras conforme projeto e espaçadores — Cobrimento insuficiente na face inferior”) e marcada como Resolvida.
- **Compras/estoque**: compra de 100 sacos de cimento com 3 fornecedores (R$ 32,00 / R$ 30,50 / R$ 31,20) → melhor preço Fornecedor B (R$ 3.050,00) destacado; aprovada e recebida → despesa de R$ 3.050,00 “A pagar” no Financeiro e estoque com 100 sacos; saída de 20 → 80 sacos.
- **NF-e XML**: NF-e nº 123 — Cimento Norte Ltda (2 itens, R$ 2.200,00) importada como Recebida; despesa de R$ 2.200,00 “A pagar”; estoque Cimento CP-II 130 sacos (80 + 50) e Areia média 5 m³; total a pagar no Financeiro R$ 5.250,00.
- **SINAPI/catálogo**: importação `Código;Quantidade` (93364×120, 94500×220, 99999×10, PR-100×50) reconheceu 3 itens (R$ 19.105,00) e listou o código 99999 como não encontrado; composição PR-100 com 2 insumos (custo R$ 54,00) exibida e editável.
- **Comparáveis**: anúncio colado (Casa, Jardim América, Três Pontas/MG, 3 quartos, 2 vagas, 120 m² construída, 250 m² terreno, R$ 450.000) extraiu todos os campos (R$/m² R$ 1.800,00) e salvou no banco; polo “Shopping Centro” (valorizante, raio 500 m) plotado no mapa SVG; CSV exportado com cabeçalho compatível com o laudo.
- **Vistorias**: assistente sugeriu descrição de infiltração/umidade, causa provável, recomendação, Anomalia/Exógena/Prioridade 2/Média; plano de manutenção (limpeza de calhas, semestral, última 01/12/2026 → próxima 30/05/2027) e após Executar → última 22/12/2026 e próxima 20/06/2027; relatório incluiu o plano e a patologia.
- **Portal/assinatura**: assinatura de “Ana Paula Souza” no link público da vistoria gerou código SHA-256 e foi persistida (`assinaturas` = 1 no endpoint público).
- **Supabase**: `obras_fvs`, `obras_nao_conformidades`, `plano_manutencao`, `obras_compras`, `obras_estoque`, `polos`, `portal_links.assinaturas`, `obras_catalogo.insumos` aplicados; CRUD autenticado 201/200/204, anon 401 e RPC `assinar_portal` OK.
