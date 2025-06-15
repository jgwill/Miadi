# Installation Guide

Follow these steps to get Narrative Group Database running locally.

## 1. Clone the repository

\`\`\`bash
git clone https://github.com/your-org/narrative-group-database.git
cd narrative-group-database
\`\`\`

## 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials:

\`\`\`bash
cp .env.example .env
# then edit .env to add your values
\`\`\`

Required variables:
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `PORTAL_USER`
- `PORTAL_PASSWORD`

Optional integrations include `OPENAI_API_KEY`, `GITHUB_WEBHOOK_SECRET`, `QSTASH_TOKEN`, `ITERAX_TOKEN`, and `ITERAX_TOKEN_WRITER`.

## 3. Install dependencies

\`\`\`bash
npm install
\`\`\`

## 4. Start the development server

\`\`\`bash
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000) in your browser.
### Production build
Run `./scripts/launch-prod.sh` to build and serve on port 6666.


Refer to the `README.md` for CLI examples and more details.
