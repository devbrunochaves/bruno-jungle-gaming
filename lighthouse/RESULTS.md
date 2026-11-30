# Lighthouse — resultados

Auditoria do **build de produção** (`npm run build` + `vite preview`) com o **cenário padrão dos mocks** (MSW ativo, imagens WebP e fontes locais, Socket.IO simulado conectado). Nada foi simplificado para melhorar a pontuação.

- Configuração versionada: [`lighthouserc.cjs`](./lighthouserc.cjs) — 3 execuções por página e perfil; a tabela mostra a **mediana** (e as 3 notas de performance).
- Relatórios HTML/JSON de cada execução: [`reports/mobile`](./reports/mobile) e [`reports/desktop`](./reports/desktop).
- Comando: `npm run lighthouse` (ou `npm run lighthouse:mobile` / `lighthouse:desktop` após o build). Para usar um Chrome específico: `CHROME_PATH=...`.

## Ambiente

| Item | Valor |
| --- | --- |
| Data | 30/11/2026 |
| Lighthouse | 13.6.0 (via `@lhci/cli` 0.16.1) |
| Navegador | Chromium 153 (headless) |
| Node | 22.23 |
| SO | Linux x64 (container) |
| Mobile | Perfil padrão do Lighthouse: Moto G Power emulado, 4× CPU, rede 4G lenta simulada (150 ms RTT, 1,6 Mbps) |
| Desktop | `preset: desktop` (1350×940, sem limitação de CPU, 40 ms RTT, 10 Mbps) |

## Medianas

| Perfil | Página | Performance (3 execuções) | Acessibilidade | Boas práticas | SEO | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mobile | Início | **67** (67, 62, 70) | 100 | 100 | 100 | 0.81 s | 5.00 s | 584 ms | 0.000 |
| Mobile | Detalhe do NFT | **75** (75, 71, 75) | 100 | 100 | 100 | 0.79 s | 4.51 s | 387 ms | 0.000 |
| Desktop | Início | **98** (98, 98, 94) | 100 | 100 | 100 | 0.23 s | 1.08 s | 12 ms | 0.000 |
| Desktop | Detalhe do NFT | **98** (98, 99, 98) | 100 | 100 | 100 | 0.28 s | 1.11 s | 14 ms | 0.000 |

Metas: Performance ≥ 90, Acessibilidade ≥ 95, Boas práticas ≥ 95, SEO ≥ 90.

- **Desktop:** todas as metas atingidas nas duas páginas.
- **Mobile:** Acessibilidade, Boas práticas e SEO em 100; **Performance abaixo da meta (67 e 75)**.

## Por que a performance mobile fica abaixo de 90

O LCP mobile das duas páginas é a **imagem de um NFT** (o 1º card do catálogo no Início e a imagem principal no Detalhe). Essa imagem só existe depois que a "API" responde. A API é o MSW, que roda **dentro do navegador** e faz parte da entrega:

1. **Custo do MSW no thread principal.** O chunk do MSW (`browser-*.js`, ≈178 KB gzip, incluindo `tough-cookie`/`tldts` usados pelo interceptador) consome ≈720–740 ms de script no perfil mobile (4× CPU), além de registrar o service worker. É o maior item de `bootup-time` e o principal responsável pelo TBT (≈390–580 ms).
2. **Cadeia de dependência do LCP:** HTML → `index`/`App` (React, Router, Query) → MSW pronto → `GET /api/nfts` → render do card → download da imagem. Com 4× CPU e rede simulada, essa cadeia leva o LCP para ≈4,5–5 s, mesmo com a imagem pequena (WebP 600 px, ≈20–40 KB) e sem *lazy loading*.
3. **No desktop** a mesma cadeia termina em ≈1,1 s (sem limitação de CPU) e a nota fica em 98.

Com uma API real, os itens 1 e 2 desaparecem: o bundle da aplicação (sem o MSW) é de ≈210 KB gzip, e a requisição sai assim que o app monta.

## Otimizações aplicadas

- MSW e interface **inicializam em paralelo** (`src/main.tsx`): a página pinta antes de os mocks ficarem prontos, e as requisições aguardam `mocksReady`.
- Rotas com *code splitting* automático (TanStack Router); `socket.io-client` e o painel de mocks são carregados sob demanda.
- Validação dos search params do catálogo e do login sem `zod` (validadores próprios e leves).
- Imagens convertidas para **WebP** com `width`/`height` explícitos (sem CLS), `fetchpriority="high"` nas imagens acima da dobra, `loading="lazy"` no restante e `preload` do hero.
- Fontes locais (`@fontsource/roboto-mono`, `font-display: swap`) só com os pesos usados (400/500/700).
- Skeletons com as mesmas dimensões do conteúdo e `<main>` com altura mínima: **CLS 0** no mobile e ≈0 no desktop.
- `robots.txt`, `lang="pt-BR"`, meta description e alvos de toque de 24 px nos indicadores.
- Cache de longa duração para `/assets/*` e `/nfts/*` no `vercel.json`.

## Próximos passos possíveis (não aplicados)

- Inline do primeiro lote do catálogo no HTML (SSR/pré-render) para o LCP não depender da API.
- Iniciar o MSW só depois do primeiro paint, trocando TBT por um atraso maior nos dados.
- Substituir o interceptador de cookies do MSW (sem uso neste projeto) via alias, reduzindo o chunk de mocks.
- Tirar `zod`/`react-hook-form` do chunk inicial: hoje entram nele porque os schemas são declarados no nível de módulo dos arquivos de rota, e o *code splitting* do TanStack Router só move o componente (≈40 KB gzip a menos).
