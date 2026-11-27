import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(path,mocks={}){const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,m={exports:{}};new Function('require','module','exports',code)(n=>mocks[n]??require(n),m,m.exports);return m.exports}
const schema=load('../db/schema.ts'),permissions=load('../lib/permissions.ts'),yard=load('../lib/yard.ts');
function setup(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');sqlite.exec(readFileSync(new URL('../drizzle/0000_esquema_inicial.sql',import.meta.url),'utf8'));
 const statement=(sql,params=[])=>({bind(...values){return statement(sql,values)},async all(){const stmt=sqlite.prepare(sql);const results=stmt.columns().length?stmt.all(...params):(stmt.run(...params),[]);return{results,success:true}},async raw(){return sqlite.prepare(sql).all(...params).map(r=>Object.values(r))},async run(){return this.all()}});
 const db=require('drizzle-orm/d1').drizzle({prepare:statement,async batch(stmts){sqlite.exec('BEGIN');try{const results=[];for(const x of stmts)results.push(await x.all());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}}});
 let user={id:'operator-a',displayName:'Operador A',role:'Administrador',permissions:permissions.keys};
 const api=load('../app/api/yard/route.ts',{'@/db':{getDb:()=>db},'@/db/schema':schema,'@/lib/permissions':permissions,'@/lib/yard':yard,'@/lib/auth':{requireSession:async()=>user??Response.json({}, {status:401})}});
 return{sqlite,api,setUser(u){user=u},get:()=>api.GET(new Request('https://test/api/yard')),post:body=>api.POST(new Request('https://test/api/yard',{method:'POST',body:JSON.stringify(body)}))};
}
test('D1 yard persists independent operator readings, rule, turns and audit',async()=>{
 const e=setup();try{
 assert.equal((await e.get()).status,200);assert.deepEqual((await(await e.get()).json()).piles,[]);
 assert.equal((await e.post({action:'create',id:1,name:'Teste'})).status,200);
 assert.equal((await e.post({action:'create',id:1,name:'Duplicada'})).status,409);
 assert.equal((await e.post({action:'measure',id:1,reading:{temperature:58,humidity:60,observation:'Primeira'}})).status,200);
 e.setUser({id:'operator-b',displayName:'Operador B',role:'Gestor',permissions:['leiras.ver','leiras.medir','leiras.historico','leiras.revolver','leiras.regra']});
 assert.equal((await e.post({action:'measure',id:1,reading:{temperature:61,humidity:54,observation:'Segunda',recordedBy:'forged'}})).status,200);
 assert.equal((await e.post({action:'turn',id:1})).status,200);assert.equal((await e.post({action:'rule',threshold:60,margin:5,reason:'Teste de regra'})).status,200);
 const data=await(await e.get()).json();assert.equal(data.threshold,60);assert.equal(data.margin,5);assert.ok(data.piles[0].turnedAtIso);assert.equal(data.piles[0].history.length,2);assert.deepEqual(new Set(data.piles[0].history.map(x=>x.recordedBy)),new Set(['Operador A','Operador B']));
 assert.equal(e.sqlite.prepare('select count(*) n from pile_turns').get().n,1);assert.equal(e.sqlite.prepare('select count(*) n from audit_events').get().n,5);
 }finally{e.sqlite.close()}
});
test('yard validates input, checks permissions on the server, and preserves independent audit on deletion',async()=>{
 const e=setup();try{
 assert.equal((await e.post({action:'create',id:8,name:'Teste',reading:{temperature:52,humidity:60}})).status,200);
 assert.equal((await e.post({action:'measure',id:8,reading:{temperature:101,humidity:60}})).status,400);
 assert.equal((await e.post({action:'turn',id:99})).status,404);
 assert.equal((await e.post({action:'delete',id:8,confirmed:false})).status,400);
 e.setUser({id:'reader',displayName:'Leitor',role:'Leitor',permissions:['leiras.ver']});
 const data=await(await e.get()).json();assert.equal(data.piles[0].temperature,52);assert.deepEqual(data.piles[0].history,[]);assert.equal((await e.post({action:'turn',id:8})).status,403);
 e.setUser({id:'driver',displayName:'Motorista',role:'Motorista',permissions:['coletas.ver']});assert.equal((await e.get()).status,403);assert.equal((await e.post({action:'delete',id:8,confirmed:true})).status,403);
 e.setUser(null);assert.equal((await e.get()).status,401);
 e.setUser({id:'admin',displayName:'Admin',role:'Administrador',permissions:permissions.keys});assert.equal((await e.post({action:'delete',id:8,confirmed:true})).status,200);
 assert.equal(e.sqlite.prepare('select count(*) n from pile_measurements').get().n,0);assert.equal(e.sqlite.prepare('select count(*) n from audit_events').get().n,2);
 }finally{e.sqlite.close()}
});
