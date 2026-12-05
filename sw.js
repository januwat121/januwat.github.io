// Service worker: ใช้สำหรับแสดงการแจ้งเตือน และกดแจ้งเตือนแล้วเปิดแอป
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>!/booking\.html/.test(x.url));return c?c.focus():self.clients.openWindow('./');
  }));
});
