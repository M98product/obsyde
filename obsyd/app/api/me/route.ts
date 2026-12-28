import { json, route } from "@/lib/http";
import { meOf } from "@/lib/me";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";
export const GET = route(async () => json(await meOf(await getSession())));
