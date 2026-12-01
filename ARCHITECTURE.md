# Arquitetura — Kurio Marketplace

Este documento registra contratos, políticas de estado e decisões. Os tipos ficam em [`src/contracts/index.ts`](./src/contracts/index.ts) e são compartilhados por transporte (Axios), estado (TanStack Query), interface e mocks (MSW). Assim, nenhum contrato é duplicado.

## 1. Visão geral

```
UI (React) ──► TanStack Router (rotas, search params, guardas)
   │
   ├─► TanStack Query (cache por usuário) ──► Axios (src/api) ──► REST /api/*  ─┐
   │                                                                            ├─► MSW (src/mocks)
   └─► RealtimeProvider ──► socket.io-client ──► wss://realtime.kurio.test ─────┘   banco único + cenários
```

- **Fonte da verdade:** o "servidor" simulado. O cliente nunca calcula preço, desconto ou taxa que vá para o pedido: a cotação vem da API.
- **Mocks na camada de rede:** componentes, hooks e o cliente Axios não têm respostas fictícias nem caminhos alternativos. O app roda igual contra uma API real, bastando definir `VITE_ENABLE_MOCKS=false`, `VITE_API_URL` e `VITE_SOCKET_URL`.
- **Inicialização:** o MSW sobe em paralelo à interface (`src/main.tsx`). As requisições aguardam `mocksReady` no interceptor do Axios, e o socket só conecta depois disso.

## 2. Contratos REST

Base `/api`. Autenticação por `Authorization: Bearer <token>`. Visitantes identificam o carrinho com `X-Guest-Cart-Id`.

### Formato de erro

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "fieldErrors": { "email": "…" }, "details": {} } }
```

| HTTP | `code` | Uso |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Cabeçalho obrigatório ausente (ex.: `Idempotency-Key`) |
| 401 | `UNAUTHENTICATED` / `SESSION_EXPIRED` / `INVALID_CREDENTIALS` | Sem sessão / sessão expirada / login inválido |
| 404 | `NOT_FOUND` | Recurso inexistente. Pedido de outro usuário também responde 404, para não revelar existência |
| 409 | `EMAIL_TAKEN`, `USERNAME_TAKEN` | Conflito de cadastro/perfil (com `fieldErrors`) |
| 409 | `AVAILABILITY_CONFLICT`, `EDITION_UNAVAILABLE` | Estoque/limite por pedido (`details.limit`) |
| 409 | `QUOTE_STALE` | Cotação mudou; `details.quote` traz a nova |
| 409 | `IDEMPOTENCY_CONFLICT` | Mesma chave com conteúdo diferente |
| 409 | `WALLET_REJECTED`, `WALLET_NOT_CONNECTED` | Simulação de carteira |
| 422 | `VALIDATION_ERROR`, `COUPON_INVALID`, `COUPON_EXPIRED` | Erros de campo |
| 5xx / rede | `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`, `NETWORK_ERROR`, `TIMEOUT` | Falhas transitórias (o Axios normaliza rede e timeout) |

### Recursos

| Método | Rota | Corpo / parâmetros | Resposta |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ username, email, password }` | `201 AuthResponse` |
| POST | `/auth/login` | `{ email, password }` | `AuthResponse { token, session }` |
| GET | `/auth/session` | — | `Session { user, expiresAt }` |
| POST | `/auth/logout` | — | `204` |
| GET | `/nfts` | `q, tab, category*, network*, collection*, edition*, minPrice, maxPrice, onlyAvailable, sort, page, pageSize` | `Paginated<NftSummary>` |
| GET | `/nfts/facets` | — | `CatalogFacets` (contagens de coleções/redes, faixa de preço) |
| GET | `/nfts/:id` | — | `Nft` (com `editions[]` e `version`) |
| GET | `/favorites` | — | `{ nftIds }` |
| PUT / DELETE | `/favorites/:nftId` | — | `{ nftIds }` |
| GET | `/cart` | — | `Cart` (preços e estoque **atuais** por item) |
| POST | `/cart/items` | `{ nftId, editionId, quantity }` | `201 Cart` |
| PATCH | `/cart/items/:itemId` | `{ quantity }` | `Cart` |
| DELETE | `/cart/items/:itemId` | — | `Cart` |
| PUT / DELETE | `/cart/coupon` | `{ code }` | `Cart` |
| POST | `/cart/merge` | `{ guestCartId }` | `Cart` (carrinho do usuário com os itens do visitante) |
| GET | `/cart/quote` | `network, stage=cart\|checkout` | `Quote` (linhas, cupom, subtotal, desconto, taxa, total, `issues[]`, `fingerprint`, `purchasable`) |
| POST | `/orders` | cabeçalho `Idempotency-Key`; `{ quoteFingerprint, network, walletRole, provider, buyer }` | `201 Order` (pendente) / `200` (replay idempotente) |
| GET | `/orders` · `/orders/:id` | `status?` | `Order[]` · `Order` |
| GET / PATCH | `/me` | `{ displayName, username, email, ensName, walletNickname }` | `User` |
| PUT | `/me/avatar` | `{ dataUrl \| null }` (PNG/JPG/WebP ≤ 1 MB) | `User` |
| POST | `/me/password` | `{ currentPassword, newPassword }` | `204` |
| GET | `/wallets` | — | `{ primary, secondary }` |
| PUT | `/wallets/:role` | `WalletInput` | `Wallet` |
| POST | `/wallets/:role/connect` · `/disconnect` | `{ network, provider? }` | `Wallet` |

**Valores monetários:** ETH trafega sempre como **string decimal** (`"1.19"`). Todas as contas usam `big.js` (`src/lib/money.ts`), nos mocks e na UI. Quantidades são inteiras e validadas nos dois lados.

### Pedido idempotente

1. O cliente gera a `Idempotency-Key` ao iniciar uma tentativa de compra e grava `{ key, body }` em `localStorage` (`kurio:pending-checkout`).
2. O servidor guarda `hash(body)` por chave. A mesma chave com o mesmo corpo devolve **o mesmo pedido** (`200`, `Idempotent-Replayed: true`). A mesma chave com outro corpo devolve `409 IDEMPOTENCY_CONFLICT`.
3. Antes de criar, o servidor recalcula a cotação. Se o `fingerprint` (hash de linhas, preços, cupom, rede e taxa) divergir, responde `409 QUOTE_STALE` com a nova cotação, e o cliente exige nova revisão.
4. Na criação o estoque é **reservado** (gera `nft.updated`). Confirmado: só os itens e quantidades comprados saem do carrinho. Recusado: a reserva é devolvida e o carrinho fica intacto.
5. O recibo é o **snapshot** gravado no pedido (`lines`, totais, carteira, comprador). Mudanças posteriores no catálogo não o afetam.

## 3. Eventos Socket.IO

Envelope comum (`RealtimeEventBase`):

```ts
{ id: string; type: 'nft.updated' | 'order.updated'; resource: { type; id }; version: number; occurredAt: string; userId: string | null; data }
```

| Evento | Destino | `data` | Efeito no cliente |
| --- | --- | --- | --- |
| `nft.updated` | todos (`userId: null`) | `price`, `available`, `editions[]`, `changes[]` | Atualiza detalhe e listas no cache (se a versão for maior). Se o NFT está no carrinho: aviso visível + `aria-live`, e o carrinho e a cotação são invalidados |
| `order.updated` | só o dono (`userId`) | `{ order }` | Atualiza o pedido no cache. Estado terminal: invalida carrinho e cotação, e o checkout navega para o recibo ou mostra a recusa |

**Regras de aplicação** (`src/features/realtime/apply.ts`):

- **Duplicatas:** cada `event.id` é aplicado uma única vez (registro limitado aos últimos 500).
- **Ordem:** o evento é descartado como `stale` se a versão não for maior que a do último *evento* do mesmo recurso. Respostas REST não alimentam esse registro: lista, detalhe e pedido são caches diferentes do mesmo recurso, e "a lista já veio na v2" não quer dizer que o detalhe esteja na v2 (foi exatamente esse o bug de corrida encontrado nos testes: a lista voltava do REST entre o update no servidor e a chegada do evento, o evento era descartado e o detalhe ficava com o preço antigo).
- **Sem regressão em cada cache:** o patch do evento só entra se `old.version < event.version`, e as queries de detalhe, lista e pedido usam `structuralSharing` com `keepNewer`, de modo que uma resposta REST que saiu antes de um evento e chegou depois dele nunca volta o recurso para uma versão mais antiga.
- **Isolamento:** o servidor só entrega eventos privados ao socket do dono. No cliente há uma segunda barreira: eventos com `userId` diferente do usuário atual são descartados.
- **Ciclo de vida:** existe uma conexão por sessão. No logout ou na troca de usuário, `removeAllListeners()` + `disconnect()` encerram a conexão antiga antes de abrir a nova (com o novo token).

**Reconciliação na conexão e após reconexão:** em todo `connect` (inclusive o primeiro, para cobrir eventos emitidos entre o carregamento via REST e o handshake), o cliente invalida `nfts`, `cart`, `quote` e os pedidos do usuário, e o REST passa a ser a fonte da verdade. Pedidos pendentes também são consultados por polling (4 s) enquanto não ficam terminais, como fallback caso um evento se perca.

**Transporte nos mocks e limitações:**

- O `socket.io-client` usa `transports: ['websocket']`. O `@mswjs/socket.io-binding` intercepta o WebSocket e codifica os pacotes Engine.IO/Socket.IO. O long-polling HTTP não é suportado pelo binding.
- O MSW remove `/socket.io/` do caminho e ignora a query ao casar URLs de WebSocket. Por isso o servidor simulado vive num host dedicado (`wss://realtime.kurio.test`), para não interceptar o HMR do Vite.
- O binding não envia pings Engine.IO. O mock envia `"2"` a cada 20 s para o cliente não desconectar por `pingTimeout`.
- Namespaces, salas, acknowledgements e binários não são suportados. Não fazem falta aqui.
- "Servidor fora do ar" é simulado aceitando o transporte sem responder ao handshake. O cliente estoura o `timeout` (2,5 s) e tenta de novo com backoff (500 ms a 3 s).

## 4. Sessão

- `POST /auth/login|register` devolve `token` + `session`. O token fica em `localStorage` (`kurio:token`), e a sessão é restaurada após refresh por `GET /auth/session` dentro do `beforeLoad` das rotas privadas (`/_auth`).
- O TTL padrão é de 8 h (45 s no cenário `session-expired`). A sessão é revalidada a cada 60 s.
- **Expiração:** qualquer `401 SESSION_EXPIRED/UNAUTHENTICATED` de uma requisição feita com o token atual dispara `sessionEvents.onExpired`, que limpa o token e os dados privados. Numa rota privada, redireciona para `/login?redirect=<url atual>&reason=expired`; numa rota pública, apenas avisa e continua como visitante.
- **Retomada:** o rascunho do checkout fica em `sessionStorage` e o carrinho do usuário no servidor. Após o login, o usuário volta exatamente para a URL de origem (só redirecionamentos internos são aceitos).
- **Logout e troca de usuário:** `removeQueries(['user'] | ['session'] | ['cart'] | ['quote'])`, reconexão do socket e novo `guestCartId`.
- **Senhas:** nunca ficam em claro; o mock guarda `SHA-256(salt:senha)`.
- **Trade-off documentado:** com MSW não há cookie `HttpOnly` real, então o token em `localStorage` é uma simplificação. Com backend real, a recomendação é cookie `HttpOnly` + `SameSite`.

## 5. Estado do carrinho

- O carrinho vive **no servidor**. O visitante é identificado por `X-Guest-Cart-Id` (gerado e persistido no navegador), e o carrinho sobrevive a refresh.
- **Login:** `POST /cart/merge` soma os itens do visitante ao carrinho do usuário, respeitando estoque e limite por pedido. O cupom é herdado se o usuário não tiver um.
- O servidor devolve o carrinho inteiro a cada mutation (`setQueryData`) e invalida a cotação. Conflitos de estoque recarregam carrinho e catálogo.
- A cotação (`/cart/quote`) é a referência de valores. A chave de cache inclui `cartVersion` e usa `keepPreviousData`, para o resumo não piscar.
- Mudanças de preço ou estoque recebidas pelo socket geram aviso no carrinho/checkout e uma nova cotação. `issues[]` explica cada bloqueio (esgotado, quantidade acima do disponível, cupom vencido).

## 6. Cache, retries e sincronização

| Item | Política |
| --- | --- |
| Chaves | `qk` em `src/app/queryKeys.ts`. Privado sob `['user', userId, …]`; carrinho/cotação por dono (`userId` ou `guest:<id>`); catálogo por parâmetros normalizados (arrays ordenados) |
| `staleTime` | 30 s (padrão), carrinho 10 s, cotação 15 s, facetas 5 min, sessão 60 s |
| `gcTime` | 5 min |
| Retries (queries) | Até 2, **só** para falhas transitórias (rede, timeout, 5xx), com backoff 1,6 s → 3,2 s. Erros 4xx não são repetidos |
| Retries (mutations) | Nenhum automático. Exceção: criação de pedido, com até 3 tentativas seguras pela mesma chave de idempotência |
| Respostas obsoletas | Cada combinação de filtros tem sua chave, e o `signal` do Query cancela a requisição anterior (Axios `signal`). Com `keepPreviousData` a lista antiga fica visível (opacidade reduzida, `aria-busy`) até a nova chegar, e uma resposta atrasada nunca sobrescreve outra chave |
| Otimista | Favoritos: `onMutate` aplica, `onError` faz rollback + toast + `aria-live`, `onSettled` revalida. Enquanto a lista do usuário não carrega, o botão fica `aria-busy` e o clique é ignorado (não dá para saber se é adicionar ou remover) |
| Invalidação | Mutations de carrinho → `cart` + `quote`; `nft.updated` → patch de detalhe/listas (+ carrinho/cotação, se afetado); `order.updated` terminal → pedidos, carrinho e cotação; reconexão → recursos ativos |
| Refetch | No foco da janela (padrão) e polling de pedido pendente |

## 7. MSW

- **Banco único** (`src/mocks/db.ts`): catálogo, usuários, sessões, carrinhos, favoritos, carteiras, pedidos e registros de idempotência. É persistido em `localStorage` (`kurio:mock-db`) após cada mutation, e `reset` restaura o cenário integralmente.
- **Fixtures** (`src/mocks/fixtures.ts`): 36 NFTs (4 páginas de 9), 9 categorias, 3 redes, 4 tipos de edição com estoques e limites variados, promoções, edições e NFTs esgotados, 2 usuários e 3 cupons. Os 9 primeiros reproduzem o grid do Figma.
- **Condições de rede** (`src/mocks/http.ts`): latência por PRNG com seed fixa (reprodutível) e regras de falha (`http`, `network`, `timeout`) com contador de ocorrências.
- **Um único ponto de mudança:** `updateNft()` altera preço/estoque, incrementa a versão e publica `nft.updated`. REST e Socket.IO sempre refletem o mesmo estado.
- **Controle** (`/api/__mock/*`, sem latência): `state`, `reset`, `scenario`, `config` (PATCH), `nfts/:id`, `cart-items/bump-price`, `socket/drop`, `socket/replay`, `socket/stale`, `sessions/expire`, `orders/:id/resolve`.
- Pedidos pendentes são retomados após refresh (`resumePendingOrders`): a resolução respeita `createdAt + paymentDelayMs`.

## 8. Decisões de UX

- **Revisão antes do envio:** "Confirmar compra" valida o formulário, salva a carteira (se os dados mudaram), conecta a carteira (simulação) e abre um diálogo de revisão com a cotação. "Confirmar e pagar" envia o pedido. Se a cotação mudar com o diálogo aberto, a confirmação é bloqueada até o usuário revisar os novos valores.
- **Carteiras cadastradas no pagamento:** o formulário "Perfil do colecionador" do Figma reaproveita os dados da carteira escolhida (principal ou secundária, via "Usar outra carteira?"). Se o usuário editar algum campo, a carteira é atualizada na conta. "Carteira e rede" define o app usado para conectar/assinar (MetaMask, WalletConnect ou Coinbase).
- **Login/Cadastro como modal** sobre o mercado (desktop), como no Figma, e tela cheia no mobile. `/login` e `/register` continuam com URL própria (acesso direto, `redirect`).
- **Confirmação** como diálogo de tela cheia (frame "Confirmação de Pedido"). Fechar leva ao mercado.
- **Fora do escopo** (Criadores, Aprenda, Atividade, Ofertas, Downloads, Suporte, blog, newsletter, login social, "Esqueceu a senha?", explorador de blocos): os controles mostram que estão indisponíveis (`aria-disabled` + aviso) e não simulam sucesso. Compartilhar no LinkedIn/X/e-mail usa links reais.
- **Adição rápida** pelo card (ícone de carrinho no hover/foco) usa a mesma edição pré-selecionada no detalhe: a disponível de menor preço.
- **Edição pré-selecionada** no detalhe: a disponível com o preço do catálogo (no Figma, `1/50`).

## 9. Desvios do Figma

| Item | Figma | Implementação | Motivo |
| --- | --- | --- | --- |
| Nome da página | "Marketplace de NFTs GreenMint" | Marca **Kurio** (como em todas as telas) | Inconsistência do arquivo |
| Detalhe — "Contrato" e "Direitos autorais" | Textos trocados entre os rótulos | Cada texto no rótulo correto | Erro de conteúdo |
| Contagens dos filtros | Números ilustrativos (33, 65…) | Contagens reais das fixtures | Dados coerentes com o resultado |
| Faixa de preço | "0,02 – 12,30 ETH" | Limites reais do catálogo | Idem |
| Rede no pagamento/carteiras | Ethereum / Polygon / Solana | Mesmas três redes, com taxas distintas (0.016 / 0.002 / 0.001 ETH) | — |
| "Nome ENS" com seletor ".eth" | Dropdown com uma única opção | Prefixo fixo ".eth" (não interativo) | Um dropdown de uma opção não tem função |
| Mobile — cabeçalho | Sem cabeçalho no Início mobile | Cabeçalho compacto (logo, busca, carrinho) + tab bar do Figma | Acesso consistente à busca e ao carrinho em todas as telas |
| Mobile — Pagamento | Só seleção de carteira e app | Seleção de carteira (como no Figma) + formulário do colecionador | O formulário é exigido pelo enunciado ("validar os campos do layout") |
| Perfil, Carteiras e Confirmação mobile | Sem frame | Layout responsivo derivado do desktop | Exigido pelo enunciado |
| Botão central da tab bar (scanner) | Ação sem tela | Indisponível (aviso) | Fora do escopo |
| Badge "RARO" | Aparece em cards específicos | NFTs com nota 5 e estoque | Regra derivada dos dados |
| Estados não desenhados | — | Vazio, erro, carregamento, esgotado, pendente, recusado, desconectado | Mesmo padrão visual (tokens/tipografia do Figma) |

### Assets

- As artes vêm do arquivo Figma exportado (4 personagens), convertidas para **WebP** (600×600; hero 900×900; blog 536×390; promos 574×500) em `public/nfts`. O próprio layout repete os mesmos 4 personagens; as fixtures fazem o mesmo.
- Fonte **Roboto Mono** (variável `font/family` do Figma) via `@fontsource/roboto-mono` (local, sem CDN), pesos 400/500/700.
- Os ícones seguem o estilo *Iconly Curved* do Figma, redesenhados em SVG inline (`src/components/icons.tsx`) para não depender de pacote externo.
- Os componentes shadcn/ui (Button, Input, Label, Dialog, Sheet, Checkbox, RadioGroup, Skeleton, Separator) foram escritos no padrão do shadcn (Radix + CVA + Tailwind). O registry público do shadcn não estava acessível no ambiente de desenvolvimento, então o código foi adaptado manualmente aos tokens do Figma.

## 10. Acessibilidade — ajustes em relação ao layout

- Os campos com rótulo apenas visual (Login/Cadastro usam só placeholder) têm `<label>` acessível (`sr-only`). Erros são ligados por `aria-describedby` + `aria-invalid`, e o primeiro campo com erro recebe foco.
- **Foco visível** global (`outline` na cor de destaque) e link "Pular para o conteúdo". O foco vai para o `<main>` a cada navegação.
- Diálogos e drawers (Radix) prendem o foco, fecham com Esc e devolvem o foco ao gatilho. O login foca o primeiro campo.
- Uma região `aria-live` global anuncia mutations (carrinho, favoritos, perfil) e eventos em tempo real (preço/disponibilidade, reconexão).
- Estados não dependem só de cor: edição esgotada é riscada e tem texto "(esgotada)"; carteira conectada tem ● / ○ + texto; o filtro ativo tem marcador e `aria-pressed`.
- Os alvos de toque dos indicadores (dots) têm 24 px de área clicável, embora o desenho seja de 10–12 px.
- Os botões desabilitados não usam só opacidade (contraste legível).
- `prefers-reduced-motion`: o shimmer e as transições são desativados.
- O slider duplo de preço usa dois `input[type=range]` nativos (teclado, `aria-valuetext` em ETH).

## 11. Limitações conhecidas

- **Performance mobile no Lighthouse:** o MSW (≈178 KB gzip, incluindo `tough-cookie`/`tldts`) roda no navegador e é parte da entrega. Com 4× de CPU no perfil mobile, isso domina o TBT e atrasa o LCP dos cards, que dependem da "API". A análise está em `lighthouse/RESULTS.md`; com backend real, esse custo desaparece.
- O token em `localStorage` é uma simplificação do mock (ver §4).
- O estado do mock é por aba/navegador (`localStorage`). Duas abas compartilham os dados persistidos, mas cada uma tem seu "servidor" em memória.
- As referências de transação e o link do explorador são simulados (o botão avisa em vez de abrir um hash inexistente).
- Sem i18n: a interface está em português, como no layout.
