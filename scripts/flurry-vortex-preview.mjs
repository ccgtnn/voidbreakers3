import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs/promises'
import path from 'node:path'
const out=path.resolve('preview/.flurry-vortex-dist')
await build({configFile:false,root:'tests/fixtures/flurry-vortex',base:'./',plugins:[vue()],
 build:{outDir:out,emptyOutDir:true,assetsInlineLimit:Number.MAX_SAFE_INTEGER,rollupOptions:{output:{inlineDynamicImports:true}}}})
let html=await fs.readFile(path.join(out,'index.html'),'utf8')
for(const m of [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)]){
 const js=await fs.readFile(path.join(out,m[1]),'utf8')
 html=html.replace(m[0],()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
}
for(const m of [...html.matchAll(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g)]){
 const css=await fs.readFile(path.join(out,m[1]),'utf8')
 html=html.replace(m[0],()=>'<style>'+css+'</style>')
}
if(/<script\b[^>]*src=|<link\b[^>]*rel="(?:stylesheet|modulepreload)"/i.test(html))throw Error('External build dependency')
await fs.mkdir('preview',{recursive:true})
await fs.writeFile('preview/VB3-Flurry-Vortex.html',html)
await fs.rm(out,{recursive:true,force:true})
console.log('preview/VB3-Flurry-Vortex.html',Buffer.byteLength(html),'bytes')
