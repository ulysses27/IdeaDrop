// 仅试用服务器显式启用；不改变vite.config.ts或正式入口。
export function m07R2PreviewPlugin(){return {name:'m07-r2-isolated-preview',enforce:'pre',resolveId(source,importer){
 if(source==='./motion/m07Production'&&importer?.replaceAll('\\','/').endsWith('/src/App.tsx'))return '\0m07-r2-production';return null;
},load(id){if(id==='\0m07-r2-production')return "export {m07R2PreviewParameters as m07ProductionParameters} from '/src/motion-lab/m07R2.ts';";},transformIndexHtml(html){return html.replace('<title>IdeaDrop 工作台</title>','<title>IdeaDrop · M07 R2待验收（隔离试用）</title>');}};}
