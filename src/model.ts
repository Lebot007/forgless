export type PortalId='portal'|'clips'|'lobby'|'cine';
export type Route='map'|PortalId;
export interface CatalogItem{id:string;kind:'game'|'film';title:string;detail:string;type?:string;year?:number;source:string;art?:string;credit?:string;focus?:string;posterPessoal?:string}
export interface Clip{title:string;file:string;cover?:string}
/** Cada portal é uma estrela dos braços da galáxia, com cor própria e lugar fixo no disco. */
export const portals=[
 {id:'portal',name:'Portal Forgless',color:'#b79dff',position:[-.265,.012,-.749]},
 {id:'clips',name:'Clipes da Galera',color:'#7cb4ff',position:[.911,.012,-.144]},
 {id:'lobby',name:'Lobby de Jogos',color:'#ffc46b',position:[-.838,.012,.360]},
 {id:'cine',name:'Cine Forgless',color:'#ff7fa3',position:[.257,.012,.790]},
] as const;
declare global{interface Window{FORGLESS_POSTERES_PESSOAIS?:Record<string,string>;FORGLESS_CLIPES?:{version:number;clipes:Clip[]}}}
