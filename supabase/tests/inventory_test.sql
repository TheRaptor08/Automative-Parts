\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on

-- test helpers ---------------------------------------------------------
create or replace function t_check(label text, ok boolean) returns text language plpgsql as $$
begin
  if not ok then raise exception 'FAIL: %', label; end if;
  return 'PASS: ' || label;
end $$;
create or replace function t_error(label text, stmt text, pattern text) returns text language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAIL (no error): %', label;
exception when others then
  if sqlerrm like 'FAIL (no error)%' then raise; end if;
  if sqlerrm !~* pattern then raise exception 'FAIL: % – got error "%"', label, sqlerrm; end if;
  return 'PASS: ' || label || '  [' || sqlerrm || ']';
end $$;
create or replace function t_stock(code text) returns text language sql security definer as $$
  select v.sealed_boxes || '+' || v.loose_pcs from stock_view v where v.code = $1
$$;
grant execute on function t_check(text, boolean), t_error(text, text, text), t_stock(text) to authenticated;

-- users ----------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
 ('00000000-0000-0000-0000-000000000001', 'owner@shop.in',   '{"full_name":"Meet (Owner)"}', '{}'),
 ('00000000-0000-0000-0000-000000000002', 'manager@shop.in', '{"full_name":"Manager Mehta"}', '{"role":"manager"}'),
 ('00000000-0000-0000-0000-000000000003', 'sales@shop.in',   '{"full_name":"Suresh"}',        '{"role":"sales"}'),
 ('00000000-0000-0000-0000-000000000004', 'buyer@shop.in',   '{"full_name":"Ramesh"}',        '{"role":"purchase"}'),
 ('00000000-0000-0000-0000-000000000005', 'store@shop.in',   '{"full_name":"Store Staff"}',   '{"role":"inventory"}'),
 ('00000000-0000-0000-0000-000000000006', 'stranger@x.com',  '{"full_name":"Hacker"}',        '{}');

select t_check('first user becomes active owner',
  (select role = 'owner' and active from profiles where email = 'owner@shop.in'));
select t_check('owner-created staff are active with their role',
  (select bool_and(active) from profiles where email in ('manager@shop.in','sales@shop.in','buyer@shop.in','store@shop.in')));
select t_check('self sign-up is inactive',
  (select not active from profiles where email = 'stranger@x.com'));

set role authenticated;

-- OWNER: products -------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
select create_product('{"code":"2w-002","name":"Spark Plug","category_id":1,"pcs_per_box":10,"selling_price_box":900,"selling_price_piece":95,"purchase_price_box":700,"min_stock_pcs":30,"opening_boxes":6,"opening_loose_pcs":0}') is not null;
select create_product('{"code":"MT-001","name":"Engine Oil 1L","category_id":3,"pcs_per_box":12,"selling_price_box":4200,"selling_price_piece":360,"min_stock_pcs":24,"opening_boxes":2,"opening_loose_pcs":6}') is not null;
select create_product('{"code":"4W-001","name":"Oil Filter Swift","category_id":2,"pcs_per_box":12,"selling_price_box":2400,"selling_price_piece":210}') is not null;
select t_check('code stored uppercase, opening stock 6+0', t_stock('2W-002') = '6+0');
select t_check('opening 2 boxes + 6 loose', t_stock('MT-001') = '2+6');
select t_error('duplicate product code', $q$select create_product('{"code":"2W-002","name":"x","category_id":1,"pcs_per_box":10}')$q$, 'already exists');
select t_error('zero pieces per box', $q$select create_product('{"code":"BAD","name":"x","category_id":1,"pcs_per_box":0}')$q$, 'pieces per box');

-- PURCHASE staff --------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', false);
insert into suppliers (name, phone) values ('ABC Auto Distributors', '9800000000');
select post_purchase(jsonb_build_object(
  'supplier_id', (select id from suppliers where name = 'ABC Auto Distributors'),
  'invoice_no', 'PUR-001',
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='2W-002'), 'boxes', 5, 'price_per_box', 720)))) is not null;
select t_check('purchase adds 5 boxes → 11+0', t_stock('2W-002') = '11+0');
select t_check('purchase total = 5 × 720', (select total_amount = 3600 from purchases where invoice_no = 'PUR-001'));
select t_check('last purchase price saved as cost', (select purchase_price_box = 720 from product_costs pc join products p on p.id = pc.product_id where p.code = '2W-002'));
select t_error('duplicate supplier invoice', format($q$select post_purchase('{"supplier_id":"%s","invoice_no":"pur-001","items":[{"product_id":"%s","boxes":1}]}')$q$,
  (select id from suppliers limit 1), (select id from products where code='2W-002')), 'already been entered');
select t_error('purchase staff cannot sell', $q$select post_sale('{"items":[{"product_id":"00000000-0000-0000-0000-000000000000","unit":"box","qty":1}]}')$q$, 'permission');

-- SALES staff -----------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
insert into customers (name, customer_type) values ('Ravi Motors', 'garage');
select post_sale(jsonb_build_object('customer_id', (select id from customers where name='Ravi Motors'), 'bill_no', 'INV-1041',
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='2W-002'), 'unit', 'box', 'qty', 2)))) is not null;
select t_check('box sale takes 2 sealed boxes → 9+0', t_stock('2W-002') = '9+0');
select t_check('box sale priced from product (2 × 900)', (select total_amount = 1800 from sales where bill_no = 'INV-1041'));

select post_sale(jsonb_build_object('customer_name', '', 'bill_no', 'INV-1042',
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='2W-002'), 'unit', 'piece', 'qty', 3, 'unit_price', 90)))) is not null;
select t_check('piece sale auto-opens 1 box → 8 sealed + 7 loose', t_stock('2W-002') = '8+7');
select t_check('walk-in name filled in', (select customer_name = 'Walk-in customer' from sales where bill_no = 'INV-1042'));
select t_check('auto box opening recorded against the sale',
  (select count(*) = 1 from box_openings b join sales s on s.id = b.sale_id where s.bill_no = 'INV-1042'));

select post_sale(jsonb_build_object('bill_no', 'INV-1043',
  'items', jsonb_build_array(
     jsonb_build_object('product_id', (select id from products where code='MT-001'), 'unit', 'box', 'qty', 1),
     jsonb_build_object('product_id', (select id from products where code='MT-001'), 'unit', 'piece', 'qty', 5)))) is not null;
select t_check('1 box + 5 pcs of oil from 2+6 → 1+1 (no box opened)', t_stock('MT-001') = '1+1');

select post_sale(jsonb_build_object('bill_no', 'INV-1044',
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='MT-001'), 'unit', 'piece', 'qty', 13)))) is not null;
select t_check('13 pcs from 1+1 opens the last box → 0+0', t_stock('MT-001') = '0+0');

select t_error('cannot oversell pieces', format($q$select post_sale('{"items":[{"product_id":"%s","unit":"piece","qty":1000}]}')$q$, (select id from products where code='2W-002')), 'only 87 pc');
select t_error('cannot sell more sealed boxes than exist', format($q$select post_sale('{"items":[{"product_id":"%s","unit":"box","qty":9}]}')$q$, (select id from products where code='2W-002')), 'only 8 sealed');
select t_error('bill number used twice', format($q$select post_sale('{"bill_no":"inv-1041","items":[{"product_id":"%s","unit":"piece","qty":1}]}')$q$, (select id from products where code='2W-002')), 'already used');
select t_check('failed sales changed nothing', t_stock('2W-002') = '8+7');
select t_check('sales staff cannot see purchase cost', (select count(*) = 0 from product_costs));
select t_check('sales staff cannot see purchases', (select count(*) = 0 from purchases));
select t_check('sales staff cannot read activity log', (select count(*) = 0 from activity_log));
select t_error('sales staff cannot edit stock directly', $q$update product_stock set sealed_boxes = 999$q$, 'permission denied');
select t_error('sales staff cannot delete movements', $q$delete from stock_movements$q$, 'permission denied');
select t_error('sales staff cannot run reports', $q$select * from report_stock_valuation()$q$, 'permission');
select t_error('sales staff cannot reverse', format($q$select reverse_document('sale','%s','oops')$q$, (select id from sales where bill_no='INV-1041')), 'permission');
select t_check('dashboard hides money from sales staff', not (dashboard_summary() ? 'today_sales'));

-- manual box opening by sales
select open_box((select id from products where code='2W-002'), 1, 'Display stock') is not null;
select t_check('manual opening 8+7 → 7+17', t_stock('2W-002') = '7+17');

-- customer return
select post_return(jsonb_build_object('return_type','sale_return','customer_id',(select id from customers where name='Ravi Motors'),
  'reason','Wrong part', 'items', jsonb_build_array(
     jsonb_build_object('product_id',(select id from products where code='2W-002'),'boxes',1,'amount',900,'restock',true),
     jsonb_build_object('product_id',(select id from products where code='2W-002'),'loose_pcs',2,'amount',0,'restock',false)))) is not null;
select t_check('customer return restocks 1 box, damaged 2 pcs not restocked → 8+17', t_stock('2W-002') = '8+17');

-- INVENTORY staff: damage needs approval --------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', false);
select request_adjustment(jsonb_build_object('adj_type','damage','product_id',(select id from products where code='2W-002'),
  'loose_pcs_delta', -2, 'reason', 'Cracked insulator')) is not null;
select t_check('pending damage does not touch stock', t_stock('2W-002') = '8+17');
select t_error('damage cannot add stock', format($q$select request_adjustment('{"adj_type":"damage","product_id":"%s","loose_pcs_delta":5,"reason":"x"}')$q$, (select id from products where code='2W-002')), 'only reduce');
select t_error('inventory staff cannot approve', format($q$select decide_adjustment('%s', true)$q$, (select id from adjustments limit 1)), 'permission');

-- MANAGER ---------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
select decide_adjustment((select id from adjustments where status='pending'), true, 'OK');
select t_check('approved damage removes 2 pcs → 8+15', t_stock('2W-002') = '8+15');
select t_error('cannot approve twice', format($q$select decide_adjustment('%s', true)$q$, (select id from adjustments limit 1)), 'already been approved');

select request_adjustment(jsonb_build_object('adj_type','count_correction','product_id',(select id from products where code='2W-002'),
  'sealed_boxes_delta', 1, 'reason', 'Found 1 box in back room')) is not null;
select t_check('manager correction applies at once → 9+15', t_stock('2W-002') = '9+15');

-- reverse the 3-piece sale: pieces come back, opened box stays open
select reverse_document('sale', (select id from sales where bill_no='INV-1042'), 'Entered on wrong product');
select t_check('sale reversal returns 3 pcs → 9+18', t_stock('2W-002') = '9+18');
select t_check('reversed bill number can be reused', (select count(*) = 0 from sales where bill_no = 'INV-1042' and status = 'posted'));
select t_error('cannot reverse twice', format($q$select reverse_document('sale','%s','again')$q$, (select id from sales where bill_no='INV-1042')), 'already been reversed');
select t_error('auto box opening cannot be reversed alone', format($q$select reverse_document('box_opening','%s','x')$q$, (select id from box_openings where sale_id is not null limit 1)), 'opened for a sale');

-- reversing a purchase whose stock is already sold must fail
select post_purchase(jsonb_build_object('supplier_id', (select id from suppliers limit 1), 'invoice_no', 'PUR-002',
  'items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='4W-001'), 'boxes', 1, 'price_per_box', 1800)))) is not null;
select post_sale(jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', (select id from products where code='4W-001'), 'unit','box','qty',1)))) is not null;
select t_error('cannot reverse purchase after its stock was sold', format($q$select reverse_document('purchase','%s','typo')$q$, (select id from purchases where invoice_no='PUR-002')), 'Not enough stock for 4W-001');

-- return to supplier
select post_return(jsonb_build_object('return_type','purchase_return','supplier_id',(select id from suppliers limit 1),
  'reason','Defective batch', 'items', jsonb_build_array(jsonb_build_object('product_id',(select id from products where code='2W-002'),'boxes',2,'amount',1440)))) is not null;
select t_check('supplier return removes 2 boxes → 7+18', t_stock('2W-002') = '7+18');

-- pieces per box locked once real movements exist
select t_error('pieces per box cannot change after sales', format($q$select update_product('%s','{"pcs_per_box":12}')$q$, (select id from products where code='2W-002')), 'cannot change');
select update_product((select id from products where code='2W-002'), '{"selling_price_piece":99,"purchase_price_box":710}');
select t_check('price edit saved', (select selling_price_piece = 99 from products where code='2W-002'));

-- reports
select t_check('daily sales report works', (select count(*) >= 1 from report_daily_sales(current_date - 1, current_date)));
select t_check('sales by product excludes reversed sale',
  (select pieces_sold = 18 and boxes_sold = 1 from report_sales_by_product(current_date, current_date) where code = 'MT-001'));
select t_check('2W-002 sold = 2 boxes only (piece sale was reversed)',
  (select boxes_sold = 2 and pieces_sold = 0 from report_sales_by_product(current_date, current_date) where code = '2W-002'));
select t_check('stock valuation 2W-002 = 88 pcs / 10 × 710',
  (select stock_value = 6248 from report_stock_valuation() where code = '2W-002'));
select t_check('manager reads activity log', (select count(*) > 10 from activity_log));
select t_check('dashboard shows today sales to manager', dashboard_summary() ? 'today_sales');

-- import
select import_products('[
 {"code":"2W-010","name":"Clutch Cable","category":"2W","pcs_per_box":"20","opening_boxes":"3","opening_loose_pcs":"4","selling_price_box":"1500","selling_price_piece":"80"},
 {"code":"2W-002","name":"Spark Plug (NGK)","category":"2W","pcs_per_box":"10","opening_boxes":"99","selling_price_box":"","barcode":""},
 {"code":"XX-1","name":"Bad","category":"Bikes","pcs_per_box":"5"},
 {"code":"XX-2","name":"Bad box","category":"MT","pcs_per_box":"0"}
]')::text;
select t_check('import created new product with opening stock', t_stock('2W-010') = '3+4');
select t_check('import updated existing name but not stock', (select name = 'Spark Plug (NGK)' from products where code='2W-002') and t_stock('2W-002') = '7+18');
select t_check('blank import cells keep existing values', (select selling_price_box = 900 from products where code='2W-002'));
select t_check('import rejected bad rows', not exists (select 1 from products where code in ('XX-1','XX-2')));

-- OWNER: user access ------------------------------------------------------
select t_error('manager cannot change user roles', $q$select set_user_access('00000000-0000-0000-0000-000000000003','manager',true)$q$, 'Only the owner');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
select t_error('only owner cannot demote self', $q$select set_user_access('00000000-0000-0000-0000-000000000001','manager',true)$q$, 'at least one active owner');
select set_user_access('00000000-0000-0000-0000-000000000003', 'sales', false);

-- deactivated and outside users -----------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', false);
select t_check('deactivated staff see no products', (select count(*) = 0 from products));
select t_error('deactivated staff cannot sell', format($q$select post_sale('{"items":[{"product_id":"%s","unit":"piece","qty":1}]}')$q$, '00000000-0000-0000-0000-000000000000'), 'permission');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', false);
select t_check('self sign-up sees nothing', (select count(*) = 0 from stock_view) and (select count(*) = 0 from customers));
select t_error('self sign-up cannot add customers', $q$insert into customers(name) values ('x')$q$, 'row-level security');

reset role;
select t_error('ledger is append-only even for admins', $q$delete from stock_movements$q$, 'cannot be edited or deleted');
select t_check('ledger total equals stock table for every product',
  not exists (select 1 from products p join product_stock s on s.product_id = p.id
               where s.sealed_boxes <> (select coalesce(sum(sealed_boxes_delta),0) from stock_movements m where m.product_id = p.id)
                  or s.loose_pcs    <> (select coalesce(sum(loose_pcs_delta),0)    from stock_movements m where m.product_id = p.id)));
select 'ALL TESTS PASSED';
