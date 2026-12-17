'use strict';
const $ = s => document.querySelector(s);
const flow = $('#flow'), dialog = $('dialog');
const offers = [[12,15000],[60,25000],[100,35000],[220,45000]];
let en = false, step = 0, subscriber = '', phone = '', offer = null, reference = '', date = '';
const t = (fr,eng) => en ? eng : fr;
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const formattedAmount = n => n.toLocaleString(en?'en-US':'fr-FR').replace(/[\u202f\xa0]/g,' ');
const money = n => formattedAmount(n)+' FCFA';
const network = () => phone.startsWith('06') ? 'MTN MoMo' : 'Airtel Money';
// Demo only. Use the normalized identifier to repeat a simulated choice locally.
function simulatedOffer(number){
  let index=0;
  for(const char of number) index=(index*31+char.charCodeAt(0))%offers.length;
  return offers[index];
}
const durations = [1,2,3];
let months = 1;
const durationLabel = n => n+' '+t('mois',n===1?'month':'months');
const amount = () => offer[1]*months;
const pricePeriod = () => months===1?t('par mois','per month'):t('pour ','for ')+durationLabel(months);
function operatorFees(subtotal){
  const fixed = subtotal < 10000 ? 50 : 100;
  const fees = Math.ceil(subtotal*35/1000) + fixed;
  return {fees,total:subtotal+fees};
}
const plan = () => 'Speed Family '+offer[0];
const numberLabel = () => t('Numéro d’abonnement','Subscription number');
const forgot = () => t('Numéro d’abonnement oublié ?','Forgot your subscription number?');
const prettyPhone = () => phone.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4');
const providerLogo = mtn => '<img src="assets/'+(mtn?'mtn.png':'airtel.jpg')+'" width="32" height="32" alt="">';
function translate(){
  document.documentElement.lang=en?'en':'fr';
  document.title=t('Réabonnement','Renewal')+' Congo Telecom';
  $('#languageText').textContent=en?'EN':'FR';
  $('#language').setAttribute('aria-label',t('Langue','Language'));
  $('#help span').textContent=t('Besoin d’aide ?','Need help?');
  $('#help').setAttribute('aria-label',$('#help span').textContent);
  $('#close').setAttribute('aria-label',t('Fermer','Close'));
  $('#progress').setAttribute('aria-label',t('Étapes','Steps'));
}
function render(focus=true){
  const names = en ? ['Account','Plan','Payment'] : ['Abonnement','Offre','Paiement'];
  $('#progress').innerHTML = names.map((n,i)=>'<li class="'+(step>i?'done':step===i?'active':'')+'"><button type="button" data-go="'+i+'" '+(i>=step||step===3?'disabled ':'')+(i===step?'aria-current="step"':'')+'><span class="step">'+(step>i?icon('check'):i+1)+'</span>'+n+'</button></li>').join('');
  $('.panel').classList.toggle('compact',step!==0);
  flow.innerHTML=[account,choose,review,completed][step]();
  if(step===0) $('#subscriber').value=subscriber;
  if(step===1){$('#phone').value=prettyPhone(); updateProvider()}
  if(focus){
    $('h2').focus({preventScroll:true});
    if($('.card').getBoundingClientRect().top<0) $('.card').scrollIntoView({block:'start'});
  }
}
function account(){return `
<h2 tabindex="-1">${t('Réabonnez-vous','Renew your plan')}</h2>
<form id="account" novalidate>
<label for="subscriber">${numberLabel()}</label>
<input id="subscriber" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="${t('saisissez votre numéro d’abonnement','enter your subscription number')}" aria-describedby="formatHint error" required>
<span class="sr-only" id="formatHint">${t('9 lettres ou chiffres','9 letters or digits')}</span>
<p class="error" id="error" role="alert"></p>
<button class="link forgot" type="button" data-modal="forgot">${icon('question')}${forgot()}</button>
<button class="primary" type="submit">${t('Continuer','Continue')}</button>
<p class="privacy">${icon('lock')}${t('Vos données sont confidentielles.','Your data is confidential.')}</p>
</form>`}
function choose(){return `
<h2 tabindex="-1">${t('Votre forfait','Your plan')}</h2>
<p class="lead">${t('N° d’abonnement','Subscription number')} <strong>${subscriber}</strong></p>
<section class="offer" aria-labelledby="planName">
  <h3 class="offer-name" id="planName">${plan()}</h3>
  <div class="offer-price" aria-live="polite" aria-atomic="true">
    <strong><span id="planAmount">${formattedAmount(amount())}</span><sup> FCFA</sup></strong>
    <small id="pricePeriod">${pricePeriod()}</small>
  </div>
  <p class="offer-speed">${t('CAPACITÉ :','SPEED:')} ${offer[0]} Mbps</p>
</section>
<form id="choose" novalidate>
<div class="duration between">
  <label for="duration">${t('Durée du réabonnement','Renewal period')}</label>
  <div class="duration-select">
    <select id="duration" name="duration">${durations.map(n=>`<option value="${n}" ${n===months?'selected':''}>${durationLabel(n)}</option>`).join('')}</select>
    ${icon('down')}
  </div>
</div>
<label for="phone">${t('Numéro Mobile Money','Mobile Money number')}</label>
<div class="field phone"><span class="prefix">+242</span><input id="phone" type="tel" inputmode="tel" autocomplete="off" placeholder="06 123 45 67" aria-describedby="operator error" required></div>
<p class="error" id="error" role="alert"></p>
<div class="providers" id="operator">
  <span id="mtn">${providerLogo(true)}MTN MoMo</span><i class="divider"></i>
  <span id="airtel">${providerLogo(false)}Airtel Money</span>
</div>
<p id="detected" class="sr-only" role="status"></p>
<button class="primary" type="submit">${t('Voir le récapitulatif','Review renewal')}</button>
<button type="button" class="link secondary" data-go="0">${t('Modifier le numéro d’abonnement','Change subscription number')}</button>
</form>`}
function rows(){
 const subtotal=amount();
 const {fees,total}=operatorFees(subtotal);
 return [
   [numberLabel(),subscriber],
   [network(),'+242 '+prettyPhone()],
   [t('Abonnement','Subscription')+' · '+durationLabel(months),money(subtotal)],
   [t('Frais','Fees'),money(fees)],
   [t('Total estimé','Estimated total'),money(total)]
 ];
}
const receiptTitle = id => t('Reçu n° ','Receipt No. ')+id;
const receiptId = (series,n) => 'SP-'+series+'-'+String(n).padStart(6,'0');
const receiptNotice = () => t('Spécimen · Aucun paiement effectué','Sample · No payment made');
const storageError = () => t('Le registre local est indisponible. Autorisez le stockage dans ce navigateur et réessayez.','Local records are unavailable. Allow storage in this browser and try again.');

// A read/write transaction serializes numbering across tabs. Never store customer identifiers.
async function receiptRegister(record,number){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('speedpay-demo-receipts',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('receipts',{autoIncrement:true});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('Storage blocked'));
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('receipts',record?'readwrite':'readonly');
   const store=tx.objectStore('receipts');
   let result;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(tx.error);
   if(!record){
    const read=store.get(number);
    read.onsuccess=()=>{result=read.result};
    return;
   }
   const first=store.get('series');
   first.onsuccess=()=>{
    const series=first.result ?? crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0').toUpperCase();
    if(!first.result)store.add(series,'series');
    const add=store.add({...record,series});
    add.onsuccess=()=>{result=receiptId(series,add.result)};
   };
  });
 }finally{db.close()}
}

let saving=false;
async function completeRenewal(){
 if(saving)return;
 saving=true;
 const created=new Date().toLocaleString('fr-FR',{timeZone:'Africa/Brazzaville'});
 const record={created,speed:offer[0],months,operator:network(),total:operatorFees(amount()).total};
 $('#flow').inert=true;
 $('#progress').inert=true;
 $('#language').disabled=true;
 try{
  reference=await receiptRegister(record);
  date=created;
  step=3;
 }catch{
  $('#saveStatus').textContent=storageError();
 }finally{
  saving=false;
  $('#flow').inert=false;
  $('#progress').inert=false;
  $('#language').disabled=false;
 }
 if(step===3)render();
}
function lookupForm(){
 return `<form id="lookup">
  <p>${t('Seuls les reçus créés dans ce navigateur sont consultables.','Only receipts created in this browser are available.')}</p>
  <label for="receiptNumber">${t('Numéro du reçu','Receipt number')}</label>
  <div class="field"><input id="receiptNumber" type="text" autocomplete="off" spellcheck="false" placeholder="SP-XXXXXXXX-000001" required></div>
  <button type="submit" class="primary">${t('Rechercher','Search')}</button>
  <p id="lookupStatus" role="status"></p>
 </form>`;
}
async function findReceipt(form){
 const id=form.querySelector('input').value.trim().toUpperCase();
 const output=form.querySelector('#lookupStatus');
 const match=/^SP-[0-9A-F]{8}-([0-9]{6,15})$/.exec(id);
 const number=match?Number(match[1]):0;
 const button=form.querySelector('button');
 button.disabled=true;
 try{
  const row=number && await receiptRegister(null,number);
  if(!row||receiptId(row.series,number)!==id){
   output.textContent=t('Aucun reçu trouvé dans ce navigateur.','No matching receipt in this browser.');
   return;
  }
  output.textContent=[receiptTitle(id),row.created+' (Brazzaville)','Speed Family '+row.speed+' · '+durationLabel(row.months),row.operator+' · '+money(row.total),receiptNotice()].join('\n');
 }catch{output.textContent=storageError()}
 finally{button.disabled=false}
}

function review(){return `
<h2 tabindex="-1">${t('Récapitulatif','Renewal summary')}</h2>
<div class="summary between"><div><strong>${plan()}</strong><small>${offer[0]} Mb/s · ${t('Internet illimité','Unlimited internet')}</small></div><button class="link" data-go="1">${t('Modifier','Edit')}</button></div>
<dl>${rows().map(([k,v],i)=>`<div class="${i===4?'total':''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
<p class="note">${t('Cette simulation ne débite aucun compte et ne renouvelle pas votre abonnement.','This simulation will not charge your account or renew your subscription.')}</p>
<button class="primary" id="simulate">${t('Simuler le paiement','Simulate payment')}</button>
<p id="saveStatus" role="alert" class="error"></p>`}
function completed(){return `
<div class="success"><div class="mark">${icon('check')}</div>
<h2 tabindex="-1">${t('Simulation terminée','Simulation complete')}</h2>
<p class="note">${t('Aucun débit ni réabonnement réel n’a été effectué.','No payment or renewal has been made.')}</p>
<div class="summary"><strong>${money(operatorFees(amount()).total)}</strong><small>${plan()} · ${durationLabel(months)} · ${network()}</small><small id="receiptId">${receiptTitle(reference)}</small></div>
<button class="primary" id="receipt">${icon('download')}${t('Télécharger le reçu PDF','Download PDF receipt')}</button>
<p id="pdfStatus" role="status" class="error"></p>
<button class="link secondary" data-modal="lookup">${t('Retrouver un reçu','Find a receipt')}</button>
<button class="link secondary" id="restart">${t('Nouvelle simulation','New simulation')}</button></div>`}
function recoveryForm(){
 return `
 <form id="recovery" novalidate>
   <p class="recovery-intro">${t('Renseignez le numéro de téléphone associé à votre abonnement.','Enter the phone number linked to your subscription.')}</p>
   <label for="recoveryPhone">${t('Votre numéro de téléphone','Your phone number')}</label>
   <div class="field phone">
     <span class="prefix" id="recoveryPrefix">+242</span>
     <input id="recoveryPhone" type="tel" inputmode="tel" autocomplete="off" placeholder="06 808 60 81" aria-describedby="recoveryPrefix recoveryError" required>
   </div>
   <p class="error" id="recoveryError" role="alert"></p>
   <button class="primary" type="submit">${t('Retrouver mon numéro','Find my subscription number')}</button>
 </form>
 <p class="recovery-help">${t('Si vous ne vous souvenez pas du numéro de téléphone, contactez le','If you can’t remember the phone number, call')} <a href="tel:2222">2222</a>.</p>`;
}
function openModal(type){
  const support='<p>'+t('Appelez le service client de Congo Telecom au ','Call Congo Telecom customer service on ')+'<a href="tel:2222">2222</a> '+t('ou écrivez à','or email')+' <a href="mailto:serviceclients@congotelecom.cg">serviceclients@congotelecom.cg</a>.</p>';
  const contents={
    help:[t('Besoin d’aide ?','Need help?'),support+'<button class="link" data-modal="forgot">'+forgot()+'</button><button class="link lookup-link" data-modal="lookup">'+t('Retrouver un reçu','Find a receipt')+'</button>'],
    lookup:[t('Retrouver un reçu','Find a receipt'),lookupForm()],
    forgot:[forgot(),recoveryForm()]
  };
  const [title,body]=contents[type];
  dialog.classList.toggle('recovery-modal',type==='forgot');
  $('#modalBody').innerHTML='<h2 id="dialogTitle" tabindex="-1">'+title+'</h2>'+body;
  if(!dialog.open)dialog.showModal();
  $('#dialogTitle').focus();
}
function cleanPhone(value){return value.replace(/[\s().-]/g,'').replace(/^(?:\+242|00242|242)/,'')}
function updateProvider(){
 const value=cleanPhone($('#phone').value);
 const mtn=/^06/.test(value),airtel=/^0[45]/.test(value);
 $('#mtn').classList.toggle('detected',mtn);
 $('#airtel').classList.toggle('detected',airtel);
 const name=mtn?'MTN MoMo':airtel?'Airtel Money':'';
 const status=name?t('Opérateur détecté, ','Detected operator, ')+name:'';
 if($('#detected').textContent!==status)$('#detected').textContent=status;
}
function invalid(input,message){
 input.setAttribute('aria-invalid','true');
 input.form.querySelector('.error').textContent=message;
 input.focus();
}
dialog.addEventListener('input',e=>{
 if(e.target.id!=='recoveryPhone')return;
 e.target.removeAttribute('aria-invalid');
 $('#recoveryError').textContent='';
});
dialog.addEventListener('submit',e=>{
 if(e.target.id==='lookup'){e.preventDefault();findReceipt(e.target);return}
 if(e.target.id!=='recovery')return;
 e.preventDefault();
 const input=$('#recoveryPhone');
 if(!/^0[0-9]{8}$/.test(cleanPhone(input.value))){
   return invalid(input,t('Saisissez les 9 chiffres de votre numéro, par exemple 06 808 60 81.','Enter the 9 digits of your phone number, for example 06 808 60 81.'));
 }
 // No subscriber database is connected to this demonstration.
 e.target.outerHTML=`<section class="recovery-result">
   <p role="status">${t('Simulation uniquement. Aucun SMS n’a été envoyé.','Demo only. No SMS was sent.')}</p>
   <div class="summary"><small>${t('Numéro d’abonnement fictif','Sample subscription number')}</small><strong>123456789</strong></div>
   <button type="button" class="primary" id="example">${t('Utiliser ce numéro fictif','Use this sample number')}</button>
 </section>`;
 $('#example').focus();
});
dialog.addEventListener('close',()=>{if(!dialog.open)$('#modalBody').replaceChildren()});
flow.addEventListener('submit',e=>{
 e.preventDefault();
 if(step===0){
  const el=$('#subscriber'), value=el.value.replace(/\s/g,'').toUpperCase();
  if(!/^[A-Z0-9]{9}$/.test(value))return invalid(el,t('Saisissez les 9 caractères de votre numéro d’abonnement.','Enter your 9-character subscription number.'));
  if(subscriber!==value){phone='';months=1}
  subscriber=value;
  offer=simulatedOffer(subscriber);
  step=1;
 }else if(step===1){
  const el=$('#phone'),value=cleanPhone(el.value);
  if(!/^0[456]\d{7}$/.test(value))return invalid(el,t('Entrez 9 chiffres commençant par 04, 05 ou 06.','Enter 9 digits starting with 04, 05 or 06.'));
  phone=value;step=2;
 }
 render();
});
flow.addEventListener('input',e=>{
 if(e.target.id==='duration'){
  months=Number(e.target.value);
  $('#planAmount').textContent=formattedAmount(amount());
  $('#pricePeriod').textContent=pricePeriod();
  return;
 }
 e.target.removeAttribute('aria-invalid');$('#error').textContent='';
 if(e.target.id==='phone')updateProvider();
});
$('#language').onchange=e=>{
 const active=flow.querySelector('input[type=text],input[type=tel]'),draft=active?.value;
 en=e.target.value==='en';translate();render(false);
 if(active){$('#'+active.id).value=draft;if(step===1)updateProvider()}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.modal)return openModal(b.dataset.modal);
 if(b.dataset.go!==undefined){step=Number(b.dataset.go);render();return}
 switch(b.id){
 case 'close':dialog.close();break;
 case 'example':
  dialog.close();
  subscriber='123456789';phone=reference=date='';offer=null;months=1;step=0;
  render(false);$('#subscriber').focus();break;
 case 'simulate':completeRenewal();break;
 case 'restart':subscriber=phone=reference=date='';offer=null;months=1;step=0;render();break;
 case 'receipt':downloadReceipt(b);break;
 }
});
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX!==0){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
async function receiptLogo(){
 const src=$('.brands img').src;
 if(src.startsWith('data:'))return src;
 // Browsers block fetch() of sibling files when index.html is opened from disk.
 if(src.startsWith('file:')){
  if(!window.speedPayLogo)await new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src='assets/local-logo.js';script.onload=resolve;script.onerror=reject;
   document.head.append(script);
  });
  return window.speedPayLogo;
 }
 const response=await fetch(src);
 if(!response.ok)throw new Error('Logo unavailable');
 return response.arrayBuffer();
}
let loading;
async function downloadReceipt(button){
 button.disabled=true;
 try{
  if(!window.PDFLib){
   loading??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='assets/pdf-lib.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)});
   await loading;
  }
  if(!button.isConnected)return;
  const {PDFDocument,StandardFonts,rgb}=window.PDFLib;
  const pdf=await PDFDocument.create(),page=pdf.addPage([520,570]);
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold),book=await pdf.embedFont(StandardFonts.Helvetica);
  const blue=rgb(0,108/255,169/255),dark=rgb(.05,.12,.24),gray=rgb(.3,.38,.49),white=rgb(1,1,1);
  const draw=(str,y,size=12,font=book,color=dark,right=false)=>page.drawText(str,{x:right?482-font.widthOfTextAtSize(str,size):38,y,size,font,color});
  const logo=await pdf.embedPng(await receiptLogo());
  if(!button.isConnected)return;
  pdf.setTitle(receiptTitle(reference)+' · '+receiptNotice());
  page.drawRectangle({x:0,y:478,width:520,height:92,color:blue});
  page.drawRectangle({x:38,y:492,width:180,height:64,color:white});
  const {pushGraphicsState,popGraphicsState,rectangle,clip,endPath}=window.PDFLib;
  page.pushOperators(pushGraphicsState(),rectangle(38,492,180,64),clip(),endPath());
  page.drawImage(logo,{x:38,y:482,width:180,height:180*logo.height/logo.width});
  page.pushOperators(popGraphicsState());
  draw('SpeedPay',527,13,bold,white,true);
  draw(t('Réabonnement fibre','Fibre renewal'),508,11,book,white,true);
  draw(receiptTitle(reference),438,20,bold);
  draw(date+' (Brazzaville)',416,11,book,gray);
  page.drawRectangle({x:38,y:360,width:444,height:35,color:rgb(1,.946,.865)});
  page.drawRectangle({x:38,y:360,width:3,height:35,color:rgb(1,.48,0)});
  page.drawText(receiptNotice(),{x:51,y:373,size:13,font:bold,color:rgb(.52,.23,.025)});
  draw(plan(),322,18,bold,blue);
  rows().forEach(([key,val],i)=>{
   const y=278-i*46;
   if(i===4)page.drawRectangle({x:26,y:y-16,width:468,height:44,color:rgb(.925,.968,.99)});
   else page.drawLine({start:{x:38,y:y+26},end:{x:482,y:y+26},thickness:1,color:rgb(.88,.91,.96)});
   draw(key,y,12,i===4?bold:book,gray);draw(val,y,i===4?16:12,bold,i===4?blue:dark,true);
  });
  draw(t('Recherche locale dans « Besoin d’aide ? » avec le numéro du reçu.','Look up this number in “Need help?” using the original browser.'),40,10,book,gray);
  const bytes=await pdf.save();
  if(!button.isConnected)return;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download='SpeedPay-'+reference+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch{loading=null;if(button.isConnected)$('#pdfStatus').textContent=t('Téléchargement impossible. Réessayez.','Download failed. Please try again.')}
 finally{button.disabled=false}
}
translate();render(false);
