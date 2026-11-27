export function temperatureRange(base: number, margin: number) {
  return { min: Number((base - margin).toFixed(6)), max: Number((base + margin).toFixed(6)) }
}
export function temperatureStatus(value: number, base: number, margin: number) {
  const { min, max } = temperatureRange(base, margin)
  return value >= min && value <= max ? "Dentro da faixa" : "Fora da faixa"
}
