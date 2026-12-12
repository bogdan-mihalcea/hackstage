export type OverviewEvent =
    | 'lot_ready'
    | 'version_approved'
    | 'correction_rendered'
    | 'kit_opened'
    | 'fan_clip_ready'
    | 'contest_entry';

type RenderTiming = { avg_ms: number | null; max_ms: number | null };

export type Overview = {
    totals: {
        songs: number;
        lots: number;
        engine_clips: number;
        corrections: number;
        approved_versions: number;
        kits: number;
        kit_opens: number;
        fan_clips: number;
        fan_clips_ready: number;
        fan_clips_saved: number;
        shares: number;
        contest_entries: number;
    };
    funnel: { label: string; count: number }[];
    activity: { at: string; opens: number; clips: number }[];
    sources: {
        opens: { aplicatie: number; browser: number };
        clips: { camera: number; fisier: number };
    };
    ai: {
        lots_by_mode: { codex: number; simulat: number };
        fragments_by_author: { ai: number; artist: number; simulat: number };
        first_clip_seconds: number | null;
        lot_seconds: number | null;
        engine_render: RenderTiming;
        fan_render: RenderTiming;
        clips_by_format: { pov: number; mesaj: number; tranzitie: number };
    };
    tiktok: {
        entries: number;
        views: number | null;
        likes: number | null;
        comments: number | null;
        shares: number | null;
        metrics_at: string;
    } | null;
    posts: TrackedPost[];
    recent: { type: OverviewEvent; at: string; song_title: string }[];
};
import type { TrackedPost } from './postGrowth';
