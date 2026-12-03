CREATE DATABASE IF NOT EXISTS graduation CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE graduation;

CREATE TABLE IF NOT EXISTS guests (
  id CHAR(32) PRIMARY KEY,
  name VARCHAR(20) NOT NULL,
  visits INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  guest_id CHAR(32) NOT NULL,
  name VARCHAR(20) NOT NULL,
  text VARCHAR(200) NOT NULL,
  hidden BOOL NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_recent (hidden, id),
  FOREIGN KEY (guest_id) REFERENCES guests(id)npm install mysql2 dotenv
);

-- Tạo user quyền tối thiểu (đổi mật khẩu cho khớp .env):
-- CREATE USER 'graduation'@'localhost' IDENTIFIED BY 'doi_mat_khau_manh';
-- GRANT SELECT, INSERT, UPDATE ON graduation.* TO 'graduation'@'localhost';
-- Ẩn một tin nhắn không phù hợp:  UPDATE chat_messages SET hidden=1 WHERE id=123;
