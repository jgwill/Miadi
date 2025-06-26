import { promises as fs } from 'fs';
import path from 'path';

const personasPath = path.join(process.cwd(), 'data', 'personas.json');

export interface PersonasFile {
  personas: any[];
}

export async function readPersonas(): Promise<any[]> {
  try {
    const data = await fs.readFile(personasPath, 'utf-8');
    const json: PersonasFile = JSON.parse(data);
    return json.personas || [];
  } catch (err) {
    return [];
  }
}

export async function writePersonas(personas: any[]) {
  const data: PersonasFile = { personas };
  await fs.writeFile(personasPath, JSON.stringify(data, null, 2));
}
