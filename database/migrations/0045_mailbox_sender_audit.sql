-- Record actual admin user ID and username who composed/sent a mailbox item
ALTER TABLE comm_mailbox
  ADD COLUMN IF NOT EXISTS created_by_user_id INT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS created_by_name VARCHAR(150) DEFAULT NULL;
