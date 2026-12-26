// App-shell precache. Each GitHub Pages subdirectory has its own cache.
const base=self.registration.scope;
const prefix='divangelion:'+base+':';
const cacheName=prefix+'v5.8-local1';
const assets=['index.html','planner.js','life-model.js','life.js','life.css','app.webmanifest','spider.svg','web.svg','icon192.png','icon512.png','hub-art.png'];
const urls=assets.map(a=>new URL(a,base).href);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(urls.map(u=>new Request(u,{cache:'reload'})));
 await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
 await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(!url.href.startsWith(base))return;
 if(req.mode==='navigate'){
   event.respondWith((async()=>{const cache=await caches.open(cacheName);return await cache.match(urls[0])||fetch(req)})());
 }else if(urls.includes(url.href)){
   event.respondWith((async()=>{const cache=await caches.open(cacheName);return await cache.match(req)||fetch(req)})());
 }
});
