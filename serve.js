// node serve.js  ->  http://localhost:8765
const http = require('http'), fs = require('fs'), path = require('path'), root = __dirname;
http.createServer((q, r) => { const f = path.join(root, new URL(q.url, 'http://x').pathname.startsWith('/fa') ? 'fa/index.html' : 'index.html'); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : b); }); }).listen(8765);
