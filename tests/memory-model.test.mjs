import test from 'node:test';
import assert from 'node:assert/strict';
import {projectMemories,layoutMemory,filterMemoryByDate,localDate,rememberItem} from '../src/memory/model.mjs';

const record=(id,extra={})=>({id,title:'记忆 '+id,kind:'idea',memory:true,created:'2026-10-01T12:00:00+08:00',...extra});
test('记忆投影只接收真实来源，分组不混成记录，循环引用不会制造树父子',()=>{
 const source=[record('a',{projectId:'p'}),record('b',{tags:'旅行,照片'}),record('c',{memory:false}),record('d',{deleted:'2026-10-02'})];
 const before=structuredClone(source);
 const graph=projectMemories(source,[{id:'win',title:'第一步',date:'2026-10-03'}],[{id:'ab',from:'a',to:'b',label:'参考'},{id:'ba',from:'b',to:'a'},{id:'missing',from:'a',to:'missing'}],[{id:'p',title:'项目'}]);
 assert.deepEqual(graph.nodes.map(n=>n.id).sort(),['a','achievement:win','b']);
 assert.equal(graph.nodes.find(n=>n.id==='a').groupId,'project:p');
 assert.equal(graph.groups.find(g=>g.id==='project:p').label,'项目');
 assert.equal(graph.links.length,2);assert.ok(graph.links.every(l=>l.type==='reference'));assert.deepEqual(source,before);
});
test('零、一、两条及同日上千条在三个投影中坐标有限且不重叠',()=>{
 for(const count of [0,1,2,100,500,1000]){
  const graph=projectMemories(Array.from({length:count},(_,i)=>record(String(i))),[],[],[]);
  for(const mode of ['tree','sphere','universe']){
   const layout=layoutMemory(graph,mode);assert.equal(layout.size,count);
   for(const p of layout.values())assert.ok([p.x,p.y,p.z].every(Number.isFinite));
   assert.equal(new Set([...layout.values()].map(p=>[p.x,p.y,p.z].map(v=>v.toFixed(5)).join(','))).size,count);
  }
 }
});
test('投影对源顺序与标题修改稳定，时间宇宙按真实月份分层',()=>{
 const items=[record('a',{memoryDate:'2025-01-02'}),record('b',{memoryDate:'2026-10-03'})];
 const graph=projectMemories(items,[],[],[]),reverse=projectMemories(items.toReversed().map(i=>({...i,title:'新标题'})),[],[],[]);
 for(const mode of ['tree','sphere','universe'])assert.deepEqual(layoutMemory(graph,mode),layoutMemory(reverse,mode));
 const layout=layoutMemory(graph,'universe');assert.ok(layout.get('a').z<layout.get('b').z);
});
test('日期保留当地日，非法日期不自动滚到下一月，范围筛选裁掉失效连线',()=>{
 assert.equal(localDate('2024-02-29'),'2024-02-29');assert.equal(localDate('2026-02-29'),null);assert.equal(localDate('bad'),null);assert.equal(localDate('2026-02-30T12:00:00Z'),null);
 const graph=projectMemories([record('a',{memoryDate:'2025-01-02'}),record('b',{memoryDate:'2026-10-03'}),record('unknown',{created:'bad'})],[],[{from:'a',to:'b'}],[]);
 const filtered=filterMemoryByDate(graph,{from:'2026-10-01',to:'2026-10-31'});
 assert.deepEqual(filtered.nodes.map(n=>n.id),['b']);assert.equal(filtered.links.length,0);
 assert.equal(filterMemoryByDate(graph,{}).nodes.length,3);
});
test('加入记忆只修改选中记录，日期无效或源不存在时不污染原数据',()=>{
 const state={items:[record('photo',{memory:false,kind:'file',path:'C:/photo.jpg'})]};
 const next=rememberItem(state,'photo','2025-05-10');assert.equal(next.items[0].memory,true);assert.equal(next.items[0].kind,'file');assert.equal(next.items[0].memoryDate,'2025-05-10');assert.equal(state.items[0].memory,false);
 assert.throws(()=>rememberItem(state,'missing','2025-05-10'));assert.throws(()=>rememberItem(state,'photo','2026-02-30'));
});
