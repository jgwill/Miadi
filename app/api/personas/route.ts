import { readPersonas, writePersonas } from './utils';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  const personas = await readPersonas();
  return Response.json({ personas });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { agentId, name, description, capabilities } = body;
  if (!agentId || !name) {
    return new Response(
      JSON.stringify({ error: 'agentId and name required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
  const personas = await readPersonas();
  const persona = {
    id: uuidv4(),
    agentId,
    name,
    description: description || '',
    capabilities: Array.isArray(capabilities) ? capabilities : []
  };
  personas.push(persona);
  await writePersonas(personas);
  return Response.json(persona, { status: 201 });
}
