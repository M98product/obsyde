/** Infos d'affichage des associations (le contrat ne stocke que le nom, le site et l'adresse). */
export type CharityMeta = {
  short: string;
  initials: string;
  category: string;
  ein?: string;
  about: string;
  from: string; // dégradé de la bannière
  to: string;
  logo?: string; // photo de profil de l'association
  banner?: string; // illustration de la bannière
};

const META: Record<string, CharityMeta> = {
  "Lung Cancer Foundation of America": {
    short: "LCFA",
    initials: "LC",
    category: "Health",
    ein: "20-8730839",
    about: "Funds transformative research to help lung cancer patients live longer, and helps patients find answers and clinical trials.",
    from: "#5aa9ff",
    to: "#8c7bff",
    logo: "/charities/lcfa.png",
    banner: "/charities/banners/lcfa.svg",
  },
  "La Senda Verde Animal Refuge": {
    short: "Senda Verde",
    initials: "SV",
    category: "Animals",
    ein: "47-2415812",
    about: "A sanctuary for wild animals rescued from illegal trafficking and habitat loss, working to protect the natural world.",
    from: "#3ddc97",
    to: "#f5b95a",
    logo: "/charities/sendaverde.png",
    banner: "/charities/banners/sendaverde.svg",
  },
  "SAVE THE FROGS!": {
    short: "Save The Frogs",
    initials: "SF",
    category: "Wildlife",
    ein: "26-2655709",
    about: "Protects amphibian populations and works toward a world where no frog species is threatened with extinction.",
    from: "#9be15d",
    to: "#00c2a8",
    logo: "/charities/savethefrogs.png",
    banner: "/charities/banners/savethefrogs.svg",
  },
};

const PALETTE: [string, string][] = [
  ["#ff8fb8", "#a78bfa"],
  ["#64b5ff", "#7cf0c0"],
  ["#ffc46b", "#ff8fb8"],
  ["#a78bfa", "#64b5ff"],
];

export function charityMeta(name: string, id = 0): CharityMeta {
  const m = META[name];
  if (m) return m;
  const [from, to] = PALETTE[id % PALETTE.length];
  const words = name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean);
  return {
    short: name,
    initials: (words[0]?.[0] || "?") + (words[1]?.[0] || ""),
    category: "Charity",
    about: "",
    from,
    to,
  };
}
