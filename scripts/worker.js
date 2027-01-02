const base = self.registration.scope
const prefix = 'vb3:'+base+':'
const key = prefix+version
const urls = files.map(path=>new URL(path,base).href)
self.addEventListener('install', event => {
  event.waitUntil(caches.open(key).then(cache=>cache.addAll(
    urls.map(url=>new Request(url,{cache:'reload'}))
  )))
})
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(prefix) && name!==key) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(base))return
  const url=new URL(req.url)
  url.search=''
  const target=url.href===base ? base+'index.html' : url.href
  if(!urls.includes(target))return
  event.respondWith(caches.open(key).then(async cache=>(await cache.match(target))||fetch(req)))
})
