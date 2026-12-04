# Expense Tracker

A personal finance web application designed to help users track their income, expenses, and spending habits. The application provides a clear overview of financial activity through transaction management, balance calculations, and visual spending summaries.

## Live Demo

[Try Expense Tracker](https://kamillaka.github.io/expense-tracker/)

## Features

- Add and delete income and expense transactions
- Categorize transactions
- Filter transactions by type and category
- Calculate total income, expenses, and current balance
- Visualize spending by category
- Save transactions automatically using localStorage
- Validate user input and handle invalid stored data
- Responsive layout with keyboard-accessible controls

## Technologies

- HTML5
- CSS3
- TypeScript
- Vite
- Web Storage API (localStorage)
- GitHub Actions
- GitHub Pages

## Technical Implementation

The application runs entirely in the browser without a backend or external database. Transactions are stored locally using the Web Storage API.

Monetary values are stored as integer cents to avoid common floating-point precision issues. Financial summaries and spending visualizations update dynamically when transactions change.

The interface is designed with responsiveness, usability, and accessibility in mind.

## Getting Started

### Prerequisites

- Node.js 22.12 or newer within a supported release
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/kamillaka/expense-tracker.git
cd expense-tracker
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### Production Build

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Deployment

The application is hosted on GitHub Pages. GitHub Actions builds and deploys the production files automatically when changes are pushed to the main branch.

## Data Storage

Transaction data is stored in the user's browser using localStorage. No financial information is sent to a server.

Clearing browser storage will remove the saved transactions.

## Future Improvements

- Editing existing transactions
- Monthly spending summaries
- Budget management
- CSV import and export
- Additional financial visualizations