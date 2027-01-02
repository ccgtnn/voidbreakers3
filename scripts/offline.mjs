import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files = readdirSync('dist',{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile() && !f.parentPath.includes('.vite') && f.name !== 'sw.js')
  .map(f=>f.parentPath.replaceAll('\\','/').slice(5)+ (f.parentPath==='dist'?'':'/') + f.name).sort()
const hash = createHash('sha256')
for(const file of files) hash.update(file).update(readFileSync('dist/'+file))
const code = readFileSync('scripts/worker.js','utf8')
writeFileSync('dist/sw.js', 'const files='+JSON.stringify(files)+', version="'+hash.update(code).digest('hex').slice(0,20)+'";\n'+code)
