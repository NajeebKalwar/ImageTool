import { z } from 'zod';

const localName = z.string().min(1).refine(name => !/cloud/i.test(name));
const tags = z.object({
  models: z.array(z.object({
    name: z.string(), remote_model: z.string().optional(), remote_host: z.string().optional(),
  })),
});
const recommendation = z.object({
  subject: z.enum(['portrait', 'product', 'logo', 'hair']),
  edges: z.enum(['natural', 'crisp', 'soft']),
});

async function request(path: 'tags' | 'chat', body?: unknown) {
  if (!import.meta.env.DEV) throw new Error('Local development only');
  const response = await fetch('http://127.0.0.1:11434/api/' + path, {
    credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(body ? 60000 : 4000),
    ...(body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    } : {}),
  });
  if (!response.ok) throw new Error('Ollama request failed');
  return response.json();
}

export async function listLocalModels() {
  return tags.parse(await request('tags')).models
    .filter(m => !m.remote_model && !m.remote_host && localName.safeParse(m.name).success)
    .map(m => m.name);
}

export async function suggestPreset(model: string, prompt: string) {
  const response = await request('chat', {
    model: localName.parse(model), stream: false, format: z.toJSONSchema(recommendation),
    messages: [
      { role: 'system', content: 'Classify the desired foreground as portrait, product (general object), logo (graphic), or hair (fine detail or fur). Choose natural edges unless crisp or soft edges are requested. Return JSON with subject and edges.' },
      { role: 'user', content: prompt.trim() },
    ],
  });
  const plan = recommendation.parse(JSON.parse(response.message.content));
  return [plan.subject, plan.edges].join(' ');
}
