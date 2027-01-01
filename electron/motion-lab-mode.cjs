const path=require('node:path');
// 仅隔离测试窗口可省略业务桥接；普通开发/生产入口均保留原行为。
function isMotionLabMode(env){
 if(!env.IDEADROP_TEST_DATA||!(path.isAbsolute(env.IDEADROP_TEST_DATA)||path.win32.isAbsolute(env.IDEADROP_TEST_DATA))||!env.IDEADROP_DEV_URL)return false;
 try{const url=new URL(env.IDEADROP_DEV_URL);return url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.pathname==='/motion-lab.html'&&!url.username&&!url.password;}catch{return false;}
}
module.exports={isMotionLabMode};
