import {readSettings} from '@/lib/settings-server';
import {can} from "@/lib/permissions";
const denied=()=>Response.json({error:"Sem permissão."},{status:403});
import { migrateCollection } from "@/lib/collection-flow";
import { contractCollectionAddress, digits, mobile } from "@/lib/collection-address";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { contracts, operationCollections, operationRoutes, routeClosures } from "@/db/schema";
import { requireSession } from "@/lib/auth";

const collection = z.object({ id: z.number().int().positive(), client: z.string().min(1), date: z.string(), time: z.string(), route: z.string(), address: z.string(), status: z.enum(["Agendada", "Atrasada", "Realizada", "Planejada", "Pendente", "Reagendada"]), weight: z.number().positive().nullable(), note: z.string(), contractId:z.string().nullable().optional() }).passthrough();
const contractAddressColumns={id:contracts.id,legalData:contracts.legalData,street:contracts.street,streetNumber:contracts.streetNumber,complement:contracts.complement,neighborhood:contracts.neighborhood,city:contracts.city,state:contracts.state,cep:contracts.cep};
const route = z.object({ id: z.number().int().positive(), name: z.string().min(1), area: z.string(), day: z.string() });

export async function GET(request: Request) {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  const db = getDb();
  if(!can(user,"coletas.ver")&&!can(user,"pesagens.ver"))return denied();
  const settings=await readSettings();
  const [collections, routes, closures] = await Promise.all([db.select().from(operationCollections), db.select().from(operationRoutes), db.select().from(routeClosures)]);
  const visible=collections.map((item) => migrateCollection(JSON.parse(item.payload),new Date(),settings.alerts.collectionToleranceMinutes)).filter(item=>item.status!=="Realizada"||can(user,"coletas.historico"));
  const ids=new Set(visible.map(item=>item.contractId).filter(Boolean));
  const addresses=new Map<string,ReturnType<typeof contractCollectionAddress>>();
  if(ids.size) for(const row of await db.select(contractAddressColumns).from(contracts)) {
    if(ids.has(row.id)) addresses.set(row.id,contractCollectionAddress(row));
  }
  return Response.json({ collections: visible.map(item=>{
    const linked=addresses.get(item.contractId);
    return linked?.address ? {...item,address:linked.address,addressNeedsReview:linked.review} : item;
  }), routes: can(user,"coletas.ver")?routes.map((item) => JSON.parse(item.payload)):[], closures:can(user,"coletas.fechar_rota")?closures:[] });
}

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  const parsed = z.object({ collections: z.array(collection).max(1000).optional(), routes: z.array(route).max(100).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dados operacionais inválidos." }, { status: 400 });
  const db = getDb();
  const now = new Date().toISOString();
  if ((parsed.data.collections ?? []).some((item) => item.status === "Realizada" && !((item.weight ?? 0) > 0 || (item.outcome === "sem_exito" && item.note.trim().length >= 3)))) return Response.json({ error: "Encerre a coleta com peso ou justificativa." }, { status: 400 });
  if(parsed.data.routes?.length&&!can(user,"coletas.rotas"))return denied();
  const records = (parsed.data.collections ?? []).map((item) => migrateCollection(item));
  for (const item of records) {
    const [existing] = await db.select().from(operationCollections).where(eq(operationCollections.id, item.id)).limit(1);
    if (item.status === "Realizada" && !((item.weight ?? 0) > 0 || (item.outcome === "sem_exito" && item.note.trim().length >= 3))) return Response.json({ error: "Encerre a coleta com peso ou justificativa." }, { status: 400 });
    if(!can(user,existing?"coletas.editar":"coletas.criar"))return denied();
    const old=existing?migrateCollection(collection.parse(JSON.parse(existing.payload))):null;
    const w=item.whatsapp;
    if(w!==old?.whatsapp && w!=null) {
      if(typeof w!=="string" || (w.trim()!==""&&!mobile(w))) return Response.json({error:"Informe um WhatsApp válido com DDD."},{status:400});
      item.whatsapp=digits(w);
    }

    if((old?.status==="Realizada")!==(item.status==="Realizada")||item.outcome!==old?.outcome&&Boolean(item.outcome||old?.outcome))return denied();
    if((item.weight??null)!==(old?.weight??null)&&!(old?.status==="Realizada"&&can(user,"pesagens.corrigir")))return denied();
    if(old?.status==="Realizada"&&!can(user,"coletas.historico"))return denied();
    if (item.contractId) {
      const [linked]=await db.select(contractAddressColumns).from(contracts).where(eq(contracts.id,item.contractId)).limit(1);
      if(linked) {
        const {address,review}=contractCollectionAddress(linked);
        item.address=address || old?.address || "";
        item.addressNeedsReview=review;
        delete item.addressFields;
      } else if(old?.contractId===item.contractId) {
        item.address=old.address;
      } else return Response.json({error:"Contrato não encontrado. Selecione um cliente ou use Sem contrato."},{status:400});
    }
    if (existing) {
      const previous = collection.parse(JSON.parse(existing.payload));
      if (previous.status !== item.status || previous.note !== item.note || previous.date !== item.date || previous.route !== item.route) {
        await db.delete(routeClosures).where(eq(routeClosures.id, `${previous.date}:${previous.route}`));
      }
    } else await db.delete(routeClosures).where(eq(routeClosures.id, `${item.date}:${item.route}`));
    await db.insert(operationCollections).values({ id: item.id, payload: JSON.stringify(item), updatedAt: now }).onConflictDoUpdate({ target: operationCollections.id, set: { payload: JSON.stringify(item), updatedAt: now } });
  }
  for (const item of parsed.data.routes ?? []) await db.insert(operationRoutes).values({ id: item.id, payload: JSON.stringify(item), updatedAt: now }).onConflictDoUpdate({ target: operationRoutes.id, set: { payload: JSON.stringify(item), updatedAt: now } });
  return Response.json({ ok: true, collections: records });
}

export async function PATCH(request: Request) {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  const parsed = z.object({ id: z.number().int().positive(), outcome: z.enum(["com_coleta", "sem_exito"]), weight: z.number().positive().nullable(), note: z.string().trim().max(1000).default(""),reason:z.string().trim().max(150).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Informe peso ou justificativa para encerrar." }, { status: 400 });
  if(!can(user,"pesagens.baixar"))return denied();
  if (parsed.data.outcome === "com_coleta" && !parsed.data.weight) return Response.json({ error: "Informe o peso coletado." }, { status: 400 });
  const settings=await readSettings();
  if(parsed.data.outcome==="sem_exito"&&!settings.reasons.includes(parsed.data.reason??""))return Response.json({error:"Selecione um motivo de não coleta cadastrado."},{status:400});
  const finalNote=parsed.data.outcome==="sem_exito"?[parsed.data.reason,parsed.data.note].filter(Boolean).join(" — "):parsed.data.note;
  const db = getDb();
  const [row] = await db.select().from(operationCollections).where(eq(operationCollections.id, parsed.data.id)).limit(1);
  if (!row) return Response.json({ error: "Coleta não encontrada." }, { status: 404 });
  const previous = collection.parse(JSON.parse(row.payload));
  if (migrateCollection(previous).status === "Realizada") return Response.json({ error: "Coleta já encerrada. Atualize o histórico para conferência." }, { status: 409 });
  await db.delete(routeClosures).where(eq(routeClosures.id, `${previous.date}:${previous.route}`));
  const updated = { ...previous, status: "Realizada", outcome: parsed.data.outcome, note: finalNote, reason:parsed.data.reason, weight: parsed.data.outcome === "com_coleta" ? parsed.data.weight : null, closedAt: new Date().toISOString(), closedBy: user.displayName };
  await db.update(operationCollections).set({ payload: JSON.stringify(updated), updatedAt: new Date().toISOString() }).where(eq(operationCollections.id, parsed.data.id));
  return Response.json({ collection: updated });
}

export async function DELETE(request: Request) {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  const parsed = z.object({ kind: z.enum(["collection", "route"]), id: z.number().int().positive() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Registro inválido." }, { status: 400 });
  const db = getDb();
  if(!can(user,parsed.data.kind==="collection"?"coletas.excluir":"coletas.excluir_rota"))return denied();
  if (parsed.data.kind === "collection") {
    const [previous] = await db.select().from(operationCollections).where(eq(operationCollections.id, parsed.data.id)).limit(1);
    if (previous) {
      const item = collection.parse(JSON.parse(previous.payload));
      await db.delete(routeClosures).where(eq(routeClosures.id, `${item.date}:${item.route}`));
    }
    await db.delete(operationCollections).where(eq(operationCollections.id, parsed.data.id));
  }
  else await db.delete(operationRoutes).where(eq(operationRoutes.id, parsed.data.id));
  return Response.json({ ok: true });
}
