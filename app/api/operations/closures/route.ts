import {can} from "@/lib/permissions";
import { migrateCollection } from "@/lib/collection-flow";
import { z } from "zod";
import { getDb } from "@/db";
import { operationCollections, routeClosures } from "@/db/schema";
import { requireSession } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await requireSession(request);
  if (user instanceof Response) return user;
  if(!can(user,"coletas.fechar_rota"))return Response.json({error:"Sem permissão."},{status:403});
  const parsed = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), route: z.string().min(1).max(120), note: z.string().trim().min(3).max(1000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Informe a rota, a data e a observação de fechamento." }, { status: 400 });
  const db = getDb();
  const rows = await db.select().from(operationCollections);
  const stops = rows.map((row) => migrateCollection(JSON.parse(row.payload)))
    .filter((item) => item.date === parsed.data.date && item.route === parsed.data.route);
  if (!stops.length) return Response.json({ error: "Esta rota não possui coletas no dia selecionado." }, { status: 400 });
  if (stops.some((item) => item.status !== "Realizada")) {
    return Response.json({ error: "Registre o resultado e a observação de cada parada antes de fechar a rota." }, { status: 400 });
  }
  const closure = { id: `${parsed.data.date}:${parsed.data.route}`, routeName: parsed.data.route, collectionDate: parsed.data.date, note: parsed.data.note, closedBy: user.displayName, closedAt: new Date().toISOString() };
  await db.insert(routeClosures).values(closure).onConflictDoUpdate({ target: routeClosures.id, set: closure });
  return Response.json({ closure });
}
