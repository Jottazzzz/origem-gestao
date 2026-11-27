import {can} from "@/lib/permissions";
import { desc } from 'drizzle-orm';
import { getDb } from '@/db';
import { auditEvents } from '@/db/schema';
import { requireSession } from '@/lib/auth';

export async function GET(request: Request) {
 const user = await requireSession(request);
 if (user instanceof Response) return user;
 if (!can(user,"auditoria.ver")) return Response.json({error:"Sem permissão."},{status:403});
 const rows = await getDb().select().from(auditEvents).orderBy(desc(auditEvents.createdAt));
 return Response.json({ entries: rows.map((row) => ({ id: row.id, action: row.action, detail: row.detail, user: row.actor, at: row.createdAt, category: row.category })) });
}
