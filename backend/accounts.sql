-- Dedicated project only. Run as the database owner, once.
begin;
create schema if not exists speed_private;
revoke all on schema speed_private from public, anon, authenticated;
grant usage on schema speed_private to authenticated, service_role;

create table public.speed_profiles (
 id uuid primary key references auth.users on delete cascade,
 firstname text not null check(length(trim(firstname)) between 1 and 45),
 lastname text not null check(length(trim(lastname)) between 1 and 45),
 country text not null check(country ~ '^[A-Z]{2}$'),
 city text not null check(length(trim(city)) between 1 and 90),
 phone text not null check(phone ~ '^[+][1-9][0-9]{5,14}$'),
 email text check(length(email)<=160),
 box text not null default '' check(box='' or box ~ '^[A-Z0-9]{9}$'),
 reminders boolean not null default false,
 avatar text check (octet_length(avatar)<=150000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
);
create table public.speed_demo_ledger (
 id uuid primary key references public.speed_profiles on delete cascade,
 count integer not null default 0,
 expiry date,
 history jsonb not null default '[]'
);
alter table public.speed_profiles enable row level security;
alter table public.speed_demo_ledger enable row level security;
revoke all on public.speed_profiles, public.speed_demo_ledger from public, anon, authenticated;
grant select, insert, update on public.speed_profiles to authenticated;
grant select on public.speed_demo_ledger to authenticated;
create policy profile_owner on public.speed_profiles for all to authenticated
 using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy demo_owner on public.speed_demo_ledger for select to authenticated using ((select auth.uid())=id);

-- Serialize purchases and compute price on the server. No real subscription is created here.
create function speed_private.record_demo(expected_count integer,box text,period integer,receipt text)
returns void language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); ledger public.speed_demo_ledger; h bigint:=0; i integer;
 gross integer; net integer; fees integer; item jsonb;
 today date:=(now() at time zone 'Africa/Brazzaville')::date;
begin
 if uid is null or box is null or box !~ '^[A-Z0-9]{9}$' or period is null or period not between 1 and 3
   or receipt is null or receipt !~ '^SP-[A-F0-9]{8}-[0-9]{6,15}$' then raise exception 'Bad request'; end if;
 perform 1 from public.speed_profiles where id=uid for update;
 if not found then raise exception 'Missing profile'; end if;
 insert into public.speed_demo_ledger(id) values(uid) on conflict do nothing;
 select * into ledger from public.speed_demo_ledger where id=uid for update;
 if ledger.count is distinct from expected_count then raise exception 'Stale quote'; end if;
 for i in 1..9 loop h:=(h*31+ascii(substr(box,i,1)))%4; end loop;
 gross:=(15000+10000*h)*period;
 net:=case when ledger.count%6=5 then gross*85/100 else gross end;
 fees:=(net*35+999)/1000+case when net<10000 then 50 else 100 end;
 item:=jsonb_build_object('reference',receipt,'day',today,'months',period,'total',net+fees,'discount',gross-net);
 update public.speed_demo_ledger set count=ledger.count+1,
  expiry=(greatest(today,ledger.expiry)+make_interval(months=>period))::date,
  history=jsonb_build_array(item)||(ledger.history - 11) where id=uid;
 update public.speed_profiles set box=record_demo.box where id=uid;
end $$;
revoke all on function speed_private.record_demo from public, anon, authenticated;
grant execute on function speed_private.record_demo to authenticated;
create function public.record_speed_demo(expected_count integer,box text,period integer,receipt text)
returns void language sql security invoker set search_path='' as $$
 select speed_private.record_demo(expected_count,box,period,receipt)
$$;
revoke all on function public.record_speed_demo from public, anon, authenticated;
grant execute on function public.record_speed_demo to authenticated;

-- Only a trusted payment system may record real purchases. Never trust a browser success screen.
create table speed_private.confirmations(
 provider_reference text primary key check(length(provider_reference) between 1 and 150),
 customer uuid not null references public.speed_profiles on delete cascade,
 box text not null check(box ~ '^[A-Z0-9]{9}$'),
 expires date not null, gross integer not null check(gross between 1 and 1000000),
 discount integer not null, fees integer not null, total integer not null,
 purchase_no integer not null, unique(customer,purchase_no)
);
create index speed_expiry on speed_private.confirmations(customer,expires desc);
create table speed_private.deliveries(
 id uuid primary key default gen_random_uuid(),
 customer uuid not null references public.speed_profiles on delete cascade,
 expires date not null, due date not null, channel text not null check(channel in ('email','sms')),
 claimed_at timestamptz not null default now(),sent_at timestamptz,
 unique(customer,expires,due,channel)
);
alter table speed_private.confirmations enable row level security;
alter table speed_private.deliveries enable row level security;
revoke all on all tables in schema speed_private from public,anon,authenticated;
grant select,insert,update on all tables in schema speed_private to service_role;
grant select,update on public.speed_profiles to service_role;
create function public.speed_confirm(p_customer uuid,p_reference text,p_box text,p_expiry date,p_gross integer,p_total integer)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer; reduction integer; fee integer; net integer; prior speed_private.confirmations;
begin
 perform 1 from public.speed_profiles where id=p_customer for update;
 if not found then raise exception 'Unknown customer'; end if;
 select * into prior from speed_private.confirmations where provider_reference=p_reference;
 if found then
   if (prior.customer,prior.total,prior.box,prior.expires,prior.gross) is distinct from
      (p_customer,p_total,p_box,p_expiry,p_gross) then raise exception 'Inconsistent reference'; end if;
   return prior.purchase_no;
 end if;
 select count(*)+1 into n from speed_private.confirmations where customer=p_customer;
 reduction:=case when n%6=0 then round(p_gross*0.15)::integer else 0 end;
 net:=p_gross-reduction;
 fee:=(net*35+999)/1000+case when net<10000 then 50 else 100 end;
 if net+fee is distinct from p_total then raise exception 'Payment total mismatch'; end if;
 insert into speed_private.confirmations values(p_reference,p_customer,p_box,p_expiry,p_gross,reduction,fee,p_total,n);
 update public.speed_profiles set box=p_box where id=p_customer;
 return n;
end $$;
revoke all on function public.speed_confirm from public,anon,authenticated;
grant execute on function public.speed_confirm to service_role;

-- Verify contact ownership at send time. No browser-provided destination is trusted.
create view speed_private.targets as
 select p.id as customer,max(c.expires) as expires,
 case when u.email_confirmed_at is not null and lower(u.email)=lower(p.email) then u.email end as email,
 case when u.phone_confirmed_at is not null and ltrim(u.phone,'+')=ltrim(p.phone,'+') then p.phone end as sms
 from public.speed_profiles p join auth.users u on u.id=p.id
 join speed_private.confirmations c on c.customer=p.id
 where p.reminders group by p.id,u.email_confirmed_at,u.email,u.phone_confirmed_at,u.phone;
revoke all on speed_private.targets from public,anon,authenticated;
grant select on speed_private.targets to service_role;

create function public.speed_due(p_day date default (now() at time zone 'Africa/Brazzaville')::date)
returns table(delivery uuid,channel text,destination text,expires date)
language sql security invoker set search_path='' as $$
 with candidates as (
   select t.customer,t.expires,c.kind,c.dest
   from speed_private.targets t cross join lateral (values('email',t.email),('sms',t.sms)) c(kind,dest)
   where c.dest is not null and (t.expires=p_day+7 or
     (c.kind='email' and p_day>=t.expires+7 and (p_day-t.expires)%7=0))
 ), jobs as (
   insert into speed_private.deliveries as d(customer,expires,due,channel)
   select customer,expires,p_day,kind from candidates
   on conflict (customer,expires,due,channel) do update set claimed_at=now()
   where d.sent_at is null and d.claimed_at<now()-interval '30 minutes'
   returning d.id,d.customer,d.channel,d.expires
 )
 select j.id,j.channel,c.dest,j.expires from jobs j join candidates c
 on c.customer=j.customer and c.kind=j.channel and c.expires=j.expires
$$;
create function public.speed_still_due(job uuid) returns boolean
language sql security invoker set search_path='' as $$
 select exists(select 1 from speed_private.deliveries d join speed_private.targets t
 on d.customer=t.customer and d.expires=t.expires where d.id=job and d.sent_at is null
 and d.due=(now() at time zone 'Africa/Brazzaville')::date)
$$;
create function public.speed_sent(job uuid) returns void language sql security invoker set search_path='' as $$
 update speed_private.deliveries set sent_at=now() where id=job and sent_at is null
$$;
revoke all on function public.speed_due,public.speed_still_due,public.speed_sent from public,anon,authenticated;
grant execute on function public.speed_due,public.speed_still_due,public.speed_sent to service_role;
commit;
