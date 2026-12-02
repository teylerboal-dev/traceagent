import type { Lang, MissionId } from './types';

export interface CopyBundle {
  tagline: string;
  autoLoopLabel: string;
  autoOff: string;
  runCycle: string;
  running: string;
  apiSettings: string;
  cgKeyLabel: string;
  cgKeyPlaceholder: string;
  rpcLabel: string;
  saveSettings: string;
  settingsSaved: string;
  missionSection: string;
  missions: Record<MissionId, { title: string; desc: string }>;
  customPlaceholder: string;
  customRun: string;
  rulesTitle: string;
  ruleMinLiq: string;
  ruleMaxTurn: string;
  ruleBuyFlow: string;
  ruleAuth: string;
  on: string;
  off: string;
  briefingTitle: string;
  groundedBadge: string;
  copyMd: string;
  copiedMd: string;
  alertsTitle: string;
  noAlerts: string;
  tableTitle: string;
  colAsset: string;
  colPrice: string;
  colLiquidity: string;
  colTurnover: string;
  colBuyFlow: string;
  colAuthority: string;
  revoked: string;
  activeMint: string;
  activeFreeze: string;
  unverified: string;
  mcpTitle: string;
  mcpDesc: string;
  copyMcp: string;
  copiedMcp: string;
  inspectorTitle: string;
  inspectorHint: string;
  endpointLabel: string;
  fetchedAtLabel: string;
  latencyLabel: string;
  slotLabel: string;
  rawEvidenceLabel: string;
  traceTitle: string;
  historyTitle: string;
  historyEmpty: string;
  nextCycleIn: string;
  catLabels: Record<'market' | 'liquidity' | 'risk' | 'flow' | 'action', string>;
  severityLabels: Record<'critical' | 'warning' | 'info', string>;
  footerNote: string;
  retryBtn: string;
  loadingStep: string;
  clickCitationHint: string;
  criticalCount: string;
  warningCount: string;
  assetsAudited: string;
  citationsVerified: string;
}

export const COPY: Record<Lang, CopyBundle> = {
  en: {
    tagline:
      'Autonomous Solana monitoring agent & local MCP server — every claim and alert is bound to live CoinGecko market feeds and Solana Mainnet RPC citations.',
    autoLoopLabel: 'Auto-Loop',
    autoOff: 'Manual',
    runCycle: 'Run Cycle',
    running: 'Running...',
    apiSettings: 'API',
    cgKeyLabel: 'CoinGecko Pro API Key (optional)',
    cgKeyPlaceholder: 'CG-... (leave blank for public live endpoints)',
    rpcLabel: 'Solana Mainnet RPC',
    saveSettings: 'Apply',
    settingsSaved: 'Applied',
    missionSection: 'Autonomous Missions',
    missions: {
      'sentinel-trending': {
        title: 'Trending Sentinel & Authority Audit',
        desc: 'Scans live trending Solana pools and verifies Mint/Freeze authorities on Mainnet.',
      },
      'new-pool-risk': {
        title: 'New Long-Tail Pool Risk Sweep',
        desc: 'Audits freshly created long-tail pools for active issuer keys and thin liquidity.',
      },
      'turnover-alpha': {
        title: 'High-Turnover Order-Flow Scan',
        desc: 'Tracks volume/liquidity velocity and 24h buy-side transaction dominance.',
      },
      'custom-token': {
        title: 'Targeted Token Research',
        desc: 'Run a cited research dossier on any Solana ticker or SPL mint address.',
      },
    },
    customPlaceholder: 'Enter symbol or mint (e.g. BONK, JUP, WIF, or mint address)...',
    customRun: 'Research',
    rulesTitle: 'Sentinel Policy Rules (Live Re-Evaluation)',
    ruleMinLiq: 'Min Liquidity',
    ruleMaxTurn: 'Max Turnover',
    ruleBuyFlow: 'Buy Flow >=',
    ruleAuth: 'Flag Active Authorities',
    on: 'ON',
    off: 'OFF',
    briefingTitle: 'Grounded Research Briefing',
    groundedBadge: '100% Cited · 0 Unverified Claims',
    copyMd: 'Copy Markdown',
    copiedMd: 'Copied',
    alertsTitle: 'Triggered Sentinel Alerts',
    noAlerts: 'No sentinel policy violations triggered under current thresholds.',
    tableTitle: 'Audited Solana Pools & Mainnet Contract Verification',
    colAsset: 'Token / Venue',
    colPrice: 'Price / 24h',
    colLiquidity: 'Pool Depth',
    colTurnover: '24h Vol / Churn',
    colBuyFlow: '24h Buy Flow',
    colAuthority: 'Mainnet Mint / Freeze',
    revoked: 'Revoked',
    activeMint: 'Mint Active',
    activeFreeze: 'Freeze Active',
    unverified: 'Unchecked',
    mcpTitle: 'Local MCP Server (stdio JSON-RPC 2.0)',
    mcpDesc:
      'Connect Claude Desktop, Cursor, or any MCP-compatible agent runtime directly to TraceAgent’s 4 grounded Solana + CoinGecko tools.',
    copyMcp: 'Copy Config',
    copiedMcp: 'Copied',
    inspectorTitle: 'Provenance Inspector',
    inspectorHint: 'Click any [CG-1] or [SOL-1] citation tag to inspect exact live source telemetry.',
    endpointLabel: 'Endpoint',
    fetchedAtLabel: 'Timestamp',
    latencyLabel: 'Latency',
    slotLabel: 'Solana Slot',
    rawEvidenceLabel: 'Live Payload Excerpt',
    traceTitle: 'Agent Tool-Call Trace',
    historyTitle: 'Autonomous Cycle Log',
    historyEmpty: 'Completed cycles appear here.',
    nextCycleIn: 'Next cycle in',
    catLabels: {
      market: 'Market',
      liquidity: 'Pool Depth',
      risk: 'On-Chain Risk',
      flow: 'Order Flow',
      action: 'Sentinel Verdict',
    },
    severityLabels: {
      critical: 'CRITICAL',
      warning: 'WARNING',
      info: 'SIGNAL',
    },
    footerNote:
      'Data grounded in CoinGecko API, CoinGecko Onchain (GeckoTerminal), and Solana Mainnet RPC. Informational telemetry only, not financial advice.',
    retryBtn: 'Retry Cycle',
    loadingStep: 'Executing multi-step CoinGecko + Solana Mainnet RPC verification...',
    clickCitationHint: 'Click any citation pill to inspect raw response',
    criticalCount: 'Critical Alerts',
    warningCount: 'Warnings',
    assetsAudited: 'Pools Verified',
    citationsVerified: 'Live Citations',
  },
  zh: {
    tagline:
      'Solana 全自动链上哨兵与本地 MCP 服务器 —— 每一条结论与告警都绑定实时 CoinGecko 行情与 Solana 主网 RPC 证据溯源。',
    autoLoopLabel: '自动巡检',
    autoOff: '手动',
    runCycle: '立即执行巡检',
    running: '巡检中...',
    apiSettings: '接口设置',
    cgKeyLabel: 'CoinGecko Pro Key（可选）',
    cgKeyPlaceholder: 'CG-...（留空默认直连实时公开接口）',
    rpcLabel: 'Solana 主网 RPC 节点',
    saveSettings: '应用',
    settingsSaved: '已应用',
    missionSection: '自动化任务模式',
    missions: {
      'sentinel-trending': {
        title: '热门池全自动哨兵与权限审计',
        desc: '扫描 Solana 实时热门资金池，并在主网上逐一核验增发与冻结权限。',
      },
      'new-pool-risk': {
        title: '刚上线长尾新池高危扫描',
        desc: '巡检最新创建的长尾代币池，第一时间揪出未销毁权限与浅池风险。',
      },
      'turnover-alpha': {
        title: '高换手率与买盘异动扫描',
        desc: '监控 24 小时成交/池深换手倍率及买单占比异动。',
      },
      'custom-token': {
        title: '定向代币深度研报',
        desc: '输入任意 Solana 代币代码或合约地址，生成带完整溯源引用的研报。',
      },
    },
    customPlaceholder: '输入代币符号或 Mint 地址（如 BONK、JUP、WIF）...',
    customRun: '生成研报',
    rulesTitle: '哨兵风控规则（拖动即实时重算告警）',
    ruleMinLiq: '最低安全池深',
    ruleMaxTurn: '高换手预警阈值',
    ruleBuyFlow: '买单占比 >=',
    ruleAuth: '拦截未销毁权限',
    on: '开启',
    off: '关闭',
    briefingTitle: '可溯源研报结论（零幻觉）',
    groundedBadge: '100% 绑定实证 · 0 无依据结论',
    copyMd: '复制 Markdown 研报',
    copiedMd: '已复制',
    alertsTitle: '触发的哨兵告警',
    noAlerts: '当前风控阈值下未触发任何告警。',
    tableTitle: '已审计 Solana 资金池与主网合约权限矩阵',
    colAsset: '代币 / 交易所',
    colPrice: '现价 / 24h',
    colLiquidity: '资金池深度',
    colTurnover: '24h 成交 / 换手',
    colBuyFlow: '24h 买盘占比',
    colAuthority: '主网增发 / 冻结权限',
    revoked: '已双销毁',
    activeMint: '可增发',
    activeFreeze: '可冻结',
    unverified: '未核验',
    mcpTitle: '本地 MCP 服务器（stdio JSON-RPC 2.0）',
    mcpDesc:
      '可直接接入 Claude Desktop、Cursor 或任意支持 MCP 协议的 AI Agent，调用 4 个带证据链的 Solana + CoinGecko 工具。',
    copyMcp: '复制 MCP 配置',
    copiedMcp: '已复制',
    inspectorTitle: '实时证据溯源检查器',
    inspectorHint: '点击页面任意 [CG-1] 或 [SOL-1] 引用标签，查看对应实时接口原始返回数据。',
    endpointLabel: '调用接口',
    fetchedAtLabel: '抓取时间',
    latencyLabel: '响应耗时',
    slotLabel: 'Solana 区块高度',
    rawEvidenceLabel: '实时原始返回片段',
    traceTitle: 'Agent 工具调用链路',
    historyTitle: '自动巡检历史记录',
    historyEmpty: '每次巡检完成后会记录在此处。',
    nextCycleIn: '距离下次自动巡检',
    catLabels: {
      market: '市场行情',
      liquidity: '资金池深',
      risk: '链上风控',
      flow: '资金流向',
      action: '哨兵建议',
    },
    severityLabels: {
      critical: '高危红灯',
      warning: '风险预警',
      info: '资金信号',
    },
    footerNote:
      '所有数据实时取自 CoinGecko API、CoinGecko Onchain (GeckoTerminal) 及 Solana 主网 RPC。仅供链上监控与研究参考，不构成投资建议。',
    retryBtn: '重试本轮巡检',
    loadingStep: '正在执行 CoinGecko 行情抓取与 Solana 主网权限逐个核验...',
    clickCitationHint: '点击任意编号标签可核查原始接口返回',
    criticalCount: '高危红灯',
    warningCount: '预警项',
    assetsAudited: '已核验资金池',
    citationsVerified: '实时证据源',
  },
};

export const MCP_TOOLS = [
  {
    name: 'solana_sentinel_scan',
    descEn: 'Autonomous scan of trending/new/top Solana pools with live SPL Mint & Freeze verification.',
    descZh: '自动扫描热门/新池/头部 Solana 池，并实时核验主网增发与冻结权限。',
  },
  {
    name: 'token_grounded_brief',
    descEn: 'Cited deep-dive dossier for any Solana token symbol or SPL mint address.',
    descZh: '按符号或合约地址输出带逐条来源引用的 Solana 代币深度简报。',
  },
  {
    name: 'solana_mint_authority_verify',
    descEn: 'Direct Solana Mainnet RPC check for Mint Authority, Freeze Authority & Token-2022.',
    descZh: '直连 Solana 主网 RPC 核查合约的增发权限、冻结权限与 Token-2022 扩展。',
  },
  {
    name: 'long_tail_anomaly_detector',
    descEn: 'Detects extreme volume/liquidity churn spikes and buy-flow imbalances.',
    descZh: '检测长尾代币异常换手倍率飙升与买盘失衡异动。',
  },
];

export const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "traceagent-solana": {
      "command": "node",
      "args": ["./mcp-server/index.mjs"],
      "env": {
        "SOLANA_RPC_URL": "https://solana.publicnode.com"
      }
    }
  }
}`;
