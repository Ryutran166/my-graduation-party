<<<<<<< HEAD
# Sảnh tiệc tốt nghiệp 🎓 (2D top-down, nhiều người, chat realtime)

Node.js + Express + Socket.IO + MySQL.

## Chạy thử trên máy (không cần MySQL)
    npm install
    npm run dev        # mở http://localhost:3000 (mở 2 tab để thấy nhiều người)

## Chạy thật với MySQL
1. Tạo CSDL:  `mysql -u root -p < server/schema.sql`
   rồi bỏ dấu `--` ở 2 dòng CREATE USER / GRANT cuối file, đổi mật khẩu, chạy lại hai dòng đó.
2. `cp .env.example .env` → điền DB_USER, DB_PASS và đặt `NO_DB=0`.
3. `npm install && npm start`
4. Chạy nền và tự khởi động lại: `npm i -g pm2 && pm2 start server/index.js --name sanh && pm2 save`

## Mở cho khách vào (VPS Ubuntu)
- Cài Node 20+, MySQL 8, Nginx. Trỏ tên miền về VPS.
- Nginx (bắt buộc có Upgrade cho WebSocket):

      server {
        server_name ten-mien-cua-ban.com;
        location / {
          proxy_pass http://127.0.0.1:3000;
          proxy_http_version 1.1;
          proxy_set_header Upgrade $http_upgrade;
          proxy_set_header Connection "upgrade";
          proxy_set_header Host $host;
          proxy_set_header X-Forwarded-For $remote_addr;
        }
      }
- HTTPS: `sudo certbot --nginx -d ten-mien-cua-ban.com`
- Mở cổng 80/443, KHÔNG mở cổng 3306 (MySQL chỉ nghe localhost).
- Sao lưu: `mysqldump graduation > backup.sql` (nên đặt cron hằng ngày).

## Tuỳ chỉnh
- Kích thước sân, vật cản, tốc độ, số người tối đa: đầu file `server/index.js`.
- Hình vẽ sân, sân khấu, dòng chữ băng rôn: `public/index.html` (hàm `ground`, `props`).
- Ẩn tin nhắn xấu: `UPDATE chat_messages SET hidden=1 WHERE id=...;`
- Xem sổ lưu bút: `SELECT name,text,created_at FROM chat_messages WHERE hidden=0 ORDER BY id;`
=======
# my-graduation-party
>>>>>>> e471c3e58f2da0f32b910ccb73e55429163c2ad6
