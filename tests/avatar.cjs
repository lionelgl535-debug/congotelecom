const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.argv[2]||require('node:url').pathToFileURL(path.resolve('index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
   const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(15000);
   if(url.startsWith('file:'))await p.context().setOffline(true);
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
   const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})};
   const action=name=>p.locator('[data-member="'+name+'"]:visible').first().click();
   const menu=p.locator('#memberMenu');
   async function loggedOut(){
     await p.waitForSelector('.join-row');
     assert.equal(await menu.isVisible(),false);
     assert.equal(await p.locator('.member-divider').isVisible(),false);
     assert.equal(await menu.locator('img').count(),0);
   }
   async function confirm(){
     await p.click('#memberForm .primary');
     await p.fill('[name=token]',await p.innerText('#previewCode'));
     await p.click('#checkCode .primary');
     await menu.waitFor({state:'visible'});
   }
   const file=async color=>{
     const src=await p.evaluate(c=>{
       const canvas=document.createElement('canvas');canvas.width=540;canvas.height=320;
       const ctx=canvas.getContext('2d');
       ctx.fillStyle=c;ctx.fillRect(0,0,540,320);
       ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(270,110,55,0,2*Math.PI);ctx.fill();
       ctx.beginPath();ctx.arc(270,320,114,Math.PI,2*Math.PI);ctx.fill();
       return canvas.toDataURL('image/png').split(',')[1];
     },color);
     return {name:'sample.png',mimeType:'image/png',buffer:Buffer.from(src,'base64')};
   };
   async function choose(color){
     const [picker]=await Promise.all([p.waitForEvent('filechooser'),action('pickPhoto')]);
     await picker.setFiles(await file(color));
     await p.waitForSelector('[data-member=savePhoto]');
   }
   await loggedOut();await shot('anon');
   await action('register');await action('example');await confirm();
   await p.click('.member-strip');await p.waitForSelector('#portrait');
   await p.setInputFiles('#profilePhoto',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')});
   await p.waitForSelector('#photoStatus:not(:empty)');
   await choose('#006ca9');await action('savePhoto');
   await p.waitForSelector('#memberMenu img',{state:'attached'});
   const src=await menu.locator('img').getAttribute('src');
   assert.ok(src.startsWith('data:image/jpeg;base64,'));
   await p.waitForFunction(()=>document.querySelector('#memberMenu img')?.naturalWidth===256);
   await shot('profile');
   await action('logout');await loggedOut();
   await action('login');await p.fill('[name=email]','aline@example.com');await confirm();
   assert.equal(await menu.locator('img').getAttribute('src'),src);
   for(const width of [320,390,591,768,851,1366]){
     await p.setViewportSize({width,height:850});await p.waitForTimeout(100);
     assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
     assert.ok(await menu.isVisible());
     assert.equal(await menu.locator('svg').isVisible(),false);
     await menu.click();await p.waitForSelector('#portrait img');
     assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));
     await p.click('#close');
   }
   await menu.click();await choose('#ee7300');await p.click('dialog [data-member=profile]');
   assert.equal(await p.getAttribute('#portrait img','src'),src);
   await choose('#ee7300');await action('savePhoto');
   await p.waitForFunction(first=>document.querySelector('#memberMenu img')?.src!==first,src);
   const second=await menu.locator('img').getAttribute('src');
   assert.ok(second&&second!==src);await shot('desktop-profile');
   await p.reload({waitUntil:'domcontentloaded',timeout:60000});await menu.waitFor({state:'visible'});
   assert.equal(await menu.locator('img').getAttribute('src'),second);
   await menu.click();await action('removePhoto');await menu.locator('img').waitFor({state:'detached'});
   await p.reload({waitUntil:'domcontentloaded',timeout:60000});await menu.waitFor({state:'visible'});
   assert.equal(await menu.locator('img').count(),0);await menu.click();await action('logout');await loggedOut();
   assert.deepEqual(errors,[]);console.log('Avatar lifecycle, guest navigation and responsive checks passed',p.url());
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,360),err.stack?.split('\n').find(s=>s.includes('avatar.cjs')));process.exitCode=1});
