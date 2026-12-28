import { json, route } from "@/lib/http";
import { solPrice } from "@/lib/solana";
export const dynamic = "force-dynamic";
export const GET = route(async () => json({ price: await solPrice() }));
