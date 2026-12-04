# Recall

A skill-retention app for recent graduates. A forgetting model estimates, per person and per skill, how much they still remember and whether it is fading; each day the app gives a 5-minute session on the skills most at risk for the job they want. Capstone project by Renata Ziiangaraeva, Minerva University, CP193 Digital Learning Venture track.

## Open the app

Live app (no install): https://renata-ramil.github.io/recall-app/

It runs in any browser. On a phone it fills the screen; on a laptop it sits as a phone-width column. The transcript upload is simulated in this version (any file shows the same demo courses, and "Skip for now" works too), and every value shown comes from the forgetting model's schedule for a demo user.

## Accounts and fields

The main app has sign up and log in, with the terms of use and privacy policy accepted at sign-up, an Account page (change password, download my data, log out, delete account), a Security and data page and a Help page. In this version accounts stay in the browser on the device: passwords are stored only as a salted PBKDF2 hash, and each account keeps its own progress. There are nine fields, each with its own skills and question bank: data science (10 skills, 100 questions, 3 work scenarios, ranked by real job postings), biology, chemistry, physics, economics, psychology, software engineering, business and marketing analytics, and product and UX design. Outside data science, skills are ranked by how faded they are, since there is no job posting data for those fields yet.

To look around without signing up, choose "Try the demo" on the first screen, or log in with `demo@recall.app` and password `demo2026`. The demo account opens with a week of practice history.

The main app works on phones and laptops. From 960px wide it shows a sidebar, Today with the plan, week, progress and every skill's fade curve side by side, and setup and practice as a centered card. It follows the device's light or dark setting.

## Pilot (Nov 2026)

Pilot app: https://renata-ramil.github.io/recall-app/pilot/?code=YOURCODE. It is product testing: testers use Recall daily and tell me what works and what to change. It has a consent screen with a privacy notice and terms, study codes, the 100 items and 3 scenarios from the data science content bank (new questions are shown before repeats), skills that come back when each person's recall estimate falls to the fade line, a one-tap rating after each session, a four-question check-in on day 3 and then weekly, a feedback button on every screen, and a row in the project's private Google Sheet for each answer, rating, check-in and message. Setup steps: `pilot/PILOT_SETUP.md`. Landing page with a price: https://renata-ramil.github.io/recall-app/landing/

## What is in this repository

| Folder | What |
| --- | --- |
| `docs/` | The built app, served by GitHub Pages. No action needed here. |
| `app/` | Source of the React front end: the designed screens, the api module that holds every model value, and the state store. |
| `model/` | The hierarchical forgetting model in PyMC: the first version, the 4-chain run, the real Duolingo run, and outputs (summaries, diagnostics, calibration plots, the demo schedule). `floor_model.py` tests whether recall levels off after months (plain curve against a curve with a floor). |
| `content/` | The data science module: 100 recall items and 3 scenarios, the validation script, and `more_items.py` with items 05 to 10 for each topic. |
| `app/src/content/modules/` | Question banks for the other eight fields. |
| `jobs/` | Job weights from real postings: the script, the weights per role, a chart, and a spot-check sheet of matched phrases. |
| `pilot/` | Pilot setup steps, the Google Sheet logger (Apps Script) and the pilot analysis script. |
| `tests/` | The user-test protocol, the notes template, and the scripts that summarize the notes and check saturation. |

## Running things yourself

Front end: `cd app && npm install && npm run dev`, then open http://localhost:5173.

Model: `pip install pymc arviz pandas matplotlib`, then `python3 model/run_model.py` (synthetic data) or `python3 model/run_real_duolingo.py path/to/settles.acl16.learning_traces.13m.csv.gz` (the Duolingo file from Harvard Dataverse, doi:10.7910/DVN/N8XJME).

Job weights: download the four CSVs from github.com/picklesueat/data_jobs_data (Glassdoor postings, June 2020), then `python3 jobs/job_weights.py path/to/data_jobs_data/data`.

Gilroy is a commercial typeface; the font files in `app/public/fonts` and `docs/fonts` are used under a personal license for this prototype.
