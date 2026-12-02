import { PublicKey } from '@solana/web3.js';
import type {
  AgentRunReport,
  AppSettings,
  AuditedPoolAsset,
  GroundedClaim,
  MissionId,
  ProvenanceCitation,
  SentinelAlert,
  SentinelRules,
  ToolCallTrace,
} from './types';

export const DEFAULT_SOLANA_RPC = 'https://solana.publicnode.com';
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const CG_PUB = 'https://api.coingecko.com/api/v3';
const CG_PRO = 'https://pro-api.coingecko.com/api/v3';
const GT_PUB = 'https://api.geckoterminal.com/api/v2';

export const DEFAULT_RULES: SentinelRules = {
  minLiquidityUsd: 250_000,
  maxTurnoverRatio: 4.0,
  alertActiveAuthorities: true,
  minBuyImbalancePct: 60,
};

const REGULATED_MINTS = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
]);

const SKIP_BASE_MINTS = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
]);

export function formatUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a === 0) return '$0.00';
  if (a >= 1) return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (a >= 0.01) return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 });
  if (a >= 0.0001) return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 6, maximumFractionDigits: 6 });
  return `$${v.toFixed(8).replace(/0+$/, '')}`;
}

export function formatCompactUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  if (a >= 1_000_000) return `$${(v / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (a >= 1_000) return `$${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return formatUsd(v);
}

export function isValidMint(s: string): boolean {
  const t = s.trim();
  if (t.length < 32 || t.length > 44) return false;
  try {
    new PublicKey(t);
    return true;
  } catch {
    return false;
  }
}

/** Pure, unit-tested rule evaluator producing citation-linked sentinel alerts. */
export function evaluateSentinelAlerts(
  assets: AuditedPoolAsset[],
  rules: SentinelRules,
  cgCitationId: string,
  solCitationId: string,
): SentinelAlert[] {
  const alerts: SentinelAlert[] = [];
  for (const a of assets) {
    const isReg = REGULATED_MINTS.has(a.mint);
    if (rules.alertActiveAuthorities && !isReg && (a.mintAuthorityActive || a.freezeAuthorityActive)) {
      const flags = [
        a.mintAuthorityActive ? 'Mint Authority' : null,
        a.freezeAuthorityActive ? 'Freeze Authority' : null,
      ]
        .filter(Boolean)
        .join(' & ');
      alerts.push({
        id: `auth-${a.mint}`,
        severity: 'critical',
        rule: 'ONCHAIN_AUTHORITY_RISK',
        assetSymbol: a.symbol,
        mint: a.mint,
        messageEn: `${a.symbol} has active ${flags} on Solana Mainnet — issuer can inflate supply or freeze holder accounts.`,
        messageZh: `${a.symbol} 在 Solana 主网上仍开启 ${flags}，发行方可能增发或冻结持币账户。`,
        citationIds: [solCitationId, cgCitationId],
      });
    }

    if (a.reserveUsd < rules.minLiquidityUsd) {
      alerts.push({
        id: `liq-${a.mint}`,
        severity: a.reserveUsd < 50_000 ? 'critical' : 'warning',
        rule: 'THIN_LIQUIDITY_THRESHOLD',
        assetSymbol: a.symbol,
        mint: a.mint,
        messageEn: `${a.symbol} pool liquidity (${formatCompactUsd(a.reserveUsd)}) is below your ${formatCompactUsd(rules.minLiquidityUsd)} sentinel floor.`,
        messageZh: `${a.symbol} 资金池深度（${formatCompactUsd(a.reserveUsd)}）低于你设定的 ${formatCompactUsd(rules.minLiquidityUsd)} 安全下限。`,
        citationIds: [cgCitationId],
      });
    }

    if (a.turnoverRatio >= rules.maxTurnoverRatio) {
      alerts.push({
        id: `turn-${a.mint}`,
        severity: 'warning',
        rule: 'HIGH_TURNOVER_SPIKE',
        assetSymbol: a.symbol,
        mint: a.mint,
        messageEn: `${a.symbol} 24h volume/liquidity turnover hit ${a.turnoverRatio.toFixed(1)}× (${formatCompactUsd(a.volume24hUsd)} on ${formatCompactUsd(a.reserveUsd)} pool) — elevated volatility/churn.`,
        messageZh: `${a.symbol} 24 小时换手率达 ${a.turnoverRatio.toFixed(1)}×（${formatCompactUsd(a.reserveUsd)} 池子跑出 ${formatCompactUsd(a.volume24hUsd)} 成交），波动与刷量风险偏高。`,
        citationIds: [cgCitationId],
      });
    }

    if (a.buyFlowPct >= rules.minBuyImbalancePct) {
      alerts.push({
        id: `flow-${a.mint}`,
        severity: 'info',
        rule: 'BUY_FLOW_IMBALANCE',
        assetSymbol: a.symbol,
        mint: a.mint,
        messageEn: `${a.symbol} shows ${a.buyFlowPct.toFixed(0)}% buy-side transaction dominance over the past 24h on ${a.dex}.`,
        messageZh: `${a.symbol} 过去 24 小时在 ${a.dex} 上买单占比达 ${a.buyFlowPct.toFixed(0)}%，资金净流入明显。`,
        citationIds: [cgCitationId],
      });
    }
  }
  const order = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Pure, unit-tested grounded claim generator — every claim MUST carry >= 1 live citation ID. */
export function synthesizeGroundedClaims(
  solPriceUsd: number,
  solChange24h: number | null,
  solanaSlot: number | null,
  assets: AuditedPoolAsset[],
  alerts: SentinelAlert[],
  solCit: string,
  poolCit: string,
  rpcCit: string,
): GroundedClaim[] {
  const claims: GroundedClaim[] = [];
  const chg = solChange24h !== null ? `${solChange24h >= 0 ? '+' : ''}${solChange24h.toFixed(2)}%` : 'N/A';

  claims.push({
    id: 'claim-sol-regime',
    category: 'market',
    textEn: `Solana (SOL) is trading at ${formatUsd(solPriceUsd)} (${chg} 24h) as of Mainnet slot ${solanaSlot?.toLocaleString() ?? 'live'}.`,
    textZh: `Solana (SOL) 当前现价 ${formatUsd(solPriceUsd)}（24h ${chg}），已同步至 Solana 主网最新区块高度 ${solanaSlot?.toLocaleString() ?? '实时'}。`,
    citationIds: [solCit, rpcCit],
  });

  if (assets.length > 0) {
    const deepest = [...assets].sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
    const fastest = [...assets].sort((a, b) => b.turnoverRatio - a.turnoverRatio)[0];
    const verifiedClean = assets.filter(
      (a) => a.mintAuthorityActive === false && a.freezeAuthorityActive === false,
    ).length;

    claims.push({
      id: 'claim-depth-leader',
      category: 'liquidity',
      textEn: `Deepest liquidity in this scan: ${deepest.symbol} on ${deepest.dex} with ${formatCompactUsd(deepest.reserveUsd)} pool depth and ${formatCompactUsd(deepest.volume24hUsd)} 24h volume.`,
      textZh: `本次扫描资金池最深的标的是 ${deepest.symbol}（${deepest.dex}），池深 ${formatCompactUsd(deepest.reserveUsd)}，24 小时成交 ${formatCompactUsd(deepest.volume24hUsd)}。`,
      citationIds: [poolCit],
    });

    claims.push({
      id: 'claim-onchain-audit',
      category: 'risk',
      textEn: `On-chain Solana Mainnet SPL Mint verification confirmed ${verifiedClean} of ${assets.length} scanned tokens have both Mint and Freeze authorities revoked.`,
      textZh: `Solana 主网逐个合约实测：本次扫描的 ${assets.length} 个代币中，有 ${verifiedClean} 个已同时永久销毁增发与冻结权限。`,
      citationIds: [rpcCit],
    });

    claims.push({
      id: 'claim-turnover-flow',
      category: 'flow',
      textEn: `Highest capital turnover: ${fastest.symbol} at ${fastest.turnoverRatio.toFixed(2)}× (24h volume / reserve) with ${fastest.buyFlowPct.toFixed(0)}% buy-side transaction flow.`,
      textZh: `换手最剧烈的标的是 ${fastest.symbol}，24h 成交/池深比达 ${fastest.turnoverRatio.toFixed(2)}×，买单占比 ${fastest.buyFlowPct.toFixed(0)}%。`,
      citationIds: [poolCit],
    });
  }

  const critCount = alerts.filter((a) => a.severity === 'critical').length;
  const warnCount = alerts.filter((a) => a.severity === 'warning').length;
  claims.push({
    id: 'claim-action-verdict',
    category: 'action',
    textEn:
      critCount > 0
        ? `Sentinel flagged ${critCount} critical and ${warnCount} warning condition(s). Pause automated execution on flagged mints until authorities or liquidity improve.`
        : `Zero critical contract-authority or ultra-thin pool alerts triggered across this batch (${warnCount} advisory warning(s)).`,
    textZh:
      critCount > 0
        ? `哨兵规则触发了 ${critCount} 条高危红灯与 ${warnCount} 条预警，建议暂停对红灯标的的自动化交互，先核验权限与深度。`
        : `本轮扫描未触发任何高危权限或极浅池红灯（仅 ${warnCount} 条常规提醒）。`,
    citationIds: [poolCit, rpcCit],
  });

  return claims;
}

export function exportGroundedMarkdown(report: AgentRunReport, lang: 'en' | 'zh'): string {
  const lines = [
    `# TraceAgent Grounded Briefing — ${lang === 'zh' ? report.missionLabelZh : report.missionLabelEn}`,
    `- Run ID: \`${report.runId}\` | Executed: \`${report.executedAt}\` | Solana Slot: \`${report.solanaSlot ?? 'N/A'}\``,
    '',
    '## Grounded Findings (Every Figure Cited)',
    ...report.claims.map(
      (c) => `- ${lang === 'zh' ? c.textZh : c.textEn} ${c.citationIds.map((id) => `\`[${id}]\``).join(' ')}`,
    ),
    '',
    '## Triggered Sentinel Alerts',
    ...(report.alerts.length === 0
      ? ['- None']
      : report.alerts.map(
          (a) =>
            `- **[${a.severity.toUpperCase()}] ${a.assetSymbol}**: ${lang === 'zh' ? a.messageZh : a.messageEn} ${a.citationIds.map((id) => `\`[${id}]\``).join(' ')}`,
        )),
    '',
    '## Provenance Sources',
    ...Object.values(report.citations).map(
      (cit) => `- **[${cit.id}]** ${cit.provider} · \`${cit.endpoint}\` · ${cit.latencyMs}ms · ${cit.fetchedAt}`,
    ),
  ];
  return lines.join('\n');
}

function getProKey(settings: AppSettings): string {
  const r = settings.coingeckoProKey.trim();
  if (r) return r;
  return (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_COINGECKO_PRO_API_KEY?.trim() || ''
  );
}

function fmtDex(id: string | undefined): string {
  if (!id) return 'Solana DEX';
  return id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Run one full live autonomous agent cycle with complete tool-call trace and citations. */
export async function executeAgentMission(
  missionId: MissionId,
  rules: SentinelRules,
  settings: AppSettings,
  customQuery?: string,
): Promise<AgentRunReport> {
  const startAll = performance.now();
  const proKey = getProKey(settings);
  const rpcUrl = settings.solanaRpcUrl.trim() || DEFAULT_SOLANA_RPC;

  const traces: ToolCallTrace[] = [];
  const citations: Record<string, ProvenanceCitation> = {};
  let stepNum = 1;

  const cgFetch = async <T,>(citId: string, toolName: string, path: string): Promise<T> => {
    const t0 = performance.now();
    const base = proKey ? CG_PRO : CG_PUB;
    const url = `${base}${path}`;
    const r = await fetch(url, {
      headers: { accept: 'application/json', ...(proKey ? { 'x-cg-pro-api-key': proKey } : {}) },
    });
    const ms = Math.round(performance.now() - t0);
    if (!r.ok) throw new Error(`CoinGecko HTTP ${r.status}`);
    const data = (await r.json()) as T;
    const fetchedAt = new Date().toISOString();
    citations[citId] = {
      id: citId,
      provider: 'CoinGecko API',
      endpoint: path,
      fetchedAt,
      latencyMs: ms,
      summary: `HTTP ${r.status} (${proKey ? 'Pro Analyst' : 'Public'})`,
      rawSnippet: JSON.stringify(data, null, 2).slice(0, 320),
    };
    traces.push({
      id: `tr-${stepNum}`,
      step: stepNum++,
      toolName,
      provider: 'CoinGecko API',
      status: 'ok',
      latencyMs: ms,
      citationId: citId,
      detail: `GET ${path}`,
    });
    return data;
  };

  const onchainFetch = async <T,>(citId: string, toolName: string, path: string): Promise<T> => {
    const t0 = performance.now();
    const base = proKey ? `${CG_PRO}/onchain` : GT_PUB;
    const url = `${base}${path}`;
    const r = await fetch(url, {
      headers: { accept: 'application/json', ...(proKey ? { 'x-cg-pro-api-key': proKey } : {}) },
    });
    const ms = Math.round(performance.now() - t0);
    if (!r.ok) throw new Error(`CoinGecko Onchain HTTP ${r.status}`);
    const data = (await r.json()) as T;
    const fetchedAt = new Date().toISOString();
    citations[citId] = {
      id: citId,
      provider: 'CoinGecko Onchain',
      endpoint: path,
      fetchedAt,
      latencyMs: ms,
      summary: `HTTP ${r.status} (${proKey ? 'Pro Onchain' : 'GeckoTerminal'})`,
      rawSnippet: JSON.stringify(data, null, 2).slice(0, 320),
    };
    traces.push({
      id: `tr-${stepNum}`,
      step: stepNum++,
      toolName,
      provider: 'CoinGecko Onchain',
      status: 'ok',
      latencyMs: ms,
      citationId: citId,
      detail: `GET ${path}`,
    });
    return data;
  };

  const rpcFetch = async <T,>(
    citId: string,
    toolName: string,
    method: string,
    params: unknown[],
  ): Promise<{ result: T; slot?: number }> => {
    const t0 = performance.now();
    const r = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const ms = Math.round(performance.now() - t0);
    if (!r.ok) throw new Error(`Solana RPC HTTP ${r.status}`);
    const j = (await r.json()) as { result?: T & { context?: { slot?: number } }; error?: { message?: string } };
    if (j.error) throw new Error(j.error.message || 'Solana RPC error');
    const slot = typeof j.result === 'number' ? j.result : j.result?.context?.slot;
    const fetchedAt = new Date().toISOString();
    citations[citId] = {
      id: citId,
      provider: 'Solana Mainnet RPC',
      endpoint: `${method}(${Array.isArray(params[0]) ? `${params[0].length} mints` : String(params[0] ?? '')})`,
      fetchedAt,
      latencyMs: ms,
      solanaSlot: slot,
      summary: 'Confirmed on Mainnet',
      rawSnippet: JSON.stringify(j.result, null, 2).slice(0, 320),
    };
    traces.push({
      id: `tr-${stepNum}`,
      step: stepNum++,
      toolName,
      provider: 'Solana Mainnet RPC',
      status: 'ok',
      latencyMs: ms,
      citationId: citId,
      detail: `${method} @ ${rpcUrl.replace(/^https?:\/\//, '')}`,
    });
    return { result: j.result as T, slot };
  };

  // Step 1: Fetch SOL anchor price from CoinGecko Core
  const solData = await cgFetch<{ solana?: { usd?: number; usd_24h_change?: number } }>(
    'CG-1',
    'coingecko.simple_price',
    '/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true',
  );
  const solPriceUsd = solData.solana?.usd ?? 0;
  const solChange24h =
    typeof solData.solana?.usd_24h_change === 'number' ? solData.solana.usd_24h_change : null;

  // Step 2: Fetch target Solana pools according to selected autonomous mission
  const missionMeta: Record<MissionId, { en: string; zh: string; endpoint: string; tool: string }> = {
    'sentinel-trending': {
      en: 'Trending Solana Sentinel & Authority Audit',
      zh: 'Solana 热门池全自动哨兵与权限审计',
      endpoint: '/networks/solana/trending_pools?include=base_token&page=1',
      tool: 'coingecko.onchain_trending',
    },
    'new-pool-risk': {
      en: 'Brand-New Long-Tail Pool Risk Sweep',
      zh: '刚上线长尾新池高危扫描',
      endpoint: '/networks/solana/new_pools?include=base_token&page=1',
      tool: 'coingecko.onchain_new_pools',
    },
    'turnover-alpha': {
      en: 'High-Turnover Order-Flow Discovery',
      zh: '高换手率与买盘异动扫描',
      endpoint: '/networks/solana/pools?include=base_token&page=1',
      tool: 'coingecko.onchain_top_pools',
    },
    'custom-token': {
      en: `Targeted Research Briefing: ${customQuery || 'JUP'}`,
      zh: `定向深度研报：${customQuery || 'JUP'}`,
      endpoint: `/search/pools?query=${encodeURIComponent((customQuery || 'JUP').trim())}&network=solana&include=base_token&page=1`,
      tool: 'coingecko.onchain_search',
    },
  };
  const meta = missionMeta[missionId];

  const poolResp = await onchainFetch<{
    data?: Array<{
      attributes?: {
        name?: string;
        base_token_price_usd?: string | null;
        price_change_percentage?: { h24?: string | null };
        reserve_in_usd?: string | null;
        volume_usd?: { h24?: string | null };
        transactions?: { h24?: { buys?: number; sells?: number } };
      };
      relationships?: {
        base_token?: { data?: { id?: string } };
        dex?: { data?: { id?: string } };
      };
    }>;
    included?: Array<{
      id?: string;
      type?: string;
      attributes?: { address?: string; symbol?: string; name?: string };
    }>;
  }>('CG-2', meta.tool, meta.endpoint);

  const tokenMap = new Map<string, { address: string; symbol: string; name: string }>();
  for (const inc of poolResp.included ?? []) {
    if (inc.type === 'token' && inc.id && inc.attributes?.address) {
      tokenMap.set(inc.id, {
        address: inc.attributes.address,
        symbol: (inc.attributes.symbol || 'TOKEN').toUpperCase(),
        name: inc.attributes.name || inc.attributes.symbol || 'Solana Token',
      });
    }
  }

  const seen = new Set<string>();
  const prelim: AuditedPoolAsset[] = [];
  for (const p of poolResp.data ?? []) {
    const baseId = p.relationships?.base_token?.data?.id;
    if (!baseId) continue;
    const tInfo = tokenMap.get(baseId);
    const mint = tInfo?.address || baseId.replace(/^solana_/, '');
    if (!mint || !isValidMint(mint) || seen.has(mint)) continue;
    if (missionId !== 'custom-token' && SKIP_BASE_MINTS.has(mint)) continue;
    seen.add(mint);

    const reserveUsd = Number(p.attributes?.reserve_in_usd ?? 0) || 0;
    const volume24hUsd = Number(p.attributes?.volume_usd?.h24 ?? 0) || 0;
    const buys = Number(p.attributes?.transactions?.h24?.buys ?? 0) || 0;
    const sells = Number(p.attributes?.transactions?.h24?.sells ?? 0) || 0;
    const tot = buys + sells;

    prelim.push({
      mint,
      symbol: tInfo?.symbol || (p.attributes?.name?.split('/')[0]?.trim() || 'TOKEN').toUpperCase(),
      name: tInfo?.name || 'Solana Token',
      dex: fmtDex(p.relationships?.dex?.data?.id),
      priceUsd: Number(p.attributes?.base_token_price_usd ?? 0) || 0,
      change24h:
        p.attributes?.price_change_percentage?.h24 !== undefined &&
        p.attributes?.price_change_percentage?.h24 !== null
          ? Number(p.attributes.price_change_percentage.h24)
          : null,
      reserveUsd,
      volume24hUsd,
      turnoverRatio: reserveUsd > 0 ? volume24hUsd / reserveUsd : 0,
      buyFlowPct: tot > 0 ? (buys / tot) * 100 : 50,
      mintAuthorityActive: null,
      freezeAuthorityActive: null,
      tokenProgram: 'Unknown',
    });
    if (prelim.length >= 6) break;
  }

  // Step 3: Batch-verify live Solana Mainnet Mint & Freeze authorities via getMultipleAccounts(jsonParsed)
  let solanaSlot: number | null = null;
  if (prelim.length > 0) {
    const rpcRes = await rpcFetch<{
      context?: { slot?: number };
      value: Array<{
        owner?: string;
        data?: { parsed?: { info?: { mintAuthority?: string | null; freezeAuthority?: string | null } } };
      } | null>;
    }>('SOL-1', 'solana.getMultipleAccounts', 'getMultipleAccounts', [
      prelim.map((a) => a.mint),
      { encoding: 'jsonParsed' },
    ]);
    solanaSlot = rpcRes.slot ?? rpcRes.result?.context?.slot ?? null;
    const values = rpcRes.result?.value ?? [];
    prelim.forEach((asset, i) => {
      const acct = values[i];
      const info = acct?.data?.parsed?.info;
      if (info) {
        asset.mintAuthorityActive = Boolean(info.mintAuthority);
        asset.freezeAuthorityActive = Boolean(info.freezeAuthority);
        asset.tokenProgram = acct?.owner === TOKEN_2022 ? 'Token-2022' : 'SPL Token';
      }
    });
  } else {
    const slotRes = await rpcFetch<number>('SOL-1', 'solana.getSlot', 'getSlot', []);
    solanaSlot = slotRes.result ?? null;
  }

  // Step 4: Evaluate autonomous rules & synthesize strictly cited findings
  const alerts = evaluateSentinelAlerts(prelim, rules, 'CG-2', 'SOL-1');
  const claims = synthesizeGroundedClaims(
    solPriceUsd,
    solChange24h,
    solanaSlot,
    prelim,
    alerts,
    'CG-1',
    'CG-2',
    'SOL-1',
  );

  return {
    runId: `run-${Date.now().toString(36)}`,
    missionId,
    missionLabelEn: meta.en,
    missionLabelZh: meta.zh,
    executedAt: new Date().toISOString(),
    totalLatencyMs: Math.round(performance.now() - startAll),
    solanaSlot,
    solPriceUsd,
    solChange24h,
    assets: prelim,
    alerts,
    claims,
    traces,
    citations,
  };
}
