import {queryOptions} from '@tanstack/react-query';
import {getAdminAccess,getBillingPlans,getAdminActivity,getAdminPurchases,getAdminWallet,getAdminUsers,getAdminErrors,getAiSettings} from './admin.functions';
import type {ReportInput} from './admin';
export const adminAccessQuery=(id:string)=>queryOptions({queryKey:['admin-access',id],queryFn:()=>getAdminAccess(),staleTime:0});
export const billingQuery=()=>queryOptions({queryKey:['billing-plans'],queryFn:()=>getBillingPlans(),staleTime:0});
export const activityQuery=(id:string,input:ReportInput)=>queryOptions({queryKey:['admin',id,'activity',input],queryFn:()=>getAdminActivity({data:input}),staleTime:0});
export const purchaseQuery=(id:string,input:ReportInput)=>queryOptions({queryKey:['admin',id,'purchases',input],queryFn:()=>getAdminPurchases({data:input}),staleTime:0});
export const walletQuery=(id:string,page:number)=>queryOptions({queryKey:['admin',id,'wallet',page],queryFn:()=>getAdminWallet({data:{page}}),staleTime:0});
export const usersQuery=(id:string,premium:boolean,page:number)=>queryOptions({queryKey:['admin',id,'users',premium,page],queryFn:()=>getAdminUsers({data:{premium,page}}),staleTime:0});

export const errorsQuery=(id:string,page:number)=>queryOptions({queryKey:['admin',id,'errors',page],queryFn:()=>getAdminErrors({data:{page}}),staleTime:0});

export const aiModelsQuery=(id:string)=>queryOptions({queryKey:['admin',id,'ai-models'],queryFn:()=>getAiSettings(),staleTime:0});
