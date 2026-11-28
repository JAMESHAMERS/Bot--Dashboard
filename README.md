# Execution Terminal

Real-time dashboard for crypto 5-minute Up/Down markets.
Static site (HTML/CSS/JS + Canvas), no build step, no API keys.

## Data sources
| Source | Transport | Used for |
|---|---|---|
| Binance | WebSocket `kline_1m`, `aggTrade` + REST klines | Spot price, 1m candles, realized volatility, window open price |
| Coinbase Exchange | WebSocket `ticker` | Cross-exchange basis |
| Polymarket CLOB | WebSocket market channel | Order books, best bid/ask, trades, resolutions |
| Polymarket Gamma | REST (via proxy) | Resolve the current `{asset}-updown-5m-{ts}` markets to token IDs |
| Polymarket Data API | REST (via proxy, optional) | Wallet value, positions, activity |

Model: `P(Up) = Φ( ln(S/S0) / (σ·√τ) )` — S = Binance spot, S0 = Binance 1m open at window start
(approximation of the Chainlink reference used for resolution), σ = per-second realized vol from the
last 60 one-minute returns, τ = seconds to window end. Edge = model fair − best ask.

## Configuration (`app.js` → `CONFIG`)
```js
assets: ['BTC', 'ETH', 'SOL', 'XRP'],
focus:  'BTC',      // market shown in detail
proxy:  '',         // Cloudflare Worker URL (required for Polymarket Gamma/Data API)
wallet: ''          // optional Polymarket wallet address
```
All three can also be set via URL: `?focus=ETH&proxy=https://….workers.dev&wallet=0x…`

## Proxy (required for Polymarket)
Polymarket's Gamma/Data APIs only allow browser requests from polymarket.com.
`proxy/worker.js` is a minimal read-only (GET-only) Cloudflare Worker:

1. dash.cloudflare.com → Workers & Pages → Create → Worker → Deploy
2. Edit code → paste `proxy/worker.js` → Deploy
3. Put the `https://<name>.<account>.workers.dev` URL into `CONFIG.proxy`

## Deploy
Settings → Pages → Deploy from a branch → `main` / `(root)`.
