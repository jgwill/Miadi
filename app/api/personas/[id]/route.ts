import { readPersonas, writePersonas } from '../utils';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const personas = await readPersonas();
  const persona = personas.find(p => p.id === params.id);
  if (!persona) {
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  }
  return Response.json(persona);
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json();
  const personas = await readPersonas();
  const index = personas.findIndex(p => p.id === params.id);
  if (index === -1) {
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  }
  personas[index] = {
    ...personas[index],
    ...body,
    capabilities: Array.isArray(body.capabilities) ? body.capabilities : personas[index].capabilities
  };
  await writePersonas(personas);
  return Response.json(personas[index]);
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  let personas = await readPersonas();
  const index = personas.findIndex(p => p.id === params.id);
  if (index === -1) {
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  }
  const removed = personas.splice(index, 1)[0];
  await writePersonas(personas);
  return Response.json(removed);
}
