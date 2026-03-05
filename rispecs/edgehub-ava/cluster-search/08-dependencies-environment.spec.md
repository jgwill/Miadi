# Dependencies and Environment Specification

**Version**: 1.0
**Purpose**: Complete project setup guide for Cluster Search implementation
**Framework**: RISE Phase 3 (Export Optimization)

## Overview

This specification provides complete dependency requirements, environment configuration, and setup instructions for implementing the Cluster Search system from scratch.

---

## Package Dependencies

### Core Framework

\`\`\`json
{
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "typescript": "^5.6.0"
  }
}
\`\`\`

**Rationale**:
- **Next.js 15**: App Router, Server Components, Server Actions
- **React 19**: Latest features, improved performance
- **TypeScript**: Type safety and IDE support

---

### Redis & Data Storage

\`\`\`json
{
  "dependencies": {
    "@upstash/redis": "latest",
    "@vercel/kv": "latest"
  }
}
\`\`\`

**Rationale**:
- **@upstash/redis**: Primary Redis client for server-side operations
- **@vercel/kv**: Alternative KV client (uses same Upstash backend)

**Environment Variables Required**:
\`\`\`env
KV_REST_API_URL=https://your-redis-url.upstash.io
KV_REST_API_TOKEN=your_redis_token
\`\`\`

---

### UI Component Libraries

\`\`\`json
{
  "dependencies": {
    "@radix-ui/react-dialog": "latest",
    "@radix-ui/react-toast": "latest",
    "@radix-ui/react-select": "latest",
    "@radix-ui/react-scroll-area": "latest",
    "lucide-react": "^0.454.0"
  }
}
\`\`\`

**Rationale**:
- **Radix UI**: Accessible, unstyled component primitives
- **lucide-react**: Icon library (Search, X, Eye, Key, etc.)

**Used In**:
- Dialog/Modal: KeyContentOverlay component
- Toast: Copy confirmations, save notifications
- Select: Dropdown selectors (if needed)
- Icons: All UI elements (Search, Close, Navigation, etc.)

---

### Styling

\`\`\`json
{
  "dependencies": {
    "tailwindcss": "^3.4.0",
    "@tailwindcss/typography": "latest",
    "autoprefixer": "^10.4.20",
    "clsx": "^2.1.1",
    "class-variance-authority": "^0.7.1"
  }
}
\`\`\`

**Rationale**:
- **TailwindCSS**: Utility-first CSS framework
- **@tailwindcss/typography**: Prose styling for Markdown content
- **clsx**: Conditional className composition
- **cva**: Component variant styling

**Tailwind Config** (`tailwind.config.ts`):
\`\`\`typescript
import type { Config } from "tailwindcss"

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Add custom colors if needed
      },
    },
  },
  plugins: [
    require("@tailwindcss/typography"),
  ],
}

export default config
\`\`\`

---

### Utilities

\`\`\`json
{
  "dependencies": {
    "date-fns": "^4.1.0"
  }
}
\`\`\`

**Rationale**:
- **date-fns**: Date formatting for timestamps

---

### Development Dependencies

\`\`\`json
{
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^15.0.0"
  }
}
\`\`\`

---

## Complete package.json

\`\`\`json
{
  "name": "cluster-search-system",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "typescript": "^5.6.0",
    "@upstash/redis": "latest",
    "@vercel/kv": "latest",
    "@radix-ui/react-dialog": "latest",
    "@radix-ui/react-toast": "latest",
    "@radix-ui/react-select": "latest",
    "@radix-ui/react-scroll-area": "latest",
    "lucide-react": "^0.454.0",
    "tailwindcss": "^3.4.0",
    "@tailwindcss/typography": "latest",
    "autoprefixer": "^10.4.20",
    "clsx": "^2.1.1",
    "class-variance-authority": "^0.7.1",
    "date-fns": "^4.1.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^15.0.0"
  }
}
\`\`\`

---

## Environment Variables

### Required Variables

Create `.env.local` file:

\`\`\`env
# Redis/KV Configuration (Required)
KV_REST_API_URL=https://your-redis-instance.upstash.io
KV_REST_API_TOKEN=your_long_redis_token_here

# Authentication Tokens (Required)
ITERAX_TOKEN=your_read_token_here
ITERAX_TOKEN_WRITER=your_write_token_here

# Optional: For development
NODE_ENV=development
\`\`\`

### Environment Variable Details

**KV_REST_API_URL**:
- **Purpose**: Upstash Redis REST API endpoint
- **Format**: `https://[name]-[id].upstash.io`
- **How to Get**: Create Redis database at upstash.com → Copy REST URL
- **Used In**: Redis client initialization

**KV_REST_API_TOKEN**:
- **Purpose**: Authentication token for Redis API
- **Format**: Long alphanumeric string
- **How to Get**: Upstash dashboard → Copy REST Token
- **Used In**: Redis client initialization

**ITERAX_TOKEN**:
- **Purpose**: Read-only API authentication token
- **Format**: Any secure random string
- **How to Get**: Generate with `openssl rand -base64 32`
- **Used In**: API route authentication (read operations)

**ITERAX_TOKEN_WRITER**:
- **Purpose**: Read-write API authentication token
- **Format**: Any secure random string (different from ITERAX_TOKEN)
- **How to Get**: Generate with `openssl rand -base64 32`
- **Used In**: API route authentication (write operations)

### Generating Secure Tokens

\`\`\`bash
# Generate read token
openssl rand -base64 32

# Generate write token (use different value)
openssl rand -base64 32
\`\`\`

---

## Directory Structure

\`\`\`
cluster-search-system/
├── app/
│   ├── api/
│   │   └── cluster/
│   │       ├── search/
│   │       │   └── route.ts
│   │       └── view-key/
│   │           └── route.ts
│   ├── c/
│   │   ├── page.tsx                    # Search entry
│   │   ├── loading.tsx
│   │   └── [term]/
│   │       ├── page.tsx                # Cluster visualization
│   │       └── loading.tsx
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── advanced-cluster-view.tsx
│   ├── glyph-search-panel.tsx
│   ├── key-content-overlay.tsx
│   ├── content-renderer.tsx            # For JSON/Markdown rendering
│   ├── json-editor.tsx                 # For editing JSON
│   └── markdown-editor.tsx             # For editing Markdown
├── lib/
│   ├── redis-smart.ts
│   ├── scan-subkeys.ts
│   ├── glyph-map.ts
│   ├── client-auth.ts
│   ├── server-auth.ts                  # Server action for token retrieval
│   └── json-utils.ts                   # isJsonContent helper
├── types/
│   └── cluster-search.ts               # All TypeScript interfaces
├── public/
│   └── (static assets)
├── .env.local                          # Environment variables (git-ignored)
├── .gitignore
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
\`\`\`

---

## Configuration Files

### next.config.js

\`\`\`javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable React strict mode
  reactStrictMode: true,

  // Ignore ESLint and TypeScript errors during builds (optional)
  eslint: {
    ignoreDuringBuilds: false,  // Set to true to ignore
  },
  typescript: {
    ignoreBuildErrors: false,   // Set to true to ignore
  },

  // Environment variables exposed to browser (if needed)
  env: {
    // Add public env vars here if needed
  },
}

module.exports = nextConfig
\`\`\`

### tsconfig.json

\`\`\`json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
\`\`\`

### postcss.config.js

\`\`\`javascript
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
\`\`\`

### .gitignore

\`\`\`
# Dependencies
node_modules/
.pnp
.pnp.js

# Testing
coverage/

# Next.js
.next/
out/
build/
dist/

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Debug logs
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# IDE
.vscode/
.idea/
*.swp
*.swo
*~

# OS
.DS_Store
Thumbs.db
\`\`\`

---

## Setup Instructions

### 1. Initialize Project

\`\`\`bash
# Create new Next.js project
npx create-next-app@latest cluster-search-system --typescript --tailwind --app --eslint

# Navigate to project
cd cluster-search-system

# Install additional dependencies
npm install @upstash/redis @vercel/kv
npm install @radix-ui/react-dialog @radix-ui/react-toast @radix-ui/react-scroll-area
npm install lucide-react clsx class-variance-authority date-fns
npm install @tailwindcss/typography
\`\`\`

### 2. Set Up Redis Database

**Option A: Upstash (Recommended)**
1. Go to https://upstash.com
2. Create account and new Redis database
3. Copy REST URL and REST Token
4. Add to `.env.local`

**Option B: Local Redis with Upstash Proxy**
1. Install Redis locally
2. Use Upstash REST proxy configuration
3. Configure environment variables

### 3. Configure Environment

\`\`\`bash
# Create .env.local file
cat > .env.local << 'EOF'
KV_REST_API_URL=https://your-redis-url.upstash.io
KV_REST_API_TOKEN=your_redis_token
ITERAX_TOKEN=$(openssl rand -base64 32)
ITERAX_TOKEN_WRITER=$(openssl rand -base64 32)
NODE_ENV=development
EOF

# Generate actual tokens
echo "ITERAX_TOKEN=$(openssl rand -base64 32)" >> .env.local
echo "ITERAX_TOKEN_WRITER=$(openssl rand -base64 32)" >> .env.local
\`\`\`

### 4. Create Directory Structure

\`\`\`bash
# Create API routes
mkdir -p app/api/cluster/search
mkdir -p app/api/cluster/view-key

# Create app routes
mkdir -p app/c/\[term\]

# Create library and components directories
mkdir -p lib
mkdir -p components
mkdir -p types
\`\`\`

### 5. Implement Components

Follow the specifications to create each file:

1. **Helper Libraries** (lib/):
   - `redis-smart.ts` (Spec 06)
   - `scan-subkeys.ts` (Spec 06)
   - `glyph-map.ts` (Spec 06)
   - `client-auth.ts` (Spec 06)
   - `server-auth.ts` (Server action for token retrieval)
   - `json-utils.ts` (isJsonContent helper)

2. **API Routes** (app/api/cluster/):
   - `search/route.ts` (Spec 04)
   - `view-key/route.ts` (Spec 04)

3. **Pages** (app/c/):
   - `page.tsx` (Spec 01)
   - `[term]/page.tsx` (Spec 02)

4. **Components** (components/):
   - `advanced-cluster-view.tsx` (Spec 02)
   - `glyph-search-panel.tsx` (Spec 03)
   - `key-content-overlay.tsx` (Spec 05)
   - Supporting components (content-renderer, editors)

5. **Type Definitions** (types/):
   - `cluster-search.ts` (Spec 07)

### 6. Run Development Server

\`\`\`bash
# Start development server
npm run dev

# Open browser
open http://localhost:3000/c
\`\`\`

### 7. Test Cluster Search

\`\`\`bash
# Add test keys to Redis (using Redis CLI or Upstash console)
SET "config:database" '{"host":"localhost","port":5432}'
SET "config:api" '{"url":"https://api.example.com"}'
SET "redstones:story" "Once upon a time..."
SET "lattices:users" '["alice","bob","charlie"]'
\`\`\`

Then navigate to:
- `http://localhost:3000/c` - Search entry page
- `http://localhost:3000/c/config` - Cluster view for "config" keys

---

## Deployment

### Vercel Deployment

\`\`\`bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Add environment variables in Vercel dashboard:
# - KV_REST_API_URL
# - KV_REST_API_TOKEN
# - ITERAX_TOKEN
# - ITERAX_TOKEN_WRITER
\`\`\`

### Self-Hosted Deployment

\`\`\`bash
# Build production version
npm run build

# Start production server
npm run start
\`\`\`

**Environment Variables**:
- Set all required environment variables on server
- Use process manager (PM2, systemd) for production
- Configure reverse proxy (nginx, Caddy) if needed

---

## Troubleshooting

### Redis Connection Issues

\`\`\`bash
# Test Redis connection
node -e "
const { Redis } = require('@upstash/redis');
const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN
});
redis.ping().then(console.log).catch(console.error);
"
\`\`\`

### Authentication Errors

- Verify tokens are set in `.env.local`
- Check token format (base64, no whitespace)
- Ensure client-side code uses `authenticatedFetch()`
- Verify API routes validate tokens correctly

### TypeScript Errors

- Run `npm run lint` to check for errors
- Ensure all types imported from `@/types/cluster-search`
- Check `tsconfig.json` paths configuration

### Build Errors

- Clear Next.js cache: `rm -rf .next`
- Reinstall dependencies: `rm -rf node_modules && npm install`
- Check for circular dependencies

---

## Performance Optimization

### Redis Query Optimization

- Use `SCAN` instead of `KEYS` for large datasets
- Implement pagination for >1000 key results
- Cache frequently accessed keys client-side
- Use Redis pipeline for batch operations

### Client-Side Optimization

- Implement virtual scrolling for large key lists
- Debounce search input (300ms)
- Use React.memo for expensive components
- Lazy load KeyContentOverlay component

### Build Optimization

\`\`\`javascript
// next.config.js optimizations
const nextConfig = {
  // ... other config

  // Optimize images
  images: {
    formats: ['image/avif', 'image/webp'],
  },

  // Enable SWC minification
  swcMinify: true,

  // Compress responses
  compress: true,
}
\`\`\`

---

## Security Considerations

### Token Security

- **Never commit `.env.local`** to version control
- **Rotate tokens regularly** (monthly recommended)
- **Use different tokens** for read/write operations
- **Validate tokens** on every API request

### Redis Security

- **Use HTTPS** for Upstash connections
- **Enable TLS** if self-hosting Redis
- **Limit key patterns** to prevent unauthorized access
- **Implement rate limiting** on API routes

### Client-Side Security

- **Sanitize user input** before sending to API
- **Validate search patterns** to prevent injection
- **Use CSP headers** to prevent XSS
- **Enable CORS** only for trusted origins

---

## Monitoring and Logging

### Logging Setup

\`\`\`typescript
// lib/logger.ts
export function logError(context: string, error: unknown) {
  console.error(`[${context}]`, error)
  // Add external logging service (Sentry, LogRocket, etc.)
}

export function logInfo(context: string, message: string) {
  console.log(`[${context}]`, message)
}
\`\`\`

### Usage in Components

\`\`\`typescript
import { logError, logInfo } from "@/lib/logger"

try {
  const data = await fetchKeyContent(key)
  logInfo("KeyContentOverlay", `Fetched content for ${key}`)
} catch (error) {
  logError("KeyContentOverlay", error)
}
\`\`\`

### Monitoring Metrics

- API response times
- Redis query performance
- Error rates by endpoint
- User search patterns
- Key access frequency

---

## Next Steps After Setup

1. **Test all features**: Search, visualization, navigation, editing
2. **Add sample data**: Create test keys representing real use cases
3. **Customize styling**: Adjust TailwindCSS colors, spacing, typography
4. **Implement analytics**: Track user interactions and search patterns
5. **Add documentation**: Create user guides and API documentation
6. **Set up CI/CD**: Automate testing and deployment
7. **Performance testing**: Load test with large datasets
8. **Security audit**: Review authentication and authorization logic

---

**Framework Compliance**: RISE Phase 3 - Export Optimization
**Purpose**: Enable complete project setup from specifications alone
**Completeness**: All dependencies, configuration, and setup steps documented
