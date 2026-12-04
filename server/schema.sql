CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 username VARCHAR(24) NOT NULL UNIQUE,
 display_name VARCHAR(40) NOT NULL,
 password_hash TEXT,
 avatar_url TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS conversations (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 kind VARCHAR(12) NOT NULL DEFAULT 'direct' CHECK (kind IN ('direct','group')),
 title VARCHAR(80),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS conversation_members (
 conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(conversation_id,user_id)
);
CREATE INDEX IF NOT EXISTS conversation_members_user_idx ON conversation_members(user_id);
CREATE TABLE IF NOT EXISTS messages (
 id BIGSERIAL PRIMARY KEY,
 conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body VARCHAR(4000) NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id,created_at DESC);

CREATE TABLE IF NOT EXISTS attachments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 storage_name TEXT NOT NULL UNIQUE,
 original_name VARCHAR(180) NOT NULL,
 mime_type VARCHAR(120) NOT NULL,
 size_bytes BIGINT NOT NULL CHECK(size_bytes > 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachment_id UUID REFERENCES attachments(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS attachments_conversation_created_idx ON attachments(conversation_id,created_at DESC);
ALTER TABLE messages ALTER COLUMN body SET DEFAULT '';

ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(16);
ALTER TABLE users ADD COLUMN IF NOT EXISTS provider_subject TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_provider_identity_idx ON users(auth_provider,provider_subject) WHERE provider_subject IS NOT NULL;

CREATE TABLE IF NOT EXISTS device_tokens (
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token TEXT NOT NULL UNIQUE,
 platform VARCHAR(12) NOT NULL CHECK(platform IN ('android','ios','web')),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(user_id,token)
);
CREATE INDEX IF NOT EXISTS device_tokens_user_idx ON device_tokens(user_id);

CREATE TABLE IF NOT EXISTS calls (
 id UUID PRIMARY KEY,
 conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 caller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 call_type VARCHAR(8) NOT NULL CHECK(call_type IN ('audio','video')),
 offer JSONB NOT NULL,
 status VARCHAR(12) NOT NULL DEFAULT 'ringing' CHECK(status IN ('ringing','accepted','rejected','ended','expired')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '60 seconds'
);
CREATE INDEX IF NOT EXISTS calls_conversation_status_idx ON calls(conversation_id,status,expires_at);
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
