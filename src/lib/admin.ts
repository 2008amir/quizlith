import { z } from 'zod';
export const billingSchema = z.object({ id: z.uuid().optional(), name: z.string().trim().min(1).max(80), monthly: z.number().min(0).max(1000000), annual_total: z.number().min(0).max(1000000), monthly_credits: z.number().int().min(0).nullable(), yearly_credits: z.number().int().min(0).nullable(), features: z.array(z.string().trim().min(1).max(200)).max(30) });
export const walletSchema = z.object({ direction: z.enum(['credit','debit']), amount: z.number().positive().max(1000000), sender_name: z.string().trim().min(1).max(100), bank_name: z.string().trim().min(1).max(100), note: z.string().trim().max(500), occurred_at: z.iso.datetime(), purchase_user_id: z.null(), plan_id: z.null() }).refine(v => !v.purchase_user_id || v.direction === 'credit', 'Purchases must be credits.');
export const reportSchema = z.object({ period: z.enum(['daily','weekly','monthly']), year: z.number().int().min(2020).max(2100), month: z.number().int().min(1).max(12) });
export type ReportInput = z.infer<typeof reportSchema>;
export type BillingPlan = z.infer<typeof billingSchema> & {id:string};
export type ReportPoint = {label:string;value:number;purchases?:number};
export function signedAmount(direction:string,amount:number) {return direction==='credit'?amount:-amount;}
export function adminRoleAllowed(role:unknown) {return role === 'admin';}
export function reportInput(period:string,year:number,month:number):ReportInput {return {period:period==='weekly'||period==='monthly'?period:'daily',year:Math.max(2020,Math.min(2100,year)),month:Math.max(1,Math.min(12,month))};}
export function money(value:number) {return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);}
