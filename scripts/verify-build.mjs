import fs from 'node:fs'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
const manifest=JSON.parse(fs.readFileSync('dist/.vite/manifest.json','utf8'))
const entries=Object.values(manifest)
const entry=entries.find(x=>x.isEntry)
assert.ok(entry, 'Production entry exists')
const files=fs.readdirSync('dist/assets')
const jsFiles=files.filter(x=>x.endsWith('.js'))
const images=files.filter(x=>x.endsWith('.webp'))
assert.ok(images.length>=3, 'Menu artwork must be emitted as separate cacheable files')
assert.ok(entries.some(x=>x.isDynamicEntry&&x.src?.endsWith('/MainMenu.vue')), 'Menu loads as its own chunk')
assert.ok(entries.some(x=>x.isDynamicEntry&&x.src?.endsWith('/SettingsScreen.vue')), 'Settings view loads as its own chunk')
for (const f of jsFiles) assert.doesNotMatch(fs.readFileSync('dist/assets/'+f,'utf8'),/data:image\/webp;base64,/, 'Do not inline large art in public application JS')
const entryBytes=fs.readFileSync('dist/'+entry.file)
const entryGzip=gzipSync(entryBytes).length
// A temporary conservative guard, not a final measured mobile budget.
assert.ok(entryGzip<=100*1024, 'Entry JS exceeds provisional 100 KiB gzip guard')
console.log(JSON.stringify({entryJS:entryBytes.length,entryJSGzip:entryGzip,jsChunks:jsFiles.length,webpFiles:images.length,webpBytes:images.reduce((n,f)=>n+fs.statSync('dist/assets/'+f).size,0)},null,2))
