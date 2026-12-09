import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(path, mocks = {}) {
 const source = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const module = { exports: {} };
 new Function('require', 'module', 'exports', source)((name) => name in mocks ? mocks[name] : require(name), module, module.exports);
 return module.exports;
}
const schema = load('../db/schema.ts');
const permissions = load('../lib/permissions.ts');
const { drizzle } = require('drizzle-orm/d1');
function setup() {
 const sqlite = new DatabaseSync(':memory:'); sqlite.exec('PRAGMA foreign_keys=ON');
 const folder = new URL('../drizzle/', import.meta.url);
 for (const name of readdirSync(folder).filter((name) => name.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(name, folder), 'utf8'));
 sqlite.exec("INSERT INTO users(id,username,password_hash,password_salt,display_name,role,active,must_change_password,created_at,updated_at) VALUES ('support-test','suporte','synthetic','synthetic','Suporte','Suporte',1,0,'now','now'),('admin-test','yasmin','synthetic','synthetic','Administradora de teste','Administrador',1,0,'now','now')");
 const statement = (sql, params = []) => ({
  bind(...values) { return statement(sql, values); },
  async all() { const stmt = sqlite.prepare(sql); const results = stmt.columns().length ? stmt.all(...params) : (stmt.run(...params), []); return { results, success: true }; },
  async raw() { return sqlite.prepare(sql).all(...params).map((row) => Object.values(row)); },
  async run() { return this.all(); },
 });
 const db = drizzle({ prepare: statement, async batch(statements) { sqlite.exec('BEGIN'); try { const results = []; for (const stmt of statements) results.push(await stmt.all()); sqlite.exec('COMMIT'); return results; } catch (error) { sqlite.exec('ROLLBACK'); throw error; } } });
 let user = { id: 'admin', displayName: 'Administradora de teste', role: 'Administrador', permissions: permissions.keys.filter(k=>k!=='configuracoes.criar_perfil') };
 const mocks = { '@/lib/collection-address':load('../lib/collection-address.ts'), '@/db': { getDb: () => db }, '@/db/schema': schema, '@/lib/auth': { hashPassword: async ()=>({hash:'test',salt:'test'}),requireSession: async () => user ?? Response.json({}, { status: 401 }) }, '@/lib/permissions': permissions, '@/lib/user-input':load('../lib/user-input.ts'), '@/lib/password-policy':load('../lib/password-policy.ts'), '@/lib/contract-server': { apiError: (error) => { throw error; }, toContract: (row) => row } };
 return { mocks, auth:load('../lib/auth.ts',{'@/db':{getDb:()=>db},'@/db/schema':schema}), sqlite, db, setUser: (value) => { user = value; }, users: load('../app/api/users/route.ts', mocks), permanent: load('../app/api/contracts/[id]/permanent/route.ts', mocks), restore: load('../app/api/contracts/[id]/restore/route.ts', mocks), audit: load('../app/api/audit/route.ts', mocks) };
}
async function seed(env, status = 'archived', previous = 'ended') {
 await env.db.insert(schema.contracts).values({ id: 'target', partyType: 'company', legalName: 'Cliente de teste', document: '123', email: 'teste@example.com', phone: '65', cep: '78000000', street: 'Rua', streetNumber: '1', neighborhood: 'Centro', city: 'Cuiabá', state: 'MT', contractType: 'Serviços', title: 'Contrato para teste', object: 'Coleta', startDate: '2026-01-01', endDate: '2027-01-01', monthlyValueCents: 100, paymentTerms: 'Fixo', collectionFrequency: 'Semanal', drumQuantity: 1, responsible: 'Equipe', status, preArchiveStatus: previous, archivedAt: '2026-11-25T12:00:00Z', createdAt: '2026-01-01T12:00:00Z', updatedAt: '2026-11-25T12:00:00Z' });
 await env.db.insert(schema.contractEvents).values({ id: 'event', contractId: 'target', type: 'archived', description: 'Teste', actor: 'Equipe', createdAt: '2026-11-25T12:00:00Z' });
}
const context = { params: Promise.resolve({ id: 'target' }) };
const deletion = () => new Request('https://test/api/contracts/target/permanent', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmed: true, contractId: 'target' }) });
test('permanent deletion removes the archived contract and child history, preserves collections and independent audit', async () => {
 const env = setup(); try {
 await seed(env); await env.db.insert(schema.operationCollections).values({ id: 99, payload: JSON.stringify({ contractId: 'target', weight: 10 }), updatedAt: 'now' });
 assert.equal((await env.permanent.DELETE(deletion(), context)).status, 200);
 assert.equal(env.sqlite.prepare("SELECT count(*) n FROM contracts WHERE id='target'").get().n, 0);
 assert.equal(env.sqlite.prepare("SELECT count(*) n FROM contract_events WHERE contract_id='target'").get().n, 0);
 assert.equal(env.sqlite.prepare('SELECT count(*) n FROM operation_collections').get().n, 1);
 const audit = await (await env.audit.GET(new Request('https://test/api/audit'))).json();
 assert.equal(audit.entries.length, 1); assert.match(audit.entries[0].detail, /Cliente de teste/); assert.equal(audit.entries[0].user, 'Administradora de teste');
 } finally { env.sqlite.close(); }
});
test('rejects unauthorized roles, missing permission, missing confirmation and non-archived contracts', async () => {
 const env = setup(); try {
 await seed(env, 'active', null);
 for (const user of [null, { role: 'Gestor', permissions: [permissions.DELETE_CONTRACT_PERMISSION] }, { role: 'Motorista', permissions: [] }, { role: 'Administrativo', permissions: [] }]) {
 env.setUser(user); assert.equal((await env.permanent.DELETE(deletion(), context)).status, user ? 403 : 401);
 }
 env.setUser({ id: 'admin', displayName: 'Teste', role: 'Administrador', permissions: permissions.keys.filter(k=>k!=='configuracoes.criar_perfil') });
 assert.equal((await env.permanent.DELETE(new Request('https://test', { method: 'DELETE', body: '{}' }), context)).status, 400);
 assert.equal((await env.permanent.DELETE(deletion(), context)).status, 409);
 assert.equal(env.sqlite.prepare('SELECT count(*) n FROM audit_events').get().n, 0);
 } finally { env.sqlite.close(); }
});
test('restores previous status and clears archive metadata; legacy records become active', async () => {
 for (const previous of ['draft', 'active', 'ended', null]) {
 const env = setup(); try { await seed(env, 'archived', previous);
 const response = await env.restore.POST(new Request('https://test', { method: 'POST' }), context);
 assert.equal(response.status, 200); const data = await response.json();
 assert.equal(data.contract.status, previous ?? 'active'); assert.equal(data.contract.archivedAt, null);
 assert.equal(data.contract.preArchiveStatus, null);
 assert.equal((await env.restore.POST(new Request('https://test', { method: 'POST' }), context)).status, 409);
 } finally { env.sqlite.close(); }
 }
});
test('profile permissions flow, basic editing, linking and reset enforce server authorization', async()=>{
 const env=setup();try{
 const req=(method,body)=>new Request('https://test/api/users',{method,body:JSON.stringify(body)});
 const list=async()=>(await(await env.users.GET(new Request('https://test'))).json()).users;
 const initial=await list(),yasmin=initial.find(a=>a.username==='yasmin'),support=initial.find(a=>a.username==='suporte');
 assert.deepEqual(initial.map(a=>a.username).sort(),['suporte','yasmin']);assert.ok(!('passwordHash' in yasmin));
 env.setUser(yasmin);
 assert.equal((await env.users.POST(req('POST',{kind:'profile',name:'Teste',permissions:[]}))).status,403);
 assert.equal((await env.users.PUT(req('PUT',{kind:'link',userId:yasmin.id,role:'Suporte'}))).status,403);
 env.setUser(support);
 for(const permissions of [['pesagens.ver'],['pesagens.ver','pesagens.baixar']]){
 const name=permissions.length===1?'Conferência':'Conferência total';
 assert.equal((await env.users.POST(req('POST',{kind:'profile',name,permissions}))).status,201);
 }
 for(const username of ['conferencia','conferenciab'])assert.equal((await env.users.POST(req('POST',{username,displayName:'Conferente',role:'Conferência',birthDate:'1998-03-02'}))).status,201);
 const target=(await list()).find(a=>a.username==='conferencia');
 env.setUser(yasmin);
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Conferência',permissions:['pesagens.ver','pesagens.baixar']}))).status,200);
 const linked=(await list()).filter(a=>a.role==='Conferência');assert.equal(linked.length,2);assert.ok(linked.every(a=>a.permissions.includes('pesagens.baixar')));
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Conferência',permissions:['configuracoes.criar_perfil']}))).status,403);
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Suporte',permissions:[]}))).status,403);
 const edit={userId:target.id,username:'conferencia',displayName:'Nome revisado',cpf:'529.982.247-25',birthDate:'1998-03-02',contact:'contato@example.com'};
 assert.equal((await env.users.PUT(req('PUT',edit))).status,200);
 assert.equal(env.sqlite.prepare('select cpf from users where id=?').get(target.id).cpf,'52998224725');
 assert.equal((await env.users.PUT(req('PUT',{...edit,username:'yasmin'}))).status,409);
 assert.equal((await env.users.PUT(req('PUT',{...edit,cpf:'11111111111'}))).status,400);
 assert.equal((await env.users.PUT(req('PUT',{...edit,birthDate:'2026-13-01'}))).status,400);
 await env.db.insert(schema.userSessions).values({id:'session',userId:target.id,expiresAt:'2099-01-01',createdAt:'now',lastSeenAt:'now'});
 assert.equal((await env.users.PUT(req('PUT',{...edit,resetPassword:true}))).status,200);
 assert.equal(env.sqlite.prepare('select count(*) n from user_sessions where user_id=?').get(target.id).n,0);
 assert.equal((await env.users.PUT(req('PUT',{kind:'link',userId:target.id,role:'Motorista'}))).status,200);
 assert.deepEqual((await list()).find(a=>a.id===target.id).permissions,['coletas.ver']);
 assert.equal((await env.users.PUT(req('PUT',{...edit,userId:support.id}))).status,403);
 assert.ok(env.sqlite.prepare("select count(*) n from audit_events where action='Perfil vinculado'").get().n>0);
 env.setUser({role:'Motorista',permissions:['coletas.ver']});
 assert.equal((await env.users.PUT(req('PUT',edit))).status,403);
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Motorista',permissions:[]}))).status,403);
 }finally{env.sqlite.close()}
});
test('rolls back the audit snapshot if permanent deletion fails', async () => {
 const env = setup(); try { await seed(env);
 env.sqlite.exec("CREATE TRIGGER prevent_test_delete BEFORE DELETE ON contracts BEGIN SELECT RAISE(ABORT, 'failure'); END;");
 await assert.rejects(() => env.permanent.DELETE(deletion(), context));
 assert.equal(env.sqlite.prepare("SELECT count(*) n FROM contracts WHERE id='target'").get().n, 1);
 assert.equal(env.sqlite.prepare('SELECT count(*) n FROM audit_events').get().n, 0);
 } finally { env.sqlite.close(); }
});
test('default password, mandatory first access, validation and session revocation use real hashes',async()=>{
 const env=setup();try{
 env.mocks['@/lib/auth'].hashPassword=env.auth.hashPassword;
 const accounts=await(await env.users.GET(new Request('https://test'))).json();const support=accounts.users.find(u=>u.role==='Suporte');env.setUser(support);
 const request=(method,body,cookie='')=>new Request('https://test',{method,headers:{cookie},body:JSON.stringify(body)});
 const body={username:'inicial',displayName:'Yasmin Teste',role:'Motorista',birthDate:'1995-03-15'};
 assert.equal((await env.users.POST(request('POST',{...body,birthDate:''}))).status,400);
 assert.equal((await env.users.POST(request('POST',body))).status,201);
 let row=env.sqlite.prepare("SELECT * FROM users WHERE username='inicial'").get();
 assert.equal(row.must_change_password,1);assert.equal(await env.auth.verifyPassword('Y15031995',row.password_salt,row.password_hash),true);
 const authMocks={'@/db':{getDb:()=>env.db},'@/db/schema':schema,'@/lib/auth':env.auth,'@/lib/password-policy':load('../lib/password-policy.ts')};
 const login=load('../app/api/auth/login/route.ts',authMocks),password=load('../app/api/auth/password/route.ts',authMocks);
 const response=await login.POST(request('POST',{username:'inicial',password:'Y15031995'}));
 assert.equal(response.status,200);assert.equal((await response.json()).user.mustChangePassword,true);
 const cookie=response.headers.get('set-cookie').split(';')[0];
 assert.equal((await env.auth.requireSession(new Request('https://test',{headers:{cookie}}))).status,403);
 for(const newPassword of ['Abc@12','abcdef@','Abcdefg','Y15031995']){
 assert.equal((await password.POST(request('POST',{currentPassword:'Y15031995',newPassword},cookie))).status,400);
 }
 assert.equal((await password.POST(request('POST',{currentPassword:'errada',newPassword:'Abcdef!'},cookie))).status,400);
 const changed=await password.POST(request('POST',{currentPassword:'Y15031995',newPassword:'Abcdef!'},cookie));assert.equal(changed.status,200);
 const freshCookie=changed.headers.get('set-cookie').split(';')[0];
 assert.equal(await env.auth.getSessionUser(new Request('https://test',{headers:{cookie}})),null);
 assert.equal((await env.auth.requireSession(new Request('https://test',{headers:{cookie:freshCookie}}))).username,'inicial');
 row=env.sqlite.prepare("SELECT * FROM users WHERE username='inicial'").get();assert.equal(row.must_change_password,0);assert.equal(await env.auth.verifyPassword('Abcdef!',row.password_salt,row.password_hash),true);
 assert.equal((await env.users.PUT(request('PUT',{userId:row.id,username:'inicialeditado',displayName:'Yasmin Teste',birthDate:'1995-03-15',resetPassword:true}))).status,200);
 assert.equal(await env.auth.getSessionUser(new Request('https://test',{headers:{cookie:freshCookie}})),null);
 row=env.sqlite.prepare("SELECT * FROM users WHERE id=?").get(row.id);assert.equal(row.must_change_password,1);assert.equal(row.username,'inicialeditado');assert.equal(await env.auth.verifyPassword('Y15031995',row.password_salt,row.password_hash),true);
 const audit=env.sqlite.prepare('select detail from audit_events').all().map(a=>a.detail).join(' ');
 assert.ok(!audit.includes('Abcdef!')&&!audit.includes('Y15031995'));
 }finally{env.sqlite.close()}
});
test('profile menus operations protect base and linked profiles, rename linked users and audit deletes',async()=>{
 const env=setup();try{
 const req=(method,body)=>new Request('https://test',{method,body:JSON.stringify(body)});
 const data=await(await env.users.GET(new Request('https://test'))).json();const support=data.users.find(u=>u.role==='Suporte');env.setUser(support);
 const grants=permissions.keys.filter(k=>!['configuracoes.criar_usuario','configuracoes.criar_perfil'].includes(k));
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Suporte',permissions:grants}))).status,200);
 const real=(await env.auth.getUserPermissions(support.id));assert.equal(permissions.can({...support,permissions:real},'configuracoes.criar_usuario'),false);
 env.setUser({...support,permissions:real});
 assert.equal((await env.users.POST(req('POST',{kind:'profile',name:'Bloqueado',permissions:[]}))).status,403);
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Suporte',permissions:permissions.keys}))).status,200);
 const withoutAudit=permissions.keys.filter(k=>k!=='auditoria.ver');
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Suporte',permissions:withoutAudit}))).status,200);
 const updated=await env.auth.getUserPermissions(support.id);
 assert.equal(permissions.can({...support,permissions:updated},'auditoria.ver'),false);
 assert.equal(permissions.can({...support,permissions:updated},'configuracoes.permissoes'),true);
 env.setUser({...support,permissions:updated});
 assert.equal((await env.users.PATCH(req('PATCH',{profile:'Suporte',permissions:permissions.keys}))).status,200);
 env.setUser(support);
 assert.equal((await env.users.DELETE(req('DELETE',{profile:'Suporte',confirmed:true}))).status,409);
 assert.equal((await env.users.DELETE(req('DELETE',{profile:'Motorista',confirmed:false}))).status,400);
 assert.equal((await env.users.DELETE(req('DELETE',{profile:'Administrador',confirmed:true}))).status,409);
 assert.equal((await env.users.PUT(req('PUT',{kind:'editProfile',profile:'Administrador',name:'Admin Origem',description:'Administração da empresa'}))).status,200);
 assert.equal(env.sqlite.prepare("select role from users where username='yasmin'").get().role,'Admin Origem');
 assert.equal((await env.users.POST(req('POST',{kind:'profile',name:'Temporário',description:'Teste',permissions:['coletas.ver']}))).status,201);
 assert.equal((await env.users.DELETE(req('DELETE',{profile:'Temporário',confirmed:true}))).status,200);
 assert.equal(env.sqlite.prepare("select count(*) n from profiles where name='Temporário'").get().n,0);
 assert.equal(env.sqlite.prepare("select count(*) n from audit_events where action='Perfil apagado'").get().n,1);
 assert.equal((await env.users.PUT(req('PUT',{kind:'editProfile',profile:'Suporte',name:'Base',description:''}))).status,409);
 }finally{env.sqlite.close()}
});
test('administrator creates users without creating profiles or granting support',async()=>{
 const env=setup();try{
 const users=(await(await env.users.GET(new Request('https://test'))).json()).users,yasmin=users.find(u=>u.username==='yasmin');env.setUser(yasmin);
 const req=body=>new Request('https://test',{method:'POST',body:JSON.stringify(body)});
 assert.equal(permissions.can(yasmin,'configuracoes.criar_usuario'),true);
 assert.equal((await env.users.POST(req({username:'novoadmin',displayName:'Novo Motorista',role:'Motorista',birthDate:'1995-03-15'}))).status,201);
 assert.equal((await env.users.POST(req({kind:'profile',name:'Perfil indevido',permissions:[]}))).status,403);
 assert.equal((await env.users.POST(req({username:'suporteb',displayName:'Outro suporte',role:'Suporte',birthDate:'1995-03-15'}))).status,403);
 }finally{env.sqlite.close()}
});
test('settings persist, enforce module permissions and drive unsuccessful collection closure',async()=>{
 const env=setup();try{
 const definitions=load('../lib/system-settings.ts'),server=load('../lib/settings-server.ts',{'@/db':{getDb:()=>env.db},'@/db/schema':schema,'./system-settings':definitions});
 const mocks={...env.mocks,'@/lib/system-settings':definitions,'@/lib/settings-server':server,'@/lib/collection-flow':load('../lib/collection-flow.ts')};
 const api=load('../app/api/settings/route.ts',mocks),operations=load('../app/api/operations/route.ts',mocks);
 const patch=(group,data)=>new Request('https://test',{method:'PATCH',body:JSON.stringify({group,data})});
 assert.equal((await api.PATCH(patch('environmental',{factor:.5,emission:.8}))).status,200);
 assert.deepEqual((await server.readSettings()).environmental,{factor:.5,emission:.8});
 assert.equal((await api.PATCH(patch('alerts',{contractDays:12,collectionToleranceMinutes:20,pileTurningDays:9}))).status,200);
 assert.equal((await server.readSettings()).environmental.factor,.5);
 assert.equal((await api.PATCH(patch('reasons',['Motivo de teste']))).status,200);
 assert.equal((await api.PATCH(patch('reasons',[]))).status,400);
 const collection={id:999,client:'Cliente de teste',date:'2026-12-01',time:'09:00',route:'',address:'Rua de teste',status:'Agendada',weight:null,note:''};
 await env.db.insert(schema.operationCollections).values({id:999,payload:JSON.stringify(collection),updatedAt:'now'});
 const close=body=>new Request('https://test',{method:'PATCH',body:JSON.stringify(body)});
 assert.equal((await operations.PATCH(close({id:999,outcome:'sem_exito',weight:null,note:'texto livre'}))).status,400);
 const closed=await operations.PATCH(close({id:999,outcome:'sem_exito',weight:null,reason:'Motivo de teste',note:''}));assert.equal(closed.status,200);
 assert.equal((await closed.json()).collection.note,'Motivo de teste');
 env.setUser({id:'driver',role:'Motorista',displayName:'Motorista',permissions:['coletas.ver']});
 const data=await(await api.GET(new Request('https://test'))).json();assert.equal('contractor' in data.settings,false);
 assert.equal((await api.PATCH(patch('environmental',{factor:.6,emission:1}))).status,403);
 assert.equal(env.sqlite.prepare("select count(*) n from audit_events where action='Parâmetros do sistema alterados'").get().n,3);
 }finally{env.sqlite.close()}
});

test('arquivo assinado assume a prévia sem mudar vigência, com acesso autenticado', async () => {
 const env=setup();
 await seed(env,'active');
 const blobs=new Map();
 const bucket={put:async(k,stream)=>{blobs.set(k,await new Response(stream).arrayBuffer())},get:async(k)=>blobs.has(k)?{body:new Response(blobs.get(k)).body}:null,delete:async(k)=>{blobs.delete(k)}};
 const storage=load('../lib/contract-file-server.ts',{'@/lib/signed-contract-storage':{signedBucket:()=>bucket},'@/lib/signed-contract':{MAX_SIGNED_PDF_BYTES:10*1024*1024}});
 const route=load('../app/api/contracts/[id]/document/route.ts',{...env.mocks,'@/lib/signed-contract-storage':{signedBucket:()=>bucket},'@/lib/contract-file-server':storage});
 const pdf=(label)=>new File(['%PDF-'+label],label+'.pdf',{type:'application/pdf'});
 const original=await storage.storeContractFile(pdf('original'),'target','original');
 await env.db.insert(schema.contractFiles).values(original);
 const context={params:Promise.resolve({id:'target'})};
 const url='https://example.test/api/contracts/target/document';
 const form=new FormData();form.set('file',pdf('assinado'));
 const uploaded=await route.POST(new Request(url,{method:'POST',body:form}),context);
 assert.equal(uploaded.status,201);
 const meta=await (await route.GET(new Request(url),context)).json();
 assert.equal(meta.file.kind,'signed');
 const result=await route.GET(new Request(url+'?file&download'),context);
 assert.equal(await result.text(),'%PDF-assinado');
 assert.equal(env.sqlite.prepare("select status from contracts where id='target'").get().status,'active');
 assert.equal(env.sqlite.prepare("select count(*) n from contract_files where contract_id='target'").get().n,2);
 env.setUser(null);
 assert.equal((await route.GET(new Request(url+'?file'),context)).status,401);
});

test('linked collection uses the current contract address while standalone address stays editable',async()=>{
 const env=setup();try{
 await seed(env,'active');
 env.sqlite.prepare('UPDATE contracts SET cep=?, street=?, state=? WHERE id=?').run('78.000-123',' Rua da Sede ','mt','target');
 env.sqlite.exec(readFileSync(new URL('../drizzle/0002_normalize_contract_addresses.sql',import.meta.url),'utf8'));
 const normalized=env.sqlite.prepare("SELECT cep, street, state FROM contracts WHERE id='target'").get();
 assert.equal(normalized.cep,'78000123');assert.equal(normalized.street,'Rua da Sede');assert.equal(normalized.state,'MT');
 const ops=load('../app/api/operations/route.ts',{...env.mocks,'@/lib/settings-server':{readSettings:async()=>({alerts:{collectionToleranceMinutes:0}})},'@/lib/collection-flow':load('../lib/collection-flow.ts')});
 const base={id:101,client:'Cliente de teste',date:'2099-12-01',time:'09:00',route:'',address:'Rua digitada',status:'Agendada',weight:null,note:'',contactName:'Portaria'};
 const req=new Request('https://test',{method:'POST',body:JSON.stringify({collections:[{...base,contractId:'target'},{...base,id:102,contractId:null}]})});
 const response=await ops.POST(req);
 assert.equal(response.status,200);
 const {collections}=await response.json();
 assert.match(collections[0].address,/Rua da Sede.*Cuiabá\/MT.*78000-123/);
 assert.equal(collections[0].contactName,'Portaria');
 assert.equal(collections[1].address,'Rua digitada');
 env.sqlite.prepare('UPDATE contracts SET street=? WHERE id=?').run('Rua Nova','target');
 const refreshed=(await (await ops.GET(new Request('https://test'))).json()).collections;
 assert.match(refreshed.find(c=>c.id===101).address,/Rua Nova/);
 assert.equal(refreshed.find(c=>c.id===102).address,'Rua digitada');
 }finally{env.sqlite.close()}
});
