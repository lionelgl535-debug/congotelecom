'use strict';
const MemberStore=(()=>{
 const cfg=window.speedConfig;
 const online=Boolean(cfg.url&&cfg.publishableKey);
 const key='speedpay.preview.user';
 let client;
 const db=()=>new Promise((resolve,reject)=>{
   const r=indexedDB.open('speedpay-sample-accounts',1);
   r.onupgradeneeded=()=>{
     const s=r.result.createObjectStore('accounts',{keyPath:'id'});
     s.createIndex('phone','phone',{unique:true});
     s.createIndex('email','email',{unique:true});
   };
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 async function local(field,value,change){
   const base=await db();
   try{
     return await new Promise((resolve,reject)=>{
       const tx=base.transaction('accounts',change?'readwrite':'readonly');
       const store=tx.objectStore('accounts');
       const request=(field==='id'?store:store.index(field)).get(value);
       let result;
       tx.oncomplete=()=>resolve(result);
       tx.onabort=()=>reject(tx.error||new Error('conflict'));
       request.onsuccess=()=>{
         try{
           result=change?change(request.result):request.result;
           if(change)result?store.put(result):store.delete(value);
         }catch(e){reject(e);tx.abort()}
       };
     });
   }finally{base.close()}
 }
 function check(res){if(res.error)throw res.error;return res.data}
 async function init(clear){
   if(!online){
     const id=sessionStorage.getItem(key);
     return id?local('id',id):null;
   }
   if(!cfg.url.startsWith('https://')||!cfg.publishableKey.startsWith('sb_publishable_'))throw Error('config');
   client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{flowType:'pkce'}});
   client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clear()});
   if(!check(await client.auth.getSession()).session)return null;
   return current();
 }
 async function current(){
   const {user}=check(await client.auth.getUser());
   const profile=check(await client.from('speed_profiles').select('*').eq('id',user.id).maybeSingle());
   const auth={id:user.id,verifiedEmail:user.email_confirmed_at?user.email:'',verifiedPhone:user.phone_confirmed_at?'+'+user.phone.replace(/^\+/,''):''};
   if(!profile)return {...auth,incomplete:true};
   const ledger=check(await client.from('speed_demo_ledger').select('count,expiry,history').eq('id',user.id).maybeSingle());
   return {count:0,history:[],...profile,...ledger,...auth};
 }
 async function request(field,value,register,link=false){
   const contact={[field]:value};
   if(!online){
     const sample=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
     return {sample,until:Date.now()+300000,attempts:0};
   }
   if(link)check(await client.auth.updateUser(contact));
   else check(await client.auth.signInWithOtp({...contact,options:{shouldCreateUser:register}}));
   return {};
 }
 async function verify(challenge,token){
   const {field,value,link}=challenge;
   if(!online){
     if(Date.now()>challenge.until||++challenge.attempts>5)throw Error('expired');
     if(challenge.sample!==token)throw Error('code');
     challenge.until=0;
     const existing=await local(field,value);
     if(existing&&challenge.register)throw Error('exists');
     if(!existing&&!challenge.register)throw Error('unknown');
     if(existing)sessionStorage.setItem(key,existing.id);
     return existing;
   }
   check(await client.auth.verifyOtp({[field]:value,token,type:link?field+'_change':field==='phone'?'sms':'email'}));
   return current();
 }
 async function save(profile,identity){
   if(online){
     const {user}=check(await client.auth.getUser());
     check(await client.from('speed_profiles').upsert({...profile,id:user.id}));
     return current();
   }
   const id=identity?.id||crypto.randomUUID();
   const result=await local('id',id,old=>({count:0,history:[],...old,...profile,id}));
   sessionStorage.setItem(key,id);
   return result;
 }
 async function setAvatar(profile,avatar){
   if(online){
     const {user}=check(await client.auth.getUser());
     if(user.id!==profile.id)throw Error('conflict');
     check(await client.from('speed_profiles').update({avatar}).eq('id',user.id).select('id').single());
     return {...profile,avatar};
   }
   return local('id',profile.id,p=>{
     if(!p||sessionStorage.getItem(key)!==profile.id)throw Error('conflict');
     return {...p,avatar};
   });
 }
 async function purchase(profile,order){
   if(online){
     if(check(await client.auth.getUser()).user.id!==profile.id)throw Error('conflict');
     check(await client.rpc('record_speed_demo',{expected_count:profile.count,box:order.box,period:order.months,receipt:order.reference}));
     return current();
   }
   return local('id',profile.id,p=>{
     if(!p||p.count!==profile.count||sessionStorage.getItem(key)!==profile.id)throw Error('conflict');
     return {...p,box:order.box,count:p.count+1,expiry:Membership.extend(p.expiry,order.months),
       history:[order,...p.history].slice(0,12)};
   });
 }
 async function logout(){
   if(online)check(await client.auth.signOut({scope:'local'}));
   sessionStorage.removeItem(key);
 }
 async function google(){
   if(!online)throw Error('config');
   check(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}}));
 }
 async function remove(profile){
   if(online)throw Error('config');
   await local('id',profile.id,()=>null);await logout();
 }
 return {online,init,request,verify,save,setAvatar,purchase,logout,google,remove};
})();
