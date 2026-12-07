-- Enable pgcrypto extension for gen_random_bytes() function
-- This must run before any migration that uses gen_random_bytes()
CREATE EXTENSION IF NOT EXISTS pgcrypto;
