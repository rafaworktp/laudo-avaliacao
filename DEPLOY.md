# Deploy — LaudoAvaliacao

A arquitetura publicada tem duas partes:

- **Frontend estático** (GitHub Pages): `index.html`, `app.js`, `cliente.html`, `config.js`, `logo.png`.
- **Backend gerenciado** (Supabase): autenticação da engenheira, solicitações do cliente, laudos e comparáveis.

Não há servidor Node em produção. O `server.js` continua no repositório apenas como alternativa local/legada.

---

## 1. URLs

| Serviço | URL |
|---|---|
| Painel | `https://rafaworktp.github.io/laudo-avaliacao/` |
| Formulário do cliente | `https://rafaworktp.github.io/laudo-avaliacao/cliente.html?t=TOKEN` |
| Supabase | `https://vztgdmxjykipuzdovbld.supabase.co` |

---

## 2. Supabase

Projeto `laudo-avaliacao` — conta Kathleen Goulart, região `sa-east-1` (São Paulo), plano Free.

### Tabelas

| Tabela | Conteúdo |
|---|---|
| `solicitacoes_meta` | token, data, nome, contato, endereço, contagem de fotos/documentos, total de partes. |
| `solicitacao_partes` | conteúdo JSON do formulário do cliente, em partes de 700 KB. |
| `laudos_meta` | id, nome, status, data de atualização. |
| `laudo_partes` | conteúdo JSON do laudo, em partes de 700 KB. |
| `comparaveis` | banco único de comparáveis (JSONB). |
| `usuarios` | cadastro da equipe: nome, e-mail, telefone, cargo, status. |
| `clientes`, `imoveis`, `obras`, `documentos` | cadastros da plataforma (Fase 0), com coluna `empresa` (tenant). Criar executando `supabase/plataforma.sql` no SQL Editor. |
| `obras_etapas`, `obras_rdo`, `obras_medicoes` | cronograma, diário de obra (RDO, fotos em JSONB) e medições (Fase 1). Criar executando `supabase/obras.sql` no SQL Editor. |
| `obras_cef` | acompanhamento CEF (PCI + PLS) por obra: proposta, custos/incidências, cronograma e PLS em JSONB. Criar executando `supabase/cef.sql` no SQL Editor. |
| `obras_orcamento`, `obras_aditivos`, `obras_lancamentos` | Obras Fase 2: itens do orçamento, aditivos/reajustes do contrato e lançamentos financeiros (despesas, receitas, pedidos). Criar executando `supabase/orcamento.sql` no SQL Editor. |
| `vistorias` | Módulo Vistorias e Inspeções: checklist, patologias e fotos (JSONB). Criar executando `supabase/vistorias.sql`. |
| `honorarios` | Financeiro do escritório: honorários, propostas, contratos e notas. Criar executando `supabase/escritorio.sql` (também adiciona `validade` em `documentos`). |
| `pareceres` | Laudos — métodos avançados: evolutivo, rural (NBR 14653-3) e PTAM (dados em JSONB). Criar executando `supabase/pareceres.sql`. |
| `obras_catalogo` | Catálogo de composições do orçamento (SINAPI, CUB, próprias). Criar executando `supabase/catalogo.sql`. |
| `obras_tarefas` | Tarefas e pendências (punch list) de obras e vistorias. Criar executando `supabase/tarefas.sql`. |
| `propostas`, `escritorio_servicos` | Propostas comerciais (itens e parcelas em JSONB), catálogo de serviços e coluna `proposta_id` em `honorarios`. Criar executando `supabase/propostas.sql`. |
| `portal_links` | Links públicos do portal do cliente (token, tipo, html, assinaturas) + RPCs `obter_portal(p_token)` e `assinar_portal(p_token, nome, cpf, hash)` liberadas para anon. Criar executando `supabase/portal.sql`. |
| `obras_fvs`, `obras_nao_conformidades`, `plano_manutencao` | Qualidade: FVS/FVM, não conformidades e plano de manutenção NBR 5674. Criar executando `supabase/qualidade.sql`. |
| `obras_compras`, `obras_estoque` | Compras/cotações (mapa comparativo), estoque da obra e NF-e importada. Criar executando `supabase/compras.sql`. |
| `polos` | Polos valorizantes/desvalorizantes do banco de comparáveis (mapa). Criar executando `supabase/referenciais.sql`. |

### Funções RPC

- `salvar_solicitacao_parte(p_token, p_parte, p_total, p_conteudo)`: grava uma parte; a parte 0 limpa partes antigas.
- `registrar_solicitacao(...)`: grava os metadados depois que todas as partes chegaram.

### RLS

- `anon`: sem leitura; só executa as duas RPCs acima.
- `authenticated`: lê/grava solicitações, laudos, comparáveis e usuários.
- `service_role`: só para administração; **nunca** no frontend.

### Chaves

- `anon` (pública): está em `config.js`.
- `service_role` (secreta): não versionar, não colocar no Pages, não enviar ao cliente.
- A senha do banco e a `service_role` ficam fora do repositório.

---

## 3. GitHub Pages

1. O repositório é público: `rafaworktp/laudo-avaliacao`.
2. Pages está configurado em **Settings → Pages → Deploy from a branch → main / (root)**.
3. O arquivo `.nojekyll` evita processamento desnecessário.
4. Cada `git push` na `main` republica o site em cerca de 30–60 segundos.
5. O painel e o formulário usam caminhos relativos; funcionam na subpasta `/laudo-avaliacao/`.
6. `indices.json` (séries do BCB, CUB do Sinduscon-MG e SINAPI/MG do IBGE) fica na raiz e é servido junto com o site. O workflow `.github/workflows/atualizar-indices.yml` roda toda segunda-feira e commita uma atualização quando os índices mudam (precisa de Actions habilitado no repositório; o `GITHUB_TOKEN` do workflow já tem `contents: write`). Para atualizar na hora: `npm run atualizar:indices` e faça commit do `indices.json`.

### Atualizar

```bash
cd "C:\Users\Usuário\Documents\Projeto Padrão\LaudoAvaliacao"
git add .
git commit -m "ajustes"
git push
```

### Cloudflare Pages

O projeto está preparado para o Cloudflare Pages:

- `package.json`, `wrangler.toml`, `scripts/build-pages.mjs` e `_headers`;
- `npm run build:pages` gera `dist/` com `index.html`, `app.js`, `cliente.html`, `config.js`, `logo.png`, `icon-192.png`, `icon-512.png`, `indices.json`, `manifest.webmanifest`, `sw.js` e `_headers`;
- `wrangler login` (ou `npx wrangler login`) e depois `npm run deploy:pages`;
- URL prevista: `https://laudo-avaliacao.pages.dev` (confirmar no painel).

O Cloudflare exige conta verificada. Enquanto não houver login/API token, o endereço oficial continua no GitHub Pages.

---

## 4. Login e senha

- E-mail: `kathleengoulart@hotmail.com`
- A senha inicial foi definida no provisionamento e **não** está no repositório.
- O painel abre em uma **tela de login dedicada**; “Continuar sem sincronizar” entra no modo local e grava essa escolha no navegador.
- **⋯ Mais → Entrar na nuvem** reabre o login; **⋯ Mais → Sair da nuvem** encerra a sessão.
- Troque em **⋯ Mais → Alterar senha** (usa a sessão autenticada e o Supabase Auth).
- Se precisar redefinir depois, use o dashboard do Supabase: **Authentication → Users → Reset password**.

---

## 5. Servidor Node (opcional)

Para usar o backend local em vez do Supabase:

1. Execute `node server.js` ou `iniciar.bat`. O painel e o `cliente.html` detectam `/api/health` e usam o servidor local automaticamente, sem precisar editar `config.js`.
2. Variáveis: `ADMIN_PASSWORD`, `PUBLIC_URL`, `PORT`.
3. Persistência: pasta `data/` (não versionada) — laudos, solicitações, comparáveis e usuários.
4. Para internet: Render/Railway/Fly/VPS com disco persistente e HTTPS, ou Docker:

```bash
docker build -t laudo .
docker run -d -p 8787:8787 -e ADMIN_PASSWORD=SUA_SENHA -e PUBLIC_URL=https://seu-dominio -v laudo-data:/app/data laudo
```

6. O `render.yaml` continua válido para o Render.

---

## 6. Segurança e LGPD

- HTTPS em todo o fluxo (GitHub Pages + Supabase).
- RLS impede leitura anônima das solicitações.
- O link do cliente é público, mas o token é aleatório; não divulgue tokens antigos.
- Fotos, documentos, CPF e telefone são dados pessoais: informe a finalidade no formulário e mantenha o consentimento LGPD.
- Apague solicitações antigas periodicamente.
- Ative 2FA no GitHub e no Supabase.
- Troque qualquer senha que tenha sido compartilhada em chat.
- Faça **⋯ Mais → Backup de todos** regularmente.

### Limites do plano Free

- 500 MB de banco, 5 GB de tráfego/mês.
- Projeto pausa após **7 dias sem uso**.
- Para produção contínua, considere o plano Pro e backups automáticos.

---

## 7. Checklist de publicação

- [x] Projeto Supabase criado e saudável.
- [x] Tabelas, RPCs e RLS aplicados.
- [x] Usuário da engenheira criado e confirmado.
- [x] Cliente → nuvem → painel testado.
- [x] Laudo com foto → partes → reconstrução testada.
- [x] Sincronização e exclusão testadas.
- [x] Leitura anônima bloqueada.
- [x] Layout v4 (SeuManualPro), tela de login e menu de módulos testados.
- [x] CRUD de usuários, lista de laudos e lista de solicitações testados.
- [x] Frontend publicado na conta `rafaworktp`.
- [x] Índices automáticos (BCB), CUB (Sinduscon-MG) e SINAPI/MG (IBGE) com `indices.json` e workflow semanal.
- [x] Campos CIB (Sinter/RFB) no laudo e no formulário do cliente, com validação do formato e link para consulta.
- [x] Lote 1: busca de modelos, pressupostos estatísticos, gráficos SVG, importação CSV/Excel, exportação Word (.doc), “para subir de grau”, PWA offline e fotos com GPS.
- [x] Fase 0 da plataforma: Dashboard, Clientes, Imóveis, Obras, Documentos, Configurações (marca/white-label) e API local (`/api/clientes`, `/api/imoveis`, `/api/obras`, `/api/documentos`).
- [x] Executar `supabase/plataforma.sql` no SQL Editor do Supabase para ativar a sincronização na nuvem dos novos cadastros (aplicado em 22/12/2026: tabelas `clientes`, `imoveis`, `obras`, `documentos` com RLS; CRUD autenticado testado e anon bloqueado).
- [x] Fase 1 — Módulo Obras MVP: cronograma + curva S, RDO offline com fotos GPS, medições/boletim, relatórios PDF/Word e portal do cliente em HTML; `supabase/obras.sql` aplicado (`obras_etapas`, `obras_rdo`, `obras_medicoes`).
- [x] Módulo CEF (Caixa) no acompanhamento de obras: PCI + PLS (20 serviços com faixas de incidência, BDI, cronograma CEF, PLS por parcela com fotos) e emissão em PDF/Word/Excel; `supabase/cef.sql` aplicado (`obras_cef`).
- [x] Obras Fase 2 — Orçamento e Financeiro: planilha orçamentária com BDI e curva ABC, importação CSV/Excel, referências CUB/SINAPI, sincronização com cronograma e CEF, aditivos/reajustes, lançamentos financeiros e prestação de contas em PDF/Word/Excel; `supabase/orcamento.sql` aplicado (`obras_orcamento`, `obras_aditivos`, `obras_lancamentos`).
- [x] Módulo Vistorias e Inspeções: checklist, patologias, fotos GPS e relatório PDF/Word/Excel; `supabase/vistorias.sql` aplicado (`vistorias`).
- [x] Documentos/ART/RRT com validade e alertas + Financeiro do escritório (honorários, propostas, contratos, recibos e relação financeira); `supabase/escritorio.sql` aplicado (`honorarios`, coluna `validade` em `documentos`).
- [x] Laudos — métodos avançados: evolutivo (CUB/SINAPI + Ross-Heideck), rural (NBR 14653-3) e PTAM; `supabase/pareceres.sql` aplicado (`pareceres`).
- [x] Obras — catálogo de composições e integração medição → receita a receber; `supabase/catalogo.sql` aplicado (`obras_catalogo`) e colunas `origem`/`medicao_id` em `obras_lancamentos`.
- [x] Lote 2 — Vistorias NBR 16747 (GUT/prioridades/anomalia-falha/origem, modelos de checklist, foto por item), propostas → contrato/obra + recebíveis, portal do cliente online, Gantt + tarefas/punch list e fotos com carimbo; `supabase/tarefas.sql`, `propostas.sql`, `portal.sql` e novas colunas aplicadas.
- [x] Lote 3 (itens 6 a 10) — Qualidade (FVS/FVM + não conformidades), plano de manutenção NBR 5674, compras/cotações + estoque + NF-e XML, importação SINAPI + catálogo com insumos, banco de comparáveis + coletor de anúncios + polos/mapa, assinatura eletrônica no portal, assistente local de patologias e atalhos PWA; `supabase/qualidade.sql`, `compras.sql`, `referenciais.sql` e atualizações de `portal.sql`/`catalogo.sql` aplicadas.
- [ ] Fazer o push das alterações de índices/CUB/SINAPI para ativar o workflow no GitHub.
- [x] Supabase da Kathleen mantido ativo; projeto `Pdental` existente não foi alterado.
- [x] Conta/repositório antigo do Bruno mantido intacto, sem exclusão (conforme solicitado).
- [ ] Cloudflare Pages publicado (depende do login/API token da conta Cloudflare).
- [ ] Trocar a senha inicial.
- [ ] Ativar 2FA no GitHub e no Supabase.
- [ ] Configurar backup/rotina de limpeza.
