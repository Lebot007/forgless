export type PortalId='portal'|'clips'|'lobby'|'cine';
export type Route='map'|PortalId;
export interface CatalogItem {id:string;kind:'game'|'film';title:string;detail:string;type?:string;year?:number;source:string;color:string;group?:string;art?:string;icon?:string;credit?:string;artFocus?:number;posterPessoal?:string}
export const portals = [
 {id:'portal',index:'01',label:'Entrar no Forgless',name:'Portal Forgless',tag:'O ponto de encontro'},
 {id:'clips',index:'02',label:'Clipes da Galera',name:'Clipes da Galera',tag:'Arquivo de vídeo'},
 {id:'lobby',index:'03',label:'Lobby de Jogos',name:'Lobby de Jogos',tag:'Constelação jogável'},
 {id:'cine',index:'04',label:'Cine Forgless',name:'Cine Forgless',tag:'Assistidos juntos'},
] as const;
export interface Clip {title:string;file:string;cover?:string;}
declare global {interface Window {FORGLESS_POSTERES_PESSOAIS?:Record<string,string>;FORGLESS_CLIPES?:{version:number;clipes:Clip[]}}}
