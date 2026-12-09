import {readContractForm, removeContractFile, storeContractFile} from "@/lib/contract-file-server";
import {readSettings} from '@/lib/settings-server';
import {contractPayment} from '@/lib/configured-contract';
import {can} from "@/lib/permissions";
import { and, asc, eq, sql, getTableColumns } from "drizzle-orm";

import { getDb } from "@/db";
import { contractEvents, contracts, contractFiles } from "@/db/schema";
import { apiError, inputToValues, toContract } from "@/lib/contract-server";
import { contractInputSchema } from "@/lib/contracts";
import { requireSession } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (user instanceof Response) return user;
    if (!can(user,"contratos.ver")) return Response.json({error:"Sem permissão."},{status:403});
    const db = getDb();
    const rows = await db.select({...getTableColumns(contracts), signed: sql<boolean>`exists(select 1 from ${contractFiles} where ${contractFiles.contractId} = ${contracts.id} and ${contractFiles.kind} = 'signed')`}).from(contracts).orderBy(asc(contracts.endDate), asc(contracts.legalName));
    return Response.json({ contracts: rows.map(row=>({...toContract(row),signed:Boolean(row.signed)})) });
  } catch (error) {
    return Response.json({ error: apiError(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (user instanceof Response) return user;
    if (!can(user,"contratos.criar")) return Response.json({error:"Sem permissão."},{status:403});
    const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data");
    const form = multipart ? await readContractForm(request) : null;
    const attachment = form?.get("file");
    if (multipart && !(attachment instanceof File)) return Response.json({error:"Envie um PDF ou DOCX válido de até 10 MB."},{status:400});
    let raw: unknown;
    try { raw = multipart ? JSON.parse(String(form?.get("contract") ?? "null")) : await request.json(); } catch { raw = null; }
    const parsed = contractInputSchema.safeParse(raw);
    if (!parsed.success) {
      return Response.json({ error: "Revise os campos informados.", fields: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const db = getDb();
    const document = parsed.data.document.replace(/\D/g, "");
    const duplicate = await db.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.document, document), eq(contracts.status, "active"))).limit(1);
    if (duplicate.length) return Response.json({ error: "Já existe um contrato ativo para este CPF/CNPJ." }, { status: 409 });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const values = inputToValues(parsed.data, id, now);
    values.paymentTerms=contractPayment((await readSettings()).contractor);
    const original = attachment instanceof File ? await storeContractFile(attachment,id,"original") : null;
    if (attachment && !original) return Response.json({error:"Envie um PDF ou DOCX válido de até 10 MB."},{status:400});
    try {
    await db.batch([
      db.insert(contracts).values(values),
      ...(original ? [db.insert(contractFiles).values(original)] : []),
      db.insert(contractEvents).values({
        id: crypto.randomUUID(), contractId: id, type: "created",
        description: parsed.data.status === "active" ? "Contrato criado e ativado" : "Contrato salvo como rascunho",
        actor: user.displayName, createdAt: now,
      }),
    ]);
    } catch (error) { if (original) await removeContractFile(original.id).catch(()=>{}); throw error; }
    const [created] = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
    return Response.json({ contract: toContract(created) }, { status: 201 });
  } catch (error) {
    return Response.json({ error: apiError(error) }, { status: 500 });
  }
}
