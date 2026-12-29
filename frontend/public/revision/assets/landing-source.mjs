const key='ah_landing_source',known=/^(?:blog|lessons|social)\/[a-z0-9-]{1,80}$/;
export function captureLandingSource(){
 try {
  if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true||globalThis.localStorage?.getItem('ah-measurement')==='off'){document.cookie=`${key}=; Path=/; Max-Age=0; SameSite=Lax`;return;}
  // Our own social media links end in ?from=facebook and so on. Only these names are kept, never the address.
  const from=new URLSearchParams(location.search).get('from');
  const source=['facebook','instagram','tiktok','whatsapp'].includes(from)?`social/${from}`:document.body.dataset.blogSource;
  if(!known.test(source||''))return;
  const current=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='));
  if(current&&known.test(decodeURIComponent(current.slice(key.length+1))))return;
  document.cookie=`${key}=${encodeURIComponent(source)}; Path=/; Max-Age=2592000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;
 }catch{/* Cookie restrictions must never block reading, registration or payments. */}
}
if(typeof document!=='undefined')captureLandingSource();
