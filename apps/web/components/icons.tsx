import type { ReactNode } from 'react';
const S = ({ children, size = 24, box = 24 }: { children: ReactNode; size?: number; box?: number }) => <svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">{children}</svg>;
const HEART = 'M12 21C6.2 16.6 2.5 13.1 2.5 8.7 2.5 5.6 4.8 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.8 1-1.8 2.7-2.8 4.6-2.8 2.6 0 4.9 2.1 4.9 5.2 0 4.4-3.7 7.9-9.5 12.3z';
/** One heart, filled in quarters. */
export const Heart = ({ q, size = 26 }: { q: number; size?: number }) => <S size={size}><path d={HEART} fill="#1b1730" opacity=".72" /><g clipPath={`inset(0 ${100 - q * 25}% 0 0)`} style={{ clipPath: `inset(0 ${100 - [0, 34, 50, 66, 100][q]}% 0 0)` }}><path d={HEART} fill="#ff5a6a" /><path d="M5 8.4c0-1.8 1-3 2.6-3" stroke="#ffd0cf" strokeWidth="1.7" strokeLinecap="round" fill="none" /></g><path d={HEART} fill="none" stroke="#fff3df" strokeWidth="1.3" /></S>;
export const Icon = ({ id, size = 24 }: { id?: string; size?: number }) => {
  switch (id) {
    case 'coin': return <S size={size}><circle cx="12" cy="12" r="9" fill="#ffc04d" stroke="#8a5310" strokeWidth="1.2" /><path d="M12 6.4l4.8 2.8v5.6L12 17.6l-4.8-2.8V9.2z" fill="#ffe39a" stroke="#b9791f" strokeWidth="1" /></S>;
    case 'key': return <S size={size}><g fill="none" stroke="#dfe6ee" strokeWidth="2.4" strokeLinecap="round"><circle cx="8" cy="8" r="4.2" /><path d="M11 11l8.4 8.4M16 16l2.6-2.6M13.6 13.6l2-2" /></g></S>;
    case 'bosskey': return <S size={size}><g fill="none" stroke="#ffbf4d" strokeWidth="2.4" strokeLinecap="round"><circle cx="8" cy="8" r="4.2" /><path d="M11 11l8.4 8.4M16 16l2.6-2.6M13.6 13.6l2-2" /></g><circle cx="8" cy="8" r="1.7" fill="#ff7a4d" /></S>;
    case 'disc': return <S size={size}><circle cx="12" cy="12" r="9" fill="#d96b3b" stroke="#fff3df" strokeWidth="1.4" /><circle cx="12" cy="12" r="5" fill="none" stroke="#ffd48a" strokeWidth="1.8" /><circle cx="12" cy="12" r="1.8" fill="#fff3df" /></S>;
    case 'heartbit': return <S size={size}><path d={HEART} fill="#ff5a6a" /><path d="M12 6.3V21M3 11.6h18" stroke="#fff3df" strokeWidth="1.4" /></S>;
    case 'snack': return <S size={size}><path d="M7 14h10l-1.4 7H8.4z" fill="#e4572e" /><path d="M5.6 14c-.8-2.8 1.2-4 2.4-4.4C8.4 7 10 5.6 12 5.6S15.600 7 16 9.600c1.200.4 3.200 1.600 2.400 4.400z" fill="#fff0dc" /><circle cx="12" cy="4.600" r="1.900" fill="#d6303f" /></S>;
    case 'sword': return <S size={size}><path d="M19.500 3.500l-10 10M7 12l5 5M8 16l-4 4" stroke="#e6eef5" strokeWidth="2.400" strokeLinecap="round" /></S>;
    case 'compass': return <S size={size}><circle cx="12" cy="12" r="9" fill="#2b2650" stroke="#ffc766" strokeWidth="1.500" /><path d="M15.500 8.500l-2.200 4.800-4.800 2.200 2.200-4.800z" fill="#ffc766" /></S>;
    case 'boss': return <S size={size}><path d="M4 20V8l4 3 4-7 4 7 4-3v12z" fill="#ff7a4d" stroke="#fff3df" strokeWidth="1.200" strokeLinejoin="round" /></S>;
    default: return <S size={size}><path d="M12 3c1.200 3.800 5.600 6 5.600 11.200a5.600 5.600 0 0 1-11.200 0c0-3 1.600-4.200 2.400-6.200.8.8 1.200 1.600 2 2 .8-2 1.200-4 1.200-7z" fill="#ffb347" /></S>;
  }
};
export const Cap = ({ k }: { k: string }) => <kbd>{k}</kbd>;
