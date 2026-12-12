import type {
    Artist,
    ArtistCampaign,
    ArtistSong,
} from '@/components/artists/roster';

export type DashboardArtist = Artist & { kits_count: number };

export type DashboardCampaign = ArtistCampaign & {
    song_title: string;
    artist: string;
};

export type DashboardSong = ArtistSong & {
    artist: string;
    artist_id: number | null;
    kit_opens: number;
    fan_clips: number;
};

export type AttentionItem = {
    key: string;
    title: string;
    label: string;
    href: string;
};
