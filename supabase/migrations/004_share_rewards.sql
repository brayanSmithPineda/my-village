-- Retain earned companions. Each distinct friendship pays once, even after reconnecting.
begin;
alter table public.neighbor_settings add column charm boolean not null default false;
create table public.friend_rewards(
 a uuid references auth.users on delete cascade,
 b uuid references auth.users on delete cascade,
 primary key(a,b), check(a<b)
);
alter table public.friend_rewards enable row level security;
revoke all on public.friend_rewards from public,anon,authenticated;

-- Honor existing invites that produced a request and previously completed referrals.
update public.neighbor_settings s set companion=true
 where exists(select from public.neighbor_pairs p where s.person in(p.a,p.b) and p.requested<>s.person);
update public.neighbor_settings s set charm=true where referral_used or exists(
 select from public.neighbor_pairs p join public.neighbor_settings q on q.person=p.requested
 where s.person in(p.a,p.b) and p.accepted is not null and q.referral_used and s.companion);
insert into public.friend_rewards select a,b from public.neighbor_pairs where accepted is not null;
update public.neighbor_settings s set bonus=bonus+50*(
 select count(*) from public.friend_rewards r where s.person in(r.a,r.b)
) where exists(select from public.friend_rewards r where s.person in(r.a,r.b));

create or replace function public.neighborhood(op text default 'read', args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 me uuid:=auth.uid(); peer uuid:=(args->>'peer')::uuid; target uuid; n integer;
 lo uuid; hi uuid; linked boolean; finish boolean; label text:=left(coalesce(args->>'note',''),120);
 mine public.neighbor_settings; other public.neighbor_settings;
 week_start timestamptz:=date_trunc('week',now() at time zone 'UTC') at time zone 'UTC';
 result jsonb; until_time timestamptz;
begin
 if me is null then raise exception 'Sign in to use Friends.'; end if;
 if not exists(select from neighbor_settings where person=me) then
   insert into neighbor_settings(person) values(me) on conflict do nothing;
 end if;
 if op='request' then
   select person into peer from neighbor_settings where code=upper(trim(args->>'code'));
   if not exists(select from profiles where id=me) then raise exception 'Choose your display name first.';end if;
   if peer is null then raise exception 'Check your friend code and try again.'; end if;
 end if;
 if peer=me then raise exception 'That is your own friend code.'; end if;
 lo:=least(me,peer);hi:=greatest(me,peer);
 select * into mine from neighbor_settings where person=me;
 if peer is not null then
   select * into other from neighbor_settings where person=peer;
   linked:=exists(select 1 from neighbor_pairs where a=lo and b=hi and accepted is not null);
   if not linked and op not in ('request','accept','remove') then raise exception 'Connect first.'; end if;
 elsif op in ('expedition','accept','remove','visit','gift','tidy','pet','water','build','note','joinTrail','cheer','join') then
   raise exception 'Choose a friend.';
 end if;
 if op='share' then
   update neighbor_settings set companion=true where person=me;
 elsif op='request' then
   if linked then raise exception 'You are already friends.';end if;
   insert into neighbor_pairs(a,b,requested) values(lo,hi,me) on conflict do nothing;
   if found then insert into neighbor_events(actor,recipient,kind) values(me,peer,'request'); end if;
 elsif op='accept' then
   update neighbor_pairs set accepted=now() where a=lo and b=hi and requested=peer and accepted is null;
   if not found then raise exception 'Request no longer available.';end if;
   insert into friend_rewards(a,b) values(lo,hi) on conflict do nothing;
   if found then
     update neighbor_settings set bonus=bonus+50 where person in(lo,hi);
   end if;
   insert into neighbor_events(actor,recipient,kind) values(me,peer,'accept');
 elsif op='remove' then
   delete from neighbor_pairs where a=lo and b=hi;
   update neighbor_settings set partner=null,paired=false,active_until=null where person in (me,peer) and partner in (me,peer);
   update neighbor_settings set adventure=null,joined=null where (person=me and adventure=peer) or (person=peer and adventure=me);
 elsif op='privacy' then
   update neighbor_settings set presence=coalesce((args->>'presence')::boolean,presence),
      goals=coalesce((args->>'goals')::boolean,goals) where person=me;
 elsif op='rotate' then update neighbor_settings set code=default where person=me;
 elsif op='seen' then update neighbor_settings set seen=now() where person=me;
 elsif op='expedition' then
   update neighbor_pairs set expedition=seconds where a=lo and b=hi and points>=35 and expedition is null;
 elsif op='trail' then
   update neighbor_settings set adventure=me,joined=now() where person=me and (joined is null or joined<week_start);
   if found then insert into neighbor_events(actor,recipient,kind)
    select me,case when a=me then b else a end,'trail' from neighbor_pairs where me in(a,b) and accepted is not null;end if;
 elsif op='joinTrail' then
   if other.adventure is distinct from peer or other.joined<week_start then raise exception 'Trail has ended.';end if;
   update neighbor_settings set adventure=peer,joined=now() where person=me and (joined is null or joined<week_start);
   if found then
     insert into neighbor_events(actor,recipient,kind) values(me,peer,'joined');
     if (select sum(w.seconds)>=5400 from neighbor_settings q join neighbor_work w on w.person=q.person and w.stamp>=q.joined where q.adventure=peer and q.joined>=week_start) then
       update neighbor_settings set bonus=bonus+10,trail_reward=week_start where adventure=peer and joined>=week_start and trail_reward is distinct from week_start;
     end if;
   end if;
 elsif op in ('water','tidy','pet','build','gift','note','visit','cheer') then
   if op='gift' and not exists(select from neighbor_pairs where a=lo and b=hi and points>=5) then raise exception 'Reach friendship level 2 first.';end if;
   if op in ('note','visit','cheer') and exists(select from neighbor_events where actor=me and recipient=peer and kind=op and stamp>now()-interval '1 minute') then
      if op='visit' then return '{}'::jsonb; end if;
      raise exception 'Wait a minute before sending another.';end if;
   insert into neighbor_events(actor,recipient,kind,note) values(me,peer,op,case when op='note' then label else '' end) on conflict do nothing;
   if not found then raise exception 'You already helped this friend today.';end if;
   if op='water' then update neighbor_settings set water=water+300 where person=peer;end if;
   if op='pet' then update neighbor_settings set hearts=hearts+2 where person=peer;end if;
   if op='gift' then update neighbor_settings set bonus=bonus+3 where person=peer;end if;
   if op='build' then update neighbor_pairs set seconds=seconds+300 where a=lo and b=hi;end if;
   update neighbor_pairs set points=points+case when op in ('note','visit','cheer') then 1 else 3 end where a=lo and b=hi;
 elsif op='react' then
   update neighbor_events set reaction='heart' where id=(args->>'event')::uuid and recipient=me and reaction is null returning actor into target;
   if found and exists(select from neighbor_pairs where a=least(me,target) and b=greatest(me,target) and accepted is not null) then
     insert into neighbor_events(actor,recipient,kind) values(me,target,'thanks');
   end if;
 elsif op in ('start','join') then
   if args->>'until' is null then raise exception 'Choose a duration.';end if;
   until_time:=least((args->>'until')::timestamptz,now()+interval '3 hours');
   if until_time is null or until_time<=now() then raise exception 'Timer has ended.'; end if;
   if op='join' then
     update neighbor_settings set paired=true,partner=me where person=peer and active_until>now() and not paired
      and (partner=me or (presence and partner is null));
     if not found then raise exception 'This session is no longer open.'; end if;
   end if;
   update neighbor_settings set partner=peer,paired=op='join',active_until=until_time where person=me;
   if peer is not null then insert into neighbor_events(actor,recipient,kind) values(me,peer,case when op='join' then 'together' else 'invite' end);end if;
 elsif op='credit' then
   n:=(args->>'seconds')::int;
   finish:=coalesce((args->>'done')::boolean,false);
   insert into neighbor_work(person,token,seconds) values(me,left(args->>'token',80),n) on conflict do nothing;
   if not found then return '{}'::jsonb;end if;
   if mine.joined>=week_start then perform pg_advisory_xact_lock(hashtext(mine.adventure::text));end if;
   update neighbor_settings set active_until=null,partner=null,paired=false,
     bonus=bonus+case when finish and paired then 3 else 0 end where person=me;
   -- Only a new, finished timer from the code recipient qualifies.
   -- Choose one inviter even if several requests were accepted.
   if finish and n>0 and not mine.referral_used then
     select case when a=me then b else a end into target from neighbor_pairs
       where requested=me and me in(a,b) and accepted is not null
       order by accepted,a,b limit 1;
     if target is not null then
       update neighbor_settings set referral_used=true,charm=true
         where person=me and not referral_used;
       if found then update neighbor_settings set charm=true where person=target; end if;
     end if;
   end if;
   if n>0 then
     update neighbor_pairs set seconds=seconds+n,points=points+case when finish then 2 else 0 end+
       case when mine.paired and mine.partner in(a,b) and finish then 5 else 0 end where me in(a,b) and accepted is not null;
     insert into neighbor_events(actor,recipient,kind,note)
       select me,case when a=me then b else a end,'focus',(n/60)::text from neighbor_pairs
        where me in(a,b) and accepted is not null and n>=60;
   end if;
   if mine.joined>=week_start then
     if (select count(distinct q.person)>=2 and sum(w.seconds)>=5400 from neighbor_settings q
          left join neighbor_work w on w.person=q.person and w.stamp>=q.joined
          where q.adventure=mine.adventure and q.joined>=week_start) then
       update neighbor_settings set bonus=bonus+10,trail_reward=week_start
         where adventure=mine.adventure and joined>=week_start and trail_reward is distinct from week_start;
     end if;
   end if;
 elsif op='built' then
   insert into neighbor_work(person,token,seconds) values(me,'built-'||left(args->>'token',64),0) on conflict do nothing;
   if not found then return '{}'::jsonb;end if;
   insert into neighbor_events(actor,recipient,kind,note)
     select me,case when a=me then b else a end,'built',label from neighbor_pairs where me in(a,b) and accepted is not null;
 elsif op='read' then
   select jsonb_build_object('id',me,'code',mine.code,
    'companion',mine.companion,'charm',mine.charm,
    'connections',(select count(*) from friend_rewards where me in(a,b)),
    'canEarn',not mine.referral_used and exists(select from neighbor_pairs where requested=me and me in(a,b) and accepted is not null),
    'goals',mine.goals,'presence',mine.presence,'bonus',mine.bonus,'water',mine.water,'hearts',mine.hearts,
    'waitingForFriend',exists(
      select from neighbor_pairs r join neighbor_settings q on q.person=r.requested
       where me in(r.a,r.b) and r.requested<>me and not q.referral_used and r.accepted is not null
       and not exists(select from neighbor_pairs prior where prior.requested=r.requested
         and (prior.accepted,prior.a,prior.b)<(r.accepted,r.a,r.b))),
    'partner',case when mine.paired and mine.active_until>now() and exists(select from neighbor_settings q where q.person=mine.partner and q.partner=me and q.paired and q.active_until>now()) then mine.partner end,
    'unread',exists(select from neighbor_events where recipient=me and stamp>mine.seen),
    'trail',case when mine.joined>=week_start then (select jsonb_build_object('host',mine.adventure,'count',count(distinct q.person),
      'seconds',coalesce(sum(w.seconds),0),'week',week_start) from neighbor_settings q left join neighbor_work w on w.person=q.person and w.stamp>=q.joined
      where q.adventure=mine.adventure and q.joined>=week_start) end,
    'friends',coalesce((select jsonb_agg(jsonb_build_object('id',q.person,'name',p.display_name,'status',case when r.accepted is not null then 'friends' when r.requested=me then 'sent' else 'request' end,
      'expedition',r.expedition,'points',r.points,'seconds',r.seconds,'trail',r.accepted is not null and q.adventure=q.person and q.joined>=week_start,
      'helped',exists(select from neighbor_events e where e.actor=me and e.recipient=q.person and e.day=(now() at time zone 'UTC')::date and e.kind in('water','tidy','pet','gift','build')),
      'until',case when r.accepted is not null and q.active_until>now() and (q.partner=me or (q.presence and q.partner is null)) then q.active_until end,
      'paired',coalesce(q.paired and q.partner=me,false),'city',case when r.accepted is not null then
        (c.data-'districts'-'stops')||jsonb_build_object('stops','[]'::jsonb,'districts',coalesce((select jsonb_agg(jsonb_build_object(
          'id',d->>'id','color',d->>'color','emoji',case when q.goals then d->>'emoji' else '🌿' end,
          'name',case when q.goals then d->>'name' else 'Plot' end,'vision','')) from jsonb_array_elements(c.data->'districts') d),'[]'::jsonb)) end) order by p.display_name)
       from neighbor_pairs r join neighbor_settings q on q.person=case when r.a=me then r.b else r.a end
       join profiles p on p.id=q.person left join cities_public c on c.user_id=q.person where me in(r.a,r.b)),'[]'::jsonb),
    'events',coalesce((select jsonb_agg(row_to_json(e)) from (select x.id,x.actor,x.kind,x.note,x.stamp,x.reaction,p.display_name as name
       from neighbor_events x join profiles p on x.actor=p.id join neighbor_pairs r on r.a=least(x.actor,me) and r.b=greatest(x.actor,me)
       where x.recipient=me and (r.accepted is not null or x.kind='request') and x.stamp>=coalesce(r.accepted,x.stamp) order by x.stamp desc limit 40)e),'[]'::jsonb))
   into result;
   return result;
 else raise exception 'Unknown action.'; end if;
 return '{}'::jsonb;
end $$;
revoke all on function public.neighborhood(text,jsonb) from public,anon;
grant execute on function public.neighborhood(text,jsonb) to authenticated;
commit;
