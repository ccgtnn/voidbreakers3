import fs from 'node:fs/promises'
let html=await fs.readFile('dist/index.html','utf8')
for(const m of [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)]){
  const js=await fs.readFile('dist/'+m[1].replace(/^\.\//,''),'utf8')
  html=html.replace(m[0],()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
}
for(const m of [...html.matchAll(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g)]){
  const css=await fs.readFile('dist/'+m[1].replace(/^\.\//,''),'utf8')
  html=html.replace(m[0],()=>'<style>'+css+'</style>')
}
await fs.mkdir('preview',{recursive:true})
await fs.writeFile('preview/Voidbreakers-III-v0.1.0.html',html)
console.log('preview/Voidbreakers-III-v0.1.0.html')
