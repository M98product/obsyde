import { body, json, route } from "@/lib/http";
import { firstBuy } from "@/lib/launch";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic"; export const maxDuration = 30;
export const POST = route(async (req: Request) => json(await firstBuy(await getSession(), await body(req))));
