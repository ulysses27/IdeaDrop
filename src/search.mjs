// 拼音搜索 + 相关度排序（纯逻辑，可单测）。
// 轻量方案：GB2312 字表（pinyin-data.mjs，约 48KB）+ 结果缓存预计算索引，无第三方依赖。
// 支持：原文子串、全拼子串（suishouji）、首字母子串（ssj）；多音字补常见异读。
import {PINYIN_CHARS,PINYIN_READINGS} from './pinyin-data.mjs';

const READINGS=PINYIN_READINGS.split(' ');
const CHAR_PINYIN=new Map();
for(let i=0;i<PINYIN_CHARS.length;i++)CHAR_PINYIN.set(PINYIN_CHARS[i],READINGS[i]);
// 常见多音字异读（主读在字表里，这里只补搜索时也应命中的读法）
const ALT={
  重:['chong'],行:['hang'],乐:['yue'],长:['zhang'],还:['hai'],都:['du'],为:['wei'],
  着:['zhao','zhuo'],得:['dei'],地:['di'],的:['di'],了:['liao'],没:['mo'],觉:['jiao'],
  调:['diao'],强:['jiang'],参:['shen'],差:['chai','ci'],藏:['zang'],曾:['zeng'],
  单:['shan'],弹:['dan'],倒:['dao'],会:['kuai'],角:['jue'],解:['xie'],劲:['jing'],
  绿:['lu'],落:['lao'],埋:['man'],脉:['mo'],秘:['bi'],模:['mu'],迫:['pai'],
  朴:['piao'],奇:['ji'],盛:['cheng'],省:['xing'],识:['zhi'],似:['shi'],熟:['shou'],
  数:['shuo'],率:['shuai'],拓:['ta'],屯:['zhun'],削:['xue'],校:['jiao'],血:['xie'],
  叶:['xie'],载:['zai'],择:['zhai'],涨:['zhang'],朝:['chao'],折:['she'],只:['zhi'],
  种:['zhong'],转:['zhuan'],卡:['qia'],薄:['bo'],便:['pian'],场:['chang'],称:['chen'],
  乘:['sheng'],冲:['chong'],创:['chuang'],大:['dai'],担:['dan'],斗:['dou'],恶:['wu'],
  佛:['fu'],盖:['ge'],勾:['gou'],冠:['guan'],龟:['jun'],巷:['xiang'],荷:['he'],
  吓:['xia'],糊:['hu'],混:['hun'],系:['ji'],纪:['ji'],价:['jie'],夹:['jia'],
  见:['xian'],降:['xiang'],卷:['juan'],壳:['qiao'],咳:['ke'],括:['kuo'],勒:['le'],
  露:['lou'],蔓:['wan'],冒:['mo'],蒙:['meng'],靡:['mi'],泌:['bi'],缪:['miao','mu'],
  磨:['mo'],娜:['na'],呢:['ni'],尿:['sui'],弄:['long'],疟:['yue'],喷:['pen'],
  片:['pian'],漂:['piao'],撇:['pie'],屏:['bing'],曝:['pu'],栖:['xi'],妻:['qi'],
  铅:['yan'],悄:['qiao'],翘:['qiao'],切:['qie'],亲:['qing'],区:['ou'],雀:['qiao'],
  任:['ren'],撒:['sa'],塞:['sai'],散:['san'],丧:['sang'],色:['shai'],刹:['sha'],
  厦:['xia'],杉:['sha'],扇:['shan'],少:['shao'],舍:['she'],谁:['shui'],沈:['chen'],
  石:['dan'],拾:['she'],食:['si'],氏:['zhi'],说:['shui','yue'],伺:['ci'],宿:['xiu'],
  苔:['tai'],汤:['shang'],趟:['tang'],提:['di'],挑:['tiao'],帖:['tie'],吐:['tu'],
  万:['mo'],王:['wang'],尾:['yi'],尉:['yu'],吾:['yu'],洗:['xian'],戏:['hu'],
  纤:['qian'],邪:['ye'],畜:['xu'],咽:['ye','yan'],耶:['ye'],衣:['yi'],遗:['wei'],
  饮:['yin'],佣:['yong'],与:['yu'],吁:['xu'],员:['yun'],约:['yao'],钥:['yao'],
  脏:['zang'],扎:['zha'],粘:['nian'],挣:['zheng'],综:['zeng'],钻:['zuan'],作:['zuo'],
  空:['kong'],累:['lei'],凉:['liang'],难:['nan'],宁:['ning'],相:['xiang'],应:['ying'],
  要:['yao'],燕:['yan'],正:['zheng'],干:['gan'],更:['geng'],观:['guan'],好:['hao'],
  号:['hao'],和:['huo','hu'],划:['hua'],假:['jia'],间:['jian'],将:['jiang'],教:['jiao'],
  结:['jie'],尽:['jin'],禁:['jin'],量:['liang'],发:['fa'],
};

const indexCache=new Map();
const CACHE_MAX=8000;
export const INDEX_MAX_CHARS=4000; // 拼音索引只建前 4000 字（防 20 万字笔记建索引卡住）；原文子串走全文，见 matchScore
// 原文全文小写缓存（#10）：长笔记深处关键词可搜；indexOf 便宜，不建拼音索引。
const rawCache=new Map();
function rawLower(text){
 const key=String(text||'');
 let hit=rawCache.get(key);
 if(hit===undefined){
  hit=key.toLowerCase();
  if(rawCache.size>=CACHE_MAX)rawCache.delete(rawCache.keys().next().value);
  rawCache.set(key,hit);
 }
 return hit;
}
// 预计算一条文本的搜索索引：原文小写、全拼串、首字母串、每字拼音区间（供高亮映射）。
export function searchIndex(text){
  const key=String(text||'').slice(0,INDEX_MAX_CHARS);
  let hit=indexCache.get(key);
  if(hit)return hit;
  const lower=key.toLowerCase();
  let full='',initials='';
  const spans=[]; // {charIndex,start,end} 全拼串中每字的区间
  const altFulls=new Set(),altInitials=new Set();
  let altVariants=[''],altInitVariants=[''];
  for(let i=0;i<key.length;i++){
    const ch=key[i],py=CHAR_PINYIN.get(ch);
    if(py){
      spans.push({charIndex:i,start:full.length,end:full.length+py.length});
      full+=py;initials+=py[0];
      const alts=ALT[ch]||[];
      if(alts.length&&altVariants.length<8){
        const next=[],nextInit=[];
        for(const v of altVariants){next.push(v+py);for(const a of alts)next.push(v+a);}
        for(const v of altInitVariants){nextInit.push(v+py[0]);for(const a of alts)nextInit.push(v+a[0]);}
        altVariants=next.slice(0,8);altInitVariants=nextInit.slice(0,8);
      }else{
        altVariants=altVariants.map(v=>v+py);
        altInitVariants=altInitVariants.map(v=>v+py[0]);
      }
    }else{
      const c=ch.toLowerCase();
      if(/[a-z0-9]/.test(c)){spans.push({charIndex:i,start:full.length,end:full.length+1});full+=c;initials+=c;
        altVariants=altVariants.map(v=>v+c);altInitVariants=altInitVariants.map(v=>v+c);}
    }
  }
  for(const v of altVariants)if(v!==full)altFulls.add(v);
  for(const v of altInitVariants)if(v!==initials)altInitials.add(v);
  hit={text:key,lower,full,initials,spans,altFulls:[...altFulls],altInitials:[...altInitials]};
  if(indexCache.size>=CACHE_MAX)indexCache.delete(indexCache.keys().next().value);
  indexCache.set(key,hit);
  return hit;
}
export const pinyinOf=text=>{const ix=searchIndex(text);return {full:ix.full,initials:ix.initials};};

const isLatinToken=t=>/^[a-z0-9]+$/.test(t);
// 单 token 对单字段的命中分：0=不命中。标题权重由调用方乘。
function tokenScore(token,ix,raw){
  let best=0;
  const at=(raw??ix.lower).indexOf(token); // 原文子串查全文，长笔记深处也可命中（#10）
  if(at===0)best=Math.max(best,100);
  else if(at>0)best=Math.max(best,70);
  if(isLatinToken(token)){
    if(ix.full===token)best=Math.max(best,90);
    else if(ix.full.startsWith(token))best=Math.max(best,80);
    else if(ix.full.includes(token))best=Math.max(best,55);
    else if(ix.altFulls.some(f=>f.includes(token)))best=Math.max(best,50);
    if(ix.initials===token)best=Math.max(best,85);
    else if(ix.initials.startsWith(token))best=Math.max(best,75);
    else if(token.length>=2&&ix.initials.includes(token))best=Math.max(best,45);
    else if(token.length>=2&&ix.altInitials.some(f=>f.includes(token)))best=Math.max(best,42);
  }
  return best;
}
// fields: [{text,weight}]，标题 weight 高（如 3），正文 1。任一 token 不命中返回 -1。
export function matchScore(query,fields){
  const tokens=String(query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!tokens.length)return 0;
  const indexes=(fields||[]).filter(f=>f&&f.text).map(f=>({ix:searchIndex(f.text),raw:rawLower(f.text),weight:f.weight||1}));
  if(!indexes.length)return -1;
  let total=0;
  for(const token of tokens){
    let best=0;
    for(const {ix,raw,weight} of indexes)best=Math.max(best,tokenScore(token,ix,raw)*weight);
    if(!best)return -1;
    total+=best;
  }
  return total;
}
export const matchesQuery=(query,fields)=>matchScore(query,fields)>=0;

// 高亮区间：原文命中标原文，拼音/首字母命中映射回对应汉字区间。返回 [[start,end],...] 已合并。
export function highlightRanges(text,query){
  const str=String(text||'');
  const tokens=String(query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!str||!tokens.length)return [];
  const ix=searchIndex(str),ranges=[],raw=rawLower(str);
  for(const token of tokens){
    let from=0;
    while(true){
      const at=raw.indexOf(token,from);
      if(at<0)break;
      ranges.push([at,at+token.length]);from=at+Math.max(1,token.length);
    }
    if(isLatinToken(token)&&ranges.length===0){
      // 全拼命中：找拼音串区间覆盖的汉字
      const at=ix.full.indexOf(token);
      if(at>=0){
        const covered=ix.spans.filter(sp=>sp.end>at&&sp.start<at+token.length);
        if(covered.length)ranges.push([covered[0].charIndex,covered.at(-1).charIndex+1]);
      }else if(token.length>=2){
        const iat=ix.initials.indexOf(token);
        if(iat>=0&&ix.spans[iat]&&ix.spans[iat+token.length-1])
          ranges.push([ix.spans[iat].charIndex,ix.spans[iat+token.length-1].charIndex+1]);
      }
    }
  }
  ranges.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const r of ranges){
    const last=merged.at(-1);
    if(last&&r[0]<=last[1])last[1]=Math.max(last[1],r[1]);
    else merged.push([...r]);
  }
  return merged;
}
