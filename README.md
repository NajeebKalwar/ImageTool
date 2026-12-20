# ImageTool

**[Try the Cloudflare test build](https://imagetool.najeebullahwahab.workers.dev/)** · [Remove a background](https://imagetool.najeebullahwahab.workers.dev/background-remover) · [Watch the demo](testingvideo/BackgroundRemover.mp4) · [Run locally](#run-locally)

ImageTool includes 25 free browser tools for photos, documents, text recognition and everyday sharing. **Your files stay on your device.** No account or API key is required.

The first time you use an AI tool, your browser downloads the model and runtime files. It can reuse cached files on later visits. Processing speed and the largest image you can open depend on your browser, GPU and available memory.

## Background Remover demo

[![ImageTool comparing an original curly-haired portrait with its transparent cutout. Open the MP4 demo.](testingvideo/BackgroundRemover.jpg)](testingvideo/BackgroundRemover.mp4)

[Open the 45-second recording](testingvideo/BackgroundRemover.mp4) · [Download the MP4 (1.6 MB)](https://raw.githubusercontent.com/NajeebKalwar/ImageTool/main/testingvideo/BackgroundRemover.mp4)

The recording shows how to compare portrait and dog cutouts against a checkerboard. The checkerboard marks transparent pixels and disappears when you save the PNG.

## Explore the tools

Each link opens the hosted Cloudflare build. It can differ from the code in your local checkout.

| Tool | What you can do | What to try |
| --- | --- | --- |
| [Background Remover](https://imagetool.najeebullahwahab.workers.dev/background-remover) | Isolate a subject, preview it on different colors, and correct the mask with Restore and Erase. | Check hair against both black and white before downloading a transparent PNG. |
| [AI Image Upscaler](https://imagetool.najeebullahwahab.workers.dev/image-upscaler) | Enlarge an image 2× or 4× with Swin2SR. Compare the original and result with a slider. | Start with 2× on a small photo. Save as PNG or WebP to keep transparency. |
| [Image Resizer](https://imagetool.najeebullahwahab.workers.dev/image-resizer) | Set dimensions, lock the aspect ratio and export PNG, JPEG or WebP. | Use **Cover** for an exact square crop, **Contain** to fit within bounds, **Inside** to prevent enlargement or **Fill** to stretch. |
| [Image Compressor](https://imagetool.najeebullahwahab.workers.dev/image-compressor) | Compare original and output sizes while adjusting format and quality. | Start with Balanced at 80%. Check detailed areas before choosing Max Savings at 55%. |
| [WebP Converter](https://imagetool.najeebullahwahab.workers.dev/webp-converter) | Convert multiple images between PNG, JPEG and WebP. Review each file's size and download individually or together. | Convert a photo and a transparent logo to WebP in one batch. JPEG cannot store transparency. |
| [Image Workflow Studio](https://imagetool.najeebullahwahab.workers.dev/image-workflow) | Run several operations in sequence with a preset recipe. | Choose a recipe, review its steps and select **Run Recipe**. |

### Phase 1 editing tools

After [starting the local server](#run-locally), open the [editing tools](http://localhost:4321/#editing-tools). These links point to your local checkout. The hosted build may be older.

| Tool | What to try |
| --- | --- |
| [Image Cropper](http://localhost:4321/image-cropper) | Drag a crop, enter pixel coordinates or choose a social media aspect ratio. |
| [Rotate & Flip](http://localhost:4321/rotate-image) | Turn, mirror or straighten a photo. Save a PNG to preserve transparent corners. |
| [Image Watermark](http://localhost:4321/image-watermark) | Position text or a transparent logo and adjust the size and opacity. |
| [Image to PDF](http://localhost:4321/image-to-pdf) | Reorder scans and choose A4 or Letter. Each page contains a JPEG on white with no OCR. |
| [Metadata Remover](http://localhost:4321/metadata-remover) | Export a fresh PNG without the original EXIF or GPS tags. Visible details remain. |
| [Image Color Picker](http://localhost:4321/image-color-picker) | Sample pixels, copy HEX, RGB or HSL values and download up to eight dominant colors. |
| [Image Blur](http://localhost:4321/blur-image) | Draw multiple rectangles. Use solid cover for sensitive text because blur may leave it readable. |
| [Image Collage](http://localhost:4321/image-collage) | Arrange photos in a grid. Set the tile shape, spacing, border and background. |

The editors accept still PNG, JPEG, WebP and AVIF images up to 50 MB and 25 megapixels each. PDF and collage accept up to 20 files. For collages, each input is sampled at up to 1,200 pixels on its longest side. PDF export reads the originals one at a time.

### Phase 2 batch processing and export

Open the [Batch Image Processor](http://localhost:4321/batch-image-processor) after starting the local server. Add still JPEG, PNG, WebP or AVIF files up to 50 MB and 25 megapixels each.

1. Select one or more formats. WebP, JPEG and AVIF use the quality slider. JPEG fills transparency with white. PNG preserves transparency. ICO packages six square sizes from 16 to 256 px with transparent padding.
2. Keep original dimensions, shrink to fit a bounding box or center crop to an exact size. ICO always uses the full source image.
3. Optionally enter a series name such as `catalog` to produce `catalog-001.webp`, `catalog-002.webp` and so on. Duplicate names receive numeric suffixes.
4. Select **Process batch**, then save individual files or download a ZIP. Failed files are listed separately. Stopping keeps completed outputs. Download them before changing the queue or settings.

A dedicated worker processes one image at a time. The AVIF encoder loads from the site when needed. Completed exports stay in browser memory. For large collections, work in smaller batches. ZIP export accepts up to 2 GiB of output files. The [WebP Converter](http://localhost:4321/webp-converter) also supports ZIP downloads.

### Phase 3 mobile directory

The [tool directory](http://localhost:4321/) shows an example for each tool. Search by task or press `/` to focus search. On a phone, tap **Documents** or **More** for the other categories. Tap the heart to save a favorite. Recent lists the last eight tools opened on this browser. The directory saves only tool IDs and the theme preference on this device.

The examples are illustrations. The file sizes in the compression card are examples, and the enlargement preview simulates the difference in sharpness. The background example uses a cutout made with ImageTool. Source photos are credited in [example image credits](docs/example-images.md).

### Documents and everyday utilities

Start the local server and open [Documents](http://localhost:4321/#documents). New tools accept files up to 50 MB each. Use smaller page ranges for long PDFs on phones. Download the result or use **Share** when your browser supports file sharing.

| Tool | How it works |
| --- | --- |
| [Word to PDF](http://localhost:4321/word-to-pdf) | Convert DOCX with local fonts. Check page breaks and complex formatting. |
| [PDF to Word](http://localhost:4321/pdf-to-word) | Create editable DOCX text. OCR runs on pages without a text layer. Layouts, images and tables are not reconstructed. |
| [PowerPoint to PDF](http://localhost:4321/ppt-to-pdf) | Turn visible PPTX slides into PDF pages. Animations and speaker notes are omitted. |
| [PDF to PowerPoint](http://localhost:4321/pdf-to-ppt) | Generate one image per slide in a PPTX. The page text is part of the image. |
| [Scan text](http://localhost:4321/image-to-text) | Read printed English, Urdu or Arabic from a photo or PDF. Edit, copy or save the text. |
| [Merge PDFs](http://localhost:4321/merge-pdf) | Combine multiple PDFs in the selected order. |
| [Extract PDF pages](http://localhost:4321/split-pdf) | Save selected pages in a new PDF. For example, `4, 1-2` places page 4 first. |
| [PDF to image](http://localhost:4321/pdf-to-image) | Save JPG or PNG pages individually or together in a ZIP. |
| [Compress to KB](http://localhost:4321/compress-to-kb) | Choose a maximum size in decimal KB. The tool reduces JPEG quality and dimensions as needed. |
| [QR code generator](http://localhost:4321/qr-code-generator) | Create a PNG from a link or a short message. |

Save older DOC or PPT files in DOCX or PPTX format before conversion. Password-protected PDFs are unsupported. The build includes PDF.js resources and Tesseract language files under `/engines/`. These files load from the same site as needed. Keep this directory in the deployed build.

### Workflow recipes

| Recipe | Processing steps | Output |
| --- | --- | --- |
| E-Commerce Product Studio | Isolate the product and center it on a white square | 1200 × 1200 WebP at 85% quality |
| Social Avatar & Profile Pic | Remove the portrait background and center-crop | 600 × 600 transparent PNG |
| High-Res Print & Upscale | Remove the background and enlarge 2× | Full-resolution PNG with transparency |
| Crisp Graphic & Sticker | Remove the background and apply a 30% mask cutoff | WebP at 95% quality |

## Get a cleaner cutout

1. **Start with Auto.** It looks for a consistent backdrop and can clear matching colors inside openings such as arches. On a light, neutral studio background, it can preserve the outline of grayscale products. Some original background may still show through clear glass.
2. **Choose the subject.** Use **Portraits & People** for headshots, **Hair & Fur** for curls and pets, or **Objects & Architecture** for products and buildings. The text field suggests model and edge settings. It cannot select a specific object by name.
3. **Check difficult areas.** For a uniform backdrop, choose **Pick color** and click the background in the original. If the subject shares that color, try **AI only**. Leave the threshold at zero to retain soft hair edges.
4. **Refine and export.** Use **Restore** to recover missing parts and **Erase** to remove leftovers. Reprocessing the original replaces brush edits. Download the PNG before starting over.

### Quick test on the Cloudflare build

- Open a small photo in the resizer and use **Cover** at 600 × 600. Check the downloaded dimensions and confirm the subject has not stretched.
- Try a portrait and a product in the background remover. Allow the first model download to finish. Inspect the exported PNG on contrasting backgrounds.
- Open the upscaler with a small image and select 2×. Both output dimensions should double. A 4× enlargement creates 16 times as many pixels, so try 2× or resize the input first if memory runs low.
- To report a problem, include the tool, browser version, input dimensions, selected settings and what went wrong. Crop out private information from screenshots.

## How local processing works

Astro serves the pages and React provides the interactive controls. Web Workers run image operations and model inference away from the main interface. Canvas and OffscreenCanvas handle drawing and export. Transformers.js runs ONNX models through WebGPU or WebAssembly (WASM).

| Model | Purpose | Approximate model download |
| --- | --- | --- |
| MODNet FP16 | Portrait, hair and fur matting on the CPU through WASM | 13 MB |
| BiRefNet-lite | Objects and intricate shapes using WebGPU with CPU support, or WASM | 115 MB on WebGPU or 224 MB on WASM |
| Swin2SR | Tiled 2× and 4× enlargement with overlapping edges | 7–8 MB for 2× or 21–32 MB for 4× |

Downloads exclude the shared runtime. Browser storage can be cleared or evicted. A device may support WebGPU and still lack the memory or shader capacity for a particular model. See the [model registry](src/lib/ai/registry.ts), [architecture notes](ARCHITECTURE.md) and [privacy page](https://imagetool.najeebullahwahab.workers.dev/privacy).

## Run locally

Use Node.js 22.23.4 or newer and npm. From the repository root, run

```sh
npm ci
npm run dev -- --background
```

Open [localhost:4321](http://localhost:4321/) or the address printed by Astro. Manage the background server with

```sh
npx astro dev status
npx astro dev logs
npx astro dev stop
```

The development server serves files from `.cache/models/` first and proxies missing model requests to the configured Cloudflare Worker. To download all supported weights and stage the WASM files locally, run `npm run sync:models -- --download`. This is optional for ordinary testing.

### Optional Ollama assistant

The development build can suggest a background-removal preset from text. Run Ollama with a local chat model and cloud features disabled (`OLLAMA_NO_CLOUD=1`). Open **Optional Ollama assistant**, select **Find local models**, choose a model and click **Suggest preset**.

Only the subject text and a fixed classification instruction go to Ollama at `127.0.0.1:11434`. Review the suggestion before replacing your text. The production build excludes this helper.

## Cloudflare build and hosting

The [Cloudflare Worker](worker/index.ts) serves the built site and streams model downloads. The [Wrangler configuration](wrangler.json) defines both bindings.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Static output | `dist/` through the `ASSETS` binding |
| Worker entry point | `worker/index.ts` |
| Model storage | R2 bucket `imagetool-models` through the `MODELS` binding |
| Model and WASM routes | `/models/` and `/models/wasm/` |
| Preview indexing | Leave `SITE_ENV` unset or set it to `preview` for noindex and no sitemap |
| Production indexing | Set `SITE_ENV=production` for indexing and sitemap generation |

For a separate deployment, follow the [R2 setup guide](docs/r2-setup.md). Keep the default same-origin model paths unless you configure a custom host and update the content security policy. Before enabling production indexing, replace the placeholder origin `https://imagetool.example` in [Astro configuration](astro.config.mjs), [response headers](public/_headers) and the [page layout](src/layouts/Layout.astro).

## Verification

Run the type checks, unit tests, SEO and privacy verifier tests, and build integration tests with

```sh
npm run check
npm run test:unit
npm run test:verify
npm run test:privacy
npm run test:integration
```

To check both indexing modes locally in PowerShell, rebuild before each verification.

```powershell
$env:SITE_ENV = "preview"
npm run build
npm run verify:preview
npm run verify:privacy

$env:SITE_ENV = "production"
npm run build
npm run verify:production
npm run verify:privacy
Remove-Item Env:SITE_ENV -ErrorAction SilentlyContinue
```

See the [GitHub Actions workflow](.github/workflows/seo-build-verification.yml) for the automated checks.

## License

ImageTool declares the MIT license in [package.json](package.json). Model weights have their own licenses, listed in the [model registry](src/lib/ai/registry.ts).
