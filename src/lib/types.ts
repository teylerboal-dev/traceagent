export type Lang = 'en' | 'zh';
export type MissionId = 'sentinel-trending' | 'new-pool-risk' | 'turnover-alpha' | 'custom-token';
export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface AppSettings {
  coingeckoProKey: string;
  solanaRpcUrl: string;
}

export interface SentinelRules {
  minLiquidityUsd: number;
  maxTurnoverRatio: number;
  alertActiveAuthorities: boolean;
  minBuyImbalancePct: number;
}

export interface ProvenanceCitation {
  id: string; // e.g. CG-1, SOL-1
  provider: 'CoinGecko API' | 'CoinGecko Onchain' | 'Solana Mainnet RPC';
  endpoint: string;
  fetchedAt: string;
  latencyMs: number;
  solanaSlot?: number;
  summary: string;
  rawSnippet: string;
}

export interface ToolCallTrace {
  id: string;
  step: number;
  toolName: string;
  provider: 'CoinGecko API' | 'CoinGecko Onchain' | 'Solana Mainnet RPC';
  status: 'ok' | 'fallback' | 'error';
  latencyMs: number;
  citationId: string;
  detail: string;
}

export interface AuditedPoolAsset {
  mint: string;
  symbol: string;
  name: string;
  dex: string;
  priceUsd: number;
  change24h: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  turnoverRatio: number;
  buyFlowPct: number;
  mintAuthorityActive: boolean | null;
  freezeAuthorityActive: boolean | null;
  tokenProgram: 'SPL Token' | 'Token-2022' | 'Unknown';
}

export interface SentinelAlert {
  id: string;
  severity: AlertSeverity;
  rule: string;
  assetSymbol: string;
  mint: string;
  messageEn: string;
  messageZh: string;
  citationIds: string[];
}

export interface GroundedClaim {
  id: string;
  category: 'market' | 'liquidity' | 'risk' | 'flow' | 'action';
  textEn: string;
  textZh: string;
  citationIds: string[];
}

export interface AgentRunReport {
  runId: string;
  missionId: MissionId;
  missionLabelEn: string;
  missionLabelZh: string;
  executedAt: string;
  totalLatencyMs: number;
  solanaSlot: number | null;
  solPriceUsd: number;
  solChange24h: number | null;
  assets: AuditedPoolAsset[];
  alerts: SentinelAlert[];
  claims: GroundedClaim[];
  traces: ToolCallTrace[];
  citations: Record<string, ProvenanceCitation>;
}
