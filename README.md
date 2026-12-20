# شركة سُبُل للخدمات اللوجستية | Subul Logistics Company

الموقع الرسمي المعاد تصميمه لشركة **سُبُل للخدمات اللوجستية** (اليمن، حضرموت، المكلا)، مبني باستخدام **React + TypeScript + Vite + Tailwind CSS v4** مع تكامل **Firebase Authentication & Firestore** وبوابة عملاء مستقلة ولوحة تحكم خارجية منفصلة تماماً للمشرف.

> A redesigned, formal corporate website for **Subul Logistics Company** (Al Mukalla, Hadhramaut, Yemen) featuring bilingual Arabic/English (`RTL`/`LTR`) support, Light/Dark themes, an animated header banner & hero slider, interactive cost estimator, client RFQ portal, and a standalone admin console.

---

## المزايا الرئيسية | Key Features

- **هوية رسمية متكاملة وتنسيق ألوان متوازن**: مستمد من شعار الشركة الفعلي (كحلي داكن `#0B1B2B`، خلفية محايدة، ولمسات قرمزية ونحاسية).
- **بنر متحرك في الـ Header والـ Hero**:
  - شريط إعلانات متحرك داخل الـ `<header>` يتوقف عند تمرير المؤشر ويدعم الاتجاهين (RTL / LTR).
  - بنر رئيسي متحرك (4 شرائح) بخلفية ميناء ومستودعات الشركة مع أزرار تنقل وإيقاف/تشغيل.
- **الوضع الليلي والنهاري (Light / Dark Mode)**: تبديل فوري مع حفظ التفضيل تلقائياً في `localStorage`.
- **دعم اللغتين العربية والإنجليزية (AR / EN)**: ترجمة كاملة للواجهة والخدمات والحاسبة وبوابة العملاء ولوحة المشرف مع قلب الاتجاه تلقائياً (`RTL` ↔ `LTR`).
- **دليل الخدمات المعتمدة**: 8 خدمات رئيسية قابلة للتصفية حسب التصنيف والإضافة المباشرة إلى طلب عرض السعر.
- **منهجية العمل (5 مراحل قياسية)**: عرض تفاعلي لمراحل التنفيذ والمخرجات المعتمدة لكل مرحلة.
- **حاسبة تكاليف الشحن والتوريد التقديرية**: تدعم 3 عملات (`USD $` / `SAR ر.س` / `YER ر.ي`) مع تحليل نسبي للتكاليف وترحيل التقدير مباشرةً إلى نموذج طلب عرض السعر.
- **بوابة طلب عرض السعر (RFQ)**: معاينة فورية للرسالة الرسمية، نسخ النص، إرسال مباشر عبر واتساب الشركة، وحفظ تلقائي داخل حساب العميل عند تسجيل الدخول.
- **تسجيل الدخول وبوابة العملاء والشركاء**: مصادقة حقيقية عبر Google لحفظ ومتابعة طلبات العميل وتحديث بيانات الحساب.
- **لوحة تحكم مشرف مستقلة تماماً (`/admin.html`)**: منفصلة عن موقع المستخدمين، محمية بصلاحية المشرف فقط، وتضم إحصائيات فورية، بحثاً وتصفية للطلبات، تحديث الحالات والملاحظات، تصدير بصيغة CSV، ودليل العملاء المسجلين.

---

## الصفحات والروابط | Entry Points

| الصفحة | المسار | الوصف |
| --- | --- | --- |
| الموقع العام وبوابة العملاء | `/` (`index.html`) | تصفح الخدمات، الحاسبة، نموذج RFQ، تسجيل الدخول ومتابعة طلبات العميل |
| لوحة تحكم المشرف (مستقلة) | `/admin.html` أو `/admin` | إدارة جميع طلبات عروض الأسعار ودليل العملاء المسجلين (للمشرف المصرح له فقط) |

---

## التقنيات المستخدمة | Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 (`@custom-variant dark`), Google Fonts (`Cairo` + `IBM Plex Sans Arabic`)
- **Icons**: Lucide React
- **Backend / Database / Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore
- **Security Rules Linting**: ESLint + `@firebase/eslint-plugin-security-rules`

---

## هيكل المشروع | Project Structure

```text
├── index.html                  # صفحة الموقع العام للعملاء
├── admin.html                  # صفحة لوحة تحكم المشرف المستقلة
├── firestore.rules             # قواعد أمان Firestore
├── firebase-blueprint.json     # مخطط الكيانات والمجموعات
├── firebase-applet-config.json # إعدادات اتصال مشروع Firebase
├── vite.config.ts              # إعدادات البناء متعدد الصفحات (main + admin)
└── src/
    ├── main.tsx                # نقطة الدخول الرئيسية (مع توجيه /admin)
    ├── App.tsx                 # هيكل موقع العملاء
    ├── index.css               # إعدادات Tailwind v4 والوضع الليلي وحركات البنر
    ├── firebase.ts             # تهيئة Firebase ومعالجة الأخطاء المنظمة
    ├── admin/
    │   ├── main.tsx            # نقطة الدخول المستقلة للوحة المشرف
    │   └── AdminApp.tsx        # لوحة تحكم المشرف الكاملة
    ├── context/
    │   ├── AuthContext.tsx     # إدارة تسجيل الدخول وملف المستخدم
    │   └── PreferencesContext.tsx # إدارة اللغة (AR/EN) والوضع الليلي
    ├── data/
    │   ├── subulData.ts        # بيانات الشركة والخدمات والحاسبة (عربي)
    │   └── translations.ts     # الترجمة الإنجليزية الكاملة
    ├── components/
    │   ├── Header.tsx
    │   ├── HeroBanner.tsx
    │   ├── ServicesSection.tsx
    │   ├── MethodologySection.tsx
    │   ├── CostCalculator.tsx
    │   ├── RfqSection.tsx
    │   ├── LoginModal.tsx
    │   ├── ClientPortalModal.tsx
    │   └── Footer.tsx
    └── assets/images/          # الشعار الرسمي وصورة الميناء
```

---

## التشغيل المحلي | Local Development

### 1. تثبيت الاعتمادات
```bash
npm install
```

### 2. إعداد البيئة و Firebase
- انسخ ملف `.env.example` إلى `.env` عند الحاجة إلى متغيرات البيئة المحلية.
- تأكد من وجود ملف `firebase-applet-config.json` الخاص بمشروعك في Firebase مع تفعيل **Google Sign-In** في Firebase Authentication.
- راجع البريد المعتمد للمشرف داخل `firestore.rules` و `src/context/AuthContext.tsx` قبل النشر.

### 3. تشغيل خادم التطوير
```bash
npm run dev
```

### 4. فحص الأنواع وبناء نسخة الإنتاج
```bash
npm run lint
npm run build
```

### 5. فحص قواعد أمان Firestore
```bash
npx eslint firestore.rules
```

---

## الأمان وقواعد قاعدة البيانات | Security Notes

- تمنع قواعد `firestore.rules` أي وصول افتراضي (`default deny`) وتفرض التحقق من البريد (`email_verified == true`).
- لا يمكن للعميل قراءة أو تعديل طلبات عملاء آخرين، ولا يمكنه تغيير حالة الطلب أو ملاحظات المشرف.
- يُنصح بمراجعة وتحديث قواعد `firestore.rules` وبريد المشرف المصرّح له قبل مشاركة التطبيق أو نشره على نطاق واسع.
- لا تقم أبداً برفع مفاتيح خاصة أو أسرار (مثل `.env` أو ملفات Service Account) إلى مستودع GitHub.

---

## بيانات التواصل | Contact

- **الموقع**: اليمن، حضرموت، المكلا — بإشراف أ. أحمد علي باحنشل
- **الهاتف**: `+967 773535934` | `+967 734699035`
- **البريد الإلكتروني**: `info@subullogistics.com`
