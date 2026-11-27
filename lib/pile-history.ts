export type PileMeasurement = {
  id: string
  recordedAt: string
  temperature: number
  humidity: number
  observation: string
  recordedBy: string
}

export type Pile = {
  name?: string
  unmeasured?: boolean
  id: number
  temperature: number
  humidity: number
  measuredAt: string
  turnedAtIso?:string
  turnedAt: string
  history: PileMeasurement[]
}

type StoredPile = Omit<Pile, "history"> & { history?: PileMeasurement[] }

export function normalizePileDates(items: StoredPile[], today: string): Pile[] {
  return items.map((item) => {
    const relative = item.measuredAt.match(/^(Hoje|Ontem),\s*(\d{2}:\d{2})$/)
    let measuredAt = item.measuredAt
    if (relative) {
      const date = new Date(`${today}T12:00:00Z`)
      if (relative[1] === "Ontem") date.setUTCDate(date.getUTCDate() - 1)
      const [year, month, day] = date.toISOString().slice(0, 10).split("-")
      measuredAt = `${day}/${month}/${year}, ${relative[2]}`
    }

    // A instalação antiga guardava somente a última leitura. Preserve-a uma vez
    // para não apagar a informação que a pessoa já havia registrado.
    const history = Array.isArray(item.history) ? item.history : [{
      id: `anterior-${item.id}`,
      recordedAt: measuredAt,
      temperature: item.temperature,
      humidity: item.humidity,
      observation: "",
      recordedBy: "Registro anterior",
    }]

    return { ...item, measuredAt, history }
  })
}

export function appendPileMeasurement(pile: Pile, measurement: PileMeasurement, displayedTime: string): Pile {
  return {
    ...pile,
    temperature: measurement.temperature,
    humidity: measurement.humidity,
    measuredAt: displayedTime,
    history: [measurement, ...pile.history],
  }
}
