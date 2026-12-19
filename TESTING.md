# VoicePoint Media: Test Plan

## Automated (runs now, no database needed)
`npm test` runs `tests/*.test.ts` with Node's built-in runner. Covers: theme CSS injection defences, real-image detection and unsafe-SVG refusal, YouTube link parsing, reading time. **12 tests passing when last run.**

## Manual permission tests (need a Supabase project; create one test user per role)
Run each as the stated user. "Expected" is the pass condition. Record Pass/Fail and date.

| # | As | Action | Expected |
|---|----|--------|----------|
| 1 | Administrator | Assign the Owner role to anyone, including self | Refused |
| 2 | Administrator | Create a role containing a permission the Administrator lacks (e.g. backups) | Refused |
| 3 | Owner | Suspend the only active Owner | Refused ("last active Owner") |
| 4 | Suspended user | Update own profile to status = active (try via browser console / REST) | Refused |
| 5 | Reporter | Publish own article (call `transition_article` to `published`) | Refused |
| 6 | Reporter | Submit own draft; Editor approves and publishes | Succeeds; 3 rows in history |
| 7 | Editor | Move an article from `draft` straight to `published` | Refused (illegal transition) |
| 8 | Any editor | Set article `status` with a plain table update | Refused (trigger) |
| 9 | Sports Editor (scoped to Sports) | Publish a Politics article | Refused |
| 10 | Sports Editor (scoped to Sports) | Publish a Sports article | Succeeds |
| 11 | Anonymous | Read a draft article, submissions, activity_logs, a profile email | None visible |
| 12 | Anonymous | Submit a news tip | Succeeds; cannot read it back |
| 13 | Anonymous | Submit 6 tips in an hour from one connection | 6th refused |
| 14 | Contributor | Open /newsroom/roles, /newsroom/users | Redirected to login with "denied" |
| 15 | Brand editor (settings.edit_brand only) | Change SEO settings | Refused |
| 16 | Owner | Upload an SVG containing `<script>` as logo | Refused |
| 17 | Owner | Upload a `.jpg` file that is really a text file | Refused |
| 18 | Owner | Delete a category that has articles without choosing a replacement | Refused; with replacement, articles move |
| 19 | Any | Edit and save a page twice | Two earlier versions listed |
| 20 | Owner | Change primary colour and logo | Public site reflects within ~60 s |
| 21 | Owner | Schedule an article 2 minutes ahead | Appears after cron runs |
| 22 | Reporter | Edit someone else's draft | Refused |

## Before launch
Load test the homepage and an article page; run Lighthouse on a mid-range phone profile; test on a throttled 3G connection; complete the backup restore drill in `docs/BACKUPS.md`.
