# Execution Terminal

Real-time monitoring dashboard for a crypto 5-minute Up/Down execution strategy.
Static site — plain HTML, CSS and JavaScript (Canvas), no build step.

## Files
| File | Purpose |
|---|---|
| `index.html` | Layout and panels |
| `style.css` | Theme and responsive layout |
| `app.js` | Data layer, rendering and `CONFIG` |

## Configuration
Edit the `CONFIG` block at the top of `app.js`:

```js
const CONFIG = {
  brand: 'HELIX',
  product: 'Execution Terminal',
  account: '0x7a3f···c91e',
  version: 'v2.4.1',
  dataMode: 'demo'   // 'demo' | 'live'
};
```

`dataMode: 'demo'` runs the built-in simulated feed. Switch to `'live'` once
`tickData()`, `newTrade()`, `tickCandle()` and `kStep()` are wired to a real data source.

## Deploy
Settings → Pages → Deploy from a branch → `main` / `(root)`.
