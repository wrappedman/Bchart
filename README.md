# BChart

جدول HTML را به نمودار تبدیل می‌کند — بدون هیچ وابستگی خارجی (نه jQuery، نه Bootstrap)، فقط یک فایل `.js`.

**نمونه‌ها و مستندات کامل: [`index.html`](index.html) را در مرورگر باز کنید.**

## شروع سریع

```html
<script src="bchart.js"></script>

<table data-bchart="bar">
  <tr><th>ماه</th><th>فروش</th></tr>
  <tr><td>فروردین</td><td>1200</td></tr>
  <tr><td>اردیبهشت</td><td>1850</td></tr>
  <tr><td>خرداد</td><td>1470</td></tr>
</table>
```

همین. جدول به‌صورت خودکار به نمودار تبدیل می‌شود (`data-bchart` نوع نمودار است).

یا با کد، برای کنترل کامل:

```js
const chart = BChart('#my-table', {
  type: 'smooth',          // bar, line, pie, donut, radar, heatmap, funnel, … (۲۷ نوع)
  theme: 'dark',           // light | dark | midnight | glass | paper | minimal | تم دلخواه
  palette: 'candy',        // نام پالت، لیست رنگ، یا یک رنگ برای ساخت پالت
  height: 320,
  title: 'فروش ماهانه',
  toolbar: true,           // نوار ابزار: تغییر نوع، نمایش جدول، خروجی، تمام‌صفحه
});

chart.update({ type: 'column' });   // تغییر زنده
chart.toggle('فروش');               // نمایش/مخفی‌کردن سری
chart.download('png');              // png | svg | csv
chart.destroy();                    // حذف
```

## امکانات

- **۲۷ نوع نمودار**: ستونی، میله‌ای، انباشته، ۱۰۰٪، خطی، نرم، پله‌ای، ناحیه‌ای، ترکیبی، آبشاری، دایره‌ای، نیم‌حلقه، قطبی، شعاعی، گیج، رادار، پراکندگی، حبابی، نقشه حرارتی، treemap، قیف، sparkline و …
- **راست‌به‌چپ و فارسی**: اعداد و برچسب‌های فارسی، محور‌های آینه‌شده، چیدمان راست‌به‌چپ.
- **پردازش داده در خود جدول**: `aggregate`، `sort`، `filter`، `limit`، `transpose`، ستون‌های `rowspan/colspan`، مقدار دقیق با `data-value`، رنگ سطر با `data-color`.
- **ظاهر کامل از بیرون**: تم‌ها، پالت‌ها، گرادیان، الگوهای چاپی، CSS و متغیرهای CSS دلخواه (`data-bchart-css`، `data-bchart-vars`).
- **تعامل**: tooltip، نور افکنی سری، صفحه‌کلید، رویدادهای `onHover` / `onClick` / `onToggle` / `onRender`.
- **خروجی**: PNG، SVG (با فونت‌های تعبیه‌شده) و CSV؛ چاپ فقط نمودار را نگه می‌دارد.
- **واکنش‌گرا**: با تغییر اندازهٔ پنجره بازترسم می‌شود؛ جدول را ویرایش کنید، نمودار زنده به‌روز می‌شود (`watch`).
- **تمام CSS داخل JS** است؛ با `BChart.addCSS(…)` یا متغیرهای `--bchart-*` قابل تغییر است.

## API کوتاه

| فراخوانی | کار |
|---|---|
| `BChart('#table')` | رسم از روی جدول (نوع و تنظیمات از `data-bchart-*`) |
| `BChart('#table', 'line')` | رسم با نوع مشخص |
| `BChart('#table', { … })` | رسم با تنظیمات کامل — فهرست در `BChart.defaults` |
| `chart.update(بخشی از تنظیمات)` | تغییر زنده |
| `chart.toggle(نام سری)` | نمایش/مخفی‌کردن |
| `chart.toSVG() / toPNG() / toCSV()` | دریافت خروجی |
| `BChart.theme(نام، متغیرها)` | تم دلخواه بسازید |
| `BChart.palette(نام، رنگ‌ها)` | پالت دلخواه بسازید |
| `BChart.register(نام، { draw })` | نوع نمودار جدید اضافه کنید |

## توسعه

```bash
node --check bchart.js          # سینتکس
```

لایسنس: GPL-3.0 — [LICENSE](LICENSE)
