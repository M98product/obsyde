import { body, json, route } from "@/lib/http";
import { send } from "@/lib/launch";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
export const POST = route(async (req: Request) => json(await send(await getSession(), await body(req))));
