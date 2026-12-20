import type {APIRoute} from 'astro';
import {readdirSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';

// Only fixed dependency assets are served. No request path is used as a file path.
export function getStaticPaths(){
 const files:Record<string,string>={'ocr/worker.min.js':'tesseract.js/dist/worker.min.js'};
 for(const ext of ['js','wasm']){
 const file='vision_wasm_internal.'+ext;
 files['face/'+file]='@mediapipe/tasks-vision/wasm/'+file;
 }
 for(const language of ['eng','urd','ara']){
 files['ocr/'+language+'.traineddata']='@tesseract.js-data/'+language+'/4.0.0_best_int/'+language+'.traineddata.gz';
 }
 for(const variant of ['','simd-','relaxedsimd-']){
 const core='tesseract-core-'+variant+'lstm.wasm.js';
 files['ocr/'+core]='tesseract.js-core/'+core;
 }
 for(const directory of ['wasm','cmaps','standard_fonts']){
 const folder='pdfjs-dist/'+directory+'/';
 for(const file of readdirSync('node_modules/'+folder)){
 if(/\.(wasm|bcmap|pfb|ttf|js)$/.test(file))files['pdf/'+directory+'/'+file]=folder+file;
 }
 }
 return Object.entries(files).map(([asset,file])=>({params:{asset},props:{file}}))
}
export const GET:APIRoute=async({props})=>{
 const file=props.file as string;
 const bytes=await readFile('node_modules/'+file);
 const type=file.endsWith('.js')?'application/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream';
 return new Response(new Uint8Array(file.endsWith('.gz')?gunzipSync(bytes):bytes),{headers:{'Content-Type':type}});
}
