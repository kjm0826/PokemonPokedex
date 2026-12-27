const CACHE="pokemon-pwa-v71";
const ASSETS=["./","./index.html","./style.css?v=47","./color.js?v=26","./app.js?v=32","./world-characters.js?v=5","./tv-connect.js?v=3","./tv.html","./tv.css?v=12","./tv-map.js?v=1","./tv-fx.js?v=1","./maps/beach.svg","./maps/mountain.svg","./maps/snow.svg","./maps/alaska.svg","./maps/desert.svg","./tv.js?v=10","./tv-music.js?v=2","./tv-manifest.webmanifest","./johto-bg.svg","./manifest.webmanifest","./icons/pokeball.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin)return;
 if(e.request.mode==="navigate"){
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(hit=>hit||caches.match("./index.html"))));
  return;
 }
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r})));
});