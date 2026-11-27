export const catalog: Record<string, Record<string,string>> = {
 dashboard:{ver:'Ver indicadores e prioridades'},
 alertas:{ver:'Consultar alertas', reconhecer:'Marcar avisos como vistos'},
 contratos:{ver:'Consultar carteira, resumo e cliente',criar:'Cadastrar contrato',editar:'Editar contrato',historico:'Consultar histórico',indicadores:'Consultar indicadores',documento:'Gerar e imprimir contrato',status:'Ativar, encerrar e reativar',arquivar:'Arquivar',restaurar:'Desarquivar'},
 coletas:{ver:'Consultar fila e endereços',historico:'Consultar realizadas',criar:'Agendar coleta',editar:'Editar e reagendar',excluir:'Excluir coleta'},
 pesagens:{ver:'Consultar fila de baixa',baixar:'Finalizar com peso ou justificativa',corrigir:'Corrigir peso registrado'},
 leiras:{ver:'Consultar pátio',criar:'Adicionar leira',medir:'Registrar medição',historico:'Ver histórico de medições',revolver:'Registrar revolvimento',excluir:'Excluir leira',regra:'Configurar faixa de temperatura'},
 auditoria:{ver:'Consultar e filtrar registros'},
 configuracoes:{ver:'Abrir configurações',usuarios:'Listar usuários e perfis',permissoes:'Gerenciar permissões dos perfis',editar_usuario:'Editar usuário',vincular_perfil:'Vincular perfil ao usuário',criar_usuario:'Criar usuário',criar_perfil:'Criar perfil',contratada:'Dados da Contratada e padrões',ambientais:'Parâmetros ambientais',alertas:'Gatilhos de alertas e prazos',motivos:'Motivos padronizados de não coleta',editar_perfil:'Editar perfil',excluir_perfil:'Apagar perfil'}
};
export const DELETE_CONTRACT_PERMISSION='clientes.excluir_permanente';

export const keys=Object.entries(catalog).flatMap(([m,v])=>Object.keys(v).map(k=>m+'.'+k)).concat(DELETE_CONTRACT_PERMISSION);
type Principal={role:string;permissions?:string[]};
export function can(u:Principal|null|undefined,key:string):boolean{
 if(!u || !keys.includes(key))return false;

 const module=key===DELETE_CONTRACT_PERMISSION?'contratos':key.split('.')[0];
 return Boolean(u.permissions?.includes(key)&&u.permissions.includes(module+'.ver'));
}
export function canDeleteContract(u:Principal){return can(u,DELETE_CONTRACT_PERMISSION)}
export function restoredStatus(previous:string|null|undefined):'draft'|'active'|'ended'{return previous==='draft'||previous==='ended'?previous:'active'}
