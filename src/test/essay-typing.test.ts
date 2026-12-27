import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {describe,expect,it,vi} from 'vitest';
const typing=runInNewContext(readFileSync('CBS-quiz-answers/essay-typing.js','utf8')+'\nCBSEssayTyping;',{setTimeout}) as { type:(text:string,write:(s:string)=>void,opts:{speed:number;cancelled?:()=>boolean;pause:(ms:number)=>Promise<void>})=>Promise<boolean> };
describe('human-like essay typing',()=>{
 it('keeps 2 Beginner at the former current pace',async()=>{const write=vi.fn();const pause=vi.fn(async(_ms:number)=>{});expect(await typing.type('ABC',write,{speed:1.5,pause})).toBe(true);expect(write.mock.calls.map(c=>c[0])).toEqual(['A','AB','ABC']);expect(pause).toHaveBeenCalledWith(200 / 1.3);});
 it.each([1,1.5,2,2.5,3])('uses the confirmed %s× speed',async speed=>{const pause=vi.fn(async(_ms:number)=>{});await typing.type('A',()=>{},{speed,pause});expect(pause).toHaveBeenCalledWith((200/1.3)*1.5/speed);});
 it('stops when a new question supersedes it or the user edits the box',async()=>{let stopped=false;const write=vi.fn();expect(await typing.type('ABC',write,{speed:1.5,cancelled:()=>stopped,pause:async()=>{stopped=true;}})).toBe(false);expect(write).toHaveBeenCalledExactlyOnceWith('A');});
});
