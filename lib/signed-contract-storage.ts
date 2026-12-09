import { env } from "cloudflare:workers";

type SignedBucket = {
  put(key: string, file: ReadableStream<Uint8Array>): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
  delete(key: string): Promise<void>;
};
export function signedBucket() {
  return env.BUCKET as SignedBucket | undefined;
}
export function signedKey(id: string) {
  return `signed-contracts/${id}.pdf`;
}
