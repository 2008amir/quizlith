import { requireMember, memberSession } from './member-auth.server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { adminRoleAllowed, type BillingPlan, type ReportInput } from './admin';
export async function adminAccess() {
 const user=await memberSession(); if(!user)return {allowed:false,userId:null};
 const {data,error}=await supabaseAdmin.from('member_roles').select('role').eq('user_id',user.id).maybeSingle();
 if(error)throw new Error('Admin access could not be checked.');
 return {allowed:adminRoleAllowed(data?.role),userId:user.id};
}
export async function requireAdmin() {
 const user=await requireMember();
 const {data,error}=await supabaseAdmin.from('member_roles').select('role').eq('user_id',user.id).maybeSingle();
 if(error || !adminRoleAllowed(data?.role))throw new Error('Admin access required.');
 return user;
}
export async function billingPlans():Promise<BillingPlan[]> {
 const {data,error}=await supabaseAdmin.from('billing_plans').select('id,name,monthly,annual_total,monthly_credits,yearly_credits,features').order('monthly').order('id');
 if(error)throw new Error('Billing plans could not be loaded.');
 return data.map(p=>({...p,features:Array.isArray(p.features)?p.features.filter((f):f is string=>typeof f==='string'):[]}));
}
export async function removeBillingPlan(id:string) {
 await requireAdmin();
 const {data,error}=await supabaseAdmin.from('billing_plans').delete().eq('id',id).select('id').maybeSingle();
 if(error){
  if(error.code==='23503')throw new Error('This plan is linked to purchase records and cannot be deleted.');
  throw new Error('The billing plan could not be deleted.');
 }
 if(!data)throw new Error('The billing plan no longer exists.');
 return {success:true};
}
export async function adminReport(input:ReportInput,purchases:boolean) {
 await requireAdmin(); const {data,error}=await supabaseAdmin.rpc(purchases?'admin_purchase_chart':'admin_activity',{p_period:input.period,p_year:input.year,p_month:input.month});
 if(error)throw new Error('Report could not be loaded.'); return data;
}
export async function adminWallet(page:number) {
 await requireAdmin();
 const [entries,totals]=await Promise.all([supabaseAdmin.from('wallet_entries').select('id,direction,amount,sender_name,bank_name,note,occurred_at,purchase_user_id',{count:'exact'}).order('occurred_at',{ascending:false}).order('id',{ascending:false}).range(page*20,page*20+19),supabaseAdmin.rpc('admin_wallet_totals')]);
 if(entries.error||totals.error)throw new Error('Wallet records could not be loaded.');
 const t=totals.data as Record<string,unknown>; return {entries:entries.data,total:entries.count??0,totals:{balance:Number(t['balance']),credits:Number(t['credits']),debits:Number(t['debits']),currentMonth:Number(t['currentMonth']),lastMonth:Number(t['lastMonth'])}};
}
export async function adminUsers(premium:boolean,page:number) {
 await requireAdmin(); const {data,error}=await supabaseAdmin.rpc('admin_users',{p_premium:premium,p_page:page});
 if(error)throw new Error('Users could not be loaded.');return {users:data,total:data[0]?.total??0};
}
