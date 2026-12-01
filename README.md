# Kurio — Marketplace de NFTs

Implementação do **Desafio Frontend da Jungle Gaming**: marketplace de NFTs em React + TypeScript, fiel ao layout do Figma, com API REST e tempo real (Socket.IO) totalmente simulados com **MSW**.

- **Deploy:** _[URL pública da Vercel]_
- **Arquitetura, contratos e decisões:** [`ARCHITECTURE.md`](./ARCHITECTURE.md)

| Stack obrigatória | Uso no projeto |
| --- | --- |
| React 19 + TypeScript | Interface e contratos tipados de ponta a ponta (`src/contracts`) |
| TanStack Router | Rotas por arquivo, search params validados (filtros na URL), guardas de rotas privadas, `redirect` pós-login |
| TanStack Query | Consultas, mutations, cache por usuário, atualização otimista (favoritos), sincronização com eventos |
| Axios | Cliente HTTP único (`src/api/client.ts`): token, carrinho de visitante, timeout, normalização de erros, expiração de sessão |
| Socket.IO | `socket.io-client` real conectado ao servidor simulado (`nft.updated`, `order.updated`) |
| Tailwind CSS v4 + shadcn/ui | Tokens do Figma em `src/index.css`; componentes shadcn adaptados em `src/components/ui` |
| MSW | REST + WebSocket (`@mswjs/socket.io-binding`) na camada de rede, com estado persistido e cenários |
| Playwright | 12 cenários E2E + regressão visual (desktop e mobile) |
| Lighthouse | LHCI com 3 execuções por página/perfil (`lighthouse/`) |

---

## 1. Setup

Requisitos: **Node 20.19+** (testado com Node 22) e npm.

```bash
npm install
npm run dev          # http://localhost:5173 — mocks ativos
```

Não há backend: toda a API e o Socket.IO são servidos pelo MSW dentro do navegador, inclusive no build de demonstração.

### Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Desenvolvimento com mocks (Vite) |
| `npm run build` | Verificação de tipos + build de produção (`dist/`) |
| `npm run preview` | Serve o build em http://localhost:4173 |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | oxlint (`src` e `e2e`) |
| `npm run test:e2e` | Playwright (sobe build + preview automaticamente) |
| `npm run test:e2e:ui` | Playwright em modo UI |
| `npm run test:e2e:update` | Regera as baselines de regressão visual |
| `npm run test:e2e:report` | Abre o relatório HTML (`playwright-report/`) |
| `npm run lighthouse` | Build + auditoria LHCI mobile e desktop (relatórios em `lighthouse/reports/`) |

> Primeira execução dos testes: `npx playwright install chromium`.

### Variáveis de ambiente (`.env`)

Sem segredos — o arquivo é versionado para o deploy funcionar sem configuração.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `VITE_ENABLE_MOCKS` | `true` | Ativa a camada MSW (REST + Socket.IO). Ativa também no build de demonstração |
| `VITE_SHOW_MOCK_PANEL` | `true` | Exibe o painel flutuante **Mocks** (cenários, reset, eventos) |
| `VITE_API_URL` | `/api` | Base da API REST |
| `VITE_SOCKET_URL` | _(vazio)_ | URL do Socket.IO. Vazio = servidor simulado `https://realtime.kurio.test` (interceptado pelo MSW) |
| `VITE_API_TIMEOUT_MS` | `8000` | Timeout padrão do Axios |
| `VITE_ORDER_TIMEOUT_MS` | `6000` | Timeout da criação de pedido (usado no cenário de timeout + idempotência) |

Variáveis dos testes: `PW_CHROMIUM_PATH` (usar um Chromium já instalado) e `PW_VIDEO=off` (desliga vídeo das falhas). Lighthouse: `CHROME_PATH`.

## 2. Credenciais fictícias

| Usuário | E-mail | Senha | Observação |
| --- | --- | --- | --- |
| Nova Sato | `nova@kurio.test` | `Kurio@2026` | 2 carteiras (principal Ethereum, secundária Polygon) e 2 favoritos |
| Rafa Lima | `rafa@kurio.test` | `Kurio@2026` | Sem carteiras nem favoritos (bom para testar cadastro de carteira) |

Cupons: `KURIO10` (10%), `GENESIS` (0.1 ETH), `BLACKFRIDAY` (expirado). Qualquer outro código é inválido.

As senhas nunca ficam em claro: o mock armazena `SHA-256(salt:senha)`.

## 3. Cenários da simulação

Selecione pelo painel **Mocks** (canto inferior esquerdo; no mobile, abaixo do cabeçalho) ou pela URL com `?scenario=<id>`. A URL **reinicia todo o banco simulado** no cenário escolhido (o parâmetro sai da barra de endereço antes de o app iniciar, então não vaza em redirecionamentos); o painel oferece "Aplicar" (mantém os dados) e "Reset + aplicar".

| `scenario` | Comportamento |
| --- | --- |
| `default` | Latência curta (150–400 ms), tudo funcionando |
| `empty` | Catálogo sem resultados |
| `slow` | Latência de 1,5–3 s (skeletons) |
| `flaky` | Latência variável 50–2.500 ms (respostas fora de ordem) |
| `offline` | Listagem falha com erro de rede até esgotar os retries; "Tentar novamente" recupera |
| `server-error` | Listagem responde 503 até esgotar os retries; "Tentar novamente" recupera |
| `session-expired` | Sessões duram 45 s |
| `register-conflict` | Cadastro sempre responde 409 (e-mail em uso) |
| `favorites-failure` | Próxima inclusão/remoção de favorito falha (rollback otimista) |
| `price-change` | Ao abrir o pagamento, o preço do 1º item sobe e o servidor emite `nft.updated` |
| `sold-out` | Ao abrir o pagamento, a edição do 1º item esgota |
| `order-timeout` | O pedido é criado, mas a 1ª resposta excede o timeout; a retentativa recupera o **mesmo** pedido |
| `payment-declined` | Pagamentos são recusados pela simulação |
| `wallet-rejected` | A carteira recusa a conexão |

Ações de servidor no painel: alterar o preço de um item do carrinho, derrubar o Socket.IO por 5 s, reenviar o último evento (duplicata), enviar evento antigo e expirar sessões. Elas agem no "servidor" (MSW), que responde via REST e Socket.IO; a UI nunca é alterada diretamente.

Os mesmos controles existem como endpoints (`/api/__mock/*`) usados pelos testes; veja `ARCHITECTURE.md`.

## 4. Como reproduzir os fluxos de falha

1. **Preço muda durante o checkout:** entre como Nova, adicione um NFT, vá ao pagamento, clique em **Confirmar compra** (abre a revisão) e, no painel Mocks, clique em **Alterar preço (item do carrinho)**. A revisão mostra o novo total e bloqueia a confirmação até você revisar de novo. Alternativa: `/?scenario=price-change`.
2. **Clique repetido / timeout:** `/?scenario=order-timeout` → finalize a compra (pode clicar várias vezes). A 1ª resposta estoura o timeout, a retentativa usa a mesma `Idempotency-Key` e o recibo é do mesmo pedido.
3. **Pagamento recusado:** `/?scenario=payment-declined` → o pedido fica pendente e é recusado. O carrinho é preservado.
4. **Queda de conexão com pedido pendente:** confirme uma compra e, enquanto estiver pendente, use **Derrubar conexão (5 s)** ou recarregue a página. Ao reconectar, o estado é reconciliado via REST, sem nova compra.
5. **Eventos duplicados/antigos:** no detalhe de um NFT, altere o preço (painel) e depois use **Reenviar último evento** e **Enviar evento antigo**. O preço não regride.
6. **Sessão expirada no checkout:** no pagamento, use **Expirar sessão** e tente confirmar. Você volta ao login (`?redirect=/checkout&reason=expired`) e, ao entrar, o rascunho e o carrinho são retomados.
7. **Favorito com falha:** `/?scenario=favorites-failure` → o coração muda na hora e volta ao estado anterior quando a API falha.
8. **Lentidão e erros de rede:** `/?scenario=slow`, `/?scenario=offline` ou `/?scenario=server-error`.

## 5. Testes (Playwright)

```bash
npx playwright install chromium   # uma vez
npm run test:e2e                  # desktop (1440×900) + mobile (390×844)
npm run test:e2e:report
```

| # | Arquivo | Cobertura |
| --- | --- | --- |
| 1 | `catalog.spec.ts` | Busca, filtros combinados, ordenação, paginação, refresh e histórico, vazio, respostas fora de ordem |
| 2 | `detail.spec.ts` | Acesso direto, NFT e rota inexistentes, edição esgotada, limite de quantidade |
| 3 | `auth.spec.ts` | Cadastro (validação + conflito), login com retorno, expiração com retomada, logout e troca de usuário |
| 4 | `favorites.spec.ts` | Persistência, visitante, falha da mutation com rollback e nova tentativa |
| 5 | `cart.spec.ts` | Quantidades, remoção, cupom inválido/expirado/válido, refresh, merge do carrinho do visitante no login |
| 6 | `purchase.spec.ts` | Compra completa do catálogo ao recibo; o recibo é um snapshot; itens comprados saem do carrinho |
| 7 | `payment-failures.spec.ts` | Recusa, cliques repetidos, timeout + idempotência, refresh com pedido pendente, carteira recusada |
| 8 | `account.spec.ts` | Perfil (validação + conflito da API), avatar, senha, carteiras principal/secundária |
| 9 | `realtime.spec.ts` | Preço e disponibilidade mudando via Socket.IO no checkout e no carrinho |
| 10 | `realtime.spec.ts` | Duplicata e evento antigo, queda da conexão com pedido pendente, isolamento entre sessões |
| 11 | `a11y.spec.ts` | Teclado e foco visível, foco preso no diálogo, Esc, erros associados aos campos, axe (WCAG A/AA) |
| 12 | `loading.spec.ts` | Skeletons sem deslocamento de layout, movimento reduzido, 5xx e sem conexão com recuperação |
| — | `visual.spec.ts` | Regressão visual de Início, Detalhe, Carrinho e Pagamento (desktop e mobile) |

Cada teste usa um contexto novo e reinicia o banco com `?scenario=`. Latência, atraso do pagamento e eventos são controlados pelos endpoints `/api/__mock/*`; o relógio é congelado nos testes visuais. Traces e screenshots ficam em `test-results/` apenas quando há falha.

> **Baselines visuais** ficam em `e2e/__screenshots__/` separadas por plataforma (`desktop-linux`, `mobile-linux`). A referência é o ambiente do CI (Ubuntu + o Chromium da versão do Playwright travada no `package-lock.json`), porque versão do navegador e fontes do sistema mudam a renderização. Para regenerá-las lá: **Actions → CI → Run workflow → marcar "Regenerar as baselines"**; o job grava as novas imagens num commit e roda a suíte completa em seguida.
>
> Em outro sistema (Windows/macOS), rode a suíte sem a regressão visual com `npx playwright test --grep-invert "Regressão visual"` ou gere baselines locais com `npm run test:e2e:update` (sem commitá-las).

## 6. Lighthouse

`npm run lighthouse` → build otimizado, `vite preview`, 3 execuções por página (Início e Detalhe) e perfil (mobile e desktop). Os relatórios HTML/JSON ficam em `lighthouse/reports/{mobile,desktop}` e a análise (medianas, LCP/CLS/TBT, causas) está em [`lighthouse/RESULTS.md`](./lighthouse/RESULTS.md).

## 7. Estrutura

```
src/
  contracts/        Contratos REST e de eventos (fonte única de tipos)
  api/              Axios (client.ts) + endpoints tipados
  app/              Router, QueryClient, chaves de cache
  routes/           Rotas por arquivo (TanStack Router)
  features/         auth, catalog, cart, checkout, account, favorites, realtime
  components/       UI (shadcn/ui adaptado), layout, formulários, ícones
  mocks/            MSW: banco, fixtures, cenários, handlers REST, Socket.IO
e2e/                Playwright (12 cenários + visual)
lighthouse/         Configuração LHCI, relatórios e análise
```
