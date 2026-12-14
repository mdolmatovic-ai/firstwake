# Firstwake

**Which Solana wallets bought before a sustained move more than once?** Firstwake shows the entry, the subsequent price path and the misses. Save a wallet to watch its next swaps without a wallet connection or a trading key.

Built in December 2026 for [Long Tail · Trading & Financial Markets](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data). English and Russian. Times in the interface use Europe/Berlin.

![Wallet radar and a real entry chart](docs/radar.png)

## Run

Use Node.js 22.12+ (tested on Node 24). No package installation or API key is required.

```sh
node server.mjs
```

Open [127.0.0.1:4392](http://127.0.0.1:4392/). On Windows with Python 3 and Node.js installed, `START.bat` also opens the browser. Run `node --test` for deterministic offline tests. A Netlify deployment must use the repository root with `netlify.toml` so the API functions ship with the frontend.

The optional `.env.example` lists server-only settings. Use a single `CG_PRO_KEY` or `CG_DEMO_KEY` if available, or leave both empty. Configure `SOLANA_RPC_URL` for higher RPC limits. Never expose a key to the browser. Use `PORT` to change the local port.

## Two-minute walkthrough

1. Open **Radar**. The initial display is a dated, real market snapshot. No precomputed ranking is stored. The browser rebuilds the table from the observations in `public/window.json`.
2. Select **2+ confirmed** to focus on repeat hits with verified receipts. Open a row, choose a token and inspect its chart. Hover over the chart for point values. **Transaction** opens the exact signature on Solscan. **Check receipt** fetches a previously unchecked trade.
3. Switch between 30, 60 and 120 minutes, then change the threshold. Search by address, mint or symbol. Export all matching rows and their misses using the download icon. Search also returns eligible wallets with no hits.
4. Click **Watch**. Keep the tab open. Watchlist and Alerts are local to this browser. Desktop notifications are optional. No private keys, signed messages or transactions.
5. **New scan** requests fresh data for the first page of trending pools. It can take several minutes on public limits. Progress and cancellation are available. An interrupted or failed scan leaves the previous sample intact. Completed scans use local browser storage when available.

![Restrict the radar to repeated on-chain receipts](docs/receipts.png)
![Watchlist](docs/watch.png)

## How CoinGecko API is used

Market data by [CoinGecko](https://www.coingecko.com/en/api) and [GeckoTerminal](https://www.geckoterminal.com/solana/pools).

- [SOL market chart](https://docs.coingecko.com/reference/coins-id-market-chart) supplies the trailing day of SOL/USD marks. Every price path and ranking uses this benchmark. Without it, a new scan cannot produce results.
- [Trending pools](https://docs.coingecko.com/reference/trending-pools-network) supplies Solana pools. We sample one pool per base mint, excluding wrapped SOL, with at least $10,000 in reported liquidity and $25,000 in 24-hour volume. Pool liquidity is a discovery-time figure.
- [Pool trades](https://docs.coingecko.com/reference/pool-trades-contract-address) supplies transaction signatures, initiators, times, fill prices and sizes. We keep non-anomalous base buys of at least $150. Each pool feed has a limited lookback of up to 300 trades. The earliest observed eligible buy is not necessarily a wallet’s first trade.
- [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) supplies USD closes at five-minute intervals. Bucket start plus five minutes is the close timestamp. We ignore empty buckets and incomplete candles.
- With a server key, the on-chain endpoints use CoinGecko’s API. Keyless deployments use CoinGecko’s public GeckoTerminal API for those endpoints and the CoinGecko public API for the SOL series. Upstream availability, limits and plan support vary.

## How Solana is used

The feed uses Solana pool swaps. For a receipt check, we call [getTransaction](https://solana.com/docs/rpc/http/gettransaction) and sum pre/post SPL raw balances for the signer across all of their accounts for the mint. A net increase confirms receipt within that transaction. Zero or negative change removes a routed leg. Network errors leave the entry unchecked. Fresh scans attempt up to 12 hit checks for repeat candidates. Other rows can be checked manually. The shield identifies wallets with at least two verified hits.

The watchlist polls [getSignaturesForAddress](https://solana.com/docs/rpc/http/getsignaturesforaddress) at about 45-second intervals for up to five addresses. A possible purchase requires a successful signer transaction, a recognized DEX or aggregator instruction, one net non-stable token gain and an offsetting token or SOL expense. The SOL estimate accounts for transaction fees, wrapped SOL and typical account creation rent. A transaction signature is deduplicated per wallet. Unrecognized programs, multi-leg trades, account rent, tips or unrelated instructions can produce omissions or misclassification. An alert is a prompt to inspect a signature, never an order.

Only transactions after follow time count. Each check considers 16 recent signatures and at most four new successful transactions per wallet. Gaps are possible for busy addresses, sleeping or closed tabs, clock skew and rate-limited providers. The app keeps the latest 100 alerts in local storage. Do not rely on it for unattended execution. A refresh sends public market queries to providers and watching an address sends that public address to the Solana RPC. No user account is required.

## Scoring and risk

For each address and mint we keep one entry, selected before checking its outcome. For token fill price P and SOL/USD price S, the relative move at time t is

```text
100 × ((P_close(t) / P_fill) / (S(t) / S_entry) − 1)
```

Use only the last available SOL observation at or before each timestamp, no older than six minutes. Require the full time horizon to have elapsed, at least 75% of expected closes and a final close less than ten minutes before the end. A hit requires two consecutive five-minute closes at or above the selected move. The best sustained move is the maximum of the smaller return in each consecutive pair. The green dot marks the first confirmation. Worst move includes the zero baseline. Last close and downside are also measured against SOL. Entry prices may be subject to routing and impact.

Hit rate includes all scored mints for the wallet. Default sort prioritizes count of hits, then verified hits, hit rate and best sustained move. A filtered table can still show individual misses in the detail view. Wallets seen counts distinct initiators before time-window filters. Selecting active pools introduces selection bias and incomplete histories. Addresses can be routers, automated traders or custodians. No inference of insider status, realized profit or predictive power is warranted. No trade exits, fees or execution slippage are simulated.

## Reproduce the sample pipeline

`tools/capture.mjs` collects a resumable local dataset in `.local`, using a fixed SOL cutoff and rate-limited pool calls. `node tools/capture.mjs 2` reads the first two pages. Run in a fresh checkout for a new build. `node tools/audit.mjs` checks candidate signatures and stores compact proofs. `node tools/freeze.mjs` combines these into the public snapshot. The included snapshot covers the first 24 eligible collected pools, cut off at 07:55:40 UTC on December 14, 2026. A later capture will yield different addresses, coverage and results. The snapshot test checks that the included observation set has verified repeat hits.

The browser needs only the public folder and same-origin server endpoints. The server serves an allowlist of public file types, validates request sizes and addresses, and has process-local caching and request limits. For a high-volume deployment add a shared provider budget and platform rate limits. Manrope is included with its license in `public/fonts`.

