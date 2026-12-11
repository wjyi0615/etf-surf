"""Collect NAVER daily closes into per-ETF CSV files, then publish a compact browser bundle.

Storage
  data/prices/<ticker>.csv   source of truth: date,close,volume (full listing history)
  docs/prices.js             published bundle (schema 2): one shared calendar from
                             PUBLISH_START, per-ETF start offset, closes, latest volume

Collection
  * A ticker without a CSV is backfilled with its whole history.
  * A ticker with a CSV fetches only the most recent RECENT_COUNT sessions. Every
    overlapping session must match the stored close exactly; a mismatch means the vendor
    revised history (splits, adjustments) and the run stops. `--full` refetches everything
    and reports such revisions; `--accept-revisions` lets a full run replace them.
  * Any failure leaves every CSV and the published bundle untouched.

Tickers come from data/universe.json (priced display metadata) and docs/catalog-extra.js
(description-first products). Both lists are collected the same way.
"""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import argparse
import csv
import io
import json
import math
import os
import tempfile
import time
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PREFIX = 'window.ETF_DATA = '
STATUS_PREFIX = 'window.ETF_UPDATE = '
REFERENCE = '069500'          # KODEX 200 defines the KRX trading calendar
PUBLISH_START = '2022-12-29'  # first published session; CSVs keep earlier history
RECENT_COUNT = 40
FULL_COUNT = 6000


class RevisionError(ValueError):
    """Stored history disagrees with the vendor's current history."""


def atomic_write(path, text):
    """Serialize before replacing a file in one operation."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', dir=path.parent, encoding='utf-8', delete=False, newline='') as f:
        f.write(text)
    os.replace(f.name, path)


def cutoff(now):
    """Same-day bars become eligible after 18:00 Seoul, including manual runs."""
    local = now.astimezone(ZoneInfo('Asia/Seoul'))
    return local.date() if local.hour >= 18 else local.date() - timedelta(days=1)


def number(value):
    """Keep integral KRW closes as ints so CSVs and the bundle stay compact."""
    return int(value) if float(value).is_integer() else value


def parse(payload, end, require_recent=True):
    """Validate EUC-KR XML dates, closes and volumes; do not fill gaps."""
    rows = {}
    for item in ET.fromstring(payload.decode('euc-kr')).iter('item'):
        fields = item.attrib['data'].split('|')
        if len(fields) != 6:
            raise ValueError('Unexpected NAVER schema')
        day = datetime.strptime(fields[0], '%Y%m%d').date()
        if day > end:
            continue
        close, volume = float(fields[4]), float(fields[5])
        if (day.isoformat() in rows or not math.isfinite(close) or close <= 0
                or not math.isfinite(volume) or volume < 0 or not volume.is_integer()):
            raise ValueError('Invalid or duplicate NAVER observation')
        rows[day.isoformat()] = (number(close), int(volume))
    if len(rows) < 2 or (require_recent and (end - date.fromisoformat(max(rows))).days > 10):
        raise ValueError('Empty or stale NAVER response')
    return rows


def fetch(symbol, count=FULL_COUNT):
    """Bound network retries; never switch price providers silently."""
    if len(symbol) != 6 or not symbol.isalnum() or symbol != symbol.upper():
        raise ValueError('Invalid symbol')
    url = 'https://fchart.stock.naver.com/sise.nhn?' + urlencode(
        dict(symbol=symbol, timeframe='day', count=count, requestType=0))
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'ETF-Surf/1.0'}), timeout=30) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def read_csv(path):
    """Load one stored series; reject anything the collector would not have written."""
    rows, last = {}, ''
    with path.open(encoding='utf-8', newline='') as f:
        reader = csv.reader(f)
        if next(reader, None) != ['date', 'close', 'volume']:
            raise ValueError(f'Unknown CSV header: {path.name}')
        for day, close, volume in reader:
            if day <= last:
                raise ValueError(f'Unsorted or duplicate date in {path.name}: {day}')
            close = float(close)
            if not math.isfinite(close) or close <= 0 or int(volume) < 0:
                raise ValueError(f'Invalid stored row in {path.name}: {day}')
            rows[day], last = (number(close), int(volume)), day
    return rows


def csv_text(rows):
    out = io.StringIO()
    writer = csv.writer(out, lineterminator='\n')
    writer.writerow(['date', 'close', 'volume'])
    writer.writerows([d, *rows[d]] for d in sorted(rows))
    return out.getvalue()


def merge(symbol, stored, fetched):
    """Append new sessions after checking that the overlap still agrees with storage.

    Returns (rows, revisions). Overlapping closes that differ are revisions; volumes on
    overlapping days are refreshed because the vendor finalises them after the close.
    """
    revisions = [(d, stored[d][0], fetched[d][0]) for d in sorted(fetched)
                 if d in stored and stored[d][0] != fetched[d][0]]
    if stored and min(fetched) > max(stored):
        raise ValueError(f'{symbol}: gap between stored history and recent response; run --full')
    missing = [d for d in stored if min(fetched) <= d <= max(fetched) and d not in fetched]
    if missing:
        raise RevisionError(f'{symbol}: vendor no longer reports stored sessions {missing[:3]}')
    return {**stored, **fetched}, revisions


def collect(symbol, stored, end, fetcher, full=False):
    """Backfill a new ticker or extend an existing one; see module docstring."""
    if not stored or full:
        return merge(symbol, stored, parse(fetcher(symbol, FULL_COUNT), end))
    return merge(symbol, stored, parse(fetcher(symbol, RECENT_COUNT), end))


def tickers(root):
    """Priced metadata first, then description-first products; no duplicates."""
    universe = json.loads((root / 'data/universe.json').read_text(encoding='utf-8'))
    extra_path = root / 'docs/catalog-extra.js'
    extra = []
    if extra_path.exists():
        text = extra_path.read_text(encoding='utf-8')
        extra = json.loads(text[text.index('['):].strip().rstrip(';'))
    order = [e['symbol'] for e in universe['universe']] + [e['ticker'] for e in extra]
    if len(order) != len(set(order)):
        raise ValueError('Duplicate ticker between universe.json and catalog-extra.js')
    if order[0] != REFERENCE:
        raise ValueError('Reference ETF must be listed first')
    return universe, order


def bundle(universe, series):
    """Shared calendar from the reference ETF; every listing must be a contiguous suffix."""
    calendar = [d for d in sorted(series[REFERENCE]) if d >= PUBLISH_START]
    if not calendar or calendar[0] != PUBLISH_START:
        raise ValueError('Reference history does not reach PUBLISH_START')
    index = {d: i for i, d in enumerate(calendar)}
    published = {}
    for symbol, rows in series.items():
        days = [d for d in sorted(rows) if d >= PUBLISH_START]
        if len(days) < 2 or days[0] not in index or days != calendar[index[days[0]]:]:
            raise ValueError('Missing history or mismatched ETF calendar: ' + symbol)
        published[symbol] = {'start': index[days[0]], 'prices': [rows[d][0] for d in days],
                             'volume': rows[days[-1]][1]}
    return {'schema_version': 2, 'generated_at': datetime.now(ZoneInfo('UTC')).isoformat(),
            'as_of': calendar[-1], 'provider': universe['provider'], 'price_basis': universe['price_basis'],
            'calendar_policy': 'Shared reference calendar; each ETF starts at its first listed session; no fill',
            'universe': universe['universe'], 'dates': calendar, 'series': published}


def read_bundle(path):
    try:
        text = path.read_text(encoding='utf-8')
    except OSError:
        return None
    if not text.startswith(PREFIX):
        raise ValueError('Unknown snapshot format')
    return json.loads(text[len(PREFIX):].strip().rstrip(';'))


def same_snapshot(old, new):
    """Ignore the generation timestamp so repeated runs on one session stay no-ops."""
    strip = lambda d: {k: v for k, v in (d or {}).items() if k != 'generated_at'}
    return strip(old) == strip(new)


def previous_status(path):
    """Read the published status; an unreadable file never blocks a new write."""
    try:
        text = path.read_text(encoding='utf-8')
        return json.loads(text[len(STATUS_PREFIX):].strip().rstrip(';'))
    except (OSError, ValueError):
        return {}


def run(root=ROOT, fetcher=fetch, now=None, full=False, accept_revisions=False):
    """All-or-nothing collection. Status is published independently of prices.

    The workflow is scheduled several times per weekday because GitHub may delay or drop
    individual schedule events. A run that finds no new session leaves every file untouched,
    so backup slots do not create empty commits.
    """
    now = now or datetime.now(ZoneInfo('Asia/Seoul'))
    store, output = root / 'data/prices', root / 'docs/prices.js'
    status_path = root / 'docs/update-status.js'
    status = {'attemptedAt': now.isoformat(), 'state': 'failed'}
    try:
        universe, order = tickers(root)
        end = cutoff(now)
        stored = {s: read_csv(store / f'{s}.csv') if (store / f'{s}.csv').exists() else {} for s in order}
        series, revised = {}, {}
        for symbol in order:
            rows, revisions = collect(symbol, stored[symbol], end, fetcher, full)
            if revisions:
                revised[symbol] = revisions
            series[symbol] = rows
        if revised:
            for symbol, revisions in revised.items():
                print(f'Revision {symbol}: {len(revisions)} sessions, e.g. {revisions[:3]}')
            if not (full and accept_revisions):
                raise RevisionError('Vendor revised stored closes; rerun with --full --accept-revisions after review')
        old = read_bundle(output)
        updated = bundle(universe, series)
        changed_csv = [s for s in order if series[s] != stored[s]]
        prior = previous_status(status_path)
        if (not changed_csv and same_snapshot(old, updated)
                and prior.get('state') == 'success' and prior.get('asOf') == updated['as_of']):
            print(f'No new session after {updated["as_of"]}; published files unchanged.')
            return 0
        for symbol in changed_csv:
            atomic_write(store / f'{symbol}.csv', csv_text(series[symbol]))
        if not same_snapshot(old, updated):
            atomic_write(output, PREFIX + json.dumps(updated, ensure_ascii=False, allow_nan=False,
                                                     separators=(',', ':')) + ';\n')
        print(f'Published {len(order)} ETFs through {updated["as_of"]}; {len(changed_csv)} CSV files changed.')
        status.update(state='success', asOf=updated['as_of'])
    except Exception as exc:
        print(f'Update failed: {type(exc).__name__}: {exc}')
    atomic_write(status_path, STATUS_PREFIX + json.dumps(status) + ';\n')
    return 0 if status['state'] == 'success' else 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--full', action='store_true', help='refetch whole histories and report revisions')
    parser.add_argument('--accept-revisions', action='store_true', help='with --full, replace revised closes')
    args = parser.parse_args()
    raise SystemExit(run(full=args.full, accept_revisions=args.accept_revisions))
