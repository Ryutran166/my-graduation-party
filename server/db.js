
// Lớp truy cập dữ liệu: MySQL/MariaDB hoặc RAM khi NO_DB=1.
const useMem = process.env.NO_DB === '1';

let pool;

const mem = {
  guests: new Map(),
  msgs: [],
  seq: 0
};

if (!useMem) {
  pool = require('mysql2/promise').createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'graduation',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
}

// Kiểm tra kết nối database
exports.testConnection = async () => {
  if (useMem) {
    console.log('Đang sử dụng bộ nhớ RAM (NO_DB=1).');
    return;
  }

  const connection = await pool.getConnection();

  try {
    await connection.ping();
    console.log('Kết nối MySQL/MariaDB thành công!');
  } finally {
    connection.release();
  }
};

// Lưu hoặc cập nhật khách tham dự
exports.upsertGuest = async (id, name) => {
  if (useMem) {
    const old = mem.guests.get(id);

    mem.guests.set(id, {
      id,
      name,
      visits: (old?.visits || 0) + 1
    });

    return;
  }

  await pool.query(
    `INSERT INTO guests (id, name)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       visits = visits + 1,
       last_seen = NOW()`,
    [id, name]
  );
};

// Cập nhật thời điểm khách rời game
exports.touchGuest = async (id) => {
  if (useMem) return;

  await pool.query(
    'UPDATE guests SET last_seen = NOW() WHERE id = ?',
    [id]
  );
};

// Lưu tin nhắn
exports.saveMessage = async (guestId, name, text) => {
  if (useMem) {
    const m = {
      id: ++mem.seq,
      name,
      text,
      t: Date.now()
    };

    mem.msgs.push(m);
    return m;
  }

  const [result] = await pool.query(
    `INSERT INTO chat_messages (guest_id, name, text)
     VALUES (?, ?, ?)`,
    [guestId, name, text]
  );

  return {
    id: result.insertId,
    name,
    text,
    t: Date.now()
  };
};

// Lấy lịch sử tin nhắn
exports.recentMessages = async (n = 50) => {
  if (useMem) {
    return mem.msgs.slice(-n);
  }

  const limit = Math.max(1, Math.min(Number(n) || 50, 100));

  const [rows] = await pool.query(
    `SELECT
       id,
       name,
       text,
       UNIX_TIMESTAMP(created_at) * 1000 AS t
     FROM chat_messages
     WHERE hidden = 0
     ORDER BY id DESC
     LIMIT ?`,
    [limit]
  );

  return rows.reverse().map(row => ({
    ...row,
    t: Number(row.t)
  }));
};
