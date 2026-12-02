/* Obsyd data layer.
   Set OBSYD.api to your backend (ex: "https://api.obsyd.online") and the pages read
   GET {api}/api/v1/gpus  -> { gpus:[{label,gpu,min,median,max,providers,offers,provisional}] }
   GET {api}/api/v1/gpu/offers -> { offers:[{gpu,num_gpus,vram_gb,cloud,regions,hourly_usd,our_usdc_per_hour,boot_min,boot_max}], fetched_at }
   Until then, the indicative sample below is shown and labelled as such. */
window.OBSYD = {
  api: "",                       // "" = same site (Vercel /api). Or a full URL to another deployment.
  app: "app.html",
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
  if (location.protocol === "file:") throw new Error("no api");
  const r = await fetch(OBSYD.api.replace(/\/$/, "") + path, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};

/* GPU groups for the home index filter */
OBSYD.groups = {
  train: ["B200", "H200", "H100", "H100 PCIe", "MI300X", "A100 80GB"],
  infer: ["L40S", "RTX 6000 Ada", "A100 40GB", "RTX 5090", "A10", "L4"],
  budget: ["RTX 4090", "T4", "L4", "A10", "RTX 5090"],
};
/* Sample H100 offers for the routing score demo: price $/h, boot min, uptime, regions */
OBSYD.scoreOffers = [
  { cloud: "Salad", p: 1.65, boot: 9, up: 0.86, reg: ["us"] },
  { cloud: "RunPod", p: 1.67, boot: 2, up: 0.97, reg: ["us", "eu"] },
  { cloud: "Hot Aisle", p: 1.69, boot: 4, up: 0.95, reg: ["us"] },
  { cloud: "Nebius", p: 1.87, boot: 3, up: 0.99, reg: ["eu"] },
  { cloud: "Genesis Cloud", p: 1.72, boot: 5, up: 0.96, reg: ["eu"] },
  { cloud: "Lambda", p: 2.19, boot: 3, up: 0.99, reg: ["us"] },
  { cloud: "DataCrunch", p: 1.99, boot: 3, up: 0.98, reg: ["eu"] },
  { cloud: "Vultr", p: 2.30, boot: 2, up: 0.99, reg: ["us", "eu", "ap"] },
  { cloud: "Latitude.sh", p: 1.70, boot: 6, up: 0.93, reg: ["us", "ap"] },
];
/* Sample hosted-model catalog */
OBSYD.models = [
  { name: "flux-schnell", cat: "Image", price: "$0.003", unit: "image", gpu: "L40S", p50: "1.1 s" },
  { name: "flux-dev", cat: "Image", price: "$0.025", unit: "image", gpu: "H100", p50: "4.8 s" },
  { name: "llama-3.3-70b", cat: "Text", price: "$0.59", unit: "1M tokens", gpu: "H100", p50: "38 tok/s" },
  { name: "qwen2.5-coder-32b", cat: "Code", price: "$0.20", unit: "1M tokens", gpu: "A100 80GB", p50: "61 tok/s" },
  { name: "whisper-large-v3", cat: "Audio", price: "$0.006", unit: "minute", gpu: "L4", p50: "0.4× real time" },
  { name: "kokoro-tts", cat: "Voice", price: "$0.0008", unit: "second", gpu: "RTX 4090", p50: "0.2 s" },
  { name: "wan-2.1", cat: "Video", price: "$0.12", unit: "second", gpu: "H200", p50: "41 s / clip" },
  { name: "bge-m3", cat: "Embeddings", price: "$0.01", unit: "1M tokens", gpu: "L4", p50: "4 ms" },
];
