import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
// Owners supply business fields/actions. Shared recipes own action geometry and chrome.
const failures=[];let files=0,cells=0,tables=0;
function scan(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){if(['node_modules','.next','dist'].includes(item.name))continue;const file=path.join(dir,item.name);if(item.isDirectory()){scan(file);continue;}if(!file.endsWith('.tsx')||file.endsWith('.stories.tsx'))continue;const text=fs.readFileSync(file,'utf8');const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let relevant=false;
 const fail=(node,message)=>failures.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line+1}: ${message}`);
 const attr=(node,name)=>node.attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.getText(source)===name)?.initializer;
 const strings=node=>{const out=[];function walk(n){if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))out.push(n.text);ts.forEachChild(n,walk);}if(node)walk(node);return out.join(' ');};
 function sharedContract(node) {
  if (ts.isObjectLiteralExpression(node)) {
   const props = new Map(node.properties.filter(ts.isPropertyAssignment).map(p => [p.name.getText(source), p]));
   const id = props.get('id')?.initializer;
   const action = props.get('actions')?.initializer;
   if (id && ts.isStringLiteral(id) && id.text === 'actions' && props.has('cell') && file.startsWith('apps/web/admin/')) {
    if (!action || !ts.isStringLiteral(action) || !['single', 'group'].includes(action.text)) fail(node, 'Admin action columns must select the shared single/group contract');
    for (const name of ['size','minSize','maxSize','enableResizing']) if (props.has(name)) fail(props.get(name), 'action-column geometry belongs to the shared contract');
   }
  }
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
   const tag = node.tagName.getText(source);
   if (['SsooGridActions','SsooWorkspaceSummary','SsooWorkspaceSection','SsooWorkspaceCollection','SsooWorkspaceDisclosure'].includes(tag) && (attr(node,'className') || attr(node,'style'))) fail(node, 'shared layout recipes cannot be restyled by their consumer');
   if (tag === 'SsooDataGrid' && file.startsWith('apps/web/admin/')) {
    const mode = attr(node, 'heightMode');
    if (mode && !ts.isStringLiteral(mode)) fail(node, 'grid height policy belongs to the shared recipe, not a page viewport/row-count branch');
    for (let parent=node.parent; parent && !ts.isArrowFunction(parent) && !ts.isFunctionDeclaration(parent); parent=parent.parent) {
     if (ts.isJsxElement(parent)) {
      const classes=strings(attr(parent.openingElement,'className'));
      if (/(?:^|\s)(?:[a-z]+:)?(?:h|min-h|max-h)-\[\d+px\]/.test(classes)) fail(parent.openingElement, 'Admin grid wrappers cannot impose a local pixel height');
     }
    }
   }
  }
 }
 function visit(node,inCell=false){ sharedContract(node);if(ts.isPropertyAssignment(node)&&node.name.getText(source)==='cell'){inCell=true;cells++;relevant=true;}
 if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){const tag=node.tagName.getText(source);const classes=strings(attr(node,'className'));if(['TableHead','TableCell'].includes(tag)){tables++;relevant=true;if(/(?:^|\s)(?:[a-z]+:)?p[trblxy]?-(?:\d|\[)/.test(classes))fail(node,'Table owns outer padding; use density/layout and inner tree indentation');}if(inCell&&tag==='Button'){const size=strings(attr(node,'size'));if(size&&!['gridAction','gridLink'].includes(size))fail(node,`row Button uses ${size}; use shared grid role`);}if(inCell&&['Button','a','SsooGridLink'].includes(tag)&&/(?:^|\s)(?:[a-z]+:)?(?:p[xy]?|h|min-h)-\d/.test(classes))fail(node,'row link/button repeats shared spacing recipe');if(tag==='Input'&&['radio','checkbox'].includes(strings(attr(node,'type')))&&strings(attr(node,'variant'))==='gridCell')fail(node,'gridCell is for text inputs, not radio/checkbox');}
 ts.forEachChild(node,child=>visit(child,inCell));}
 visit(source);if(relevant)files++;}}
for(const app of ['admin','bms','pms','dms','sns'])scan(`apps/web/${app}/src`);
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}else console.log(`[grid-presentation] ${files} owner files, ${cells} direct cell renderers and ${tables} Table cells/headers: shared spacing boundary passed`);
