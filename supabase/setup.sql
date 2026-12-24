-- Run once on a new Supabase project.
begin;
create table public.catalog_admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.catalog_admins enable row level security;
revoke all on public.catalog_admins from anon,authenticated;
create function public.is_catalog_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.catalog_admins where user_id=auth.uid()) $$;
revoke all on function public.is_catalog_admin() from public;
grant execute on function public.is_catalog_admin() to anon,authenticated;

create table public.categories(
 id uuid primary key,
 name text not null check(trim(name)<>'' and lower(trim(name))<>'all products'),
 rank integer not null check(rank>=0)
);
create unique index category_name on public.categories(lower(trim(name)));
create table public.products(
 id uuid primary key,
 category_id uuid not null references public.categories(id),
 model text not null check(trim(model)<>''),
 brand text not null check(trim(brand)<>''),
 name text not null check(trim(name)<>''),
 description text not null default '',
 specs jsonb not null default '[]' check(jsonb_typeof(specs)='array'),
 rank integer not null check(rank>=0),
 images text[] not null default '{}' check(cardinality(images)<=8),
 pdf text not null default '',
 status text not null check(status in ('published','draft','offline')),
 check(status<>'published' or cardinality(images)>0)
);
create unique index product_model on public.products(lower(trim(model)));
alter table public.categories enable row level security;
alter table public.products enable row level security;
revoke all on public.products,public.categories from anon,authenticated;
grant select on public.products,public.categories to anon,authenticated;
grant insert,update,delete on public.products,public.categories to authenticated;
create policy read_categories on public.categories for select to anon,authenticated using(true);
create policy read_products on public.products for select to anon,authenticated using(status='published');
create policy manage_products on public.products for all to authenticated
 using((select public.is_catalog_admin())) with check((select public.is_catalog_admin()));
create policy manage_categories on public.categories for all to authenticated
 using((select public.is_catalog_admin())) with check((select public.is_catalog_admin()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('catalog','catalog',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp']);
create policy published_assets on storage.objects for select to anon,authenticated
 using(bucket_id='catalog' and exists(
 select 1 from public.products p where p.status='published'
 and (storage.objects.name=any(p.images) or storage.objects.name=p.pdf)));
create policy admin_assets on storage.objects for all to authenticated
 using(bucket_id='catalog' and (select public.is_catalog_admin()))
 with check(bucket_id='catalog' and (select public.is_catalog_admin()));
insert into public.categories select * from jsonb_populate_recordset(null::public.categories,'[{"id": "00000000-0000-4000-8000-000000000000", "name": "XT Series", "rank": 0}, {"id": "00000000-0000-4000-8000-000000000001", "name": "AS Series", "rank": 1}, {"id": "00000000-0000-4000-8000-000000000002", "name": "AM Series", "rank": 2}]'::jsonb);
insert into public.products select * from jsonb_populate_recordset(null::public.products,'[{"id": "10000000-0000-4000-8000-000000000000", "model": "XT60L-F.G.Y", "category_id": "00000000-0000-4000-8000-000000000000", "name": "Female Power Connector", "brand": "AMASS", "description": "", "specs": [["Housing color", "Yellow"]], "images": ["/images/p1.jpg"], "pdf": "", "status": "published", "rank": 0}, {"id": "10000000-0000-4000-8000-000000000001", "model": "AS120-M.G.Y", "category_id": "00000000-0000-4000-8000-000000000001", "name": "Male Power Connector (2+4)", "brand": "AMASS", "description": "", "specs": [["Housing color", "Yellow"]], "images": ["/images/p3.png"], "pdf": "", "status": "published", "rank": 1}, {"id": "10000000-0000-4000-8000-000000000002", "model": "XT150-M.G.R", "category_id": "00000000-0000-4000-8000-000000000000", "name": "Male Power Connector", "brand": "AMASS", "description": "", "specs": [["Housing color", "Red"]], "images": ["/images/p2.jpg"], "pdf": "", "status": "published", "rank": 2}, {"id": "10000000-0000-4000-8000-000000000003", "model": "AM-1015E-M", "category_id": "00000000-0000-4000-8000-000000000002", "name": "Male Power Connector", "brand": "AMASS", "description": "", "specs": [["Housing color", "Red"]], "images": ["/images/p4.png"], "pdf": "", "status": "published", "rank": 3}, {"id": "10000000-0000-4000-8000-000000000004", "model": "XT90PB-F.G.Y", "category_id": "00000000-0000-4000-8000-000000000000", "name": "Female Power Connector", "brand": "AMASS", "description": "", "specs": [["Housing color", "Yellow"]], "images": ["/images/p5.png"], "pdf": "", "status": "published", "rank": 4}]'::jsonb);
commit;
