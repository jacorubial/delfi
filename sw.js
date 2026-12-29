/* recibe los avisos del BeReal aunque la app esté cerrada */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}
  e.waitUntil(self.registration.showNotification(d.t||'Delfi y Jaco',{body:d.x||'',icon:'icono-chicos.png',tag:d.tag,renotify:!!d.tag,data:{ir:'./#bereal'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./#bereal',self.registration.scope).href;
  e.waitUntil((async()=>{for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true}))if(c.url.startsWith(self.registration.scope)){try{await c.focus();await c.navigate(u);return}catch{}}await self.clients.openWindow(u)})())});
