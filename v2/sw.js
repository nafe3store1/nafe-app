var C='nafe-shell-v3';
var FILES=['index.html','app1.js','app2.js','config.js','shim.js','qrov.js','manifest.webmanifest','logo.png','html5-qrcode.min.js','JsBarcode.all.min.js','qrcode.js'];
var CDN=[];
self.addEventListener('install',function(e){self.skipWaiting();e.waitUntil(caches.open(C).then(function(k){return Promise.all(FILES.map(function(f){return fetch(f,{cache:'reload'}).then(function(r){if(r&&r.ok)return k.put(f,r)}).catch(function(){})}).concat(CDN.map(function(u){return fetch(u,{mode:'no-cors'}).then(function(r){return k.put(u,r)}).catch(function(){})})))}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(x){return x!==C}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
function nf(r){var key=r.mode==='navigate'?'index.html':r;return new Promise(function(res){var d=false;var t=setTimeout(function(){caches.match(key,{ignoreSearch:true}).then(function(c){if(c&&!d){d=true;res(c)}})},5000);
fetch(r).then(function(x){clearTimeout(t);if(x&&x.ok){var y=x.clone();caches.open(C).then(function(k){k.put(key,y)})}if(!d){d=true;res(x)}}).catch(function(){clearTimeout(t);caches.match(key,{ignoreSearch:true}).then(function(c){if(!d){d=true;res(c||new Response('أوفلاين ومفيش نسخة محفوظة لسه. افتح التطبيق بالنت مرة واحدة',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}))}})})})}
self.addEventListener('fetch',function(e){var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);var same=u.origin===self.location.origin;var cdn=/(^|\.)(jsdelivr\.net|unpkg\.com)$/.test(u.hostname);if(!same&&!cdn)return;
if(cdn){e.respondWith(caches.match(r).then(function(c){return c||fetch(r).then(function(x){var y=x.clone();caches.open(C).then(function(k){k.put(r,y)});return x})}));return}
e.respondWith(nf(r))});
