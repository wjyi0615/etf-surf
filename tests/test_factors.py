"""Factor model: recovers known exposures, beats the baseline, gates releases, records metrics."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock
import json
import math
import os
import unittest
from scripts import build_factors as bf
from tests.test_similarity import weekdays

PROXIES = ['069500', '360750', '456610', '114260', '411060']


def rng(seed):
    """Deterministic Gaussian stream (LCG + Box-Muller) so tests never flake."""
    state = seed
    while True:
        state = (1103515245 * state + 12345) % 2 ** 31
        u1 = (state + 1) / 2 ** 31
        state = (1103515245 * state + 12345) % 2 ** 31
        u2 = (state + 1) / 2 ** 31
        yield math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)


def site(folder, targets, weeks=200):
    """Daily prices that are flat within each week, so weekly returns equal the drawn ones.
    targets: ticker -> function(factor_returns_dict, noise) -> weekly log return."""
    days = weekdays(weeks * 5)
    g = rng(7)
    f = {'kr': [], 'us': [], 'usd': [], 'bond': [], 'gold': []}
    for _ in range(weeks):
        f['kr'].append(0.03 * next(g)); f['us'].append(0.025 * next(g)); f['usd'].append(0.01 * next(g))
        f['bond'].append(0.003 * next(g)); f['gold'].append(0.02 * next(g))
    weekly = {'069500': f['kr'], '360750': [u + d for u, d in zip(f['us'], f['usd'])], '456610': f['usd'],
              '114260': f['bond'], '411060': [a + d for a, d in zip(f['gold'], f['usd'])]}
    noise = rng(11)
    for t, fn in targets.items():
        weekly[t] = [fn({k: v[i] for k, v in f.items()}, next(noise)) for i in range(weeks)]
    series = {}
    for t, rets in weekly.items():
        level, prices = 100.0, []
        for r in rets:
            level *= math.exp(r)
            prices += [round(level, 6)] * 5
        series[t] = {'start': 0, 'prices': prices, 'volume': 1}
    root = Path(folder)
    (root / 'docs').mkdir()
    universe = [{'symbol': t, 'name': t} for t in series]
    (root / 'docs/prices.js').write_text('window.ETF_DATA = ' + json.dumps(
        {'schema_version': 2, 'as_of': days[-1], 'dates': days, 'universe': universe, 'series': series}) + ';\n')
    (root / 'docs/catalog-extra.js').write_text('window.ETF_CATALOG_EXTRA = [];\n')
    return root


class FactorModel(unittest.TestCase):
    def test_recovers_known_exposures_and_beats_baseline(self):
        targets = {'AAAAA1': lambda f, e: 0.8 * f['us'] + 1.0 * f['usd'] + 0.004 * e,     # US equity in won
                   'BBBBB2': lambda f, e: 1.2 * f['kr'] + 0.01 * e,                       # leveraged-ish Korea
                   'CCCCC3': lambda f, e: 0.9 * f['gold'] + 0.003 * e,                     # hedged gold
                   'FLAT04': lambda f, e: 0.0001 * e}                                      # rate-like
        with TemporaryDirectory() as folder:
            r = bf.build(site(folder, targets))
        a = r['etfs']['AAAAA1']['betas']
        self.assertAlmostEqual(a['us_equity'], 0.8, delta=0.08)
        self.assertAlmostEqual(a['usd'], 1.0, delta=0.12)
        self.assertAlmostEqual(r['etfs']['BBBBB2']['betas']['kr_equity'], 1.2, delta=0.1)
        self.assertAlmostEqual(r['etfs']['CCCCC3']['betas']['gold'], 0.9, delta=0.08)
        self.assertAlmostEqual(r['etfs']['CCCCC3']['betas']['usd'], 0.0, delta=0.15)
        self.assertGreater(r['etfs']['AAAAA1']['r2OutOfSample'], 0.8)
        self.assertGreater(r['etfs']['AAAAA1']['r2OutOfSample'], r['etfs']['AAAAA1']['baselineR2OutOfSample'])
        self.assertTrue(r['evaluation']['gatePassed'])
        self.assertEqual({e['ticker']: e['reason'] for e in r['excluded']}, {'FLAT04': 'low_volatility'})
        for t in PROXIES:
            self.assertTrue(r['etfs'][t]['factorProxy'])
            self.assertFalse(r['etfs'][t]['show'])
        shares = r['etfs']['AAAAA1']['shares']
        self.assertAlmostEqual(sum(shares.values()), r['etfs']['AAAAA1']['r2InSample'], delta=0.01)
        self.assertIn(r['lambda'], bf.LAMBDAS)

    def test_gate_failure_keeps_last_published_model(self):
        with TemporaryDirectory() as folder:
            root = site(folder, {'AAAAA1': lambda f, e: 0.8 * f['us'] + 0.004 * e})
            (root / 'docs/factors.js').write_text('previous model\n')
            failing = bf.build(root)
            failing['evaluation']['gatePassed'] = False
            with mock.patch.object(bf, 'build', return_value=failing):
                self.assertEqual(bf.main(['--record'], root), 0)
            self.assertEqual((root / 'docs/factors.js').read_text(), 'previous model\n')
            self.assertIn(',false,', (root / 'data/model/factor-metrics.csv').read_text())

    def test_record_upserts_one_row_per_price_date(self):
        with TemporaryDirectory() as folder:
            root = site(folder, {'AAAAA1': lambda f, e: f['kr'] + 0.01 * e})
            bf.main(['--record'], root)
            bf.main(['--record'], root)
            lines = (root / 'data/model/factor-metrics.csv').read_text().splitlines()
            self.assertEqual(len(lines), 2)
            self.assertTrue(lines[0].startswith('as_of,model_version,lambda'))
            self.assertEqual(bf.main(['--check'], root), 0)

    def test_drift_flag_when_recent_exposure_changes(self):
        def shifting():
            week = {'i': 0}
            def fn(f, e):
                week['i'] += 1
                return (0.2 if week['i'] < 140 else 1.5) * f['kr'] + 0.003 * e
            return fn
        with TemporaryDirectory() as folder:
            r = bf.build(site(folder, {'DRIFT1': shifting()}))
        self.assertTrue(r['etfs']['DRIFT1']['driftFlag'])
        self.assertGreater(r['etfs']['DRIFT1']['recentBetas']['kr_equity'], r['etfs']['DRIFT1']['betas']['kr_equity'])

    def test_solver(self):
        self.assertEqual([round(v, 6) for v in bf.solve([[2, 0], [0, 4]], [2, 8])], [1, 2])
        with self.assertRaises(ValueError):
            bf.solve([[1, 1], [1, 1]], [1, 1])

    @unittest.skipIf(os.environ.get('ETF_SURF_SKIP_SNAPSHOT') == '1', 'refresh job rebuilds the file after collecting')
    def test_committed_model_matches_snapshot(self):
        r = bf.build(bf.ROOT)
        if r['evaluation']['gatePassed']:
            self.assertEqual((bf.ROOT / 'docs/factors.js').read_text(encoding='utf-8'), bf.render(r))


if __name__ == '__main__':
    unittest.main()
