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

export type FestivalSong = {
  id: string;
  title: string;
  artist: string;
  stage: Stage;
  day: FestivalDay;
  cover: 0 | 1 | 2 | 3 | 4;
};

export const festivalSongs: readonly FestivalSong[] = [
  { id: "sare", title: "Sare pe buze", artist: "Valul 9", stage: "mare", day: 1, cover: 0 },
  { id: "neon", title: "Neon", artist: "Căpitan Neon", stage: "mare", day: 0, cover: 1 },
  { id: "zero", title: "Kilometrul zero", artist: "Kilometrul Zero", stage: "mare", day: 2, cover: 2 },
  { id: "luna", title: "Lună de iulie", artist: "Lună de Iulie", stage: "val", day: 3, cover: 3 },
  { id: "nisip", title: "Nisip în buzunare", artist: "Nisip Fin", stage: "nisip", day: 3, cover: 4 },
];

export const stands = [
  { name: "Gogoși de plajă", shape: "rings" },
  { name: "Limonadă rece", shape: "bars" },
] as const;

export type FestivalAnnouncement = {
  id: string;
  date: string;
  emoji: string;
  headline: string;
  summary: string;
  art?: { kind: "artist"; initials: string } | { kind: "bus" | "community" };
};

export const festivalAnnouncements: readonly FestivalAnnouncement[] = [
  {
    id: "artist",
    date: "11 dec. 2026",
    emoji: "🎤",
    headline: "Căpitan Neon închide Scena Mare",
    summary: "Seara se încheie pe Scena Mare cu ritmuri de club și refrene de cântat împreună.",
    art: { kind: "artist", initials: "CN" },
  },
  {
    id: "community",
    date: "10 dec. 2026",
    emoji: "🎛️",
    headline: "Comunitatea alege ultimul bis",
    summary: "Spune-ne ce ritm vrei să auzi la finalul serii pe Scena Val.",
    art: { kind: "community" },
  },
  {
    id: "refund",
    date: "8 dec. 2026",
    emoji: "💸",
    headline: "Politica de retur",
    summary: "Aici vor apărea informațiile despre retur și pașii pentru a trimite o cerere.",
  },
  {
    id: "bus",
    date: "6 dec. 2026",
    emoji: "🚌",
    headline: "Autobuze spre festival",
    summary: "Pregătim o hartă cu punctele de plecare și traseele spre intrarea în festival.",
    art: { kind: "bus" },
  },
];

export const extraFestivalAnnouncement: FestivalAnnouncement = {
  id: "access",
  date: "5 dec. 2026",
  emoji: "📍",
  headline: "Ghid pentru prima vizită",
  summary: "Pregătim un ghid cu reperele de la intrare și locurile unde poți cere ajutor.",
};

const detailsPending = "Detaliile apar aici înainte de festival.";

export const festivalFaq = [
  {
    question: "Cum intru în concurs?",
    answer: "Deschide o campanie din Anunțuri sau din Descoperă, filmează un obiect care îți amintește de piesă și postează clipul pe TikTok cu hashtagul campaniei. Apoi înscrie postarea din ecranul Concurs.",
  },
  { question: "Unde găsesc programul scenelor?", answer: detailsPending },
  { question: "Cum ajung la intrarea în festival?", answer: detailsPending },
  { question: "Ce pot aduce cu mine?", answer: detailsPending },
  { question: "Unde pot cere ajutor la festival?", answer: detailsPending },
  { question: "Cum trimit o cerere de retur?", answer: detailsPending },
] as const;

export const festivalSetTimes: Record<string, string> = {
  "Căpitan Neon": "23:00",
  "Sora Soarelui": "20:30",
  "DJ Pescăruș": "19:30",
  "Valul 9": "22:15",
  "Frații Briză": "21:45",
  "Kilometrul Zero": "23:00",
  "Nisip Fin": "20:45",
  "Lună de Iulie": "22:30",
};
