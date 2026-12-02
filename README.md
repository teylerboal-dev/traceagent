# TraceAgent — Autonomous Solana Sentinel & Grounded Research Agent (+ Local MCP Server)

> Built for the **CoinGecko × Superteam Earn Long Tail Solana** bounty — **Track 3: AI Agents**.

**Live App**: https://teylerboal-dev.github.io/traceagent/ (supports `EN` and `中文` via the top-right toggle or `?lang=zh`)

TraceAgent is an autonomous Solana market & contract-risk monitoring agent paired with a zero-dependency **local stdio MCP server (`mcp-server/index.mjs`)**. It executes multi-step research loops across **CoinGecko API**, **CoinGecko Onchain (GeckoTerminal)**, and **Solana Mainnet RPC**, binding every single briefing claim and alert to clickable, verifiable raw provenance citations (`[CG-1]`, `[CG-2]`, `[SOL-1]`).

---

## Key Capabilities

1. **Autonomous Monitoring Missions (4 Modes + Scheduled Auto-Loop)**
   - **Trending Sentinel & Authority Audit**: Scans live trending Solana pools and verifies Mint/Freeze authorities on Solana Mainnet in one batched RPC call.
   - **New Long-Tail Pool Risk Sweep**: Audits freshly created long-tail pools for active issuer Mint/Freeze keys and thin liquidity.
   - **High-Turnover Order-Flow Scan**: Surfaces pools with extreme 24h volume/liquidity velocity and buy-side transaction imbalance.
   - **Targeted Token Research**: Generates a cited research dossier for any Solana ticker or SPL mint address (e.g., `BONK`, `JUP`, `WIF`).
   - **Autonomous Loop (`30s` / `60s`) & Cycle Log**: Runs unattended cycles with live countdown and stores recent autonomous snapshots.

2. **Strict Citation-Level Grounding (Zero Uncited Claims)**
   - Every generated finding and triggered alert carries clickable citation badges (`[CG-1]`, `[CG-2]`, `[SOL-1]`).
   - Clicking any citation opens the **Provenance Inspector** showing the exact API endpoint, HTTP status, latency (`ms`), Solana Mainnet slot, UTC timestamp, and live JSON response excerpt.
   - One-click **Copy Markdown** exports a complete dossier with inline citations and source references.

3. **Live Sentinel Policy Rules (Zero-Latency Re-Evaluation)**
   - Adjust **Min Liquidity**, **Max Turnover Ratio**, **Buy Flow %**, and **Active Authority Alert** thresholds live to immediately re-score alerts across the current batch.

4. **Runnable Local MCP Server (`stdio JSON-RPC 2.0`)**
   - Connect Claude Desktop, Cursor, or any MCP-compatible agent directly to 4 grounded tools:
     - `solana_sentinel_scan`
     - `token_grounded_brief`
     - `solana_mint_authority_verify`
     - `long_tail_anomaly_detector`

---

## Screenshots

| Grounded Research Briefing & Sentinel Alerts | Provenance Inspector & Live Tool-Call Trace |
| :---: | :---: |
| ![Grounded Research Briefing](./docs/screenshots/01-agent-briefing.png) | ![Provenance Inspector](./docs/screenshots/02-provenance-trace.png) |

| New Long-Tail Pool Risk Sweep | Audited Pools Matrix & Local MCP Server |
| :---: | :---: |
| ![New Pool Risk Sweep](./docs/screenshots/03-new-pool-sweep.png) | ![Audited Pools and MCP](./docs/screenshots/04-mcp-and-alerts.png) |

---

## How CoinGecko API is Used

- **CoinGecko Core API (`/api/v3/simple/price`)**: Anchors every agent run with live `SOL/USD` spot price and 24-hour market regime (`[CG-1]`). Supports optional CoinGecko Pro API keys (`x-cg-pro-api-key`) via the inline **API** drawer or `VITE_COINGECKO_PRO_API_KEY`.
- **CoinGecko Onchain / GeckoTerminal (`/networks/solana/trending_pools`, `/new_pools`, `/pools`, `/search/pools`)**: Fetches live long-tail Solana pool reserves, 24h volume, 24h price change, buy/sell transaction counts, DEX venues, and SPL base-token mint addresses (`[CG-2]`).

## How Solana is Used

- **Live Solana Mainnet RPC (`getMultipleAccounts` with `encoding: "jsonParsed"`)**: Batch-verifies every scanned SPL mint directly on Solana Mainnet (`https://solana.publicnode.com` by default, or any custom RPC configured in the UI) to detect active **Mint Authority**, active **Freeze Authority**, and **SPL Token vs Token-2022** program ownership at the exact confirmed Mainnet **slot** (`[SOL-1]`).

---

## Quick Start

### 1. Run the Web Agent Locally
```bash
cp .env.example .env
npm install
npm run dev
```

### 2. Run the Verification Suite (Typecheck + Unit & MCP Protocol Tests + Build)
```bash
npm run typecheck
npm test
npm run build
```

### 3. Connect the Local MCP Server (`mcp-server/index.mjs`)
Test over stdio directly:
```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node mcp-server/index.mjs
```

Add to Claude Desktop / Cursor MCP config:
```json
{
  "mcpServers": {
    "traceagent-solana": {
      "command": "node",
      "args": ["./mcp-server/index.mjs"],
      "env": {
        "SOLANA_RPC_URL": "https://solana.publicnode.com"
      }
    }
  }
}
```

---

## Disclaimer

TraceAgent provides real-time on-chain telemetry and automated risk screening for informational and research purposes only. It is not financial advice.
