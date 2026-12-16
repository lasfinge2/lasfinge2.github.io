import {scan} from '../scan.mjs';
const video=document.querySelector('video'),canvas=document.createElement('canvas');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
let stream,stopped=false;
function stop(){stopped=true;stream?.getTracks().forEach(t=>t.stop());}
window.onpagehide=stop;
document.querySelector('button').onclick=()=>{stop();window.close();};
function frame(){
  if(stopped)return;
  if(window.opener?.closed){stop();return;}
  if(video.videoWidth){
    const size=Math.min(video.videoWidth,video.videoHeight);
    canvas.width=canvas.height=500;
    ctx.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,500,500);
    const hit=scan(ctx.getImageData(0,0,500,500).data,500,500);
    if(hit&&/^[a-f0-9-]{36}$/.test(hit.data)){
      window.opener.postMessage({card:hit.data},location.origin);stop();window.close();return;
    }
  }
  setTimeout(frame,250);
}
try{
  if(!window.opener||window.opener.location.pathname!=='/admin/')throw Error();
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  video.srcObject=stream;await video.play();frame();
}catch{
  stop();document.querySelector('p').textContent='Fotocamera non disponibile. Torna al pannello e usa la foto o il codice manuale.';
}
