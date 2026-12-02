# Marker Trader Widget สำหรับ Windows

ผู้พัฒนา [@Safeiooi](https://github.com/Safeiooi) · ติดต่อ [kamphon203@gmail.com](mailto:kamphon203@gmail.com)

กด **เครดิต @Safeiooi** ที่ขอบล่างของวิดเจ็ตเพื่อดูช่องทางติดต่อ หรือเปิด [หน้าเครดิตบนเว็บต้นฉบับ](https://marker-trader-studio.vercel.app/credits/safeiooi)

เปิด `MarkerTrader-Windows-x64.exe` บน Windows 10 รุ่น 1703 ขึ้นไปหรือ Windows 11 แบบ x64 ใช้ Microsoft Edge WebView2 Evergreen Runtime ที่ติดตั้งในเครื่อง หากเครื่องยังไม่มี โปรแกรมจะแสดงลิงก์ดาวน์โหลดของ Microsoft ตัวโปรแกรมใช้สิทธิ์ผู้ใช้ปกติ

- ลากแถบชื่อเพื่อย้ายหน้าต่าง ปรับการ์ดจากเมนูวิดเจ็ต เปิดหน้าต่างเพิ่มได้โดยเปิด EXE ซ้ำ
- หน้าเว็บวิดเจ็ต ภาพ และแบบอักษรถูกบรรจุใน EXE การแสดงข้อมูลราคาปัจจุบันขึ้นกับการเชื่อมต่อ API ของแต่ละตลาด
- โปรแกรมใช้โฟลเดอร์ `%LOCALAPPDATA%\MarkerTrader\WebViewProfile` เก็บข้อมูลเฉพาะเครื่องสำหรับหน้าต่างวิดเจ็ตเดสก์ท็อป สถานะบนเว็บของเบราว์เซอร์อยู่ในโปรไฟล์ของเบราว์เซอร์นั้นเอง
- ตัวโหลด Microsoft และเอกสารสิทธิ์อยู่ใต้ `%LOCALAPPDATA%\MarkerTrader\Loader-1.0.2903.40` ตำแหน่งและขนาดหน้าต่างล่าสุดอยู่ใน `HKCU\Software\MarkerTrader\Widget`
- ปิดด้วยปุ่มปิดหรือ Alt+F4 ไฟล์แจกจ่ายรุ่นชุมชนนี้ยังไม่ได้ลงลายเซ็น Authenticode

## สร้าง EXE จากซอร์ส

ต้องมี Python 3.9 ขึ้นไป และ Zig 0.13.0 โดยรันจาก checkout ที่มี `desktop/` และ `dist/` สำหรับ ZIP ที่วาง `widget.html` ไว้ที่โฟลเดอร์ราก ให้เพิ่ม `--dist .` ในคำสั่ง

```sh
python desktop/build.py
```

ตั้งชื่อไฟล์ Zig แบบเจาะจงได้ด้วย `--zig PATH` และเลือกปลายทางด้วย `--output PATH` ใช้ `--sdk /path/to/microsoft.web.webview2.1.0.2903.40.nupkg` สำหรับการสร้างโดยใช้ SDK ที่ดาวน์โหลดไว้แล้ว สคริปต์จะตรวจ SHA-256 ของ SDK ก่อนบรรจุตัวโหลด x64 จาก Microsoft

สคริปต์ใช้ทรัพยากร PE สำหรับไฟล์แอปและตัวโหลด ปลายทางมาตรฐานคือ `dist/downloads/MarkerTrader-Windows-x64.exe` หน้าต่าง Win32 รับคำสั่งจากหน้าวิดเจ็ตภายในเครื่อง ใช้ origin คงที่ `https://marker-widget.example/` ที่ตอบจากทรัพยากรภายใน EXE โดยตรง การอ่านไฟล์แอปจึงใช้งานได้แม้ปิดอินเทอร์เน็ต API ราคาภายนอกจะยังต้องเชื่อมต่ออินเทอร์เน็ตตามปกติ

โค้ดของ Marker Trader ใช้ MIT ตาม LICENSE ในชุดหลัก ส่วน Microsoft WebView2 SDK ใช้เงื่อนไขใน LICENSE-WebView2.txt และ NOTICE-WebView2.txt
