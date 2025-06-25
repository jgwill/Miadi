import argparse
import os
import httpx


def load_env():
    for p in [os.path.join(os.getcwd(), '.env'), os.path.join(os.path.expanduser('~'), '.env')]:
        if os.path.exists(p):
            with open(p) as f:
                for line in f:
                    if '=' in line and not line.strip().startswith('#'):
                        k, v = line.strip().split('=', 1)
                        os.environ.setdefault(k, v.strip().strip('"').strip("'"))


async def _request(method: str, path: str, json: dict | None = None):
    base_url = os.getenv('BASE_URL')
    if not base_url:
        host = os.getenv('MIADI_PY_API_URL', 'http://localhost')
        port = os.getenv('MIADI_PY_API_PORT', '8000')
        if host.startswith(('http://', 'https://')):
            base_url = f"{host.rstrip('/')}:" + port
        else:
            base_url = f"http://{host}:{port}"
    token = os.getenv('ITERAX_TOKEN_WRITER') or os.getenv('TOKEN')
    if not token:
        raise SystemExit('ITERAX_TOKEN_WRITER or TOKEN environment variable is required')

    headers = {'Authorization': f'Bearer {token}'}
    async with httpx.AsyncClient() as client:
        resp = await client.request(method, f'{base_url}{path}', headers=headers, json=json)
        print(resp.text)


def main():
    load_env()
    parser = argparse.ArgumentParser(prog='miadi-cli', description='Client for Miadi API')
    subparsers = parser.add_subparsers(dest='command')

    mem = subparsers.add_parser('memory', help='Memory operations')
    mem_sub = mem.add_subparsers(dest='memory_cmd')

    store = mem_sub.add_parser('store', help='Store a value')
    store.add_argument('key')
    store.add_argument('value')
    store.add_argument('--ttl', type=int, default=-1)

    ttl = mem_sub.add_parser('ttl', help='Update TTL for a key')
    ttl.add_argument('key')
    ttl.add_argument('ttl', type=int)

    get = mem_sub.add_parser('get', help='Retrieve a key')
    get.add_argument('key')
    get.add_argument('--type', default='auto')
    get.add_argument('--retries', type=int, default=2)

    scan = subparsers.add_parser('scan', help='Scan keys')
    scan.add_argument('--pattern', default='*')
    scan.add_argument('--regex')
    scan.add_argument('--limit', type=int, default=3500)

    args = parser.parse_args()
    if args.command == 'memory':
        if args.memory_cmd == 'store':
            json_data = {'key': args.key, 'value': args.value, 'ttl': args.ttl}
            import asyncio; asyncio.run(_request('POST', '/api/memory', json_data))
        elif args.memory_cmd == 'ttl':
            json_data = {'key': args.key, 'ttl': args.ttl}
            import asyncio; asyncio.run(_request('POST', '/api/memory/ttl', json_data))
        elif args.memory_cmd == 'get':
            params = f'?key={args.key}&type={args.type}&retries={args.retries}'
            import asyncio; asyncio.run(_request('GET', f'/api/memory{params}', None))
        else:
            parser.print_help()
    elif args.command == 'scan':
        params = f'?pattern={args.pattern}&limit={args.limit}'
        if args.regex:
            params += f'&regex={args.regex}'
        import asyncio; asyncio.run(_request('GET', f'/api/scan{params}', None))
    else:
        parser.print_help()

if __name__ == '__main__':
    main()
