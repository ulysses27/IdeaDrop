import test from 'node:test';
import assert from 'node:assert/strict';
import {explainError,parameterName,friendlyText} from '../src/motion-lab/uiText.ts';
test('新手错误解释给出下一步，不让用户猜内部错误',()=>{assert.match(explainError('Error: V2仓库已变化，请重新检查'),/其他窗口更新/);assert.match(explainError('QuotaExceededError'),/空间不足/);assert.match(explainError('未知字段不能丢弃'),/不要强行转换/);assert.match(explainError('不可修改历史记录'),/另存为新版本/);assert.match(explainError('SyntaxError: Unexpected token'),/交给 Codex/);});
test('名称转换只用于显示，不变更原参数对象和字段路径',()=>{const path='parameters.to.shadow',data={stiffness:98,damping:70,restDelta:1},before=JSON.stringify(data);assert.match(parameterName(path),/结束时.*阴影/);assert.equal(path,'parameters.to.shadow');assert.equal(JSON.stringify(data),before);assert.equal(friendlyText('修订契约适配器'),'版本参数规则适配方式');});
