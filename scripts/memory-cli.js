#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');

function loadEnvFile(envPath) {
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split(/\n/).forEach(line => {
      const match = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
      if (match) {
        const key = match[1].trim();
        const val = match[2].trim().replace(/^['"]|['"]$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    });
  }
}

loadEnvFile(path.join(process.cwd(), '.env'));
if (!process.env.MIADI_API_TOKEN_WRITER && !process.env.TOKEN) {
  loadEnvFile(path.join(os.homedir(), '.env'));
}

const [,, command, ...args] = process.argv;
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TOKEN = process.env.MIADI_API_TOKEN_WRITER || process.env.TOKEN;

if (!TOKEN) {
  console.error('MIADI_API_TOKEN_WRITER or TOKEN environment variable is required');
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
    default:
      console.log('Usage: memory-cli.js <command>');
      console.log('Commands:');
      console.log('  store <key> <value> [ttl]  Store value with optional TTL');
      console.log('  ttl <key> <ttl>            Update TTL for existing key');
  }
})();
