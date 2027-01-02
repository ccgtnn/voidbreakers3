import fs from 'node:fs'
const zone=process.argv[2]
if (!zone || !/^[a-z]+$/.test(zone)) {console.error('Usage: npm run ctx -- settings');process.exit(1)}
const root=zone==='app'?'src/app':zone==='shared'?'src/shared':'src/modules/'+zone
console.log('Read first: AGENTS.md, docs/architecture.md. Zone:',root)
if(fs.existsSync(root)) for(const entry of fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())) console.log(entry.parentPath+'/'+entry.name)
else console.log('Zone not implemented: agree public interface before creating.')
