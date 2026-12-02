# Marker Trader Widget Studio

[![Marker Trader Widget Studio — วิดเจ็ตราคาพร้อมแพนด้าแดงและเสือหิมะ](media/cover.webp)](https://marker-trader-studio.vercel.app/)

ให้แพนด้าแดงเฝ้าทองคำ แล้ววางการ์ดหุ้นไว้ข้างหน้าต่างงานของคุณ **Marker Trader** เป็นสตูดิโอฟรีสำหรับทำวิดเจ็ตราคาหุ้น ค่าเงิน โลหะ และคริปโต ออกแบบการ์ดบนเว็บ หรือเปิดเป็นหน้าต่างลอยบน Windows

**[เปิด Widget Studio](https://marker-trader-studio.vercel.app/) · [ดาวน์โหลด Windows x64 (.exe)](https://marker-trader-studio.vercel.app/downloads/MarkerTrader-Windows-x64.exe) · [รับชุดแจกจ่ายพร้อมซอร์ส (.zip)](https://marker-trader-studio.vercel.app/marker-trader.zip)**

## ออกแบบการ์ดราคาให้เข้ากับโต๊ะทำงาน

เพิ่มสินทรัพย์ที่อยากดู ลากการ์ดเข้าที่ แล้วเลือกตัวละคร ฉาก กรอบ ฟอนต์ และขนาดตัวเลข แต่ละการ์ดมีดีไซน์ของตัวเอง จึงวางหุ้นกับทองไว้ข้างกันแล้วแยกออกได้ในแวบเดียว

[![หน้า Widget Studio แสดงโต๊ะจัดการ์ดราคาและแผงปรับแต่ง](media/studio.webp)](https://marker-trader-studio.vercel.app/)

### จากการ์ดใบเดียวสู่หน้าต่างลอย

[![วิดเจ็ตทองคำ XAU/USD พร้อมแพนด้าแดงและแหล่งราคาที่ขอบการ์ด](media/panda.webp)](media/panda.webp)

บน Windows ลากแถบชื่อเพื่อย้ายวิดเจ็ต กดปักหมุดให้อยู่ด้านหน้า หรือเปิดหน้าต่างเพิ่มสำหรับสินทรัพย์อีกตัว โปรแกรมพกพาใช้ Microsoft Edge WebView2 Runtime บน Windows 10/11 x64

<details>
<summary><strong>ดูการแต่งวิดเจ็ตเสือหิมะและเอฟเฟกต์ราคาขึ้น–ลง</strong></summary>

| แต่งตัวละคร ฉาก และกรอบ | เลือกเอฟเฟกต์แยกตามทิศทางราคา |
| --- | --- |
| [![ตั้งค่าหน้าตาวิดเจ็ตเสือหิมะ](media/appearance.webp)](media/appearance.webp) | [![ตั้งค่าการเคลื่อนไหวเมื่อราคาขึ้นและลง](media/effects.webp)](media/effects.webp) |

</details>

## เห็นภาพตลาด แล้วตั้งเตือนเฉพาะราคาที่รอ

หน้าภาพรวมตลาดรวมกราฟและรายการติดตามไว้ด้วยกัน ถ้ารอราคาทองถึงระดับที่สนใจ ให้เลือก XAU/USD กำหนดเงื่อนไขสูงกว่าหรือต่ำกว่า แล้วเปิดเว็บหรือวิดเจ็ตไว้เพื่อรับการแจ้งเตือน

[![หน้าภาพรวมตลาดพร้อมกราฟ รายการค่าเงิน และราคาทอง](media/market.webp)](https://marker-trader-studio.vercel.app/market.html)

[ดูหน้าตั้งแจ้งเตือน](media/alerts.webp) · [เปิดภาพรวมตลาด](https://marker-trader-studio.vercel.app/market.html)

ราคาบนภาพเป็นตัวอย่างจากเวลาที่บันทึกหน้าจอ ในแอปดูแหล่งราคาและเวลาได้ที่ขอบการ์ด หุ้นเริ่มด้วยราคาปิดย้อนหลัง และเชื่อม API ส่วนตัวได้ตามโควตาของผู้ให้บริการ [รายละเอียดแหล่งราคาและวิธีใช้งาน](dist/GUIDE.md)

## นำไปใช้หรือแจกต่อ

เว็บอยู่ใน [dist/](dist/) เปิดในเครื่องได้ด้วย `python -m http.server 8000 --directory dist` แล้วเข้า `http://localhost:8000` ซอร์สของวิดเจ็ต Windows และวิธีสร้างไฟล์อยู่ใน [desktop/](desktop/README.md) เมื่อแจกจ่ายซอฟต์แวร์ให้แนบประกาศลิขสิทธิ์และข้อความ [MIT License](LICENSE) ไปด้วย

พัฒนาโดย **Safeiooi** · [GitHub](https://github.com/Safeiooi) · [อีเมล](mailto:kamphon203@gmail.com) · [หน้าเครดิต](https://marker-trader-studio.vercel.app/credits/safeiooi) · [ผลงานอื่นของ Kamphon](https://kamphon-portfolio.kamphon203.workers.dev/#projects)
