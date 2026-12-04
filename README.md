# FinHealth Analyzer

A local financial health analysis platform built with Next.js, Tailwind CSS, Recharts, Prisma, and SQLite.

## Run locally

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`. The application includes fictional ABC Manufacturing Ltd. demo data for 2023–2025.

## Tests

```bash
npm test
npm run build
```

## Data and calculations

- Financial formulas are centralized in `src/lib/finance.ts`.
- SQLite persistence is configured through Prisma in `prisma/schema.prisma`.
- The demo data is fictional and clearly labeled in the interface.
- No API keys or external financial services are required.
