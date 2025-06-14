#!/usr/bin/env python3
import os
import sys
import json
import requests

BASE_URL = os.getenv('BASE_URL', 'http://localhost:3000')
TOKEN = os.getenv('ITERAX_TOKEN_WRITER') or os.getenv('TOKEN')

if not TOKEN:
    print('ITERAX_TOKEN_WRITER or TOKEN environment variable is required', file=sys.stderr)
    sys.exit(1)

headers = {
    'Authorization': f'Bearer {TOKEN}',
    'Content-Type': 'application/json'
}

def store(key, value, ttl=-1):
    payload = {'key': key, 'value': value, 'ttl': ttl}
    r = requests.post(f'{BASE_URL}/api/memory', headers=headers, json=payload)
    print(r.text)

def update_ttl(key, ttl):
    payload = {'key': key, 'ttl': int(ttl)}
    r = requests.post(f'{BASE_URL}/api/memory/ttl', headers=headers, json=payload)
    print(r.text)

def scan_values(**params):
    r = requests.get(f'{BASE_URL}/api/scan-values', headers={'Authorization': f'Bearer {TOKEN}'}, params=params)
    print(r.text)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('Usage: memory_cli.py <command>')
        print('Commands:')
        print('  store <key> <value> [ttl]  Store value with optional TTL')
        print('  ttl <key> <ttl>            Update TTL for existing key')
        print('  scan-values [pattern=*] [limit=100] [scanLimit=3000] [regex=...]')
        sys.exit(1)

    command = sys.argv[1]
    if command == 'store':
        if len(sys.argv) < 4:
            print('Usage: memory_cli.py store <key> <value> [ttl]')
            sys.exit(1)
        ttl = int(sys.argv[4]) if len(sys.argv) >= 5 else -1
        store(sys.argv[2], sys.argv[3], ttl)
    elif command == 'ttl':
        if len(sys.argv) < 4:
            print('Usage: memory_cli.py ttl <key> <ttl>')
            sys.exit(1)
        update_ttl(sys.argv[2], sys.argv[3])
    elif command == 'scan-values':
        params = {}
        for arg in sys.argv[2:]:
            if '=' in arg:
                k, v = arg.split('=', 1)
                params[k] = v
        scan_values(**params)
    else:
        print('Unknown command')

