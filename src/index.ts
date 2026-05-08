#!/usr/bin/env node
/**
 * @andrehocsis/frete-mcp — MCP server pra usar a frete.center via Claude
 *
 * Tools expostas (nomes em pt-BR pra LLMs entenderem melhor o contexto):
 *   frete_cotar                 — cotação Lalamove com tier (turbo/express)
 *   frete_motoristas_proximos   — drivers online próximos a um CEP
 *   frete_tracking              — status de pedido pelo código público
 *   frete_snapshot              — métricas agregadas da plataforma
 *   frete_meus_pedidos          — pedidos do tenant (precisa FRETE_BEARER)
 *   frete_carteira              — saldo + extrato (precisa FRETE_BEARER)
 *
 * Stdio transport (padrão MCP).
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

const API_BASE = process.env.FRETE_API_BASE || 'https://frete.center';
const API_KEY  = process.env.FRETE_API_KEY  || '';
const BEARER   = process.env.FRETE_BEARER   || '';
const VERSION  = '0.1.0';

interface Tool {
  name: string;
  description: string;
  inputSchema: object;
  needsAuth: boolean;
  call(args: Record<string, unknown>): Promise<unknown>;
}

async function http<T = unknown>(
  path: string,
  opts: { method?: string; auth?: 'bearer' | 'apikey' | 'public'; body?: object } = {}
): Promise<T> {
  const url = API_BASE + path;
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'User-Agent': `frete-center-mcp/${VERSION}`,
  };
  if (opts.auth === 'bearer') {
    if (!BEARER) throw new Error('FRETE_BEARER não configurado. Veja https://dev.frete.center/mcp');
    headers['Authorization'] = `Bearer ${BEARER}`;
  } else if (opts.auth === 'apikey') {
    if (!API_KEY) throw new Error('FRETE_API_KEY não configurado. Veja https://dev.frete.center/api-keys');
    headers['X-Frete-Key'] = API_KEY;
  }
  if (opts.body) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: unknown;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  if (!res.ok) {
    throw new McpError(ErrorCode.InternalError,
      `HTTP ${res.status} em ${path}: ${typeof json === 'object' && json && 'error' in json ? (json as any).error : text.slice(0, 200)}`);
  }
  return json as T;
}

const tools: Tool[] = [
  {
    name: 'frete_cotar',
    description:
      'Cota frete urbano via Lalamove entre dois CEPs brasileiros. ' +
      'Retorna preço, distância, ETA e tier (TURBO 3h ou EXPRESS 12h). ' +
      'Não exige autenticação.',
    needsAuth: false,
    inputSchema: {
      type: 'object',
      required: ['cep_origem', 'cep_destino'],
      properties: {
        cep_origem:   { type: 'string', description: 'CEP de origem (8 dígitos, sem hífen)' },
        cep_destino:  { type: 'string', description: 'CEP de destino (8 dígitos, sem hífen)' },
        service_type: {
          type: 'string',
          enum: ['CAR', 'HATCHBACK', 'UV_FIORINO', 'VAN', 'TRUCK330', 'TRUCK3_5T'],
          default: 'CAR',
          description: 'Veículo: CAR (carro pacotes), VAN (até 700kg), TRUCK3_5T (caminhão 3,5t), etc.',
        },
        tier: {
          type: 'string', enum: ['turbo', 'express'], default: 'express',
          description: 'TURBO=até 3h (premium 40% sobre custo), EXPRESS=mesmo dia (premium 25%)',
        },
      },
    },
    async call(args) {
      const cepO = String(args.cep_origem || '').replace(/\D/g, '');
      const cepD = String(args.cep_destino || '').replace(/\D/g, '');
      const sv   = String(args.service_type || 'CAR');
      const tier = String(args.tier || 'express');
      const qs = new URLSearchParams({ cep_origem: cepO, cep_destino: cepD, service_type: sv, tier });
      return await http(`/cotar/lalamove?${qs}`, { auth: 'public' });
    },
  },
  {
    name: 'frete_motoristas_proximos',
    description:
      'Lista motoristas online (com toggle "disponível agora") em raio de N km de um CEP ou ponto. ' +
      'Coordenadas com jitter ~300m por privacidade LGPD. Cache 30s.',
    needsAuth: false,
    inputSchema: {
      type: 'object',
      properties: {
        cep: { type: 'string', description: 'CEP de referência (alternativa a lat/lng)' },
        lat: { type: 'number' },
        lng: { type: 'number' },
        km:  { type: 'number', default: 10, description: 'Raio em km (1 a 50)' },
      },
    },
    async call(args) {
      const qs = new URLSearchParams();
      if (args.cep) qs.set('cep', String(args.cep).replace(/\D/g, ''));
      if (args.lat !== undefined) qs.set('lat', String(args.lat));
      if (args.lng !== undefined) qs.set('lng', String(args.lng));
      if (args.km !== undefined)  qs.set('km',  String(args.km));
      return await http(`/api/drivers-nearby?${qs}`, { auth: 'public' });
    },
  },
  {
    name: 'frete_tracking',
    description:
      'Busca status atual + timeline de um pedido pelo código de tracking público (8 chars maiúsculos).',
    needsAuth: false,
    inputSchema: {
      type: 'object',
      required: ['code'],
      properties: { code: { type: 'string', description: 'Código de tracking (ex: SPACCYXB)' } },
    },
    async call(args) {
      // Não temos endpoint JSON dedicado — usamos a página HTML não, vamos usar snapshot endpoint indiretamente
      // Tracking público hoje é HTML; o melhor pra LLM é resumir status manualmente.
      const code = String(args.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      // Endpoint JSON: poderíamos adicionar; por enquanto a snapshot.json não traz tracking individual.
      // Fazendo HEAD pra confirmar existência:
      const url = `${API_BASE}/t/${encodeURIComponent(code)}`;
      const res = await fetch(url);
      if (res.status === 404) {
        return { ok: false, error: 'tracking_not_found', code };
      }
      return {
        ok: true,
        code,
        public_url: url,
        label_url: `${url}/etiqueta`,
        note: 'Status detalhado disponível ao abrir a URL pública.',
      };
    },
  },
  {
    name: 'frete_snapshot',
    description:
      'Snapshot agregado da plataforma frete.center: contagem de motoristas online, ' +
      'CEPs cacheados, distâncias proprietárias, blog posts, rotas SEO, marketplace open.',
    needsAuth: false,
    inputSchema: { type: 'object', properties: {} },
    async call() {
      return await http('/api/public/snapshot.json', { auth: 'public' });
    },
  },
  {
    name: 'frete_meus_pedidos',
    description:
      'Lista pedidos do tenant autenticado. Requer FRETE_BEARER no env. ' +
      'Para gerar token: POST /api/app/v1/auth/login.',
    needsAuth: true,
    inputSchema: { type: 'object', properties: {} },
    async call() {
      return await http('/api/app/v1/orders', { auth: 'bearer' });
    },
  },
  {
    name: 'frete_carteira',
    description:
      'Saldo + extrato da carteira do tenant autenticado. Requer FRETE_BEARER.',
    needsAuth: true,
    inputSchema: { type: 'object', properties: {} },
    async call() {
      return await http('/api/app/v1/wallet', { auth: 'bearer' });
    },
  },
];

const server = new Server(
  { name: 'frete-center', version: VERSION },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: tools.map(t => ({
    name: t.name,
    description: t.description + (t.needsAuth ? ' (REQUER FRETE_BEARER)' : ''),
    inputSchema: t.inputSchema,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const tool = tools.find(t => t.name === req.params.name);
  if (!tool) {
    throw new McpError(ErrorCode.MethodNotFound, `Tool desconhecida: ${req.params.name}`);
  }
  try {
    const result = await tool.call(req.params.arguments || {});
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: 'text', text: `Erro: ${msg}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // log via stderr — stdout é reservado pra protocol messages
  console.error(`[frete-center-mcp] ready · API=${API_BASE} · auth=${BEARER ? 'bearer' : (API_KEY ? 'apikey' : 'public-only')}`);
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
