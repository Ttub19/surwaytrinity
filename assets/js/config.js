/* =========================================================
   ตั้งค่าการเชื่อมต่อ Google Sheets
   ---------------------------------------------------------
   1) เปิดชีต: https://docs.google.com/spreadsheets/d/1V9khPiA9W0ObXHHwAAeV6ItcDfyAvBDQWSuQtwXXw0c/edit
   2) ส่วนขยาย → Apps Script → วางโค้ดจาก apps-script/Code.gs → Deploy เป็น Web app (Anyone)
   3) คัดลอก Web app URL (.../exec) มาใส่ใน SCRIPT_URL ด้านล่าง
   ========================================================= */
window.TRINITY_CONFIG = {
  // Google Sheet ที่ใช้เก็บคำตอบ (ใช้แสดงลิงก์ในหน้า Admin)
  SHEET_ID: '1V9khPiA9W0ObXHHwAAeV6ItcDfyAvBDQWSuQtwXXw0c',

  // Web app URL จาก Apps Script (ต้องลงท้ายด้วย /exec)
  SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbwIM9IaeX7RzzWRNWd9bYC3ypyXjfQUm9xeDsKCsu22TDGPKslFz-E0vy4ZmiReUSDp/exec',

  // ลิงก์เว็บ Demo ที่ให้ผู้ทดสอบลองใช้
  DEMO_URL: 'https://ttub19.github.io/trinity/',
};
