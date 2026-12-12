export const stages = {
  mare: { name: "Scena Mare", shape: "bars" },
  val: { name: "Scena Val", shape: "rings" },
  nisip: { name: "Scena Nisip", shape: "square" },
} as const;

export type Stage = keyof typeof stages;

export const festival = {
  fallbackName: "Festival demo",
  tagline: "Hip-hop la malul mării",
  location: "Litoralul demo",
  startsAt: "2027-07-09T00:00:00+03:00",
  dates: "9–12 iulie 2027",
  days: ["9 iulie", "10 iulie", "11 iulie", "12 iulie"],
  ticker: "CAMPANII CU PREMII  ▼  FĂ-ȚI CLIPUL  ▼  CÂȘTIGĂ ABONAMENTE",
} as const;

export type FestivalDay = 0 | 1 | 2 | 3;

type Artist = { name: string; stage: Stage; day: FestivalDay };

export const artists: readonly Artist[] = [
  { name: "Căpitan Neon", stage: "mare", day: 0 },
  { name: "Sora Soarelui", stage: "val", day: 0 },
  { name: "DJ Pescăruș", stage: "nisip", day: 1 },
  { name: "Valul 9", stage: "mare", day: 1 },
  { name: "Frații Briză", stage: "val", day: 2 },
  { name: "Kilometrul Zero", stage: "mare", day: 2 },
  { name: "Nisip Fin", stage: "nisip", day: 3 },
  { name: "Lună de Iulie", stage: "val", day: 3 },
];

export const stands = [
  { name: "Gogoși de plajă", shape: "rings" },
  { name: "Limonadă rece", shape: "bars" },
] as const;
