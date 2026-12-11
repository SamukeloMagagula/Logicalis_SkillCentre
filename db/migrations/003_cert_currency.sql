-- Apply on an existing DB:
--   mysql -u root -p skillcentre < db/migrations/003_cert_currency.sql
ALTER TABLE certs
ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'ZAR' AFTER price;
