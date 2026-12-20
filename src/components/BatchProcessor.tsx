import { useEffect, useRef, useState } from 'react';
import { archive, saveFile } from '../lib/batch/download';
import {
  defaults,
  formats,
  validate,
  outputName,
  type BatchSettings,
  type Format,
  type Update,
} from '../lib/batch/options';
import './ImageEditor.css';

type Result = Extract<Update, { type: 'output' | 'error' }>;
function bytes(size: number) {
  return size < 1024
    ? size + ' B'
    : size < 1048576
      ? (size / 1024).toFixed(1) + ' KB'
      : (size / 1048576).toFixed(2) + ' MB';
}
export default function BatchProcessor() {
  const [files, setFiles] = useState<File[]>([]);
  const [settings, set] = useState(defaults);
  const [results, report] = useState<Result[]>([]);
  const [current, progress] = useState<number | null>(null);
  const [packing, pack] = useState(false);
  const [note, notify] = useState('');
  const [error, fail] = useState('');
  const worker = useRef<Worker | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const running = current !== null;
  const busy = running || packing;
  const outputs = results.filter((r) => r.type === 'output');
  const invalid = validate(settings);
  const iconsOnly = settings.formats.length === 1 && settings.formats[0] === 'ico';
  useEffect(() => () => worker.current?.terminate(), []);

  function reset() {
    report([]);
    notify('');
    fail('');
  }
  function change(patch: Partial<BatchSettings>) {
    reset();
    set({ ...settings, ...patch });
  }
  function toggle(format: Format) {
    const list = settings.formats;
    change({ formats: list.includes(format) ? list.filter((f) => f !== format) : [...list, format] });
  }
  function add(items: File[]) {
    if (busy || !items.length) return;
    reset();
    setFiles([...files, ...items]);
  }
  function stop(message: string) {
    worker.current?.terminate();
    worker.current = null;
    progress(null);
    notify(message);
  }
  function run() {
    if (!files.length || busy || invalid) return;
    reset();
    try {
      const thread = new Worker(new URL('../workers/batch-worker.ts', import.meta.url), { type: 'module' });
      worker.current = thread;
      progress(0);
      thread.onmessage = ({ data }: MessageEvent<Update>) => {
        if (thread !== worker.current) return;
        if (data.type === 'done') stop('Batch complete');
        else if (data.type === 'progress') progress(data.index);
        else report((prev) => [...prev, data]);
      };
      thread.onerror = () => {
        stop('Batch stopped');
        fail('The worker stopped. Try a smaller batch or reload this page.');
      };
      thread.postMessage({ files, settings });
    } catch (e) {
      stop('');
      fail(String(e));
    }
  }
  async function downloadAll() {
    pack(true);
    fail('');
    try {
      saveFile({ name: 'imagetool-batch.zip', blob: await archive(outputs) });
    } catch (e) {
      fail(String(e));
    } finally {
      pack(false);
    }
  }
  const rows = files.map(() => [] as Result[]);
  for (const result of results) rows[result.index].push(result);
  return (
    <div
      className="it-editor"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        hidden
        type="file"
        ref={input}
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        aria-label="Choose images"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <div className="it-grid">
        <div className="it-main">
          <button
            className="it-drop"
            disabled={busy}
            onClick={() => input.current?.click()}
            style={files.length ? { padding: '16px' } : {}}
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 16V3m-6 6 6-6 6 6M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4" />
            </svg>
            <strong>{files.length ? 'Add more images' : 'Drop images or click to browse'}</strong>
            <span>JPEG, PNG, WebP or AVIF · 50 MB and 25 MP each</span>
          </button>
          {!!files.length && (
            <>
              <div className="it-row">
                <strong>
                  {files.length} selected · {bytes(files.reduce((n, f) => n + f.size, 0))}
                </strong>
                <button
                  disabled={busy}
                  onClick={() => {
                    reset();
                    setFiles([]);
                  }}
                >
                  Clear all
                </button>
              </div>
              <div role="status" className="space-y-2">
                {running && (
                  <>
                    <p>
                      Processing {current + 1} of {files.length}
                    </p>
                    <progress className="w-full accent-blue-600" value={current} max={files.length} />
                  </>
                )}
                {note && (
                  <p>
                    {note} · {outputs.length} ready to download (
                    {bytes(outputs.reduce((n, f) => n + f.blob.size, 0))}) ·{' '}
                    {results.length - outputs.length} failed
                  </p>
                )}
              </div>
              {!!outputs.length && !running && (
                <button className="it-save" disabled={packing} onClick={downloadAll}>
                  {packing ? 'Creating ZIP…' : 'Download ZIP (' + outputs.length + ')'}
                </button>
              )}
              <div className="max-h-[430px] space-y-2 overflow-y-auto">
                {files.map((file, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="it-row">
                      <strong title={file.name}>
                        {i + 1}. {file.name}
                      </strong>
                      <span>{bytes(file.size)}</span>
                      <button
                        aria-label={'Remove ' + file.name}
                        disabled={busy}
                        onClick={() => {
                          reset();
                          setFiles(files.filter((_, index) => index !== i));
                        }}
                      >
                        ×
                      </button>
                    </div>
                    {rows[i].map((result, j) =>
                      result.type === 'error' ? (
                        <p role="alert" key={j}>
                          {result.message}
                        </p>
                      ) : (
                        <div className="it-row" key={j}>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-blue-700" title={result.name}>
                              {result.name}
                            </div>
                            <p>
                              {result.name.endsWith('.ico')
                                ? '6 icon sizes'
                                : result.width + ' × ' + result.height}{' '}
                              · {bytes(result.blob.size)}
                            </p>
                          </div>
                          <button onClick={() => saveFile(result)}>Download</button>
                        </div>
                      ),
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="it-panel">
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <div className="it-row">
              <strong>Export settings</strong>
              <button onClick={() => change(defaults)}>Reset</button>
            </div>
            <div className="space-y-2">
              <p>Choose one or more formats</p>
              <div className="it-pairs">
                {formats.map((f) => (
                  <button key={f} aria-pressed={settings.formats.includes(f)} onClick={() => toggle(f)}>
                    {f === 'jpg' ? 'JPEG' : f.toUpperCase()}
                  </button>
                ))}
              </div>
              {settings.formats.includes('jpg') && <p>JPEG fills transparency with white.</p>}
              {settings.formats.includes('ico') && (
                <p>ICO fits the full original into six sizes from 16 to 256 px.</p>
              )}
            </div>
            {!iconsOnly && (
              <>
                <label>
                  Image size
                  <select
                    value={settings.mode}
                    onChange={(e) => change({ mode: e.target.value as BatchSettings['mode'] })}
                  >
                    <option value="original">Original dimensions</option>
                    <option value="inside">Fit inside · shrink only</option>
                    <option value="cover">Center crop · exact size</option>
                  </select>
                </label>
                {settings.mode !== 'original' && (
                  <div className="it-pairs">
                    {(['width', 'height'] as const).map((key) => (
                      <label key={key}>
                        {key === 'width' ? 'Width' : 'Height'} (px)
                        <input
                          type="number"
                          min={1}
                          max={16384}
                          value={settings[key] || ''}
                          onChange={(e) => change({ [key]: +e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                )}
                {settings.formats.some((f) => ['avif', 'jpg', 'webp'].includes(f)) && (
                  <label>
                    Quality <output>{settings.quality}%</output>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={settings.quality}
                      onChange={(e) => change({ quality: +e.target.value })}
                    />
                  </label>
                )}
              </>
            )}
            <label>
              Rename series (optional)
              <input
                type="text"
                placeholder="Keep original names"
                maxLength={40}
                value={settings.prefix}
                onChange={(e) => change({ prefix: e.target.value })}
              />
            </label>
            {settings.formats.length > 0 && (
              <p className="break-all">
                Example ·{' '}
                {outputName(
                  files[0]?.name ?? 'photo.jpg',
                  settings.prefix,
                  0,
                  settings.formats[0],
                  new Set(),
                )}
              </p>
            )}
          </fieldset>
          {invalid && <p role="alert">{invalid}</p>}
          {error && <p role="alert">{error}</p>}
          {running ? (
            <button onClick={() => stop('Batch stopped')}>Stop processing</button>
          ) : (
            <button className="it-save" disabled={busy || !files.length || !!invalid} onClick={run}>
              Process batch
            </button>
          )}
          {!!results.length && !running && (
            <p>Save your files before changing settings or the queue. Changes clear the current results.</p>
          )}
        </div>
      </div>
    </div>
  );
}
