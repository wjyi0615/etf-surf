"""Factor exposure model: what moved each ETF, explained with five market factors.

Model
  Weekly log return of an ETF = intercept + sum(beta_k * factor_k) + noise, fitted with
  ridge regression (intercept unpenalised). Factors are built from registered ETFs, so no
  outside data is needed:
    kr_equity  KODEX 200
    us_equity  TIGER 미국S&P500 minus the dollar factor (S&P 500 in dollar terms)
    usd        TIGER 미국달러SOFR금리액티브(합성) (won per dollar plus dollar cash rate)
    kr_bond    KODEX 국고채3년
    gold       ACE KRX금현물 minus the dollar factor (gold in dollar terms)
  Subtracting the dollar factor keeps US equity and gold from double-counting exchange rates.

Evaluation and release gate
  * Walk-forward: train on all weeks before t, predict the next STEP weeks, slide forward.
    Out-of-sample R^2 compares errors with predicting the training mean.
  * The ridge penalty is chosen from a fixed grid by the median out-of-sample R^2 across
    ETFs that are not factor proxies.
  * Baseline: ordinary least squares on Korean equity alone, same walk-forward.
  * Release gate: the model's median out-of-sample R^2 must beat the baseline's. When it
    does not, docs/factors.js is left as it was (last good model) and the run says so.
  * Per ETF, exposures are shown only when out-of-sample R^2 >= SHOW_R2.

Monitoring
  * recentBetas: the same model on the last DRIFT_WEEKS weeks. A shift larger than
    DRIFT_LIMIT in any standardised beta (scale-free, so small-variance factors such as
    bonds do not dominate) is flagged; the data audit report lists flagged ETFs.
  * --record upserts one row per price date into data/model/factor-metrics.csv.

Output docs/factors.js is a pure function of docs/prices.js and the catalog; CI rebuilds it
with --check. Standard library only.
"""
from datetime import date
from pathlib import Path
import csv
import io
import json
import math
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_similarity import catalog, weekly_closes, MIN_VOL  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
PREFIX = 'window.ETF_FACTORS = '
MODEL_VERSION = 'factor-ridge-v1'
FACTORS = [
    ('kr_equity', '국내 주식', 'KODEX 200의 주간 수익률', ['069500'], []),
    ('us_equity', '미국 주식(달러 기준)', 'TIGER 미국S&P500 수익률 − 원·달러 요인', ['360750'], ['456610']),
    ('usd', '원·달러 환율', 'TIGER 미국달러SOFR금리액티브(합성)의 주간 수익률', ['456610'], []),
    ('kr_bond', '국내 채권', 'KODEX 국고채3년의 주간 수익률', ['114260'], []),
    ('gold', '금(달러 기준)', 'ACE KRX금현물 수익률 − 원·달러 요인', ['411060'], ['456610']),
]
PROXIES = {t for f in FACTORS for t in f[3]}
LAMBDAS = [0.0, 0.01, 0.03, 0.1, 0.3, 1.0]  # penalty per observation on standardised factors
INIT_WEEKS = 78
STEP = 4
MIN_WEEKS = 104
SHOW_R2 = 0.3
DRIFT_WEEKS = 52
DRIFT_LIMIT = 0.3  # on standardised betas (beta * factor sd / ETF sd)


def solve(a, b):
    """Gaussian elimination with partial pivoting for the small normal equations."""
    n = len(a)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        if abs(m[p][c]) < 1e-18:
            raise ValueError('Singular factor matrix')
        m[c], m[p] = m[p], m[c]
        for r in range(n):
            if r != c:
                f = m[r][c] / m[c][c]
                m[r] = [x - f * y for x, y in zip(m[r], m[c])]
    return [m[i][n] / m[i][i] for i in range(n)]


def fit(X, y, lam):
    """Ridge on centred, standardised factors so one penalty treats every factor alike
    (bond returns are far smaller than equity returns). Returns (intercept, betas) on the
    original scale. lam is the penalty per observation: lam * n is added to Z'Z."""
    n, k = len(X), len(X[0])
    mx = [sum(r[j] for r in X) / n for j in range(k)]
    sd = [math.sqrt(sum((r[j] - mx[j]) ** 2 for r in X) / n) or 1.0 for j in range(k)]
    my = sum(y) / n
    Z = [[(r[j] - mx[j]) / sd[j] for j in range(k)] for r in X]
    yc = [v - my for v in y]
    ztz = [[sum(r[i] * r[j] for r in Z) for j in range(k)] for i in range(k)]
    for i in range(k):
        ztz[i][i] += lam * n
    bz = solve(ztz, [sum(r[i] * v for r, v in zip(Z, yc)) for i in range(k)])
    beta = [b / s for b, s in zip(bz, sd)]
    return my - sum(b * m for b, m in zip(beta, mx)), beta


def predict(model, row):
    a, beta = model
    return a + sum(b * x for b, x in zip(beta, row))


def r2(y, yhat):
    m = sum(y) / len(y)
    sst = sum((v - m) ** 2 for v in y)
    return 1 - sum((v - p) ** 2 for v, p in zip(y, yhat)) / sst if sst > 0 else None


def walk_forward(X, y, lam, columns=None):
    """Expanding-window out-of-sample R^2 against the training-mean forecast."""
    cols = columns if columns is not None else list(range(len(X[0])))
    sub = [[r[c] for c in cols] for r in X]
    sse = sst = 0.0
    for t in range(INIT_WEEKS, len(y), STEP):
        model = fit(sub[:t], y[:t], lam)
        mean = sum(y[:t]) / t
        for i in range(t, min(t + STEP, len(y))):
            sse += (y[i] - predict(model, sub[i])) ** 2
            sst += (y[i] - mean) ** 2
    return 1 - sse / sst if sst > 0 else None


def weekly_returns(data, ticker, weeks):
    s = data['series'].get(ticker)
    if not s:
        return None
    closes = weekly_closes(data['dates'][s['start']:], s['prices'])
    series = [closes.get(w, (None, None))[1] for w in weeks]
    return [math.log(b / a) if a and b else None for a, b in zip(series, series[1:])]


def median(values):
    v = sorted(x for x in values if x is not None)
    if not v:
        return None
    mid = len(v) // 2
    return v[mid] if len(v) % 2 else (v[mid - 1] + v[mid]) / 2


def build(root=ROOT):
    data, meta = catalog(root)
    weeks = sorted(weekly_closes(data['dates'], data['dates']))
    raw = {t: weekly_returns(data, t, weeks) for t in meta}
    factor_rows = []
    for _, _, _, plus, minus in FACTORS:
        cols = [raw[t] for t in plus + minus]
        if any(c is None for c in cols):
            raise ValueError('Factor proxy missing from the price bundle')
        factor_rows.append([None if any(c[i] is None for c in cols) else
                            sum(raw[t][i] for t in plus) - sum(raw[t][i] for t in minus)
                            for i in range(len(weeks) - 1)])
    usable = [i for i in range(len(weeks) - 1) if all(f[i] is not None for f in factor_rows)]
    start_date = min(d for d in data['dates'] if date.fromisoformat(d).isocalendar()[:2] == weeks[usable[0]])

    targets, excluded = {}, []
    for t in meta:
        r = raw.get(t)
        idx = [i for i in usable if r and r[i] is not None]
        if not r or len(idx) < MIN_WEEKS:
            excluded.append({'ticker': t, 'reason': 'short_history' if r else 'no_prices', 'weeks': len(idx)})
            continue
        y = [r[i] for i in idx]
        m = sum(y) / len(y)
        vol = math.sqrt(sum((v - m) ** 2 for v in y) / (len(y) - 1) * 52)
        if vol < MIN_VOL:
            excluded.append({'ticker': t, 'reason': 'low_volatility', 'annualVol': round(vol, 4)})
            continue
        targets[t] = ([[f[i] for f in factor_rows] for i in idx], y)

    scored = [t for t in targets if t not in PROXIES]
    by_lambda = {lam: median(walk_forward(*targets[t], lam) for t in scored) for lam in LAMBDAS}
    lam = max(LAMBDAS, key=lambda l: (by_lambda[l], -l))
    oos = {t: walk_forward(*targets[t], lam) for t in targets}
    base = {t: walk_forward(*targets[t], 0.0, columns=[0]) for t in targets}
    model_med, base_med = median(oos[t] for t in scored), median(base[t] for t in scored)

    etfs = {}
    for t, (X, y) in targets.items():
        a, beta = fit(X, y, lam)
        _, recent = fit(X[-DRIFT_WEEKS:], y[-DRIFT_WEEKS:], lam)
        yhat = [predict((a, beta), row) for row in X]
        n = len(y)
        my = sum(y) / n
        var_y = sum((v - my) ** 2 for v in y) / n
        shares = []
        for k in range(len(FACTORS)):
            fk = [row[k] for row in X]
            mf = sum(fk) / n
            cov = sum((u - mf) * (v - my) for u, v in zip(fk, y)) / n
            shares.append(beta[k] * cov / var_y if var_y > 0 else 0.0)
        def std_betas(rows, ys, betas):
            sy = math.sqrt(sum((v - sum(ys) / len(ys)) ** 2 for v in ys) / len(ys))
            out = []
            for k, b in enumerate(betas):
                col = [r[k] for r in rows]
                mc = sum(col) / len(col)
                out.append(b * math.sqrt(sum((v - mc) ** 2 for v in col) / len(col)) / sy if sy > 0 else 0.0)
            return out
        drift = max(abs(b - c) for b, c in zip(std_betas(X, y, beta), std_betas(X[-DRIFT_WEEKS:], y[-DRIFT_WEEKS:], recent)))
        etfs[t] = {'weeks': n, 'betas': {f[0]: round(b, 3) for f, b in zip(FACTORS, beta)},
                   'recentBetas': {f[0]: round(b, 3) for f, b in zip(FACTORS, recent)},
                   'shares': {f[0]: round(s, 3) for f, s in zip(FACTORS, shares)},
                   'r2InSample': round(r2(y, yhat), 3), 'r2OutOfSample': round(oos[t], 3),
                   'baselineR2OutOfSample': round(base[t], 3), 'show': t not in PROXIES and oos[t] >= SHOW_R2,
                   'factorProxy': t in PROXIES, 'drift': round(drift, 3), 'driftFlag': drift > DRIFT_LIMIT}
    return {'schema_version': 1, 'modelVersion': MODEL_VERSION, 'asOf': data['as_of'],
            'start': start_date, 'end': data['as_of'], 'frequency': 'weekly-log-return',
            'factors': [{'id': f[0], 'label': f[1], 'definition': f[2], 'proxies': f[3] + f[4]} for f in FACTORS],
            'lambda': lam, 'lambdaGrid': {str(k): round(v, 4) for k, v in by_lambda.items()},
            'evaluation': {'scheme': f'expanding walk-forward, first {INIT_WEEKS} weeks for training, refit every {STEP} weeks',
                           'medianR2OutOfSample': round(model_med, 3), 'baselineMedianR2OutOfSample': round(base_med, 3),
                           'baseline': 'OLS on Korean equity only', 'gatePassed': model_med > base_med,
                           'etfsScored': len(scored)},
            'showR2': SHOW_R2, 'driftWeeks': DRIFT_WEEKS, 'driftLimit': DRIFT_LIMIT,
            'etfs': etfs, 'excluded': excluded}


def render(result):
    return PREFIX + json.dumps(result, ensure_ascii=False, separators=(',', ':')) + ';\n'


def record(root, result):
    """One row per price date; rerunning on the same date replaces that row."""
    path = root / 'data/model/factor-metrics.csv'
    header = ['as_of', 'model_version', 'lambda', 'median_r2_oos', 'baseline_median_r2_oos', 'gate_passed',
              'etfs_scored', 'drift_flags']
    rows = {}
    if path.exists():
        with path.open(encoding='utf-8', newline='') as f:
            rows = {r['as_of']: r for r in csv.DictReader(f)}
    e = result['evaluation']
    rows[result['asOf']] = {'as_of': result['asOf'], 'model_version': result['modelVersion'], 'lambda': result['lambda'],
                            'median_r2_oos': e['medianR2OutOfSample'], 'baseline_median_r2_oos': e['baselineMedianR2OutOfSample'],
                            'gate_passed': str(e['gatePassed']).lower(), 'etfs_scored': e['etfsScored'],
                            'drift_flags': sum(1 for v in result['etfs'].values() if v['driftFlag'])}
    out = io.StringIO()
    w = csv.DictWriter(out, header, lineterminator='\n')
    w.writeheader()
    w.writerows(rows[k] for k in sorted(rows))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(out.getvalue(), encoding='utf-8')


def main(argv, root=ROOT):
    out = root / 'docs/factors.js'
    result = build(root)
    e = result['evaluation']
    summary = (f"lambda={result['lambda']} median OOS R2={e['medianR2OutOfSample']} "
               f"baseline={e['baselineMedianR2OutOfSample']} gate={'pass' if e['gatePassed'] else 'FAIL'}")
    if '--record' in argv:
        record(root, result)
    if not e['gatePassed']:
        print(f'Release gate failed ({summary}); keeping the last published model.')
        return 0
    text = render(result)
    if '--check' in argv:
        if not out.exists() or out.read_text(encoding='utf-8') != text:
            print('docs/factors.js is out of date; run python3 scripts/build_factors.py')
            return 1
        print('docs/factors.js matches docs/prices.js')
        return 0
    if not out.exists() or out.read_text(encoding='utf-8') != text:
        out.write_text(text, encoding='utf-8')
    print(summary)
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
