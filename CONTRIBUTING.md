# Contributing

Obrigado por considerar contribuir com `@andrehocsis/frete-mcp`. Este projeto é mantido pela frete.center mas evolui melhor com a comunidade.

## Antes de abrir PR

**Abra uma issue primeiro.** Combinemos o approach pra você não perder tempo.

Tipos de contribuição que mais ajudam (em ordem de impacto):

1. **Bug reports detalhados** — exatamente isso: passos, versão, ambiente
2. **Tools novas** — sugira via issue, depois envie PR
3. **Melhorias de DX** (mensagens de erro, README, exemplos)
4. **Traduções** (en-US do README, principalmente)
5. **Tests**

## Setup local

```bash
git clone https://github.com/andrehocsis/frete-mcp
cd frete-mcp
npm install
npm run dev
```

Aponte seu Claude pro build local pra testar:

```json
{
  "mcpServers": {
    "frete-center-dev": {
      "command": "node",
      "args": ["/caminho/absoluto/dist/index.js"],
      "env": { "FRETE_API_BASE": "https://frete.center" }
    }
  }
}
```

## Padrões

- **TypeScript estrito** (`tsconfig.json` já está em `strict: true`)
- **ESM** (`"type": "module"`) — use `import`, não `require`
- **Zero deps de runtime além do MCP SDK** — quanto menos, melhor pro `npx`
- **Tools em pt-BR** (snake_case) — público alvo é dev brasileiro; descrições em pt-BR
- **Auth opcional sempre que possível** — tools públicas são preferíveis a autenticadas

## Commits

[Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/):

```
feat(tools): adiciona frete_etiqueta_pdf
fix(auth): trata refresh expirado sem crashar
docs: corrige exemplo no README
chore(deps): bump @modelcontextprotocol/sdk
```

## Adicionar uma tool

1. Abra issue descrevendo a tool e a justificativa
2. No PR, mantenha o pattern do array `tools`:
   ```ts
   {
     name: 'frete_xyz',
     description: 'O que faz, em pt-BR. (REQUER FRETE_BEARER) se autenticado.',
     needsAuth: false | true,
     inputSchema: { /* JSON Schema */ },
     async call(args) { return await http(...); }
   }
   ```
3. Adicione exemplo na seção "Demo" do README
4. Atualize `CHANGELOG.md` em `## [Unreleased]`

## Build & teste

```bash
npm run build      # tsc → dist/
npm run dev        # tsx watch (sem build)
```

(Testes automatizados ainda não — PRs adicionando bem-vindos.)

## Release (mantenedores)

1. Bump em `package.json`
2. Mover `## [Unreleased]` em `CHANGELOG.md` pra `## [vX.Y.Z] - YYYY-MM-DD`
3. Tag: `git tag v0.1.1 && git push --tags`
4. Workflow `.github/workflows/release.yml` publica no npm automaticamente

## Código de conduta

Por favor, leia [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Resumo: respeito, paciência, foco em construir.

## Segurança

Não abra issue pública pra falhas de segurança. Veja [`SECURITY.md`](SECURITY.md).

## Dúvidas

[dev@frete.center](mailto:dev@frete.center) ou [Discussions](https://github.com/andrehocsis/frete-mcp/discussions).
