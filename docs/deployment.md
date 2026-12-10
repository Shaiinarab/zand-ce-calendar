# راه‌اندازی GitHub Pages

در مخزن SACE Calendar، یک‌بار در [Settings → Pages](https://github.com/Shaiinarab/zand-ce-calendar/settings/pages) منبع انتشار را روی **GitHub Actions** قرار دهید. سپس workflow با نام **Build and deploy SACE Calendar** اجرا می‌شود.

اگر configure-pages به دلیل permission یا نبود Pages site متوقف شد، فعال‌سازی اولیه باید از صفحه Settings → Pages انجام شود. Workflow اعتبارسنجی مستقل است و بدون Pages هم اجرا می‌شود.

وب‌سایت از فایل‌های ایستای مخزن و calendar.json استفاده می‌کند. هیچ API یا توکن GitHub در مرورگر قرار نمی‌گیرد.
