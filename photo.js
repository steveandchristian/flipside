// Camera, barcode reading and straightening of sleeve photos.
{
const load=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(Error('image'));i.src=src});
const checkDigit=c=>{const d=[...c].map(Number),k=d.pop();return(10-d.reverse().reduce((s,n,i)=>s+n*(i%2?1:3),0)%10)%10===k};
const good=c=>/^(\d{12}|\d{13}|\d{8})$/.test(c||'')&&checkDigit(c)?c:null;
let native;
async function read(canvas,sizes=[canvas.width]){
 if('BarcodeDetector'in window)try{native??=new BarcodeDetector({formats:['ean_13','upc_a','ean_8']});for(const r of await native.detect(canvas)){const c=good(r.rawValue);if(c)return c}}catch{}
 const src=canvas.toDataURL('image/jpeg',.9);
 for(const size of sizes)for(const patchSize of['medium','large']){
  const c=await new Promise(ok=>{try{Quagga.decodeSingle({src,numOfWorkers:0,locate:true,inputStream:{size},locator:{patchSize,halfSample:size>900},decoder:{readers:['ean_reader','upc_reader']}},r=>ok(good(r?.codeResult?.code)))}catch{ok(null)}});
  if(c)return c}
 return null}
const draw=(src,w,h,max)=>{const k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=w*k;c.height=h*k;c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c};
window.scan={
 // Runs until the same code is read twice; returns a function that stops the camera.
 async live(video,found){
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
  let on=true,seen='',turn=0;const stop=()=>{on=false;s.getTracks().forEach(t=>t.stop())};
  try{video.srcObject=s;await video.play()}catch(e){stop();throw e}
  (async()=>{while(on){if(video.videoWidth){const w=video.videoWidth,h=video.videoHeight,cw=w*.86,ch=Math.min(h*.6,cw*.62),c=document.createElement('canvas');c.width=Math.min(1100,cw);c.height=c.width*ch/cw;
    // iOS 26 can hand Home Screen apps a sideways picture, so every other frame is read turned a quarter
    const g=c.getContext('2d');if(turn^=1)g.drawImage(video,(w-cw)/2,(h-ch)/2,cw,ch,0,0,c.width,c.height);else{const vh=Math.min(h*.86,w*.86/.62),vw=vh*.62,k=c.width/vh;c.height=vw*k;g.translate(0,c.height);g.rotate(-Math.PI/2);g.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh,0,0,vw*k,vh*k)}const r=await read(c);if(on&&r){if(r===seen){stop();found(r);break}seen=r}}
   await new Promise(r=>setTimeout(r,90))}})();
  return stop},
 async file(f){const u=URL.createObjectURL(f);try{const i=await load(u);return await read(draw(i,i.naturalWidth,i.naturalHeight,1800),[1600,1000,700])}finally{URL.revokeObjectURL(u)}},good
};
// projective map from the unit output square to four source corners
function matrix(p){const[[a,b],[c,d],[e,f],[g,h]]=p,x=a-c+e-g,y=b-d+f-h,X=c-e,Y=g-e,U=d-f,V=h-f,D=X*V-Y*U||1e-9,m=(x*V-Y*y)/D,n=(X*y-x*U)/D;return[c-a+m*c,g-a+n*g,a,d-b+m*d,h-b+n*h,b,m,n]}
function flatten(src,pts,N=1000){
 const W=src.width,H=src.height,S=src.getContext('2d').getImageData(0,0,W,H).data,o=document.createElement('canvas');o.width=o.height=N;const g=o.getContext('2d'),im=g.createImageData(N,N),D=im.data,m=matrix(pts);
 for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k+=4){const u=(x+.5)/N,v=(y+.5)/N,w=m[6]*u+m[7]*v+1;
  const sx=Math.min(W-1.001,Math.max(0,(m[0]*u+m[1]*v+m[2])/w-.5)),sy=Math.min(H-1.001,Math.max(0,(m[3]*u+m[4]*v+m[5])/w-.5)),x0=sx|0,y0=sy|0,fx=sx-x0,fy=sy-y0,i=(y0*W+x0)*4;
  for(let c=0;c<3;c++)D[k+c]=(S[i+c]*(1-fx)+S[i+4+c]*fx)*(1-fy)+(S[i+W*4+c]*(1-fx)+S[i+W*4+4+c]*fx)*fy;D[k+3]=255}
 g.putImageData(im,0,0);return o}
window.flatten=flatten;
// Opens the photo with four corners to drag onto the sleeve; resolves to a square JPEG, or null if cancelled.
window.straighten=async(file,name)=>{
 const u=URL.createObjectURL(file);let img;try{img=await load(u)}finally{URL.revokeObjectURL(u)}
 const c=draw(img,img.naturalWidth,img.naturalHeight,1800),W=c.width,H=c.height,s=Math.min(W,H)*.84,x=(W-s)/2,y=(H-s)/2,P=[[x,y],[x+s,y],[x+s,y+s],[x,y+s]],d=document.getElementById('crop');
 d.innerHTML=`<h2>Straighten the ${name}</h2><p>Drag each corner onto a corner of the sleeve.</p><div class="stage"><svg viewBox="0 0 ${W} ${H}"><path class="shade" fill-rule="evenodd"/><polygon/></svg></div><div class="row"><button id="crop-no">Cancel</button><button id="crop-all">Use whole photo</button><button id="crop-ok" class="hot">Save cover</button></div>`;
 const st=d.querySelector('.stage'),svg=d.querySelector('svg'),names=['Top left','Top right','Bottom right','Bottom left'];st.prepend(c);
 const hs=P.map((p,i)=>{const b=document.createElement('button');b.className='corner';b.setAttribute('aria-label',names[i]+' corner');st.append(b);
  const move=(nx,ny)=>{P[i]=[Math.max(0,Math.min(W,nx)),Math.max(0,Math.min(H,ny))];paint()};
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);e.preventDefault();b.focus()};
  b.onpointermove=e=>{if(b.hasPointerCapture(e.pointerId)){const r=c.getBoundingClientRect();move((e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H)}};
  b.onkeydown=e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k){e.preventDefault();move(P[i][0]+k[0]*W/150,P[i][1]+k[1]*W/150)}};return b});
 function paint(){const l=P.map(p=>p.join()).join(' ');svg.querySelector('polygon').setAttribute('points',l);svg.querySelector('path').setAttribute('d',`M0 0H${W}V${H}H0zM${l.replace(/ /g,'L')}z`);hs.forEach((b,i)=>{b.style.left=P[i][0]/W*100+'%';b.style.top=P[i][1]/H*100+'%'})}
 paint();d.showModal();d.focus();
 return new Promise(ok=>{const end=v=>{d.oncancel=null;d.close();d.innerHTML='';ok(v)};d.oncancel=e=>{e.preventDefault();end(null)};
  d.querySelector('#crop-no').onclick=()=>end(null);
  d.querySelector('#crop-all').onclick=()=>{const n=Math.min(1,1000/Math.max(W,H)),o=draw(c,W,H,Math.max(W,H)*n);end(o.toDataURL('image/jpeg',.84))};
  d.querySelector('#crop-ok').onclick=()=>end(flatten(c,P).toDataURL('image/jpeg',.84))})};
}
