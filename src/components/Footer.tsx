import { Mail, MapPin, Phone } from 'lucide-react';
import { COMPANY_INFO } from '../data/subulData';
import { localizeCompany } from '../data/translations';
import { usePreferences } from '../context/PreferencesContext';

export default function Footer() {
  const { lang, isEn } = usePreferences();
  const company = localizeCompany(lang);
  const year = new Date().getFullYear();

  return (
    <footer
      id="contact"
      className="w-full bg-[#07131F] dark:bg-[#050E17] text-slate-300 border-t border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-5">
            <div className="inline-block bg-white px-4 py-2.5 rounded-md">
              <img
                src="/src/assets/images/subul_logo.png"
                alt={company.fullName}
                referrerPolicy="no-referrer"
                className="h-12 w-auto object-contain"
              />
            </div>
            <p className="text-sm text-slate-400 leading-[1.8] max-w-md">
              {isEn
                ? 'Integrated institutional framework for procurement, Mukalla Port logistics, warehousing, quality assurance, and development project supply chains.'
                : 'منظومة مؤسسية متكاملة لإدارة المشتريات والتوريد، الشحن والتنسيق عبر ميناء المكلا، التخزين وضمان الجودة، والعمليات اللوجستية للمشاريع التنموية والإنسانية.'}
            </p>
            <p className="text-xs text-slate-400">{company.supervisor}</p>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="text-sm font-bold text-white">
              {isEn ? 'Navigation' : 'روابط الموقع'}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="#top" className="hover:text-white transition-colors">
                  {isEn ? 'Home' : 'الرئيسية'}
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-white transition-colors">
                  {isEn ? 'Logistics Services' : 'الخدمات اللوجستية'}
                </a>
              </li>
              <li>
                <a href="#methodology" className="hover:text-white transition-colors">
                  {isEn ? 'Operating Process' : 'منهجية العمل'}
                </a>
              </li>
              <li>
                <a href="#calculator" className="hover:text-white transition-colors">
                  {isEn ? 'Cost Estimator' : 'حاسبة التكاليف التقديرية'}
                </a>
              </li>
              <li>
                <a href="#rfq" className="hover:text-white transition-colors">
                  {isEn ? 'Request Quote (RFQ)' : 'طلب عرض سعر (RFQ)'}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-4">
            <h3 className="text-sm font-bold text-white">
              {isEn ? 'Official Contact' : 'بيانات التواصل الرسمية'}
            </h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#C9A66B] mt-1 shrink-0" aria-hidden="true" />
                <span>{company.location}</span>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#C9A66B] mt-1 shrink-0" aria-hidden="true" />
                <div className="flex flex-col gap-1 tabular-nums" dir="ltr">
                  <a
                    href={`tel:${COMPANY_INFO.phonePrimary.replace(/\s+/g, '')}`}
                    className={`hover:text-white transition-colors ${isEn ? 'text-left' : 'text-right'}`}
                  >
                    {COMPANY_INFO.phonePrimary}
                  </a>
                  <a
                    href={`tel:${COMPANY_INFO.phoneSecondary.replace(/\s+/g, '')}`}
                    className={`hover:text-white transition-colors ${isEn ? 'text-left' : 'text-right'}`}
                  >
                    {COMPANY_INFO.phoneSecondary}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#C9A66B] mt-1 shrink-0" aria-hidden="true" />
                <a href={`mailto:${COMPANY_INFO.email}`} className="hover:text-white transition-colors">
                  {COMPANY_INFO.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            © {year} {COMPANY_INFO.nameAr} ({COMPANY_INFO.nameEn}).{' '}
            {isEn ? 'All rights reserved.' : 'جميع الحقوق محفوظة.'}
          </p>
          <p>{company.location}</p>
        </div>
      </div>
    </footer>
  );
}
