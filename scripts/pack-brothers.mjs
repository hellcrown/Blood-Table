
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
const root = new URL('../client/public/brothers/',import.meta.url);
const read = name=>readFileSync(new URL(name,root),'utf8');
const art = {};
for (const file of readdirSync(new URL('art/',root))) {
  if(!file.endsWith('.webp'))continue;
  const raw = readFileSync(new URL('art/'+file,root));
  art[file.slice(0,-5)]='data:image/webp;base64,'+raw.toString('base64');
}
let css=read('cinema.css').replace(/url\(art\/(\w+)\.webp\)/g,(_,key)=>{
  if(!art[key])throw new Error('Missing image '+key);
  return 'url('+art[key]+')';
});
let page=read('index.html')
  .replace('<link rel="stylesheet" href="cinema.css">',()=>'<style>'+css+'</style>')
  .replace('<a href="/">‹　返回游戏大厅</a>','<span>离线放映</span>')
  .replace(/<script (?:async )?src="([^"]+)"><\/script>/g,(_,name)=>{
    let js=read(name);
    if(name==='story.js')js=js.replace(/function artwork\(key\)[^\n]*/,()=>`const artData=${JSON.stringify(art)};\nfunction artwork(key){return artData[key]}`);
    return '<script>'+js.replaceAll('</script>','<\\/script>')+'</script>';
  });
if (page.includes('src="art/')||page.includes('href="../')||!page.includes('const artData='))throw new Error('Offline bundle still has external dependencies');
const out=new URL('../rulebook/兄弟-散场以后.html',import.meta.url);
writeFileSync(out,page,'utf8');
console.log('已生成单文件游戏',decodeURIComponent(out.pathname), (Buffer.byteLength(page)/1024/1024).toFixed(2)+' MiB');
