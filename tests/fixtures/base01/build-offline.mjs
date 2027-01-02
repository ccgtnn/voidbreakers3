// Run from the repository root. Build only the existing PvE fixture in memory.
import {build} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const entry=fileURLToPath(new URL('./index.html',import.meta.url))
const {output}=await build({
 mode:'standalone',
 plugins:[{
  name:'base01-direct-entry',
  transformIndexHtml:{order:'pre',handler(html){
   const flag="const direct=params.get('pve')==='1'"
   assert.ok(html.includes(flag),'Direct PvE entry changed')
   return html.replace(flag,'const direct=true')
  }}
 }],
 build:{write:false,modulePreload:false,rollupOptions:{input:entry}}
})
const page=output.find(x=>x.fileName.endsWith('.html'))
assert.ok(page,'Missing scene HTML')
let html=page.source
for(const asset of output){
 if(asset===page)continue
 const script=asset.type==='chunk'
 assert.ok(script||asset.fileName.endsWith('.css'),'Unexpected external file '+asset.fileName)
 const tag=script?/<script\b[^>]*src="[^"]+"[^>]*><\/script>/g:/<link\b[^>]*href="[^"]+\.css"[^>]*>/g
 const links=(html.match(tag)??[]).filter(link=>link.includes(asset.fileName))
 assert.equal(links.length,1,asset.fileName)
 const inline=script
  ?'<script type="module">'+asset.code.replace(/<\/script/gi,'<\\/script')+'</script>'
  :'<style>'+asset.source+'</style>'
 html=html.replace(links[0],()=>inline)
}
assert.ok(!html.match(/<script\b[^>]*\bsrc=|<link\b[^>]*\bhref=|__base01Deal|arenaCommands/i),'External dependencies or debug hooks remain')
const target=process.argv.includes('--frost')?'preview/VB3-FX-04-Polar-Night.html':process.argv.includes('--death')?'preview/VB3-FX-03-Death.html':process.argv.includes('--melee')?'preview/VB3-FX-02-Melee.html':process.argv.includes('--hunt')?'preview/VB3-FX-01-Hunt.html':'preview/VB3-Base01-8F-PvE.html'
await mkdir('preview',{recursive:true})
await writeFile(target,html)
console.log(target,Buffer.byteLength(html),'bytes')
