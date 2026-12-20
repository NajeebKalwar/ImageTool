import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { EditorKind } from '../content/editors';
import { centered, clamp, selection, colors, palette, type Rect, type Point } from '../lib/editor/geometry';
import {
  initial,
  dimensions,
  openPhoto,
  render,
  encode,
  makePdf,
  surface,
  type Photo,
  type Settings,
} from '../lib/editor/render';
import './ImageEditor.css';

const accept = 'image/png,image/jpeg,image/webp,image/avif';
const empty = { x: 0, y: 0, width: 1, height: 1 };
function sample(photo: Photo, x: number, y: number) {
  const ctx = surface(1, 1);
  ctx.drawImage(photo.bitmap, x, y, 1, 1, 0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { ...colors(r, g, b), alpha: a };
}
function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export default function ImageEditor({ kind }: { kind: EditorKind }) {
  const multi = kind === 'pdf' || kind === 'collage';
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [logo, setLogo] = useState<Photo | null>(null);
  const resources = useRef(new Set<Photo>());
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [s, set] = useState(initial);
  const patch = (changes: Partial<Settings>) => set((prev) => ({ ...prev, ...changes }));
  const [crop, setCrop] = useState(empty);
  const [ratio, setRatio] = useState(0);
  const [draft, setDraft] = useState<Rect | null>(null);
  const drag = useRef<{ start: Point; move: Rect | null } | null>(null);
  const [format, setFormat] = useState('image/png');
  const [picked, pick] = useState({ ...colors(0, 0, 0), alpha: 255 });
  const [swatches, setSwatches] = useState<ReturnType<typeof palette>>([]);
  const [message, notify] = useState('');
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const first = photos[0];
  const size = first ? dimensions(kind, photos, s, crop) : empty;
  const display = kind === 'crop' && first ? first : size;

  function release(p: Photo) {
    p.bitmap.close();
    resources.current.delete(p);
  }
  useEffect(() => {
    const active = resources.current;
    return () => {
      for (const p of active) p.bitmap.close();
      active.clear();
    };
  }, []);
  useEffect(() => {
    if (first && canvas.current) {
      try {
        render(canvas.current, kind, photos, s, crop, logo, true, format === 'image/jpeg');
        fail('');
      } catch (e) {
        fail(String(e));
      }
    }
  }, [kind, photos, s, crop, logo, format, first]);

  function reset(photo = first) {
    if (logo) release(logo);
    setLogo(null);
    set(initial);
    setRatio(0);
    setDraft(null);
    setFormat('image/png');
    notify('');
    fail('');
    if (!photo) return;
    setCrop(centered(photo, 0));
    if (kind === 'color') {
      pick(sample(photo, Math.floor(photo.width / 2), Math.floor(photo.height / 2)));
      const ctx = surface(128, 128);
      ctx.drawImage(photo.bitmap, 0, 0, 128, 128);
      setSwatches(palette(ctx.getImageData(0, 0, 128, 128).data));
    }
  }
  async function load(files: File[], mark = false) {
    if (!files.length || busy) return;
    if ((multi ? photos.length : 0) + files.length > (multi ? 20 : 1)) {
      fail(multi ? 'Choose up to 20 images in total.' : 'Choose one image at a time.');
      return;
    }
    wait(true);
    fail('');
    const added: Photo[] = [];
    try {
      for (const f of files) {
        const p = await openPhoto(f, multi);
        added.push(p);
        resources.current.add(p);
      }
      if (!input.current) {
        added.forEach(release);
        return;
      }
      if (mark) {
        if (logo) release(logo);
        setLogo(added[0]);
      } else if (multi) setPhotos([...photos, ...added]);
      else {
        reset(added[0]);
        photos.forEach(release);
        setPhotos(added);
      }
    } catch (e) {
      added.forEach(release);
      fail(e instanceof Error ? e.message : 'Could not load this file.');
    } finally {
      wait(false);
    }
  }
  function remove(p: Photo) {
    if (photos.length === 1) reset();
    release(p);
    setPhotos(photos.filter((item) => item !== p));
  }
  function swap(i: number, j: number) {
    const next = [...photos];
    [next[i], next[j]] = [next[j], next[i]];
    setPhotos(next);
  }
  async function download() {
    wait(true);
    fail('');
    try {
      if (kind === 'pdf') save(await makePdf(photos, s), 'images.pdf');
      else if (kind === 'color')
        save(
          new Blob([swatches.map((c) => Object.values(c).join('  ')).join('\n')], { type: 'text/plain' }),
          'palette.txt',
        );
      else {
        const out = document.createElement('canvas');
        render(out, kind, photos, s, crop, logo, false, format === 'image/jpeg');
        save(
          await encode(out, format),
          (kind === 'metadata' ? 'clean' : kind) + '.' + format.split('/')[1],
        );
        out.width = 0;
      }
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return {
      x: clamp(Math.floor(((e.clientX - b.left) * first.width) / b.width), 0, first.width - 1),
      y: clamp(Math.floor(((e.clientY - b.top) * first.height) / b.height), 0, first.height - 1),
    };
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || busy || e.button !== 0) return;
    const p = point(e);
    if (kind === 'color') {
      pick(sample(first, p.x, p.y));
      notify('');
      return;
    }
    if (kind !== 'blur' && kind !== 'crop') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const inside =
      kind === 'crop' &&
      (crop.width < first.width || crop.height < first.height) &&
      p.x >= crop.x &&
      p.x < crop.x + crop.width &&
      p.y >= crop.y &&
      p.y < crop.y + crop.height;
    drag.current = { start: p, move: inside ? crop : null };
  }
  function update(e: PointerEvent<HTMLCanvasElement>, done = false) {
    if (!drag.current || !e.isPrimary) return;
    const { start, move } = drag.current,
      p = point(e);
    const rect = move
      ? {
          ...move,
          x: clamp(move.x + p.x - start.x, 0, first.width - move.width),
          y: clamp(move.y + p.y - start.y, 0, first.height - move.height),
        }
      : selection(
          { x: start.x + Number(p.x < start.x), y: start.y + Number(p.y < start.y) },
          { x: p.x + Number(p.x >= start.x), y: p.y + Number(p.y >= start.y) },
          ratio,
        );
    if (done) {
      drag.current = null;
      setDraft(null);
      if (p.x === start.x && p.y === start.y) return;
      if (kind === 'crop') setCrop(rect);
      else patch({ areas: [...s.areas, rect] });
    } else setDraft(rect);
  }
  const overlay = draft ?? (kind === 'crop' ? crop : null);
  function range(
    label: string,
    key: 'tilt' | 'size' | 'opacity' | 'margin' | 'cols' | 'gap' | 'border' | 'strength',
    min: number,
    max: number,
    unit = 'px',
  ) {
    return (
      <label>
        {label}{' '}
        <output>
          {Math.min(max, s[key])}
          {unit}
        </output>
        <input
          type="range"
          min={min}
          max={max}
          step={key === 'tilt' ? 0.1 : 1}
          value={Math.min(max, s[key])}
          onChange={(e) => patch({ [key]: +e.target.value })}
        />
      </label>
    );
  }
  return (
    <div
      className="it-editor"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        load(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        ref={input}
        type="file"
        aria-label="Choose images"
        hidden
        multiple={multi}
        accept={accept}
        onChange={(e) => {
          load(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      {!first ? (
        <button className="it-drop" disabled={busy} onClick={() => input.current?.click()}>
          <svg
            width="38"
            height="38"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 16V3m-6 6 6-6 6 6M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4" />
          </svg>
          <strong>
            {busy
              ? 'Opening…'
              : multi
                ? 'Drop images or click to browse'
                : 'Drop an image or click to browse'}
          </strong>
          <span>
            PNG, JPEG, WebP or AVIF · 50 MB and 25 MP per image{multi ? ' · Up to 20 images' : ''}
          </span>
        </button>
      ) : (
        <fieldset disabled={busy} className="it-grid">
          <div className="it-main">
            <div className="it-row">
              <strong>
                {multi ? photos.length + (photos.length === 1 ? ' image' : ' images') : first.file.name}
              </strong>
              <button onClick={() => input.current?.click()}>
                {multi ? 'Add images' : 'Change image'}
              </button>
              {!multi && <button onClick={() => remove(first)}>Remove</button>}
            </div>
            <div className="it-stage">
              <div
                className="it-frame"
                style={{ width: Math.min(850, (430 * display.width) / display.height) + 'px' }}
              >
                <canvas
                  ref={canvas}
                  aria-label="Image preview"
                  className={['crop', 'blur', 'color'].includes(kind) ? 'it-interactive' : ''}
                  onPointerDown={start}
                  onPointerMove={(e) => update(e)}
                  onPointerUp={(e) => update(e, true)}
                  onPointerCancel={() => {
                    drag.current = null;
                    setDraft(null);
                  }}
                />
                {overlay && (
                  <div
                    className="it-box"
                    style={{
                      left: (100 * overlay.x) / first.width + '%',
                      top: (100 * overlay.y) / first.height + '%',
                      width: (100 * overlay.width) / first.width + '%',
                      height: (100 * overlay.height) / first.height + '%',
                    }}
                  />
                )}
              </div>
            </div>
            <p>
              {kind === 'pdf'
                ? 'Preview of page 1 of ' + photos.length
                : size.width + ' × ' + size.height + ' px'}
            </p>
            {multi &&
              photos.map((photo, i) => (
                <div key={i} className="it-row">
                  <img width="36" height="36" alt="" src={photo.thumb} />
                  <strong>
                    {i + 1}. {photo.file.name}
                  </strong>
                  <button
                    aria-label={'Move image ' + (i + 1) + ' earlier'}
                    disabled={!i}
                    onClick={() => swap(i, i - 1)}
                  >
                    ↑
                  </button>
                  <button
                    aria-label={'Move image ' + (i + 1) + ' later'}
                    disabled={i === photos.length - 1}
                    onClick={() => swap(i, i + 1)}
                  >
                    ↓
                  </button>
                  <button aria-label={'Remove image ' + (i + 1)} onClick={() => remove(photo)}>
                    ×
                  </button>
                </div>
              ))}
          </div>
          <div className="it-panel">
            <div className="it-row">
              <strong>Settings</strong>
              <button onClick={() => reset()}>Reset</button>
            </div>
            {kind === 'crop' && (
              <>
                <p>Drag to select pixels. Drag inside to move. Reset to draw a new selection.</p>
                <label>
                  Aspect ratio
                  <select
                    value={ratio}
                    onChange={(e) => {
                      setRatio(+e.target.value);
                      setCrop(centered(first, +e.target.value));
                    }}
                  >
                    <option value="0">Free</option>
                    <option value="1">Square · 1:1</option>
                    <option value={4 / 5}>Portrait post · 4:5</option>
                    <option value={9 / 16}>Story · 9:16</option>
                    <option value={16 / 9}>Video · 16:9</option>
                    <option value={4 / 3}>Photo · 4:3</option>
                  </select>
                </label>
                <div className="it-pairs">
                  {(['width', 'height', 'x', 'y'] as const).map((k) => {
                    const max = {
                      width: first.width - crop.x,
                      height: first.height - crop.y,
                      x: first.width - crop.width,
                      y: first.height - crop.height,
                    }[k];
                    const min = Number(k === 'width' || k === 'height');
                    return (
                      <label key={k}>
                        {k.toUpperCase()} (px)
                        <input
                          key={crop[k]}
                          type="number"
                          defaultValue={crop[k]}
                          min={min}
                          max={max}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          onBlur={(e) => {
                            const value = clamp(Math.round(+e.target.value), min, max);
                            e.target.value = String(value);
                            if (value !== crop[k]) {
                              if (min) setRatio(0);
                              setCrop({ ...crop, [k]: value });
                            }
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </>
            )}
            {kind === 'rotate' && (
              <>
                <div className="it-pairs">
                  <button onClick={() => patch({ angle: (s.angle + 270) % 360 })}>↶ Left 90°</button>
                  <button onClick={() => patch({ angle: (s.angle + 90) % 360 })}>↷ Right 90°</button>
                  <button aria-pressed={s.flipX} onClick={() => patch({ flipX: !s.flipX })}>
                    Flip horizontal
                  </button>
                  <button aria-pressed={s.flipY} onClick={() => patch({ flipY: !s.flipY })}>
                    Flip vertical
                  </button>
                </div>
                {range('Straighten', 'tilt', -45, 45, '°')}
              </>
            )}
            {kind === 'watermark' && (
              <>
                {logo ? (
                  <button
                    onClick={() => {
                      release(logo);
                      setLogo(null);
                    }}
                  >
                    Remove logo
                  </button>
                ) : (
                  <>
                    <label>
                      Text
                      <input
                        type="text"
                        value={s.text}
                        maxLength={120}
                        onChange={(e) => patch({ text: e.target.value })}
                      />
                    </label>
                    <label>
                      Text color
                      <input type="color" value={s.ink} onChange={(e) => patch({ ink: e.target.value })} />
                    </label>
                    <label>
                      Or choose a logo
                      <input
                        type="file"
                        accept={accept}
                        onChange={(e) => {
                          load(Array.from(e.target.files ?? []), true);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </>
                )}
                {range('Width', 'size', 5, 85, '%')}
                {range('Opacity', 'opacity', 1, 100, '%')}
                <label>
                  Position
                  <select value={s.position} onChange={(e) => patch({ position: +e.target.value })}>
                    {[
                      'Top left',
                      'Top center',
                      'Top right',
                      'Middle left',
                      'Center',
                      'Middle right',
                      'Bottom left',
                      'Bottom center',
                      'Bottom right',
                    ].map((p, i) => (
                      <option key={p} value={i}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {kind === 'pdf' && (
              <>
                <label>
                  Page size
                  <select value={s.paper} onChange={(e) => patch({ paper: e.target.value })}>
                    <option>A4</option>
                    <option>Letter</option>
                  </select>
                </label>
                <label>
                  Orientation
                  <select value={s.orientation} onChange={(e) => patch({ orientation: e.target.value })}>
                    <option>Auto</option>
                    <option>Portrait</option>
                    <option>Landscape</option>
                  </select>
                </label>
                {range('Margin', 'margin', 0, 100, ' pt')}
                <p>Each image becomes one page. Auto chooses the orientation for each photo.</p>
              </>
            )}
            {kind === 'metadata' && (
              <p>
                Save a fresh PNG without the source file’s EXIF, GPS, camera tags or comments. Details
                visible in the picture remain visible.
              </p>
            )}

            {kind === 'color' && (
              <>
                <p>Click the image to sample a pixel. Click a value to copy it.</p>
                <div style={{ background: picked.hex, height: 48, borderRadius: 8 }} />
                {(['hex', 'rgb', 'hsl'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(picked[k]);
                        notify('Copied ' + picked[k]);
                      } catch {
                        notify('Select the value to copy it manually.');
                      }
                    }}
                  >
                    {picked[k]}
                  </button>
                ))}
                <p role="status">{message || 'Opacity ' + Math.round((picked.alpha / 255) * 100) + '%'}</p>
                <strong>Dominant colors</strong>
                <div className="it-swatches">
                  {swatches.map((c) => (
                    <button
                      key={c.hex}
                      title={c.hex}
                      aria-label={c.hex}
                      style={{ background: c.hex }}
                      onClick={() => {
                        pick({ ...c, alpha: 255 });
                        notify('');
                      }}
                    />
                  ))}
                </div>
              </>
            )}
            {kind === 'blur' && (
              <>
                <p>Drag rectangles over the preview. Use solid cover to hide confidential details.</p>
                <div className="it-pairs">
                  <button aria-pressed={!s.solid} onClick={() => patch({ solid: false })}>
                    Blur
                  </button>
                  <button aria-pressed={s.solid} onClick={() => patch({ solid: true })}>
                    Solid cover
                  </button>
                </div>
                {!s.solid && range('Strength', 'strength', 1, 100)}
                <button disabled={!s.areas.length} onClick={() => patch({ areas: s.areas.slice(0, -1) })}>
                  Undo last area ({s.areas.length})
                </button>
              </>
            )}
            {kind === 'collage' && (
              <>
                {range('Columns', 'cols', 1, Math.min(6, photos.length), '')}
                <label>
                  Tile shape
                  <select value={s.shape} onChange={(e) => patch({ shape: +e.target.value })}>
                    <option value="1">Square</option>
                    <option value={4 / 3}>Landscape</option>
                    <option value={3 / 4}>Portrait</option>
                  </select>
                </label>
                <label>
                  Tile width
                  <select value={s.tile} onChange={(e) => patch({ tile: +e.target.value })}>
                    {[300, 600, 900, 1200].map((n) => (
                      <option value={n} key={n}>
                        {n} px
                      </option>
                    ))}
                  </select>
                </label>
                <div className="it-pairs">
                  <button aria-pressed={s.cover} onClick={() => patch({ cover: true })}>
                    Fill
                  </button>
                  <button aria-pressed={!s.cover} onClick={() => patch({ cover: false })}>
                    Fit
                  </button>
                </div>
                {range('Spacing', 'gap', 0, 100)}
                {range('Border', 'border', 0, 100)}
                <label>
                  Background
                  <input
                    type="color"
                    value={s.background}
                    onChange={(e) => patch({ background: e.target.value })}
                  />
                </label>
              </>
            )}
            {!['pdf', 'metadata', 'color'].includes(kind) && (
              <label>
                Output format
                <select value={format} onChange={(e) => setFormat(e.target.value)}>
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPEG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
            )}
            <button
              className="it-save"
              disabled={
                (kind === 'blur' && !s.areas.length) ||
                (kind === 'color' && !swatches.length) ||
                (kind === 'watermark' && !logo && !s.text.trim())
              }
              onClick={download}
            >
              {busy
                ? 'Processing…'
                : 'Download ' +
                  (kind === 'pdf' ? 'PDF' : kind === 'color' ? 'palette' : format.slice(6).toUpperCase())}
            </button>
          </div>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
