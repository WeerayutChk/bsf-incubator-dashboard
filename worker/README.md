# BSF Incubator Hub (Cloudflare Workers + Durable Objects WebSocket)

ตัวกลางรับส่งข้อมูลเรียลไทม์ (< 0.5–1 วินาที) แบบ **ฟรีถาวร** บน Cloudflare Workers Free Plan ด้วย **SQLite-backed Durable Objects + WebSocket Hibernation API**

## Endpoints
- `GET  /ws/device?token=<DEVICE_TOKEN>` — WebSocket สำหรับ ESP32-S3 ส่งข้อมูลสด + รับคำสั่งทันที
- `GET  /ws/client` — WebSocket สำหรับหน้า Web Dashboard (Read-only live stream)
- `POST /api/command` — สั่งงาน `RUNNING/PAUSED` และ `MANUAL` (ตรวจ `CONTROL_PIN` ฝั่ง Server + กันเดารหัส)
- `GET  /api/live` — ดูสถานะล่าสุด (JSON)
- `GET  /api/telemetry?range=24h&limit=400` — ดึงประวัติย้อนหลังจาก Google Apps Script เพื่อวาดกราฟ 7 วัน & Export CSV
- `GET  /health` — เช็กสถานะ Worker

## วิธี Deploy (ครั้งแรก)
```powershell
cd "G:\ICDI (งานพี่เล็ก)\ตู้ฟักไข่\web_app\worker"
npx wrangler login

# ตั้งค่า Secret (เปลี่ยนค่าตามต้องการ)
npx wrangler secret put DEVICE_TOKEN
npx wrangler secret put CONTROL_PIN

# Deploy ขึ้น Cloudflare Free Plan
npx wrangler deploy
```

หลัง Deploy จะได้ URL เช่น `https://bsf-incubator-hub.<subdomain>.workers.dev`
- นำ URL นี้ไปใส่ใน:
  1. `BSF_Incubator.ino` (`WS_HUB_HOST` และ `WS_DEVICE_TOKEN`)
  2. `web_app/.env.local` หรือ Cloudflare Pages Env (`VITE_REALTIME_URL`) หรือกรอกผ่านปุ่ม Settings บนหน้าเว็บ
