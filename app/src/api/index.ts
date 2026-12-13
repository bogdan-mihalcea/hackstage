import {
  approveFixture,
  campaignsFixture,
  correctAcceptedFixture,
  correctRejectedFixture,
  fanClipConsentFixture,
  fanClipCreateFixture,
  fanClipInProgressFixture,
  fanClipReadyFixture,
  fanEntryCreatedFixture,
  fanEntryMeasuredFixture,
  generateFixture,
  kitOpenFixture,
  lotCorrectedV2Fixture,
  lotHalfRenderedFixture,
  pingFixture,
  songsFixture,
  tiktokVideosFixture,
} from "@/fixtures";
import type {
  ApproveResponse,
  CampaignEntry,
  CampaignEntryRequest,
  CampaignListItem,
  CampaignListResponse,
  CorrectRequest,
  CorrectResponse,
  FanClipCreateRequest,
  FanClipCreateResponse,
  FanClipConsentResponse,
  FanClipResponse,
  FanClipTikTokAccount,
  GenerateResponse,
  KitEntry,
  KitOpenResponse,
  LotResponse,
  PingResponse,
  SongsResponse,
  TikTokConnectResponse,
  TikTokVideosResponse,
} from "@/api/types";
import { ApiRequestError, request, uploadFanClipFile } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { getSource } from "@/api/source";
import type { DemoAccess } from "@/api/access";

const fixtureDelayMs = 300;
let lotCalls = 0;
let fanClipCalls = 0;
function newFixtureFan() {
  return {
    tiktok: null as FanClipTikTokAccount | null,
    entry: null as CampaignEntry | null,
    display_consent: false,
  };
}

let fixtureFan = newFixtureFan();

export function clearFixtureFan(): void {
  fanClipCalls = 0;
  fixtureFan = newFixtureFan();
}

async function fixture<T>(value: T): Promise<T> {
  await new Promise<void>((resolve) => setTimeout(resolve, fixtureDelayMs));
  return value;
}

function delay(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Trimiterea s-a oprit. Încearcă din nou."));
      return;
    }
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, milliseconds);
    const cancel = () => {
      clearTimeout(timeout);
      reject(new Error("Trimiterea s-a oprit. Încearcă din nou."));
    };
    signal?.addEventListener("abort", cancel, { once: true });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function readCampaign(value: unknown): CampaignListItem | null {
  if (!isRecord(value) || !isRecord(value.kit)) return null;

  const { id, partner_name, title, reward, hashtag, ends_at, entry_open, kit } = value;
  const { token, title: songTitle, artist, poster_url } = kit;

  if (
    typeof id !== "number" || !Number.isSafeInteger(id) ||
    !isNonBlank(partner_name) || !isNonBlank(title) || !isNonBlank(reward) ||
    (hashtag != null && typeof hashtag !== "string") ||
    (ends_at != null && (typeof ends_at !== "string" || !Number.isFinite(Date.parse(ends_at)))) ||
    typeof entry_open !== "boolean" ||
    !isNonBlank(token) || !isNonBlank(songTitle) || !isNonBlank(artist) ||
    (poster_url != null && typeof poster_url !== "string")
  ) return null;

  return {
    id, partner_name, title, reward, hashtag: hashtag ?? null, ends_at: ends_at ?? null, entry_open,
    kit: { token, title: songTitle, artist, poster_url: poster_url || null },
  };
}

export const api = {
  async ping(access?: DemoAccess): Promise<PingResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(pingFixture);
    const response = await request<unknown>("/api/ping", { access }, origin);
    if (
      typeof response !== "object" ||
      response === null ||
      !("ok" in response) ||
      response.ok !== true ||
      !("name" in response) ||
      typeof response.name !== "string" ||
      !("time" in response) ||
      typeof response.time !== "string"
    ) {
      throw new ApiRequestError("Nu pot citi răspunsul serverului. Încearcă din nou.", "server");
    }
    return response as PingResponse;
  },

  async songs(): Promise<SongsResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(songsFixture);
    return request<SongsResponse>("/api/songs", {}, origin);
  },

  async campaigns(): Promise<CampaignListResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(campaignsFixture);

    try {
      const response = await request<unknown>("/api/campaigns", {}, origin);
      if (!isRecord(response) || !Array.isArray(response.campaigns)) {
        throw new ApiRequestError("Nu pot citi răspunsul serverului. Încearcă din nou.", "server");
      }

      const items: unknown[] = response.campaigns;
      const campaigns = items.map(readCampaign).filter((item) => item !== null);
      return { campaigns };
    } catch (error) {
      // A 404 is an offline tunnel or a server without the route, never "no campaigns".
      if (error instanceof ApiRequestError && error.status === 404) {
        throw new ApiRequestError("Nu pot încărca campaniile acum. Încearcă din nou.", "server", 404);
      }
      throw error;
    }
  },

  async lot(songId: number): Promise<LotResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      const value = lotCalls < 3 ? lotHalfRenderedFixture : lotCorrectedV2Fixture;
      lotCalls += 1;
      return fixture(value);
    }
    return request<LotResponse>(`/api/songs/${songId}/lot`, {}, origin);
  },

  async generate(songId: number, requestId: string): Promise<GenerateResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      lotCalls = 0;
      return fixture(generateFixture);
    }
    return request<GenerateResponse>(`/api/songs/${songId}/generate`, {
      method: "POST",
      body: { request_id: requestId },
    }, origin);
  },

  async correct(variantId: number, body: CorrectRequest): Promise<CorrectResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      return fixture(body.instruction.toLowerCase().includes("piesa") ? correctRejectedFixture : correctAcceptedFixture);
    }
    return request<CorrectResponse>(`/api/variants/${variantId}/correct`, {
      method: "POST",
      body,
    }, origin);
  },

  async approve(variantId: number, versionId: number): Promise<ApproveResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(approveFixture);
    return request<ApproveResponse>(`/api/variants/${variantId}/approve`, {
      method: "POST",
      body: { version_id: versionId },
    }, origin);
  },

  async openKit(token: string, entry: KitEntry, fanKey: string): Promise<KitOpenResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(kitOpenFixture);
    return request<KitOpenResponse>(`/api/k/${encodeURIComponent(token)}/open`, {
      method: "POST",
      body: { entry },
      fanKey,
    }, origin);
  },

  async createFanClip(
    token: string,
    body: FanClipCreateRequest,
    fanKey: string,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
  ): Promise<FanClipCreateResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      const session = fixtureFan;
      onProgress?.(0);
      for (let step = 1; step <= 6; step += 1) {
        await delay(250, signal);
        onProgress?.(step / 6);
      }
      if (session === fixtureFan) clearFixtureFan();
      return fixture(fanClipCreateFixture);
    }

    return uploadFanClipFile<FanClipCreateResponse>(
      `/api/k/${encodeURIComponent(token)}/fan-clips`,
      {
        fileUri: body.video.uri,
        fileName: body.video.name,
        mimeType: body.video.type,
        fields: {
          duration_ms: String(body.duration_ms),
          audio_offset_ms: String(body.audio_offset_ms),
          source: body.source,
          request_id: body.request_id,
        },
        fanKey,
        onProgress,
        signal,
      },
      origin,
    );
  },

  async fanClip(id: number, fanKey: string): Promise<FanClipResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      const base = fanClipCalls < 2 ? fanClipInProgressFixture : fanClipReadyFixture;
      fanClipCalls += 1;
      return fixture({ ...base, ...fixtureFan });
    }
    return request<FanClipResponse>(`/api/fan-clips/${id}`, { fanKey }, origin);
  },

  async setConsent(
    id: number,
    consent: boolean,
    fanKey: string,
  ): Promise<FanClipConsentResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      fixtureFan.display_consent = consent;
      return fixture({ ...fanClipConsentFixture, display_consent: consent });
    }
    return request<FanClipConsentResponse>(`/api/fan-clips/${id}/consent`, {
      method: "PUT",
      body: { consent },
      fanKey,
    }, origin);
  },

  async submitEntry(clipId: number, fanKey: string, body: CampaignEntryRequest): Promise<CampaignEntry> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      const session = fixtureFan;
      if (!session.tiktok) {
        throw new ApiRequestError("Conectează-ți contul TikTok ca să te înscrii.", "server", 409);
      }
      if (session.entry) return fixture(session.entry);
      if ("video_id" in body) {
        const video = tiktokVideosFixture.videos.find(({ id }) => id === body.video_id);
        if (!video) {
          throw new ApiRequestError("Postarea asta nu e de pe contul TikTok conectat.", "server", 422);
        }
        const { metrics } = fanEntryMeasuredFixture;
        session.entry = {
          ...fanEntryMeasuredFixture,
          post_url: video.share_url,
          post: { author: session.tiktok.display_name, title: video.title, thumbnail_url: video.cover_image_url },
          metrics: metrics && { ...metrics, views: video.views, likes: video.likes },
        };
      } else {
        session.entry = { ...fanEntryCreatedFixture, post_url: body.post_url };
      }
      return fixture(session.entry);
    }
    return request<CampaignEntry>(`/api/fan-clips/${clipId}/entry`, {
      method: "POST",
      body,
      fanKey,
    }, origin);
  },

  async tiktokConnect(clipId: number, fanKey: string): Promise<TikTokConnectResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      const session = fixtureFan;
      await delay(1_000);
      session.tiktok = { display_name: "@fan.de.proba" };
      return { url: null };
    }
    return request<TikTokConnectResponse>(`/api/fan-clips/${clipId}/tiktok/connect`, {
      method: "POST",
      fanKey,
    }, origin);
  },

  async tiktokDisconnect(clipId: number, fanKey: string): Promise<void> {
    const origin = getApiOrigin();
    try {
      if ((await getSource()) === "fixtures") {
        const session = fixtureFan;
        await fixture(undefined);
        session.tiktok = null;
        return;
      }
      await request<void>(`/api/fan-clips/${clipId}/tiktok`, { method: "DELETE", fanKey }, origin);
    } catch (error: unknown) {
      if (error instanceof ApiRequestError && error.kind === "access") throw error;
      throw new ApiRequestError(
        "Nu am putut deconecta contul. Încearcă din nou.",
        "server",
        error instanceof ApiRequestError ? error.status : undefined,
      );
    }
  },

  async tiktokVideos(clipId: number, fanKey: string): Promise<TikTokVideosResponse> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") {
      if (!fixtureFan.tiktok) {
        throw new ApiRequestError("Conectează-ți contul TikTok ca să te înscrii.", "server", 409);
      }
      return fixture(tiktokVideosFixture);
    }
    const { videos } = await request<TikTokVideosResponse>(`/api/fan-clips/${clipId}/tiktok/videos`, { fanKey }, origin);
    return { videos: videos.map((video) => ({ ...video, id: String(video.id) })) };
  },

  async markSaved(clipId: number, fanKey: string): Promise<void> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(undefined);
    await request<void>(`/api/fan-clips/${clipId}/saved`, { method: "POST", fanKey }, origin);
  },

  async markShared(token: string): Promise<void> {
    const origin = getApiOrigin();
    if ((await getSource()) === "fixtures") return fixture(undefined);
    await request<void>(`/api/k/${encodeURIComponent(token)}/share`, { method: "POST" }, origin);
  },
};
