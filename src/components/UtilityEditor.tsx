import { useState, useEffect, useRef } from 'react';
import type { UtilityId } from '../content/utilities';
import { saveFile } from '../lib/batch/download';
import { convert, type Output } from '../lib/documents/convert';
import { defaults, type Options, types } from '../lib/documents/options';
import './UtilityEditor.css';

const labels: Record<UtilityId, string> = {
  'word-to-pdf': 'Create PDF',
  'ppt-to-pdf': 'Create PDF',
  'pdf-to-word': 'Create Word document',
  'pdf-to-ppt': 'Create PowerPoint',
  'image-to-text': 'Read text',
  'merge-pdf': 'Merge PDFs',
  'split-pdf': 'Extract pages',
  'pdf-to-image': 'Save as images',
  'compress-to-kb': 'Compress photo',
  'qr-code-generator': 'Create QR code',
};
const size = (n: number) => (n < 1000000 ? Math.ceil(n / 1000) + ' KB' : (n / 1000000).toFixed(1) + ' MB');
export default function UtilityEditor({ id, hint }: { id: UtilityId; hint: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [s, set] = useState(defaults);
  const [output, setOutput] = useState<Output | null>(null);
  const [error, fail] = useState('');
  const [status, notify] = useState('');
  const [busy, wait] = useState(false);
  const [preview, show] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  const merge = id === 'merge-pdf',
    ocr = id === 'image-to-text',
    qr = id === 'qr-code-generator',
    kb = id === 'compress-to-kb';
  const typesAllowed =
    id === 'word-to-pdf'
      ? '.docx'
      : id === 'ppt-to-pdf'
        ? '.pptx'
        : ocr
          ? '.jpg,.jpeg,.png,.webp,.avif,.pdf'
          : kb
            ? '.jpg,.jpeg,.png,.webp,.avif'
            : '.pdf';
  const accept =
    typesAllowed +
    (kb || ocr ? ',image/jpeg,image/png,image/webp,image/avif' : '') +
    (id === 'word-to-pdf'
      ? ',' + types.word
      : id === 'ppt-to-pdf'
        ? ',' + types.ppt
        : kb
          ? ''
          : ',application/pdf');
  const first = files[0];
  const isPdf = first?.name.toLowerCase().endsWith('.pdf');
  const ready = qr ? s.qr.trim().length > 0 : files.length >= (merge ? 2 : 1);
  const base = qr ? 'qr-code' : merge ? 'combined' : first?.name.replace(/\.[^.]+$/, '') || 'document';
  const name = base + (id === 'split-pdf' ? '-pages' : kb ? '-small' : '') + '.' + output?.ext;
  const blob = output?.blob;
  const canShare =
    blob &&
    typeof navigator !== 'undefined' &&
    navigator.canShare?.({ files: [new File([blob], name, { type: blob.type })] });
  useEffect(() => () => active.current?.abort(), []);
  // Keep the new actions in view after processing a long stack of pages.
  useEffect(() => {
    if (output && window.matchMedia('(max-width: 720px)').matches) {
      results.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [!!output]);
  useEffect(() => {
    if (!blob?.type.startsWith('image/')) {
      show('');
      return;
    }
    const url = URL.createObjectURL(blob);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  function reset() {
    setOutput(null);
    notify('');
    fail('');
  }
  function change(patch: Partial<Options>) {
    reset();
    set({ ...s, ...patch });
  }
  function select(incoming: File[]) {
    if (!incoming.length || busy) return;
    reset();
    const next = merge ? [...files, ...incoming] : incoming;
    if (!merge && next.length !== 1) return fail('Choose one file at a time.');
    for (const file of next) {
      if (!typesAllowed.split(',').some((ext) => file.name.toLowerCase().endsWith(ext)))
        return fail(
          'Choose ' +
            typesAllowed.replaceAll('.', '').toUpperCase().split(',').join(', ') +
            ' files.' +
            (id === 'word-to-pdf' || id === 'ppt-to-pdf'
              ? ' Save older .doc or .ppt files in the newer Office format first.'
              : ''),
        );
      if (!file.size || file.size > 50 * 1024 * 1024) return fail('Choose a nonempty file up to 50 MB.');
    }
    setFiles(next);
  }
  async function run() {
    if (!ready || busy) return;
    const job = new AbortController();
    active.current = job;
    reset();
    wait(true);
    const update = (label: string) => {
      if (!job.signal.aborted) notify(label);
    };
    update('Preparing…');
    try {
      const result = await convert(id, files, s, update, job.signal);
      if (job.signal.aborted) return;
      setOutput(result);
      notify('Ready to save');
    } catch (e) {
      if (job.signal.aborted) return;
      notify('');
      const message = e instanceof Error ? e.message : 'Unable to read this file.';
      fail(
        /password|encrypted/i.test(message)
          ? 'Please choose a PDF without password protection.'
          : /invalid pdf|no pdf header|invalid zip|end of central directory|invalid file|invalid signature/i.test(
                message,
              )
            ? 'This file could not be opened. Check the file type or try saving a fresh copy.'
            : message.slice(0, 230),
      );
    } finally {
      if (!job.signal.aborted) {
        wait(false);
        active.current = null;
      }
    }
  }
  async function share() {
    if (!blob) return;
    try {
      await navigator.share({ files: [new File([blob], name, { type: blob.type })] });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') fail('Sharing is unavailable. Download a copy instead.');
    }
  }
  const choose = (list: FileList | null) => select(Array.from(list ?? []));
  return (
    <section
      className="utility"
      aria-label="Workspace"
      onDragOver={(e) => {
        if (!qr) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!qr) {
          e.preventDefault();
          choose(e.dataTransfer.files);
        }
      }}
    >
      <fieldset disabled={busy} className="utility-fields">
        {qr ? (
          <label>
            Link or text
            <textarea
              rows={3}
              maxLength={500}
              value={s.qr}
              onChange={(e) => change({ qr: e.target.value })}
              placeholder="https://example.com"
              dir="auto"
            />
          </label>
        ) : (
          <>
            <input
              hidden
              type="file"
              aria-label="Choose files"
              ref={input}
              multiple={merge}
              accept={accept}
              onChange={(e) => {
                choose(e.target.files);
                e.target.value = '';
              }}
            />
            {!first ? (
              <button className="utility-pick" onClick={() => input.current?.click()}>
                <svg
                  width="34"
                  height="34"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 16V3m-6 6 6-6 6 6M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4" />
                </svg>
                <strong>
                  {ocr
                    ? 'Choose a photo or PDF'
                    : kb
                      ? 'Choose a photo'
                      : merge
                        ? 'Choose PDFs'
                        : id === 'word-to-pdf'
                          ? 'Choose a Word document'
                          : id === 'ppt-to-pdf'
                            ? 'Choose a presentation'
                            : 'Choose a PDF'}
                </strong>
                <span>
                  {typesAllowed.replaceAll('.', '').toUpperCase().split(',').join(' · ')} · Up to 50 MB each
                </span>
              </button>
            ) : (
              <>
                {files.map((file, i) => (
                  <div className="utility-file" key={i}>
                    <div>
                      <strong>
                        {merge ? i + 1 + '. ' : ''}
                        {file.name}
                      </strong>
                      <span>{size(file.size)}</span>
                    </div>
                    {merge &&
                      [-1, 1].map((dir) => (
                        <button
                          key={dir}
                          aria-label={'Move file ' + (i + 1) + (dir === 1 ? ' down' : ' up')}
                          disabled={!files[i + dir]}
                          onClick={() => {
                            reset();
                            const next = [...files];
                            [next[i], next[i + dir]] = [next[i + dir], next[i]];
                            setFiles(next);
                          }}
                        >
                          {dir === 1 ? '↓' : '↑'}
                        </button>
                      ))}
                    <button
                      aria-label={'Remove ' + file.name}
                      onClick={() => {
                        reset();
                        setFiles(files.filter((_, j) => i !== j));
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {merge && <button onClick={() => input.current?.click()}>Add more PDFs</button>}
              </>
            )}
            {(ocr || kb) && !first && (
              <label className="utility-camera">
                Take a photo
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    choose(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </>
        )}

        {isPdf && !merge && (
          <label>
            Pages (optional)
            <input
              type="text"
              placeholder="All pages, or 1, 3-5"
              value={s.range}
              onChange={(e) => change({ range: e.target.value })}
            />
          </label>
        )}
        {(ocr || id === 'pdf-to-word') && (
          <label>
            {ocr ? 'Text language' : 'Language for scanned pages'}
            <select value={s.lang} onChange={(e) => change({ lang: e.target.value })}>
              <option value="eng">English</option>
              <option value="urd">Urdu · اردو</option>
              <option value="ara">Arabic · العربية</option>
              <option value="eng+urd">English + Urdu</option>
              <option value="eng+ara">English + Arabic</option>
            </select>
          </label>
        )}
        {id === 'pdf-to-image' && (
          <label>
            Image format
            <select
              value={s.format}
              onChange={(e) => change({ format: e.target.value as Options['format'] })}
            >
              <option value="jpg">JPG</option>
              <option value="png">PNG</option>
            </select>
          </label>
        )}
        {kb && (
          <>
            <div className="utility-limits">
              {[20, 50, 100, 200, 500].map((n) => (
                <button key={n} aria-pressed={s.kb === n} onClick={() => change({ kb: n })}>
                  {n} KB
                </button>
              ))}
            </div>
            <label>
              Maximum size in KB
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={50000}
                value={s.kb || ''}
                onChange={(e) => change({ kb: +e.target.value })}
              />
            </label>
          </>
        )}
        <p>{hint}</p>
        {!output && !busy && (
          <button className="utility-primary" disabled={!ready} onClick={run}>
            {labels[id]}
          </button>
        )}
      </fieldset>
      {status && (
        <div role="status" className="utility-status">
          {busy && <progress aria-label="Processing" />}
          {status}
        </div>
      )}
      {busy && (
        <button
          onClick={() => {
            active.current?.abort();
            wait(false);
            notify('Stopped.');
          }}
        >
          Stop
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {output && (
        <>
          {preview && <img src={preview} alt="Output preview" className="utility-preview" />}
          {output.text != null && (
            <>
              <label>
                Review and edit
                <textarea
                  dir="auto"
                  rows={7}
                  value={output.text}
                  onChange={(e) => {
                    const text = e.target.value;
                    setOutput({ ...output, text, blob: new Blob([text], { type: 'text/plain' }) });
                  }}
                />
              </label>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(output.text!);
                    notify('Text copied');
                  } catch {
                    fail('Select the text above and copy it manually.');
                  }
                }}
              >
                Copy text
              </button>
            </>
          )}
          <div className="utility-file">
            <div>
              <strong>{name}</strong>
              <span>{size(output.blob.size)}</span>
            </div>
          </div>
          {output.notes?.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
          <div className="utility-actions" ref={results}>
            <button className="utility-primary" onClick={() => saveFile({ name, blob: output.blob })}>
              Download {output.ext.toUpperCase()}
            </button>
            {canShare && <button onClick={share}>Share</button>}
          </div>
          <button
            onClick={() => {
              reset();
              setFiles([]);
              set(defaults);
            }}
          >
            Start over
          </button>
        </>
      )}
    </section>
  );
}
