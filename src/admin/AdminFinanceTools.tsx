import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  Copy,
  Download,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Ship,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { type Timestamp } from 'firebase/firestore';
import { usePreferences } from '../context/PreferencesContext';
import { COMPANY_INFO, type CurrencyCode } from '../data/subulData';
import { formatNumberEn, toEnglishDigits } from '../utils/numerals';

export type FinanceSection = 'pricing' | 'profit' | 'shipping';

export interface RfqOption {
  id: string;
  refCode: string;
  clientName: string;
  location: string;
  serviceTitles: string[];
}

export interface SavedProfitRecord {
  id: string;
  title: string;
  currency: CurrencyCode;
  revenue: number;
  discount: number;
  goodsCost: number;
  shippingCost: number;
  warehouseQaCost: number;
  operationsCost: number;
  commissionsCost: number;
  taxPct: number;
  contingencyPct: number;
  netRevenue: number;
  totalCost: number;
  grossProfit: number;
  netProfit: number;
  netMarginPct: number;
  roiPct: number;
  breakEven: number;
  enableSplit: boolean;
  reservePct: number;
  supervisorPct: number;
  partnerPct: number;
  notes: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface IssueInvoicePayload {
  sourceType: 'pricing' | 'profit';
  refCode?: string;
  clientName: string;
  contact: string;
  location: string;
  currency: CurrencyCode;
  budget: string;
  totalAmount: number;
  netProfitAmount: number;
  details: string;
  serviceTitles: string[];
  adminNote: string;
}

interface AdminFinanceToolsProps {
  activeSection: FinanceSection;
  onSwitchSection: (section: FinanceSection) => void;
  rfqOptions: RfqOption[];
  savedProfitRecords: SavedProfitRecord[];
  savingProfit: boolean;
  issuingInvoice: boolean;
  onSaveProfitRecord: (
    payload: Omit<SavedProfitRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
    existingId: string | null
  ) => Promise<boolean>;
  onRequestDeleteProfitRecord: (record: SavedProfitRecord) => void;
  onIssueInvoice: (payload: IssueInvoicePayload) => Promise<void>;
}

interface ExchangeRates {
  SAR: number;
  YER: number;
}

interface PricingItem {
  id: string;
  name: string;
  unit: string;
  qty: number;
  unitCostUsd: number;
  markupPct: number;
}

interface ProfitDraft {
  currency: CurrencyCode;
  title: string;
  revenue: number;
  goodsCost: number;
  shippingCost: number;
  warehouseQaCost: number;
  operationsCost: number;
  commissionsCost: number;
  discount: number;
  taxPct: number;
  contingencyPct: number;
  enableSplit: boolean;
  reservePct: number;
  supervisorPct: number;
  partnerPct: number;
}

interface ShippingDraft {
  mode: 'land' | 'sea' | 'air' | 'procurement';
  route: 'mukalla' | 'seiyun' | 'aden' | 'intl';
  goodsValueUsd: number;
  weightKg: number;
  packages: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  baseFeeUsd: number;
  ratePerKgUsd: number;
  ratePerCbmUsd: number;
  clearanceFeeUsd: number;
  localDeliveryUsd: number;
  insurancePct: number;
  procFeePct: number;
  targetMarkupPct: number;
}

const STORAGE_KEY_RATES = 'subul_admin_fx_rates_v1';
const STORAGE_KEY_PRICING = 'subul_admin_pricing_v1';
const STORAGE_KEY_PROFIT = 'subul_admin_profit_v1';
const STORAGE_KEY_SHIPPING = 'subul_admin_shipping_v1';

const DEFAULT_RATES: ExchangeRates = { SAR: 3.75, YER: 530 };

const DEFAULT_PRICING_ITEMS: PricingItem[] = [
  {
    id: 'item-1',
    name: 'توريد مواد ومستلزمات أساسية',
    unit: 'مجموعة',
    qty: 1,
    unitCostUsd: 1200,
    markupPct: 12,
  },
  {
    id: 'item-2',
    name: 'نقل بري وتوزيع ميداني داخل المكلا',
    unit: 'رحلة',
    qty: 1,
    unitCostUsd: 180,
    markupPct: 15,
  },
  {
    id: 'item-3',
    name: 'فحص ومطابقة الجودة (QA) والتغليف',
    unit: 'خدمة',
    qty: 1,
    unitCostUsd: 90,
    markupPct: 10,
  },
];

const DEFAULT_PROFIT: ProfitDraft = {
  currency: 'USD',
  title: '',
  revenue: 2500,
  goodsCost: 1450,
  shippingCost: 320,
  warehouseQaCost: 90,
  operationsCost: 110,
  commissionsCost: 45,
  discount: 0,
  taxPct: 0,
  contingencyPct: 3,
  enableSplit: false,
  reservePct: 40,
  supervisorPct: 35,
  partnerPct: 25,
};

const SHIPPING_MODE_PRESETS: Record<
  ShippingDraft['mode'],
  {
    ar: string;
    en: string;
    baseFeeUsd: number;
    ratePerKgUsd: number;
    ratePerCbmUsd: number;
    clearanceFeeUsd: number;
    insurancePct: number;
    procFeePct: number;
    volDivisor: number;
    etaAr: string;
    etaEn: string;
  }
> = {
  land: {
    ar: 'نقل بري وتوزيع ميداني',
    en: 'Land Freight & Distribution',
    baseFeeUsd: 120,
    ratePerKgUsd: 0.22,
    ratePerCbmUsd: 24,
    clearanceFeeUsd: 0,
    insurancePct: 1,
    procFeePct: 3,
    volDivisor: 6000,
    etaAr: '1 – 2 يوم عمل',
    etaEn: '1–2 business days',
  },
  sea: {
    ar: 'شحن بحري وتخليص (ميناء المكلا)',
    en: 'Sea Freight & Port Clearance',
    baseFeeUsd: 280,
    ratePerKgUsd: 0.16,
    ratePerCbmUsd: 42,
    clearanceFeeUsd: 180,
    insurancePct: 1.5,
    procFeePct: 5,
    volDivisor: 6000,
    etaAr: '4 – 7 أيام عمل',
    etaEn: '4–7 business days',
  },
  air: {
    ar: 'شحن جوي سريع وطرود حساسة',
    en: 'Air Express & Sensitive Cargo',
    baseFeeUsd: 220,
    ratePerKgUsd: 1.85,
    ratePerCbmUsd: 85,
    clearanceFeeUsd: 120,
    insurancePct: 2,
    procFeePct: 5,
    volDivisor: 5000,
    etaAr: '2 – 4 أيام عمل',
    etaEn: '2–4 business days',
  },
  procurement: {
    ar: 'توريد ومشتريات متكاملة للمشاريع',
    en: 'End-to-End Project Procurement',
    baseFeeUsd: 180,
    ratePerKgUsd: 0.14,
    ratePerCbmUsd: 20,
    clearanceFeeUsd: 90,
    insurancePct: 1.2,
    procFeePct: 6.5,
    volDivisor: 6000,
    etaAr: '5 – 10 أيام عمل',
    etaEn: '5–10 business days',
  },
};

const ROUTE_PRESETS: Record<
  ShippingDraft['route'],
  { ar: string; en: string; multiplier: number; extraAr: string; extraEn: string }
> = {
  mukalla: {
    ar: 'داخل المكلا وساحل حضرموت',
    en: 'Al Mukalla & Coast',
    multiplier: 1,
    extraAr: 'نفس النطاق',
    extraEn: 'Same zone',
  },
  seiyun: {
    ar: 'المكلا ↔ سيئون ووادي حضرموت',
    en: 'Al Mukalla ↔ Seiyun / Valley',
    multiplier: 1.35,
    extraAr: '+1 يوم',
    extraEn: '+1 day',
  },
  aden: {
    ar: 'المكلا ↔ عدن والمحافظات المجاورة',
    en: 'Al Mukalla ↔ Aden & Nearby',
    multiplier: 1.65,
    extraAr: '+2 يوم',
    extraEn: '+2 days',
  },
  intl: {
    ar: 'توريد دولي / إقليمي إلى المكلا',
    en: 'International / Regional to Mukalla',
    multiplier: 2.2,
    extraAr: '+5 أيام',
    extraEn: '+5 days',
  },
};

const DEFAULT_SHIPPING: ShippingDraft = {
  mode: 'sea',
  route: 'mukalla',
  goodsValueUsd: 2000,
  weightKg: 350,
  packages: 4,
  lengthCm: 80,
  widthCm: 60,
  heightCm: 50,
  baseFeeUsd: SHIPPING_MODE_PRESETS.sea.baseFeeUsd,
  ratePerKgUsd: SHIPPING_MODE_PRESETS.sea.ratePerKgUsd,
  ratePerCbmUsd: SHIPPING_MODE_PRESETS.sea.ratePerCbmUsd,
  clearanceFeeUsd: SHIPPING_MODE_PRESETS.sea.clearanceFeeUsd,
  localDeliveryUsd: 75,
  insurancePct: SHIPPING_MODE_PRESETS.sea.insurancePct,
  procFeePct: SHIPPING_MODE_PRESETS.sea.procFeePct,
  targetMarkupPct: 12,
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeNum(val: number | string): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatMoney(amount: number, currency: CurrencyCode, signed = false): string {
  const decimals = currency === 'YER' ? 0 : 2;
  const formatted = formatNumberEn(Math.abs(amount), decimals);
  const sign = amount < 0 ? '-' : signed && amount > 0 ? '+' : '';
  if (currency === 'USD') return `${sign}$${formatted}`;
  if (currency === 'SAR') return `${sign}${formatted} SAR`;
  return `${sign}${formatted} YER`;
}

export default function AdminFinanceTools({
  activeSection,
  onSwitchSection,
  rfqOptions,
  savedProfitRecords,
  savingProfit,
  issuingInvoice,
  onSaveProfitRecord,
  onRequestDeleteProfitRecord,
  onIssueInvoice,
}: AdminFinanceToolsProps) {
  const { isEn } = usePreferences();

  // Shared editable currency & exchange rates
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [editingProfitId, setEditingProfitId] = useState<string | null>(null);
  const [profitNotes, setProfitNotes] = useState('');
  const [rates, setRates] = useState<ExchangeRates>(() =>
    readStorage(STORAGE_KEY_RATES, DEFAULT_RATES)
  );
  const [toastMsg, setToastMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Pricing state (stored in USD internally for seamless currency switching)
  const [pricingMeta, setPricingMeta] = useState(() =>
    readStorage<{
      clientName: string;
      refCode: string;
      discountPct: number;
      adminFeePct: number;
      taxPct: number;
      extraShippingUsd: number;
      items: PricingItem[];
    }>(STORAGE_KEY_PRICING, {
      clientName: '',
      refCode: '',
      discountPct: 0,
      adminFeePct: 5,
      taxPct: 0,
      extraShippingUsd: 0,
      items: DEFAULT_PRICING_ITEMS,
    })
  );

  // Profit state
  const [profit, setProfit] = useState<ProfitDraft>(() =>
    readStorage(STORAGE_KEY_PROFIT, DEFAULT_PROFIT)
  );

  // Keep shared toolbar currency synced on initial load
  useEffect(() => {
    setCurrency(profit.currency);
    // Run only once on mount to reconcile persisted draft
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shipping & Supply state (stored in USD internally)
  const [shipping, setShipping] = useState<ShippingDraft>(() =>
    readStorage(STORAGE_KEY_SHIPPING, DEFAULT_SHIPPING)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_RATES, JSON.stringify(rates));
    } catch {
      // Ignore storage quota errors
    }
  }, [rates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PRICING, JSON.stringify(pricingMeta));
    } catch {
      // Ignore storage quota errors
    }
  }, [pricingMeta]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PROFIT, JSON.stringify(profit));
    } catch {
      // Ignore storage quota errors
    }
  }, [profit]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SHIPPING, JSON.stringify(shipping));
    } catch {
      // Ignore storage quota errors
    }
  }, [shipping]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2600);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const rateFor = (code: CurrencyCode): number => {
    if (code === 'USD') return 1;
    if (code === 'SAR') return Math.max(0.01, safeNum(rates.SAR) || DEFAULT_RATES.SAR);
    return Math.max(1, safeNum(rates.YER) || DEFAULT_RATES.YER);
  };

  const activeRate = rateFor(currency);
  const usdToCurrency = (usd: number) => usd * activeRate;
  const currencyToUsd = (val: number) => val / activeRate;

  const handleChangeCurrency = (nextCode: CurrencyCode) => {
    if (nextCode === currency) return;
    const oldRate = rateFor(profit.currency);
    const newRate = rateFor(nextCode);
    const factor = oldRate > 0 ? newRate / oldRate : 1;
    const decimals = nextCode === 'YER' ? 0 : 2;
    const scale = (v: number) => Number((safeNum(v) * factor).toFixed(decimals));

    setCurrency(nextCode);
    setProfit((prev) => ({
      ...prev,
      currency: nextCode,
      revenue: scale(prev.revenue),
      goodsCost: scale(prev.goodsCost),
      shippingCost: scale(prev.shippingCost),
      warehouseQaCost: scale(prev.warehouseQaCost),
      operationsCost: scale(prev.operationsCost),
      commissionsCost: scale(prev.commissionsCost),
      discount: scale(prev.discount),
    }));
  };

  // ---------- PRICING CALCULATIONS ----------
  const pricingSummary = useMemo(() => {
    let totalCostUsd = 0;
    let itemsSellUsd = 0;

    const rows = pricingMeta.items.map((item) => {
      const qty = safeNum(item.qty);
      const cost = qty * safeNum(item.unitCostUsd);
      const markupPct = safeNum(item.markupPct);
      const unitSellUsd = safeNum(item.unitCostUsd) * (1 + markupPct / 100);
      const lineSellUsd = qty * unitSellUsd;
      const lineProfitUsd = lineSellUsd - cost;
      totalCostUsd += cost;
      itemsSellUsd += lineSellUsd;
      return { ...item, qty, cost, unitSellUsd, lineSellUsd, lineProfitUsd };
    });

    const extraShipUsd = safeNum(pricingMeta.extraShippingUsd);
    const baseCostWithShipUsd = totalCostUsd + extraShipUsd;
    const preFeeSubtotalUsd = itemsSellUsd + extraShipUsd;
    const adminFeeUsd = preFeeSubtotalUsd * (safeNum(pricingMeta.adminFeePct) / 100);
    const grossBeforeDiscountUsd = preFeeSubtotalUsd + adminFeeUsd;
    const discountUsd = grossBeforeDiscountUsd * (safeNum(pricingMeta.discountPct) / 100);
    const taxableUsd = Math.max(0, grossBeforeDiscountUsd - discountUsd);
    const taxUsd = taxableUsd * (safeNum(pricingMeta.taxPct) / 100);
    const finalQuoteUsd = taxableUsd + taxUsd;
    const netProfitUsd = taxableUsd - baseCostWithShipUsd;
    const marginPct = taxableUsd > 0 ? (netProfitUsd / taxableUsd) * 100 : 0;

    return {
      rows,
      totalCostUsd,
      extraShipUsd,
      baseCostWithShipUsd,
      itemsSellUsd,
      adminFeeUsd,
      discountUsd,
      taxUsd,
      taxableUsd,
      finalQuoteUsd,
      netProfitUsd,
      marginPct,
    };
  }, [pricingMeta]);

  // ---------- PROFIT CALCULATIONS ----------
  const profitSummary = useMemo(() => {
    const rev = safeNum(profit.revenue);
    const disc = safeNum(profit.discount);
    const netRevenue = Math.max(0, rev - disc);

    const goods = safeNum(profit.goodsCost);
    const ship = safeNum(profit.shippingCost);
    const wh = safeNum(profit.warehouseQaCost);
    const ops = safeNum(profit.operationsCost);
    const comm = safeNum(profit.commissionsCost);

    const directExpenses = goods + ship + wh + ops + comm;
    const contingency = directExpenses * (safeNum(profit.contingencyPct) / 100);
    const tax = netRevenue * (safeNum(profit.taxPct) / 100);
    const totalCost = directExpenses + contingency + tax;

    const grossProfit = netRevenue - goods;
    const netProfit = netRevenue - totalCost;
    const netMarginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
    const roiPct = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;
    // True break-even solving: (rev - disc) * (1 - taxRate) = directExpenses + contingency
    const taxRate = safeNum(profit.taxPct) / 100;
    const breakEven =
      taxRate < 1 ? disc + (directExpenses + contingency) / (1 - taxRate) : 0;

    const splitTotal =
      safeNum(profit.reservePct) + safeNum(profit.supervisorPct) + safeNum(profit.partnerPct);
    const positiveProfit = Math.max(0, netProfit);
    const normFactor = splitTotal > 0 ? 100 / splitTotal : 0;

    const reserveAmount = positiveProfit * ((safeNum(profit.reservePct) * normFactor) / 100);
    const supervisorAmount = positiveProfit * ((safeNum(profit.supervisorPct) * normFactor) / 100);
    const partnerAmount = positiveProfit * ((safeNum(profit.partnerPct) * normFactor) / 100);

    const barBase = Math.max(netRevenue, totalCost, 1);
    const goodsPct = Math.min(100, (goods / barBase) * 100);
    const logisticsPct = Math.min(100, ((ship + wh + ops + comm + contingency + tax) / barBase) * 100);
    const profitBarPct = netProfit > 0 ? Math.min(100, (netProfit / barBase) * 100) : 0;

    return {
      rev,
      disc,
      netRevenue,
      goods,
      ship,
      wh,
      ops,
      comm,
      directExpenses,
      contingency,
      tax,
      totalCost,
      grossProfit,
      netProfit,
      netMarginPct,
      roiPct,
      breakEven,
      splitTotal,
      reserveAmount,
      supervisorAmount,
      partnerAmount,
      goodsPct,
      logisticsPct,
      profitBarPct,
    };
  }, [profit]);

  // ---------- SHIPPING & SUPPLY CALCULATIONS ----------
  const shippingSummary = useMemo(() => {
    const modePreset = SHIPPING_MODE_PRESETS[shipping.mode];
    const routePreset = ROUTE_PRESETS[shipping.route];

    const packages = Math.max(1, Math.round(safeNum(shipping.packages) || 1));
    const singleCbm =
      (safeNum(shipping.lengthCm) * safeNum(shipping.widthCm) * safeNum(shipping.heightCm)) /
      1_000_000;
    const totalCbm = singleCbm * packages;
    const volumetricWeightKg =
      ((safeNum(shipping.lengthCm) * safeNum(shipping.widthCm) * safeNum(shipping.heightCm)) /
        modePreset.volDivisor) *
      packages;
    const actualWeightKg = safeNum(shipping.weightKg);
    const chargeableWeightKg = Math.max(actualWeightKg, volumetricWeightKg);

    const weightChargeUsd = chargeableWeightKg * safeNum(shipping.ratePerKgUsd);
    const cbmChargeUsd = totalCbm * safeNum(shipping.ratePerCbmUsd);
    const freightUsd =
      (safeNum(shipping.baseFeeUsd) + Math.max(weightChargeUsd, cbmChargeUsd)) *
      routePreset.multiplier;

    const goodsUsd = safeNum(shipping.goodsValueUsd);
    const clearanceUsd = safeNum(shipping.clearanceFeeUsd);
    const localDeliveryUsd = safeNum(shipping.localDeliveryUsd);
    const insuranceUsd = goodsUsd * (safeNum(shipping.insurancePct) / 100);
    const procFeeUsd = (goodsUsd + freightUsd) * (safeNum(shipping.procFeePct) / 100);

    const logisticsOnlyUsd = freightUsd + clearanceUsd + localDeliveryUsd + insuranceUsd + procFeeUsd;
    const landedCostUsd = goodsUsd + logisticsOnlyUsd;
    const suggestedSellUsd = landedCostUsd * (1 + safeNum(shipping.targetMarkupPct) / 100);
    const profitUsd = suggestedSellUsd - landedCostUsd;
    const marginPct = suggestedSellUsd > 0 ? (profitUsd / suggestedSellUsd) * 100 : 0;

    return {
      modePreset,
      routePreset,
      packages,
      totalCbm,
      volumetricWeightKg,
      actualWeightKg,
      chargeableWeightKg,
      weightChargeUsd,
      cbmChargeUsd,
      freightUsd,
      goodsUsd,
      clearanceUsd,
      localDeliveryUsd,
      insuranceUsd,
      procFeeUsd,
      logisticsOnlyUsd,
      landedCostUsd,
      suggestedSellUsd,
      profitUsd,
      marginPct,
    };
  }, [shipping]);

  // ---------- HANDLERS ----------
  const handlePrefillRfq = (rfqId: string) => {
    const found = rfqOptions.find((r) => r.id === rfqId);
    if (!found) return;
    setPricingMeta((prev) => ({
      ...prev,
      clientName: found.clientName,
      refCode: found.refCode,
      items:
        found.serviceTitles.length > 0
          ? found.serviceTitles.map((title, idx) => ({
              id: `rfq-${Date.now()}-${idx}`,
              name: title,
              unit: isEn ? 'Service' : 'خدمة',
              qty: 1,
              unitCostUsd: 0,
              markupPct: 12,
            }))
          : prev.items,
    }));
    showToast(
      isEn
        ? `Loaded ${found.refCode} into pricing table.`
        : `تم تحميل الطلب ${found.refCode} داخل جدول التسعير.`
    );
  };

  const handleAddItem = () => {
    setPricingMeta((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}`,
          name: '',
          unit: isEn ? 'Unit' : 'وحدة',
          qty: 1,
          unitCostUsd: 0,
          markupPct: 12,
        },
      ],
    }));
  };

  const handleUpdateItem = (id: string, patch: Partial<PricingItem>) => {
    setPricingMeta((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleRemoveItem = (id: string) => {
    setPricingMeta((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const handlePricingExportCsv = () => {
    const headers = isEn
      ? ['Item / Service', 'Unit', 'Qty', `Unit Cost (${currency})`, 'Markup %', `Unit Price (${currency})`, `Total Price (${currency})`, `Profit (${currency})`]
      : ['البند / الخدمة', 'الوحدة', 'الكمية', `تكلفة الوحدة (${currency})`, 'نسبة الهامش %', `سعر الوحدة (${currency})`, `الإجمالي (${currency})`, `الربح (${currency})`];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = pricingSummary.rows.map((r) => [
      r.name || (isEn ? 'Untitled item' : 'بند بدون اسم'),
      r.unit,
      r.qty,
      usdToCurrency(r.unitCostUsd).toFixed(currency === 'YER' ? 0 : 2),
      r.markupPct,
      usdToCurrency(r.unitSellUsd).toFixed(currency === 'YER' ? 0 : 2),
      usdToCurrency(r.lineSellUsd).toFixed(currency === 'YER' ? 0 : 2),
      usdToCurrency(r.lineProfitUsd).toFixed(currency === 'YER' ? 0 : 2),
    ]);
    rows.push([
      isEn ? 'FINAL TOTAL (incl. fees/tax/discount)' : 'الإجمالي النهائي (شامل الرسوم/الخصم/الضريبة)',
      '',
      '',
      '',
      '',
      '',
      usdToCurrency(pricingSummary.finalQuoteUsd).toFixed(currency === 'YER' ? 0 : 2),
      usdToCurrency(pricingSummary.netProfitUsd).toFixed(currency === 'YER' ? 0 : 2),
    ]);
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subul-pricing-${pricingMeta.refCode || new Date().toISOString().slice(0, 10)}.csv`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleTransferPricingToProfit = () => {
    const rev = Number(usdToCurrency(pricingSummary.taxableUsd).toFixed(currency === 'YER' ? 0 : 2));
    const goods = Number(usdToCurrency(pricingSummary.totalCostUsd).toFixed(currency === 'YER' ? 0 : 2));
    const ship = Number(usdToCurrency(pricingSummary.extraShipUsd).toFixed(currency === 'YER' ? 0 : 2));
    setProfit((prev) => ({
      ...prev,
      currency,
      title: pricingMeta.clientName || pricingMeta.refCode || (isEn ? 'Pricing Sheet' : 'من قسم التسعير'),
      revenue: rev,
      goodsCost: goods,
      shippingCost: ship,
      warehouseQaCost: 0,
      operationsCost: 0,
      commissionsCost: 0,
      discount: 0,
      taxPct: safeNum(pricingMeta.taxPct),
    }));
    onSwitchSection('profit');
    showToast(
      isEn
        ? 'Transferred pricing figures to Net Profit calculator.'
        : 'تم تحويل أرقام التسعير إلى حاسبة صافي الربح.'
    );
  };

  const handleSelectShippingMode = (mode: ShippingDraft['mode']) => {
    const preset = SHIPPING_MODE_PRESETS[mode];
    setShipping((prev) => ({
      ...prev,
      mode,
      baseFeeUsd: preset.baseFeeUsd,
      ratePerKgUsd: preset.ratePerKgUsd,
      ratePerCbmUsd: preset.ratePerCbmUsd,
      clearanceFeeUsd: preset.clearanceFeeUsd,
      insurancePct: preset.insurancePct,
      procFeePct: preset.procFeePct,
    }));
  };

  const handleAddShippingToPricing = () => {
    const label = isEn
      ? `${shippingSummary.modePreset.en} (${shippingSummary.routePreset.en})`
      : `${shippingSummary.modePreset.ar} (${shippingSummary.routePreset.ar})`;
    setPricingMeta((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `ship-${Date.now()}`,
          name: label,
          unit: isEn ? 'Shipment' : 'شحنة',
          qty: 1,
          unitCostUsd: Number(shippingSummary.landedCostUsd.toFixed(2)),
          markupPct: safeNum(shipping.targetMarkupPct),
        },
      ],
    }));
    onSwitchSection('pricing');
    showToast(
      isEn
        ? 'Added shipping & supply line item to Pricing section.'
        : 'تمت إضافة تكلفة الشحن والتوريد كبند في قسم التسعير.'
    );
  };

  const handleTransferShippingToProfit = () => {
    const cRate = rateFor(currency);
    const round = (usd: number) => Number((usd * cRate).toFixed(currency === 'YER' ? 0 : 2));
    setProfit((prev) => ({
      ...prev,
      currency,
      title: isEn
        ? `${shippingSummary.modePreset.en} - ${shippingSummary.routePreset.en}`
        : `${shippingSummary.modePreset.ar} - ${shippingSummary.routePreset.ar}`,
      revenue: round(shippingSummary.suggestedSellUsd),
      goodsCost: round(shippingSummary.goodsUsd),
      shippingCost: round(shippingSummary.freightUsd + shippingSummary.localDeliveryUsd),
      warehouseQaCost: round(shippingSummary.insuranceUsd),
      operationsCost: round(shippingSummary.clearanceUsd),
      commissionsCost: round(shippingSummary.procFeeUsd),
      discount: 0,
      taxPct: 0,
    }));
    onSwitchSection('profit');
    showToast(
      isEn
        ? 'Transferred shipping & supply breakdown to Net Profit calculator.'
        : 'تم تحويل بيانات الشحن والتوريد إلى حاسبة صافي الربح.'
    );
  };

  const pricingSummaryText = useMemo(() => {
    const lines = pricingSummary.rows.map(
      (r, idx) =>
        `${idx + 1}. ${r.name || (isEn ? 'Item' : 'بند')} — ${r.qty} ${r.unit} × ${formatMoney(usdToCurrency(r.unitSellUsd), currency)} = ${formatMoney(usdToCurrency(r.lineSellUsd), currency)}`
    );
    if (isEn) {
      return [
        `${COMPANY_INFO.nameEn} — Pricing Summary`,
        pricingMeta.refCode ? `Ref: ${pricingMeta.refCode}` : null,
        pricingMeta.clientName ? `Client: ${pricingMeta.clientName}` : null,
        `Currency: ${currency}`,
        '------------------',
        ...lines,
        '------------------',
        pricingSummary.extraShipUsd > 0
          ? `Additional Shipping: ${formatMoney(usdToCurrency(pricingSummary.extraShipUsd), currency)}`
          : null,
        pricingSummary.adminFeeUsd > 0
          ? `Procurement / Admin Fee (${pricingMeta.adminFeePct}%): ${formatMoney(usdToCurrency(pricingSummary.adminFeeUsd), currency)}`
          : null,
        pricingSummary.discountUsd > 0
          ? `Discount (${pricingMeta.discountPct}%): -${formatMoney(usdToCurrency(pricingSummary.discountUsd), currency)}`
          : null,
        pricingSummary.taxUsd > 0
          ? `Tax (${pricingMeta.taxPct}%): ${formatMoney(usdToCurrency(pricingSummary.taxUsd), currency)}`
          : null,
        `Final Quote: ${formatMoney(usdToCurrency(pricingSummary.finalQuoteUsd), currency)}`,
      ]
        .filter((l): l is string => l !== null)
        .join('\n');
    }
    return [
      `${COMPANY_INFO.nameAr} — ملخص التسعير الداخلي`,
      pricingMeta.refCode ? `الرقم المرجعي: ${pricingMeta.refCode}` : null,
      pricingMeta.clientName ? `العميل / الجهة: ${pricingMeta.clientName}` : null,
      `العملة: ${currency}`,
      '------------------',
      ...lines,
      '------------------',
      pricingSummary.extraShipUsd > 0
        ? `شحن إضافي: ${formatMoney(usdToCurrency(pricingSummary.extraShipUsd), currency)}`
        : null,
      pricingSummary.adminFeeUsd > 0
        ? `الرسوم الإدارية (${pricingMeta.adminFeePct}%): ${formatMoney(usdToCurrency(pricingSummary.adminFeeUsd), currency)}`
        : null,
      pricingSummary.discountUsd > 0
        ? `الخصم (${pricingMeta.discountPct}%): -${formatMoney(usdToCurrency(pricingSummary.discountUsd), currency)}`
        : null,
      pricingSummary.taxUsd > 0
        ? `الضريبة (${pricingMeta.taxPct}%): ${formatMoney(usdToCurrency(pricingSummary.taxUsd), currency)}`
        : null,
      `الإجمالي النهائي للعميل: ${formatMoney(usdToCurrency(pricingSummary.finalQuoteUsd), currency)}`,
    ]
      .filter((l): l is string => l !== null)
      .join('\n');
  }, [pricingSummary, pricingMeta, currency, activeRate, isEn]);

  const profitSummaryText = useMemo(() => {
    const c = profit.currency;
    if (isEn) {
      return [
        `${COMPANY_INFO.nameEn} — Net Profit Analysis`,
        profit.title ? `Operation: ${profit.title}` : null,
        `Gross Revenue: ${formatMoney(profitSummary.rev, c)}`,
        profitSummary.disc > 0 ? `Client Discount: -${formatMoney(profitSummary.disc, c)}` : null,
        `Net Revenue: ${formatMoney(profitSummary.netRevenue, c)}`,
        `Total Cost & Expenses: ${formatMoney(profitSummary.totalCost, c)}`,
        `Net Profit: ${formatMoney(profitSummary.netProfit, c, true)} (${profitSummary.netMarginPct.toFixed(1)}%)`,
        `ROI / Return on Cost: ${profitSummary.roiPct.toFixed(1)}%`,
      ]
        .filter((l): l is string => l !== null)
        .join('\n');
    }
    return [
      `${COMPANY_INFO.nameAr} — تحليل صافي الربح`,
      profit.title ? `العملية / العقد: ${profit.title}` : null,
      `إجمالي الإيراد / البيع: ${formatMoney(profitSummary.rev, c)}`,
      profitSummary.disc > 0 ? `الخصم للعميل: -${formatMoney(profitSummary.disc, c)}` : null,
      `صافي الإيراد: ${formatMoney(profitSummary.netRevenue, c)}`,
      `إجمالي التكاليف والمصاريف: ${formatMoney(profitSummary.totalCost, c)}`,
      `صافي الربح: ${formatMoney(profitSummary.netProfit, c, true)} (${profitSummary.netMarginPct.toFixed(1)}%)`,
      `العائد على التكلفة (ROI): ${profitSummary.roiPct.toFixed(1)}%`,
    ]
      .filter((l): l is string => l !== null)
      .join('\n');
  }, [profit, profitSummary, isEn]);

  const shippingSummaryText = useMemo(() => {
    if (isEn) {
      return [
        `${COMPANY_INFO.nameEn} — Shipping & Supply Calculation`,
        `Mode: ${shippingSummary.modePreset.en}`,
        `Route: ${shippingSummary.routePreset.en}`,
        `Chargeable Weight: ${shippingSummary.chargeableWeightKg.toFixed(1)} kg | Volume: ${shippingSummary.totalCbm.toFixed(3)} CBM`,
        `Goods Value: ${formatMoney(usdToCurrency(shippingSummary.goodsUsd), currency)}`,
        `Freight Estimate: ${formatMoney(usdToCurrency(shippingSummary.freightUsd), currency)}`,
        `Clearance & Local Delivery: ${formatMoney(usdToCurrency(shippingSummary.clearanceUsd + shippingSummary.localDeliveryUsd), currency)}`,
        `Insurance & Admin Fee: ${formatMoney(usdToCurrency(shippingSummary.insuranceUsd + shippingSummary.procFeeUsd), currency)}`,
        `Total Landed Cost: ${formatMoney(usdToCurrency(shippingSummary.landedCostUsd), currency)}`,
        `Suggested Client Price: ${formatMoney(usdToCurrency(shippingSummary.suggestedSellUsd), currency)}`,
        `Expected Profit: ${formatMoney(usdToCurrency(shippingSummary.profitUsd), currency)} (${shippingSummary.marginPct.toFixed(1)}%)`,
        `Estimated ETA: ${shippingSummary.modePreset.etaEn} (${shippingSummary.routePreset.extraEn})`,
      ].join('\n');
    }
    return [
      `${COMPANY_INFO.nameAr} — حساب الشحن والتوريد`,
      `نوع العملية: ${shippingSummary.modePreset.ar}`,
      `المسار: ${shippingSummary.routePreset.ar}`,
      `الوزن القابل للشحن: ${shippingSummary.chargeableWeightKg.toFixed(1)} كجم | الحجم: ${shippingSummary.totalCbm.toFixed(3)} م³`,
      `قيمة البضاعة: ${formatMoney(usdToCurrency(shippingSummary.goodsUsd), currency)}`,
      `تكلفة الشحن التقديرية: ${formatMoney(usdToCurrency(shippingSummary.freightUsd), currency)}`,
      `التخليص والتوصيل الداخلي: ${formatMoney(usdToCurrency(shippingSummary.clearanceUsd + shippingSummary.localDeliveryUsd), currency)}`,
      `التأمين والرسوم الإدارية: ${formatMoney(usdToCurrency(shippingSummary.insuranceUsd + shippingSummary.procFeeUsd), currency)}`,
      `إجمالي التكلفة الواصلة: ${formatMoney(usdToCurrency(shippingSummary.landedCostUsd), currency)}`,
      `سعر البيع المقترح للعميل: ${formatMoney(usdToCurrency(shippingSummary.suggestedSellUsd), currency)}`,
      `صافي الربح المتوقع: ${formatMoney(usdToCurrency(shippingSummary.profitUsd), currency)} (${shippingSummary.marginPct.toFixed(1)}%)`,
      `المدة التقديرية للتسليم: ${shippingSummary.modePreset.etaAr} (${shippingSummary.routePreset.extraAr})`,
    ].join('\n');
  }, [shippingSummary, currency, activeRate, isEn]);

  const inputCls =
    'w-full h-10 px-3 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 tabular-nums focus:outline-none focus:border-[#C2410C] dark:focus:border-[#FB923C]';

  return (
    <div className="space-y-6">
      {/* Global Finance Toolbar: Section Switch + Currency & Exchange Rates */}
      <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pricing', ar: 'قسم التسعير', en: 'Pricing Desk', icon: Calculator },
              { id: 'profit', ar: 'حساب صافي الربح', en: 'Net Profit', icon: TrendingUp },
              { id: 'shipping', ar: 'حساب الشحن والتوريد', en: 'Shipping & Supply', icon: Ship },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSwitchSection(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#C2410C] text-white'
                    : 'bg-slate-100 dark:bg-[#07131F] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-[#C2410C]/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isEn ? tab.en : tab.ar}</span>
              </button>
            );
          })}
        </div>

        {/* Currency & Exchange Rates */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-[#07131F]">
            {(['USD', 'SAR', 'YER'] as CurrencyCode[]).map((code) => {
              const selected = currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleChangeCurrency(code)}
                  className={`px-2.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0B1B2B] dark:bg-[#C2410C] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="font-medium whitespace-nowrap">
              {isEn ? '1 USD =' : '1 دولار ='}
            </span>
            <label className="inline-flex items-center gap-1">
              <input
                type="number"
                min={0.1}
                step="0.01"
                value={rates.SAR}
                onChange={(e) => setRates((r) => ({ ...r, SAR: safeNum(e.target.value) }))}
                aria-label="SAR rate"
                className="w-16 h-8 px-2 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded text-xs tabular-nums text-center focus:outline-none focus:border-[#C2410C]"
              />
              <span>SAR</span>
            </label>
            <label className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                step="1"
                value={rates.YER}
                onChange={(e) => setRates((r) => ({ ...r, YER: safeNum(e.target.value) }))}
                aria-label="YER rate"
                className="w-20 h-8 px-2 bg-white dark:bg-[#07131F] border border-slate-300 dark:border-slate-700 rounded text-xs tabular-nums text-center focus:outline-none focus:border-[#C2410C]"
              />
              <span>YER</span>
            </label>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-semibold text-[#14532D] dark:text-[#86EFAC] bg-[#F0FDF4] dark:bg-[#102A1B] border border-[#BBF7D0] dark:border-[#1E5E3A] rounded-md flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. PRICING SECTION (قسم التسعير)                                  */}
      {/* ================================================================= */}
      {activeSection === 'pricing' && (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isEn ? 'Total Base Cost' : 'إجمالي التكلفة الأساسية'}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-[#0B1B2B] dark:text-white mt-2 tabular-nums">
                {formatMoney(usdToCurrency(pricingSummary.baseCostWithShipUsd), currency)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isEn ? 'Admin / Procurement Fee' : 'الرسوم الإدارية'}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-[#C2410C] dark:text-[#FB923C] mt-2 tabular-nums">
                {formatMoney(usdToCurrency(pricingSummary.adminFeeUsd), currency)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isEn ? 'Estimated Profit' : 'الربح المتوقع'}
              </p>
              <p
                className={`text-xl sm:text-2xl font-bold mt-2 tabular-nums ${
                  pricingSummary.netProfitUsd >= 0
                    ? 'text-[#15803D] dark:text-[#86EFAC]'
                    : 'text-[#B83220] dark:text-[#FCA5A5]'
                }`}
              >
                {formatMoney(usdToCurrency(pricingSummary.netProfitUsd), currency, true)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {isEn ? 'Margin:' : 'الهامش:'} {pricingSummary.marginPct.toFixed(1)}%
              </p>
            </div>
            <div className="bg-[#0B1B2B] dark:bg-[#13293F] border border-[#C2410C]/40 rounded-lg p-5 text-white">
              <p className="text-xs font-medium text-slate-300">
                {isEn ? 'Final Client Quote' : 'السعر النهائي للعميل'}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-[#FB923C] mt-2 tabular-nums">
                {formatMoney(usdToCurrency(pricingSummary.finalQuoteUsd), currency)}
              </p>
              <p className="text-[11px] text-slate-300 mt-1 tabular-nums">
                {currency !== 'USD'
                  ? `≈ ${formatMoney(pricingSummary.finalQuoteUsd, 'USD')}`
                  : `≈ ${formatMoney(pricingSummary.finalQuoteUsd * rateFor('SAR'), 'SAR')}`}
              </p>
            </div>
          </div>

          {/* Client / RFQ Linkage */}
          <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <label className="md:col-span-4 block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Client / Project Name' : 'اسم العميل / المشروع'}
              </span>
              <input
                type="text"
                value={pricingMeta.clientName}
                onChange={(e) => setPricingMeta((p) => ({ ...p, clientName: e.target.value }))}
                placeholder={isEn ? 'Optional client label' : 'مثال: مؤسسة حضرموت للتنمية'}
                className={inputCls}
              />
            </label>
            <label className="md:col-span-3 block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Ref Code' : 'الرقم المرجعي'}
              </span>
              <input
                type="text"
                dir="ltr"
                value={pricingMeta.refCode}
                onChange={(e) => setPricingMeta((p) => ({ ...p, refCode: e.target.value }))}
                placeholder="INV-SBL-XXXX"
                className={inputCls}
              />
            </label>
            <label className="md:col-span-5 block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Load from existing RFQ (Optional)' : 'استيراد بنود من طلب عرض سعر حالي (اختياري)'}
              </span>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handlePrefillRfq(e.target.value);
                  e.target.value = '';
                }}
                className={inputCls}
              >
                <option value="">
                  {isEn ? 'Select an RFQ request...' : 'اختر طلباً لتحميله في جدول التسعير...'}
                </option>
                {rfqOptions.map((rfq) => (
                  <option key={rfq.id} value={rfq.id}>
                    {rfq.refCode} — {rfq.clientName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Itemized Pricing Table */}
          <div className="bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                  {isEn ? 'Itemized Pricing Table (BOQ)' : 'جدول بنود التسعير (BOQ)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? `All amounts are currently displayed in ${currency} and auto-saved locally.`
                    : `تُعرض المبالغ حالياً بعملة ${currency} وتُحفظ تلقائياً في المتصفح.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Add Line Item' : 'إضافة بند'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPricingMeta({
                      clientName: '',
                      refCode: '',
                      discountPct: 0,
                      adminFeePct: 5,
                      taxPct: 0,
                      extraShippingUsd: 0,
                      items: DEFAULT_PRICING_ITEMS,
                    })
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Reset' : 'إعادة تعيين'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-3 px-4 min-w-[220px]">{isEn ? 'Item / Service' : 'البند / الخدمة'}</th>
                    <th className="py-3 px-3 min-w-[90px]">{isEn ? 'Unit' : 'الوحدة'}</th>
                    <th className="py-3 px-3 min-w-[85px]">{isEn ? 'Qty' : 'الكمية'}</th>
                    <th className="py-3 px-3 min-w-[125px]">
                      {isEn ? `Unit Cost (${currency})` : `تكلفة الوحدة (${currency})`}
                    </th>
                    <th className="py-3 px-3 min-w-[95px]">{isEn ? 'Markup %' : 'الربح %'}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{isEn ? 'Unit Price' : 'سعر الوحدة'}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{isEn ? 'Line Total' : 'إجمالي البيع'}</th>
                    <th className="py-3 px-3 whitespace-nowrap">{isEn ? 'Profit' : 'الربح'}</th>
                    <th className="py-3 px-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pricingSummary.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => handleUpdateItem(row.id, { name: e.target.value })}
                          placeholder={isEn ? 'Item description...' : 'وصف البند أو الخدمة...'}
                          className="w-full h-9 px-2.5 bg-white dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded text-xs sm:text-sm focus:outline-none focus:border-[#C2410C]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={row.unit}
                          onChange={(e) => handleUpdateItem(row.id, { unit: e.target.value })}
                          className="w-full h-9 px-2 bg-white dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded text-xs focus:outline-none focus:border-[#C2410C]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={row.qty}
                          onChange={(e) => handleUpdateItem(row.id, { qty: safeNum(e.target.value) })}
                          className="w-full h-9 px-2 bg-white dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded text-xs tabular-nums focus:outline-none focus:border-[#C2410C]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={Number(usdToCurrency(row.unitCostUsd).toFixed(currency === 'YER' ? 0 : 2))}
                          onChange={(e) =>
                            handleUpdateItem(row.id, {
                              unitCostUsd: currencyToUsd(safeNum(e.target.value)),
                            })
                          }
                          className="w-full h-9 px-2 bg-white dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded text-xs tabular-nums focus:outline-none focus:border-[#C2410C]"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={row.markupPct}
                          onChange={(e) =>
                            handleUpdateItem(row.id, { markupPct: safeNum(e.target.value) })
                          }
                          className="w-full h-9 px-2 bg-white dark:bg-[#07131F] border border-slate-200 dark:border-slate-700 rounded text-xs tabular-nums focus:outline-none focus:border-[#C2410C]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatMoney(usdToCurrency(row.unitSellUsd), currency)}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-bold text-[#0B1B2B] dark:text-white tabular-nums whitespace-nowrap">
                        {formatMoney(usdToCurrency(row.lineSellUsd), currency)}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] tabular-nums whitespace-nowrap">
                        {formatMoney(usdToCurrency(row.lineProfitUsd), currency, true)}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(row.id)}
                          aria-label={isEn ? 'Remove item' : 'حذف البند'}
                          className="p-1.5 text-slate-400 hover:text-[#B83220] dark:hover:text-[#FCA5A5] rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {pricingSummary.rows.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'No items yet. Click "Add Line Item" to start.' : 'لا توجد بنود حالياً. اضغط «إضافة بند» للبدء.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Adjustments & Actions Footer */}
            <div className="p-5 bg-slate-50/70 dark:bg-[#07131F] border-t border-slate-200 dark:border-slate-800 space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? `Additional Shipping (${currency})` : `شحن إضافي (${currency})`}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={Number(
                      usdToCurrency(pricingMeta.extraShippingUsd).toFixed(currency === 'YER' ? 0 : 2)
                    )}
                    onChange={(e) =>
                      setPricingMeta((p) => ({
                        ...p,
                        extraShippingUsd: currencyToUsd(safeNum(e.target.value)),
                      }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Admin / Procurement Fee %' : 'رسوم إدارية / مشتريات %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={pricingMeta.adminFeePct}
                    onChange={(e) =>
                      setPricingMeta((p) => ({ ...p, adminFeePct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Client Discount %' : 'خصم للعميل %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={pricingMeta.discountPct}
                    onChange={(e) =>
                      setPricingMeta((p) => ({ ...p, discountPct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Tax / VAT %' : 'الضريبة %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={pricingMeta.taxPct}
                    onChange={(e) =>
                      setPricingMeta((p) => ({ ...p, taxPct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => copyText('pricing', pricingSummaryText)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#0B1B2B] dark:text-white bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 hover:border-[#C2410C] rounded-md transition-colors cursor-pointer"
                  >
                    {copiedKey === 'pricing' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                        <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isEn ? 'Copy Summary' : 'نسخ ملخص التسعير'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handlePricingExportCsv}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#0B1B2B] dark:text-white bg-white dark:bg-[#0D1E30] border border-slate-300 dark:border-slate-700 hover:border-[#C2410C] rounded-md transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Export CSV' : 'تصدير CSV'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={issuingInvoice}
                    onClick={() => {
                      const totalAmt = Number(
                        usdToCurrency(pricingSummary.finalQuoteUsd).toFixed(
                          currency === 'YER' ? 0 : 2
                        )
                      );
                      const profitAmt = Number(
                        usdToCurrency(pricingSummary.netProfitUsd).toFixed(
                          currency === 'YER' ? 0 : 2
                        )
                      );
                      const titles = pricingSummary.rows
                        .map((r) => toEnglishDigits(r.name.trim()))
                        .filter(Boolean)
                        .slice(0, 10);
                      void onIssueInvoice({
                        sourceType: 'pricing',
                        refCode: toEnglishDigits(pricingMeta.refCode.trim()).toUpperCase(),
                        clientName:
                          toEnglishDigits(pricingMeta.clientName.trim()) ||
                          (isEn ? 'Valued Client' : 'عميل شركة سُبُل'),
                        contact: '',
                        location: isEn
                          ? 'Al Mukalla, Hadhramaut, Yemen'
                          : 'اليمن - حضرموت - المكلا',
                        currency,
                        budget: formatMoney(totalAmt, currency),
                        totalAmount: totalAmt,
                        netProfitAmount: profitAmt,
                        details: toEnglishDigits(pricingSummaryText).slice(0, 3000),
                        serviceTitles: titles.length > 0 ? titles : [isEn ? 'Pricing Quotation' : 'عرض تسعير مالي وتوريد'],
                        adminNote: isEn
                          ? `Expected Profit: ${formatMoney(profitAmt, currency, true)} (${pricingSummary.marginPct.toFixed(1)}%)`
                          : `الربح المتوقع: ${formatMoney(profitAmt, currency, true)} (${pricingSummary.marginPct.toFixed(1)}%)`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {issuingInvoice
                        ? isEn
                          ? 'Issuing...'
                          : 'جارٍ الإصدار...'
                        : isEn
                          ? 'Issue & Save Invoice'
                          : 'إصدار وحفظ فاتورة'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTransferPricingToProfit}
                    className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#0B1B2B] dark:bg-slate-700 hover:bg-[#13293F] dark:hover:bg-slate-600 rounded-md transition-colors cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Send to Net Profit' : 'تحويل لحاسبة صافي الربح'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. NET PROFIT CALCULATOR (قسم حساب صافي الربح)                    */}
      {/* ================================================================= */}
      {activeSection === 'profit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Inputs Panel */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-[#0B1B2B] dark:text-white">
                  {isEn ? 'Net Profit Calculator' : 'حاسبة صافي الربح'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? `Calculate exact net profit, margin, ROI, and partner shares (${profit.currency}).`
                    : `احسب صافي الربح الفعلي وهامش الربح والعائد على التكلفة بعملة ${profit.currency}.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfit(DEFAULT_PROFIT);
                  setCurrency(DEFAULT_PROFIT.currency);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Reset' : 'إعادة تعيين'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="sm:col-span-2 block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Contract / Operation Title (Optional)' : 'اسم العملية / العقد (اختياري)'}
                </span>
                <input
                  type="text"
                  value={profit.title}
                  onChange={(e) => setProfit((p) => ({ ...p, title: e.target.value }))}
                  placeholder={isEn ? 'e.g. Q1 Supply Contract' : 'مثال: عقد توريد وتجهيز الربع الأول'}
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#0B1B2B] dark:text-white">
                  {isEn ? `Contract Revenue (${profit.currency})` : `إجمالي قيمة البيع / العقد (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.revenue}
                  onChange={(e) => setProfit((p) => ({ ...p, revenue: safeNum(e.target.value) }))}
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Client Discount (${profit.currency})` : `خصم للعميل (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.discount}
                  onChange={(e) => setProfit((p) => ({ ...p, discount: safeNum(e.target.value) }))}
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Goods / Procurement Cost (${profit.currency})` : `تكلفة البضاعة / المشتريات (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.goodsCost}
                  onChange={(e) => setProfit((p) => ({ ...p, goodsCost: safeNum(e.target.value) }))}
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Freight & Transport (${profit.currency})` : `تكلفة الشحن والنقل والتخليص (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.shippingCost}
                  onChange={(e) => setProfit((p) => ({ ...p, shippingCost: safeNum(e.target.value) }))}
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Warehousing & QA (${profit.currency})` : `التخزين والفحص والتغليف QA (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.warehouseQaCost}
                  onChange={(e) =>
                    setProfit((p) => ({ ...p, warehouseQaCost: safeNum(e.target.value) }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Operational & Field Expenses (${profit.currency})` : `مصاريف تشغيلية وميدانية (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.operationsCost}
                  onChange={(e) =>
                    setProfit((p) => ({ ...p, operationsCost: safeNum(e.target.value) }))
                  }
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Commissions & Bank Fees (${profit.currency})` : `عمولات ورسوم بنكية (${profit.currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={profit.commissionsCost}
                  onChange={(e) =>
                    setProfit((p) => ({ ...p, commissionsCost: safeNum(e.target.value) }))
                  }
                  className={inputCls}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Contingency %' : 'احتياطي %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={profit.contingencyPct}
                    onChange={(e) =>
                      setProfit((p) => ({ ...p, contingencyPct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Tax / Deduct %' : 'ضرائب / رسوم %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={profit.taxPct}
                    onChange={(e) => setProfit((p) => ({ ...p, taxPct: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
              </div>
            </div>

            {/* Profit Split Toggle */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={profit.enableSplit}
                  onChange={(e) => setProfit((p) => ({ ...p, enableSplit: e.target.checked }))}
                  className="w-4 h-4 accent-[#C2410C] rounded"
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Calculate Profit Distribution / Partner Shares' : 'حساب توزيع صافي الربح (الشركة / الإشراف / الشركاء)'}
                </span>
              </label>

              {profit.enableSplit && (
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {isEn ? 'Company %' : 'احتياطي الشركة %'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={profit.reservePct}
                      onChange={(e) =>
                        setProfit((p) => ({ ...p, reservePct: safeNum(e.target.value) }))
                      }
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {isEn ? 'Ops / Supervisor %' : 'الإشراف والعمليات %'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={profit.supervisorPct}
                      onChange={(e) =>
                        setProfit((p) => ({ ...p, supervisorPct: safeNum(e.target.value) }))
                      }
                      className={inputCls}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {isEn ? 'Partner %' : 'حصة الشريك %'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={profit.partnerPct}
                      onChange={(e) =>
                        setProfit((p) => ({ ...p, partnerPct: safeNum(e.target.value) }))
                      }
                      className={inputCls}
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Results Summary Card */}
          <div className="lg:col-span-5 bg-[#0B1B2B] dark:bg-[#0D1E30] border border-transparent dark:border-slate-800 text-white rounded-lg p-6 space-y-5">
            <div className="pb-4 border-b border-white/15">
              <p className="text-xs font-medium text-slate-300">
                {isEn ? 'Net Profit Result' : 'صافي الربح النهائي'}
              </p>
              <p
                className={`text-3xl sm:text-4xl font-bold mt-2 tabular-nums ${
                  profitSummary.netProfit >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                }`}
              >
                {formatMoney(profitSummary.netProfit, profit.currency, true)}
              </p>
              <p className="text-xs text-slate-300 mt-1.5 tabular-nums">
                {profitSummary.netProfit >= 0
                  ? isEn
                    ? `Profitable · Net Margin ${profitSummary.netMarginPct.toFixed(1)}% · ROI ${profitSummary.roiPct.toFixed(1)}%`
                    : `ربح صافي · الهامش ${profitSummary.netMarginPct.toFixed(1)}% · العائد على التكلفة ${profitSummary.roiPct.toFixed(1)}%`
                  : isEn
                    ? `Loss warning · Margin ${profitSummary.netMarginPct.toFixed(1)}%`
                    : `تنبيه خسارة · الهامش ${profitSummary.netMarginPct.toFixed(1)}%`}
              </p>
            </div>

            {/* Stacked Visual Breakdown */}
            <div className="space-y-2">
              <div className="w-full h-3 rounded-full overflow-hidden bg-white/10 flex">
                <div
                  className="bg-slate-400 h-full transition-all"
                  style={{ width: `${profitSummary.goodsPct}%` }}
                />
                <div
                  className="bg-[#FB923C] h-full transition-all"
                  style={{ width: `${profitSummary.logisticsPct}%` }}
                />
                <div
                  className="bg-[#22C55E] h-full transition-all"
                  style={{ width: `${profitSummary.profitBarPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
                  {isEn ? 'Goods' : 'البضاعة'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FB923C]" />
                  {isEn ? 'Expenses & Fees' : 'الشحن والمصاريف'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
                  {isEn ? 'Net Profit' : 'صافي الربح'}
                </span>
              </div>
            </div>

            {/* P&L Line Breakdown */}
            <dl className="space-y-2.5 text-xs border-t border-white/15 pt-4">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Net Revenue (after discount)' : 'صافي الإيراد (بعد الخصم)'}</dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(profitSummary.netRevenue, profit.currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Gross Profit (Rev - Goods)' : 'إجمالي الربح (البيع - البضاعة)'}</dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(profitSummary.grossProfit, profit.currency, true)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Freight, QA, Ops & Fees' : 'الشحن والتخزين والتشغيل والعمولات'}</dt>
                <dd className="font-semibold text-[#FB923C] tabular-nums">
                  -{formatMoney(profitSummary.ship + profitSummary.wh + profitSummary.ops + profitSummary.comm, profit.currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Contingency & Tax' : 'الاحتياطي والضرائب'}</dt>
                <dd className="font-semibold text-[#FB923C] tabular-nums">
                  -{formatMoney(profitSummary.contingency + profitSummary.tax, profit.currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-white/10">
                <dt className="text-slate-200 font-semibold">{isEn ? 'Break-even Price' : 'نقطة التعادل (أقل سعر بيع)'}</dt>
                <dd className="font-bold tabular-nums">
                  {formatMoney(profitSummary.breakEven, profit.currency)}
                </dd>
              </div>
            </dl>

            {profit.enableSplit && profitSummary.netProfit > 0 && (
              <div className="bg-[#07131F] border border-white/10 rounded-md p-4 space-y-2 text-xs">
                <p className="font-bold text-[#E5C890]">
                  {isEn ? 'Net Profit Distribution' : 'توزيع صافي الربح'}
                  {Math.abs(profitSummary.splitTotal - 100) > 0.1 && (
                    <span className="text-[#FB923C] font-normal mx-1.5">
                      ({isEn ? `normalized from ${profitSummary.splitTotal}%` : `تمت النسبة من ${profitSummary.splitTotal}%`})
                    </span>
                  )}
                </p>
                <div className="flex justify-between">
                  <span className="text-slate-300">{isEn ? 'Company Reserve' : 'احتياطي الشركة'}</span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(profitSummary.reserveAmount, profit.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">{isEn ? 'Ops / Supervisor' : 'الإشراف والعمليات'}</span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(profitSummary.supervisorAmount, profit.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">{isEn ? 'Partner Share' : 'حصة الشريك'}</span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(profitSummary.partnerAmount, profit.currency)}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <textarea
                rows={2}
                maxLength={1000}
                value={profitNotes}
                onChange={(e) => setProfitNotes(e.target.value)}
                placeholder={isEn ? 'Internal notes for saving (optional)...' : 'ملاحظات داخلية للعملية قبل الحفظ (اختياري)...'}
                className="w-full px-3 py-2 bg-[#07131F] border border-white/15 rounded-md text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#FB923C]"
              />

              <button
                type="button"
                disabled={savingProfit}
                onClick={async () => {
                  const ok = await onSaveProfitRecord(
                    {
                      title:
                        toEnglishDigits(profit.title.trim()) ||
                        (isEn
                          ? `Profit Calc ${new Date().toISOString().slice(0, 10)}`
                          : `عملية ربح ${new Date().toISOString().slice(0, 10)}`),
                      currency: profit.currency,
                      revenue: safeNum(profit.revenue),
                      discount: safeNum(profit.discount),
                      goodsCost: safeNum(profit.goodsCost),
                      shippingCost: safeNum(profit.shippingCost),
                      warehouseQaCost: safeNum(profit.warehouseQaCost),
                      operationsCost: safeNum(profit.operationsCost),
                      commissionsCost: safeNum(profit.commissionsCost),
                      taxPct: Math.min(100, safeNum(profit.taxPct)),
                      contingencyPct: Math.min(100, safeNum(profit.contingencyPct)),
                      netRevenue: Number(profitSummary.netRevenue.toFixed(2)),
                      totalCost: Number(profitSummary.totalCost.toFixed(2)),
                      grossProfit: Number(profitSummary.grossProfit.toFixed(2)),
                      netProfit: Number(profitSummary.netProfit.toFixed(2)),
                      netMarginPct: Number(profitSummary.netMarginPct.toFixed(2)),
                      roiPct: Number(profitSummary.roiPct.toFixed(2)),
                      breakEven: Number(profitSummary.breakEven.toFixed(2)),
                      enableSplit: profit.enableSplit,
                      reservePct: Math.min(100, safeNum(profit.reservePct)),
                      supervisorPct: Math.min(100, safeNum(profit.supervisorPct)),
                      partnerPct: Math.min(100, safeNum(profit.partnerPct)),
                      notes: toEnglishDigits(profitNotes.trim()).slice(0, 1000),
                    },
                    editingProfitId
                  );
                  if (ok) {
                    setEditingProfitId(null);
                  }
                }}
                className="w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>
                  {savingProfit
                    ? isEn
                      ? 'Saving...'
                      : 'جارٍ الحفظ...'
                    : editingProfitId
                      ? isEn
                        ? 'Update Saved Calculation'
                        : 'تحديث العملية والنتائج المحفوظة'
                      : isEn
                        ? 'Save Operation & Results'
                        : 'حفظ العملية والنتائج'}
                </span>
              </button>

              {editingProfitId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfitId(null);
                    setProfitNotes('');
                  }}
                  className="w-full h-8 text-[11px] font-medium text-slate-300 hover:text-white border border-white/15 rounded-md cursor-pointer"
                >
                  {isEn ? 'Cancel Editing (Save as New)' : 'إلغاء التعديل (للحفظ كعملية جديدة)'}
                </button>
              )}

              <button
                type="button"
                disabled={issuingInvoice}
                onClick={() => {
                  const netRev = Number(
                    profitSummary.netRevenue.toFixed(profit.currency === 'YER' ? 0 : 2)
                  );
                  const netProf = Number(
                    profitSummary.netProfit.toFixed(profit.currency === 'YER' ? 0 : 2)
                  );
                  void onIssueInvoice({
                    sourceType: 'profit',
                    clientName:
                      toEnglishDigits(profit.title.trim()) ||
                      (isEn ? 'Valued Client' : 'عميل شركة سُبُل'),
                    contact: '',
                    location: isEn
                      ? 'Al Mukalla, Hadhramaut, Yemen'
                      : 'اليمن - حضرموت - المكلا',
                    currency: profit.currency,
                    budget: formatMoney(netRev, profit.currency),
                    totalAmount: netRev,
                    netProfitAmount: netProf,
                    details: toEnglishDigits(profitSummaryText).slice(0, 3000),
                    serviceTitles: [
                      toEnglishDigits(profit.title.trim()) ||
                        (isEn ? 'Logistics & Supply Contract' : 'عقد توريد وخدمات لوجستية'),
                    ],
                    adminNote: isEn
                      ? `Net Profit: ${formatMoney(netProf, profit.currency, true)} | Margin: ${profitSummary.netMarginPct.toFixed(1)}%`
                      : `صافي الربح: ${formatMoney(netProf, profit.currency, true)} | الهامش: ${profitSummary.netMarginPct.toFixed(1)}%`,
                  });
                }}
                className="w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>
                  {issuingInvoice
                    ? isEn
                      ? 'Issuing...'
                      : 'جارٍ إصدار الفاتورة...'
                    : isEn
                      ? 'Issue & Save Official Invoice'
                      : 'إصدار وحفظ فاتورة رسمية'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => copyText('profit', profitSummaryText)}
                className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
              >
                {copiedKey === 'profit' ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{isEn ? 'Summary Copied' : 'تم نسخ التحليل المالي'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>{isEn ? 'Copy Profit Analysis' : 'نسخ تحليل صافي الربح'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Saved Net Profit Operations Table (Full CRUD) */}
          <div className="lg:col-span-12 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0B1B2B] dark:text-white">
                  {isEn ? 'Saved Net Profit Operations' : 'العمليات والنتائج المحفوظة (صافي الربح)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {savedProfitRecords.length}{' '}
                  {isEn ? 'saved records in database' : 'عملية محفوظة في قاعدة البيانات'}
                </p>
              </div>
            </div>

            {savedProfitRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'No saved calculations yet. Click "Save Operation & Results" above to keep your results.'
                  : 'لا توجد عمليات محفوظة بعد. استخدم زر «حفظ العملية والنتائج» أعلاه للاحتفاظ بالبيانات والنتائج.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className={`w-full text-sm ${isEn ? 'text-left' : 'text-right'}`}>
                  <thead className="bg-slate-50 dark:bg-[#0B1B2B] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Operation' : 'العملية / العقد'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Net Revenue' : 'صافي الإيراد'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Total Cost' : 'إجمالي التكلفة'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Net Profit' : 'صافي الربح'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Margin' : 'الهامش'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Date' : 'التاريخ'}</th>
                      <th className="py-3 px-4 whitespace-nowrap">{isEn ? 'Actions' : 'إجراءات'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {savedProfitRecords.map((rec) => {
                      const isEditing = editingProfitId === rec.id;
                      const dateStr = rec.updatedAt?.toDate
                        ? rec.updatedAt.toDate().toISOString().slice(0, 10)
                        : rec.createdAt?.toDate
                          ? rec.createdAt.toDate().toISOString().slice(0, 10)
                          : '—';
                      return (
                        <tr
                          key={rec.id}
                          className={
                            isEditing
                              ? 'bg-[#FFF7ED] dark:bg-[#271509]'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }
                        >
                          <td className="py-3 px-4 font-semibold text-[#0B1B2B] dark:text-white">
                            <div>{rec.title}</div>
                            {rec.notes && (
                              <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                                {rec.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                            {formatMoney(rec.netRevenue, rec.currency)}
                          </td>
                          <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                            {formatMoney(rec.totalCost, rec.currency)}
                          </td>
                          <td
                            className={`py-3 px-4 font-bold tabular-nums whitespace-nowrap ${
                              rec.netProfit >= 0
                                ? 'text-[#15803D] dark:text-[#86EFAC]'
                                : 'text-[#B83220] dark:text-[#FCA5A5]'
                            }`}
                          >
                            {formatMoney(rec.netProfit, rec.currency, true)}
                          </td>
                          <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {rec.netMarginPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 tabular-nums whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                            {dateStr}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProfitId(rec.id);
                                  setCurrency(rec.currency);
                                  setProfitNotes(rec.notes);
                                  setProfit({
                                    currency: rec.currency,
                                    title: rec.title,
                                    revenue: rec.revenue,
                                    goodsCost: rec.goodsCost,
                                    shippingCost: rec.shippingCost,
                                    warehouseQaCost: rec.warehouseQaCost,
                                    operationsCost: rec.operationsCost,
                                    commissionsCost: rec.commissionsCost,
                                    discount: rec.discount,
                                    taxPct: rec.taxPct,
                                    contingencyPct: rec.contingencyPct,
                                    enableSplit: rec.enableSplit,
                                    reservePct: rec.reservePct,
                                    supervisorPct: rec.supervisorPct,
                                    partnerPct: rec.partnerPct,
                                  });
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0B1B2B] dark:text-white border border-slate-300 dark:border-slate-700 hover:border-[#C2410C] rounded cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" aria-hidden="true" />
                                <span>{isEn ? 'Edit' : 'تعديل'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onIssueInvoice({
                                    sourceType: 'profit',
                                    clientName: rec.title,
                                    contact: '',
                                    location: isEn
                                      ? 'Al Mukalla, Hadhramaut, Yemen'
                                      : 'اليمن - حضرموت - المكلا',
                                    currency: rec.currency,
                                    budget: formatMoney(rec.netRevenue, rec.currency),
                                    totalAmount: rec.netRevenue,
                                    netProfitAmount: rec.netProfit,
                                    details:
                                      rec.notes ||
                                      `${isEn ? 'Operation' : 'عملية'}: ${rec.title} | ${isEn ? 'Net Revenue' : 'صافي الإيراد'}: ${formatMoney(rec.netRevenue, rec.currency)} | ${isEn ? 'Total Cost' : 'التكلفة'}: ${formatMoney(rec.totalCost, rec.currency)}`,
                                    serviceTitles: [rec.title],
                                    adminNote: `${isEn ? 'Net Profit' : 'صافي الربح'}: ${formatMoney(rec.netProfit, rec.currency, true)} (${rec.netMarginPct.toFixed(1)}%)`,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] border border-[#C2410C]/30 dark:border-[#FB923C]/40 hover:bg-[#FFF7ED] dark:hover:bg-[#271509] rounded cursor-pointer"
                              >
                                <FileText className="w-3 h-3" aria-hidden="true" />
                                <span>{isEn ? 'Invoice' : 'فاتورة'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDeleteProfitRecord(rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#B83220] dark:text-[#FCA5A5] border border-[#EBC0B8] dark:border-[#7F1D1D] hover:bg-[#FDF3F1] dark:hover:bg-[#2F1513] rounded cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>{isEn ? 'Delete' : 'حذف'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. SHIPPING & SUPPLY CALCULATOR (حساب الشحن والتوريد)             */}
      {/* ================================================================= */}
      {activeSection === 'shipping' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Inputs Panel */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D1E30] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-[#0B1B2B] dark:text-white">
                  {isEn ? 'Shipping & Supply Cost Calculator' : 'حاسبة الشحن والتوريد (للمشرف)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Calculate landed cost using actual vs volumetric weight, CBM, clearance, and procurement fees.'
                    : 'احسب التكلفة الواصلة بناءً على الوزن الفعلي والحجمي، التخليص، التأمين، والرسوم الإدارية.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShipping(DEFAULT_SHIPPING)}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Reset' : 'إعادة تعيين'}</span>
              </button>
            </div>

            {/* Mode Buttons */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Operation Mode' : 'نوع العملية'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(['sea', 'land', 'air', 'procurement'] as const).map((mode) => {
                  const preset = SHIPPING_MODE_PRESETS[mode];
                  const active = shipping.mode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleSelectShippingMode(mode)}
                      className={`px-3.5 py-2.5 text-xs font-semibold rounded-md border transition-colors text-start cursor-pointer ${
                        active
                          ? 'bg-[#FFF7ED] dark:bg-[#271509] border-[#C2410C] dark:border-[#FB923C] text-[#9A3412] dark:text-[#FB923C]'
                          : 'bg-white dark:bg-[#07131F] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#C2410C]/50'
                      }`}
                    >
                      {isEn ? preset.en : preset.ar}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Route & Goods */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Shipping Route' : 'المسار / النطاق الجغرافي'}
                </span>
                <select
                  value={shipping.route}
                  onChange={(e) =>
                    setShipping((s) => ({ ...s, route: e.target.value as ShippingDraft['route'] }))
                  }
                  className={inputCls}
                >
                  {(['mukalla', 'seiyun', 'aden', 'intl'] as const).map((rt) => (
                    <option key={rt} value={rt}>
                      {isEn ? ROUTE_PRESETS[rt].en : ROUTE_PRESETS[rt].ar}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? `Goods Value (${currency})` : `قيمة البضاعة الموردة (${currency})`}
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={Number(
                    usdToCurrency(shipping.goodsValueUsd).toFixed(currency === 'YER' ? 0 : 2)
                  )}
                  onChange={(e) =>
                    setShipping((s) => ({ ...s, goodsValueUsd: currencyToUsd(safeNum(e.target.value)) }))
                  }
                  className={inputCls}
                />
              </label>
            </div>

            {/* Weight & Dimensions */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold text-[#0B1B2B] dark:text-white">
                {isEn ? 'Weight & Carton Dimensions (for Volumetric Weight / CBM)' : 'الوزن والأبعاد (لحساب الوزن الحجمي والمتر المكعب CBM)'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Weight (kg)' : 'الوزن الفعلي (كجم)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={shipping.weightKg}
                    onChange={(e) => setShipping((s) => ({ ...s, weightKg: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Qty / Boxes' : 'عدد الطرود'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={shipping.packages}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, packages: Math.max(1, safeNum(e.target.value)) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Length (cm)' : 'الطول (سم)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={shipping.lengthCm}
                    onChange={(e) => setShipping((s) => ({ ...s, lengthCm: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Width (cm)' : 'العرض (سم)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={shipping.widthCm}
                    onChange={(e) => setShipping((s) => ({ ...s, widthCm: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Height (cm)' : 'الارتفاع (سم)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={shipping.heightCm}
                    onChange={(e) => setShipping((s) => ({ ...s, heightCm: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
              </div>
            </div>

            {/* Editable Tariff & Supply Fees */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold text-[#0B1B2B] dark:text-white">
                {isEn ? 'Editable Tariffs & Procurement Fees (USD Base)' : 'التعرفة والرسوم القابلة للتعديل (بالدولار الأساسي)'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Base Fee ($)' : 'رسوم ثابتة ($)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={shipping.baseFeeUsd}
                    onChange={(e) => setShipping((s) => ({ ...s, baseFeeUsd: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Rate / kg ($)' : 'سعر الكيلو ($)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={shipping.ratePerKgUsd}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, ratePerKgUsd: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Rate / CBM ($)' : 'سعر المتر³ ($)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={shipping.ratePerCbmUsd}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, ratePerCbmUsd: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Clearance ($)' : 'التخليص ($)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={shipping.clearanceFeeUsd}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, clearanceFeeUsd: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Local Delivery ($)' : 'التوصيل والتنزيل ($)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={shipping.localDeliveryUsd}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, localDeliveryUsd: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Insurance %' : 'التأمين %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={shipping.insurancePct}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, insurancePct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Admin / Proc Fee %' : 'إدارة مشتريات %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={shipping.procFeePct}
                    onChange={(e) => setShipping((s) => ({ ...s, procFeePct: safeNum(e.target.value) }))}
                    className={inputCls}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#C2410C] dark:text-[#FB923C]">
                    {isEn ? 'Target Markup %' : 'هامش الربح المقترح %'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={shipping.targetMarkupPct}
                    onChange={(e) =>
                      setShipping((s) => ({ ...s, targetMarkupPct: safeNum(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Shipping & Supply Result Card */}
          <div className="lg:col-span-5 bg-[#0B1B2B] dark:bg-[#0D1E30] border border-transparent dark:border-slate-800 text-white rounded-lg p-6 space-y-5">
            <div className="pb-4 border-b border-white/15">
              <p className="text-xs font-medium text-slate-300">
                {isEn ? 'Total Landed Cost' : 'إجمالي التكلفة الواصلة (Landed Cost)'}
              </p>
              <p className="text-3xl font-bold text-white mt-1.5 tabular-nums">
                {formatMoney(usdToCurrency(shippingSummary.landedCostUsd), currency)}
              </p>
              <p className="text-xs text-[#E5C890] mt-1.5 tabular-nums">
                {isEn ? 'ETA:' : 'المدة التقديرية:'}{' '}
                {isEn ? shippingSummary.modePreset.etaEn : shippingSummary.modePreset.etaAr} (
                {isEn ? shippingSummary.routePreset.extraEn : shippingSummary.routePreset.extraAr})
              </p>
            </div>

            {/* Volumetric Summary */}
            <div className="grid grid-cols-3 gap-2 text-center bg-[#07131F] border border-white/10 rounded-md p-3 text-[11px]">
              <div>
                <p className="text-slate-400">{isEn ? 'Actual' : 'الفعلي'}</p>
                <p className="font-bold text-white mt-0.5 tabular-nums">
                  {shippingSummary.actualWeightKg.toFixed(1)} kg
                </p>
              </div>
              <div>
                <p className="text-slate-400">{isEn ? 'Volumetric' : 'الحجمي'}</p>
                <p className="font-bold text-white mt-0.5 tabular-nums">
                  {shippingSummary.volumetricWeightKg.toFixed(1)} kg
                </p>
              </div>
              <div>
                <p className="text-[#FB923C]">{isEn ? 'Volume' : 'الحجم'}</p>
                <p className="font-bold text-[#FB923C] mt-0.5 tabular-nums">
                  {shippingSummary.totalCbm.toFixed(3)} m³
                </p>
              </div>
            </div>

            {/* Cost Breakdown */}
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">
                  {isEn ? 'Chargeable Weight' : 'الوزن المعتمد للحساب'}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {shippingSummary.chargeableWeightKg.toFixed(1)} kg
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Goods Value' : 'قيمة البضاعة'}</dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(usdToCurrency(shippingSummary.goodsUsd), currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Estimated Freight' : 'تكلفة الشحن'}</dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(usdToCurrency(shippingSummary.freightUsd), currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">
                  {isEn ? 'Clearance & Local Delivery' : 'التخليص والتوصيل الداخلي'}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(
                    usdToCurrency(shippingSummary.clearanceUsd + shippingSummary.localDeliveryUsd),
                    currency
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">
                  {isEn ? 'Insurance & Procurement Fee' : 'التأمين والرسوم الإدارية'}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {formatMoney(
                    usdToCurrency(shippingSummary.insuranceUsd + shippingSummary.procFeeUsd),
                    currency
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 pt-2.5 border-t border-white/15">
                <dt className="text-slate-200 font-semibold">
                  {isEn ? 'Suggested Client Price' : 'سعر البيع المقترح للعميل'}
                </dt>
                <dd className="text-sm font-bold text-[#FB923C] tabular-nums">
                  {formatMoney(usdToCurrency(shippingSummary.suggestedSellUsd), currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-300">{isEn ? 'Estimated Net Profit' : 'الربح المتوقع'}</dt>
                <dd className="font-bold text-[#86EFAC] tabular-nums">
                  {formatMoney(usdToCurrency(shippingSummary.profitUsd), currency, true)} (
                  {shippingSummary.marginPct.toFixed(1)}%)
                </dd>
              </div>
            </dl>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleAddShippingToPricing}
                className="w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{isEn ? 'Add to Pricing Table' : 'إضافة كبند في قسم التسعير'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleTransferShippingToProfit}
                  className="h-9 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'To Profit' : 'لصافي الربح'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText('shipping', shippingSummaryText)}
                  className="h-9 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
                >
                  {copiedKey === 'shipping' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
                      <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Copy' : 'نسخ الملخص'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
