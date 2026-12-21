const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const calls=[];
let session=null,profile=null;
const user={id:'test',email:'test@example.com',email_confirmed_at:'2026-01-01'};
const api={
  auth:{
    onAuthStateChange(){},
    getSession:async()=>({data:{session}}),
    getUser:async()=>({data:{user}}),
    signInWithOtp:async x=>{calls.push(x);return {data:{}}},
    updateUser:async x=>{calls.push(x);return {data:{}}},
    verifyOtp:async x=>{calls.push(x);session={user};return {data:{user}}},
    signInWithOAuth:async x=>{calls.push(x);return {data:{}}},
    signOut:async()=>{session=null;return {data:{}}}
  },
  from(table){
    return {select(){return this},eq(){return this},maybeSingle:async()=>({data:table==='speed_profiles'?profile:null}),
      upsert:async row=>{profile=row;return {data:{}}}};
  }
};
const ctx={location:{origin:'https://test.invalid',pathname:'/demo/'},window:{speedConfig:{url:'https://test.invalid',publishableKey:'sb_publishable_example'},supabase:{createClient:()=>api}},sessionStorage:{removeItem(){}}};
const store=vm.runInNewContext(fs.readFileSync('member-store.js','utf8')+'\nMemberStore',ctx);
(async()=>{
 assert.equal(await store.init(()=>{}),null);
 await store.google();assert.equal(calls.at(-1).provider,'google');
 assert.equal(calls.at(-1).options.redirectTo,'https://test.invalid/demo/');
 for(const field of ['email','phone']){
  const value=field==='email'?user.email:'+242061234567';
  for(const register of [true,false]){
    const result=await store.request(field,value,register);
    assert.equal(result.sample,undefined);
    assert.equal(calls.at(-1).options.shouldCreateUser,register);
    const identity=await store.verify({field,value},'000000');
    assert.equal(identity.id,user.id);
    assert.equal(calls.at(-1).type,field==='email'?'email':'sms');
  }
  await store.request(field,value,false,true);
  await store.verify({field,value,link:true},'000000');
  assert.equal(calls.at(-1).type,field+'_change');
 }
 const account=await store.save({firstname:'Aline',box:'123456789'});
 assert.equal(account.id,user.id);assert.equal(account.count,0);
 await store.logout();assert.equal(session,null);
 console.log('Mock auth adapter OK');
})().catch(e=>{console.error(e);process.exitCode=1});
