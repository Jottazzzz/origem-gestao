import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import { contracts, auditEvents } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { canDeleteContract } from '@/lib/permissions';
import { apiError } from '@/lib/contract-server';

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
 try {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  if (!canDeleteContract(user)) return Response.json({ error: 'Sem a permissão clientes.excluir_permanente.' }, { status: 403 });
  const { id } = await context.params;
  const parsed = z.object({ confirmed: z.literal(true), contractId: z.literal(id) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Confirme explicitamente a exclusão permanente deste contrato.' }, { status: 400 });
  const db = getDb();
  const [existing] = await db.select({ status: contracts.status }).from(contracts).where(eq(contracts.id, id)).limit(1);
  if (!existing) return Response.json({ error: 'Contrato não encontrado.' }, { status: 404 });
  if (existing.status !== 'archived') return Response.json({ error: 'Somente contratos arquivados podem ser apagados permanentemente.' }, { status: 409 });
  const condition = and(eq(contracts.id, id), eq(contracts.status, 'archived'));
  // O snapshot e a remoção ocorrem no mesmo batch transacional D1.
  const [, deleted] = await db.batch([
   db.insert(auditEvents).select(db.select({
    id: sql<string>`${crypto.randomUUID()}`.as("id"), action: sql<string>`'Contrato excluído permanentemente'`.as("action"),
    detail: sql<string>`${contracts.title} || ' — Cliente: ' || ${contracts.legalName} || ' — ID: ' || ${contracts.id}`.as("detail"),
    category: sql<string>`'Contratos'`.as("category"), actor: sql<string>`${user.displayName}`.as("actor"), actorId: sql<string>`${user.id}`.as("actorId"), contractId: contracts.id, createdAt: sql<string>`${new Date().toISOString()}`.as("createdAt"),
   }).from(contracts).where(condition)),
   db.delete(contracts).where(condition).returning({ id: contracts.id }),
  ]);
  if (!deleted.length) return Response.json({ error: 'O contrato foi alterado. Atualize a listagem.' }, { status: 409 });
  return Response.json({ ok: true });
 } catch (error) { return Response.json({ error: apiError(error) }, { status: 500 }); }
}
