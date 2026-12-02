/* Obsyd data layer.
   Set OBSYD.api to your backend (ex: "https://api.obsyd.online") and the pages read
   GET {api}/api/v1/gpus  -> { gpus:[{label,gpu,min,median,max,providers,offers,provisional}] }
   GET {api}/api/v1/gpu/offers -> { offers:[{gpu,num_gpus,vram_gb,cloud,regions,hourly_usd,our_usdc_per_hour,boot_min,boot_max}], fetched_at }
   Until then, the indicative sample below is shown and labelled as such. */
window.OBSYD = {
  api: "",                       // ex: "https://api.obsyd.online"
  app: "#",                      // ex: "https://app.obsyd.online"
  docs: "#",                     // ex: "https://docs.obsyd.online"
  x: "https://x.com/",           // your X account
  ca: "",                        // $OBSYD contract address once live
  trade: "https://montramarkets.xyz/",
  margin: 0.10,                  // Obsyd margin on top of the cloud price
  clouds: [
    "AWS","Google Cloud","Azure","Oracle Cloud","IBM Cloud","Alibaba Cloud","CoreWeave","Lambda",
    "Crusoe","Nebius","Together AI","RunPod","Vast.ai","Paperspace","Vultr","DigitalOcean",
    "Akamai","OVHcloud","Scaleway","Genesis Cloud","Hyperstack","FluidStack","TensorDock","Jarvislabs",
    "Latitude.sh","Massed Compute","DataCrunch","Cudo Compute","Voltage Park","Denvr","Sesterce","Seeweb",
    "Exoscale","Civo","Koyeb","Modal","Salad","Shadeform","Thunder Compute","Prime Intellect",
    "Novita AI","Hot Aisle","Lightning AI","Brev","Hetzner","Verda"
  ],
  regions: ["us-east","us-west","us-central","eu-west","eu-north","eu-central","ap-south","ap-northeast","ca-central","uk-south"],
  /* Indicative weekly ranges, USD per GPU hour, on-demand. Sample data, not a live feed. */
  gpus: [
    {label:"B200",gpu:"NVIDIA B200 192GB",vram:192,min:3.79,median:5.99,max:11.20,providers:18,offers:140},
    {label:"H200",gpu:"NVIDIA H200 141GB",vram:141,min:2.29,median:3.89,max:10.60,providers:24,offers:212},
    {label:"H100",gpu:"NVIDIA H100 SXM 80GB",vram:80,min:1.65,median:2.69,max:11.06,providers:41,offers:612},
    {label:"H100 PCIe",gpu:"NVIDIA H100 PCIe 80GB",vram:80,min:1.49,median:2.39,max:7.20,providers:33,offers:341},
    {label:"MI300X",gpu:"AMD Instinct MI300X 192GB",vram:192,min:1.99,median:3.19,max:6.00,providers:9,offers:58},
    {label:"A100 80GB",gpu:"NVIDIA A100 SXM 80GB",vram:80,min:0.79,median:1.49,max:5.12,providers:38,offers:520},
    {label:"A100 40GB",gpu:"NVIDIA A100 40GB",vram:40,min:0.59,median:1.19,max:4.10,providers:26,offers:263},
    {label:"L40S",gpu:"NVIDIA L40S 48GB",vram:48,min:0.69,median:1.09,max:2.89,providers:30,offers:291},
    {label:"RTX 6000 Ada",gpu:"NVIDIA RTX 6000 Ada 48GB",vram:48,min:0.69,median:0.99,max:1.89,providers:20,offers:176},
    {label:"RTX 5090",gpu:"NVIDIA GeForce RTX 5090 32GB",vram:32,min:0.49,median:0.69,max:1.19,providers:12,offers:94},
    {label:"RTX 4090",gpu:"NVIDIA GeForce RTX 4090 24GB",vram:24,min:0.29,median:0.44,max:0.89,providers:19,offers:388},
    {label:"A10",gpu:"NVIDIA A10 24GB",vram:24,min:0.39,median:0.75,max:1.29,providers:17,offers:122},
    {label:"L4",gpu:"NVIDIA L4 24GB",vram:24,min:0.29,median:0.59,max:1.10,providers:22,offers:205},
    {label:"T4",gpu:"NVIDIA T4 16GB",vram:16,min:0.12,median:0.35,max:0.95,providers:25,offers:240}
  ]
};

/* Deterministic sample offers built from the ranges above (same numbers on every visit). */
OBSYD.sampleOffers = function () {
  let s = 46021;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [];
  OBSYD.gpus.forEach((g) => {
    const n = Math.min(OBSYD.clouds.length, Math.max(4, Math.round(g.providers)));
    const pool = OBSYD.clouds.slice().sort(() => rnd() - 0.5).slice(0, n);
    pool.forEach((cloud) => {
      const t = Math.pow(rnd(), 1.8);
      const hourly = +(g.min + (g.max - g.min) * t).toFixed(2);
      const num = [1, 1, 1, 2, 4, 8][Math.floor(rnd() * 6)];
      const regs = OBSYD.regions.slice().sort(() => rnd() - 0.5).slice(0, 1 + Math.floor(rnd() * 3));
      const bmin = 1 + Math.floor(rnd() * 4);
      out.push({ gpu: g.label, num_gpus: num, vram_gb: g.vram, cloud, regions: regs, hourly_usd: hourly,
        our_usdc_per_hour: +(hourly * (1 + OBSYD.margin)).toFixed(3), boot_min: bmin, boot_max: bmin + 1 + Math.floor(rnd() * 6) });
    });
  });
  return out;
};

OBSYD.get = async function (path) {
  if (!OBSYD.api) throw new Error("no api");
  const r = await fetch(OBSYD.api.replace(/\/$/, "") + path, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
