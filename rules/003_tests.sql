-- Sirf khali TEST database par, 001 aur 002 ke baad, superuser se. Sab rollback hota hai.
\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.must_fail(label text, q text, want text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE q;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> want THEN RAISE EXCEPTION 'FAIL %: got % %', label, SQLSTATE, SQLERRM; END IF;
    RAISE NOTICE 'PASS %', label; RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: statement succeeded', label;
END $$;

INSERT INTO tenants (id,name,slug) VALUES ('a0000000-0000-0000-0000-000000000000','A','a'),('b0000000-0000-0000-0000-000000000000','B','b');
INSERT INTO properties (id,tenant_id,code,name,property_type,address,city,state,pincode) VALUES
 ('a1000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','P1','PA','BOYS_PG','x','Noida','UP','201301'),
 ('b1000000-0000-0000-0000-000000000000','b0000000-0000-0000-0000-000000000000','P1','PB','BOYS_PG','x','Gurgaon','HR','122001');
INSERT INTO buildings VALUES ('a2000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','B1');
INSERT INTO floors VALUES ('a3000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a2000000-0000-0000-0000-000000000000',1);
INSERT INTO rooms (id,tenant_id,property_id,building_id,floor_id,room_number,sharing_capacity) VALUES
 ('a4000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a2000000-0000-0000-0000-000000000000','a3000000-0000-0000-0000-000000000000','101',1);
INSERT INTO beds (id,tenant_id,property_id,room_id,bed_number) VALUES ('a5000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a4000000-0000-0000-0000-000000000000','1');
INSERT INTO residents (id,tenant_id,property_id,full_name,phone) VALUES
 ('a6000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','R1','1'),
 ('a7000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','R2','2');
INSERT INTO fee_types (id,tenant_id,code,name) VALUES ('a8000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','RENT','Rent');

SELECT pg_temp.must_fail('room capacity', $q$INSERT INTO beds (tenant_id,property_id,room_id,bed_number) VALUES ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a4000000-0000-0000-0000-000000000000','2')$q$, '23514');
INSERT INTO bed_allocations (tenant_id,property_id,resident_id,bed_id,start_date,status) VALUES ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a6000000-0000-0000-0000-000000000000','a5000000-0000-0000-0000-000000000000','2027-01-01','ACTIVE');
SELECT pg_temp.must_fail('double booking', $q$INSERT INTO bed_allocations (tenant_id,property_id,resident_id,bed_id,start_date,status) VALUES ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a7000000-0000-0000-0000-000000000000','a5000000-0000-0000-0000-000000000000','2027-02-01','ACTIVE')$q$, '23P01');
SELECT pg_temp.must_fail('cross-tenant FK', $q$INSERT INTO residents (tenant_id,property_id,full_name,phone) VALUES ('a0000000-0000-0000-0000-000000000000','b1000000-0000-0000-0000-000000000000','x','3')$q$, '23503');

INSERT INTO invoices (id,tenant_id,property_id,billing_scope,resident_id,invoice_no,billing_key,issue_date,due_date,total_amount) VALUES
 ('a9000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','RESIDENT','a6000000-0000-0000-0000-000000000000','I1','rent:r1:2027-01','2027-01-01','2027-01-05',5000);
INSERT INTO invoice_items (tenant_id,invoice_id,fee_type_id,description,unit_rate,amount) VALUES ('a0000000-0000-0000-0000-000000000000','a9000000-0000-0000-0000-000000000000','a8000000-0000-0000-0000-000000000000','Rent',5000,5000);
UPDATE invoices SET status='ISSUED' WHERE id='a9000000-0000-0000-0000-000000000000';
SELECT pg_temp.must_fail('issued invoice immutable', $q$UPDATE invoices SET total_amount=1 WHERE invoice_no='I1'$q$, '23001');
SELECT pg_temp.must_fail('issued items immutable', $q$DELETE FROM invoice_items$q$, '23001');

INSERT INTO payments (id,tenant_id,property_id,resident_id,amount,method,gateway,gateway_payment_id,idempotency_key,status,paid_at) VALUES
 ('aa000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a6000000-0000-0000-0000-000000000000',6000,'GATEWAY','razorpay','pay_1','k1','SUCCESS',now());
SELECT pg_temp.must_fail('duplicate gateway payment', $q$INSERT INTO payments (tenant_id,property_id,resident_id,amount,method,gateway,gateway_payment_id,idempotency_key,status,paid_at) VALUES ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','a6000000-0000-0000-0000-000000000000',6000,'GATEWAY','razorpay','pay_1','k2','SUCCESS',now())$q$, '23505');
INSERT INTO payment_allocations (tenant_id,payment_id,invoice_id,amount) VALUES ('a0000000-0000-0000-0000-000000000000','aa000000-0000-0000-0000-000000000000','a9000000-0000-0000-0000-000000000000',3000);
SELECT pg_temp.must_fail('invoice over-pay', $q$INSERT INTO payment_allocations (tenant_id,payment_id,invoice_id,amount) VALUES ('a0000000-0000-0000-0000-000000000000','aa000000-0000-0000-0000-000000000000','a9000000-0000-0000-0000-000000000000',2500)$q$, '23514');
SELECT pg_temp.must_fail('refund of allocated money', $q$INSERT INTO refunds (tenant_id,payment_id,amount,reason,idempotency_key) VALUES ('a0000000-0000-0000-0000-000000000000','aa000000-0000-0000-0000-000000000000',3500,'x','rf1')$q$, '23514');
INSERT INTO audit_logs (tenant_id,action,resource_type,request_id) VALUES ('a0000000-0000-0000-0000-000000000000','x','y','r');
SELECT pg_temp.must_fail('audit immutable', $q$DELETE FROM audit_logs$q$, '23001');

-- RLS, app role ke roop mein
SET LOCAL ROLE staysphere_app;
DO $$ BEGIN IF (SELECT count(*) FROM properties) <> 0 THEN RAISE EXCEPTION 'FAIL no context'; END IF; RAISE NOTICE 'PASS no context = zero rows'; END $$;
SELECT set_config('app.tenant_id','b0000000-0000-0000-0000-000000000000',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM properties) <> 1 OR (SELECT count(*) FROM residents) <> 0 OR (SELECT count(*) FROM invoice_balances) <> 0 THEN
    RAISE EXCEPTION 'FAIL tenant isolation'; END IF;
  RAISE NOTICE 'PASS tenant isolation';
END $$;
SELECT pg_temp.must_fail('RLS blocks foreign insert', $q$INSERT INTO fee_types (tenant_id,code,name) VALUES ('a0000000-0000-0000-0000-000000000000','Z','Z')$q$, '42501');
SELECT pg_temp.must_fail('app cannot read password hash', $q$SELECT password_hash FROM users$q$, '42501');
SELECT set_config('app.tenant_id','a0000000-0000-0000-0000-000000000000',true);
DO $$ BEGIN IF (SELECT outstanding FROM invoice_balances) <> 2000 THEN RAISE EXCEPTION 'FAIL balance'; END IF; RAISE NOTICE 'PASS outstanding balance'; END $$;
ROLLBACK;
