# Owner guide

Start the local preview with `npm run dev` and visit `/en`, `/ar`, or `/tr`. The seven main pages show approved content with the owner-approved signature hybrid and Cairo, Tajawal, Space Grotesk and Plus Jakarta Sans typography. Use `/en/design-content`, `/ar/design-content`, or `/tr/design-content` in development to exercise the project explorer, skill evidence, Journey filters and the synthetic case study with fictional records. The original concept comparison remains at `/[locale]/design-review` in development.

The pulse icon in the header opens motion preferences. System follows your device setting. Reduced and Off keep the layout static. Open `/en/design-motion`, `/ar/design-motion`, or `/tr/design-motion` to try themes, page presets, motion layers, intensity, speed, density, mobile behavior and static fallbacks. These controls apply to the preview. The published home stage uses the branded placeholder pending an approved portrait.

For Phase 03.3 visual review, compare `/en`, `/ar` and `/tr` and their six internal pages at desktop and mobile widths in dark and light themes. Check hero balance, spacing between content groups, Arabic footer alignment, Turkish glyphs and compact navigation. Use `/[locale]/design-layout` in development to review how 0, 1, 3, 12 and 75 fictional records affect layout. Confirm visual acceptance or report the page, locale, theme and viewport for each requested adjustment.

Prepare editorial versions in EN, AR, and TR. Keep incomplete variants as drafts, retain shared dates and links together, and approve the complete text of each language before publication. The owner dashboard provides one editor tab per language.

Run the preview from the [README](../README.md). For subsequent phases, approve changes to brand assets, public content and release scope. Provide the original CV through a private channel and supply the actual portrait in Portrait Studio when available. Verify derivatives and visibility separately from original uploads. Keep direct contacts, unpublished records, organizational affiliations, private originals and credentials out of public Git.

Use the planned draft, preview, approval, publication, and restore workflows to manage content and appearance. Review expired shares, audit entries and notification delivery periodically. Request a secure backup and conduct a restoration drill before release. Plan ownership and recovery for authentication, storage, domain and email provider accounts.

## دخول المالك في المرحلة 05

شغّل المعاينة من مجلد المشروع باستخدام `npm run dev -- --hostname 127.0.0.1`، ثم افتح [تسجيل الدخول بالعربية](http://127.0.0.1:3000/ar/owner/sign-in) أو [الإنجليزية](http://127.0.0.1:3000/en/owner/sign-in) أو [التركية](http://127.0.0.1:3000/tr/owner/sign-in). تظهر رسالة عدم التوفر عندما تكون مصادقة المالك غير مفعّلة في إعدادات التشغيل. تبقى معاينة الموقع العام متاحة.

التسجيل العام معطّل في مشروع Supabase الشخصي المعتمد. عند التفعيل، تحقّق أولًا من قدرتك على دخول لوحة المشروع ومن وصول رسالة الاستعادة إلى قناتك المعتمدة. أنشئ الحساب من قسم Authentication في اللوحة باستخدام كلمة مرور فريدة محفوظة في مدير كلمات المرور. يضيف مشرف المشروع معرّف Auth الثابت إلى `app.owner_account` بدور `owner` وحالة نشطة، بعد مطابقة الهوية. تتطلب المعاينة المتصلة بالمشروع أصل HTTPS معتمدًا ومطابقًا لقيمة `ENG_BZ_AUTH_ORIGIN`. أبقِ بيانات الاعتماد ومفاتيح الإعداد خارج المحادثات والمستودع.

سجّل الدخول، وأضف تطبيق مصادقة بمسح رمز QR أو بإدخال المفتاح يدويًا، ثم أدخل الرمز المؤقت. أضف تطبيقًا احتياطيًا على جهاز آخر تملكه. يعرض [مركز الأمان](http://127.0.0.1:3000/ar/owner/security) حالة جلستك وعوامل المصادقة ونشاط الأمان المتاح. يمكنك تسجيل الخروج من الجلسة الحالية، أو إلغاء الجلسات الأخرى أو جميعها، وتغيير كلمة المرور من المركز. تتطلب الإجراءات الحساسة رمزًا حديثًا من تطبيق المصادقة.

عند فقدان جهاز، استخدم تطبيق المصادقة الاحتياطي. عند فقدان جميع الأجهزة، استخدم قناة الاتصال الآمنة التي تحققت منها مسبقًا مع مشرف المشروع لإثبات هويتك، وإلغاء الجلسات، واستعادة الوصول. تعتمد استعادة كلمة المرور على التحقق من وصول البريد. تشمل قيود الخطة المجانية إتاحة ميزات فحص كلمات المرور المسرّبة وحدود الإرسال. [خطوات التفعيل والاستعادة](OWNER_AUTH.md#account-setup-and-recovery).

## إدارة الموقع في المرحلة 06

- افتح [لوحة الإدارة العربية](http://127.0.0.1:3000/ar/owner/admin) بعد تهيئة الحساب وفق خطوات المرحلة 05. بعد كلمة المرور، أدخل رمز تطبيق المصادقة حتى تصبح الجلسة عند `AAL2`. مسارات المراجعة المقابلة هي `/en/owner/admin` و`/tr/owner/admin`. تستخدم المعاينة العامة المعتادة إعداد المصادقة المعطّل إلى أن تجهز الهوية.
- من **المحتوى** اختر **إنشاء سجل**، ثم اختر مشروعًا أو شهادة أو تعليمًا أو خبرة عملية، وأدخل معرّف الرابط. اكتب بيانات الجهة والتواريخ والمصدر والتحقق في الحقول المشتركة. تتيح صفحة المؤسسات إعادة استخدام جهة واحدة في السجلات المرتبطة. يبدأ السجل بصفة خاصة.
- أدخل العنوان والملخص والنص الذي كتبته يدويًا في تبويب كل لغة. احفظ المسودة في أي وقت. بدّل إلى لغة محددة ثم افتح المعاينة لمراجعة النص واتجاهه وكتله. تكمل المراجعة باعتماد كل تبويب بعد الحفظ، ثم بنشر الإصدار المراجع. أي تعديل فعلي على ترجمة اعتمدتها يحتاج مراجعة جديدة. قارن الإصدار المنشور برقم المسودة في واجهة التحرير.
- استخدم **سحب النشر** لإخفاء الإصدار العام وترك السجل للتحرير. الأرشفة تزيل السجل من العمل العادي ويمكن عكسها. تفتح استعادة إصدار من السجل نسخة تحريرية جديدة تحتاج اعتمادًا ونشرًا صريحين. تظل الملفات الأصلية خاصة. يمكن حفظ المواد المرئية للعامة أو تصويرها.
- من **المظهر والحركة** اختر القسم واللغة أو السمة، راقب المعاينة، واحفظ مسودة. انشرها من سجل الإصدارات بعد المراجعة. تعيد خيارات الاستعادة إصدارًا سابقًا أو التصميم المعتمد للمرحلة 03.3 عبر إصدار جديد. من **الصورة الشخصية** اختر نسخة مشتقة معتمدة أو أعد البديل البصري، واضبط الحاسوب والهاتف والنص البديل قبل الحفظ والنشر. رفع الأصول الخاصة ومعالجتها ضمن المرحلة 07.
- من **تهيئة البحث** اكتب عناوين الصفحات وأوصافها باللغات الثلاث، وراجع ناتج المعاينة واضبط الروابط الداخلية. ابدأ مسار إعادة التوجيه برمز اللغة، مثل `/ar/old`، واختر وجهة عامة. الفهرسة الإنتاجية تحتاج تفويض المرحلة 14.
- يعرض **النشاط** الأعمال التحريرية المسجلة وتوقيتها. من **الإعدادات** يمكنك إيقاف العمليات التحريرية مؤقتًا واستئنافها. استخدم **مركز الأمان** لفحص المصادقة والجلسات أثناء الصيانة.
