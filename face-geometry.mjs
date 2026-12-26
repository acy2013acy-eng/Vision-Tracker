// Pure face landmark geometry. No recognition, identity matching or storage.
export function faceCenter(points) {
  const valid=Array.isArray(points)?points.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)):[];
  if(!valid.length)return null;
  let x=0,y=0;
  for(const p of valid){x+=p.x;y+=p.y}
  return {x:x/valid.length,y:y/valid.length};
}
export function normalizedCenter(points) {
  const c=faceCenter(points);
  return c?{x:(c.x-.5)*2,y:(c.y-.5)*2}:null;
}
