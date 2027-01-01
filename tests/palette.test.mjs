import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paletteKeyAction,readyMembers,pickAskMember,answerItemPayload,breadcrumbLabels} from '../src/palette.mjs';

test('键盘路由：上下/Enter 打开，Tab/→ 进子菜单，Esc/← 返回上一级、根级关闭',()=>{
  assert.equal(paletteKeyAction({key:'ArrowDown'}),'down');
  assert.equal(paletteKeyAction({key:'ArrowUp',depth:2,mode:'submenu'}),'up');
  assert.equal(paletteKeyAction({key:'Enter'}),'open');
  assert.equal(paletteKeyAction({key:'Enter',depth:1,mode:'submenu'}),'open');
  assert.equal(paletteKeyAction({key:'Tab',hasChildren:true}),'push');
  assert.equal(paletteKeyAction({key:'ArrowRight',hasChildren:true,depth:1,mode:'submenu'}),'push');
  assert.equal(paletteKeyAction({key:'Tab',hasChildren:false}),'none'); // 无子菜单不吞 Tab
  assert.equal(paletteKeyAction({key:'Escape',depth:1,mode:'submenu'}),'pop');
  assert.equal(paletteKeyAction({key:'Escape',mode:'ask'}),'pop');
  assert.equal(paletteKeyAction({key:'Escape'}),'close');
  assert.equal(paletteKeyAction({key:'ArrowLeft',depth:2,mode:'submenu'}),'pop');
  assert.equal(paletteKeyAction({key:'ArrowLeft'}),'none');
  assert.equal(paletteKeyAction({key:'a'}),'none');
});

test('Ctrl+Enter 直接问 AI（需有查询且不在答案页）；答案页不响应导航键',()=>{
  assert.equal(paletteKeyAction({key:'Enter',ctrlKey:true,hasQuery:true}),'ask');
  assert.equal(paletteKeyAction({key:'Enter',metaKey:true,hasQuery:true,depth:1,mode:'submenu'}),'ask');
  assert.equal(paletteKeyAction({key:'Enter',ctrlKey:true,hasQuery:false}),'open');
  assert.equal(paletteKeyAction({key:'Enter',ctrlKey:true,hasQuery:true,mode:'ask'}),'none');
  assert.equal(paletteKeyAction({key:'ArrowDown',mode:'ask'}),'none');
  assert.equal(paletteKeyAction({key:'Tab',mode:'ask',hasChildren:true}),'none');
});

test('问 AI 选员工：只选已配置 API 的，指定优先，未配置返回 null 不假装',()=>{
  const members=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
  const ready=m=>m.id!=='a';
  assert.deepEqual(readyMembers(members,ready).map(m=>m.id),['b','c']);
  assert.equal(pickAskMember(members,ready).id,'b');
  assert.equal(pickAskMember(members,ready,'c').id,'c');
  assert.equal(pickAskMember(members,ready,'a').id,'b'); // 指定的没配置就退到已配置的
  assert.equal(pickAskMember(members,()=>false),null);
  assert.equal(pickAskMember([],ready),null);
  assert.equal(pickAskMember(null,ready),null);
});

test('答案落盘字段：存想法/建待办（带日期）/加入记忆，标题截断',()=>{
  const idea=answerItemPayload('idea','怎么拆分镜','先分五段','2027-01-01');
  assert.equal(idea.kind,'idea');assert.equal(idea.title,'怎么拆分镜');assert.equal(idea.body,'先分五段');assert.equal(idea.memory,false);
  const todo=answerItemPayload('todo','怎么拆分镜','先分五段','2027-01-01');
  assert.equal(todo.kind,'todo');assert.equal(todo.date,'2027-01-01');
  const mem=answerItemPayload('memory','怎么拆分镜','先分五段','2027-01-01');
  assert.equal(mem.memory,true);
  assert.equal(answerItemPayload('idea','x'.repeat(200),'y').title.length,80);
  assert.equal(answerItemPayload('idea','  ','y').title,'AI 回答');
});

test('面包屑：根 + 子菜单层级 + 问 AI',()=>{
  assert.deepEqual(breadcrumbLabels([]),['命令面板']);
  assert.deepEqual(breadcrumbLabels(['剪分镜','交给 AI']),['命令面板','剪分镜','交给 AI']);
  assert.deepEqual(breadcrumbLabels([],'ask'),['命令面板','问 AI']);
  assert.deepEqual(breadcrumbLabels(['剪分镜'],true),['命令面板','剪分镜','问 AI']);
});
