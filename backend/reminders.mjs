// Run hourly with a server scheduler. This file is never loaded from the web UI.
import {pathToFileURL} from 'node:url';
export async function deliver(env,request=fetch){
  if(env.SEND_REMINDERS!=='yes')return {sent:0,disabled:true};
  for(const key of ['SUPABASE_URL','SUPABASE_SECRET','RESEND_API_KEY','EMAIL_FROM','TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','SMS_FROM','SITE_URL'])
    if(!env[key])throw Error('Missing '+key);
  async function rpc(fn,body={}){
    const secret=env.SUPABASE_SECRET;
    const r=await request(env.SUPABASE_URL+'/rest/v1/rpc/speed_'+fn,{
      method:'POST',headers:{apikey:secret,...(secret.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+secret}),'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error('Database error '+r.status);
    if(r.status!==204)return r.json();
  }
  let sent=0,failed=0;
  for(const {delivery:job,channel,destination,expires} of await rpc('due')){
    try{
      if(!await rpc('still_due',{job}))continue;
      const date=new Date(expires+'T12:00:00Z').toLocaleDateString('fr-FR',{timeZone:'Africa/Brazzaville'});
      const upcoming=expires>new Date(Date.now()+3600000).toISOString().slice(0,10);
      const message='SpeedPay · Votre abonnement fibre '+(upcoming?'expire le ':'a expiré le ')+date+
        '. Réabonnement et gestion des rappels dans Mon compte : '+env.SITE_URL;
      const response=channel==='email'?await request('https://api.resend.com/emails',{
        method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':job},
        body:JSON.stringify({from:env.EMAIL_FROM,to:[destination],subject:upcoming?'Votre abonnement expire dans une semaine':'Renouveler votre abonnement fibre',text:message}),signal:AbortSignal.timeout(15000)
      }):await request('https://api.twilio.com/2010-04-01/Accounts/'+env.TWILIO_ACCOUNT_SID+'/Messages.json',{
        method:'POST',headers:{Authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64')},
        body:new URLSearchParams({From:env.SMS_FROM,To:destination,Body:message}),signal:AbortSignal.timeout(15000)
      });
      if(!response.ok)throw Error('Delivery failed');
      await rpc('sent',{job});sent++;
    }catch{failed++}
  }
  if(failed)throw Error(failed+' notification(s) failed');
  return {sent};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(await deliver(process.env));
