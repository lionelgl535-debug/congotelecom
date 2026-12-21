'use strict';
const Members=(()=>{
 let member=null,challenge=null,draft={},pending=null,locked=false;
 const cityLoads=new Map();
 const store=MemberStore;
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const countries=libphonenumber.getCountries();
 const flag=id=>[...id].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('');
 const prefix=id=>'+'+libphonenumber.getCountryCallingCode(id);
 const region=id=>new Intl.DisplayNames([en?'en':'fr'],{type:'region'}).of(id);
 function countryOptions(selected){
   const names=new Intl.DisplayNames([en?'en':'fr'],{type:'region'});
   const collator=new Intl.Collator(en?'en':'fr');
   return countries.map(id=>[id,names.of(id)]).sort((a,b)=>collator.compare(a[1],b[1]))
     .map(([id,name])=>`<option value="${id}" ${id===selected?'selected':''}>${flag(id)} ${escape(name)}</option>`).join('');
 }
 function load(src){
   return new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=src;tag.onload=resolve;tag.onerror=reject;document.head.append(tag)});
 }
 function localNote(){
   return store.online?'':`<p class="sandbox-note">${t('Démo sur cet appareil. Utilisez des données fictives. Aucun e-mail ni SMS ne sera envoyé.','Local demo. Use fictional details. No email or SMS will be sent.')}</p>`;
 }
 function avatarUrl(value){
   return typeof value==='string'&&value.length<=150000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value)?value:'';
 }
 function status(){
   const menu=$('#memberMenu');
   menu.hidden=!member;
   $('.member-divider').hidden=!member;
   const title=t('Mon compte','My account');
   menu.querySelector('span').textContent=title;
   menu.setAttribute('aria-label',title);
   const src=avatarUrl(member?.avatar);
   menu.querySelector('img')?.remove();
   if(src){
     const img=new Image();
     img.alt='';img.src=src;menu.prepend(img);
   }
 }
 const photoLabel=()=>member.avatar?t('Modifier la photo','Change photo'):t('Ajouter une photo','Add a photo');
 function photoControls(p){
   const src=avatarUrl(p.avatar);
   const initials=[p.firstname,p.lastname].map(n=>Array.from(n)[0]).join('').toUpperCase();
   return `<div class="photo-row">
    <button type="button" class="photo-picker" data-member="pickPhoto" aria-label="${photoLabel()}">
      <span id="portrait">${src?'<img src="'+src+'" alt="">':escape(initials)}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>
    </button>
    <div class="member-summary"><strong>${escape(p.firstname+' '+p.lastname)}</strong>
      <small>${escape(p.city)} · ${escape(region(p.country))}</small>
      <small>${escape(p.phone)}${p.email?' · '+escape(p.email):''}</small>
      <div class="photo-actions">
        <button type="button" class="link" data-member="pickPhoto">${photoLabel()}</button>
        ${src?'<button type="button" class="link" data-member="removePhoto">'+t('Retirer','Remove')+'</button>':''}
      </div>
    </div></div>
    <input id="profilePhoto" type="file" hidden accept="image/jpeg,image/png,image/webp">
    <p id="photoStatus" role="status"></p>`;
 }
 async function previewPhoto(input){
   const file=input.files[0];input.value='';
   if(!file||!member)return;
   const note=$('#photoStatus');
   if(file.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){
     note.textContent=t('Choisissez une image JPG, PNG ou WebP de 8 Mo maximum.','Choose a JPG, PNG or WebP up to 8 MB.');
     return;
   }
   const url=URL.createObjectURL(file);
   try{
     const image=new Image();image.src=url;
     await image.decode();
     if(!input.isConnected||!dialog.open)return;
     const size=Math.min(image.naturalWidth,image.naturalHeight);
     const canvas=document.createElement('canvas');
     canvas.width=canvas.height=256;
     const ctx=canvas.getContext('2d');
     ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
     ctx.imageSmoothingQuality='high';
     ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,256,256);
     // Only the square thumbnail is retained. The original file and its metadata stay out of storage.
     const src=avatarUrl(canvas.toDataURL('image/jpeg',.86));
     if(!src)throw Error('photo');
     const img=new Image();img.alt=t('Aperçu de la photo','Photo preview');img.src=src;
     $('#portrait').replaceChildren(img);
     note.textContent='';
     $('.photo-actions').innerHTML=`<button type="button" class="link" data-member="savePhoto">${t('Enregistrer','Save')}</button>
      <button type="button" class="link" data-member="profile">${t('Annuler','Cancel')}</button>`;
     $('[data-member="savePhoto"]').focus();
   }catch{
     note.textContent=t('Image illisible. Choisissez une autre photo.','Cannot read this image. Choose another photo.');
   }finally{URL.revokeObjectURL(url)}
 }
 async function savePhoto(src){
   const p=member;
   if(!p||!dialog.open)return;
   const next=await store.setAvatar(p,src);
   if(member!==p)return;
   member=next;status();
   if(dialog.open&&$('#profilePhoto')){
     profile();
     $('#photoStatus').textContent=src?t('Photo enregistrée.','Photo saved.'):t('Photo retirée.','Photo removed.');
   }
 }
 function entry(){
   if(!member)return `<div class="join-row"><button type="button" data-member="login">${t('Se connecter','Sign in')}</button><span></span><button type="button" data-member="register">${t('Créer un compte','Create account')}</button></div>`;
   return `<button type="button" class="member-strip" data-member="profile"><b>${escape(member.firstname)}</b><span>${reward()}</span> ›</button>`;
 }
 function reward(){
   const n=member.count%6;
   return n===5?t('Remise de 15 % disponible','15% discount available'):t('Fidélité','Rewards')+' · '+n+'/5';
 }
 function display(title,content){
   dialog.classList.remove('recovery-modal');
   dialog.classList.add('member-dialog');
   $('#modalBody').innerHTML=`<h2 id="dialogTitle" tabindex="-1">${title}</h2>${content}<p id="memberError" class="error" role="alert"></p>`;
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;$('#dialogTitle').focus({preventScroll:true});
 }
 function fail(message){
   const el=$('#memberError');if(el){el.textContent=message;el.scrollIntoView({block:'nearest'})}
 }
 function error(e){
   const messages={
     code:t('Code incorrect. Réessayez.','Incorrect code. Try again.'),
     expired:t('Code expiré. Demandez un nouveau code.','Code expired. Request a new one.'),
     exists:t('Ce compte existe déjà sur cet appareil. Connectez-vous.','This local account already exists. Sign in.'),
     unknown:t('Aucun compte de démonstration enregistré ici pour ce contact.','No local demo account for these details.'),
     config:t('Ce service n’est pas encore configuré.','This service is not configured yet.')
   };
   fail(messages[e.message]||messages[e.name==='ConstraintError'?'exists':'']||t('Action impossible. Vérifiez vos informations et réessayez.','Unable to proceed. Check your details and try again.'));
 }
 function cityOptions(clear){
   const id=$('#memberCountry').value;
   $('#dial').textContent=prefix(id);
   if(!$('#memberCity'))return;
   $('#memberForm [name=phoneInput]').placeholder=id==='CG'?'06 123 45 67':'';
   if(clear)$('#memberCity').value='';
   const cities=window.speedPlaces?.[id]||[];
   if(!cities.length&&countries.includes(id)){
     $('#cityChoices').replaceChildren();
     $('#memberCity').placeholder=t('Saisir une ville','Enter a city');
     if(!cityLoads.has(id))cityLoads.set(id,load('assets/cities/'+id+'.js'));
     cityLoads.get(id).then(()=>{
       if($('#memberCity')&&$('#memberCountry').value===id&&window.speedPlaces?.[id]?.length)cityOptions(false);
     }).catch(()=>cityLoads.delete(id));
     return;
   }
   $('#cityChoices').innerHTML=cities.map(v=>'<option value="'+escape(v)+'"></option>').join('');
   $('#memberCity').placeholder=cities.length?t('Choisir ou saisir une ville','Select or enter a city'):t('Saisir une ville','Enter a city');
 }
 const action=(id,label)=>`<button type="button" class="link secondary" data-member="${id}">${label}</button>`;
 function form(register,via='email'){
   const completing=!!pending;
   const id=draft.country||'CG';
   const input=(name,label,type='text',required=true)=>`<label>${label}<input name="${name}" type="${type}" maxlength="${type==='email'?160:45}" value="${escape(draft[name])}" ${required?'required':''}></label>`;
   const country=`<label>${t('Pays','Country')}<select id="memberCountry" name="country">${countryOptions(id)}</select></label>`;
   const phoneInput=`<label>${t('Téléphone','Phone')}<span class="member-tel"><b id="dial">${prefix(id)}</b><input type="tel" name="phoneInput" required maxlength="24" value="${escape(draft.phoneInput)}" placeholder="${id==='CG'?'06 123 45 67':''}"></span></label>`;
   const channel=`<div class="channel-row">${[['email','E-mail'],['phone',register?'SMS':t('Téléphone','Phone')]].map(([key,label])=>`<label><input type="radio" name="via" value="${key}" ${key===via?'checked':''}><span>${label}</span></label>`).join('')}</div>`;
   const names=`<div class="member-grid">${input('lastname',t('Nom','Last name'))}${input('firstname',t('Prénom','First name'))}
    ${country}<label>${t('Ville','City')}<input id="memberCity" name="city" placeholder="${t('Choisir ou saisir une ville','Select or enter a city')}" type="text" maxlength="90" value="${escape(draft.city)}" list="cityChoices" required><datalist id="cityChoices"></datalist></label>
    ${phoneInput}${input('email','E-mail','email',via==='email'&&!completing)}
    </div><label>${t('Numéro d’abonnement (facultatif)','Subscription number (optional)')}<input name="box" type="text" maxlength="9" pattern="[a-zA-Z0-9]{9}" value="${escape(draft.box)}" placeholder="123456789"></label>
    <label class="consent"><input type="checkbox" name="reminders" ${draft.reminders?'checked':''}><span>${t('Je souhaite recevoir les rappels par e-mail et SMS 7 jours avant l’échéance, puis un e-mail hebdomadaire à partir de 7 jours après expiration. Désactivation possible à tout moment.','Send email and SMS reminders 7 days before expiry, then weekly emails starting 7 days after expiry. Unsubscribe at any time.')}</span></label>`;
   display(completing?t('Compléter mon profil','Complete profile'):register?t('Créer un compte','Create account'):t('Se connecter','Sign in'),
     localNote()+`<form class="member-form" id="memberForm" autocomplete="off" data-register="${register}">
     ${register?names+(completing?'':'<fieldset><legend>'+t('Vérifier mon compte par','Verify my account by')+'</legend>'+channel+'</fieldset>'):channel+(via==='email'?input('email',t('Adresse e-mail','Email address'),'email'):country+phoneInput)}
     <button class="primary">${completing?t('Enregistrer','Save'):store.online?t('Recevoir le code','Send code'):t('Afficher le code de test','Show test code')}</button>
     </form>`+(!register?`<button class="google-login" type="button" data-member="google" ${store.online&&speedConfig.google?'':'disabled'}><b>G</b> ${t('Continuer avec Google','Continue with Google')}${store.online&&speedConfig.google?'':t(' · indisponible',' · unavailable')}</button>`:'')+
     (completing?action('logout',t('Déconnexion','Sign out')):register?action('login',t('Déjà un compte ? Se connecter','Already registered? Sign in')):action('register',t('Créer un compte','Create account'))));
   if(!register)return;
   if(completing&&pending.verifiedEmail)$('#memberForm [name=email]').readOnly=true;
   if(!store.online&&Object.keys(draft).length===0)$('#memberForm').insertAdjacentHTML('afterbegin',`<button class="link" type="button" data-member="example">${t('Utiliser un profil fictif','Use sample details')}</button>`);
   cityOptions(false);
 }
 function normalized(number,country){
   const raw=number.trim();
   const n=libphonenumber.parsePhoneNumberFromString(raw,country);
   if(!/^[+0-9 ()-]+$/.test(raw)||!n?.isPossible()||'+'+n.countryCallingCode!==prefix(country))return null;
   return n.number;
 }
 async function send(field,value,register,link=false){
   if(store.online&&field==='phone'&&!speedConfig.sms)return fail(t('Les SMS ne sont pas encore configurés. Choisissez l’e-mail.','SMS is not configured. Choose email.'));
   const data=await store.request(field,value,register,link);
   if(!dialog.open||!dialog.classList.contains('member-dialog'))return;
   challenge={...data,field,value,register,link};
   display(t('Code de confirmation','Confirmation code'),
     `<p class="member-sub">${escape(value)}</p>`+(store.online?`<p>${t('Entrez le code reçu.','Enter the code you received.')}</p>`:
     `<p class="sandbox-note">${t('Code de test local, valable 5 minutes. Aucun message envoyé.','Local test code, valid for 5 minutes. No message sent.')} <strong id="previewCode">${data.sample}</strong></p>`)+
     `<form id="checkCode" class="member-form" autocomplete="off"><label>${t('Code','Code')}<input name="token" class="otp" required inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="${store.online?'one-time-code':'off'}"></label>
     <button class="primary">${t('Confirmer','Confirm')}</button></form>`+action('resend',t('Nouveau code','New code'))+action('back',t('Retour','Back')));
   $('#checkCode input').focus();
 }
 async function submit(form){
   const fields=Object.fromEntries(new FormData(form));
   if(form.id==='checkCode'){
     const c=challenge;if(!c)return;
     const identity=await store.verify(c,fields.token);
     if(!dialog.open||challenge!==c)return;
     if(identity?.incomplete&&!c.register)return complete(identity);
     const p=c.register&&(!identity||identity.incomplete)?await store.save(draft,identity):identity;
     activate(p);return;
   }
   const register=form.dataset.register==='true';
   const field=fields.via||'email';
   const phone=fields.phoneInput&&normalized(fields.phoneInput,fields.country);
   if((register||field==='phone')&&!phone)return fail(t('Vérifiez le numéro et son indicatif.','Check the phone number and dialling code.'));
   const email=(fields.email||'').trim().toLowerCase();
   if(register){
     const firstname=fields.firstname.trim(),lastname=fields.lastname.trim(),city=fields.city.trim();
     if(!firstname||!lastname||!city)return fail(t('Complétez le nom, le prénom et la ville.','Enter first name, last name and city.'));
     draft={firstname,lastname,country:fields.country,city,phone,email:email||null,reminders:!!fields.reminders,box:fields.box.trim().toUpperCase()};
     if(!email)delete draft.email;
     if(pending)return activate(await store.save(draft,pending));
   }else draft=fields;
   await send(field,field==='phone'?phone:email,register);
 }
 function complete(identity){
   pending=identity;
   const n=identity.verifiedPhone&&libphonenumber.parsePhoneNumberFromString(identity.verifiedPhone);
   draft={email:identity.verifiedEmail,phoneInput:n?.nationalNumber,country:n?.country||'CG'};
   form(true);
 }
 const day=s=>new Date(s+'T12:00:00Z').toLocaleDateString(en?'en-GB':'fr-FR',{dateStyle:'medium',timeZone:'Africa/Brazzaville'});
 function profile(){
   const p=member;
   const dates=Membership.reminders(p.expiry);
   const history=p.history.map(o=>`<div class="purchase"><span>${day(o.day)} · ${durationLabel(o.months)}<small>${escape(o.reference)}</small></span><strong>${money(o.total)}</strong></div>`).join('');
   display(t('Mon compte','My account'),`
    ${photoControls(p)}
    <div class="rewards"><div><b>${t('Achats simulés','Simulated purchases')} · ${p.count}</b><strong>${reward()}</strong></div>
    <div class="track">${Array.from({length:6},(_,i)=>'<i class="'+(i<p.count%6?'earned':'')+'"></i>').join('')}</div>
    <small>${t('15 % sur le 6ᵉ réabonnement de chaque cycle.','15% off every sixth renewal.')}</small></div>
    <p class="member-sub">${p.box?t('Ma box','My box')+' · '+escape(p.box):t('La première box utilisée sera mémorisée.','Your first box will be saved on renewal.')}${p.expiry?'<br>'+t('Échéance simulée','Simulated expiry')+' · '+day(p.expiry):''}</p>
    <label class="consent"><input id="remindMe" type="checkbox" ${p.reminders?'checked':''}><span>${t('Rappels par e-mail et SMS','Email and SMS reminders')}</span></label>
    <p class="hint">${t('7 jours avant l’échéance, puis par e-mail chaque semaine à partir de J+7, jusqu’au renouvellement.','7 days before expiry, then weekly emails from day 7 after expiry until renewal.')}</p>
    ${p.reminders&&p.expiry?`<p class="hint">${dates.before?'E-mail + SMS · '+day(dates.before)+'<br>':''}${t('Relance','Follow-up')} · ${day(dates.after)}</p>`:''}
    ${localNote()||'<p class="hint">'+t('Aucun rappel envoyé pour les achats simulés.','No reminders for simulated purchases.')+'</p>'}
    ${store.online&&p.email&&p.verifiedEmail!==p.email?action('linkEmail',t('Vérifier mon e-mail','Verify email')):''}
    ${store.online&&p.verifiedPhone!==p.phone?action('linkPhone',t('Vérifier mon téléphone','Verify phone')):''}
    ${history?'<details><summary>'+t('Derniers achats','Recent purchases')+'</summary>'+history+'</details>':''}
    <button type="button" class="primary" data-member="renew">${t('Me réabonner','Renew')}</button>
    ${action('logout',t('Déconnexion','Sign out'))}${store.online?'':action('delete',t('Supprimer ce profil local','Delete local profile'))}`);
 }
 function activate(p,close=true){
   member=p||null;pending=challenge=null;draft={};
   if(close&&dialog.open)dialog.close();
   status();resetCheckout();
 }
 async function click(name){
   switch(name){
    case 'profile':
    case 'menu':if(member)return profile();if(pending)return complete(pending);return;
    case 'pickPhoto':if(member)$('#profilePhoto').click();return;
    case 'savePhoto':return savePhoto($('#portrait img').src);
    case 'removePhoto':return savePhoto(null);
    case 'example':draft={firstname:'Aline',lastname:'Exemple',city:'Brazzaville',country:'CG',phoneInput:'061234567',email:'aline@example.com',box:'123456789'};return form(true);
    case 'google':return store.google();
    case 'renew':dialog.close();return resetCheckout();
    case 'resend':return send(challenge.field,challenge.value,challenge.register,challenge.link);
    case 'back':if(challenge.link)return profile();if(draft.phone)draft.phoneInput=draft.phone.slice(prefix(draft.country).length);return form(challenge.register,challenge.field);
    case 'linkPhone':return send('phone',member.phone,false,true);
    case 'linkEmail':return send('email',member.email,false,true);
    case 'logout':await store.logout();return activate(null);
    case 'delete':return display(t('Supprimer le profil local ?','Delete local profile?'),action('erase',t('Confirmer la suppression','Confirm deletion'))+action('menu',t('Annuler','Cancel')));
    case 'erase':await store.remove(member);return activate(null);
   }
   if(pending)return complete(pending);
   draft={};form(name==='register');
 }
 async function guarded(fn){
   if(locked||saving)return;
   locked=true;const old=$('#modalBody');old.setAttribute('aria-busy','true');
   try{await fn()}catch(e){error(e)}finally{locked=false;old.removeAttribute('aria-busy')}
 }
 async function init(){
   status();
   $('#memberMenu').dataset.member='menu';
   document.addEventListener('click',e=>{const b=e.target.closest('[data-member]');if(b)guarded(()=>click(b.dataset.member))});
   dialog.addEventListener('close',()=>{dialog.classList.remove('member-dialog');draft={};challenge=null});
   dialog.addEventListener('change',e=>{
     if(e.target.id==='profilePhoto')return guarded(()=>previewPhoto(e.target));
     const f=e.target.form;
     if(e.target.id==='memberCountry')cityOptions(true);
     if(e.target.name==='via'){
       if(f.dataset.register==='true')f.elements.email.required=e.target.value==='email';
       else {draft=Object.fromEntries(new FormData(f));form(false,e.target.value)}
     }
     if(e.target.id==='remindMe')guarded(async()=>{
       const {firstname,lastname,country,city,email,phone,box}=member;
       const update={firstname,lastname,country,city,phone,box,reminders:e.target.checked};
       if(email)update.email=email;
       try{member=await store.save(update,member);profile()}catch(err){e.target.checked=!e.target.checked;throw err}
     });
   });
   dialog.addEventListener('submit',e=>{if(e.target.matches('.member-form')){e.preventDefault();guarded(()=>submit(e.target))}});
   try{
     if(store.online)await load('assets/supabase.min.js');
     const result=await store.init(()=>activate(null));
     if(result?.incomplete)complete(result);else if(result)activate(result,false);
   }catch{if(store.online)$('#memberMenu').title=t('Service indisponible','Service unavailable')}
 }
 async function record(order){if(member)member=await store.purchase(member,order)}
 return {init,status,entry,record,get user(){return member}};
})();
