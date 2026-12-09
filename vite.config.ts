import vinext from "vinext";
import { defineConfig } from "vite";

const databaseIdDefault = "34f920e1-d3ab-44f5-8ebf-1d636c57fbd4";
export default defineConfig(async () => {
  const databaseId=process.env.ORIGEM_D1_DATABASE_ID || databaseIdDefault;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId))throw new Error("ORIGEM_D1_DATABASE_ID deve ser o UUID do banco D1.");
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  return {
    server: { host:"0.0.0.0" },
    plugins: [vinext(),cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      inspectorPort: false,
      config: {
        name:"origem-gestao",main:"./worker/index.ts",compatibility_date:"2026-05-15",compatibility_flags:["nodejs_compat"],workers_dev:true,
        r2_buckets:[{binding:"BUCKET", ...(process.env.ORIGEM_R2_BUCKET ? {bucket_name:process.env.ORIGEM_R2_BUCKET} : {})}],
        d1_databases:[{binding:"DB",database_name:"origem-gestao-producao",database_id:databaseId,migrations_dir:"drizzle"}],
      },
    })],
  };
});
