import {chromium} from 'playwright';
import {exerciseM07} from './m07-production-ui.mjs';
const b=await chromium.launch({channel:'msedge',headless:true});try{const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await p.goto('http://127.0.0.1:5198/');const r=await exerciseM07(p,'test-results/m07-r2/browser',{maskOpacity:.32});console.log('PASS R2隔离真实应用浏览器 '+r.passed+'项；正式5177保持R1');}finally{await b.close();}
