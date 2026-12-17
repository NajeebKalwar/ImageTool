import { afterEach, expect, it, vi } from 'vitest';
import { listLocalModels, suggestPreset } from './ollama';

afterEach(() => { vi.unstubAllGlobals(); });

it('offers local models and excludes remote entries', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ models: [
    { name: 'small' }, { name: 'large:cloud' }, { name: 'remote', remote_host: 'remote' },
  ] })));
  expect(await listLocalModels()).toEqual(['small']);
});

it('sends only text to loopback and validates the preset', async () => {
  const mock = vi.fn().mockResolvedValueOnce(Response.json({
    message: { content: JSON.stringify({ subject: 'hair', edges: 'natural' }) },
  })).mockResolvedValueOnce(Response.json({ message: { content: '{}' } }));
  vi.stubGlobal('fetch', mock);
  expect(await suggestPreset('small', 'my cat')).toBe('hair natural');
  const [url, options] = mock.mock.calls[0];
  expect(url).toBe('http://127.0.0.1:11434/api/chat');
  expect(options.redirect).toBe('error');
  expect(JSON.parse(options.body).messages[1]).toEqual({ role: 'user', content: 'my cat' });
  await expect(suggestPreset('small', 'logo')).rejects.toThrow();
  await expect(suggestPreset('large:cloud', 'logo')).rejects.toThrow();
  expect(mock).toHaveBeenCalledTimes(2);
});
