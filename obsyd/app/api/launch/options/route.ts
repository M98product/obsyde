import { json, route } from "@/lib/http";
import { FEE_CHOICE, options } from "@/lib/launch";
export const dynamic = "force-dynamic";
export const GET = route(async () => json({ ...(await options()), feeChoice: FEE_CHOICE }));
