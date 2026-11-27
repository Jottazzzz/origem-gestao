export function environmentalMetrics(collections: { status: string; weight: number | null; outcome?: string }[], parameters={factor:0.40,emission:0.77}) {
  const totalKg = collections.reduce((sum, item) => sum + (item.status === "Realizada" && item.outcome !== "sem_exito" && typeof item.weight === "number" && Number.isFinite(item.weight) && item.weight > 0 ? item.weight : 0), 0)
  return { totalKg, avoidedGasKg: (totalKg * parameters.factor) * parameters.emission }
}
