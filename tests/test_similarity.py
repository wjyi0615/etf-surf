"""Similarity build: synthetic edge cases plus a golden set checked against the real snapshot."""
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import math
import os
import unittest
from scripts.build_similarity import build, render, cluster_order, correlation, ROOT, PEER_MIN


def weekdays(n, start=date(2025, 1, 6)):
    out, d = [], start
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


class Fixture:
    """Writes a minimal schema-2 snapshot and catalog into a temporary root."""

    def __init__(self, folder, series, extra=(), benchmarks=None):
        self.root = Path(folder)
        (self.root / 'docs').mkdir()
        days = weekdays(max(len(p) + s for s, p in series.values()))
        benchmarks = benchmarks or {}
        universe = [{'symbol': t, 'name': 'ETF ' + t, 'benchmark': benchmarks.get(t)} for t in series if t not in extra]
        data = {'schema_version': 2, 'as_of': days[-1], 'dates': days, 'universe': universe,
                'series': {t: {'start': s, 'prices': p, 'volume': 1} for t, (s, p) in series.items()}}
        (self.root / 'docs/prices.js').write_text('window.ETF_DATA = ' + json.dumps(data) + ';\n')
        extras = [{'ticker': t, 'name': 'Extra ' + t, 'benchmark': benchmarks.get(t)} for t in extra]
        (self.root / 'docs/catalog-extra.js').write_text('window.ETF_CATALOG_EXTRA = ' + json.dumps(extras) + ';\n')


def wave(n, phase=0.0, amp=0.03, drift=0.0):
    return [round(100 * math.exp(amp * math.sin(i / 3 + phase) + drift * i), 4) for i in range(n)]


class Similarity(unittest.TestCase):
    def test_matrix_shape_symmetry_exclusions_and_peer_checks(self):
        n = 300
        series = {'A00001': (0, wave(n)), 'B00002': (0, wave(n, 0.05)), 'C00003': (0, wave(n, 3.0)),
                  'R00004': (0, [100 + i * 0.0001 for i in range(n)]),   # rate-like, almost flat
                  'S00005': (n - 60, wave(60)),                          # listed 12 weeks ago
                  'P00006': (0, wave(n, 3.1))}
        with TemporaryDirectory() as folder:
            f = Fixture(folder, series, extra=('P00006',), benchmarks={'A00001': 'X', 'C00003': 'X'})
            r = build(f.root)
        reasons = {e['ticker']: e['reason'] for e in r['excluded']}
        self.assertEqual(reasons, {'R00004': 'low_volatility', 'S00005': 'short_history'})
        self.assertEqual(sorted(r['tickers']), ['A00001', 'B00002', 'C00003', 'P00006'])
        k = len(r['tickers'])
        for i in range(k):
            self.assertEqual(r['corr'][i][i], 1.0)
            for j in range(k):
                self.assertEqual(r['corr'][i][j], r['corr'][j][i])
                self.assertLessEqual(abs(r['corr'][i][j]), 1.0)
        pos = {t: i for i, t in enumerate(r['tickers'])}
        self.assertEqual(abs(pos['A00001'] - pos['B00002']), 1, 'co-moving ETFs sit next to each other')
        self.assertEqual(abs(pos['C00003'] - pos['P00006']), 1)
        self.assertEqual(len(r['peerChecks']), 1)
        self.assertFalse(r['peerChecks'][0]['ok'], 'same benchmark but different movement must be flagged')

    def test_build_is_deterministic(self):
        series = {'A00001': (0, wave(300)), 'B00002': (0, wave(300, 1.0))}
        with TemporaryDirectory() as folder:
            f = Fixture(folder, series)
            self.assertEqual(render(build(f.root)), render(build(f.root)))

    def test_correlation_needs_enough_overlap(self):
        self.assertIsNone(correlation([0.01] * 10, [0.02] * 10))
        self.assertIsNone(correlation([0.01] * 30, [0.02, -0.02] * 15))  # zero variance in one side
        self.assertEqual(cluster_order(1, [[0]]), [0])

    @unittest.skipIf(os.environ.get('ETF_SURF_SKIP_SNAPSHOT') == '1', 'refresh job: snapshot checks go to the audit issue')
    def test_golden_set_on_published_snapshot(self):
        """Structural relationships only: same-benchmark ETFs move together and rate products
        are excluded. Market-dependent relationships (e.g. S&P500 vs Nasdaq100) can change
        and are not asserted. A breach usually means broken price data."""
        r = build(ROOT)
        self.assertTrue(r['peerChecks'])
        for check in r['peerChecks']:
            self.assertGreaterEqual(check['corr'], PEER_MIN, check)
        excluded = {e['ticker'] for e in r['excluded']}
        self.assertTrue({'423160', '459580', '357870', '449170'} <= excluded)  # rate products

    @unittest.skipIf(os.environ.get('ETF_SURF_SKIP_SNAPSHOT') == '1', 'refresh job rebuilds the file after collecting')
    def test_committed_file_matches_snapshot(self):
        self.assertEqual((ROOT / 'docs/similarity.js').read_text(encoding='utf-8'), render(build(ROOT)))


if __name__ == '__main__':
    unittest.main()
