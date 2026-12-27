import {createFileRoute,redirect} from '@tanstack/react-router';
import {AdminLayout,AdminError} from '@/components/admin-layout';
import {adminAccessQuery} from '@/lib/admin.queries';
export const Route=createFileRoute('/admin')({ssr:false,beforeLoad:async({context})=>{if(!context.session)throw redirect({to:'/auth'});const access=await context.queryClient.fetchQuery(adminAccessQuery(context.session.id));if(!access.allowed)throw redirect({to:'/dashboard'});return {adminId:context.session.id};},component:AdminLayout,errorComponent:AdminError,notFoundComponent:()=> <p>Admin page not found.</p>,pendingComponent:()=> <p className="p-8">Checking admin access…</p>});
