import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from './server.mjs';
import {faceCenter,normalizedCenter} from './face-geometry.mjs';
test('synthetic landmark center and empty input',()=>{
  assert.deepEqual(faceCenter([{x:0,y:.25},{x:1,y:.75}]),{x:.5,y:.5});
  assert.deepEqual(normalizedCenter([{x:.75,y:.25}]),{x:.5,y:-.5});
  assert.equal(faceCenter([]),null);
});
test('loopback routes and restrictions',async t=>{
  const server=createServer({port:0});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const health=await fetch(base+'/health');assert.equal(await health.text(),'vision-tracker-public-3.1.6');
  for(const p of ['/','/style.css','/app.mjs','/face-geometry.mjs'])assert.equal((await fetch(base+p)).status,200);
  assert.equal((await fetch(base+'/face-swap.html')).status,404);
  assert.equal((await fetch(base+'/package.json')).status,404);
  assert.equal((await fetch(base+'/health',{method:'POST'})).status,405);
  const landing=await fetch(base+'/');assert.match(await landing.text(),/визуализация точек лица/);assert.match(landing.headers.get('permissions-policy'),/camera=\(self\)/);
});
