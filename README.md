# Breadcrumbs for EspoCRM

**A trail of the last screens you viewed, at the top left: records, lists, Administration pages and quick views, one click away.**

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![EspoCRM 10.0.3+](https://img.shields.io/badge/EspoCRM-10.0.3%2B-5c7cfa.svg)

![The trail at the top left reads Field Manager · Contact › 2027 contract renewal › Emma Leroy; its list is open below and shows the last screens of the day with their times: Emma Leroy, 2027 contract renewal, Field Manager · Contact, Claire Martin (quick view), ACME Industries, Accounts and Home](docs/screenshots/trail.png)

## What it does

EspoCRM 10 remembers the records you opened, behind the small clock button at the top right. Administration pages, lists and records seen in a quick view are not in it. This extension adds a trail of every screen you go through, where the eye starts: at the top left, next to the menu. The clock button stays as it is.

### The trail

- **Every screen.** Records, lists, the dashboard, the calendar and other module pages, every Administration page and the records you open in a quick view. Administration pages are named with their entity (**Field Manager · Contact**), and a list of related records with its record (**ACME Industries · Contacts**).
- **A history.** Each screen you open is added at the end, with the icon and colour of its entity; the screen you are on is highlighted. A screen you open again is added again, and the earlier steps stay where they were. The same screen twice in a row (a reload, the same quick view opened again) is one step.
- **Quick views.** A record seen in a quick view is marked ⧉, and its step opens the quick view again over the current page. Ctrl+click (Cmd+click on a Mac) opens the full record in a new tab, as with any step.
- **As much as fits.** The most recent steps show; the older ones step aside when the bar is full, and come back when there is room, for example when you collapse the side menu.
- **The last 30 in a list.** The ⌄ button opens the last 30 screens, grouped by day, with the time you saw them and **Clear** to start again.

The pages to create or edit a record and the login page are not recorded. A record that was deleted leaves the trail.

### Chips or text

Each user chooses in **Preferences → User Interface → Recent screens trail**: **Chips** (the default, shown above) or **Text**, plain links separated by ›, lighter on the eye:

![The same trail as text links: Claire Martin (quick view) › Field Manager · Contact › 2027 contract renewal › Emma Leroy](docs/screenshots/text-style.png)

With the navigation bar on top (tabs at the top instead of the side menu), there is no room left next to the tabs: only the ⌄ button shows, with the same list. On phones the trail is hidden.

## Privacy and access rights

- **In your browser only.** The trail is kept in the browser of each user (local storage), shared by their tabs. Nothing is sent to the server or stored in the database, and other users never see it.
- **Cleared at logout.** Logging out clears the trail on that computer. If the browser is closed without logging out, the trail stays there until the next logout or a click on **Clear**. It holds page titles and links only, never record data.
- **Rights checked again.** Each time the trail shows, the user's rights are checked again: if their role loses access to an entity, its steps disappear, and Administration pages show only for administrators. Opening a step goes through EspoCRM's usual checks.
- **Not in the portal.** Portal users get no trail.

## Installation

1. Download `breadcrumbs-x.y.z.zip`.
2. In EspoCRM, go to **Administration → Extensions**, upload the file and click **Install**.
3. Reload the page in your browser.

Requirements: EspoCRM 10.0.3 or later. The trail takes its colours from the theme: EspoCRM's own themes and [Lucid](https://github.com/AlexisSantin/espocrm-lucid-theme), light or dark. Uninstalling the extension removes the trail; the clock button was never touched.

## Development

Requires Node.js 20 or later.

```bash
npm install
npm test             # unit tests of the trail logic
npm run sync         # copy src/ into the EspoCRM instance in ../site
npm run clear-cache
npm run extension    # build build/breadcrumbs-x.y.z.zip
```

## License

GNU Affero General Public License v3.0 or later, like EspoCRM. See [LICENSE](LICENSE).
