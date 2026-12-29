import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { aiModelChangeSchema } from './ai-models';
import { billingSchema,walletSchema,reportSchema } from './admin';
export const getAdminAccess=createServerFn({method:'GET'}).handler(async()=>{const {adminAccess}=await import('./admin.server');return adminAccess();});
export const getBillingPlans=createServerFn({method:'GET'}).handler(async()=>{const {billingPlans}=await import('./admin.server');return billingPlans();});
export const saveBillingPlan=createServerFn({method:'POST'}).inputValidator(billingSchema).handler(async({data})=>{
 const {requireAdmin}=await import('./admin.server');await requireAdmin();const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {id,...values}=data; const result=id?await supabaseAdmin.from('billing_plans').update(values).eq('id',id).select('id').single():await supabaseAdmin.from('billing_plans').insert(values).select('id').single();
 if(result.error)throw new Error('The billing plan could not be saved.');return {success:true};
});
export const deleteBillingPlan=createServerFn({method:'POST'}).inputValidator(z.object({id:z.uuid()})).handler(async({data})=>{
 const {removeBillingPlan}=await import('./admin.server');return removeBillingPlan(data.id);
});
export const getAdminActivity=createServerFn({method:'GET'}).inputValidator(reportSchema).handler(async({data})=>{const {adminReport}=await import('./admin.server');return adminReport(data,false);});
export const getAdminPurchases=createServerFn({method:'GET'}).inputValidator(reportSchema).handler(async({data})=>{const {adminReport}=await import('./admin.server');return adminReport(data,true);});
const pageSchema=z.object({page:z.number().int().min(0).max(100000)});
export const getAdminWallet=createServerFn({method:'GET'}).inputValidator(pageSchema).handler(async({data})=>{const {adminWallet}=await import('./admin.server');return adminWallet(data.page);});
export const recordWalletEntry=createServerFn({method:'POST'}).inputValidator(walletSchema).handler(async({data})=>{
 const {requireAdmin}=await import('./admin.server');const user=await requireAdmin();const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {error}=await supabaseAdmin.from('wallet_entries').insert({...data,admin_id:user.id});if(error)throw new Error('The transaction could not be recorded.');return {success:true};
});
export const getAdminUsers=createServerFn({method:'GET'}).inputValidator(pageSchema.extend({premium:z.boolean()})).handler(async({data})=>{const {adminUsers}=await import('./admin.server');return adminUsers(data.premium,data.page);});

export const getAdminErrors=createServerFn({method:'GET'}).inputValidator(pageSchema).handler(async({data})=>{const {adminErrors}=await import('./error-log.server');return adminErrors(data.page);});

export const getAiSettings=createServerFn({method:'GET'}).handler(async()=>{const {adminAiModels}=await import('./ai-settings.server');return adminAiModels();});
export const saveAiSettings=createServerFn({method:'POST'}).inputValidator(aiModelChangeSchema).handler(async({data})=>{const {saveAiModels}=await import('./ai-settings.server');return saveAiModels(data);});
