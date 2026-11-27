import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {productionConfig,configPath} from './cloudflare-config.mjs';

const local=process.argv.includes('--local');
if(!local&&!process.argv.includes('--remote'))throw Error('Use --local ou --remote explicitamente.');
if(!process.stdin.isTTY)throw Error('Execute em um terminal interativo.');
const dest=local?'--local':'--remote';
if(!local)productionConfig();
const require=createRequire(import.meta.url);
const wranglerCli=require.resolve('wrangler/bin/wrangler.js');
// Execute Node diretamente: cmd.exe pode dividir o SQL e interpretar parênteses.
const invoke=(args,stdio='inherit')=>spawnSync(process.execPath,[wranglerCli,'d1','execute','DB',dest,'--config',configPath,...args],{stdio,shell:false,encoding:'utf8'});
const check=invoke(['--command','SELECT COUNT(*) AS total FROM users','--json'],'pipe');
if(check.error)throw Error('Não foi possível iniciar o Wrangler: '+check.error.message);
if(check.status!==0){
 const diagnostic=String(check.stderr||check.stdout||'Wrangler encerrou sem diagnóstico.').slice(-4000);
 console.error(diagnostic);
 throw Error('Consulta ao D1 falhou. Confira o diagnóstico acima: acesso, conta, conexão ou estrutura do banco.');
}
const result=JSON.parse(check.stdout);
if(result[0]?.results?.[0]?.total!==0)throw Error('O banco já contém usuários. O provisionamento inicial não altera contas existentes.');
let muted=false;
const output=new Writable({write(chunk,encoding,done){if(!muted)process.stdout.write(chunk);done();}});
const rl=createInterface({input:process.stdin,output,terminal:true});
const hidden=async(label)=>{process.stdout.write(label);muted=true;try{return await rl.question('')}finally{muted=false;process.stdout.write('\n')}};
const quote=str=>"'"+str.replaceAll("'","''")+"'";
const userValues=[];
try {
 const approval=await rl.question(`Banco ${local?'LOCAL':'REMOTO'} vazio. Digite CRIAR para provisionar as duas contas oficiais: `);
 if(approval!=='CRIAR')process.exit(0);
 for(const [username,role] of [['suporte','Suporte'],['yasmin','Administrador']]){
  const name=await rl.question(`Nome de exibição para ${username}: `);
  if(!name.trim()||name.length>120)throw Error('Nome inválido.');
  const password=await hidden(`Senha temporária forte para ${username} (mínimo 12 caracteres): `);
  if(password.length<12||password.length>256||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)||!/[\p{P}\p{S}]/u.test(password))throw Error('Senha temporária deve ter no mínimo 12 caracteres, incluindo maiúscula, minúscula, número e caractere especial.');
  if(password!==await hidden('Confirme a senha temporária: '))throw Error('Senhas não coincidem.');
  const salt=randomBytes(16),hash=pbkdf2Sync(password,salt,100000,32,'sha256'),now=new Date().toISOString();
  userValues.push([randomUUID(),username,hash.toString('base64'),salt.toString('base64'),name.trim(),role,now,now].map(quote));
 }
}finally{rl.close()}
const dir=mkdtempSync(join(tmpdir(),'origem-provision-'));
try{
 const path=join(dir,'users.sql');
 // Statement único: não cria nenhuma conta se houver usuários no banco.
 const select=userValues.map(v=>'SELECT '+v.join(',')+',1,1 WHERE NOT EXISTS (SELECT 1 FROM users)').join(' UNION ALL ');
 writeFileSync(path,'INSERT INTO users(id,username,password_hash,password_salt,display_name,role,created_at,updated_at,active,must_change_password) '+select+';\n',{mode:0o600});
 const apply=invoke(['--file',path]);if(apply.status!==0)throw Error('Provisionamento falhou.');
 const verify=invoke(['--command',"SELECT username,role,must_change_password FROM users ORDER BY username",'--json'],'pipe');
 if(verify.status!==0)throw Error('Não foi possível verificar as contas.');
 const rows=JSON.parse(verify.stdout)[0]?.results??[];
 if(rows.length!==2||!rows.every(r=>r.must_change_password===1)||!rows.some(r=>r.username==='suporte'&&r.role==='Suporte')||!rows.some(r=>r.username==='yasmin'&&r.role==='Administrador'))throw Error('Contas não correspondem ao provisionamento solicitado.');
 console.log('Contas provisionadas; troca de senha obrigatória no primeiro login.');
}finally{rmSync(dir,{recursive:true,force:true});}
