type QueueItem = { status: string; client: string; route: string; address: string; date: string; time: string };
export function collectionQueue<T extends QueueItem>(items: T[], status = 'Todos', query = '', driver = false): T[] {
  const search = query.trim().toLocaleLowerCase('pt-BR');
  return items.filter((item) => (!driver || item.status !== 'Realizada')
    && (status === 'Todos' ? item.status !== 'Realizada' : item.status === status)
    && `${item.client} ${item.route} ${item.address}`.toLocaleLowerCase('pt-BR').includes(search))
    .sort((a, b) => Number(b.status === 'Atrasada') - Number(a.status === 'Atrasada')
      || a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
