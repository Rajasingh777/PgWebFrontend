-- Business rules, indexes, Row Level Security, grants, seed plans.
BEGIN;

-- ---------- append-only / immutable ----------
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% on % is not allowed', TG_OP, TG_TABLE_NAME USING ERRCODE = 'restrict_violation'; END $$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['audit_logs','platform_audit_logs','financial_ledger','payment_allocations','credit_notes',
    'deposit_transactions','stock_transactions','resident_status_history','electricity_bills','electricity_bill_shares'] LOOP
    EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION forbid_change()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['invoices','payments','refunds','expenses','electricity_rates','meter_readings','bed_allocations'] LOOP
    EXECUTE format('CREATE TRIGGER no_delete BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION forbid_change()', t);
  END LOOP;
END $$;
CREATE TRIGGER no_update BEFORE UPDATE ON electricity_rates FOR EACH ROW EXECUTE FUNCTION forbid_change();

-- ---------- invoices ----------
CREATE FUNCTION guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'DRAFT' THEN RAISE EXCEPTION 'invoice must be created as DRAFT'; END IF;
    RETURN NEW;
  END IF;
  IF OLD.status = 'DRAFT' THEN
    IF NEW.status = 'ISSUED' AND NEW.total_amount <> (SELECT coalesce(sum(amount),0) FROM invoice_items WHERE invoice_id = NEW.id) THEN
      RAISE EXCEPTION 'invoice total does not match items' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status','updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','updated_at'])
     OR NOT (OLD.status = 'ISSUED' AND NEW.status IN ('ISSUED','VOID')) THEN
    RAISE EXCEPTION 'issued invoice is immutable' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.status = 'VOID' AND (SELECT coalesce(sum(amount),0) FROM payment_allocations WHERE invoice_id = NEW.id) <> 0 THEN
    RAISE EXCEPTION 'reverse allocations before voiding';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard BEFORE INSERT OR UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION guard_invoice();

CREATE FUNCTION guard_invoice_item() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE s text; inv uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.invoice_id <> OLD.invoice_id THEN RAISE EXCEPTION 'item cannot move'; END IF;
  IF TG_OP = 'DELETE' THEN inv := OLD.invoice_id; ELSE inv := NEW.invoice_id; END IF;
  SELECT status INTO s FROM invoices WHERE id = inv FOR UPDATE;
  IF s IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'items can change only on DRAFT invoice' USING ERRCODE = 'restrict_violation'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard BEFORE INSERT OR UPDATE OR DELETE ON invoice_items FOR EACH ROW EXECUTE FUNCTION guard_invoice_item();

-- ---------- payments ----------
CREATE FUNCTION guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'PENDING' THEN RAISE EXCEPTION 'completed payment is immutable' USING ERRCODE = 'restrict_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION guard_payment();

CREATE FUNCTION check_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p payments; i invoices; used numeric; refunded numeric; paid numeric; credited numeric; pair numeric;
BEGIN
  SELECT * INTO p FROM payments WHERE id = NEW.payment_id FOR UPDATE;
  SELECT * INTO i FROM invoices WHERE id = NEW.invoice_id FOR UPDATE;
  IF p.status <> 'SUCCESS' OR i.status <> 'ISSUED' THEN RAISE EXCEPTION 'need SUCCESS payment and ISSUED invoice'; END IF;
  IF p.property_id <> i.property_id OR p.currency <> i.currency THEN RAISE EXCEPTION 'property or currency mismatch'; END IF;
  IF i.billing_scope = 'RESIDENT' AND i.resident_id <> p.resident_id THEN RAISE EXCEPTION 'payment belongs to another resident'; END IF;
  SELECT coalesce(sum(amount),0) INTO used FROM payment_allocations WHERE payment_id = p.id;
  SELECT coalesce(sum(amount),0) INTO refunded FROM refunds WHERE payment_id = p.id AND status <> 'FAILED';
  SELECT coalesce(sum(amount),0) INTO paid FROM payment_allocations WHERE invoice_id = i.id;
  SELECT coalesce(sum(amount),0) INTO credited FROM credit_notes WHERE invoice_id = i.id;
  SELECT coalesce(sum(amount),0) INTO pair FROM payment_allocations WHERE payment_id = p.id AND invoice_id = i.id;
  IF used + refunded + NEW.amount > p.amount THEN RAISE EXCEPTION 'payment over-allocated' USING ERRCODE = 'check_violation'; END IF;
  IF NEW.amount > 0 AND paid + credited + NEW.amount > i.total_amount THEN RAISE EXCEPTION 'invoice over-paid' USING ERRCODE = 'check_violation'; END IF;
  IF pair + NEW.amount < 0 THEN RAISE EXCEPTION 'reversal exceeds allocation' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_amounts BEFORE INSERT ON payment_allocations FOR EACH ROW EXECUTE FUNCTION check_allocation();

CREATE FUNCTION check_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p payments; used numeric; refunded numeric;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'PENDING' OR NEW.amount <> OLD.amount OR NEW.payment_id <> OLD.payment_id THEN
      RAISE EXCEPTION 'refund cannot be changed' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO p FROM payments WHERE id = NEW.payment_id FOR UPDATE;
  SELECT coalesce(sum(amount),0) INTO used FROM payment_allocations WHERE payment_id = p.id;
  SELECT coalesce(sum(amount),0) INTO refunded FROM refunds WHERE payment_id = p.id AND status <> 'FAILED';
  IF p.status <> 'SUCCESS' OR used + refunded + NEW.amount > p.amount THEN
    RAISE EXCEPTION 'only unallocated successful money can be refunded' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_amounts BEFORE INSERT OR UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION check_refund();

CREATE FUNCTION check_credit_note() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE i invoices; paid numeric; credited numeric;
BEGIN
  SELECT * INTO i FROM invoices WHERE id = NEW.invoice_id FOR UPDATE;
  SELECT coalesce(sum(amount),0) INTO paid FROM payment_allocations WHERE invoice_id = i.id;
  SELECT coalesce(sum(amount),0) INTO credited FROM credit_notes WHERE invoice_id = i.id;
  IF i.status <> 'ISSUED' OR paid + credited + NEW.amount > i.total_amount THEN
    RAISE EXCEPTION 'credit exceeds outstanding amount' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_amounts BEFORE INSERT ON credit_notes FOR EACH ROW EXECUTE FUNCTION check_credit_note();

CREATE FUNCTION check_deposit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE bal numeric;
BEGIN
  PERFORM 1 FROM deposit_accounts WHERE id = NEW.deposit_account_id FOR UPDATE;
  SELECT coalesce(sum(CASE WHEN txn_type = 'COLLECT' THEN amount ELSE -amount END),0) INTO bal
    FROM deposit_transactions WHERE deposit_account_id = NEW.deposit_account_id;
  IF NEW.txn_type <> 'COLLECT' AND NEW.amount > bal THEN RAISE EXCEPTION 'deposit balance too low' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_amounts BEFORE INSERT ON deposit_transactions FOR EACH ROW EXECUTE FUNCTION check_deposit();

-- ---------- stock ----------
CREATE FUNCTION apply_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE kitchen_items SET stock_balance = stock_balance + NEW.quantity WHERE id = NEW.item_id;  -- CHECK blocks negative
  RETURN NEW;
END $$;
CREATE TRIGGER apply AFTER INSERT ON stock_transactions FOR EACH ROW EXECUTE FUNCTION apply_stock();

-- ---------- beds and allocations ----------
CREATE FUNCTION check_bed_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cap int; n int;
BEGIN
  SELECT sharing_capacity INTO cap FROM rooms WHERE id = NEW.room_id FOR UPDATE;
  SELECT count(*) INTO n FROM beds WHERE room_id = NEW.room_id AND status <> 'RETIRED' AND id <> NEW.id;
  IF NEW.status <> 'RETIRED' AND n >= cap THEN RAISE EXCEPTION 'room capacity exceeded' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER capacity BEFORE INSERT OR UPDATE OF room_id, status ON beds FOR EACH ROW EXECUTE FUNCTION check_bed_capacity();

CREATE FUNCTION check_bed_usable() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ok boolean;
BEGIN
  SELECT b.status = 'ACTIVE' AND r.status = 'ACTIVE' INTO ok
    FROM beds b JOIN rooms r ON r.id = b.room_id WHERE b.id = NEW.bed_id FOR SHARE;
  IF NOT coalesce(ok, false) THEN RAISE EXCEPTION 'bed or room is not available' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER usable BEFORE INSERT OR UPDATE OF bed_id ON bed_allocations FOR EACH ROW EXECUTE FUNCTION check_bed_usable();

-- ---------- updated_at ----------
CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'updated_at' LOOP
    EXECUTE format('CREATE TRIGGER touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch()', t);
  END LOOP;
END $$;

-- ---------- balances (security_invoker: RLS lagu rehta hai) ----------
CREATE VIEW invoice_balances WITH (security_invoker = true) AS
SELECT i.tenant_id, i.property_id, i.id AS invoice_id, i.total_amount,
  i.total_amount
  - coalesce((SELECT sum(amount) FROM payment_allocations a WHERE a.invoice_id = i.id),0)
  - coalesce((SELECT sum(amount) FROM credit_notes c WHERE c.invoice_id = i.id),0) AS outstanding
FROM invoices i WHERE i.status = 'ISSUED';


-- ---------- FK indexes: har FK jiske columns kisi index ke shuru mein nahi ----------
DO $$ DECLARE r record; n int := 0; BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl,
           (SELECT string_agg(quote_ident(a.attname), ',' ORDER BY k.ord)
              FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord)
              JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols
    FROM pg_constraint c
    WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
      AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indpred IS NULL
          AND (i.indkey::int2[])[0:cardinality(c.conkey)-1] @> c.conkey)
  LOOP
    n := n + 1;
    EXECUTE format('CREATE INDEX %I ON %s (%s)', 'ix_fk_' || n, r.tbl, r.cols);
  END LOOP;
END $$;
-- Query indexes
CREATE INDEX ix_residents_list ON residents (tenant_id, property_id, status) WHERE deleted_at IS NULL;
CREATE INDEX ix_invoices_due ON invoices (tenant_id, property_id, due_date) WHERE status = 'ISSUED';
CREATE INDEX ix_complaints_open ON complaints (tenant_id, property_id, status, created_at DESC);
CREATE INDEX ix_audit_recent ON audit_logs (tenant_id, created_at DESC);
CREATE INDEX ix_platform_audit_recent ON platform_audit_logs (tenant_id, created_at DESC);
CREATE INDEX ix_sessions_user ON user_sessions (user_id) WHERE revoked_at IS NULL;

-- ---------- roles ----------
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staysphere_app') THEN CREATE ROLE staysphere_app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staysphere_auth') THEN CREATE ROLE staysphere_auth NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'staysphere_platform') THEN CREATE ROLE staysphere_platform NOLOGIN BYPASSRLS; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO staysphere_app, staysphere_auth, staysphere_platform;

CREATE FUNCTION current_tenant() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

-- har table jisme tenant_id hai
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id'
           WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relname <> 'platform_audit_logs' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I TO staysphere_app USING (tenant_id = current_tenant()) WITH CHECK (tenant_id = current_tenant())', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON %I TO staysphere_app', t);
  END LOOP;
END $$;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_self ON tenants TO staysphere_app USING (id = current_tenant()) WITH CHECK (id = current_tenant());
GRANT SELECT, UPDATE (name) ON tenants TO staysphere_app;

-- tenant app subscription/billing sirf padh sakta hai
REVOKE INSERT, UPDATE ON subscriptions, subscription_items, subscription_invoices, subscription_payments, subscription_events FROM staysphere_app;
REVOKE UPDATE ON audit_logs FROM staysphere_app;
GRANT SELECT ON permissions, subscription_plans, plan_features TO staysphere_app;
-- hard delete sirf in mapping/draft tables par
GRANT DELETE ON roles, role_permissions, user_role_assignments, invoice_items, property_settings TO staysphere_app;

GRANT SELECT ON invoice_balances TO staysphere_app;

-- users: app ko password_hash kabhi nahi milta
GRANT SELECT (id, email, phone, status) ON users TO staysphere_app;
GRANT SELECT ON user_profiles TO staysphere_app;
GRANT SELECT, INSERT, UPDATE ON users, user_profiles, user_sessions TO staysphere_auth;
GRANT SELECT ON tenant_memberships TO staysphere_auth;
CREATE POLICY auth_lookup ON tenant_memberships FOR SELECT TO staysphere_auth USING (true);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY auth_all ON users TO staysphere_auth USING (true) WITH CHECK (true);
CREATE POLICY tenant_members ON users FOR SELECT TO staysphere_app
  USING (EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.user_id = users.id AND m.tenant_id = current_tenant()));
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY auth_all ON user_profiles TO staysphere_auth USING (true) WITH CHECK (true);
CREATE POLICY tenant_members ON user_profiles FOR SELECT TO staysphere_app
  USING (EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.user_id = user_profiles.user_id AND m.tenant_id = current_tenant()));

-- Root Owner / platform API: global access (BYPASSRLS), delete nahi
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO staysphere_platform;
REVOKE UPDATE ON audit_logs, platform_audit_logs, financial_ledger FROM staysphere_platform;

-- ---------- seed plans (SRS 8.2; prices abhi proposed hain) ----------
INSERT INTO subscription_plans (code, name, monthly_price) VALUES
  ('STARTER','Starter',999), ('GROWTH','Growth',2499), ('BUSINESS','Business',4999), ('ENTERPRISE','Enterprise',NULL);
INSERT INTO plan_features (plan_id, feature_key, limit_value)
SELECT p.id, v.k, v.n FROM subscription_plans p JOIN (VALUES
  ('STARTER','property_limit',1),('STARTER','bed_limit',30),
  ('GROWTH','property_limit',3),('GROWTH','bed_limit',150),
  ('BUSINESS','property_limit',10),('BUSINESS','bed_limit',500)) v(code,k,n) ON v.code = p.code;
COMMIT;
