-- Chạy MỘT lần trong Supabase > SQL Editor. Dòng kết quả cuối cùng là mã gia đình.
begin;

create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 80),
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);
create table public.family_code (
  only_row boolean primary key default true check (only_row),
  code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
);
insert into public.family_code default values;
create table public.settings (
  only_row boolean primary key default true check (only_row),
  theme text not null default '', cover text, background text
);
insert into public.settings default values;

create table public.people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  nickname text, gender text check (gender in ('m', 'f')),
  birth text, death text, death_lunar text, deceased boolean not null default false,
  hometown text, job text, bio text check (length(bio) <= 50000), avatar text,
  father_id uuid references public.people on delete set null,
  mother_id uuid references public.people on delete set null,
  spouse_id uuid references public.people on delete set null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (id <> father_id and id <> mother_id and id <> spouse_id)
);
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 200),
  cover text, date text, place text, story text check (length(story) <= 50000),
  people uuid[] not null default '{}',
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories on delete cascade,
  path text not null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index on public.photos (memory_id);

create function public.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = auth.uid()) $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = auth.uid() and is_admin) $$;

-- Vào nhà bằng mã gia đình. Người đầu tiên vào là quản trị viên.
create function public.join_family(code text, name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.family_code f where f.code = lower(trim(join_family.code))) then
    raise exception 'Mã gia đình không đúng';
  end if;
  lock table public.members in share row exclusive mode;
  insert into public.members (user_id, name, is_admin)
  values (auth.uid(), trim(join_family.name), not exists (select 1 from public.members))
  on conflict do nothing;
end $$;

alter table public.members enable row level security;
alter table public.family_code enable row level security;
alter table public.settings enable row level security;
alter table public.people enable row level security;
alter table public.memories enable row level security;
alter table public.photos enable row level security;

revoke all on public.members, public.family_code, public.settings, public.people, public.memories, public.photos from anon, authenticated;
revoke execute on function public.is_member(), public.is_admin(), public.join_family(text, text) from public, anon;
grant execute on function public.is_member(), public.is_admin(), public.join_family(text, text) to authenticated;

grant select on public.members, public.family_code, public.settings to authenticated;
grant update (theme, cover, background) on public.settings to authenticated;
grant select, insert, delete on public.people, public.memories, public.photos to authenticated;
-- Chỉ cho sửa các cột nội dung, không cho đổi created_by
grant update (name, nickname, gender, birth, death, death_lunar, deceased, hometown, job, bio, avatar, father_id, mother_id, spouse_id)
  on public.people to authenticated;
grant update (title, cover, date, place, story, people) on public.memories to authenticated;

create policy "xem" on public.members for select to authenticated using (public.is_member());
create policy "xem" on public.family_code for select to authenticated using (public.is_admin());
create policy "xem" on public.settings for select to authenticated using (public.is_member());
create policy "sửa" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "xem" on public.people for select to authenticated using (public.is_member());
create policy "thêm" on public.people for insert to authenticated with check (public.is_member() and created_by = auth.uid());
create policy "sửa" on public.people for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "xóa" on public.people for delete to authenticated using (public.is_member() and (created_by = auth.uid() or public.is_admin()));

create policy "xem" on public.memories for select to authenticated using (public.is_member());
create policy "thêm" on public.memories for insert to authenticated with check (public.is_member() and created_by = auth.uid());
create policy "sửa" on public.memories for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "xóa" on public.memories for delete to authenticated using (public.is_member() and (created_by = auth.uid() or public.is_admin()));

create policy "xem" on public.photos for select to authenticated using (public.is_member());
create policy "thêm" on public.photos for insert to authenticated with check (public.is_member() and created_by = auth.uid());
create policy "xóa" on public.photos for delete to authenticated using (public.is_member() and (created_by = auth.uid() or public.is_admin()));

-- Kho ảnh riêng tư: chỉ thành viên xem được, qua đường dẫn có hạn
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('family', 'family', false, 5242880, array['image/jpeg']);
create policy "family xem" on storage.objects for select to authenticated using (bucket_id = 'family' and public.is_member());
create policy "family thêm" on storage.objects for insert to authenticated with check (bucket_id = 'family' and public.is_member());
create policy "family xóa" on storage.objects for delete to authenticated
  using (bucket_id = 'family' and public.is_member() and (owner_id = auth.uid()::text or public.is_admin()));

commit;
select code as ma_gia_dinh from public.family_code;
