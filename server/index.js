require('dotenv').config();
const path = require('path'), http = require('http'), express = require('express');
const { Server } = require('socket.io');
const db = require('./db');

const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e4 });

const WORLD = { w: 1600, h: 1000 }, SPEED = 220, TICK = 50, MAX_PLAYERS = 80, HALF = 14;
// Vật cản (x, y, w, h): sân khấu, đài phun nước, cây, bàn quà
const OBST = [
  // ===== SÂN KHẤU VÀ TÒA NHÀ =====
  { x: 0, y: 50, w: 1600, h: 185 },

  // Bậc sân khấu và hàng rào phía trước
  { x: 560, y: 260, w: 215, h: 65 },
  { x: 825, y: 260, w: 215, h: 65 },

  // ===== KHU PHOTO ZONE =====
  { x: 125, y: 145, w: 245, h: 170 },

  // ===== BẢNG LỜI CHÚC VÀ BÀN QUÀ =====
  { x: 1245, y: 175, w: 215, h: 145 },
  { x: 1310, y: 320, w: 150, h: 55 },

  // ===== ĐÀI PHUN NƯỚC =====
  { x: 710, y: 405, w: 180, h: 165 },

  // ===== VƯỜN CÂY BÊN TRÁI =====
  { x: 95, y: 430, w: 400, h: 250 },
  // { x: 365, y: 410, w: 90, h: 160 },

  // ===== VƯỜN CÂY BÊN PHẢI =====
  { x: 1090, y: 430, w: 400, h: 250 },
  // { x: 1360, y: 410, w: 90, h: 160 },

  // ===== tường =====
  { x: 0, y: 0, w: 60, h: 1000 },
  { x: 1550, y: 0, w: 60, h: 1000 },
  // { x: 1250, y: 430, w: 90, h: 45 },
  // { x: 1250, y: 550, w: 90, h: 45 },

  // ===== HÀNG RÀO PHÍA DƯỚI =====
  // Chừa khoảng trống ở giữa để đi qua cổng
  { x: 0, y: 750, w: 1200, h: 75 },
  { x: 1000, y: 750, w: 600, h: 75 },

  // Trụ cổng bên trái và bên phải
  { x: 600, y: 750, w: 75, h: 200 },
  { x: 925, y: 750, w: 75, h: 200 }
];


const players = new Map();
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const hit = (x, y) => x - HALF < 0 || y - HALF < 0 || x + HALF > WORLD.w || y + HALF > WORLD.h ||
  OBST.some(o => x + HALF > o.x && x - HALF < o.x + o.w && y + HALF > o.y && y - HALF < o.y + o.h);

io.on('connection', (socket) => {
  let me = null;
  socket.on('join', async (d, ack) => {
    try {
      if (me || typeof ack !== 'function') return;

      if (players.size >= MAX_PLAYERS) {
        return ack({ error: 'Sân đang đầy, hãy thử lại sau ít phút nhé!' });
      }

      const token = String(d?.token || '');
      const name = clean(d?.name, 20);


      if (
        !/^[a-f0-9]{32}$/.test(token) ||
        !name
      ) {
        return ack({ error: 'Thông tin không hợp lệ.' });
      }

      // Ngắt kết nối nếu khách dùng cùng token
      for (const p of players.values()) {
        if (p.gid === token) {
          io.sockets.sockets.get(p.id)?.disconnect(true);
        }
      }

      // Chỉ lưu token và tên vào database
      await db.upsertGuest(token, name);

      me = {
        id: socket.id,
        gid: token,
        name,
        x: 800 + (Math.random() - 0.5) * 200,
        y: 700,
        dx: 0,
        dy: 0,
        lastChat: 0
      };

      players.set(me.id, me);

      const pub = (p) => ({
        id: p.id,
        name: p.name,
        x: p.x,
        y: p.y
      });

      ack({
        me: me.id,
        world: WORLD,
        obstacles: OBST,
        players: [...players.values()].map(pub),
        history: await db.recentMessages(50)
      });

      socket.broadcast.emit('player_join', pub(me));

    } catch (e) {
      console.error(e);
      ack?.({ error: 'Lỗi máy chủ.' });
    }
  });
  socket.on('input', (d) => { if (me) { me.dx = Math.sign(+d?.dx || 0); me.dy = Math.sign(+d?.dy || 0); } });

  socket.on('chat', async (text) => {
    if (!me) return;
    const t = clean(text, 200), now = Date.now();
    if (!t || now - me.lastChat < 800) return;
    me.lastChat = now;
    try { io.emit('chat', { ...(await db.saveMessage(me.gid, me.name, t)), from: me.id }); } catch (e) { console.error(e); }
  });

  socket.on('emote', (e) => {
    if (me && ['👏', '❤️', '🎉', '😂'].includes(e)) io.emit('emote', { id: me.id, e });
  });

  socket.on('disconnect', () => {
    if (!me) return;
    players.delete(me.id); io.emit('player_leave', me.id);
    db.touchGuest(me.gid).catch(() => { });
  });
});


setInterval(() => {
  const step = SPEED * TICK / 1000;
  const out = [];

  for (const p of players.values()) {
    const moving = p.dx !== 0 || p.dy !== 0;

    if (moving) {
      const k = p.dx && p.dy ? Math.SQRT1_2 : 1;

      const nx = p.x + p.dx * step * k;
      const ny = p.y + p.dy * step * k;

      if (!hit(nx, p.y)) p.x = nx;
      if (!hit(p.x, ny)) p.y = ny;

      // Xác định hướng nhân vật

      if (Math.abs(p.dx) > Math.abs(p.dy)) {
        p.facing = p.dx > 0 ? 'right' : 'left';
      } else if (p.dy !== 0) {
        p.facing = p.dy > 0 ? 'down' : 'up';
      }
    }

    out.push({
      id: p.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      moving,
      facing: p.facing || 'down'
    });
  }

  if (out.length) io.volatile.emit('state', out);
}, TICK);

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    // Kiểm tra kết nối database trước khi chạy game
    await db.testConnection();

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Sảnh tốt nghiệp chạy tại cổng ${PORT}`);
    });

  } catch (error) {
    console.error('Không thể kết nối MySQL/MariaDB!');
    console.error('Chi tiết lỗi:', error.message);
    process.exit(1);
  }
}

startServer();