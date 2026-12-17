import { useState } from 'react';
import { listLocalModels, suggestPreset } from '../lib/workflow/ollama';

export default function LocalPreset({ prompt, disabled, onChoose }: {
  prompt: string;
  disabled: boolean;
  onChoose: (preset: string) => void;
}) {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [suggestion, setSuggestion] = useState<{ prompt: string; preset: string }>();

  async function run(discover: boolean) {
    setBusy(true);
    setSuggestion(undefined);
    setNotice('');
    try {
      if (discover) {
        const names = await listLocalModels();
        setModels(names);
        setModel(names[0] ?? '');
        if (!names.length) setNotice('No local models found. Install a chat model in Ollama.');
      } else {
        setSuggestion({ prompt, preset: await suggestPreset(model, prompt) });
      }
    } catch {
      setNotice('Check that Ollama is running locally and supports this request. You can still use Apply.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="text-xs text-slate-600">
      <summary className="cursor-pointer font-medium">Optional Ollama assistant</summary>
      <p className="my-2">Suggest sends only the subject text to Ollama on this PC. Use a local model with cloud features disabled.</p>
      <fieldset disabled={disabled || busy} className="space-y-2">
        <button type="button" className="text-blue-700 underline" onClick={() => run(true)}>Find local models</button>
        {model && <>
          <select aria-label="Ollama model" className="w-full border rounded p-2" value={model}
            onChange={e => { setModel(e.target.value); setSuggestion(undefined); }}>
            {models.map(name => <option key={name}>{name}</option>)}
          </select>
          <button type="button" disabled={!prompt.trim()} className="block text-blue-700 disabled:opacity-50" onClick={() => run(false)}>Suggest preset</button>
        </>}
        {suggestion && suggestion.prompt === prompt && (
          <button type="button" className="block font-semibold text-blue-700" onClick={() => onChoose(suggestion.preset)}>
            Replace subject text with “{suggestion.preset}”
          </button>
        )}
      </fieldset>
      <p role="status">{busy ? 'Waiting for Ollama…' : notice}</p>
    </details>
  );
}
