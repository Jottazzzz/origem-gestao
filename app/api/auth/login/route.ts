import { z } from "zod";
import { rejectForeignWrite } from "@/lib/auth";
import { eq } from "drizzle-orm";


import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, getUserPermissions, publicUser, verifyPassword, type SessionUser } from "@/lib/auth";

export async function POST(request: Request) {
 const blocked=rejectForeignWrite(request); if(blocked)return blocked;
  const parsed = z.object({username:z.string().trim().regex(/^[a-z]+$/).max(100),password:z.string().min(1).max(256)}).safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return Response.json({error:"Informe usuário e senha válidos."},{status:400});
  const {username,password}=parsed.data;
  if (!username || !password) return Response.json({ error: "Informe o usuário e a senha." }, { status: 400 });

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);

  if (!user || !user.active || !(await verifyPassword(password, user.passwordSalt, user.passwordHash))) {
    return Response.json({ error: "Usuário ou senha inválidos." }, { status: 401 });
  }

  const session = await createSession(user.id);
  const responseUser: SessionUser = {
    id: user.id, username: user.username, displayName: user.displayName,
    role: user.role, mustChangePassword: user.mustChangePassword, permissions: await getUserPermissions(user.id),
  };
  return Response.json({ user: publicUser(responseUser) }, { headers: { "Set-Cookie": session.cookie } });
}
