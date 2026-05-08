# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e este projeto adere a [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.1.0] - 2026-05-08

Primeiro release público.

### Added

- 6 tools read-only:
  - `frete_cotar` — cotação Lalamove tier TURBO/EXPRESS
  - `frete_motoristas_proximos` — drivers online em raio de N km (com jitter LGPD)
  - `frete_tracking` — status de pedido pelo código público
  - `frete_snapshot` — métricas agregadas da plataforma
  - `frete_meus_pedidos` — pedidos do tenant autenticado (Bearer)
  - `frete_carteira` — saldo + extrato (Bearer)
- Stdio transport (Claude Code, Claude Desktop, Cursor)
- Suporte a `FRETE_API_BASE`, `FRETE_API_KEY`, `FRETE_BEARER`
- Build TypeScript estrito → ESM
- Documentação completa em pt-BR no README

[Unreleased]: https://github.com/andrehocsis/frete-mcp/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/andrehocsis/frete-mcp/releases/tag/v0.1.0
