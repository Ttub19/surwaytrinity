# แบบสอบถามทดสอบการใช้งาน Trinity 2.0

เว็บแบบสอบถามหลายหน้า (static HTML) สำหรับเก็บความคิดเห็นผู้ทดลองใช้แอปต้นแบบ แล้วบันทึกลง Google Sheets

## โครงสร้างไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าแรก: แนะนำ, ลิงก์ Demo, ขอความยินยอม, ปุ่มเริ่ม / ทำต่อ |
| `profile.html` | ส่วนที่ 1 เกี่ยวกับคุณ |
| `usability.html` | ส่วนที่ 2 ทดลองใช้งาน (UX/UI + ภารกิจ) |
| `features.html` | ส่วนที่ 3 ฟีเจอร์หลัก |
| `feedback.html` | ส่วนที่ 4 ความคิดเห็น + ปุ่มส่ง |
| `thanks.html` | หน้าขอบคุณ + สรุปคำตอบ |
| `admin.html` | สรุปผลสำหรับทีมงาน (ต้องใช้ ADMIN_KEY) |
| `assets/js/questions.js` | **ชุดคำถามทั้งหมด** แก้/เพิ่มคำถามที่นี่ |
| `assets/js/config.js` | ลิงก์ Apps Script, Sheet ID, ลิงก์ Demo |
| `apps-script/Code.gs` | โค้ดฝั่ง Google Sheets |

คำตอบถูกบันทึกอัตโนมัติใน localStorage ของผู้ตอบ ระหว่างทำ ปิดหน้าแล้วกลับมาทำต่อได้

## เชื่อม Google Sheets (ทำครั้งเดียว)

1. เปิดชีต <https://docs.google.com/spreadsheets/d/1V9khPiA9W0ObXHHwAAeV6ItcDfyAvBDQWSuQtwXXw0c/edit>
2. **ส่วนขยาย → Apps Script** ลบโค้ดเดิม วางเนื้อหา `apps-script/Code.gs` ทั้งหมด แล้วบันทึก
3. เลือกฟังก์ชัน `setup` → **เรียกใช้ (Run)** → อนุญาตสิทธิ์ → จด `ADMIN_KEY` จาก Execution log
4. **Deploy → New deployment → Web app**  ตั้ง *Execute as: Me* และ *Who has access: Anyone* → Deploy
5. คัดลอก Web app URL (ลงท้าย `/exec`) ไปใส่ `SCRIPT_URL` ใน `assets/js/config.js`

ข้อมูลจะลงแท็บ `Responses` (สร้างให้อัตโนมัติ) ถ้าเพิ่มคำถามใหม่ใน `questions.js` ระบบจะเพิ่มคอลัมน์ให้เอง

> แก้ `Code.gs` ภายหลังต้อง **Manage deployments → Edit → New version** ไม่เช่นนั้น URL เดิมจะยังรันโค้ดเก่า

## ทดสอบในเครื่อง

```powershell
python -m http.server 8080
```

แล้วเปิด <http://localhost:8080>
