import { z } from "zod";
import type { Pile, PileMeasurement } from "./pile-history";

const pileId = z.number().int().min(1).max(1_000_000);
const reading = z.object({temperature:z.number().finite().min(0).max(100),humidity:z.number().finite().min(0).max(100),observation:z.string().trim().max(1000).default("")});
export const yardAction = z.discriminatedUnion("action", [
 z.object({action:z.literal("create"),id:pileId,name:z.string().trim().max(150),reading:reading.optional()}),
 z.object({action:z.literal("measure"),id:pileId,reading}),
 z.object({action:z.literal("turn"),id:pileId}),
 z.object({action:z.literal("delete"),id:pileId,confirmed:z.literal(true)}),
 z.object({action:z.literal("rule"),threshold:z.number().finite().min(20).max(80),margin:z.number().finite().min(0).max(15),reason:z.string().trim().min(1).max(1000)}),
]);
export type YardAction=z.infer<typeof yardAction>;
export type YardSnapshot={piles:Pile[];threshold:number;margin:number};
export const yardPermissions={create:"leiras.criar",measure:"leiras.medir",turn:"leiras.revolver",delete:"leiras.excluir",rule:"leiras.regra"} as const;
const timeZone="America/Cuiaba";
function dayKey(value:string){const parts=new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value));return ["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value).join("-");}
export function yardSnapshot(rows:{id:number;name:string}[],readings:(PileMeasurement&{pileId:number})[],turns:{pileId:number;recordedAt:string}[],rule:{threshold:number;margin:number}|undefined,historyAllowed:boolean):YardSnapshot{
 const measurementMap=new Map<number,PileMeasurement[]>();
 for(const {pileId,...reading} of readings){const list=measurementMap.get(pileId)??[];list.push(reading);measurementMap.set(pileId,list);}
 const turnMap=new Map<number,string>();
 for(const turn of turns){if(!turnMap.has(turn.pileId)||turn.recordedAt>turnMap.get(turn.pileId)!)turnMap.set(turn.pileId,turn.recordedAt);}
 return {threshold:rule?.threshold??40,margin:rule?.margin??2,piles:rows.map(row=>{
  const history=(measurementMap.get(row.id)??[]).sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)||b.id.localeCompare(a.id));
  const reading=history[0],turn=turnMap.get(row.id),turnedAtIso=turn?dayKey(turn):undefined;
  return {id:row.id,name:row.name,temperature:reading?.temperature??0,humidity:reading?.humidity??0,unmeasured:!reading,measuredAt:reading?new Intl.DateTimeFormat("pt-BR",{timeZone,dateStyle:"short",timeStyle:"medium"}).format(new Date(reading.recordedAt)):"Sem medição",turnedAt:turnedAtIso?turnedAtIso.slice(5).split("-").reverse().join("/"):"Sem registro",turnedAtIso,history:historyAllowed?history:[]};
 }).sort((a,b)=>a.id-b.id)};
}
