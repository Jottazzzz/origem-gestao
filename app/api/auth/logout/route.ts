import { rejectForeignWrite } from "@/lib/auth";
import { clearSessionCookie, deleteSession } from "@/lib/auth";

export async function POST(request: Request) {
 const blocked=rejectForeignWrite(request); if(blocked)return blocked;
  await deleteSession(request);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie() } });
}
