import {chromium} from 'playwright-core'
import sp from '@sparticuz/chromium'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const source=await readFile(process.argv[2]+'/src/Layout.jsx','utf8')
const body=source.slice(source.indexOf('function lens(ctx,v){'),source.indexOf('function Eclipse(){')).trim()
const browser=await chromium.launch({executablePath:await sp.executablePath(),headless:true,args:[...sp.args,'--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:490,height:400}})
 await page.setContent('<body style="background:#111522;margin:20px;color:#DCE3EF;font:14px Arial"><div style="display:flex;gap:10px;align-items:center">'+[0,.25,.5,.75,1].map((v,i)=>'<section><canvas width="354" height="222" style="width:80px;height:50px" id="c'+i+'"></canvas><div>'+v+'</div></section>').join('')+'</div><canvas id="large" width="354" height="222" style="width:354px;height:222px;margin:20px 0"></canvas></body>')
 const stats=await page.evaluate(src=>{
  const draw=new Function(src+';return lens')()
  let vals=[0,.25,.5,.75,1].map((v,i)=>{
    const canvas=document.getElementById('c'+i),ctx=canvas.getContext('2d')
    ctx.setTransform(3,0,0,3,0,0);draw(ctx,v)
    const im=ctx.getImageData(0,0,354,222).data
    let warm=0
    for(let j=0;j<im.length;j+=4) if(im[j]>190&&im[j+1]>110&&im[j]-im[j+2]>45&&im[j+3]>100)warm++
    return {v,warm}
  })
  const l=document.getElementById('large').getContext('2d');l.setTransform(3,0,0,3,0,0);draw(l,.5)
  return vals
 },body)
 console.log(stats)
 assert(stats.every(x=>x.warm>60),'warm glow present across every animation state')
 await page.screenshot({path:'/tmp/hv-eclipse-preview.png'})
 console.log('PASS: cinco estágios do eclipse renderizados, luz dourada visível inclusive durante a fase central e modo escuro')
}finally{await browser.close()}
