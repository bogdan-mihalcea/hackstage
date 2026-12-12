import approveJson from "./approve.json";
import campaignsJson from "./campaigns.json";
import correctAcceptedJson from "./correct-accepted.json";
import correctInProgressJson from "./correct-in-progress.json";
import correctRejectedJson from "./correct-rejected.json";
import fanClipCreateJson from "./fan-clip-create.json";
import fanClipConsentJson from "./fan-clip-consent.json";
import fanClipErrorJson from "./fan-clip-error.json";
import fanClipInProgressJson from "./fan-clip-in-progress.json";
import fanClipReadyJson from "./fan-clip-ready.json";
import fanEntryCreatedJson from "./fan-entry-created.json";
import fanEntryMeasuredJson from "./fan-entry-measured.json";
import generateJson from "./generate.json";
import kitOpenJson from "./kit-open.json";
import lotCorrectedV2Json from "./lot-corrected-v2.json";
import lotHalfRenderedJson from "./lot-half-rendered.json";
import pingJson from "./ping.json";
import songsJson from "./songs.json";
import tiktokVideosJson from "./tiktok-videos.json";
import type {
  ApproveResponse,
  CorrectResponse,
  FanClipConsentResponse,
  FanClipCreateResponse,
  FanClipResponse,
  CampaignEntry,
  CampaignListResponse,
  GenerateResponse,
  KitOpenResponse,
  LotResponse,
  PingResponse,
  SongsResponse,
  TikTokVideosResponse,
} from "@/api/types";

export const approveFixture = approveJson as ApproveResponse;
export const campaignsFixture = campaignsJson satisfies CampaignListResponse;
export const correctAcceptedFixture = correctAcceptedJson as CorrectResponse;
export const correctInProgressFixture = correctInProgressJson as CorrectResponse;
export const correctRejectedFixture = correctRejectedJson as CorrectResponse;
export const fanClipConsentFixture =
  fanClipConsentJson as FanClipConsentResponse;
export const fanClipCreateFixture = fanClipCreateJson as FanClipCreateResponse;
export const fanClipErrorFixture = fanClipErrorJson as FanClipResponse;
export const fanClipInProgressFixture =
  fanClipInProgressJson as FanClipResponse;
export const fanClipReadyFixture = fanClipReadyJson as FanClipResponse;
export const fanEntryCreatedFixture = fanEntryCreatedJson as CampaignEntry;
export const fanEntryMeasuredFixture = fanEntryMeasuredJson as CampaignEntry;
export const generateFixture = generateJson as GenerateResponse;
export const kitOpenFixture = kitOpenJson as KitOpenResponse;
export const lotCorrectedV2Fixture = lotCorrectedV2Json as LotResponse;
export const lotHalfRenderedFixture = lotHalfRenderedJson as LotResponse;
export const pingFixture = pingJson as PingResponse;
export const songsFixture = songsJson as SongsResponse;
export const tiktokVideosFixture = tiktokVideosJson satisfies TikTokVideosResponse;
