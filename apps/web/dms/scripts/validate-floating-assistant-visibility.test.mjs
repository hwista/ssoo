import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
const source=new URL('../src/lib/floatingAssistantVisibility.ts',import.meta.url);
const loadedModule={exports:{}};
const routesModule={exports:{}};
const routesCode=ts.transpileModule(readFileSync(new URL('../src/lib/constants/routes.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(routesCode,{module:routesModule,exports:routesModule.exports});
const code=ts.transpileModule(readFileSync(source,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(code,{module:loadedModule,exports:loadedModule.exports,require(name){assert.equal(name,'./constants/routes');return routesModule.exports;}});
const resolve=loadedModule.exports.resolveFloatingAssistantVisibility;
const base={pathname:'/',hasHydrated:true,isAuthenticated:true,canUseAssistant:true,activePath:'/doc/README.md'};
for(const [name,changes,showUi,button] of [
 ['hydration pending',{hasHydrated:false},false,false],['signed out',{isAuthenticated:false},false,false],['service capability denied',{canUseAssistant:false},false,false],['login route',{pathname:'/login'},false,false],['full chat',{activePath:'/ai/chat'},true,false],['settings root',{activePath:'/settings'},true,false],['settings child',{activePath:'/settings/system-settings/search'},true,false],['neighbor route is not settings',{activePath:'/settings-other'},true,true],['account surface',{activePath:'/__user/settings'},true,true],['profile surface',{activePath:'/__user/profile/me'},true,true],['document',{activePath:'/doc/README.md'},true,true],['home no tab',{activePath:''},true,true],
])test(name,()=>{const r=resolve({...base,...changes});assert.equal(r.showAssistantUi,showUi);assert.equal(r.showButton,button);});
test('document-only appearance excludes account and chat',()=>{assert.equal(resolve(base).isDocumentActive,true);assert.equal(resolve({...base,activePath:'/__user/settings'}).isDocumentActive,false);assert.equal(resolve({...base,activePath:'/ai/chat'}).isDocumentActive,false);});
