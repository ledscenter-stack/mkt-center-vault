-- Segurança Web MKTCenter — esquema MySQL/MariaDB (InnoDB, utf8mb4).
-- Traduzido de supabase/migrations do app original. IDs UUID em CHAR(36); datas em UTC.
-- Comandos separados por "-- ;;" (ver App\Migrator).

CREATE TABLE organizations (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT organizations_name_len CHECK (CHAR_LENGTH(name) BETWEEN 2 AND 120)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

-- Substitui auth.users + profiles do Supabase. O login é por PIN (auth_pins).
CREATE TABLE users (
  id CHAR(36) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NULL,
  username VARCHAR(32) NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  session_version INT NOT NULL DEFAULT 1,
  last_sign_in_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY users_username_uq (username),
  CONSTRAINT users_full_name_len CHECK (CHAR_LENGTH(full_name) BETWEEN 2 AND 120),
  CONSTRAINT users_email_lower CHECK (email IS NULL OR email = LOWER(email)),
  CONSTRAINT users_username_fmt CHECK (username IS NULL OR username REGEXP BINARY '^[a-z0-9._-]{2,32}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE organization_members (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role ENUM('master','viewer') NOT NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  invited_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY organization_members_org_user_uq (organization_id, user_id),
  KEY organization_members_user_idx (user_id),
  CONSTRAINT organization_members_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT organization_members_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT organization_members_invited_by_fk FOREIGN KEY (invited_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE invitations (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  email VARCHAR(254) NULL,
  full_name VARCHAR(120) NULL,
  username VARCHAR(32) NULL,
  role ENUM('master','viewer') NOT NULL,
  client_ids JSON NOT NULL DEFAULT (JSON_ARRAY()),
  project_ids JSON NOT NULL DEFAULT (JSON_ARRAY()),
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  accepted_at DATETIME(6) NULL,
  accepted_by CHAR(36) NULL,
  revoked_at DATETIME(6) NULL,
  invited_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY invitations_token_uq (token_hash),
  KEY invitations_org_idx (organization_id, created_at),
  CONSTRAINT invitations_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT invitations_accepted_by_fk FOREIGN KEY (accepted_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT invitations_invited_by_fk FOREIGN KEY (invited_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT invitations_email_lower CHECK (email IS NULL OR email = LOWER(email)),
  CONSTRAINT invitations_full_name_len CHECK (full_name IS NULL OR CHAR_LENGTH(full_name) BETWEEN 2 AND 120),
  CONSTRAINT invitations_username_fmt CHECK (username IS NULL OR username REGEXP BINARY '^[a-z0-9._-]{2,32}$'),
  CONSTRAINT invitations_token_fmt CHECK (CHAR_LENGTH(token_hash) = 64)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE security_settings (
  organization_id CHAR(36) PRIMARY KEY,
  vault_auto_lock_minutes INT NOT NULL DEFAULT 10,
  reveal_seconds INT NOT NULL DEFAULT 20,
  clipboard_clear_seconds INT NOT NULL DEFAULT 30,
  credential_review_days INT NOT NULL DEFAULT 180,
  require_mfa_for_masters TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT security_settings_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT security_settings_lock CHECK (vault_auto_lock_minutes BETWEEN 1 AND 120),
  CONSTRAINT security_settings_reveal CHECK (reveal_seconds BETWEEN 5 AND 300),
  CONSTRAINT security_settings_clipboard CHECK (clipboard_clear_seconds BETWEEN 10 AND 600),
  CONSTRAINT security_settings_review CHECK (credential_review_days BETWEEN 30 AND 730)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

-- Auditoria: somente inserção (triggers abaixo). FKs com SET NULL não disparam triggers no MySQL.
CREATE TABLE audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  organization_id CHAR(36) NULL,
  actor_id CHAR(36) NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NULL,
  entity_id CHAR(36) NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(400) NULL,
  metadata JSON NOT NULL DEFAULT (JSON_OBJECT()),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY audit_logs_org_created_idx (organization_id, created_at),
  KEY audit_logs_actor_idx (actor_id, created_at),
  KEY audit_logs_entity_idx (entity_id),
  CONSTRAINT audit_logs_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE SET NULL,
  CONSTRAINT audit_logs_actor_fk FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT audit_logs_action_fmt CHECK (action REGEXP BINARY '^[a-z_]+\\.[a-z_]+$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TRIGGER audit_logs_no_update BEFORE UPDATE ON audit_logs FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs é somente-inserção';
-- ;;

CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs é somente-inserção';
-- ;;

CREATE TABLE clients (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  company_name VARCHAR(160) NULL,
  document VARCHAR(14) NULL,
  contact_name VARCHAR(120) NULL,
  email VARCHAR(254) NULL,
  phone VARCHAR(30) NULL,
  whatsapp VARCHAR(30) NULL,
  address VARCHAR(300) NULL,
  notes TEXT NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  KEY clients_org_name_idx (organization_id, name),
  CONSTRAINT clients_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT clients_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT clients_name_len CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 160),
  CONSTRAINT clients_document_fmt CHECK (document IS NULL OR document REGEXP '^[0-9]{11}$|^[0-9]{14}$'),
  CONSTRAINT clients_notes_len CHECK (notes IS NULL OR CHAR_LENGTH(notes) <= 4000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE projects (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  client_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  type ENUM('institutional_site','online_store','landing_page','app','erp','news_portal','marketing','other') NOT NULL DEFAULT 'other',
  description TEXT NULL,
  start_date DATE NULL,
  status ENUM('planning','in_progress','live','paused','archived') NOT NULL DEFAULT 'in_progress',
  owner_name VARCHAR(120) NULL,
  site_url TEXT NULL, staging_url TEXT NULL, admin_url TEXT NULL, repository_url TEXT NULL,
  hosting_url TEXT NULL, domain_url TEXT NULL, social_url TEXT NULL,
  notes TEXT NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  KEY projects_client_idx (client_id),
  KEY projects_org_idx (organization_id, name),
  CONSTRAINT projects_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT projects_client_fk FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE RESTRICT,
  CONSTRAINT projects_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT projects_name_len CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 160)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE member_scopes (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  member_id CHAR(36) NOT NULL,
  client_id CHAR(36) NULL,
  project_id CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY member_scopes_uq (member_id, client_id, project_id),
  KEY member_scopes_client_idx (client_id),
  KEY member_scopes_project_idx (project_id),
  CONSTRAINT member_scopes_member_fk FOREIGN KEY (member_id) REFERENCES organization_members (id) ON DELETE CASCADE,
  CONSTRAINT member_scopes_client_fk FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE,
  CONSTRAINT member_scopes_project_fk FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT member_scopes_one_target CHECK ((client_id IS NULL) <> (project_id IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE credential_categories (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  `group` ENUM('social','site','hosting','domain','development','other') NOT NULL,
  name VARCHAR(80) NOT NULL,
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY credential_categories_uq (organization_id, `group`, name),
  CONSTRAINT credential_categories_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT credential_categories_name_len CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 80)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

-- Segredos só cifrados (formato v1.<keyId>.<nonce>.<cipher+tag>, AES-256-GCM no servidor).
CREATE TABLE credentials (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  client_id CHAR(36) NOT NULL,
  category_id CHAR(36) NOT NULL,
  service_name VARCHAR(160) NOT NULL,
  access_url VARCHAR(2048) NULL,
  username VARCHAR(254) NULL,
  login_email VARCHAR(254) NULL,
  secret_ciphertext TEXT NULL,
  recovery_ciphertext TEXT NULL,
  notes_ciphertext TEXT NULL,
  key_version INT NOT NULL DEFAULT 1,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  secret_changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  created_by CHAR(36) NULL,
  updated_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  KEY credentials_client_idx (client_id),
  KEY credentials_category_idx (category_id),
  KEY credentials_org_service_idx (organization_id, service_name),
  CONSTRAINT credentials_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT credentials_client_fk FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE RESTRICT,
  CONSTRAINT credentials_category_fk FOREIGN KEY (category_id) REFERENCES credential_categories (id) ON DELETE RESTRICT,
  CONSTRAINT credentials_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT credentials_updated_by_fk FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT credentials_service_len CHECK (CHAR_LENGTH(service_name) BETWEEN 1 AND 160),
  CONSTRAINT credentials_secret_fmt CHECK (secret_ciphertext IS NULL OR secret_ciphertext REGEXP BINARY '^v[0-9]+\\.[0-9]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$'),
  CONSTRAINT credentials_recovery_fmt CHECK (recovery_ciphertext IS NULL OR recovery_ciphertext REGEXP BINARY '^v[0-9]+\\.[0-9]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$'),
  CONSTRAINT credentials_notes_fmt CHECK (notes_ciphertext IS NULL OR notes_ciphertext REGEXP BINARY '^v[0-9]+\\.[0-9]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$'),
  CONSTRAINT credentials_key_version CHECK (key_version > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE project_credentials (
  organization_id CHAR(36) NOT NULL,
  project_id CHAR(36) NOT NULL,
  credential_id CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (project_id, credential_id),
  KEY project_credentials_credential_idx (credential_id),
  CONSTRAINT project_credentials_project_fk FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT project_credentials_credential_fk FOREIGN KEY (credential_id) REFERENCES credentials (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE payment_categories (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  name VARCHAR(80) NOT NULL,
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY payment_categories_uq (organization_id, name),
  CONSTRAINT payment_categories_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

CREATE TABLE auth_pins (
  user_id CHAR(36) PRIMARY KEY,
  pin_hash VARCHAR(255) NULL,
  pin_set_at DATETIME(6) NULL,
  activation_hash VARCHAR(255) NULL,
  activation_expires_at DATETIME(6) NULL,
  failed_attempts INT NOT NULL DEFAULT 0,
  lock_count INT NOT NULL DEFAULT 0,
  locked_until DATETIME(6) NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT auth_pins_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT auth_pins_failed CHECK (failed_attempts >= 0),
  CONSTRAINT auth_pins_lock CHECK (lock_count >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

-- Índice dos arquivos do mídia kit (arquivos ficam em STORAGE_DIR, fora da pasta pública).
CREATE TABLE media_files (
  id CHAR(36) PRIMARY KEY,
  organization_id CHAR(36) NOT NULL,
  client_id CHAR(36) NOT NULL,
  category VARCHAR(40) NOT NULL,
  path VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime VARCHAR(120) NOT NULL,
  size_bytes BIGINT NOT NULL,
  uploaded_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY media_files_path_uq (path),
  KEY media_files_client_idx (client_id, category, created_at),
  CONSTRAINT media_files_org_fk FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT media_files_client_fk FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE,
  CONSTRAINT media_files_uploaded_by_fk FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT media_files_category_fmt CHECK (category REGEXP BINARY '^[a-z0-9-]{1,40}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ;;

-- Tentativas de PIN por IP (limite adicional ao bloqueio por usuário).
CREATE TABLE login_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ip VARCHAR(45) NOT NULL,
  attempted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY login_attempts_ip_idx (ip, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
