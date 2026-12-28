import { body, json, route } from "@/lib/http";
import { prepare } from "@/lib/launch";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
export const POST = route(async (req: Request) => json(await prepare(await getSession(), await body(req))));
