"""Collector checks without network requests: backfill, incremental append, revisions,
calendar integrity, all-or-nothing failure and no-op reruns."""
from datetime import datetime, date
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from scripts.update_prices import (PREFIX, FULL_COUNT, RECENT_COUNT, parse, run, cutoff, read_csv,
                                   csv_text, merge, RevisionError)

DAYS = ('20221229', '20221230', '20230102', '20230103')


def payload(days=DAYS, close=lambda d: '100', volume='20'):
    return ('<chart>' + ''.join(f'<item data="{d}|1|1|1|{close(d)}|{volume}"/>' for d in days)
            + '</chart>').encode()


NOW = datetime.fromisoformat('2023-01-03T19:00:00+09:00')


class Site:
    """A throwaway repository root with two tracked ETFs and one description-first ETF."""

    def __init__(self, folder):
        self.root = Path(folder)
        (self.root / 'docs').mkdir()
        (self.root / 'data').mkdir()
        universe = {'provider': 'NAVER', 'price_basis': 'Vendor Close', 'universe': [
            {'symbol': '069500', 'name': 'KODEX 200'}, {'symbol': '102110', 'name': 'TIGER 200'}]}
        (self.root / 'data/universe.json').write_text(json.dumps(universe))
        (self.root / 'docs/catalog-extra.js').write_text(
            'window.ETF_CATALOG_EXTRA = ' + json.dumps([{'ticker': '0091C0', 'name': 'Extra'}]) + ';\n')
        self.calls = []

    def fetcher(self, days=DAYS, overrides=None, fail=()):
        def fetch(symbol, count):
            self.calls.append((symbol, count))
            if symbol in fail:
                raise OSError('offline')
            listed = days[1:] if symbol == '0091C0' else days
            return payload(listed, close=lambda d: (overrides or {}).get((symbol, d), '100'))
        return fetch

    def read(self, name):
        return (self.root / name).read_text()

    def bundle(self):
        return json.loads(self.read('docs/prices.js')[len(PREFIX):].strip().rstrip(';'))


class Updates(unittest.TestCase):
    def test_backfill_publishes_shared_calendar_and_offsets(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            self.assertEqual(run(site.root, site.fetcher(), NOW), 0)
            self.assertTrue(all(count == FULL_COUNT for _, count in site.calls))
            data = site.bundle()
            self.assertEqual(data['schema_version'], 2)
            self.assertEqual(data['dates'], ['2022-12-29', '2022-12-30', '2023-01-02', '2023-01-03'])
            self.assertEqual(data['series']['069500'], {'start': 0, 'prices': [100] * 4, 'volume': 20})
            self.assertEqual(data['series']['0091C0']['start'], 1)
            self.assertNotIn('dates_by_symbol', data)
            self.assertEqual(site.read('data/prices/069500.csv').splitlines()[:2],
                             ['date,close,volume', '2022-12-29,100,20'])
            self.assertIn('"success"', site.read('docs/update-status.js'))

    def test_incremental_run_fetches_recent_rows_and_appends_one_line(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            run(site.root, site.fetcher(DAYS[:3]), datetime.fromisoformat('2023-01-02T19:00:00+09:00'))
            site.calls.clear()
            self.assertEqual(run(site.root, site.fetcher(), NOW), 0)
            self.assertTrue(all(count == RECENT_COUNT for _, count in site.calls))
            self.assertEqual(site.read('data/prices/069500.csv').splitlines()[-1], '2023-01-03,100,20')
            self.assertEqual(site.bundle()['as_of'], '2023-01-03')

    def test_revised_close_stops_without_touching_files(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            run(site.root, site.fetcher(), NOW)
            before = {n: site.read(n) for n in ('data/prices/102110.csv', 'docs/prices.js')}
            revised = site.fetcher(overrides={('102110', '20221230'): '50'})
            self.assertEqual(run(site.root, revised, NOW), 1)
            self.assertIn('"failed"', site.read('docs/update-status.js'))
            self.assertEqual({n: site.read(n) for n in before}, before)
            self.assertEqual(run(site.root, revised, NOW, full=True), 1)
            self.assertEqual(run(site.root, revised, NOW, full=True, accept_revisions=True), 0)
            self.assertIn('2022-12-30,50,20', site.read('data/prices/102110.csv'))

    def test_any_ticker_failure_keeps_every_file(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            run(site.root, site.fetcher(DAYS[:3]), datetime.fromisoformat('2023-01-02T19:00:00+09:00'))
            before = {p.name: p.read_text() for p in (site.root / 'data/prices').iterdir()}
            bundle = site.read('docs/prices.js')
            self.assertEqual(run(site.root, site.fetcher(fail={'0091C0'}), NOW), 1)
            self.assertEqual({p.name: p.read_text() for p in (site.root / 'data/prices').iterdir()}, before)
            self.assertEqual(site.read('docs/prices.js'), bundle)

    def test_mismatched_calendar_is_rejected(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            def gap(symbol, count):
                days = ('20221229', '20221230', '20230103') if symbol == '102110' else DAYS
                return payload(days)
            self.assertEqual(run(site.root, gap, NOW), 1)
            self.assertFalse((site.root / 'docs/prices.js').exists())

    def test_repeated_run_without_new_session_changes_nothing(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            self.assertEqual(run(site.root, site.fetcher(), NOW), 0)
            files = {n: site.read(n) for n in ('docs/prices.js', 'docs/update-status.js', 'data/prices/069500.csv')}
            later = datetime.fromisoformat('2023-01-03T23:47:00+09:00')
            self.assertEqual(run(site.root, site.fetcher(), later), 0)
            self.assertEqual({n: site.read(n) for n in files}, files)

    def test_success_after_failure_rewrites_status_even_without_new_prices(self):
        with TemporaryDirectory() as folder:
            site = Site(folder)
            run(site.root, site.fetcher(), NOW)
            self.assertEqual(run(site.root, site.fetcher(fail={'069500'}), NOW), 1)
            self.assertEqual(run(site.root, site.fetcher(), NOW), 0)
            self.assertIn('"success"', site.read('docs/update-status.js'))

    def test_parse_rejects_invalid_and_stale(self):
        for close in ['0', '-1', 'nan', 'inf']:
            with self.assertRaises(ValueError):
                parse(payload(close=lambda d: close), date(2023, 1, 3))
        with self.assertRaises(ValueError):
            parse(payload(), date(2023, 2, 20))
        with self.assertRaises(ValueError):
            parse(payload(('20221229', '20221229')), date(2023, 1, 3))

    def test_merge_detects_gaps_and_dropped_sessions(self):
        stored = {'2022-12-29': (100, 1), '2022-12-30': (100, 1)}
        with self.assertRaises(ValueError):
            merge('069500', stored, {'2023-01-05': (100, 1), '2023-01-06': (100, 1)})
        with self.assertRaises(RevisionError):
            merge('069500', stored, {'2022-12-29': (100, 1), '2023-01-02': (100, 1)})
        rows, revisions = merge('069500', stored, {'2022-12-30': (100, 9), '2023-01-02': (101, 1)})
        self.assertEqual(revisions, [])
        self.assertEqual(rows['2022-12-30'], (100, 9))

    def test_csv_round_trip(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / 'x.csv'
            rows = {'2022-12-29': (100, 5), '2022-12-30': (100.5, 0)}
            path.write_text(csv_text(rows))
            self.assertEqual(read_csv(path), rows)
            path.write_text('date,close,volume\n2022-12-30,1,1\n2022-12-29,1,1\n')
            with self.assertRaises(ValueError):
                read_csv(path)

    def test_completed_session(self):
        self.assertEqual(cutoff(datetime.fromisoformat('2026-09-24T17:59:00+09:00')), date(2026, 9, 23))
        self.assertEqual(cutoff(datetime.fromisoformat('2026-09-24T18:00:00+09:00')), date(2026, 9, 24))


if __name__ == '__main__':
    unittest.main()
