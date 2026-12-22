# Phase 10 UI comparison

Compared by eye against `design-references/05-live-results.png` and `10-super-admin-dashboard.png`. Screenshots are in `docs/phase10-screenshots/`
(captured from the production build with fictional data; the dashboard screenshots use the real component on a test harness page).
This is a visual check, not a pixel-diff.

## Live Results (`/live-results`)
Matches: header and navigation, hero with "Live Election Report", Live Updates and Last updated card, four summary tiles with the countdown,
Positions list, position results with ranked candidates and progress bars, distribution donut, bottom row (Recent Votes, Turnout Trend, Quick Actions), contact strip, footer.
Intentional differences: the brand reads "School Voting" (the reference sample shows "VoteSphere"); candidate photos are placeholders when none is uploaded;
the numbers are real published aggregates (or "Not published"); Recent Votes, Turnout Trend and Download are inactive on purpose (they would reveal voting times);
Quick Action "Refresh Data" reloads published data; an Election selector appears only when more than one election is listed; the hero photo does not span the full width at 1280 px (existing artwork).
Fixed: the original layout was clipped between 1180 and 1388 px (fixed pixel columns). Columns are now proportional; the 1388 px layout is unchanged.

## Super Admin dashboard
Matches: dark navy sidebar, white content, royal-blue highlights, welcome banner, two rows of stat cards, Current Election Overview with donut, Live Vote Counts, Election Status,
Recent Activity, Pending Tasks, Quick Actions, Website Hero Management. No footer and no Need Help block. Every number and list now comes from the API (shows "—" until loaded).
Difference: "Live Vote Counts" shows the latest published batch (not live ballots) and says nothing until results are published.

## Phone
`/live-results` on phones uses the existing mobile design with published data only, plus an election picker. No horizontal scrolling at 390 px (tested).
