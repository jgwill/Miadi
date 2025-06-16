#!/usr/bin/env python3
import os
import sys
import json
import requests


def load_env_file(path):
    if os.path.exists(path):
        with open(path) as f:
            for line in f:
                if '=' in line and not line.strip().startswith('#'):
                    key, val = line.strip().split('=', 1)
                    if key not in os.environ:
                        os.environ[key] = val.strip().strip('"').strip("'")
        return True
    return False

load_env_file(os.path.join(os.getcwd(), '.env'))
if 'ITERAX_TOKEN_WRITER' not in os.environ and 'TOKEN' not in os.environ:
    load_env_file(os.path.join(os.path.expanduser('~'), '.env'))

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

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('Usage: memory_cli.py <command>')
        print('Commands:')
        print('  store <key> <value> [ttl]  Store value with optional TTL')
        print('  ttl <key> <ttl>            Update TTL for existing key')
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
    else:
        print('Unknown command')

