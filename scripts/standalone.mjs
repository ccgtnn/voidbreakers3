import fs from 'node:fs/promises'
const dir='.standalone-dist/'
const version=JSON.parse(await fs.readFile('package.json','utf8')).version
let html=await fs.readFile(dir+'index.html','utf8')
for(const m of [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)]){
  const js=await fs.readFile(dir+m[1].replace(/^\.\//,''),'utf8')
  html=html.replace(m[0],()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
}
for(const m of [...html.matchAll(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g)]){
  const css=await fs.readFile(dir+m[1].replace(/^\.\//,''),'utf8')
  html=html.replace(m[0],()=>'<style>'+css+'</style>')
}
if (/<script\b[^>]*src=|<link\b[^>]*rel="(?:stylesheet|modulepreload)"/i.test(html)) throw Error('Standalone contains external build dependencies')
await fs.mkdir('preview',{recursive:true})
const output='preview/Voidbreakers-III-v'+version+'.html'
await fs.writeFile(output,html)
console.log(output)
