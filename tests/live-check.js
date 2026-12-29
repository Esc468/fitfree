const puppeteer=require('puppeteer-core');
const EDGE='C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL='https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:EDGE,headless:'new',args:['--no-sandbox']});
const p=await b.newPage();const errs=[];const bad=[];
p.on('pageerror',e=>errs.push(e.message));
p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url().slice(0,110));});
await p.setViewport({width:1000,height:860});
await p.goto(URL,{waitUntil:'networkidle2',timeout:60000});await sleep(1200);
const r=await p.evaluate(()=>({title:document.title,view:!!document.querySelector('#view'),
cards:document.querySelectorAll('.card').length,
topbar:!!document.querySelector('.topbar'),
hash:(location.hash='#ex/squat-bw'),body:document.body.innerText.slice(0,90)}));
await sleep(900);
const demo=await p.evaluate(()=>{const c=document.querySelector('#sheet-root .demo-card');return{card:!!c,id:c&&c.getAttribute('data-demo'),joints:c?c.querySelectorAll('[data-joint]').length:0,label:c&&c.querySelector('[data-ref="label"]').textContent};});
console.log('页面:',JSON.stringify(r));
console.log('示范:',JSON.stringify(demo));
console.log('4xx/5xx:',bad.length?bad.slice(0,6):'无');
console.log('错误:',errs.length?errs.slice(0,6):'无');
await b.close();process.exit(r.title.indexOf('FitFree')>=0&&demo.card&&demo.joints===10?0:1);})().catch(e=>{console.error(e);process.exit(2)});
