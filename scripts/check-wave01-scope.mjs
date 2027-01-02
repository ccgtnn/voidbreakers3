// Review the committed diff using this file from the frozen checkpoint, not the PR head.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export const GAME_BASE='3d957477c7842b96a187a101be199114f79a6fb0'
export const CHECKPOINT='checkpoint/wave01'
export const VILLAGE_CHECKPOINT='checkpoint/wave01-village'
export const FIRST_CHECKPOINT='4965e5075ac69b8e88136b5a043eb124c9a33e50'
export const VILLAGE_LANE='wave01/astra-5-village'
export const checkpointFor=branch=>branch===VILLAGE_LANE?VILLAGE_CHECKPOINT:CHECKPOINT
export const parentFor=branch=>branch===VILLAGE_LANE?FIRST_CHECKPOINT:GAME_BASE
export const lanes=Object.freeze({
 'wave01/astra-1-collegium':[
  'src/modules/cards/packs/collegium/', 'tests/fixtures/wave01/astra1/',
  'tests/wave01-astra1-','docs/wave01/astra1.md',
 ],
 'wave01/astra-2-collection-decks':[
  'src/modules/collection/', 'src/modules/decks/', 'tests/fixtures/wave01/astra2/',
  'tests/wave01-astra2-','docs/wave01/astra2.md',
 ],
 'wave01/astra-3-opponent':[
  'src/modules/opponent/', 'tests/fixtures/wave01/astra3/',
  'tests/wave01-astra3-','docs/wave01/astra3.md',
 ],
 'wave01/astra-4-campaign':[
  'src/modules/campaign/', 'tests/fixtures/wave01/astra4/',
  'tests/wave01-astra4-','docs/wave01/astra4.md',
 ],
 [VILLAGE_LANE]:[
  'src/modules/village/', 'tests/fixtures/wave01/astra5/',
  'tests/wave01-astra5-','docs/wave01/astra5.md',
 ],
})
const testFile=/^tests\/wave01-astra[1-5]-[a-z0-9-]+\.test\.mjs$/
export function allowed(branch,file){
 if(!Object.hasOwn(lanes,branch))return false
 if(!file||file.startsWith('/')||file.includes('\\')||file.split('/').some(x=>x==='.'||x==='..'||!x))return false
 return lanes[branch].some(pattern=>pattern.endsWith('/')
  ?file.startsWith(pattern):pattern.endsWith('-')?file.startsWith(pattern)&&testFile.test(file):file===pattern)
}
export function violations(branch,raw){
 if(!Object.hasOwn(lanes,branch))throw Error('Unknown wave01 branch: '+branch)
 if(raw==='')return []
 const chunks=raw.split('\0')
 if(chunks.pop()!==''||chunks.length%2!==0)throw Error('Malformed git diff --raw -z')
 const issues=[]
 for(let i=0;i<chunks.length;i+=2){
  const [oldMode,newMode,,,status]=chunks[i].slice(1).split(' '), file=chunks[i+1]
  if(!chunks[i].startsWith(':')||!status)throw Error('Malformed git diff record')
  if(!allowed(branch,file))issues.push('OUTSIDE SCOPE: '+JSON.stringify(file))
  if(!['000000','100644'].includes(oldMode)||!['000000','100644'].includes(newMode))
   issues.push('NON-REGULAR FILE MODE: '+JSON.stringify(file))
 }
 return issues
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024})
export function check(branch,baseRef,headRef){
 if(!Object.hasOwn(lanes,branch))throw Error('Unknown wave01 branch: '+branch)
 const base=git('rev-parse','--verify',baseRef+'^{commit}').trim()
 const head=git('rev-parse','--verify',headRef+'^{commit}').trim()
 const parents=git('rev-list','--parents','-n','1',base).trim().split(' ')
 if(parents.length!==2||parents[1]!==parentFor(branch))throw Error('Wrong frozen checkpoint for '+branch+'; expected '+checkpointFor(branch))
 git('merge-base','--is-ancestor',base,head)
 if(git('rev-list','--merges',base+'..'+head).trim())throw Error('Merge commits in a wave01 lane are forbidden; request integration instead')
 const issues=violations(branch,git('diff','--raw','--no-renames','-z',base,head,'--'))
 if(issues.length)throw Error(issues.join('\n'))
 return {branch,base,head,ok:true}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [branch,base='origin/'+checkpointFor(process.argv[2]),head='HEAD']=process.argv.slice(2)
  if(!branch)throw Error('Usage: node scripts/check-wave01-scope.mjs <branch> [base-ref] [head-ref]')
  console.log(JSON.stringify(check(branch,base,head),null,2))
 }catch(error){console.error(error.message);process.exitCode=1}
}
