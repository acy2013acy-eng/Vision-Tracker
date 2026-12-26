import {FilesetResolver, FaceLandmarker} from '/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs';
import {normalizedCenter} from '/face-geometry.mjs';
const $=id=>document.getElementById(id);
const canvas=$('output'),ctx=canvas.getContext('2d');
const state={cams:[],epoch:0,running:false,starting:false,vision:null,neutral:null,lastTable:0};
const status=s=>$('status').textContent=s;
const connections=[FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,FaceLandmarker.FACE_LANDMARKS_LIPS];
const stopTrack=stream=>stream?.getTracks().forEach(track=>track.stop());
const selected=()=>state.cams[Number($('previewSelect').value)||0];
async function listDevices(requestPermission=false){
  if(!navigator.mediaDevices){status('Браузер не предоставляет доступ к камере');return}
  if(requestPermission){const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});stopTrack(stream)}
  const list=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId);
  const old=new Set([...$('devices').querySelectorAll('input:checked')].map(e=>e.value));
  $('devices').replaceChildren();
  list.forEach((d,i)=>{const label=document.createElement('label'),input=document.createElement('input');label.className='toggle';input.type='checkbox';input.value=d.deviceId;input.checked=old.size?old.has(d.deviceId):i===0;label.append(input,document.createTextNode(d.label||'Камера '+(i+1)));$('devices').append(label)});
  if(!list.length)$('devices').textContent='Камеры не найдены';
}
async function loadModel(forceCPU=false){
  state.vision??=await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm');
  for(const delegate of (forceCPU?['CPU']:['GPU','CPU'])){
    try{return await FaceLandmarker.createFromOptions(state.vision,{baseOptions:{modelAssetPath:'/models/face_landmarker.task',delegate},runningMode:'VIDEO',numFaces:1,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45,minTrackingConfidence:.5,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false})}
    catch(e){if(delegate==='CPU')throw e}
  }
}
function dispose(cam){stopTrack(cam.stream);cam.video.srcObject=null;cam.model?.close()}
function stop(message='Камеры выключены'){
  state.epoch++;state.running=state.starting=false;state.cams.forEach(dispose);state.cams=[];state.neutral=null;
  $('previewSelect').replaceChildren(new Option('Камеры выключены',''));$('fps').textContent='—';$('faceCount').textContent='0';$('center').textContent='—';$('empty').hidden=false;
  ctx.clearRect(0,0,canvas.width,canvas.height);$('start').disabled=false;$('stop').disabled=true;$('refresh').disabled=false;
  $('devices').querySelectorAll('input').forEach(e=>e.disabled=false);$('cameraStatus').textContent='Нет активных камер';status(message);renderTable();
}
async function start(){
  if(state.starting||state.running)return;
  const ids=[...$('devices').querySelectorAll('input:checked')].slice(0,3).map(e=>({id:e.value,name:e.parentElement.textContent.trim()}));
  if(!ids.length){status('Сначала выбери камеру');return}
  const epoch=++state.epoch;state.starting=true;$('start').disabled=true;$('stop').disabled=false;$('refresh').disabled=true;
  $('devices').querySelectorAll('input').forEach(e=>e.disabled=true);status('Загрузка моделей…');
  const failures=[];
  for(const [i,d] of ids.entries()){
    if(epoch!==state.epoch)return;
    let cam=null,stream=null,model=null;
    try{
      model=await loadModel(i>0);
      if(epoch!==state.epoch){model.close();return}
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:d.id},width:{ideal:i?320:640},height:{ideal:i?240:480},frameRate:{ideal:i?15:30}}});
      if(epoch!==state.epoch){stopTrack(stream);model.close();return}
      const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;await video.play();
      if(epoch!==state.epoch){stopTrack(stream);model.close();video.srcObject=null;return}
      cam={name:d.name,video,stream,model,points:[],fps:0,last:0,lastFrame:-1,mark:performance.now(),count:0};
      state.cams.push(cam);
    }catch(e){if(cam)dispose(cam);else{stopTrack(stream);model?.close()}failures.push(d.name);if(epoch!==state.epoch)return}
  }
  if(epoch!==state.epoch)return;
  if(!state.cams.length){stop('Не удалось запустить камеры. Проверь разрешения и модель.');return}
  state.starting=false;state.running=true;
  $('previewSelect').replaceChildren(...state.cams.map((c,i)=>new Option(c.name,String(i))));
  $('empty').hidden=true;$('cameraStatus').textContent='Камеры: '+state.cams.length+'/'+ids.length+(failures.length?' (часть недоступна)':'');status('Трекинг активен');renderTable();
}
function renderTable(){
  $('cameraTable').replaceChildren();
  if(!state.cams.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='Камеры выключены';tr.append(td);$('cameraTable').append(tr);return}
  for(const c of state.cams){const tr=document.createElement('tr');for(const value of [c.name,Math.round(c.fps),c.video.readyState>=2?'Активна':'Ожидание',c.points.length?1:0]){const td=document.createElement('td');td.textContent=String(value);tr.append(td)}$('cameraTable').append(tr)}
}
function draw(cam){
  if(!cam||cam.video.readyState<2)return;
  const video=cam.video,w=video.videoWidth,h=video.videoHeight;if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.save();
  if($('mirror').checked){ctx.translate(w,0);ctx.scale(-1,1)}
  ctx.drawImage(video,0,0,w,h);
  if($('face').checked&&cam.points.length){ctx.strokeStyle='#eeeeee';ctx.lineWidth=1.5;for(const group of connections){ctx.beginPath();for(const link of group??[]){const a=cam.points[link.start],b=cam.points[link.end];if(a&&b){ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h)}}ctx.stroke()}ctx.fillStyle='#dedede';for(const p of cam.points){ctx.fillRect(p.x*w,p.y*h,1.3,1.3)}}
  ctx.restore();
  $('fps').textContent=Math.round(cam.fps)||'—';$('faceCount').textContent=cam.points.length?'1':'0';
  const c=normalizedCenter(cam.points);if(c){const n=state.neutral??{x:0,y:0};$('center').textContent='X '+(c.x-n.x).toFixed(2)+' · Y '+(c.y-n.y).toFixed(2)}else $('center').textContent='—';
}
function frame(now){
  if(state.running){
    for(const [i,c] of state.cams.entries()){
      if(c.video.readyState<2||now-c.last<(i?67:33)||c.video.currentTime===c.lastFrame)continue;
      c.last=now;c.lastFrame=c.video.currentTime;
      try{c.points=$('face').checked?(c.model.detectForVideo(c.video,now).faceLandmarks?.[0]??[]):[]}catch{c.points=[]}
      c.count++;if(now-c.mark>=1000){c.fps=c.count*1000/(now-c.mark);c.mark=now;c.count=0}
    }
    draw(selected());if(now-state.lastTable>450){state.lastTable=now;renderTable()}
  }
  requestAnimationFrame(frame);
}
$('refresh').onclick=()=>listDevices(true).catch(e=>status(e.message));
$('start').onclick=()=>start().catch(e=>stop(e.message));
$('stop').onclick=()=>stop();
$('previewSelect').onchange=()=>{state.neutral=null;draw(selected())};
$('calibrate').onclick=()=>{state.neutral=normalizedCenter(selected()?.points);draw(selected())};
window.addEventListener('pagehide',()=>stop());
listDevices().catch(e=>status(e.message));requestAnimationFrame(frame);
