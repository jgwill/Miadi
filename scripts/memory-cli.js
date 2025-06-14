#!/usr/bin/env node

const [,, command, ...args] = process.argv;
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TOKEN = process.env.ITERAX_TOKEN_WRITER || process.env.TOKEN;

if (!TOKEN) {
  console.error('ITERAX_TOKEN_WRITER or TOKEN environment variable is required');
  process.exit(1);
}

async function store(key, value, ttl = -1) {
  const res = await fetch(`${BASE_URL}/api/memory`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ key, value, ttl })
  });
  const text = await res.text();
  console.log(text);
}

async function updateTTL(key, ttl) {
  const res = await fetch(`${BASE_URL}/api/memory/ttl`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ key, ttl: Number(ttl) })
  });
  const text = await res.text();
  console.log(text);
}

async function scanValues(params = {}) {
  const url = new URL(`${BASE_URL}/api/scan-values`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      url.searchParams.append(key, String(value));
    }
  });
  const res = await fetch(url.toString(), {
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
    }
  });
  const text = await res.text();
  console.log(text);
}

(async () => {
  switch (command) {
    case 'store':
      if (args.length < 2) {
        console.log('Usage: memory-cli.js store <key> <value> [ttl]');
        process.exit(1);
      }
      await store(args[0], args[1], args[2] ? Number(args[2]) : -1);
      break;
    case 'ttl':
      if (args.length < 2) {
        console.log('Usage: memory-cli.js ttl <key> <ttl>');
        process.exit(1);
      }
      await updateTTL(args[0], args[1]);
      break;
    case 'scan-values':
      const params = {};
      for (let i = 0; i < args.length; i++) {
        const [key, value] = args[i].split('=');
        params[key] = value;
      }
      await scanValues(params);
      break;
    default:
      console.log('Usage: memory-cli.js <command>');
      console.log('Commands:');
      console.log('  store <key> <value> [ttl]  Store value with optional TTL');
      console.log('  ttl <key> <ttl>            Update TTL for existing key');
      console.log('  scan-values [pattern=*] [limit=100] [scanLimit=3000] [regex=...]');
  }
})();
