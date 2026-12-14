# لوحتي

داشبورد شخصية: كل مستخدم يسجّل بإيميله، ويوصله رمز دخول من ٦ أرقام، ويدخل على لوحة خاصة فيه تبدأ فاضية.

- `index.html`: صفحة الدخول وإنشاء الحساب والداشبورد (Vanilla HTML/JS)
- `config.js`: رابط Supabase والمفتاح العام
- `schema.sql`: جدول `widgets` مع RLS (كل مستخدم يشوف عناصره بس)

## إعداد Supabase المطلوب
1. Authentication > Emails > Templates: في قالب **Magic Link** وقالب **Confirm signup** حط `{{ .Token }}` عشان يوصل الرمز.
2. Authentication > Emails > SMTP: اربط SMTP خاص (مثل Resend)، لأن الإيميل المجاني محدود بعدد قليل في الساعة.
