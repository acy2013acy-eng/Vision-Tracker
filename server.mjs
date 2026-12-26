import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.dirname(fileURLToPath(import.meta.url));
const approved=new Set(['/index.html','/style.css','/app.mjs','/face-geometry.mjs','/models/face_landmarker.task']);
const vendor='/node_modules/@mediapipe/tasks-vision/';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.wasm':'application/wasm','.task':'application/octet-stream'};
export function createServer({port=8765}={}) {
  return http.createServer((req,res)=>{
    const actualPort=res.socket.localPort??port;
    if(!['127.0.0.1:'+actualPort,'localhost:'+actualPort].includes(req.headers.host)) { res.writeHead(403);return res.end('Forbidden'); }
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; frame-ancestors 'none'");
    if(req.method!=='GET'){res.writeHead(405);return res.end('Method not allowed')}
    if(req.url==='/health'){return res.end('vision-tracker-public-3.1.6')}
    let name;
    try{name=decodeURIComponent(new URL(req.url,'http://127.0.0.1:'+actualPort).pathname)}catch{res.writeHead(400);return res.end('Bad request')}
    if(name==='/')name='/index.html';
    if(!approved.has(name)&&!(name.startsWith(vendor)&&!name.includes('..')&&/\.(mjs|js|wasm)$/.test(name))){res.writeHead(404);return res.end('Not found')}
    const file=path.resolve(root,'.'+name);
    if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end('Forbidden')}
    fs.stat(file,(error,stat)=>{
      if(error||!stat.isFile()){res.writeHead(404);return res.end('Missing asset')}
      res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');
      res.setHeader('Content-Length',stat.size);
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    });
  });
}
const direct=process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url;
if(direct){
  const port=Number(process.env.PORT??8765);
  if(!Number.isInteger(port)||port<1024||port>65535){console.error('Invalid PORT');process.exit(1)}
  const server=createServer({port});
  server.on('error',e=>{console.error(e.message);process.exitCode=1});
  server.listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port));
}
