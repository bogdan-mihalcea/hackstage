import {
  approveFixture,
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
} from "@/fixtures";
import type {
  ApproveResponse,
  CampaignEntry,
  CorrectRequest,
  CorrectResponse,
  FanClipCreateRequest,
  FanClipCreateResponse,
  FanClipConsentResponse,
  FanClipResponse,
  GenerateResponse,
  KitEntry,
  KitOpenResponse,
  LotResponse,
  PingResponse,
  SongsResponse,
  TikTokConnectResponse,
} from "@/api/types";
import { ApiRequestError, request, uploadFanClipFile } from "@/api/http";
import { getSource } from "@/api/source";
import type { DemoAccess } from "@/api/access";

const fixtureDelayMs = 300;
let lotCalls = 0;
let fanClipCalls = 0;
let fixtureCampaignEntry: CampaignEntry | null = null;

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

export const api = {
  async ping(access?: DemoAccess): Promise<PingResponse> {
    if ((await getSource()) === "fixtures") return fixture(pingFixture);
    const response = await request<unknown>("/api/ping", { access });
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
    if ((await getSource()) === "fixtures") return fixture(songsFixture);
    return request<SongsResponse>("/api/songs");
  },

  async lot(songId: number): Promise<LotResponse> {
    if ((await getSource()) === "fixtures") {
      const value = lotCalls < 3 ? lotHalfRenderedFixture : lotCorrectedV2Fixture;
      lotCalls += 1;
      return fixture(value);
    }
    return request<LotResponse>(`/api/songs/${songId}/lot`);
  },

  async generate(songId: number, requestId: string): Promise<GenerateResponse> {
    if ((await getSource()) === "fixtures") {
      lotCalls = 0;
      return fixture(generateFixture);
    }
    return request<GenerateResponse>(`/api/songs/${songId}/generate`, {
      method: "POST",
      body: { request_id: requestId },
    });
  },

  async correct(variantId: number, body: CorrectRequest): Promise<CorrectResponse> {
    if ((await getSource()) === "fixtures") {
      return fixture(body.instruction.toLowerCase().includes("piesa") ? correctRejectedFixture : correctAcceptedFixture);
    }
    return request<CorrectResponse>(`/api/variants/${variantId}/correct`, {
      method: "POST",
      body,
    });
  },

  async approve(variantId: number, versionId: number): Promise<ApproveResponse> {
    if ((await getSource()) === "fixtures") return fixture(approveFixture);
    return request<ApproveResponse>(`/api/variants/${variantId}/approve`, {
      method: "POST",
      body: { version_id: versionId },
    });
  },

  async openKit(token: string, entry: KitEntry, fanKey: string): Promise<KitOpenResponse> {
    if ((await getSource()) === "fixtures") return fixture(kitOpenFixture);
    return request<KitOpenResponse>(`/api/k/${encodeURIComponent(token)}/open`, {
      method: "POST",
      body: { entry },
      fanKey,
    });
  },

  async createFanClip(
    token: string,
    body: FanClipCreateRequest,
    fanKey: string,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
  ): Promise<FanClipCreateResponse> {
    if ((await getSource()) === "fixtures") {
      onProgress?.(0);
      for (let step = 1; step <= 6; step += 1) {
        await delay(250, signal);
        onProgress?.(step / 6);
      }
      fanClipCalls = 0;
      fixtureCampaignEntry = null;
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
    );
  },

  async fanClip(id: number, fanKey: string): Promise<FanClipResponse> {
    if ((await getSource()) === "fixtures") {
      const base = fanClipCalls < 2 ? fanClipInProgressFixture : fanClipReadyFixture;
      fanClipCalls += 1;
      return fixture({ ...base, entry: fixtureCampaignEntry ?? base.entry ?? null });
    }
    return request<FanClipResponse>(`/api/fan-clips/${id}`, { fanKey });
  },

  async setConsent(
    id: number,
    consent: boolean,
    fanKey: string,
  ): Promise<FanClipConsentResponse> {
    if ((await getSource()) === "fixtures") return fixture(fanClipConsentFixture);
    return request<FanClipConsentResponse>(`/api/fan-clips/${id}/consent`, {
      method: "PUT",
      body: { consent },
      fanKey,
    });
  },

  async submitEntry(clipId: number, fanKey: string, postUrl: string): Promise<CampaignEntry> {
    if ((await getSource()) === "fixtures") {
      fixtureCampaignEntry = { ...fanEntryCreatedFixture, post_url: postUrl };
      await fixture(fixtureCampaignEntry);
      return fixtureCampaignEntry;
    }
    return request<CampaignEntry>(`/api/fan-clips/${clipId}/entry`, {
      method: "POST",
      body: { post_url: postUrl },
      fanKey,
    });
  },

  async tiktokConnect(clipId: number, fanKey: string): Promise<TikTokConnectResponse> {
    if ((await getSource()) === "fixtures") {
      await fixtureDelay(1_000);
      if (fixtureCampaignEntry) fixtureCampaignEntry = { ...fanEntryMeasuredFixture };
      return { url: null };
    }
    return request<TikTokConnectResponse>(`/api/fan-clips/${clipId}/tiktok/connect`, {
      method: "POST",
      fanKey,
    });
  },

  async markSaved(clipId: number, fanKey: string): Promise<void> {
    if ((await getSource()) === "fixtures") return fixture(undefined);
    await request<void>(`/api/fan-clips/${clipId}/saved`, { method: "POST", fanKey });
  },

  async markShared(token: string): Promise<void> {
    if ((await getSource()) === "fixtures") return fixture(undefined);
    await request<void>(`/api/k/${encodeURIComponent(token)}/share`, { method: "POST" });
  },
};

function fixtureDelay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
