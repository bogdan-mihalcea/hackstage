import type { SongStatus, StudioBatch } from '@/components/studio/song';

export type Artist = {
    id: number;
    name: string;
    genre: string | null;
    note: string | null;
    songs_count: number;
    songs_with_ready_lot: number;
    engine_clips: number;
    approved_versions: number;
    kit_opens: number;
    fan_clips: number;
    contest_entries: number;
    campaigns_count: number;
    active_campaigns: number;
    measured_views: number | null;
    metrics_at: string | null;
    latest_activity_at: string | null;
};

export type ArtistSong = {
    id: number;
    title: string;
    status: SongStatus;
    duration: number;
    batch: StudioBatch | null;
    has_kit: boolean;
    cover_url: string | null;
    created_at: string;
};

export type ArtistCampaign = {
    id: number;
    title: string;
    partner_name: string;
    reward: string;
    status: string;
    is_active: boolean;
    ends_at: string | null;
    entries_count: number;
    measured_views: number | null;
    metrics_at: string | null;
};

export type ArtistInput = { name: string; genre: string; note: string };
