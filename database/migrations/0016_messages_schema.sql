-- 0016_messages_schema.sql
-- Communication Module: Messages Table

CREATE TABLE IF NOT EXISTS comm_messages (
  id               INT           AUTO_INCREMENT PRIMARY KEY,
  conversation_id  VARCHAR(100)  NOT NULL,
  sender_id        INT           DEFAULT NULL,
  sender_name      VARCHAR(150)  NOT NULL DEFAULT 'System',
  sender_role      VARCHAR(50)   NOT NULL DEFAULT 'Admin',
  recipient_type   VARCHAR(50)   NOT NULL DEFAULT 'Individual Student',
  recipient_id     VARCHAR(100)  NOT NULL DEFAULT '',
  recipient_name   VARCHAR(150)  NOT NULL DEFAULT '',
  subject          VARCHAR(255)  DEFAULT NULL,
  message_text     TEXT          NOT NULL,
  attachment_url   VARCHAR(500)  DEFAULT NULL,
  is_read          TINYINT(1)    NOT NULL DEFAULT 0,
  created_at       TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Index for fast lookup by conversation and recipient
CREATE INDEX idx_comm_msg_conv ON comm_messages (conversation_id);
CREATE INDEX idx_comm_msg_read ON comm_messages (is_read);
