import "server-only";
import { connection } from "next/server";
import { Redis } from "@upstash/redis";
import type { Settlement } from "./types";

/**
 * 공유 링크 저장소.
 * - 운영: Upstash Redis (Vercel Marketplace). 키에 30일 TTL을 걸어 자동 만료.
 * - 로컬: 환경변수가 없으면 메모리 저장소로 동작 (서버 재시작 시 사라짐).
 */

export const TTL_SECONDS = 60 * 60 * 24 * 30;

interface Store {
  get(id: string): Promise<Settlement | null>;
  set(s: Settlement): Promise<void>;
  incrViews(id: string): Promise<void>;
}

function redisStore(redis: Redis): Store {
  return {
    async get(id) {
      return (await redis.get<Settlement>(`s:${id}`)) ?? null;
    },
    async set(s) {
      await redis.set(`s:${s.id}`, s, { ex: TTL_SECONDS });
    },
    async incrViews(id) {
      const key = `views:${id}`;
      await redis.incr(key);
      await redis.expire(key, TTL_SECONDS);
    },
  };
}

const globalForMem = globalThis as unknown as {
  __mokMem?: Map<string, { value: Settlement; expiresAt: number; views: number }>;
};

function memoryStore(): Store {
  const mem = (globalForMem.__mokMem ??= new Map());
  return {
    async get(id) {
      const hit = mem.get(id);
      if (!hit) return null;
      if (hit.expiresAt < Date.now()) {
        mem.delete(id);
        return null;
      }
      return hit.value;
    },
    async set(s) {
      mem.set(s.id, { value: s, expiresAt: Date.now() + TTL_SECONDS * 1000, views: 0 });
    },
    async incrViews(id) {
      const hit = mem.get(id);
      if (hit) hit.views += 1;
    },
  };
}

function createStore(): Store {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redisStore(new Redis({ url, token }));
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    console.warn("[mok] Redis 환경변수가 없어 메모리 저장소를 사용합니다. 공유 링크가 유지되지 않아요.");
  }
  return memoryStore();
}

export const store = createStore();

/** 추측하기 어려운 ID: 128bit 난수를 base64url로 (22자) */
export function newSettlementId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export function isValidId(id: string) {
  return /^[A-Za-z0-9_-]{16,32}$/.test(id);
}

export async function getSettlement(id: string): Promise<Settlement | null> {
  // 만료 확인에 현재 시각을 쓰므로 요청 시점에 실행되도록 표시
  await connection();
  if (!isValidId(id)) return null;
  const s = await store.get(id);
  if (!s) return null;
  if (new Date(s.expiresAt).getTime() < Date.now()) return null;
  return s;
}
