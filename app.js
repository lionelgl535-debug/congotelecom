'use strict';
const $ = s => document.querySelector(s);
const flow = $('#flow'), dialog = $('dialog');
const header = $('.bar');
const navigation = header.querySelector('nav');
const phoneLayout = matchMedia('(max-width:590px), (pointer:coarse) and (orientation:landscape) and (max-height:500px)');
const desktopLayout = matchMedia('(min-width:851px)');
function positionHeader(){
  if(phoneLayout.matches) $('.backdrop').before(header);
  else $('#progress').before(header);
  if(desktopLayout.matches && !phoneLayout.matches) $('.card').before(navigation);
  else header.prepend(navigation);
}
phoneLayout.addEventListener('change',positionHeader);
desktopLayout.addEventListener('change',positionHeader);
positionHeader();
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
let receiptQuote=null,receiptName='';
const quote=()=>Membership.quote(amount(),Members.user?.count||0);
function resetCheckout(){
  subscriber=Members.user?.box||'';
  offer=null;months=1;phone=reference=date=receiptName='';receiptQuote=null;
  step=0;render(false);
}
const plan = () => 'Speed Family '+offer[0];
const numberLabel = () => t('Numéro d’abonnement','Subscription number');
const forgot = () => t('Numéro d’abonnement oublié ?','Forgot your subscription number?');
const prettyPhone = () => phone.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4');
const providerLogo = mtn => '<img src="assets/'+(mtn?'mtn.png':'airtel.jpg')+'" width="32" height="32" alt="">';
function translate(){
  Members.status();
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
  const names = en ? ['My box','Subscription','Payment'] : ['Ma box','Abonnement','Paiement'];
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
${Members.user?Members.entry():''}
<form id="account" novalidate>
<label for="subscriber">${numberLabel()}</label>
<input id="subscriber" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="${t('saisissez votre numéro d’abonnement','enter your subscription number')}" aria-describedby="formatHint error" required>
<span class="sr-only" id="formatHint">${t('9 lettres ou chiffres','9 letters or digits')}</span>
<p class="error" id="error" role="alert"></p>
<button class="link forgot" type="button" data-modal="forgot">${icon('question')}${forgot()}</button>
<button class="primary" type="submit">${t('Continuer','Continue')}</button>
<p class="privacy">${icon('lock')}${t('Vos données sont confidentielles.','Your data is confidential.')}</p>
</form>${Members.user?'':Members.entry()}`}
function choose(){return `
<h2 tabindex="-1">${t('Votre forfait','Your plan')}</h2>
<p class="lead">${t('N° d’abonnement','Subscription number')} <strong>${subscriber}</strong></p>
${quote().discount?'<div class="reward-applied">'+t('Fidélité · 15 % de remise sur cet abonnement','Loyalty · 15% off this renewal')+'</div>':''}
<section class="offer" aria-labelledby="planName">
  <h3 class="offer-name" id="planName">${plan()}</h3>
  <div class="offer-price" aria-live="polite" aria-atomic="true">
    <strong><span id="planAmount">${formattedAmount(quote().net)}</span><sup> FCFA</sup></strong>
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
<button class="primary" type="submit">${t('Continuer','Continue')}</button>
<button type="button" class="link secondary" data-go="0">${t('Modifier le numéro d’abonnement','Change subscription number')}</button>
</form>`}
function rows(){
 const subtotal=amount();
 const {discount,fees,total}=quote();
 return [
   [numberLabel(),subscriber],
   [network(),'+242 '+prettyPhone()],
   [t('Abonnement','Subscription')+' · '+durationLabel(months),money(subtotal)],
   ...(discount?[[t('Remise fidélité (15 %)','Loyalty discount (15%)'),'- '+money(discount)]]:[]),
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
 const bill=quote();
 const record={created,speed:offer[0],months,operator:network(),total:bill.total};
 const name=Members.user?[Members.user.firstname,Members.user.lastname].join(' '):'';
 $('#flow').inert=true;
 $('#progress').inert=true;
 $('#language').disabled=true;
 try{
  const id=await receiptRegister(record);
  await Members.record({reference:id,day:Membership.today(),box:subscriber,months,total:bill.total,discount:bill.discount});
  reference=id;receiptQuote=bill;receiptName=name;
  date=created;
  step=3;
 }catch{
  $('#saveStatus').textContent=Members.user?t('Impossible de confirmer cet achat. Rechargez la page pour actualiser votre compte.','Could not confirm purchase. Reload to refresh your account.'):storageError();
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
<dl>${rows().map(([k,v],i,lines)=>`<div class="${i===lines.length-1?'total':''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
<button class="primary" id="simulate" aria-describedby="paymentNotice">${t('Payer','Pay')}</button>
<p id="paymentNotice">${t('Aucun débit réel','No actual charge')}</p>
<p id="saveStatus" role="alert" class="error"></p>`}
function completed(){return `
<div class="success"><div class="mark">${icon('check')}</div>
<h2 tabindex="-1">${t('Paiement simulé avec succès','Payment simulated successfully')}</h2>
<p class="note">${t('Aucun débit ni réabonnement réel n’a été effectué.','No payment or renewal has been made.')}</p>
<div class="summary"><strong>${money(receiptQuote.total)}</strong><small>${plan()} · ${durationLabel(months)} · ${network()}</small><small id="receiptId">${receiptTitle(reference)}</small></div>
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
  if(!phone&&/^\+2420[456]\d{7}$/.test(Members.user?.phone||''))phone=Members.user.phone.slice(4);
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
  $('#planAmount').textContent=formattedAmount(quote().net);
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
 case 'restart':resetCheckout();$('#subscriber').focus();break;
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
// Static QR for https://congotelecom.cg/ with four quiet modules on each side.
// Embedded for offline downloads. No customer or receipt data is encoded.
const telecomQrPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUoAAAFKAQAAAABTUiuoAAABuElEQVR42u2bMW7EMAwEl5GBlBaQB9xT7J/la9JT8oAAUnmAjU1B6XzprgnAAOvufFORWO2atI148apvePkSKlSoUKFC/xK1cS0wywCqmdne5+1dxQqFbiTJBrD0BfbZEgEkkiRVrGhof0hovRsLTmNx0S0qVljUdiSaZWA0T8WKjG5fC8imYkVE5zm3EkCfAtvK+EkVKyBazczj4LCxBbbj9EioYsXS1pOEak4AcBp/K0vFCoDCM/pGEpu7VSLJAyzjiPR/WVSsOAl+8c6wrAds7wvs0x+1RpZXsSKljLuxWjqAPnyK6BlAf9fTcTjf6h8E1m/j1q6skQ6gZ6OKFcu33J7aMCqyJbIAw7zkW8FSRkucvjX75smDhyPqVphukT7GBYD1mFONp4ioboXq1iUhvzcT/NYgbYXzLe/MXJFs155E2oqoLfJysCtbjMWXuoWQu2PU2zEmGP7ErGLFnDx5bmdLIyI+jkNpK+ru2Cyf5sGw+vg9aZYRFnVt1bknIdupt2jiojWfrigWJKLeHtN4FSugb83dCckD8i1E3h0/LYtrTv7Wmk7CKKgR+mpBqFChQoX+G/QHzQdd56Xm7U4AAAAASUVORK5CYII=';
let loading;
async function downloadReceipt(button){
 button.disabled=true;
 try{
  if(!window.PDFLib){
   loading??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='assets/pdf-lib.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)});
   await loading;
  }
  if(!button.isConnected)return;
  const {PDFDocument,StandardFonts,PageSizes,rgb}=window.PDFLib;
  const pdf=await PDFDocument.create(),page=pdf.addPage(PageSizes.A4);
  const book=await pdf.embedFont(StandardFonts.TimesRoman);
  const bold=await pdf.embedFont(StandardFonts.TimesRomanBold);
  const logo=await pdf.embedPng(await receiptLogo());
  const siteQr=await pdf.embedPng(telecomQrPng);
  if(!button.isConnected)return;
  const {width,height}=page.getSize();
  const left=48,right=width-left,inner=left+10,end=right-10;
  const black=rgb(0,0,0),gray=rgb(.91,.92,.94),light=rgb(.967,.97,.975);
  // Positions are measured from the top of the sheet to a text baseline.
  const text=(str,x,top,size=12,font=book,align='left',color=black)=>{
   const w=font.widthOfTextAtSize(str,size);
   const offset=align==='right'?w:align==='center'?w/2:0;
   page.drawText(str,{x:x-offset,y:height-top,size,font,color});
  };
  const rule=(top,thickness=.65)=>page.drawLine({
   start:{x:left,y:height-top},end:{x:right,y:height-top},thickness,color:black
  });
  const shade=(x,top,w,h,color)=>page.drawRectangle({x,y:height-top-h,width:w,height:h,color});
  const {gross:subtotal,discount,fees,total}=receiptQuote;
  pdf.setTitle(t('Reçu de démonstration','Demo receipt')+' · '+reference);

  // Header and original, uncropped SpeedPay artwork.
  const logoWidth=195,logoHeight=logoWidth*logo.height/logo.width;
  page.drawImage(logo,{x:end-logoWidth+14,y:height-42-logoHeight,width:logoWidth,height:logoHeight});
  text(t('REÇU','RECEIPT'),inner,109,54,bold);
  text(t('N° ','No. ')+reference,inner,162,13,bold);
  text(date+' (Brazzaville)',end,162,11.5,book,'right');
  rule(184,1.2);

  text(t('ÉMETTEUR','ISSUER'),inner,225,12,bold);
  text('Congo Telecom',inner,250,14,bold);
  text('SpeedPay',inner,270);
  text(t('Réabonnement fibre','Fibre renewal'),inner,288);
  text(t('DESTINATAIRE','RECIPIENT'),end,225,12,bold,'right');
  if(receiptName){
    const name=receiptName.replace(/[\u0000-\u001f\u007f]/g,' ').trim();
    try{
      const size=Math.min(14,232/bold.widthOfTextAtSize(name,1));
      if(size<9)throw Error('wide');
      text(name,end,249,size,bold,'right');
    }catch{
      // Preserve names outside the standard PDF font's character set.
      const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=110;
      const ctx=canvas.getContext('2d');ctx.font='bold 55px Georgia, serif';ctx.textAlign='right';
      ctx.fillText(name,996,77,991);
      const bitmap=await pdf.embedPng(canvas.toDataURL());
      page.drawImage(bitmap,{x:end-240,y:height-257,width:240,height:26});
    }
  }
  const offset=receiptName?18:0;
  text(t('Abonné n° ','Subscriber No. ')+subscriber,end,250+offset,receiptName?12:14,bold,'right');
  text(plan(),end,270+offset,12,book,'right');
  text(t('Durée','Duration')+' · '+durationLabel(months),end,288+offset,12,book,'right');

  const monthly=291,period=389;
  shade(left,337,right-left,33,gray);
  shade(left,370,183,72,light);
  shade(231,370,120,72,light);
  shade(430,370,right-430,72,light);
  text('Description',inner,358,11.5,bold);
  text(t('Prix mensuel','Monthly price'),monthly,358,11.5,bold,'center');
  text(t('Durée','Duration'),period,358,11.5,bold,'center');
  text('Total',end,358,11.5,bold,'right');
  rule(370);
  text(plan(),inner,401,13.5,bold);
  text(t('Internet illimité','Unlimited internet')+' · '+offer[0]+' Mb/s',inner,420,11);
  text(money(offer[1]),monthly,411,12,book,'center');
  text(durationLabel(months),period,411,12,book,'center');
  text(money(subtotal),end,411,12.5,bold,'right');
  rule(442);

  text(t('RÈGLEMENT SIMULÉ','SIMULATED PAYMENT'),inner,490,13,bold);
  text(network(),inner,516,13,bold);
  text('+242 '+prettyPhone(),inner,536);
  const totalsLeft=268;
  text(t('Abonnement','Subscription'),totalsLeft,490,12,bold);
  text(money(subtotal),end,490,12,book,'right');
  const shift=discount?26:0;
  if(discount){
    text(t('Remise fidélité (15 %)','Loyalty discount (15%)'),totalsLeft,516,12,bold);
    text('- '+money(discount),end,516,12,book,'right');
  }
  text(t('Frais','Fees'),totalsLeft,516+shift,12,bold);
  text(money(fees),end,516+shift,12,book,'right');
  shade(totalsLeft-10,535+shift,right-totalsLeft+10,40,gray);
  text(t('TOTAL PAYÉ (SIMULATION)','TOTAL PAID (SIMULATION)'),totalsLeft,560+shift,11.5,bold);
  text(money(total),end,560+shift,14,bold,'right');

  rule(674);
  text(t('Service client','Customer service'),inner,731,13,bold);
  text('2222',inner,764,28,bold,'left',rgb(235/255,112/255,0));
  const qrSize=99,qrX=right-qrSize;
  text('Congo Telecom',qrX-8,732,13,bold,'right');
  text('congotelecom.cg',qrX-8,752,12,book,'right');
  page.drawImage(siteQr,{x:qrX,y:height-690-qrSize,width:qrSize,height:qrSize});
  const bytes=await pdf.save();
  if(!button.isConnected)return;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download='SpeedPay-'+reference+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch{loading=null;if(button.isConnected)$('#pdfStatus').textContent=t('Téléchargement impossible. Réessayez.','Download failed. Please try again.')}
 finally{button.disabled=false}
}
translate();render(false);
Members.init();
