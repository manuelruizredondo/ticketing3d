import fs from 'node:fs'
import path from 'node:path'
const read=f=>fs.readFileSync('../public/camp-nou/'+f,'utf8')
const uri=(file,type)=>'data:'+type+';base64,'+fs.readFileSync('../public/camp-nou/assets/'+file).toString('base64')
const pics=Object.fromEntries(fs.readdirSync('../public/camp-nou/assets').filter(n=>n.endsWith('.webp')).map(n=>[path.parse(n).name,uri(n,'image/webp')]))
pics.intro=uri('intro.mp4','video/mp4')
const css=read('style.css').replaceAll('assets/dmsans.woff2',uri('dmsans.woff2','font/woff2'))
const js='window.CAMP_ASSETS='+JSON.stringify(pics)+';\n'+read('selector.js').replace(/<\/script/gi,'<\\/script')
const licenses=['three','dmsans'].map(n=>read('assets/'+n+'-license.txt')).join('\n').replaceAll('--','—')
const html=read('index.html').replace(/<link rel="preload"[^>]+>/,'')
 .replaceAll('assets/fcb.svg',uri('fcb.svg','image/svg+xml'))
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
 .replace('<script src="selector.js" defer></script>',()=>'<script>'+js+'</script>\n<!--\n'+licenses+'\n-->')
fs.writeFileSync(process.argv[2]||'Camp-Nou.html',html)
