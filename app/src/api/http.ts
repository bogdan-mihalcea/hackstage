import { fetch } from "expo/fetch";
import { File, UploadType } from "expo-file-system";

import { EXTRA_REQUEST_HEADERS } from "@/config";
import { basicAuthHeader, getAccess, type DemoAccess } from "@/api/access";
import { getApiOrigin, getServer, type Server } from "@/api/server";
import { getCurrentSource } from "@/api/source";

export type ApiErrorKind = "access" | "network" | "server";

const ACCESS_ERROR = "Acces refuzat. Verifică numele de utilizator și parola.";
const NETWORK_ERROR = "Nu mă pot conecta. Verifică internetul și încearcă din nou.";
const ORIGIN_ERROR = "Nu mă pot conecta la Seed. Redeschide aplicația.";
const REQUEST_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 120_000;

export class ApiRequestError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(message: string, kind: ApiErrorKind, status?: number) {
    super(message);
    this.name = "ApiRequestError";
    this.kind = kind;
    this.status = status;
  }
}

export function unauthorizedError(server: Server): ApiRequestError {
  if (server.auth === "basic") return new ApiRequestError(ACCESS_ERROR, "access", 401);
  return new ApiRequestError("Serverul a refuzat cererea. Încearcă din nou.", "server", 401);
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  access?: DemoAccess;
  fanKey?: string;
}

export interface UploadFanClipOptions {
  fileUri: string;
  fileName: string;
  mimeType: string;
  fields: Record<string, string>;
  fanKey: string;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export function requireRequestScope(origin: string): void {
  if (origin !== getApiOrigin()) throw new ApiRequestError(ORIGIN_ERROR, "server");
  if (getCurrentSource() === "fixtures") {
    throw new ApiRequestError("Sunt active datele de probă.", "server");
  }
}

async function serverHeaders(
  server: Server,
  { access, fanKey }: Pick<RequestOptions, "access" | "fanKey">,
): Promise<Record<string, string>> {
  const headers = { ...EXTRA_REQUEST_HEADERS };
  if (server.auth === "basic") {
    const credentials = access ?? (await getAccess());
    requireRequestScope(server.origin);
    if (!credentials) throw new ApiRequestError(ACCESS_ERROR, "access");
    headers.Authorization = basicAuthHeader(credentials);
  }
  if (fanKey !== undefined) headers["X-Fan-Key"] = fanKey;
  return headers;
}

function resolveApiUrl(path: string, origin: string): string {
  const base = new URL(origin);
  let candidate: URL;

  try {
    candidate = new URL(path, base);
  } catch {
    throw new ApiRequestError("Nu pot deschide această pagină. Revino la ecranul anterior.", "server");
  }

  if (
    candidate.origin !== base.origin ||
    candidate.username.length > 0 ||
    candidate.password.length > 0 ||
    !(candidate.pathname === "/api" || candidate.pathname.startsWith("/api/"))
  ) {
    throw new ApiRequestError(ORIGIN_ERROR, "server");
  }

  return new URL(`${candidate.pathname}${candidate.search}`, base).toString();
}

function messageFromJson(body: string): string | undefined {
  try {
    const payload: unknown = JSON.parse(body);
    if (
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string" &&
      payload.message.trim().length > 0
    ) {
      return payload.message;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
  origin = getApiOrigin(),
): Promise<T> {
  requireRequestScope(origin);
  const server = getServer();
  const url = resolveApiUrl(path, origin);
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(await serverHeaders(server, options)),
  };
  requireRequestScope(origin);
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let body = "";

  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      redirect: "error",
    });
    if (response.status !== 401) body = await response.text();
  } catch {
    throw new ApiRequestError(NETWORK_ERROR, "network");
  } finally {
    clearTimeout(timeout);
  }

  // A response from a previous server must not invalidate the current access.
  requireRequestScope(origin);
  if (response.status === 401) {
    throw unauthorizedError(server);
  }

  if (!response.ok) {
    const message = messageFromJson(body) ?? "Serverul nu a putut răspunde. Încearcă din nou.";
    throw new ApiRequestError(message, "server", response.status);
  }

  if (response.status === 204 || body.length === 0) return undefined as T;

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ApiRequestError("Nu pot citi răspunsul serverului. Încearcă din nou.", "server", response.status);
  }
}

function fileNameFromUri(uri: string): string {
  const path = new URL(uri).pathname;
  const encodedName = path.slice(path.lastIndexOf("/") + 1);
  return decodeURIComponent(encodedName);
}

export async function uploadFanClipFile<T>(
  path: string,
  options: UploadFanClipOptions,
  origin = getApiOrigin(),
): Promise<T> {
  requireRequestScope(origin);
  const server = getServer();
  const url = resolveApiUrl(path, origin);
  const headers = { Accept: "application/json", ...(await serverHeaders(server, options)) };
  requireRequestScope(origin);

  if (fileNameFromUri(options.fileUri) !== options.fileName) {
    throw new ApiRequestError("Nu pot trimite filmarea. Alege-o din nou.", "server");
  }

  const file = new File(options.fileUri);
  if (!file.exists) throw new ApiRequestError("Nu mai găsesc filmarea pe telefon. Alege altă filmare.", "network");

  options.onProgress?.(0);

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

  try {
    const result = await file.createUploadTask(url, {
      httpMethod: "POST",
      uploadType: UploadType.MULTIPART,
      fieldName: "video",
      mimeType: options.mimeType,
      parameters: options.fields,
      headers,
      signal: controller.signal,
      sessionType: "foreground",
      onProgress: ({ bytesSent, totalBytes }) => {
        if (totalBytes > 0) {
          options.onProgress?.(Math.max(0, Math.min(1, bytesSent / totalBytes)));
        }
      },
    }).uploadAsync();

    requireRequestScope(origin);
    if (result.status === 401) {
      throw unauthorizedError(server);
    }
    if (result.status < 200 || result.status >= 300) {
      const message = messageFromJson(result.body) ?? "Serverul nu a putut răspunde. Încearcă din nou.";
      throw new ApiRequestError(message, "server", result.status);
    }

    options.onProgress?.(1);
    try {
      return JSON.parse(result.body) as T;
    } catch {
      throw new ApiRequestError("Nu pot citi răspunsul serverului. Încearcă din nou.", "server", result.status);
    }
  } catch (error: unknown) {
    if (error instanceof ApiRequestError) throw error;
    throw new ApiRequestError(NETWORK_ERROR, "network");
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }
}

export async function mediaHeaders(url: string, fanKey?: string): Promise<Record<string, string>> {
  const server = getServer();
  let mediaUrl: URL;
  try {
    mediaUrl = new URL(url);
  } catch {
    throw new ApiRequestError("Nu pot deschide fișierul. Redeschide clipul.", "server");
  }

  const configuredOrigin = new URL(server.origin);
  if (
    mediaUrl.origin !== configuredOrigin.origin ||
    mediaUrl.username.length > 0 ||
    mediaUrl.password.length > 0
  ) {
    throw new ApiRequestError("Nu pot deschide fișierul. Redeschide clipul.", "server");
  }

  requireRequestScope(server.origin);
  const headers = await serverHeaders(server, { fanKey });
  requireRequestScope(server.origin);
  return headers;
}
