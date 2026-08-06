# Counter POS

A simple point-of-sale web app built for independent shops (wine & spirits, hardware stores) that don't typically have POS systems.

## Features
- Sell screen with live cart and checkout
- Automatic stock deduction on every sale
- Low-stock alerts
- Daily sales report (revenue, items sold, transaction log)
- Data saved automatically in the browser (per device)

## Deploying on Vercel
1. Push this repo to GitHub
2. Go to vercel.com → "Add New" → "Project"
3. Select this repository
4. Vercel will auto-detect it as a Vite project — click "Deploy"
5. You'll get a live link like `counter-pos.vercel.app`

## Running locally (optional)
```
npm install
npm run dev
```

## Note on data storage
This version saves data in the browser's local storage, meaning data is tied to the specific device/browser it's used on. For a shop with multiple devices or staff, the next step is connecting a real database (e.g. Supabase) so data syncs across devices.
