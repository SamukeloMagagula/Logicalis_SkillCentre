# Logicalis SkillCentre

A small, static web app for tracking engineer certifications and exam progress.
No backend, no install — double-click `index.html` and it runs.

## Run

Double-click `index.html`. That's it.

(Everything runs in the browser. Data is stored in your browser's
`localStorage`, so it survives refreshes on this laptop. Clearing site data
wipes it — export regularly if the data matters.)

## What it does

- **People** — add engineers, assign certs
- **In Progress** — anyone currently *Booked* or *Studying* for an exam
- **Expiring Soon** — certs that lapse within 90 days (sorted most-urgent first)
- **Export / Import JSON** — back up or move your data

## Customising lists (vendors, offices, certs…)

Open `config.js` in any text editor. The lists in there drive the dropdowns
in the UI. Add a vendor, save, refresh the page — it shows up.

```js
window.CONFIG = {
  vendors: ["Cisco", "Microsoft Azure", ...],
  offices: ["Johannesburg", ...],
  titles:  ["Network Engineer", ...],
  statuses:["Passed", "Booked", "Studying", "Failed", "Expired"],
  certs:   [{ name: "CCNA", vendor: "Cisco" }, ...]
};
```

Notes:
- The *Booked* and *Studying* statuses are what drive the **In Progress**
  tab — don't rename them unless you also update `app.js`.
- `Passed` + an expiry date is what drives the **Expiring Soon** tab.

## Files

```
SkillCentre/
├── index.html    # the page
├── app.js        # all the logic
├── styles.css    # visual polish on top of Tailwind
├── config.js     # EDIT THIS to change vendor / office / cert lists
└── README.md
```

## Backups

Click **Export JSON** in the header to download a snapshot of your people +
certs. **Import JSON** replaces the current data with a file you pick.
