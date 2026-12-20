export type ServiceCategory = 'all' | 'procurement' | 'projects' | 'shipping' | 'warehousing';

export interface SubulService {
  id: string;
  index: string;
  title: string;
  category: Exclude<ServiceCategory, 'all'>;
  categoryLabel: string;
  description: string;
  metric: string;
  iconKey:
    | 'briefcase'
    | 'globe'
    | 'handshake'
    | 'presentation'
    | 'ship'
    | 'warehouse'
    | 'truck'
    | 'qr';
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  highlight: string;
  targetHref: string;
  ctaLabel: string;
}

export interface MethodologyStep {
  number: string;
  title: string;
  summary: string;
  deliverable: string;
}

export interface PerformanceMetric {
  value: string;
  label: string;
  context: string;
}

export type CurrencyCode = 'USD' | 'SAR' | 'YER';

export const COMPANY_INFO = {
  nameAr: 'شركة سُبُل للخدمات اللوجستية',
  nameEn: 'Subul Logistics Company',
  location: 'اليمن، حضرموت، المكلا',
  supervisor: 'بإشراف أ. أحمد علي باحنشل',
  phonePrimary: '+967 773535934',
  phoneSecondary: '+967 734699035',
  whatsappNumber: '967773535934',
  email: 'info@subullogistics.com',
} as const;

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { label: string; symbol: string; rateFromUsd: number; decimals: number }
> = {
  USD: { label: 'دولار أمريكي (USD)', symbol: '$', rateFromUsd: 1, decimals: 0 },
  SAR: { label: 'ريال سعودي (SAR)', symbol: 'ر.س', rateFromUsd: 3.75, decimals: 0 },
  YER: { label: 'ريال يمني (YER)', symbol: 'ر.ي', rateFromUsd: 530, decimals: 0 },
};

export const MARQUEE_ANNOUNCEMENTS: string[] = [
  'المكلا · سيئون · عدن — نقل بري مؤمّن وتنسيق مباشر عبر ميناء المكلا',
  'إدارة المشتريات والتوريد المؤسسي وفق أعلى معايير فحص الجودة (QA)',
  'لوجستيات المشاريع التنموية والإنسانية وتوثيق كامل للمنظمات المانحة',
  'حوكمة مخزنية وترقيم الأصول بالباركود (QR) وجرد دوري موثق',
  'استقبال طلبات عروض الأسعار (RFQ) على مدار الأسبوع عبر الموقع الرسمي',
];

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'supply-chain',
    eyebrow: 'اليمن · حضرموت · المكلا',
    title: 'شريكك الموثوق في إدارة المشتريات وسلاسل الإمداد',
    subtitle:
      'تقدم شركة سُبُل للخدمات اللوجستية منظومة مؤسسية متكاملة للشراء والتوريد، إدارة المخزون وضمان الجودة، والعمليات اللوجستية للمشاريع التنموية والإنسانية.',
    highlight: 'التزام بالمواصفات الفنية بنسبة 99.2% ضمن جدول زمني موثق',
    targetHref: '#rfq',
    ctaLabel: 'اطلب عرض سعر رسمي',
  },
  {
    id: 'port-freight',
    eyebrow: 'النقل والشحن اللوجستي',
    title: 'تنسيق مباشر عبر ميناء المكلا وتغطية برية شاملة',
    subtitle:
      'حركة شحنات وحاويات وبضائع تجارية منتظمة من ميناء المكلا إلى سيئون، عدن، وكافة المديريات مع تغليف احترافي وتأمين سلامة الحمولة.',
    highlight: 'تغطية معتمدة لساحل ووادي حضرموت والمحافظات المجاورة',
    targetHref: '#services',
    ctaLabel: 'استعراض خدمات الشحن',
  },
  {
    id: 'ngo-projects',
    eyebrow: 'المشاريع التنموية والإنسانية',
    title: 'تجهيز وإمداد المشاريع وفق معايير المنظمات المانحة',
    subtitle:
      'إدارة لوجستية دقيقة لبرامج التدريب المهني، الترميم الإسكاني، الإغاثة والأمن الغذائي، والملتقيات الثقافية والمؤتمرات مع محاضر استلام وتسوية مكتملة.',
    highlight: 'خبرة موثقة في تنفيذ أكثر من 35 مشروعاً ومبادرة ميدانية',
    targetHref: '#methodology',
    ctaLabel: 'منهجية التنفيذ المعتمدة',
  },
  {
    id: 'warehousing-qa',
    eyebrow: 'الحوكمة المخزنية وإدارة الأصول',
    title: 'تنظيم المستودعات وضبط الأصول بالباركود (QR)',
    subtitle:
      'تطبيق أنظمة الجرد الدوري وفحص مطابقة الجودة قبل الصرف أو التوزيع الميداني، مع سجل أصول وعهد رقمي يضمن الشفافية والرقابة الكاملة.',
    highlight: 'مطابقة جردية دقيقة وتقارير مخزنية رقمية محدثة دورياً',
    targetHref: '#calculator',
    ctaLabel: 'حاسبة التكاليف التقديرية',
  },
];

export const PERFORMANCE_METRICS: PerformanceMetric[] = [
  {
    value: '+5 سنوات',
    label: 'خبرة ميدانية وإدارية',
    context: 'في سلاسل الإمداد والمشاريع',
  },
  {
    value: '99.2%',
    label: 'الالتزام بالمواصفات',
    context: 'فحص ومطابقة الجودة (QA)',
  },
  {
    value: '+35 مشروعاً',
    label: 'مشاريع ومبادرات منفذة',
    context: 'تنموي، إغاثي، وثقافي',
  },
  {
    value: '+120 مورداً',
    label: 'شبكة الموردين والوكلاء',
    context: 'محلياً وإقليمياً ودولياً',
  },
];

export const SERVICE_CATEGORIES: { id: ServiceCategory; label: string }[] = [
  { id: 'all', label: 'جميع الخدمات' },
  { id: 'procurement', label: 'المشتريات والتوريد' },
  { id: 'projects', label: 'المشاريع والمنظمات' },
  { id: 'shipping', label: 'النقل والشحن' },
  { id: 'warehousing', label: 'التخزين والأصول' },
];

export const SERVICES: SubulService[] = [
  {
    id: 'srv-procurement',
    index: '01',
    title: 'إدارة المشتريات والتوريد المؤسسي',
    category: 'procurement',
    categoryLabel: 'إدارة المشتريات والتوريد',
    description:
      'إدارة دورة الشراء الكاملة من إعداد المواصفات واستقطاب عروض الأسعار والتفاوض مع الموردين حتى الفحص والاستلام النهائي.',
    metric: 'توفير 12% – 18% من تكاليف التوريد',
    iconKey: 'briefcase',
  },
  {
    id: 'srv-online-buying',
    index: '02',
    title: 'الشراء عبر الإنترنت والتوريد الخارجي',
    category: 'procurement',
    categoryLabel: 'إدارة المشتريات والتوريد',
    description:
      'شراء وتوريد المعدات التقنية، الأجهزة الصوتية والإعلامية، ومستلزمات الشركات من المتاجر والمنصات العالمية وإيصالها إلى المكلا.',
    metric: 'مطابقة فنية 100% قبل الشحن',
    iconKey: 'globe',
  },
  {
    id: 'srv-ngo-logistics',
    index: '03',
    title: 'لوجستيات المشاريع التنموية والإنسانية',
    category: 'projects',
    categoryLabel: 'لوجستيات المشاريع والمنظمات',
    description:
      'تجهيز وإمداد مشاريع التدريب المهني، مشاريع الترميم الإسكاني، وعمليات الإغاثة والأمن الغذائي وفق معايير المنظمات المانحة.',
    metric: 'توثيق متكامل للمانحين والتسويات',
    iconKey: 'handshake',
  },
  {
    id: 'srv-events-cultural',
    index: '04',
    title: 'اللوجستيات الميدانية للفعاليات والمؤتمرات',
    category: 'projects',
    categoryLabel: 'لوجستيات المشاريع والمنظمات',
    description:
      'تخطيط وتأمين كافة التجهيزات اللوجستية، الصوتيات، الإضاءة، المطبوعات، والضيافة للملتقيات والمبادرات الثقافية والمعارض.',
    metric: 'إدارة ميدانية دقيقة في حضرموت والمكلا',
    iconKey: 'presentation',
  },
  {
    id: 'srv-shipping-port',
    index: '05',
    title: 'النقل البري والتنسيق عبر ميناء المكلا',
    category: 'shipping',
    categoryLabel: 'النقل والشحن اللوجستي',
    description:
      'تنسيق حركة الشحنات والحاويات والبضائع التجارية من ميناء المكلا وإلى سيئون، عدن، وكافة المديريات مع تأمين سلامة الحمولة.',
    metric: 'متابعة وتنسيق مباشر للشحنات',
    iconKey: 'ship',
  },
  {
    id: 'srv-warehouse-qa',
    index: '06',
    title: 'التخزين، الجرد، وضمان الجودة (QA)',
    category: 'warehousing',
    categoryLabel: 'التخزين وإدارة المخزون',
    description:
      'تنظيم المستودعات، تطبيق أنظمة الجرد الدوري، وفحص جودة المواد المستلمة قبل الصرف أو التوزيع الميداني.',
    metric: 'تقارير مخزنية رقمية محدثة',
    iconKey: 'warehouse',
  },
  {
    id: 'srv-relocation-packing',
    index: '07',
    title: 'نقل وتغليف مقرات الشركات والمنظمات والمنازل',
    category: 'shipping',
    categoryLabel: 'النقل والشحن اللوجستي',
    description:
      'فك وتغليف ونقل الأثاث والأجهزة والمعدات المكتبية والمنزلية باحترافية وأمان تام لمقرات الشركات والمنظمات والبيوت مع إعادة التركيب في الموقع الجديد.',
    metric: 'تغليف آمن وضمان سلامة المنقولات',
    iconKey: 'truck',
  },
  {
    id: 'srv-asset-management',
    index: '08',
    title: 'إدارة الأصول والعهد والمعدات',
    category: 'warehousing',
    categoryLabel: 'الأصول والجرد والرقابة',
    description:
      'ترقيم وتكويد الأصول بالباركود (QR)، إدارة سجل العهد للموظفين والمشاريع، تنفيذ الجرد الدوري والمطابقة الميدانية، وتنسيق الصيانة وتسليم أو تكهين الأصول.',
    metric: 'سجل أصول رقمي ومطابقة كاملة',
    iconKey: 'qr',
  },
];

export const METHODOLOGY_STEPS: MethodologyStep[] = [
  {
    number: '01',
    title: 'تحليل الاحتياج والمواصفات',
    summary:
      'مراجعة قوائم الكميات (BOQ) وتحديد المواصفات الفنية الدقيقة لكل صنف أو مهمة شحن بما يضمن وضوح النطاق قبل البدء.',
    deliverable: 'وثيقة نطاق ومواصفات فنية معتمدة',
  },
  {
    number: '02',
    title: 'استقطاب العروض والتفاوض',
    summary:
      'المفاضلة المالية والفنية بين الموردين المعتمدين والتفاوض لتحقيق أفضل قيمة مقابل السعر وفق ضوابط الشفافية.',
    deliverable: 'مصفوفة مقارنة عروض الأسعار',
  },
  {
    number: '03',
    title: 'فحص ومطابقة الجودة (QA)',
    summary:
      'معاينة العينات والبضائع قبل الشحن والاستلام للتأكد من مطابقتها التامة للمعايير الفنية المتفق عليها.',
    deliverable: 'تقرير فحص ومطابقة الجودة',
  },
  {
    number: '04',
    title: 'النقل والتخزين المجدول',
    summary:
      'تنظيم حركة الشحن والتخزين الآمن وجدولة التوزيع الميداني للمواقع المستهدفة ضمن الإطار الزمني المعتمد.',
    deliverable: 'إشعارات شحن وجدول توزيع ميداني',
  },
  {
    number: '05',
    title: 'التسليم والتسوية المالية',
    summary:
      'إصدار محاضر الاستلام النهائية والتقارير اللوجستية الموثقة لإغلاق أوامر التوريد بدقة وشفافية كاملة.',
    deliverable: 'محاضر استلام وملف تسوية نهائي',
  },
];

export interface OperationOption {
  id: string;
  label: string;
  baseFeeUsd: number;
  ratePerKgUsd: number;
  ratePerCbmUsd: number;
  procPercent: number;
  etaDays: string;
}

export interface RouteOption {
  id: string;
  label: string;
  multiplier: number;
  extraDays: string;
}

export const OPERATION_OPTIONS: OperationOption[] = [
  {
    id: 'land',
    label: 'نقل بري وتوزيع ميداني (داخل اليمن)',
    baseFeeUsd: 120,
    ratePerKgUsd: 0.22,
    ratePerCbmUsd: 24,
    procPercent: 0.03,
    etaDays: '1 – 2 يوم عمل',
  },
  {
    id: 'sea',
    label: 'شحن بحري وتخليص (عبر ميناء المكلا)',
    baseFeeUsd: 280,
    ratePerKgUsd: 0.16,
    ratePerCbmUsd: 42,
    procPercent: 0.04,
    etaDays: '4 – 7 أيام عمل',
  },
  {
    id: 'procurement',
    label: 'توريد ومشتريات متكاملة للمشاريع',
    baseFeeUsd: 180,
    ratePerKgUsd: 0.14,
    ratePerCbmUsd: 20,
    procPercent: 0.06,
    etaDays: '5 – 10 أيام عمل',
  },
  {
    id: 'air',
    label: 'شحن جوي سريع وطرود حساسة',
    baseFeeUsd: 220,
    ratePerKgUsd: 1.85,
    ratePerCbmUsd: 85,
    procPercent: 0.04,
    etaDays: '2 – 4 أيام عمل',
  },
];

export const ROUTE_OPTIONS: RouteOption[] = [
  { id: 'mukalla', label: 'داخل المكلا وساحل حضرموت', multiplier: 1.0, extraDays: 'نفس النطاق' },
  { id: 'seiyun', label: 'المكلا ↔ سيئون ووادي حضرموت', multiplier: 1.35, extraDays: '+1 يوم' },
  { id: 'aden', label: 'المكلا ↔ عدن والمحافظات المجاورة', multiplier: 1.65, extraDays: '+2 يوم' },
  { id: 'intl', label: 'توريد دولي / إقليمي إلى المكلا', multiplier: 2.2, extraDays: '+5 أيام' },
];
