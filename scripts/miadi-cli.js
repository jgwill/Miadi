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

async function gatherMemory(params = {}) {
  const url = new URL(`${BASE_URL}/api/gather-memory`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined) url.searchParams.append(k, String(v));
  });
  const res = await fetch(url.toString(), {
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
    }
  });
  const text = await res.text();
  console.log(text);
}

async function collectMemory(keys = [], limit) {
  const body = { keys };
  if (limit !== undefined) body.limit = limit;
  const res = await fetch(`${BASE_URL}/api/collect-memory`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  console.log(text);
}

function parseParams(list) {
  const params = {};
  for (const arg of list) {
    const [k, v] = arg.split('=');
    params[k] = v;
  }
  return params;
}

(async () => {
  switch (command) {
    case 'store':
      if (args.length < 2) {
        console.log('Usage: miadi-cli.js store <key> <value> [ttl]');
        process.exit(1);
      }
      await store(args[0], args[1], args[2] ? Number(args[2]) : -1);
      break;
    case 'ttl':
      if (args.length < 2) {
        console.log('Usage: miadi-cli.js ttl <key> <ttl>');
        process.exit(1);
      }
      await updateTTL(args[0], args[1]);
      break;
    case 'gather-memory':
      await gatherMemory(parseParams(args));
      break;
    case 'collect-memory': {
      let limit;
      const keys = [];
      for (const arg of args) {
        if (arg.startsWith('limit=')) {
          limit = Number(arg.split('=')[1]);
        } else {
          keys.push(arg);
        }
      }
      if (keys.length === 0) {
        console.log('Usage: miadi-cli.js collect-memory <key1> [key2 ...] [limit=N]');
        process.exit(1);
      }
      await collectMemory(keys, limit);
      break;
    }
    default:
      console.log('Usage: miadi-cli.js <command>');
      console.log('Commands:');
      console.log('  store <key> <value> [ttl]  Store value with optional TTL');
      console.log('  ttl <key> <ttl>            Update TTL for existing key');
      console.log('  gather-memory [pattern=*] [limit=100] [scanLimit=3000] [regex=...]');
      console.log('  collect-memory <key1> [key2 ...] [limit=N]  Fetch listed keys');
  }
})();
