import os
import httpx

BASE_URL = os.getenv('BASE_URL', 'http://localhost:8000')
TOKEN = os.getenv('EH_TOKEN') or os.getenv('ITERAX_TOKEN_WRITER') or os.getenv('TOKEN')
headers = {'Authorization': f'Bearer {TOKEN}'}

resp = httpx.post(f'{BASE_URL}/api/memory', headers=headers,
                  json={'key': 'demo-key', 'value': 'hello', 'ttl': -1})
print('Store:', resp.text)

resp = httpx.get(f'{BASE_URL}/api/memory', headers=headers,
                 params={'key': 'demo-key'})
print('Get:', resp.text)
