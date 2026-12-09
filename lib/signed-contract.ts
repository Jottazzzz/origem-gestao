import { z } from "zod";

export const signedContractFields = z.object({
  organization: z.string().trim().min(1).max(240),
  signedOn: z.string().date(),
});
export const MAX_SIGNED_PDF_BYTES = 10 * 1024 * 1024;
export type SignedContract = { id: string; organization: string; signedOn: string; filename: string };
