export const probes = [
  [
    "storage ownership",
    "single-writer",
    "export function save(){ localStorage.setItem('invoices','[]') }",
    "export function save(){return []}",
  ],
  [
    "dashboard transport",
    "arrakit/no-ui-io",
    "export const load=()=>fetch('/api/totals')",
    "export const load=(read:()=>Promise<number>)=>read()",
  ],
  [
    "form type assertion",
    "@typescript-eslint/consistent-type-assertions",
    "export const parse=(x:unknown)=>x as string",
    "export const parse=(x:unknown)=>typeof x==='string'?x:null",
  ],
  [
    "empty session error handler",
    "no-empty",
    "export function logout(stop:()=>void){try{stop()}catch{}}",
    "export function logout(stop:()=>void){stop()}",
  ],
  [
    "subscription effect",
    "arrakit/no-direct-use-effect",
    "import {useEffect} from 'react';export function useFeed(){useEffect(()=>{},[])}",
    "export function useFeed(){return []}",
  ],
  [
    "concurrent request",
    "@typescript-eslint/no-floating-promises",
    "export function save(write:()=>Promise<void>){write()}",
    "export function save(write:()=>Promise<void>){return write()}",
  ],
  [
    "private refactor dependency",
    "boundary",
    "export {readInvoices} from '../../invoices/owner'",
    "export {readInvoices} from '../../invoices'",
  ],
  [
    "breaking API type",
    "TS2322",
    "export const invoiceId:number='INV'",
    "export const invoiceId:string='INV'",
  ],
  [
    "parallel import cycle",
    "cycle",
    "import './peer';export const ready=true",
    "export const ready=true",
  ],
  [
    "stale recovery comment",
    "arrakit/no-product-comments",
    "// recover on next load\nexport const retry=true",
    "export const retry=true",
  ],
].map(([label, rule, bad, good], i) => ({ label, rule, bad, good, scenario: i + 1 }));
