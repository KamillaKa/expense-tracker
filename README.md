# Expense Tracker

A personal expense tracker that runs entirely in the browser. Income and expenses are saved in `localStorage` on your device and are not sent to a server.

## Features

- Add and delete income and expenses
- Categorize each transaction
- Filter the list by type and category
- See your balance, total income, and total expenses
- Transactions persist across reloads
- Unreadable saved data is cleared; invalid entries are dropped
- Responsive layout, keyboard access, and form validation

## Run locally

Node.js 20 or newer is required.

```bash
npm install
npm run dev
```

Vite serves the app under `/expense-tracker/` (see the URL it prints).

To check the production build:

```bash
npm run build
npm run preview
```

## GitHub Pages

The Vite `base` is `/expense-tracker/`, which matches a project site at `https://<user>.github.io/expense-tracker/`.

`.github/workflows/pages.yml` builds the app and deploys `dist` with GitHub Actions on every push to `main`.

Publishing still requires Pages to be enabled for this repository (Settings → Pages → Build and deployment → Source: GitHub Actions). This project does not change repository settings.

## Saved data

`localStorage` key: `expense-tracker.transactions`.

The value is a JSON array. Each transaction has `id`, `type` (`income` or `expense`), `amount` (integer cents), `category`, `description` (optional), `date` (`YYYY-MM-DD`), and `createdAt`. Amounts display as euros.
