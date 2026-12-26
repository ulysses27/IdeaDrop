import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
test('隔离动效窗口只接受绝对测试目录和明确的本机动效页',()=>{const {isMotionLabMode}=require('../electron/motion-lab-mode.cjs');assert.equal(isMotionLabMode({IDEADROP_TEST_DATA:'C:/isolated/test',IDEADROP_DEV_URL:'http://127.0.0.1:5187/motion-lab.html'}),true);for(const env of [{IDEADROP_DEV_URL:'http://127.0.0.1:5187/motion-lab.html'},{IDEADROP_TEST_DATA:'relative',IDEADROP_DEV_URL:'http://127.0.0.1:5187/motion-lab.html'},{IDEADROP_TEST_DATA:'C:/isolated/test',IDEADROP_DEV_URL:'https://other.invalid/motion-lab.html'},{IDEADROP_TEST_DATA:'C:/isolated/test',IDEADROP_DEV_URL:'http://127.0.0.1:5187/'},{IDEADROP_TEST_DATA:'C:/isolated/test',IDEADROP_DEV_URL:'bad'},{}])assert.equal(isMotionLabMode(env),false);});
