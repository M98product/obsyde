import { Said, json, route } from "@/lib/http";
import { devBySlug } from "@/lib/registry";
import { devViews } from "@/lib/views";
export const dynamic = "force-dynamic";
export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params, d = await devBySlug(decodeURIComponent(id)); if (!d) throw new Said("No dev by this name here.", 404);
  const all = await devViews(), dev = all.devs.find((v) => v.wallet === d.wallet) ?? { id: d.x?.handle ?? d.wallet, wallet: d.wallet, x: d.x, t: d.t, coin: null, projects: [], total: 0, bonded: 0, top: null, paired: 0 };
  return json({ dev, sol: all.sol, live: all.live, rank: all.devs.findIndex((v) => v.wallet === d.wallet) + 1 });
});
