import "server-only";
import { connection } from "next/server";
import { decodeShare, type ShareRead } from "./share";

/** 만료 확인에 현재 시각을 쓰므로 요청 시점에 실행되도록 표시한다. */
export async function readShare(id: string): Promise<ShareRead> {
  await connection();
  return decodeShare(id, Date.now());
}
