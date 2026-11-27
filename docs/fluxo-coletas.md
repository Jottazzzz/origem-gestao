# Fluxo de coletas e pesagens

## Status
Agendada (cinza) e Atrasada (vermelho) são calculados pela data e hora no fuso de Cuiabá. Realizada (verde) indica encerramento com peso positivo ou justificativa de tentativa sem êxito. O resultado sem êxito é separado do status.

## Pesagens: única fila de baixa
Exibe somente Atrasadas e Agendadas, com Atrasadas primeiro e ordem cronológica dentro de cada grupo. Finalizar coleta exige peso ou justificativa. Ao salvar, o registro sai da fila e passa ao histórico de Coletas. A API também impede o motorista de dar baixa.

## Coletas: fila global e histórico
A tela não contém calendário, seleção de dia ou cards de resumo. A busca e o filtro atuam sobre todas as datas. O padrão “Todas em aberto” lista Atrasadas primeiro e depois Agendadas, com datas e horários crescentes dentro de cada grupo. Realizadas só aparecem ao selecionar explicitamente esse status. O motorista continua sem acesso às realizadas.

Os cards mostram data, horário, endereço e informações da coleta. Editar e Reagendar (para Agendadas) permanecem disponíveis conforme o perfil; a baixa continua exclusiva em Pesagens. O antigo painel de fechamento de rotas não integra mais esta listagem simplificada.

## Compatibilidade
Pesos antigos são preservados. Tentativas antigas justificadas são migradas para Realizada / Sem êxito. Registros antigos sem peso nem justificativa voltam à fila de baixa para conferência. A conversão é idempotente e não elimina os JSONs existentes no D1.
