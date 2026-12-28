import { originOf } from "@/lib/env";
import { body, json, route } from "@/lib/http";
import { storeMeta } from "@/lib/launch";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
export const POST = route(async (req: Request) => json(await storeMeta(await getSession(), originOf(req), await body(req))));
