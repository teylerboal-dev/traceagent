import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Database,
  Play,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  DEFAULT_RULES,
  DEFAULT_SOLANA_RPC,
  evaluateSentinelAlerts,
  executeAgentMission,
  exportGroundedMarkdown,
  formatCompactUsd,
  formatUsd,
  synthesizeGroundedClaims,
} from './lib/agent-engine';
import { COPY, MCP_CONFIG_SNIPPET, MCP_TOOLS } from './lib/i18n';
import type {
  AgentRunReport,
  AppSettings,
  Lang,
  MissionId,
  SentinelRules,
} from './lib/types';

const SETTINGS_KEY = 'traceagent_settings_v1';
const LANG_KEY = 'traceagent_lang_v1';

const MISSIONS: MissionId[] = [
  'sentinel-trending',
  'new-pool-risk',
  'turnover-alpha',
  'custom-token',
];

function getInitialLang(): Lang {
  try {
    const qs = new URLSearchParams(window.location.search).get('lang');
    if (qs === 'zh' || qs === 'en') return qs;
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function getInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        coingeckoProKey: parsed.coingeckoProKey ?? '',
        solanaRpcUrl: parsed.solanaRpcUrl || DEFAULT_SOLANA_RPC,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { coingeckoProKey: '', solanaRpcUrl: DEFAULT_SOLANA_RPC };
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [settings, setSettings] = useState<AppSettings>(getInitialSettings);
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);
  const [showSettings, setShowSettings] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const [mission, setMission] = useState<MissionId>('sentinel-trending');
  const [customQuery, setCustomQuery] = useState('BONK');
  const [rules, setRules] = useState<SentinelRules>(DEFAULT_RULES);

  const [autoIntervalSec, setAutoIntervalSec] = useState<0 | 30 | 60>(0);
  const [countdownSec, setCountdownSec] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AgentRunReport | null>(null);
  const [history, setHistory] = useState<AgentRunReport[]>([]);
  const [activeCitId, setActiveCitId] = useState<string>('SOL-1');

  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const runningRef = useRef(false);
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  const t = COPY[lang];

  const toggleLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  };

  const runMission = useCallback(
    async (targetMission: MissionId, queryOverride?: string, settingsOverride?: AppSettings) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const res = await executeAgentMission(
          targetMission,
          rulesRef.current,
          settingsOverride ?? settings,
          targetMission === 'custom-token' ? (queryOverride ?? customQuery) : undefined,
        );
        setReport(res);
        setHistory((prev) => [res, ...prev].slice(0, 6));
        setActiveCitId((prev) => (res.citations[prev] ? prev : Object.keys(res.citations)[0] || 'CG-1'));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Agent cycle failed');
      } finally {
        runningRef.current = false;
        setLoading(false);
      }
    },
    [customQuery, settings],
  );

  // Initial autonomous sentinel run on mount
  useEffect(() => {
    void runMission('sentinel-trending');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autonomous scheduled loop timer (30s or 60s)
  useEffect(() => {
    if (autoIntervalSec === 0) {
      setCountdownSec(0);
      return;
    }
    setCountdownSec(autoIntervalSec);
    const id = window.setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          void runMission(mission);
          return autoIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoIntervalSec, mission, runMission]);

  // Live zero-latency rule re-evaluation whenever sentinel thresholds change
  const liveEvaluated = useMemo(() => {
    if (!report) return null;
    const alerts = evaluateSentinelAlerts(report.assets, rules, 'CG-2', 'SOL-1');
    const claims = synthesizeGroundedClaims(
      report.solPriceUsd,
      report.solChange24h,
      report.solanaSlot,
      report.assets,
      alerts,
      'CG-1',
      'CG-2',
      'SOL-1',
    );
    return { ...report, alerts, claims };
  }, [report, rules]);

  const activeCitation =
    liveEvaluated?.citations[activeCitId] ??
    (liveEvaluated ? Object.values(liveEvaluated.citations)[0] : null);

  const criticalCount = liveEvaluated?.alerts.filter((a) => a.severity === 'critical').length ?? 0;
  const warningCount = liveEvaluated?.alerts.filter((a) => a.severity === 'warning').length ?? 0;
  const signalCount = liveEvaluated?.alerts.filter((a) => a.severity === 'info').length ?? 0;
  const citationCount = liveEvaluated ? Object.keys(liveEvaluated.citations).length : 0;

  const handleSelectMission = (m: MissionId) => {
    setMission(m);
    if (m !== 'custom-token') {
      void runMission(m);
    }
  };

  const handleApplySettings = () => {
    const cleaned: AppSettings = {
      coingeckoProKey: draftSettings.coingeckoProKey.trim(),
      solanaRpcUrl: draftSettings.solanaRpcUrl.trim() || DEFAULT_SOLANA_RPC,
    };
    setSettings(cleaned);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(cleaned));
    } catch {
      // ignore
    }
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
    void runMission(mission, undefined, cleaned);
  };

  const handleCopyMarkdown = async () => {
    if (!liveEvaluated) return;
    const md = exportGroundedMarkdown(liveEvaluated, lang);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      // clipboard fallback for headless environments
    }
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  };

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG_SNIPPET);
    } catch {
      // ignore
    }
    setCopiedMcp(true);
    window.setTimeout(() => setCopiedMcp(false), 1800);
  };

  return (
    <div>
      {/* Topbar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="brand">
              <div className="brand-mark" aria-hidden="true">
                <Activity size={16} strokeWidth={2.2} />
              </div>
              <span className="brand-name">TraceAgent</span>
            </div>

            {liveEvaluated && (
              <div className="telemetry-strip mono">
                <span className="telemetry-item">
                  <span className="telemetry-dot" />
                  SOL {formatUsd(liveEvaluated.solPriceUsd)}
                  {liveEvaluated.solChange24h !== null && (
                    <span className={liveEvaluated.solChange24h >= 0 ? 'chg-pos' : 'chg-neg'}>
                      ({liveEvaluated.solChange24h >= 0 ? '+' : ''}
                      {liveEvaluated.solChange24h.toFixed(2)}%)
                    </span>
                  )}
                </span>
                <span className="telemetry-item">
                  Slot {liveEvaluated.solanaSlot?.toLocaleString() ?? 'live'}
                </span>
                <span className="telemetry-item">
                  Cycle {(liveEvaluated.totalLatencyMs / 1000).toFixed(2)}s
                </span>
              </div>
            )}
          </div>

          <div className="topbar-controls">
            <div className="loop-group" role="group" aria-label={t.autoLoopLabel}>
              <span className="loop-label">{t.autoLoopLabel}</span>
              {([0, 30, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`seg-btn ${autoIntervalSec === sec ? 'active' : ''}`}
                  onClick={() => setAutoIntervalSec(sec)}
                >
                  {sec === 0 ? t.autoOff : `${sec}s`}
                </button>
              ))}
            </div>

            {autoIntervalSec > 0 && (
              <span className="countdown-pill" data-testid="auto-countdown">
                {t.nextCycleIn} {countdownSec}s
              </span>
            )}

            <button
              type="button"
              className="btn btn-primary"
              disabled={loading}
              onClick={() => void runMission(mission)}
              data-testid="run-cycle-btn"
            >
              {loading ? <RefreshCw size={14} className="spin" /> : <Play size={14} />}
              {loading ? t.running : t.runCycle}
            </button>

            <div className="loop-group" role="group" aria-label="Language">
              <button
                type="button"
                className={`seg-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => toggleLang('en')}
                data-testid="lang-en"
              >
                EN
              </button>
              <button
                type="button"
                className={`seg-btn ${lang === 'zh' ? 'active' : ''}`}
                onClick={() => toggleLang('zh')}
                data-testid="lang-zh"
              >
                中文
              </button>
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => setShowSettings((s) => !s)}
              aria-expanded={showSettings}
              data-testid="api-settings-btn"
            >
              <Settings2 size={14} />
              {t.apiSettings}
            </button>
          </div>
        </div>
      </header>

      {/* Optional inline API Settings drawer */}
      {showSettings && (
        <div className="settings-bar">
          <div className="settings-inner">
            <div className="field">
              <label htmlFor="cg-key">{t.cgKeyLabel}</label>
              <input
                id="cg-key"
                type="password"
                className="input mono"
                value={draftSettings.coingeckoProKey}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, coingeckoProKey: e.target.value }))
                }
                placeholder={t.cgKeyPlaceholder}
              />
            </div>
            <div className="field">
              <label htmlFor="sol-rpc">{t.rpcLabel}</label>
              <input
                id="sol-rpc"
                type="text"
                className="input mono"
                value={draftSettings.solanaRpcUrl}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, solanaRpcUrl: e.target.value }))
                }
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={handleApplySettings}>
              {savedToast ? <Check size={14} /> : null}
              {savedToast ? t.settingsSaved : t.saveSettings}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="shell">
        <div className="mission-head">
          <div>
            <h1 className="mission-title">
              {liveEvaluated
                ? lang === 'zh'
                  ? liveEvaluated.missionLabelZh
                  : liveEvaluated.missionLabelEn
                : t.missions[mission].title}
            </h1>
            <p className="mission-sub">{t.tagline}</p>
          </div>

          <div className="kpi-strip">
            <div className="kpi-box">
              <span className={`kpi-val mono ${criticalCount > 0 ? 'crit' : ''}`}>
                {criticalCount}
              </span>
              <span className="kpi-lbl">{t.criticalCount}</span>
            </div>
            <div className="kpi-box">
              <span className={`kpi-val mono ${warningCount > 0 ? 'warn' : ''}`}>
                {warningCount}
              </span>
              <span className="kpi-lbl">{t.warningCount}</span>
            </div>
            <div className="kpi-box">
              <span className="kpi-val mono">{liveEvaluated?.assets.length ?? 0}</span>
              <span className="kpi-lbl">{t.assetsAudited}</span>
            </div>
            <div className="kpi-box">
              <span className="kpi-val mono accent">{citationCount}</span>
              <span className="kpi-lbl">{t.citationsVerified}</span>
            </div>
          </div>
        </div>

        {/* Mission Selector */}
        <section aria-label={t.missionSection} className="mission-grid">
          {MISSIONS.map((mId) => (
            <button
              key={mId}
              type="button"
              className={`mission-card ${mission === mId ? 'active' : ''}`}
              onClick={() => handleSelectMission(mId)}
              data-testid={`mission-${mId}`}
            >
              <div className="mission-card-top">
                <span className="mission-card-title">{t.missions[mId].title}</span>
              </div>
              <span className="mission-card-desc">{t.missions[mId].desc}</span>
            </button>
          ))}
        </section>

        {/* Targeted Token Search Input */}
        {mission === 'custom-token' && (
          <form
            className="custom-search"
            onSubmit={(e) => {
              e.preventDefault();
              void runMission('custom-token', customQuery);
            }}
          >
            <Search size={16} color="#4f46e5" />
            <input
              type="text"
              className="input mono"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder={t.customPlaceholder}
              data-testid="custom-query-input"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !customQuery.trim()}
              data-testid="custom-query-submit"
            >
              {t.customRun}
            </button>
          </form>
        )}

        {/* Sentinel Policy Rules Strip */}
        <section className="rules-strip" aria-label={t.rulesTitle}>
          <span className="rules-heading">{t.rulesTitle}</span>
          <div className="rules-controls">
            <label className="rule-item">
              <span>{t.ruleMinLiq}</span>
              <select
                className="rule-select mono"
                value={rules.minLiquidityUsd}
                onChange={(e) =>
                  setRules((prev) => ({ ...prev, minLiquidityUsd: Number(e.target.value) }))
                }
              >
                <option value={50_000}>$50K</option>
                <option value={100_000}>$100K</option>
                <option value={250_000}>$250K</option>
                <option value={500_000}>$500K</option>
                <option value={1_000_000}>$1M</option>
              </select>
            </label>

            <label className="rule-item">
              <span>{t.ruleMaxTurn}</span>
              <select
                className="rule-select mono"
                value={rules.maxTurnoverRatio}
                onChange={(e) =>
                  setRules((prev) => ({ ...prev, maxTurnoverRatio: Number(e.target.value) }))
                }
              >
                <option value={2}>2.0×</option>
                <option value={4}>4.0×</option>
                <option value={8}>8.0×</option>
                <option value={15}>15.0×</option>
              </select>
            </label>

            <label className="rule-item">
              <span>{t.ruleBuyFlow}</span>
              <select
                className="rule-select mono"
                value={rules.minBuyImbalancePct}
                onChange={(e) =>
                  setRules((prev) => ({ ...prev, minBuyImbalancePct: Number(e.target.value) }))
                }
              >
                <option value={55}>55%</option>
                <option value={60}>60%</option>
                <option value={65}>65%</option>
                <option value={75}>75%</option>
              </select>
            </label>

            <div className="rule-item">
              <span>{t.ruleAuth}</span>
              <button
                type="button"
                className={`rule-toggle mono ${rules.alertActiveAuthorities ? 'on' : ''}`}
                onClick={() =>
                  setRules((prev) => ({
                    ...prev,
                    alertActiveAuthorities: !prev.alertActiveAuthorities,
                  }))
                }
              >
                {rules.alertActiveAuthorities ? t.on : t.off}
              </button>
            </div>
          </div>
        </section>

        {/* Loading or Error Banner */}
        {loading && (
          <div className="status-banner" style={{ marginBottom: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <RefreshCw size={15} className="spin" />
              {t.loadingStep}
            </span>
          </div>
        )}

        {error && (
          <div className="status-banner error" style={{ marginBottom: 14 }}>
            <span>{error}</span>
            <button type="button" className="btn btn-sm" onClick={() => void runMission(mission)}>
              {t.retryBtn}
            </button>
          </div>
        )}

        {/* Two-Column Operational Workspace */}
        <div className="workspace">
          {/* Left Primary Column */}
          <div className="main-col">
            {/* 1. Grounded Research Briefing */}
            <section className="panel" data-testid="grounded-briefing">
              <div className="panel-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h2 className="panel-title">
                    <ShieldCheck size={16} color="#059669" />
                    {t.briefingTitle}
                  </h2>
                  <span className="grounded-pill">{t.groundedBadge}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!liveEvaluated}
                  onClick={() => void handleCopyMarkdown()}
                  data-testid="copy-md-btn"
                >
                  {copiedMd ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                  {copiedMd ? t.copiedMd : t.copyMd}
                </button>
              </div>

              <div className="panel-body">
                {liveEvaluated ? (
                  <div className="claims-list">
                    {liveEvaluated.claims.map((c) => (
                      <div key={c.id} className="claim-row">
                        <span className="claim-cat">{t.catLabels[c.category]}</span>
                        <div className="claim-text">
                          {lang === 'zh' ? c.textZh : c.textEn}
                          <span className="cit-group">
                            {c.citationIds.map((cid) => (
                              <button
                                key={cid}
                                type="button"
                                className={`cit-pill ${activeCitId === cid ? 'active' : ''}`}
                                onClick={() => setActiveCitId(cid)}
                                data-testid={`cit-pill-${cid}`}
                              >
                                [{cid}]
                              </button>
                            ))}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#71717a', fontSize: 13 }}>{t.loadingStep}</div>
                )}
              </div>
            </section>

            {/* 2. Triggered Sentinel Alerts */}
            <section className="panel" data-testid="sentinel-alerts">
              <div className="panel-head">
                <h2 className="panel-title">
                  <ShieldAlert size={16} color={criticalCount > 0 ? '#dc2626' : '#d97706'} />
                  {t.alertsTitle}
                </h2>
                <span className="mono" style={{ fontSize: 11.5, color: '#71717a' }}>
                  {liveEvaluated?.alerts.length ?? 0} total ({criticalCount} crit · {warningCount} warn · {signalCount} signal)
                </span>
              </div>

              <div className="panel-body">
                {!liveEvaluated || liveEvaluated.alerts.length === 0 ? (
                  <div style={{ color: '#059669', fontSize: 13, fontWeight: 500 }}>{t.noAlerts}</div>
                ) : (
                  <div className="alerts-list">
                    {liveEvaluated.alerts.map((al) => (
                      <div key={al.id} className={`alert-item ${al.severity}`}>
                        <span className={`sev-tag ${al.severity}`}>
                          {t.severityLabels[al.severity]}
                        </span>
                        <div className="alert-body">
                          <div>
                            {lang === 'zh' ? al.messageZh : al.messageEn}
                            <span className="cit-group">
                              {al.citationIds.map((cid) => (
                                <button
                                  key={cid}
                                  type="button"
                                  className={`cit-pill ${activeCitId === cid ? 'active' : ''}`}
                                  onClick={() => setActiveCitId(cid)}
                                >
                                  [{cid}]
                                </button>
                              ))}
                            </span>
                          </div>
                          <div className="alert-meta mono">
                            <span>{al.rule}</span>
                            <span>
                              {al.mint.slice(0, 6)}...{al.mint.slice(-4)}
                            </span>
                            <a
                              className="ext-link"
                              href={`https://solscan.io/token/${al.mint}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Solscan ↗
                            </a>
                            <a
                              className="ext-link"
                              href={`https://www.geckoterminal.com/solana/tokens/${al.mint}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              GeckoTerminal ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 3. Audited Solana Pools & Mainnet Authority Matrix */}
            <section className="panel" data-testid="pools-matrix">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Database size={16} color="#4f46e5" />
                  {t.tableTitle}
                </h2>
                <span style={{ fontSize: 11.5, color: '#71717a' }}>{t.clickCitationHint}</span>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.colAsset}</th>
                      <th>{t.colPrice}</th>
                      <th>{t.colLiquidity}</th>
                      <th>{t.colTurnover}</th>
                      <th>{t.colBuyFlow}</th>
                      <th>{t.colAuthority}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(liveEvaluated?.assets ?? []).map((a) => (
                      <tr key={a.mint}>
                        <td>
                          <div className="asset-sym">{a.symbol}</div>
                          <div className="asset-sub">
                            {a.dex} · <span className="mono">{a.tokenProgram}</span>
                          </div>
                        </td>
                        <td className="mono">
                          <div>{formatUsd(a.priceUsd)}</div>
                          <div
                            className={
                              a.change24h === null
                                ? 'asset-sub'
                                : a.change24h >= 0
                                  ? 'chg-pos'
                                  : 'chg-neg'
                            }
                            style={{ fontSize: 11.5 }}
                          >
                            {a.change24h === null
                              ? '—'
                              : `${a.change24h >= 0 ? '+' : ''}${a.change24h.toFixed(2)}%`}
                          </div>
                        </td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {formatCompactUsd(a.reserveUsd)}
                        </td>
                        <td className="mono">
                          <div>{formatCompactUsd(a.volume24hUsd)}</div>
                          <div
                            style={{
                              fontSize: 11.5,
                              color:
                                a.turnoverRatio >= rules.maxTurnoverRatio ? '#b45309' : '#71717a',
                              fontWeight: a.turnoverRatio >= rules.maxTurnoverRatio ? 600 : 400,
                            }}
                          >
                            {a.turnoverRatio.toFixed(2)}×
                          </div>
                        </td>
                        <td className="mono">
                          <div style={{ fontSize: 12 }}>{a.buyFlowPct.toFixed(0)}%</div>
                          <div className="flow-bar">
                            <div
                              className="flow-fill"
                              style={{ width: `${Math.max(4, Math.min(100, a.buyFlowPct))}%` }}
                            />
                          </div>
                        </td>
                        <td>
                          <div className="auth-badges">
                            {a.mintAuthorityActive === false &&
                            a.freezeAuthorityActive === false ? (
                              <span className="badge-ok">{t.revoked}</span>
                            ) : a.mintAuthorityActive === null ? (
                              <span className="badge-muted">{t.unverified}</span>
                            ) : (
                              <>
                                {a.mintAuthorityActive && (
                                  <span className="badge-crit">{t.activeMint}</span>
                                )}
                                {a.freezeAuthorityActive && (
                                  <span className="badge-crit">{t.activeFreeze}</span>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 4. Local MCP Server Card */}
            <section className="panel" data-testid="mcp-panel">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Terminal size={16} color="#18181b" />
                  {t.mcpTitle}
                </h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void handleCopyMcp()}
                  data-testid="copy-mcp-btn"
                >
                  {copiedMcp ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                  {copiedMcp ? t.copiedMcp : t.copyMcp}
                </button>
              </div>

              <div className="panel-body">
                <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#52525b' }}>{t.mcpDesc}</p>
                <div className="mcp-grid">
                  <div className="mcp-tool-list">
                    {MCP_TOOLS.map((tool) => (
                      <div key={tool.name} className="mcp-tool-item">
                        <div className="mcp-tool-name">{tool.name}</div>
                        <div className="mcp-tool-desc">
                          {lang === 'zh' ? tool.descZh : tool.descEn}
                        </div>
                      </div>
                    ))}
                  </div>
                  <pre className="raw-box" style={{ maxHeight: 235 }}>
                    {MCP_CONFIG_SNIPPET}
                  </pre>
                </div>
              </div>
            </section>
          </div>

          {/* Right Telemetry & Provenance Column */}
          <aside className="side-col">
            {/* Citation Provenance Inspector */}
            <section className="panel" data-testid="provenance-inspector">
              <div className="panel-head">
                <h2 className="panel-title">
                  <AlertTriangle size={15} color="#4f46e5" />
                  {t.inspectorTitle}
                </h2>
                {activeCitation && (
                  <span className="mono" style={{ fontSize: 11.5, color: '#4f46e5', fontWeight: 700 }}>
                    [{activeCitation.id}]
                  </span>
                )}
              </div>

              <div className="panel-body">
                {liveEvaluated && (
                  <div className="cit-tabs">
                    {Object.values(liveEvaluated.citations).map((cit) => (
                      <button
                        key={cit.id}
                        type="button"
                        className={`cit-pill ${activeCitation?.id === cit.id ? 'active' : ''}`}
                        style={{ marginLeft: 0 }}
                        onClick={() => setActiveCitId(cit.id)}
                      >
                        [{cit.id}] {cit.provider.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                )}

                {activeCitation ? (
                  <>
                    <div className="prov-kv">
                      <span className="prov-k">{t.endpointLabel}</span>
                      <span className="prov-v prov-v-endpoint mono">{activeCitation.endpoint}</span>

                      <span className="prov-k">{t.fetchedAtLabel}</span>
                      <span className="prov-v mono">{activeCitation.fetchedAt}</span>

                      <span className="prov-k">{t.latencyLabel}</span>
                      <span className="prov-v mono">
                        {activeCitation.latencyMs}ms · {activeCitation.summary}
                      </span>

                      {activeCitation.solanaSlot && (
                        <>
                          <span className="prov-k">{t.slotLabel}</span>
                          <span className="prov-v mono">
                            {activeCitation.solanaSlot.toLocaleString()}
                          </span>
                        </>
                      )}
                    </div>

                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#71717a',
                        marginBottom: 5,
                      }}
                    >
                      {t.rawEvidenceLabel}
                    </div>
                    <pre className="raw-box">{activeCitation.rawSnippet}
…</pre>
                  </>
                ) : (
                  <div style={{ fontSize: 12.5, color: '#71717a' }}>{t.inspectorHint}</div>
                )}
              </div>
            </section>

            {/* Agent Execution Trace */}
            <section className="panel" data-testid="agent-trace">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Activity size={15} color="#18181b" />
                  {t.traceTitle}
                </h2>
                {liveEvaluated && (
                  <span className="mono" style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>
                    {liveEvaluated.traces.length} calls · {liveEvaluated.totalLatencyMs}ms
                  </span>
                )}
              </div>

              <div className="panel-body">
                <div className="trace-list">
                  {(liveEvaluated?.traces ?? []).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      className={`trace-row ${activeCitId === tr.citationId ? 'active' : ''}`}
                      onClick={() => setActiveCitId(tr.citationId)}
                    >
                      <div className="trace-top">
                        <span className="trace-tool">
                          #{tr.step} {tr.toolName}
                        </span>
                        <span className="trace-ms">
                          {tr.latencyMs}ms [{tr.citationId}]
                        </span>
                      </div>
                      <div className="trace-detail mono">{tr.detail}</div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Autonomous Cycle Log */}
            <section className="panel" data-testid="cycle-history">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Clock size={15} color="#18181b" />
                  {t.historyTitle}
                </h2>
                <span className="mono" style={{ fontSize: 11, color: '#71717a' }}>
                  {history.length}/6
                </span>
              </div>

              <div className="panel-body">
                {history.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#71717a' }}>{t.historyEmpty}</div>
                ) : (
                  <div className="history-list">
                    {history.map((h) => {
                      const hCrit = h.alerts.filter((a) => a.severity === 'critical').length;
                      return (
                        <button
                          key={h.runId}
                          type="button"
                          className={`history-row ${report?.runId === h.runId ? 'active' : ''}`}
                          onClick={() => setReport(h)}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {lang === 'zh' ? h.missionLabelZh : h.missionLabelEn}
                            </div>
                            <div className="mono" style={{ fontSize: 11, color: '#71717a' }}>
                              {formatShortTime(h.executedAt)} · {h.totalLatencyMs}ms
                            </div>
                          </div>
                          <span
                            className={hCrit > 0 ? 'badge-crit' : 'badge-ok'}
                            style={{ flexShrink: 0 }}
                          >
                            {hCrit > 0 ? `${hCrit} crit` : 'clean'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="footer">
        <span>{t.footerNote}</span>
        <span className="mono">TraceAgent · CoinGecko × Solana</span>
      </footer>
    </div>
  );
}
