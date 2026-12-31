const CACHE="backlog-web-11"
const root=new URL("./",self.registration.scope)
const files=["icon.png","manifest.json","icon-192.png","icon-512.png"]
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE)
 const page=await fetch(new Request(root.href,{cache:"no-store"}))
 if(!page.ok||!(await page.clone().text()).includes('name="backlog-version"'))throw Error("Page update pending")
 await cache.put(root.href,page)
 await Promise.allSettled(files.map(path=>cache.add(new Request(new URL(path,root),{cache:"reload"}))))
 await self.skipWaiting()
})()))
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 const names=await caches.keys()
 await Promise.all(names.filter(k=>/^backlog-web-\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=="GET"||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return
 const path=url.pathname.slice(root.pathname.length)
 if(path==="index.html"&&url.searchParams.has("check"))return
 const page=path===""||path==="index.html"
 if(!page&&!files.includes(path))return
 event.respondWith((async()=>{
  const key=page?root.href:new URL(path,root).href
  try{
   const res=await fetch(req,page?{cache:"no-store"}:{})
   if(res.ok){
    try{await (await caches.open(CACHE)).put(key,res.clone())}catch{}
    return res
   }
   return await caches.match(key,{cacheName:CACHE})||res
  }catch{
   return await caches.match(key,{cacheName:CACHE})||Response.error()
  }
 })())
})
