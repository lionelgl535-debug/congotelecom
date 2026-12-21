const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const output=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'speedpay-test-'))+'/';
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 let p;
 try{
 const c=await b.newContext({viewport:{width:1366,height:880},reducedMotion:'reduce'});
 const errors=[];p=await c.newPage();p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{console.log('error',e.message);errors.push(e.message)});
 const shot=async n=>p.screenshot({path:output+n+'.png',fullPage:true});
 if(process.argv[2].startsWith('file:'))await c.setOffline(true);
 await p.goto(process.argv[2],{waitUntil:'domcontentloaded',timeout:30000});await p.evaluate(()=>document.fonts.ready);await shot('home');
 const click=async name=>p.click('[data-member="'+name+'"]:visible');
 const code=async()=>{await p.fill('[name=token]',await p.innerText('#previewCode'));await p.click('#checkCode .primary')};
 await click('register');await p.waitForSelector('#cityChoices option',{state:'attached'});
 assert.ok(await p.locator('#memberCountry option').count()>=240);assert.equal(await p.innerText('#dial'),'+242');
 await p.selectOption('#memberCountry','FR');assert.equal(await p.innerText('#dial'),'+33');await p.waitForSelector('#cityChoices option[value="Paris"]',{state:'attached'});assert.ok(await p.locator('#cityChoices option[value="Paris"]').count());
 await click('example');await shot('signup');await p.check('[name=reminders]');
 await p.click('#memberForm .primary');await p.fill('[name=token]','0000000');await p.click('#checkCode .primary');await p.waitForSelector('#memberError:not(:empty)');
 await code();await p.waitForSelector('.member-strip');
 for(let i=1;i<=7;i++){
   assert.equal(await p.inputValue('#subscriber'),'123456789');
   await p.click('#account .primary');await p.waitForSelector('#choose');assert.equal(await p.inputValue('#phone'),'06 123 45 67');
   await p.click('#choose .primary');await p.waitForSelector('#simulate');
   const total=await p.innerText('.total dd');assert.equal(total,i===6?'22 094 FCFA':'25 975 FCFA');console.log(i,total);
   if(i===6)await shot('discount');
   await p.click('#simulate');await p.waitForSelector('#receiptId');
   if(i===6){const [d]=await Promise.all([p.waitForEvent('download'),p.click('#receipt')]);await d.saveAs(output+'six.pdf')}
   await p.click('#restart');
   if(i===3){await p.reload();await p.waitForSelector('.member-strip')}
 }
 await p.click('#memberMenu');await p.waitForSelector('.rewards');await shot('dashboard');
 assert.ok((await p.innerText('.rewards')).includes('7'));assert.equal(await p.locator('.purchase').count(),7);
 await click('logout');await p.waitForSelector('.join-row');
 await p.setViewportSize({width:320,height:710});await shot('small');
 await click('login');await p.check('[name=via][value=phone]');await p.fill('[name=phoneInput]','061234567');await p.click('#memberForm .primary');await code();
 await p.waitForSelector('.member-strip');await p.click('#memberMenu');await p.waitForSelector('.rewards');assert.match(await p.innerText('.rewards'),/7/);
 await p.uncheck('#remindMe');await p.waitForTimeout(200);await click('logout');
 await p.waitForSelector('.join-row');await click('register');await shot('mobileform');
 await p.fill('[name=firstname]','Pierre');await p.fill('[name=lastname]','Test');await p.fill('#memberCity','Pointe-Noire');await p.fill('[name=phoneInput]','051234567');await p.check('[name=via][value=phone]');await p.click('#memberForm .primary');await code();await p.waitForSelector('.member-strip');assert.equal(await p.inputValue('#subscriber'),'');
 await p.click('#memberMenu');await click('delete');await click('erase');await p.waitForSelector('.join-row');
 await click('login');await p.fill('[name=email]','aline@example.com');await p.click('#memberForm .primary');await code();await p.waitForSelector('.member-strip');
 await p.click('#memberMenu');await p.waitForSelector('.rewards');assert.equal(await p.isChecked('#remindMe'),false);await p.click('#close');
 for(const width of [320,360,390,591,768,851,1366]){await p.setViewportSize({width,height:810});await p.waitForTimeout(90);assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);await p.click('#memberMenu');await p.waitForSelector('.rewards');assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth));await p.click('#close')}
 assert.deepEqual(errors,[]);console.log('Account and loyalty OK',p.url());
 }catch(e){console.error(e);if(p)console.log((await p.innerText('body')).slice(-620));process.exitCode=1}finally{await b.close()}
})();
