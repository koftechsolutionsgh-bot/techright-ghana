type P = { className?: string };
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Bolt = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} fill="currentColor" stroke="none" className={className}><path d="M13 2 4 14h6l-1 8 9-12h-6z" /></svg>
);
export const User = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
);
export const Heart = ({ className = "w-6 h-6", filled = false }: P & { filled?: boolean }) => (
  <svg {...base} fill={filled ? "currentColor" : "none"} className={className}><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.800-8 11-8 11z" /></svg>
);
export const Cart = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6" /></svg>
);
export const Search = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.500-3.500" /></svg>
);
export const Mic = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4" /></svg>
);
export const Menu = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><path d="M3 6h18M3 12h18M3 18h18" /></svg>
);
export const Close = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const Truck = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><path d="M1 6h13v10H1zM14 10h4l4 3v3h-8z" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></svg>
);
export const Shield = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><path d="M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>
);
export const Phone = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
);
export const Return = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><path d="M3 12a9 9 0 1 0 3-6.700L3 8" /><path d="M3 3v5h5" /></svg>
);
export const Star = ({ className = "w-3.5 h-3.5", fill = 1 }: P & { fill?: number }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <defs><linearGradient id={`g${Math.round(fill * 100)}`}><stop offset={`${fill * 100}%`} stopColor="#F5A623" /><stop offset={`${fill * 100}%`} stopColor="#D5D9E2" /></linearGradient></defs>
    <path fill={`url(#g${Math.round(fill * 100)})`} d="m12 2 3.100 6.300 6.900 1-5 4.900 1.200 6.800L12 17.700 5.800 21l1.200-6.800-5-4.900 6.900-1z" />
  </svg>
);
export const Trash = ({ className = "w-4 h-4" }: P) => (
  <svg {...base} className={className}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
);
export const Chevron = ({ className = "w-4 h-4" }: P) => (
  <svg {...base} className={className}><path d="m6 9 6 6 6-6" /></svg>
);
export const Home = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
);
export const Grid = ({ className = "w-6 h-6" }: P) => (
  <svg {...base} className={className}><rect x="3" y="3" width="7" height="7" rx="1.500" /><rect x="14" y="3" width="7" height="7" rx="1.500" /><rect x="3" y="14" width="7" height="7" rx="1.500" /><rect x="14" y="14" width="7" height="7" rx="1.500" /></svg>
);
export const Mail = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
);
export const Lock = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);
export const Eye = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const EyeOff = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><path d="M3 3l18 18M10.600 6.100A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3.200 4M6.600 6.600A17 17 0 0 0 2 12s3.500 7 10 7a9.700 9.700 0 0 0 4.200-.9M9.900 9.900a3 3 0 0 0 4.200 4.200" /></svg>
);
export const Check = ({ className = "w-4 h-4" }: P) => (
  <svg {...base} strokeWidth={3} className={className}><path d="m5 12 5 5 9-10" /></svg>
);
export const GoogleG = ({ className = "w-5 h-5" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#4285F4" d="M23 12.300c0-.800-.100-1.500-.200-2.200H12v4.200h6.200a5.300 5.300 0 0 1-2.300 3.500v2.900h3.700c2.200-2 3.400-5 3.400-8.400z" />
    <path fill="#34A853" d="M12 23.500c3.100 0 5.700-1 7.600-2.800l-3.700-2.900c-1 .7-2.300 1.100-3.900 1.100-3 0-5.500-2-6.400-4.700H1.800v3A11.500 11.500 0 0 0 12 23.500z" />
    <path fill="#FBBC05" d="M5.600 14.200a6.900 6.900 0 0 1 0-4.400v-3H1.800a11.500 11.500 0 0 0 0 10.400z" />
    <path fill="#EA4335" d="M12 5.400c1.700 0 3.200.6 4.400 1.700l3.300-3.300A11.500 11.500 0 0 0 1.800 6.800l3.800 3C6.500 7.400 9 5.400 12 5.400z" />
  </svg>
);
export const FacebookF = ({ className = "w-5 h-5" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.900 11.900v-8.400H7.100V12h3V9.400c0-3 1.800-4.700 4.500-4.700 1.300 0 2.700.2 2.700.2v3h-1.500c-1.500 0-2 .9-2 1.900V12h3.400l-.5 3.500h-2.800v8.400A12 12 0 0 0 24 12z" />
  </svg>
);
export const Bell = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8z" /><path d="M10.300 21a2 2 0 0 0 3.400 0" /></svg>
);
export const Send = ({ className = "w-5 h-5" }: P) => (
  <svg {...base} className={className}><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
);
