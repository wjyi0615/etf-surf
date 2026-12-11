"""Weekly price co-movement between registered ETFs, computed from the published bundle.

Output docs/similarity.js (window.ETF_SIMILARITY) is a pure function of docs/prices.js and
the catalog metadata, so CI can rebuild it and fail when the committed copy drifts.

Method
  * Weekly log returns from the last close of each ISO week, over the last WEEKS weeks.
    Weekly rather than daily: Korean-listed ETFs on US assets close before the US session,
    which understates daily correlation with domestic ETFs.
  * ETFs whose annualised weekly volatility is below MIN_VOL (rate and short-bond products)
    are excluded: their correlations are noise. ETFs with fewer than MIN_WEEKS returns are
    excluded too. Exclusions are published with the reason.
  * Pearson correlation on the weeks both ETFs have.
  * Display order from average-linkage clustering on distance 1 - r, ties broken by
    catalog order, so the heatmap groups ETFs that moved together. Deterministic.
  * Consistency check: every pair sharing a benchmark must correlate at least PEER_MIN.
    A breach usually means broken price data (wrong ticker, unadjusted split), so the
    audit report treats it as an error.

Standard library only.
"""
from datetime import date
from pathlib import Path
import json
import math
import sys

ROOT = Path(__file__).resolve().parents[1]
PREFIX = 'window.ETF_SIMILARITY = '
WEEKS = 52
MIN_WEEKS = 26
MIN_VOL = 0.01
PEER_MIN = 0.98
METHOD = 'weekly-log-return-pearson-v1'


def load_js(path, marker):
    text = path.read_text(encoding='utf-8')
    return json.loads(text[text.index(marker):].strip().rstrip(';'))


def catalog(root):
    """Ticker -> (name, benchmark) in catalog order: priced universe, then extras."""
    prices = load_js(root / 'docs/prices.js', '{')
    extra = load_js(root / 'docs/catalog-extra.js', '[')
    meta = {e['symbol']: (e['name'], e.get('benchmark')) for e in prices['universe']}
    meta.update({e['ticker']: (e['name'], e.get('benchmark')) for e in extra})
    return prices, meta


def weekly_closes(dates, prices):
    """Last close of each ISO week, keyed by (year, week)."""
    out = {}
    for d, p in zip(dates, prices):
        out[date.fromisoformat(d).isocalendar()[:2]] = (d, p)
    return out


def correlation(a, b):
    pairs = [(x, y) for x, y in zip(a, b) if x is not None and y is not None]
    if len(pairs) < MIN_WEEKS:
        return None
    n = len(pairs)
    ma, mb = sum(x for x, _ in pairs) / n, sum(y for _, y in pairs) / n
    cov = sum((x - ma) * (y - mb) for x, y in pairs)
    va, vb = sum((x - ma) ** 2 for x, _ in pairs), sum((y - mb) ** 2 for _, y in pairs)
    return cov / math.sqrt(va * vb) if va > 0 and vb > 0 else None


def cluster_order(n, distance):
    """Average-linkage agglomerative clustering; returns leaf order. O(n^3), n is small."""
    clusters = [[i] for i in range(n)]
    while len(clusters) > 1:
        best = None
        for i in range(len(clusters)):
            for j in range(i + 1, len(clusters)):
                a, b = clusters[i], clusters[j]
                d = sum(distance[x][y] for x in a for y in b) / (len(a) * len(b))
                if best is None or d < best[0] - 1e-12:
                    best = (d, i, j)
        _, i, j = best
        clusters[i] = clusters[i] + clusters[j]
        del clusters[j]
    return clusters[0]


def build(root=ROOT):
    data, meta = catalog(root)
    calendar = data['dates']
    weeks = sorted(weekly_closes(calendar, calendar))[-(WEEKS + 1):]
    returns, vols, excluded = {}, {}, []
    for ticker in meta:
        s = data['series'].get(ticker)
        if not s:
            excluded.append({'ticker': ticker, 'reason': 'no_prices'})
            continue
        closes = weekly_closes(calendar[s['start']:], s['prices'])
        series = [closes.get(w, (None, None))[1] for w in weeks]
        r = [math.log(b / a) if a and b else None for a, b in zip(series, series[1:])]
        valid = [x for x in r if x is not None]
        if len(valid) < MIN_WEEKS:
            excluded.append({'ticker': ticker, 'reason': 'short_history', 'weeks': len(valid)})
            continue
        mean = sum(valid) / len(valid)
        vol = math.sqrt(sum((x - mean) ** 2 for x in valid) / (len(valid) - 1) * 52)
        vols[ticker] = round(vol, 4)
        if vol < MIN_VOL:
            excluded.append({'ticker': ticker, 'reason': 'low_volatility', 'annualVol': round(vol, 4)})
            continue
        returns[ticker] = r
    tickers = list(returns)
    n = len(tickers)
    corr = [[1.0 if i == j else None for j in range(n)] for i in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            c = correlation(returns[tickers[i]], returns[tickers[j]])
            corr[i][j] = corr[j][i] = None if c is None else round(c, 3)
    distance = [[1 - (c if c is not None else 0) for c in row] for row in corr]
    order = cluster_order(n, distance)
    tickers = [tickers[i] for i in order]
    corr = [[corr[i][j] for j in order] for i in order]
    index = {t: i for i, t in enumerate(tickers)}
    checks = []
    for i, a in enumerate(meta):
        for b in list(meta)[i + 1:]:
            if meta[a][1] and meta[a][1] == meta[b][1] and a in index and b in index:
                r = corr[index[a]][index[b]]
                checks.append({'pair': [a, b], 'benchmark': meta[a][1], 'corr': r,
                               'ok': r is not None and r >= PEER_MIN})
    first, last = weeks[0], weeks[-1]
    start = min(d for d in calendar if date.fromisoformat(d).isocalendar()[:2] == first)
    return {'schema_version': 1, 'method': METHOD, 'asOf': data['as_of'], 'start': start,
            'end': data['as_of'], 'weeks': WEEKS, 'minWeeks': MIN_WEEKS, 'minAnnualVol': MIN_VOL,
            'peerMin': PEER_MIN, 'tickers': tickers, 'corr': corr, 'annualVol': vols,
            'excluded': excluded, 'peerChecks': checks}


def render(result):
    return PREFIX + json.dumps(result, ensure_ascii=False, separators=(',', ':')) + ';\n'


def main(argv):
    out = ROOT / 'docs/similarity.js'
    result = build()
    text = render(result)
    if '--check' in argv:
        if not out.exists() or out.read_text(encoding='utf-8') != text:
            print('docs/similarity.js is out of date; run python3 scripts/build_similarity.py')
            return 1
        print('docs/similarity.js matches docs/prices.js')
        return 0
    if not out.exists() or out.read_text(encoding='utf-8') != text:
        out.write_text(text, encoding='utf-8')
    bad = [c for c in result['peerChecks'] if not c['ok']]
    print(f'{len(result["tickers"])} ETFs compared, {len(result["excluded"])} excluded, '
          f'{len(bad)} same-benchmark pairs below {PEER_MIN}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
