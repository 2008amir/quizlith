import {beforeEach,describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({member:vi.fn(),session:vi.fn(),from:vi.fn(),single:vi.fn(),rpc:vi.fn(),deleteSingle:vi.fn()}));
vi.mock('@/lib/member-auth.server',()=>({requireMember:mocks.member,memberSession:mocks.session}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:mocks.from,rpc:mocks.rpc}}));
import {requireAdmin,adminReport,adminWallet,adminUsers,removeBillingPlan} from '@/lib/admin.server';
beforeEach(()=>{vi.resetAllMocks();mocks.member.mockResolvedValue({id:'verified-account'});mocks.from.mockReturnValue({select:()=>({eq:()=>({maybeSingle:mocks.single})})});});
describe('private admin data protection',()=>{
 it('refuses a signed-out caller before accessing roles',async()=>{mocks.member.mockRejectedValue(new Error('Sign in'));await expect(requireAdmin()).rejects.toThrow('Sign in');expect(mocks.from).not.toHaveBeenCalled();});
 it.each([null,{role:'member'},{role:'user'}])('refuses unprivileged accounts before reports or user data',async(role)=>{mocks.single.mockResolvedValue({data:role,error:null});await expect(adminReport({period:'daily',year:2026,month:12},false)).rejects.toThrow('Admin access required');await expect(adminWallet(0)).rejects.toThrow('Admin access required');await expect(adminUsers(false,0)).rejects.toThrow('Admin access required');await expect(removeBillingPlan('d87a7eeb-1334-424e-a32d-37eff8278159')).rejects.toThrow('Admin access required');expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.from.mock.calls.every(c=>c[0]==='member_roles')).toBe(true);});
 it('fails closed when the role lookup fails',async()=>{mocks.single.mockResolvedValue({data:{role:'admin'},error:{message:'failed'}});await expect(requireAdmin()).rejects.toThrow('Admin access required');});
 it('deletes a billing plan only after admin verification',async()=>{
  const id='d87a7eeb-1334-424e-a32d-37eff8278159';mocks.single.mockResolvedValue({data:{role:'admin'},error:null});mocks.deleteSingle.mockResolvedValue({data:{id},error:null});
  mocks.from.mockImplementation((table:string)=>table==='member_roles'?{select:()=>({eq:()=>({maybeSingle:mocks.single})})}:{delete:()=>({eq:(column:string,value:string)=>{expect(column).toBe('id');expect(value).toBe(id);return {select:()=>({maybeSingle:mocks.deleteSingle})};}})});
  await expect(removeBillingPlan(id)).resolves.toEqual({success:true});
 });
 it('does not delete a plan linked to purchase records',async()=>{
  const id='d87a7eeb-1334-424e-a32d-37eff8278159';mocks.single.mockResolvedValue({data:{role:'admin'},error:null});mocks.deleteSingle.mockResolvedValue({data:null,error:{code:'23503'}});
  mocks.from.mockImplementation((table:string)=>table==='member_roles'?{select:()=>({eq:()=>({maybeSingle:mocks.single})})}:{delete:()=>({eq:()=>({select:()=>({maybeSingle:mocks.deleteSingle})})})});
  await expect(removeBillingPlan(id)).rejects.toThrow('linked to purchase records');
 });
 it('uses only the verified account id and permits an explicit admin',async()=>{mocks.single.mockResolvedValue({data:{role:'admin'},error:null});expect(await requireAdmin()).toEqual({id:'verified-account'});expect(mocks.from).toHaveBeenCalledWith('member_roles');});
});
