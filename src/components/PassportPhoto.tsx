import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { passportPresets, type Preset } from '../content/passport';
import { saveFile } from '../lib/batch/download';
import type { Rect } from '../lib/editor/geometry';
import { openPhoto, type Photo } from '../lib/editor/render';
import { locate } from '../lib/passport/detect';
import {
  eyes,
  fileWarnings,
  frame,
  maxZoom,
  move,
  papers,
  sheetLayout,
  zoom,
  type Face,
  type Paper,
} from '../lib/passport/frame';
import { jpeg, paint, printSheet } from '../lib/passport/export';
import './PassportPhoto.css';

const countries = [...new Set(passportPresets.map((p) => p.country))];
const failure = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not process this photo.';
const kilobytes = (file: Blob) => (file.size / 1000).toFixed(1) + ' KB';

export default function PassportPhoto() {
  const [preset, select] = useState(passportPresets[0]);
  const [photo, setPhoto] = useState<Photo>();
  const [error, fail] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const version = useRef(0);
  useEffect(
    () => () => {
      version.current++;
    },
    [],
  );
  useEffect(() => () => photo?.bitmap.close(), [photo]);

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const id = ++version.current;
    setBusy(true);
    fail('');
    setPhoto(undefined);
    try {
      const next = await openPhoto(file);
      if (id === version.current) setPhoto(next);
      else next.bitmap.close();
    } catch (err) {
      if (id === version.current) fail(failure(err));
    } finally {
      if (id === version.current) setBusy(false);
    }
  }

  const { country, width, height, print, original } = preset;
  const options = passportPresets.filter((p) => p.country === country);
  const pixels = width + ' × ' + height + ' px';
  return (
    <section aria-label="Passport photo maker" className="passport">
      <div className="pp-fields">
        <label>
          Country
          <select
            value={country}
            onChange={(e) => select(passportPresets.find((p) => p.country === e.target.value)!)}
          >
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Application
          <select value={preset.id} onChange={(e) => select(options.find((p) => p.id === e.target.value)!)}>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="pp-info">
        <div className="pp-line">
          <strong>
            {original ? 'Minimum ' : ''}
            {print ? print.join(' × ') + ' mm · ' : ''}
            {pixels}
            {!original && width === height ? ' · 1:1' : ''}
            {print && width !== height && print[0] === 35 ? ' · 7:9' : ''}
          </strong>
          <a href={preset.source} rel="noopener noreferrer" target="_blank">
            Photo rules ↗
          </a>
        </div>
        <p>{preset.note}</p>
      </div>
      <input
        hidden
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={open}
      />
      <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={open} />
      {photo ? (
        <Editor photo={photo} preset={preset} />
      ) : (
        <div className="pp-empty">
          <svg width="82" height="98" viewBox="0 0 82 98" aria-hidden="true">
            <rect x="6" y="6" width="70" height="86" rx="6" fill="#d9e7ff" />
            <path d="M11 92v-8q0-19 30-19t30 19v8" fill="#7199ed" />
            <ellipse cx="41" cy="42" rx="16" ry="20" fill="#7199ed" />
            <g fill="none" stroke="#2353b1" strokeWidth="2" strokeLinecap="round">
              <path d="M2 17V2h15m48 0h15v15m0 64v15H65m-48 0H2V81" />
              <path d="M8 42h66" strokeDasharray="3 5" />
            </g>
          </svg>
          <strong>
            {busy
              ? 'Opening photo…'
              : original
                ? 'Check your original photo'
                : 'Start with a front-facing photo'}
          </strong>
          <p>Include your shoulders and leave space above your head.</p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="pp-buttons">
        <button
          className={photo ? '' : 'pp-primary'}
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          {photo ? 'Change photo' : 'Choose photo'}
        </button>
        {photo ? (
          <button onClick={() => setPhoto(undefined)}>Remove</button>
        ) : (
          <button disabled={busy} onClick={() => camera.current?.click()}>
            Take photo
          </button>
        )}
      </div>
      <p className="pp-foot">Private on this device · JPG, PNG, WebP or AVIF · Up to 25 MP and 50 MB</p>
    </section>
  );
}

type Detection = Face | 'none' | 'multiple' | 'unavailable';
function Editor({ photo, preset }: { photo: Photo; preset: Preset }) {
  const [detection, detected] = useState<Detection>();
  const check = !!preset.original;
  useEffect(() => {
    if (check || detection) return;
    let active = true;
    locate(photo).then(
      (result) => {
        if (active) detected(result);
      },
      () => {
        if (active) detected('unavailable');
      },
    );
    return () => {
      active = false;
    };
  }, [photo, check, detection]);
  return <Crop key={preset.id} photo={photo} preset={preset} detection={detection} />;
}

function Crop({ photo, preset: p, detection }: { photo: Photo; preset: Preset; detection?: Detection }) {
  const face = typeof detection === 'object' ? detection : undefined;
  const [manual, setManual] = useState<Rect>();
  const [guides, setGuides] = useState(true);
  const [paper, setPaper] = useState<Paper>('4 × 6 in');
  const [encoded, setEncoded] = useState<{ rect: Rect; blob: Blob }>();
  const [saving, save] = useState(false);
  const [error, fail] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; r: Rect; id: number } | null>(null);
  const full = useMemo(() => frame(photo, p), [p, photo]);
  const auto = useMemo(() => frame(photo, p, face), [p, photo, face]);
  const rect = manual ?? auto;
  const scale = full.width / rect.width;
  const check = p.original;
  const pending = !check && !detection && !manual;
  const output = check ? photo.file : encoded?.rect === rect ? encoded.blob : undefined;
  const warnings = output ? fileWarnings(p, rect, output) : [];
  const ratio = rect.width / rect.height;
  const previewScale = Math.min(1, 720 / Math.max(rect.width, rect.height));
  const copies = p.print && sheetLayout(p.print, paper).positions.length;
  const name = p.id + '-' + p.width + 'x' + p.height + '.jpg';
  const canShare =
    !check && output && navigator.canShare?.({ files: [new File([output], name, { type: output.type })] });
  const message = manual
    ? 'Manual crop'
    : pending
      ? 'Finding your face on this device…'
      : face
        ? 'Auto-cropped · Check your framing'
        : detection === 'multiple'
          ? 'Several faces found. Choose a solo photo.'
          : detection === 'none'
            ? 'No face found. Adjust the frame manually.'
            : 'Auto-crop unavailable. Adjust manually.';
  if (!check && face && output) {
    const eyePos = (face.y - rect.y) / rect.height;
    if (
      Math.abs((face.x - rect.x) / rect.width - 0.5) > 0.07 ||
      Math.abs(eyePos - eyes) > 0.055 ||
      Math.abs(face.headHeight / rect.height - p.head) > 0.08
    )
      warnings.push(
        'Check the face position and head size. You may need a photo with more space around the head.',
      );
  }
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paint(ctx, photo.bitmap, rect);
    if (check || pending) return;
    let active = true;
    fail('');
    const timer = setTimeout(
      () =>
        jpeg(photo.bitmap, rect, p).then(
          (blob) => {
            if (active) setEncoded({ rect, blob });
          },
          (e) => {
            if (active) fail(failure(e));
          },
        ),
      140,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [rect, photo, p, pending, check]);

  async function pdf() {
    if (!p.print || !output) return;
    save(true);
    fail('');
    try {
      saveFile({ name: p.id + '-sheet.pdf', blob: await printSheet(output, p.print, paper) });
    } catch (e) {
      fail(failure(e));
    } finally {
      save(false);
    }
  }

  return (
    <div className="pp-work">
      <div className="pp-preview">
        <div
          className="pp-frame"
          style={{ aspectRatio: String(ratio), width: 'min(100%, ' + Math.min(360, ratio * 350) + 'px)' }}
        >
          <canvas
            ref={canvas}
            width={Math.max(1, Math.round(rect.width * previewScale))}
            height={Math.max(1, Math.round(rect.height * previewScale))}
            aria-label={check ? 'Original photo' : 'Drag photo or use arrow keys to reposition'}
            tabIndex={check ? undefined : 0}
            className={check ? '' : 'pp-drag'}
            onPointerDown={(e) => {
              if (check || !e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { r: rect, x: e.clientX, y: e.clientY, id: e.pointerId };
            }}
            onLostPointerCapture={() => (drag.current = null)}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const box = e.currentTarget.getBoundingClientRect();
              setManual(
                move(
                  photo,
                  d.r,
                  ((d.x - e.clientX) * d.r.width) / box.width,
                  ((d.y - e.clientY) * d.r.height) / box.height,
                ),
              );
            }}
            onKeyDown={(e) => {
              if (check) return;
              const step = rect.height * (e.shiftKey ? 0.05 : 0.01);
              const delta: Record<string, [number, number]> = {
                ArrowLeft: [step, 0],
                ArrowRight: [-step, 0],
                ArrowUp: [0, step],
                ArrowDown: [0, -step],
              };
              if (delta[e.key]) {
                e.preventDefault();
                setManual(move(photo, rect, ...delta[e.key]));
              }
            }}
          />
          {!check && guides && (
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              <ellipse cx="50" cy={eyes * 100 - p.head * 3} rx={(p.head * 36) / ratio} ry={p.head * 50} />
              <path d={'M0 ' + eyes * 100 + 'h100'} />
            </svg>
          )}
        </div>
      </div>
      <div className="pp-controls">
        {check ? (
          <>
            <strong>
              Original photo · {photo.width} × {photo.height} px
            </strong>
            <p>
              {kilobytes(photo.file)} · {photo.file.type.split('/')[1].toUpperCase()}
            </p>
            {!warnings.length && <strong>Basic file checks passed</strong>}
            <p>Keep your original file. This check leaves the photo unchanged.</p>
          </>
        ) : (
          <>
            <strong role="status">{message}</strong>
            <p>
              Drag to position the photo. Align your eyes with the dotted line and fit your head inside the
              oval.
            </p>
            <label>
              <span className="pp-line">
                Zoom <span>{scale.toFixed(2)}×</span>
              </span>
              <input
                type="range"
                min={1}
                max={maxZoom}
                step=".01"
                value={scale}
                onChange={(e) => setManual(zoom(photo, rect, full, e.target.valueAsNumber))}
              />
            </label>
            <div className="pp-line">
              <label className="pp-toggle">
                <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
                Guides
              </label>
              <button onClick={() => setManual(undefined)} disabled={!manual}>
                {face ? 'Auto-crop' : 'Reset crop'}
              </button>
            </div>
          </>
        )}
        {warnings.map((w) => (
          <p className="pp-warning" key={w}>
            {w}
          </p>
        ))}
        {error && <p role="alert">{error}</p>}
        {!check && (
          <>
            <div className="pp-buttons">
              <button
                className="pp-primary"
                disabled={!output}
                onClick={() => output && saveFile({ name, blob: output })}
              >
                Download JPEG{output ? ' · ' + kilobytes(output) : ''}
              </button>
              {canShare && (
                <button
                  onClick={async () => {
                    try {
                      await navigator.share({ files: [new File([output], name, { type: output.type })] });
                    } catch (e) {
                      if (!(e instanceof DOMException && e.name === 'AbortError'))
                        fail('Sharing failed. Download the file instead.');
                    }
                  }}
                >
                  Share
                </button>
              )}
            </div>
            {p.print && (
              <>
                <label>
                  Print sheet
                  <select value={paper} onChange={(e) => setPaper(e.target.value as Paper)}>
                    {Object.keys(papers).map((key) => (
                      <option key={key}>{key}</option>
                    ))}
                  </select>
                </label>
                <button disabled={!output || saving} onClick={pdf}>
                  {saving ? 'Preparing PDF…' : 'Download PDF · ' + copies + ' copies'}
                </button>
                <p>Print the PDF at 100% (actual size). Cut at the marks and measure before submitting.</p>
              </>
            )}
          </>
        )}
        <p>Check the photo rules before applying. Acceptance is decided by the issuing authority.</p>
      </div>
    </div>
  );
}
