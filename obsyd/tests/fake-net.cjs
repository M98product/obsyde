// Loaded into the site's server while it is tried against the pretend chain (see mock-chain.cjs):
// what the site would ask pump.fun and the price sources goes to the pretend ones instead.
const real = globalThis.fetch, base = `http://127.0.0.1:${process.env.MOCK_PORT || 8899}`;
globalThis.fetch = (url, init) => {
  const u = String(url?.url ?? url);
  if (u.startsWith("https://pump.fun/api/ipfs")) return real(base + "/ipfs", init);
  if (/coingecko\.com/.test(u)) return real(base + "/price");
  if (/jup\.ag|coinbase\.com/.test(u)) return Promise.reject(new Error("offline"));
  return real(url, init);
};
