# لوحتي: تعليمات المشروع
- رد بالعربي.
- HTML/CSS/JS خام (Vanilla) بدون build وبدون framework.
- التسجيل: يوزر + إيميل + كلمة سر (signUp)، وتأكيد الإيميل برمز (verifyOtp type signup) أو برابط الإيميل. الدخول: إيميل + كلمة سر.
- كل بيانات المستخدم في جداول عليها RLS بـ user_id = auth.uid(). لا تكتب مفتاح service_role في أي ملف.
- بعد أي تعديل على JS شغّل node --check.
