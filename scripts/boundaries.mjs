import ts from 'typescript'
import path from 'node:path'
import fs from 'node:fs'
export function importsOf(source, filename) {
  const code = filename.endsWith('.vue')
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n') : source
  const ast=ts.createSourceFile(filename+'.ts',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
  const found=[]
  function visit(node) {
    if ((ts.isImportDeclaration(node)||ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) found.push(node.moduleSpecifier.text)
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteralLike(node.moduleReference.expression)) found.push(node.moduleReference.expression.text)
    if (ts.isCallExpression(node) && (node.expression.kind===ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text==='require'))) {
      const arg=node.arguments[0];found.push(arg && ts.isStringLiteralLike(arg) ? arg.text : '<dynamic>')
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteralLike(node.argument.literal)) found.push(node.argument.literal.text)
    if (ts.isCallExpression(node) && node.expression.getText(ast)==='import.meta.glob') found.push('<dynamic>')
    ts.forEachChild(node,visit)
  }
  visit(ast)
  return found
}
const zone = p => { const parts=p.split('/');return parts[1]==='modules' ? 'modules/'+parts[2] : parts[1] }
export function violation(file, spec) {
  if (spec==='<dynamic>') return 'Non-literal dynamic import forbidden'
  if (!spec.startsWith('.')) {
    return spec.startsWith('/')||spec.startsWith('@/')||spec.startsWith('src/') ? 'Use relative imports for local sources' : null
  }
  const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),spec))
  if (!target.startsWith('src/')) return 'Source import escapes src/'
  const a=zone(file), b=zone(target)
  if (a==='shared' && b!=='shared') return 'Shared cannot depend on feature or app'
  if (a?.startsWith('modules/') && b!==a && b!=='shared') return 'Feature cannot import another feature or app'
  if (a!=='shared' && !a?.startsWith('modules/') && b?.startsWith('modules/') && !/^src\/modules\/[^/]+(?:\/index(?:\.ts)?)?$/.test(target)) return 'Use feature public index.ts'
  return null
}
export function checkTree(root='src') {
  const files=fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>e.isFile() && /\.(ts|vue|js|mjs)$/.test(e.name))
  return files.flatMap(e=> {
    const file=path.join(e.parentPath,e.name).replaceAll(path.sep,'/')
    return importsOf(fs.readFileSync(file,'utf8'),file).flatMap(spec=>{
      const why=violation(file,spec);return why?[file+': '+spec+' — '+why]:[]
    })
  })
}
