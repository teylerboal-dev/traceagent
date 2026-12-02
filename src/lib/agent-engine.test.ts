import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  evaluateSentinelAlerts,
  exportGroundedMarkdown,
  synthesizeGroundedClaims,
} from './agent-engine';
import type { AgentRunReport, AuditedPoolAsset } from './types';
import { handleJsonRpc, MCP_TOOLS } from '../../mcp-server/index.mjs';

const sampleAssets: AuditedPoolAsset[] = [
  {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    dex: 'Meteora',
    priceUsd: 0.00000215,
    change24h: -2.1,
    reserveUsd: 1_450_000,
    volume24hUsd: 4_100_000,
    turnoverRatio: 2.83,
    buyFlowPct: 54,
    mintAuthorityActive: false,
    freezeAuthorityActive: false,
    tokenProgram: 'SPL Token',
  },
  {
    mint: '11111111111111111111111111111111',
    symbol: 'RUGX',
    name: 'Thin Risk Token',
    dex: 'PumpSwap',
    priceUsd: 0.004,
    change24h: 88,
    reserveUsd: 18_000,
    volume24hUsd: 140_000,
    turnoverRatio: 7.78,
    buyFlowPct: 71,
    mintAuthorityActive: true,
    freezeAuthorityActive: true,
    tokenProgram: 'Token-2022',
  },
];

describe('TraceAgent autonomous sentinel rules & provenance grounding', () => {
  it('flags active authorities, thin liquidity, high turnover, and buy imbalance with citations', () => {
    const alerts = evaluateSentinelAlerts(sampleAssets, DEFAULT_RULES, 'CG-2', 'SOL-1');
    const rulesHit = alerts.map((a) => a.rule);
    expect(rulesHit).toContain('ONCHAIN_AUTHORITY_RISK');
    expect(rulesHit).toContain('THIN_LIQUIDITY_THRESHOLD');
    expect(rulesHit).toContain('HIGH_TURNOVER_SPIKE');
    expect(rulesHit).toContain('BUY_FLOW_IMBALANCE');
    expect(alerts[0].severity).toBe('critical');
    expect(alerts.every((a) => a.citationIds.length > 0)).toBe(true);
  });

  it('guarantees every synthesized briefing claim carries >= 1 valid provenance citation', () => {
    const alerts = evaluateSentinelAlerts(sampleAssets, DEFAULT_RULES, 'CG-2', 'SOL-1');
    const claims = synthesizeGroundedClaims(
      72.5,
      -1.2,
      476_500_000,
      sampleAssets,
      alerts,
      'CG-1',
      'CG-2',
      'SOL-1',
    );
    expect(claims.length).toBeGreaterThanOrEqual(4);
    expect(claims.every((c) => c.citationIds.length >= 1)).toBe(true);
    expect(claims[0].textEn).toContain('$72.50');
    expect(claims[2].textEn).toContain('1 of 2');
  });

  it('exports a clean citation-tagged Markdown dossier', () => {
    const alerts = evaluateSentinelAlerts(sampleAssets, DEFAULT_RULES, 'CG-2', 'SOL-1');
    const claims = synthesizeGroundedClaims(72.5, -1.2, 476_500_000, sampleAssets, alerts, 'CG-1', 'CG-2', 'SOL-1');
    const report: AgentRunReport = {
      runId: 'run-test',
      missionId: 'sentinel-trending',
      missionLabelEn: 'Trending Sentinel',
      missionLabelZh: '热门哨兵',
      executedAt: '2026-12-02T10:00:00Z',
      totalLatencyMs: 620,
      solanaSlot: 476_500_000,
      solPriceUsd: 72.5,
      solChange24h: -1.2,
      assets: sampleAssets,
      alerts,
      claims,
      traces: [],
      citations: {
        'CG-1': {
          id: 'CG-1',
          provider: 'CoinGecko API',
          endpoint: '/simple/price',
          fetchedAt: '2026-12-02T10:00:00Z',
          latencyMs: 120,
          summary: 'HTTP 200',
          rawSnippet: '{}',
        },
      },
    };
    const md = exportGroundedMarkdown(report, 'en');
    expect(md).toContain('[CG-1]');
    expect(md).toContain('RUGX');
  });
});

describe('TraceAgent stdio MCP server protocol', () => {
  it('handles MCP initialize and tools/list returning all 4 grounded Solana tools', async () => {
    const init = await handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    expect(init?.result?.serverInfo?.name).toBe('traceagent-solana-mcp');

    const listed = await handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    expect(listed?.result?.tools).toHaveLength(MCP_TOOLS.length);
    expect(listed?.result?.tools?.map((t: { name: string }) => t.name)).toContain('solana_sentinel_scan');
  });
});
