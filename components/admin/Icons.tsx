/** Small stroke icons for the admin (24px grid, currentColor). */
type P = { className?: string };
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
const I = (d: React.ReactNode) => function Icon({ className = "h-5 w-5" }: P) { return <svg {...base} className={className}>{d}</svg>; };

export const HomeIcon = I(<><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>);
export const BoxIcon = I(<><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5" /><path d="M12 13v8" /></>);
export const StockIcon = I(<><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /><path d="M7 7h.01M7 17h.01" /></>);
export const ReceiptIcon = I(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>);
export const UsersIcon = I(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.900 2.100 6.500 5.500" /><path d="M16 5a3.500 3.500 0 0 1 0 7M18 14.800c1.800.7 3 2.400 3.500 5.200" /></>);
export const LockIcon = I(<><rect x="4.500" y="10.500" width="15" height="10" rx="2" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></>);
export const LogoutIcon = I(<><path d="M9 4H5.500A1.500 1.500 0 0 0 4 5.500v13A1.500 1.500 0 0 0 5.500 20H9" /><path d="m16 8 4 4-4 4M20 12H9" /></>);
export const TrendUpIcon = I(<><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></>);
export const TrendDownIcon = I(<><path d="m3 7 6 6 4-4 8 8" /><path d="M15 17h6v-6" /></>);
export const WalletIcon = I(<><path d="M4 7.500A2.500 2.500 0 0 1 6.500 5H19v14H6.500A2.500 2.500 0 0 1 4 16.500z" /><path d="M19 9.500h-3a2 2 0 0 0 0 4h3" /></>);
export const AlertIcon = I(<><path d="M12 3.500 2.500 20h19z" /><path d="M12 10v4.500M12 17.500h.01" /></>);
export const ClockIcon = I(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const CheckIcon = I(<path d="m4.500 12.500 5 5 10-11" />);
export const TruckIcon = I(<><path d="M2.500 6h11v10h-11zM13.500 9.500H18l3 3.500v3h-7.500" /><circle cx="7" cy="17.500" r="1.800" /><circle cx="17" cy="17.500" r="1.800" /></>);
export const SearchIcon = I(<><circle cx="11" cy="11" r="6.500" /><path d="m16 16 4.500 4.500" /></>);
export const ArrowIcon = I(<path d="M5 12h14M13 6l6 6-6 6" />);
export const PhoneIcon = I(<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />);
export const ChatIcon = I(<><path d="M20 12a8 8 0 0 1-11.500 7.200L4 20.500l1.400-4.300A8 8 0 1 1 20 12Z" /><path d="M9 12h.01M12 12h.01M15 12h.01" /></>);
export const MailIcon = I(<><rect x="3" y="5.500" width="18" height="13" rx="2.500" /><path d="m4 8 8 5.500L20 8" /></>);
export const TagIcon = I(<><path d="M3 12.500V4a1 1 0 0 1 1-1h8.500l8.500 8.500a1.500 1.500 0 0 1 0 2.100l-6.400 6.400a1.500 1.500 0 0 1-2.100 0z" /><circle cx="7.500" cy="7.500" r="1.200" /></>);
export const ImageIcon = I(<><rect x="3" y="4" width="18" height="16" rx="2.500" /><circle cx="9" cy="10" r="1.800" /><path d="m21 16-5-5-8 8" /></>);
export const UploadIcon = I(<><path d="M12 16V4m0 0L7.500 8.500M12 4l4.500 4.500" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>);
export const ExternalIcon = I(<><path d="M14 4h6v6" /><path d="M20 4 10.500 13.500" /><path d="M18 14v4.500A1.500 1.500 0 0 1 16.500 20h-11A1.500 1.500 0 0 1 4 18.500v-11A1.500 1.500 0 0 1 5.500 6H10" /></>);
export const TrashIcon = I(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12.500A1.500 1.500 0 0 0 8.500 21h7a1.500 1.500 0 0 0 1.500-1.500L18 7M9 7V4.500A.5.5 0 0 1 9.500 4h5a.5.5 0 0 1 .5.5V7" /></>);
