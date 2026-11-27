import { spawnSync } from 'node:child_process';
import { productionConfig, configPath } from './cloudflare-config.mjs';
productionConfig();
const wrangler=process.platform==='win32'?'npx.cmd':'npx';
const exec=(args)=>{const p=spawnSync(wrangler,['--no-install','wrangler',...args],{stdio:'inherit',shell:process.platform==='win32'});if(p.status!==0)process.exit(p.status??1);};
// Só migra o banco identificado no build. Nunca importa a base de testes.
exec(['d1','migrations','apply','DB','--remote','--config',configPath]);
exec(['deploy','--config',configPath]);
