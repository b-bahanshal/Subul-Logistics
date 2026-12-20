import type { LangCode } from '../context/PreferencesContext';
import type {
  HeroSlide,
  MethodologyStep,
  OperationOption,
  PerformanceMetric,
  RouteOption,
  ServiceCategory,
  SubulService,
} from './subulData';

export const MARQUEE_EN: string[] = [
  'Mukalla · Seiyun · Aden — Insured land freight and direct Mukalla Port coordination',
  'Corporate procurement and supply chain management under strict QA standards',
  'Humanitarian and development project logistics with full donor documentation',
  'Warehouse governance, QR barcode asset tagging, and scheduled inventory audits',
  'Submit official RFQ requests directly through the online client portal',
];

export const HERO_SLIDES_EN: HeroSlide[] = [
  {
    id: 'supply-chain',
    eyebrow: 'Yemen · Hadhramaut · Mukalla',
    title: 'Your Trusted Partner in Procurement & Supply Chains',
    subtitle:
      'Subul Logistics delivers an institutional framework for procurement, inventory and quality assurance, and field logistics for commercial, development, and humanitarian programs.',
    highlight: '99.2% specification compliance delivered on documented schedules',
    targetHref: '#rfq',
    ctaLabel: 'Request Official Quote',
  },
  {
    id: 'port-freight',
    eyebrow: 'Freight & Port Logistics',
    title: 'Direct Mukalla Port Coordination & Nationwide Land Freight',
    subtitle:
      'Scheduled container and commercial cargo movement from Mukalla Port to Seiyun, Aden, and surrounding districts with protective packing and cargo assurance.',
    highlight: 'Verified coverage across coastal and valley Hadhramaut',
    targetHref: '#services',
    ctaLabel: 'Explore Freight Services',
  },
  {
    id: 'ngo-projects',
    eyebrow: 'Projects & Organizations',
    title: 'Field Logistics Built for Donor & Institutional Standards',
    subtitle:
      'Precision supply execution for vocational training, shelter rehabilitation, food security relief, conferences, and cultural initiatives with complete handover files.',
    highlight: 'Over 35 completed development, relief, and cultural projects',
    targetHref: '#methodology',
    ctaLabel: 'View Operating Methodology',
  },
  {
    id: 'warehousing-qa',
    eyebrow: 'Warehousing & Asset Control',
    title: 'Structured Warehousing & QR Barcode Asset Tracking',
    subtitle:
      'Periodic stock audits, pre-dispatch quality inspections, and digital custody registers ensuring full accountability from intake to field delivery.',
    highlight: 'Accurate inventory reconciliation and periodic digital reporting',
    targetHref: '#calculator',
    ctaLabel: 'Open Cost Estimator',
  },
];

export const PERFORMANCE_METRICS_EN: PerformanceMetric[] = [
  {
    value: '5+ Years',
    label: 'Field & Management Experience',
    context: 'Supply chains and projects',
  },
  {
    value: '99.2%',
    label: 'Specification Compliance',
    context: 'Quality assurance (QA)',
  },
  {
    value: '35+ Projects',
    label: 'Delivered Initiatives',
    context: 'Development, relief & events',
  },
  {
    value: '120+ Vendors',
    label: 'Approved Supplier Network',
    context: 'Local, regional & global',
  },
];

export const SERVICE_CATEGORIES_EN: { id: ServiceCategory; label: string }[] = [
  { id: 'all', label: 'All Services' },
  { id: 'procurement', label: 'Procurement' },
  { id: 'projects', label: 'Projects & NGOs' },
  { id: 'shipping', label: 'Freight & Shipping' },
  { id: 'warehousing', label: 'Warehousing & Assets' },
];

export const SERVICES_EN: SubulService[] = [
  {
    id: 'srv-procurement',
    index: '01',
    title: 'Corporate Procurement & Supply Management',
    category: 'procurement',
    categoryLabel: 'Procurement & Supply',
    description:
      'End-to-end purchasing lifecycle from specification drafting and competitive bidding to supplier negotiation, inspection, and final handover.',
    metric: '12% – 18% sourcing cost optimization',
    iconKey: 'briefcase',
  },
  {
    id: 'srv-online-buying',
    index: '02',
    title: 'International Sourcing & Online Purchasing',
    category: 'procurement',
    categoryLabel: 'Procurement & Supply',
    description:
      'Purchasing and importing technical gear, audiovisual systems, and corporate supplies from global platforms directly to Mukalla.',
    metric: '100% pre-shipment technical verification',
    iconKey: 'globe',
  },
  {
    id: 'srv-ngo-logistics',
    index: '03',
    title: 'Development & Humanitarian Project Logistics',
    category: 'projects',
    categoryLabel: 'Projects & Organizations',
    description:
      'Equipping and supplying vocational training, housing rehabilitation, and food security relief operations aligned with donor compliance rules.',
    metric: 'Complete donor & settlement records',
    iconKey: 'handshake',
  },
  {
    id: 'srv-events-cultural',
    index: '04',
    title: 'Field Logistics for Events & Conferences',
    category: 'projects',
    categoryLabel: 'Projects & Organizations',
    description:
      'Planning and supplying audiovisual systems, lighting, printed materials, staging, and hospitality for forums, exhibitions, and cultural events.',
    metric: 'On-site execution across Hadhramaut',
    iconKey: 'presentation',
  },
  {
    id: 'srv-shipping-port',
    index: '05',
    title: 'Land Freight & Mukalla Port Coordination',
    category: 'shipping',
    categoryLabel: 'Freight & Logistics',
    description:
      'Coordinating container and commercial shipments from Mukalla Port to Seiyun, Aden, and all districts with cargo safety oversight.',
    metric: 'Direct shipment coordination',
    iconKey: 'ship',
  },
  {
    id: 'srv-warehouse-qa',
    index: '06',
    title: 'Warehousing, Inventory & Quality Assurance',
    category: 'warehousing',
    categoryLabel: 'Warehousing & Inventory',
    description:
      'Warehouse organization, periodic cycle counts, and incoming quality inspections prior to release or field distribution.',
    metric: 'Updated digital inventory reports',
    iconKey: 'warehouse',
  },
  {
    id: 'srv-relocation-packing',
    index: '07',
    title: 'Corporate, NGO & Residential Relocation',
    category: 'shipping',
    categoryLabel: 'Freight & Logistics',
    description:
      'Disassembly, protective packing, safe transport, and re-installation of office equipment, furniture, and household assets.',
    metric: 'Protective packing & safe handover',
    iconKey: 'truck',
  },
  {
    id: 'srv-asset-management',
    index: '08',
    title: 'Asset, Custody & Equipment Management',
    category: 'warehousing',
    categoryLabel: 'Assets & Compliance',
    description:
      'QR barcode asset tagging, employee and project custody logs, scheduled physical audits, maintenance coordination, and decommissioning.',
    metric: 'Digital asset register & full reconciliation',
    iconKey: 'qr',
  },
];

export const METHODOLOGY_STEPS_EN: MethodologyStep[] = [
  {
    number: '01',
    title: 'Needs & Specification Analysis',
    summary:
      'Reviewing bills of quantities (BOQ) and defining exact technical specifications for every item or shipping scope prior to execution.',
    deliverable: 'Approved scope & technical specification',
  },
  {
    number: '02',
    title: 'Sourcing & Negotiation',
    summary:
      'Technical and financial comparison across qualified vendors to secure the strongest value-for-money under transparent procurement rules.',
    deliverable: 'Competitive bid evaluation matrix',
  },
  {
    number: '03',
    title: 'Quality Inspection (QA)',
    summary:
      'Inspecting samples and delivered batches prior to dispatch and handover to confirm exact alignment with agreed specifications.',
    deliverable: 'Quality assurance inspection report',
  },
  {
    number: '04',
    title: 'Scheduled Freight & Storage',
    summary:
      'Coordinating safe transport, interim warehousing, and field distribution schedules aligned with project milestones.',
    deliverable: 'Dispatch notices & distribution schedule',
  },
  {
    number: '05',
    title: 'Handover & Financial Settlement',
    summary:
      'Issuing final goods-received notes and documented logistics reports to close every purchase order cleanly and accurately.',
    deliverable: 'Signed handover notes & settlement file',
  },
];

export const OPERATION_OPTIONS_EN: OperationOption[] = [
  {
    id: 'land',
    label: 'Land Freight & Field Distribution (Yemen)',
    baseFeeUsd: 120,
    ratePerKgUsd: 0.22,
    ratePerCbmUsd: 24,
    procPercent: 0.03,
    etaDays: '1 – 2 business days',
  },
  {
    id: 'sea',
    label: 'Sea Freight & Clearance (Mukalla Port)',
    baseFeeUsd: 280,
    ratePerKgUsd: 0.16,
    ratePerCbmUsd: 42,
    procPercent: 0.04,
    etaDays: '4 – 7 business days',
  },
  {
    id: 'procurement',
    label: 'End-to-End Project Procurement',
    baseFeeUsd: 180,
    ratePerKgUsd: 0.14,
    ratePerCbmUsd: 20,
    procPercent: 0.06,
    etaDays: '5 – 10 business days',
  },
  {
    id: 'air',
    label: 'Express Air Freight & Sensitive Cargo',
    baseFeeUsd: 220,
    ratePerKgUsd: 1.85,
    ratePerCbmUsd: 85,
    procPercent: 0.04,
    etaDays: '2 – 4 business days',
  },
];

export const ROUTE_OPTIONS_EN: RouteOption[] = [
  { id: 'mukalla', label: 'Within Mukalla & Coastal Hadhramaut', multiplier: 1.0, extraDays: 'Local range' },
  { id: 'seiyun', label: 'Mukalla ↔ Seiyun & Wadi Hadhramaut', multiplier: 1.35, extraDays: '+1 day' },
  { id: 'aden', label: 'Mukalla ↔ Aden & Neighboring Governorates', multiplier: 1.65, extraDays: '+2 days' },
  { id: 'intl', label: 'International / Regional Supply to Mukalla', multiplier: 2.2, extraDays: '+5 days' },
];

export function localizeCompany(lang: LangCode) {
  if (lang === 'en') {
    return {
      name: 'Subul Logistics',
      fullName: 'Subul Logistics Company',
      location: 'Al Mukalla, Hadhramaut, Yemen',
      supervisor: 'Supervised by Mr. Ahmed Ali Bahanashal',
    };
  }
  return {
    name: 'شركة سُبُل للخدمات اللوجستية',
    fullName: 'شركة سُبُل للخدمات اللوجستية',
    location: 'اليمن، حضرموت، المكلا',
    supervisor: 'بإشراف أ. أحمد علي باحنشل',
  };
}
