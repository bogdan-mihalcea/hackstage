export type TimedRange = { start: number; end: number };
export type InsightLyric = TimedRange & {
    section: string | null;
    text: string;
};
export type InsightFragment = TimedRange & {
    position: number;
    kind: string;
    author: string;
    reason: string;
    formats: string[];
};

export type InsightRender = {
    label: string;
    format: string;
    number: number;
    render_ms: number | null;
    approved: boolean;
};

export type InsightKit = {
    opens: number;
    uploads: number;
    ready: number;
    saved: number;
    qr_opens: number;
    browser_opens: number;
    shares: number;
    clip_sources: { camera: number; fisier: number };
    avg_render_ms: number | null;
    contest_entries: number;
    posts: TrackedPost[];
    tiktok: {
        views: number | null;
        likes: number | null;
        comments: number | null;
        shares: number | null;
        metrics_at: string;
    } | null;
};

export type SongInsightsData = {
    map: {
        duration: number;
        lines: InsightLyric[];
        fragments: InsightFragment[];
    };
    facts: {
        line_count: number;
        word_count: number;
        chorus_line_count: number;
        lyrics_source: string | null;
        footage_count: number;
        video_count: number;
        image_count: number;
        lot_number: number | null;
        ai_mode: string | null;
        first_clip_seconds: number | null;
        lot_seconds: number | null;
        clips: number;
        corrections: number;
        approved_versions: number;
    };
    renders: InsightRender[];
    kit: InsightKit | null;
};
import type { TrackedPost } from './postGrowth';
