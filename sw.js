// Service worker: ทำให้แอปเปิดใช้งานได้แม้ไม่มีอินเทอร์เน็ต + แสดงการแจ้งเตือน
// - หน้าแอป (HTML): ดึงจากเน็ตก่อน (ได้เวอร์ชันล่าสุดเสมอ) ถ้าไม่มีเน็ต/เน็ตช้าเกิน 4 วินาที ใช้ฉบับที่เก็บไว้ในเครื่อง
// - ฟอนต์ ไอคอน และไลบรารี: ใช้ฉบับในเครื่องทันที แล้วอัปเดตเบื้องหลัง
// - การเรียก Google API / Apps Script: ไม่แตะ (ต้องใช้เน็ตจริง แอปจะเก็บคิวไว้ส่งให้ทีหลัง)
const V='defect-v3';
const CORE=['./','index.html','booking.html','manifest.webmanifest','icon-32.png','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png','book-180.png','book-192.png'];
const FONT_CSS=['https://fonts.googleapis.com/css2?family=Prompt:wght@500;600&family=Sarabun:wght@400;600;700;800&display=swap','https://fonts.googleapis.com/css2?family=Prompt:wght@500;600&family=Sarabun:wght@400;600;700&display=swap'];
const LIBS=['https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js','https://apis.google.com/js/api.js','https://accounts.google.com/gsi/client'];
const SWR_HOSTS=/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/;
const SWR_URLS=/^https:\/\/(apis\.google\.com\/js\/api\.js|accounts\.google\.com\/gsi\/client)/;

const okRes=r=>r&&(r.ok||r.type==='opaque');
async function put(c,req,res){try{if(okRes(res))await c.put(req,res)}catch(e){}}

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil((async()=>{
    const c=await caches.open(V);
    await Promise.all(CORE.map(u=>fetch(u,{cache:'reload'}).then(r=>put(c,u,r)).catch(()=>{})));
    // ฟอนต์: เก็บไฟล์ CSS และไฟล์ฟอนต์ที่อยู่ข้างใน
    await Promise.all(FONT_CSS.map(async u=>{try{const r=await fetch(u);if(!r.ok)return;await c.put(u,r.clone());const css=await r.text();
      const fonts=[...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"\s]+/g)||[])];
      await Promise.all(fonts.map(f=>fetch(f,{mode:'cors'}).then(x=>put(c,f,x)).catch(()=>{})))}catch(e){}}));
    await Promise.all(LIBS.map(u=>fetch(u,{mode:'no-cors'}).then(r=>put(c,u,r)).catch(()=>{})));
  })());
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==V&&k.startsWith('defect-'))await caches.delete(k);
  await self.clients.claim();
})()));

async function networkFirst(req){
  const c=await caches.open(V);
  // cache:'no-store' = ข้ามแคชของเบราว์เซอร์ (GitHub Pages เก็บแคช 10 นาที) → อัปโหลดไฟล์ใหม่แล้วเห็นทันที
  const net=fetch(req.url,{cache:'no-store',credentials:'same-origin'}).then(async r=>{if(r.ok)await put(c,req,r.clone());return r});
  const timeout=new Promise(res=>setTimeout(()=>res(null),4000));
  try{const r=await Promise.race([net,timeout]);if(r)return r}catch(e){}
  const hit=await c.match(req,{ignoreSearch:true})||(/booking\.html/.test(req.url)?null:await c.match('index.html')||await c.match('./'));
  if(hit)return hit;
  return net; // ไม่มีในเครื่อง → รอเน็ตต่อ (หรือแสดงข้อผิดพลาดตามปกติ)
}
async function staleWhileRevalidate(e,req){
  const c=await caches.open(V),hit=await c.match(req);
  const net=fetch(req).then(async r=>{await put(c,req,r.clone());return r});
  if(hit){e.waitUntil(net.catch(()=>{}));return hit}
  return net;
}

self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  if(u.origin===self.location.origin){
    if(u.pathname.endsWith('/sw.js'))return;
    if(req.mode==='navigate'||/\.html?$/.test(u.pathname)||u.pathname.endsWith('/'))return e.respondWith(networkFirst(req));
    return e.respondWith(staleWhileRevalidate(e,req));
  }
  if(SWR_HOSTS.test(u.hostname)||SWR_URLS.test(req.url))return e.respondWith(staleWhileRevalidate(e,req));
});

self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>!/booking\.html/.test(x.url));return c?c.focus():self.clients.openWindow('./');
  }));
});
