"""
Recall pilot: product-testing summary. Reads the Google Sheet tabs (downloaded as CSV) and writes what testers did and said.

Usage:
  python3 pilot/analyze_pilot.py path/to/folder_with_csvs

The folder holds one CSV per sheet tab (File > Download > Comma-separated values, once per tab):
consent, setup, answer, session_done, session_rating, weekly_checkin, feedback, use_this_week.

It reports:
  1. Use: testers who started, days with a finished session, sessions per tester.
  2. Session ratings: too easy, about right, too hard.
  3. Weekly check-ins: usefulness and likelihood to keep using (1 to 5), and every written answer.
  4. Feedback messages, grouped by type, with the screen each came from.
  5. Where testers said they could use a skill this week.
These are notes for improving Recall. They describe what these testers did and said, nothing more.
"""
import argparse
import os

import pandas as pd


def load(folder):
    tabs = {}
    for f in os.listdir(folder):
        if f.endswith('.csv'):
            df = pd.read_csv(os.path.join(folder, f))
            #a row can arrive twice if the page closed while it was sending
            keys = [c for c in ['event', 'code', 'ts'] if c in df.columns]
            tabs[f[:-4]] = df.drop_duplicates(subset=keys) if keys else df
    return tabs


def counts(series):
    vc = series.dropna().astype(str).value_counts()
    return [f'- {k}: {v}' for k, v in vc.items()] or ['- none yet']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--out', default=None)
    a = ap.parse_args()
    tabs = load(a.folder)
    out = ['# Recall pilot: what testers did and said', '']

    consent = tabs.get('consent', pd.DataFrame())
    done = tabs.get('session_done', pd.DataFrame())
    out += ['## Use', '']
    out.append(f'- Testers who started: {consent["code"].nunique() if "code" in consent else 0}')
    if 'code' in done and len(done):
        done = done.assign(date=pd.to_datetime(done['ts']).dt.date)
        per = done.groupby('code')['date'].nunique()
        out.append(f'- Finished sessions: {len(done)} across {done["date"].nunique()} calendar days')
        out.append(f'- Days with a session per tester: median {per.median():.0f}, range {per.min()} to {per.max()}')
    else:
        out.append('- No finished sessions yet')
    out.append('')

    out += ['## Session ratings', '']
    rating = tabs.get('session_rating', pd.DataFrame())
    out += counts(rating['rating']) if 'rating' in rating else ['- none yet']
    out.append('')

    out += ['## Weekly check-ins', '']
    wk = tabs.get('weekly_checkin', pd.DataFrame())
    if len(wk):
        for col, label in [('useful', 'How useful (1 to 5)'), ('keep_using', 'Likely to keep using (1 to 5)')]:
            x = pd.to_numeric(wk[col], errors='coerce').dropna()
            out.append(f'- {label}: median {x.median():.1f} from {len(x)} answers; ' + ', '.join(f'{int(k)}: {v}' for k, v in x.value_counts().sort_index().items()))
        for col, label in [('most_useful', 'Most useful'), ('change_first', 'Change first')]:
            texts = wk[col].dropna().astype(str).str.strip() if col in wk else pd.Series(dtype=str)
            texts = texts[texts != '']
            out += ['', f'**{label}**', ''] + ([f'- ({c}) {t}' for c, t in zip(wk.loc[texts.index, 'code'], texts)] or ['- none'])
    else:
        out.append('- none yet')
    out.append('')

    out += ['## Feedback messages', '']
    fb = tabs.get('feedback', pd.DataFrame())
    if len(fb):
        for kind, g in fb.groupby('kind'):
            out += [f'**{kind}** ({len(g)})', '']
            out += [f'- {r.text} (screen {r.screen}{", question " + str(r.question) if isinstance(r.question, str) and r.question else ""})' for r in g.itertuples()]
            out.append('')
    else:
        out += ['- none yet', '']

    out += ['## Where testers could use a skill this week', '']
    use = tabs.get('use_this_week', pd.DataFrame())
    out += counts(use['answer']) if 'answer' in use else ['- none yet']
    out.append('')

    path = a.out or os.path.join(a.folder, 'pilot_feedback_summary.md')
    with open(path, 'w') as f:
        f.write('\n'.join(out))
    print(f'wrote {path}')


if __name__ == '__main__':
    main()
