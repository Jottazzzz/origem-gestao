import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
// Vite emite o Worker e a configuração do Wrangler no diretório da saída.
export const configPath='dist/server/wrangler.json';
export function normalizeConfig(production=false){
 const config=JSON.parse(readFileSync(configPath,'utf8'));
 const db=config.d1_databases?.find(d=>d.binding==='DB');
 const id=db?.database_id;
 if(production&&(!id||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))||id==='00000000-0000-4000-8000-000000000000'))throw Error('Configure ORIGEM_D1_DATABASE_ID no build com o UUID do novo banco D1.');
 if(config.name!=='origem-gestao'||db.database_name!=='origem-gestao-producao')throw Error('Destino não corresponde ao ambiente independente Origem Gestão.');
 db.migrations_dir='../../drizzle';
 config.workers_dev=true;
 writeFileSync(configPath,JSON.stringify(config,null,2)+'\n');
 return config;
}

export function productionConfig(){return normalizeConfig(true)}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))normalizeConfig(process.argv.includes("--production"));
