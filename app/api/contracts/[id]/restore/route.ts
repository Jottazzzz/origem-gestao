import {can} from "@/lib/permissions";
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { contracts, contractEvents } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { restoredStatus } from '@/lib/permissions';
import { apiError, toContract } from '@/lib/contract-server';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
 try {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  if (!can(user,"contratos.restaurar")) return Response.json({error:"Sem permissão."},{status:403});
  const { id } = await context.params;
  const db = getDb();
  const [existing] = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
  if (!existing) return Response.json({ error: 'Contrato não encontrado.' }, { status: 404 });
  if (existing.status !== 'archived') return Response.json({ error: 'O contrato não está arquivado.' }, { status: 409 });
  const now = new Date().toISOString();
  const status = restoredStatus(existing.preArchiveStatus);
  const condition = and(eq(contracts.id, id), eq(contracts.status, 'archived'));
  const [, rows] = await db.batch([
   db.insert(contractEvents).select(db.select({ id: sql<string>`${crypto.randomUUID()}`.as("id"), contractId: contracts.id, type: sql<string>`'restored'`.as("type"), description: sql<string>`${`Contrato desarquivado — situação restaurada: ${status}`}`.as("description"), actor: sql<string>`${user.displayName}`.as("actor"), createdAt: sql<string>`${now}`.as("createdAt") }).from(contracts).where(condition)),
   db.update(contracts).set({ status, archivedAt: null, preArchiveStatus: null, updatedAt: now }).where(condition).returning(),
  ]);
  if (!rows.length) return Response.json({ error: 'O contrato foi alterado. Atualize a listagem.' }, { status: 409 });
  return Response.json({ contract: toContract(rows[0]) });
 } catch (error) { return Response.json({ error: apiError(error) }, { status: 500 }); }
}
