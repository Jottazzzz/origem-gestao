import { z } from 'zod';
import { collectionAddressSchema, completeCollectionAddress } from './collection-address';
export const legalDetailsSchema = z.object({
 representativeName: z.string().trim().min(3,'Nome do responsável legal é obrigatório.'),
 representativeCpf: z.string().trim().regex(/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/, 'Informe o CPF do responsável legal.'),
 collectionAddress: z.string().trim().min(10,'Endereço da coleta é obrigatório.'),
 collectionAddressFields: collectionAddressSchema.refine(completeCollectionAddress, 'Complete os campos do endereço de coleta.').optional(),
 weeklyFrequency: z.number().int().min(1).max(7),
 capacity: z.string().trim().min(1,'Capacidade do recipiente é obrigatória.'),
 supplier: z.enum(['CONTRATANTE','CONTRATADA']),
 pricePerCollection: z.number().positive().max(10000000),
 minimumCollections: z.number().int().min(1).max(1000),
 additionalKgPrice: z.number().min(0).max(10000000),
 termMonths: z.number().int().min(1).max(1200),
 signatureDate: z.string().date('Informe a data de assinatura.'),
 words: z.record(z.object({ text: z.string().trim().max(500), value: z.number().finite() })).optional(),
});
export type LegalDetails = z.infer<typeof legalDetailsSchema>;
export const FIXED_OBJECT='Coleta de resíduos não-perigosos, orientação quanto à separação e compostagem dos resíduos orgânicos coletados.';
export const FIXED_PAYMENT='Banco Banco a configurar, COOP Cooperativa a configurar, conta corrente Conta a configurar, Pix Pix a configurar, dia 10 de cada mês após emissão de nota fiscal.';
