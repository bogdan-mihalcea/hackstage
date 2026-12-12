export type SongStatus =
  | "nou"
  | "pregatire"
  | "versuri"
  | "analiza"
  | "gata"
  | "eroare";

export type VariantStatus = "propus" | "aprobat" | "exclus";
export type RenderStatus = "in_coada" | "randare" | "gata" | "eroare";
export type FanClipStatus = "in_coada" | "randare" | "gata" | "eroare";
export type RequestStatus = "in_lucru" | "gata";
export type FragmentKind = "vers" | "refren";
export type VariantFormat = "pov" | "mesaj" | "tranzitie";
export type AiMode = "claude" | "simulat";
export type ChangeMode = "claude" | "simulat";
export type VersionAuthor = "ai" | "artist";
export type ShotAuthor = "ai" | "artist";
export type FanClipSource = "camera" | "fisier";
export type KitEntry = "qr" | "buton" | "link";

export interface ApiError {
  message: string;
}

export interface PingResponse {
  ok: true;
  name: string;
  time: string;
}

export interface SongSummary {
  id: number;
  title: string;
  artist: string;
  status: SongStatus;
  duration: number;
  is_demo: boolean;
  is_stage: boolean;
  batch_id: number | null;
}

export interface SongsResponse {
  songs: SongSummary[];
}

export interface LyricLine {
  id: string;
  start: number;
  end: number;
  text: string;
  section?: string;
  words?: [string, number][];
  fixed_from?: string;
}

export interface Shot {
  id: string;
  footage_id: number;
  label: string;
  in: number;
  start: number;
  duration: number;
  chosen_by: ShotAuthor;
}

export interface PlanText {
  id: string;
  role: string;
  text: string;
  line_id?: string;
  start: number;
  end: number;
  position: string;
  chosen_by: ShotAuthor;
  words?: [string, number][];
}

export interface Plan {
  format: VariantFormat;
  fragment: {
    start: number;
    end: number;
  };
  duration: number;
  accent: string | null;
  ai_label: string;
  shots: Shot[];
  texts: PlanText[];
  lyrics: LyricLine[];
}

export interface Changes {
  author: VersionAuthor;
  mode: ChangeMode;
  summary: string;
  changed: string[];
  kept: string[];
  rejected: string[];
}

export interface ExportChecks {
  passed: number;
  total: number;
}

interface VersionDetails {
  id: number;
  number: number;
  parent_id: number | null;
  author: VersionAuthor;
  render_ms: number | null;
  video_url: string | null;
  poster_url: string | null;
  checks: ExportChecks | null;
  changes: Changes | null;
  plan: Plan;
  suggestions: string[];
}

export type Version = VersionDetails &
  (
    | { render_status: "eroare"; message: string }
    | {
        render_status: "in_coada" | "randare" | "gata";
        message: null;
      }
  );

export interface Kit {
  token: string;
  url: string;
}

export interface Fragment {
  id: number;
  position: number;
  kind: FragmentKind;
  start: number;
  end: number;
  reason: string;
  fan_prompt: string;
}

export interface Variant {
  id: number;
  fragment_id: number;
  format: VariantFormat;
  status: VariantStatus;
  approved_version_id: number | null;
  corrections_count: number;
  correction_seconds: number | null;
  kit: Kit | null;
  versions: Version[];
}

export interface LotResponse {
  song: {
    id: number;
    title: string;
    artist: string;
    status: SongStatus;
  };
  batch: {
    batch_id: number;
    number: number;
    ai_mode: AiMode;
    started_at: string;
    first_clip_ready_at: string | null;
    ready_at: string | null;
  };
  fragments: Fragment[];
  variants: Variant[];
}

export interface GenerateRequest {
  request_id: string;
}

export interface GenerateResponse {
  status: RequestStatus;
  request_id: string;
  batch_id: number | null;
}

export interface CorrectRequest {
  instruction: string;
  base_version_id: number;
  request_id: string;
}

export type CorrectResponse =
  | {
      status: "in_lucru";
      request_id: string;
      version_id: null;
    }
  | {
      status: "gata";
      request_id: string;
      version_id: number;
    }
  | {
      status: "gata";
      request_id: string;
      version_id: null;
      rejected: {
        mode: ChangeMode;
        summary: string;
        reasons: string[];
      };
    };

export interface ApproveRequest {
  version_id: number;
}

export interface ApproveResponse {
  variant_id: number;
  approved_version_id: number;
  kit: Kit;
}

export interface KitOpenRequest {
  entry: KitEntry;
}

export interface Campaign {
  id: number;
  partner_name: string;
  title: string;
  reward: string;
  rules: string;
  hashtag: string;
  // The server allows a campaign without an end date.
  ends_at: string | null;
  entry_open: boolean;
}

export interface CampaignListItem extends Omit<Campaign, "rules" | "hashtag"> {
  hashtag: string | null;
  kit: {
    token: string;
    title: string;
    artist: string;
    poster_url: string | null;
  };
}

export interface CampaignListResponse {
  campaigns: CampaignListItem[];
}

export type CampaignEntryStatus = "trimisa" | "verificata" | "respinsa" | "castigatoare";

export interface CampaignEntryMetrics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  measured_at: string;
}

export interface CampaignEntry {
  code: string;
  status: CampaignEntryStatus;
  post_url: string;
  post: {
    author: string | null;
    title: string | null;
    thumbnail_url: string | null;
  };
  metrics: CampaignEntryMetrics | null;
  tiktok_connected: boolean;
}

export type CampaignEntryRequest = { video_id: string } | { post_url: string };

export interface FanClipTikTokAccount {
  display_name: string;
}

export interface TikTokConnectResponse {
  url: string | null;
}

export interface TikTokVideo {
  id: string;
  title: string | null;
  cover_image_url: string | null;
  share_url: string | null;
  created_at?: string | number | null;
  duration?: number | null;
  views?: number | null;
  likes?: number | null;
  suggested: boolean;
}

export interface TikTokVideosResponse {
  videos: TikTokVideo[];
}

export interface KitOpenResponse {
  version_id: number;
  title: string;
  artist: string;
  fan_prompt: string;
  duration: number;
  limits: {
    min_seconds: number;
    max_seconds: number;
  };
  audio_url: string;
  lyrics: LyricLine[];
  clip: {
    video_url: string;
    poster_url: string;
  };
  layout: {
    center_y: number;
    max_width: number;
    font_size: number;
  };
  ai_label: string;
  campaign?: Campaign | null;
}

export interface FanClipVideoFile {
  uri: string;
  name: string;
  type: string;
}

export interface FanClipCreateRequest {
  video: FanClipVideoFile;
  duration_ms: number;
  audio_offset_ms: number;
  source: FanClipSource;
  request_id: string;
}

export interface FanClipCreateResponse {
  status: RequestStatus;
  request_id: string;
  fan_clip_id: number | null;
}

interface FanClipResponseDetails {
  id: number;
  warning: string | null;
  video_url: string | null;
  poster_url: string | null;
  render_ms: number | null;
  display_consent: boolean;
  tiktok?: FanClipTikTokAccount | null;
  entry?: CampaignEntry | null;
}

export type FanClipResponse = FanClipResponseDetails &
  (
    | { status: "eroare"; message: string }
    | {
        status: "in_coada" | "randare" | "gata";
        message: null;
      }
  );

export interface FanClipConsentRequest {
  consent: boolean;
}

export interface FanClipConsentResponse {
  id: number;
  display_consent: boolean;
}
