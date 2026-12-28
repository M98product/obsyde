import { json, route } from "@/lib/http";
import { devViews } from "@/lib/views";
export const dynamic = "force-dynamic";
export const GET = route(async () => json(await devViews()));
