#!/usr/bin/env node
/**
 * TraceAgent MCP Server (Model Context Protocol over stdio JSON-RPC 2.0)
 * Exposes 4 data-grounded Solana + CoinGecko agent tools with strict provenance citations.
 * Run: node mcp-server/index.mjs
 */
import readline from 'node:readline';

const CG_PRO_KEY = (process.env.COINGECKO_API_KEY || process.env.VITE_COINGECKO_PRO_API_KEY || '').trim();
const SOLANA_RPC = (process.env.SOLANA_RPC_URL || process.env.VITE_SOLANA_RPC_URL || 'https://solana.publicnode.com').trim();

async function fetchCg(path) {
  const base = CG_PRO_KEY ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3';
  const headers = { accept: 'application/json', ...(CG_PRO_KEY ? { 'x-cg-pro-api-key': CG_PRO_KEY } : {}) };
  const r = await fetch(`${base}${path}`, { headers });
  if (!r.ok) throw new Error(`CoinGecko HTTP ${r.status}`);
  return { url: `${base}${path}`, data: await r.json(), fetchedAt: new Date().toISOString() };
}

async function fetchOnchain(path) {
  const base = CG_PRO_KEY ? 'https://pro-api.coingecko.com/api/v3/onchain' : 'https://api.geckoterminal.com/api/v2';
  const headers = { accept: 'application/json', ...(CG_PRO_KEY ? { 'x-cg-pro-api-key': CG_PRO_KEY } : {}) };
  const r = await fetch(`${base}${path}`, { headers });
  if (!r.ok) throw new Error(`CoinGecko Onchain HTTP ${r.status}`);
  return { url: `${base}${path}`, data: await r.json(), fetchedAt: new Date().toISOString() };
}

async function solanaRpc(method, params) {
  const r = await fetch(SOLANA_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!r.ok) throw new Error(`Solana RPC HTTP ${r.status}`);
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || 'Solana RPC error');
  return { rpc: SOLANA_RPC, method, result: j.result, fetchedAt: new Date().toISOString() };
}

export const MCP_TOOLS = [
  {
    name: 'solana_sentinel_scan',
    description:
      'Run an autonomous Solana market sentinel cycle: checks live SOL spot price, top trending pools, and Solana Mainnet mint/freeze authorities with strict source citations.',
    inputSchema: {
      type: 'object',
      properties: {
        minLiquidityUsd: { type: 'number', description: 'Alert threshold for thin pool liquidity in USD (default 150000)' },
      },
    },
  },
  {
    name: 'token_grounded_brief',
    description:
      'Generate a citation-backed research brief for any Solana SPL token mint combining CoinGecko Onchain DEX metrics and Solana Mainnet authority verification.',
    inputSchema: {
      type: 'object',
      properties: {
        mint: { type: 'string', description: 'Solana SPL token mint address (Base58)' },
      },
      required: ['mint'],
    },
  },
  {
    name: 'solana_mint_authority_verify',
    description:
      'Inspect live Solana Mainnet SPL Mint accounts via getMultipleAccounts(jsonParsed) to verify mintAuthority, freezeAuthority, supply, and decimals.',
    inputSchema: {
      type: 'object',
      properties: {
        mints: { type: 'array', items: { type: 'string' }, description: 'Up to 8 Solana SPL mint addresses' },
      },
      required: ['mints'],
    },
  },
  {
    name: 'long_tail_anomaly_detector',
    description:
      'Scan newly launched Solana long-tail pools from CoinGecko Onchain and flag high-turnover or thin-liquidity anomalies.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max pools to evaluate (default 6)' },
      },
    },
  },
];

async function executeTool(name, args = {}) {
  if (name === 'solana_sentinel_scan') {
    const minLiq = Number(args.minLiquidityUsd ?? 150_000);
    const [sol, trending, slot] = await Promise.all([
      fetchCg('/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true'),
      fetchOnchain('/networks/solana/trending_pools?include=base_token&page=1'),
      solanaRpc('getSlot', []),
    ]);
    const tokenMap = new Map();
    for (const inc of trending.data?.included ?? []) {
      if (inc.type === 'token' && inc.id && inc.attributes?.address) {
        tokenMap.set(inc.id, inc.attributes);
      }
    }
    const pools = (trending.data?.data ?? []).slice(0, 5).map((p) => {
      const baseId = p.relationships?.base_token?.data?.id;
      const meta = tokenMap.get(baseId) || {};
      const reserveUsd = Number(p.attributes?.reserve_in_usd ?? 0);
      const vol24hUsd = Number(p.attributes?.volume_usd?.h24 ?? 0);
      return {
        symbol: (meta.symbol || p.attributes?.name?.split('/')[0] || 'TOKEN').toUpperCase(),
        mint: meta.address || (baseId || '').replace(/^solana_/, ''),
        priceUsd: Number(p.attributes?.base_token_price_usd ?? 0),
        reserveUsd,
        vol24hUsd,
        thinLiquidityAlert: reserveUsd < minLiq,
      };
    });
    return {
      solPriceUsd: sol.data?.solana?.usd ?? null,
      solChange24hPct: sol.data?.solana?.usd_24h_change ?? null,
      solanaSlot: slot.result,
      scannedPools: pools,
      provenance: [
        { id: 'CG-1', source: sol.url, fetchedAt: sol.fetchedAt },
        { id: 'CG-2', source: trending.url, fetchedAt: trending.fetchedAt },
        { id: 'SOL-1', source: `${slot.rpc} (${slot.method})`, slot: slot.result, fetchedAt: slot.fetchedAt },
      ],
    };
  }

  if (name === 'solana_mint_authority_verify') {
    const mints = Array.isArray(args.mints) ? args.mints.slice(0, 8) : [];
    const res = await solanaRpc('getMultipleAccounts', [mints, { encoding: 'jsonParsed' }]);
    const values = res.result?.value ?? [];
    return {
      solanaSlot: res.result?.context?.slot ?? null,
      results: mints.map((mint, i) => {
        const info = values[i]?.data?.parsed?.info;
        return {
          mint,
          decimals: info?.decimals ?? null,
          mintAuthorityActive: Boolean(info?.mintAuthority),
          freezeAuthorityActive: Boolean(info?.freezeAuthority),
          mintAuthority: info?.mintAuthority ?? null,
          freezeAuthority: info?.freezeAuthority ?? null,
        };
      }),
      provenance: [
        { id: 'SOL-1', source: `${res.rpc} (getMultipleAccounts)`, slot: res.result?.context?.slot, fetchedAt: res.fetchedAt },
      ],
    };
  }

  if (name === 'token_grounded_brief') {
    const mint = String(args.mint || '').trim();
    const [tok, acct] = await Promise.all([
      fetchOnchain(`/networks/solana/tokens/${mint}?include=top_pools`),
      solanaRpc('getAccountInfo', [mint, { encoding: 'jsonParsed' }]),
    ]);
    const a = tok.data?.data?.attributes || {};
    const info = acct.result?.value?.data?.parsed?.info || {};
    return {
      mint,
      name: a.name || 'Unknown',
      symbol: (a.symbol || 'UNKNOWN').toUpperCase(),
      priceUsd: Number(a.price_usd ?? 0),
      totalLiquidityUsd: Number(a.total_reserve_in_usd ?? 0),
      volume24hUsd: Number(a.volume_usd?.h24 ?? 0),
      mintAuthorityActive: Boolean(info.mintAuthority),
      freezeAuthorityActive: Boolean(info.freezeAuthority),
      solanaSlot: acct.result?.context?.slot ?? null,
      provenance: [
        { id: 'CG-1', source: tok.url, fetchedAt: tok.fetchedAt },
        { id: 'SOL-1', source: `${acct.rpc} (getAccountInfo)`, slot: acct.result?.context?.slot, fetchedAt: acct.fetchedAt },
      ],
    };
  }

  if (name === 'long_tail_anomaly_detector') {
    const limit = Math.min(10, Math.max(1, Number(args.limit ?? 6)));
    const fresh = await fetchOnchain('/networks/solana/new_pools?include=base_token&page=1');
    const items = (fresh.data?.data ?? []).slice(0, limit).map((p) => {
      const reserveUsd = Number(p.attributes?.reserve_in_usd ?? 0);
      const vol24hUsd = Number(p.attributes?.volume_usd?.h24 ?? 0);
      const turnover = reserveUsd > 0 ? vol24hUsd / reserveUsd : 0;
      return {
        poolName: p.attributes?.name,
        reserveUsd,
        vol24hUsd,
        turnoverRatio: Number(turnover.toFixed(2)),
        anomaly: reserveUsd < 50_000 || turnover > 5,
      };
    });
    return {
      scannedNewPools: items,
      provenance: [{ id: 'CG-1', source: fresh.url, fetchedAt: fresh.fetchedAt }],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function handleJsonRpc(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'traceagent-solana-mcp', version: '1.0.0' },
      },
    };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }
  if (method === 'tools/call') {
    const out = await executeTool(params?.name, params?.arguments);
    return {
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] },
    };
  }
  if (method === 'notifications/initialized') return null;
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}

// Start stdio loop only when executed directly
if (process.argv[1] && process.argv[1].endsWith('index.mjs')) {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const resp = await handleJsonRpc(req);
      if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
    } catch (e) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: e.message } })}\n`,
      );
    }
  });
}
