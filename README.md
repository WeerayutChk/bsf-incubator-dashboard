# BSF Incubator — Real-time Web Dashboard

เว็บแดชบอร์ดดูสถานะตู้ฟักไข่หนอนแมลงวันลาย (BSF) แบบเรียลไทม์ โดยใช้ **ธีมเดียวกับหน้าจอ ESP32-S3 (`ui_manager.h`)** ดึงข้อมูลจาก **Google Sheet (`BSF_Incubator_Log`)** และพร้อม Deploy บน **Cloudflare Pages** พร้อมโดเมนส่วนตัว

## คุณสมบัติหลัก
- **ธีม ESP32-S3 แบบ 1:1**: พื้นหลัง `#0F172A`, การ์ด `#1E293B`, กรอบ `#334155`, กราฟ `#0B1120`, เกจโค้ง 270° พร้อมไล่สีตามระยะห่างจากค่าเป้าหมาย (`deltaToColor`), ป้ายสถานะกระพริบ (`HEATING`, `COOLING`, `HUMID: ON`, `WAIT -> HEAT/COOL` พร้อม Spinner), และไอคอนสัญญาณ Wi-Fi 4 ขีด
- **แสดงสถานะอุปกรณ์ครบถ้วน**: SYSTEM (`RUNNING`/`PAUSED`), `HEATER`, `COMPRESSOR`, `HUMIDIFIER` พร้อม % Duty Cycle และสัญญาณ RSSI / Uptime
- **กราฟ History แบบเดียวกับบนจอ**: สลับ `TEMP` / `HUM` / `BOTH` และช่วงเวลา `1H` / `6H` / `24H` / `7D` พร้อมเส้น Target (`SET`) และแถบสถิติ `NOW | SET | MIN | AVG | MAX`
- **ตาราง Telemetry Log**: กรองตามสถานะได้ + Export เป็นไฟล์ CSV ได้ทันที
- **Cloudflare Ready**: มาพร้อม `functions/api/telemetry.ts` (Edge Proxy ลด CORS + Cache) และ `public/_headers`, `public/_redirects`, `wrangler.toml`

---

## ขั้นตอนที่ 1: เปิด `doGet()` ใน Google Apps Script (สำคัญ!)
ตอนนี้ Web App URL เดิมของ ESP32 มีเฉพาะ `doPost()` สำหรับรับข้อมูลเข้าชีต แต่ยังไม่มี `doGet()` สำหรับส่งข้อมูลให้เว็บ Dashboard

1. เปิด Google Sheet **BSF_Incubator_Log**
2. ไปที่ **ส่วนขยาย (Extensions) → Apps Script**
3. นำโค้ดจากไฟล์ [`apps-script/Code.gs`](./apps-script/Code.gs) ไปวางแทนที่โค้ดเดิมทั้งหมด *(ยังคงรองรับ `doPost()` จาก ESP32 เหมือนเดิม 100% — ไม่ต้องแฟลช ESP32 ใหม่)*
4. กด **Deploy → Manage deployments → รูปดินสอ (Edit)**
   - **Version**: เลือก **New version**
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
   - กด **Deploy**

> **ข้อดี:** Google Sheet ยังคงตั้งค่าเป็น **Private** ได้ตามเดิม เพราะ Apps Script อ่านข้อมูลภายในแล้วส่งออกเฉพาะ JSON แบบ Read-Only

---

## ขั้นตอนที่ 2: รันทดสอบบนเครื่อง (Local Dev)
```powershell
cd "G:\ICDI (งานพี่เล็ก)\ตู้ฟักไข่\web_app"
npm install
npm run dev
```
เปิดเบราว์เซอร์ที่ `http://localhost:5173`

---

## ขั้นตอนที่ 3: Deploy ขึ้น Cloudflare Pages + ผูก Domain
### วิธี A — ผ่าน GitHub (แนะนำ อัปเดตอัตโนมัติ)
1. Push โฟลเดอร์ `web_app` ขึ้น GitHub Repository
2. เข้า **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**
3. ตั้งค่า Build:
   - **Framework preset**: `Vite`
   - **Root directory**: `web_app` (ถ้าอยู่ใน repo เดียวกับโค้ดอื่น) หรือเว้นว่างถ้าแยก repo
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. เพิ่ม **Environment Variables** (ดูตัวอย่างใน `.env.example`):
   - `VITE_APPS_SCRIPT_URL` = URL ของ Google Apps Script Web App
   - `VITE_USE_EDGE_PROXY` = `true` (แนะนำเมื่อ Deploy บน Cloudflare Pages เพื่อใช้ `/api/telemetry`)
   - `APPS_SCRIPT_URL` = URL เดียวกัน (สำหรับ Edge Proxy ฝั่ง server)
5. กด **Save and Deploy**
6. ไปที่แท็บ **Custom domains → Set up a custom domain** แล้วกรอกโดเมนของคุณใน Cloudflare (DNS + SSL จะตั้งให้โดยอัตโนมัติ)

### วิธี B — ผ่าน Wrangler CLI (อัปโหลดจากเครื่องโดยตรง)
```powershell
npm run build
npx wrangler pages deploy dist --project-name=bsf-incubator-dashboard
```
