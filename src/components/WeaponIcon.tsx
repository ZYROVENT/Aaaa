import React from 'react';
import { WeaponId } from '../game/types';

export type WeaponIconId = WeaponId | 'grenade' | 'c4';

interface WeaponIconProps {
  id: WeaponIconId;
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({ id, className = 'w-10 h-5' }) => {
  switch (id) {
    case 'rifle':
      // CV-47 (AK-47 style curved mag & wood silhouette)
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 11h10l3-2h18l2 2h16v2.5H39v2h-5l-1 4.5-3.5-.5 1-4H24l-2.5 5-3-.8 1.8-4.2H14L7 19l-3-1.2L8 13H4v-2z"
            fill="currentColor"
          />
          <path d="M29 15.5h4.2l1.6 7.5-3.8 1.2-2-8.7z" fill="currentColor" opacity="0.88" />
          <rect x="44" y="8" width="2" height="3" fill="currentColor" />
          <rect x="53" y="10.2" width="4" height="3.2" fill="currentColor" opacity="0.8" />
        </svg>
      );

    case 'm4a1':
      // M4A1-S Silenced Carbine
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 10h11v-1h16v1.5h12v1.5h16v3H43v1.5H31l-.5 2.5H27l-.5-2.5H21l-1.5 6-3-.6 1.2-5.4H14l-7 3.5-3-1.5V10z"
            fill="currentColor"
          />
          <rect x="27" y="16" width="4" height="8" fill="currentColor" opacity="0.88" />
          <rect x="19" y="6.5" width="7" height="2.5" fill="currentColor" opacity="0.85" />
          <rect x="47" y="11" width="12" height="4.2" rx="0.8" fill="currentColor" />
        </svg>
      );

    case 'smg':
      // Vector-9 SMG
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 9h10l2-1.5h19v2.5h12v3H40v3h-5l-2 9-3.2-.6 1.5-8.4h-6l-2 5.5-3.2-.5 1.2-5H16l-5 4-3-1.5V9z"
            fill="currentColor"
          />
          <rect x="24" y="6" width="5" height="2" fill="currentColor" opacity="0.8" />
          <rect x="35" y="16" width="3.5" height="9" transform="rotate(10 35 16)" fill="currentColor" opacity="0.88" />
        </svg>
      );

    case 'p90':
      // P90 Bullpup PDW
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8 10.5h33l4.5 2h10.5v2.8h-10l-1.8 3.7H14.5l-5.5 3.5-2-2.2 1-9.8zm7.5 3.4h7.2l-1 3.4h-7l.8-3.4zm12.2 0h9.2l-.9 3.4h-9.2l.9-3.4z"
            fill="currentColor"
          />
          <rect x="19" y="7.4" width="19" height="2.7" rx="0.6" fill="currentColor" opacity="0.65" />
          <path d="M21 8.1h1.5v1.3H21zm3.5 0H26v1.3h-1.5zm3.5 0h1.5v1.3H28zm3.5 0H33v1.3h-1.5zm3.5 0h1.5v1.3H35z" fill="currentColor" opacity="0.95" />
          <rect x="39.5" y="5.6" width="5.2" height="2.7" rx="0.5" fill="currentColor" />
          <rect x="54.5" y="12.1" width="3.2" height="3.6" rx="0.4" fill="currentColor" />
        </svg>
      );

    case 'shotgun':
      // Leone M3 Super Pump Shotgun
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 13.5l10-3h18v1.2h27v2.4H33v2.2h16v2.2H31l-4 1.5H18l-8 4.2-6-1.8 6-4.2-6-4.7z"
            fill="currentColor"
          />
          <rect x="35" y="15.8" width="12" height="3.2" rx="0.5" fill="currentColor" opacity="0.82" />
        </svg>
      );

    case 'sniper':
      // Magnum AWP with Scope & Bipod
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 13l9-2h14v1.5h32v1.8H29v2.2h-4l-1 5.5-3.2-.3.6-5.2h-6l-8 3.5-4-1.2V13z"
            fill="currentColor"
          />
          <path d="M20 7.5h14l2 1v2H20v-3z" fill="currentColor" opacity="0.9" />
          <rect x="55" y="11" width="6" height="3.2" fill="currentColor" />
          <path d="M40 16l4 6m-4-6l-3 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" opacity="0.82" />
        </svg>
      );

    case 'minigun':
      // Vulcan M134 Rotary Minigun
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="10" width="17" height="10" rx="1" fill="currentColor" />
          <path d="M12 6h12v3H12V6zm4 14h8v5h-8v-5z" fill="currentColor" opacity="0.82" />
          <rect x="26" y="10.5" width="32" height="2" fill="currentColor" />
          <rect x="26" y="14" width="32" height="2" fill="currentColor" />
          <rect x="26" y="17.5" width="32" height="2" fill="currentColor" />
          <rect x="44" y="9.5" width="3" height="11" fill="currentColor" opacity="0.88" />
        </svg>
      );

    case 'rpg':
      // RPG-7 Rocket Launcher
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="11.5" width="38" height="4.5" fill="currentColor" />
          <path d="M44 10h6l8 3.75L50 17.5h-6V10z" fill="currentColor" opacity="0.9" />
          <path d="M20 16h4l-1.5 6.5h-3L20 16zm12 0h3.5l-1 5.5H31l1-5.5z" fill="currentColor" opacity="0.84" />
          <rect x="4" y="10.5" width="3" height="6.5" fill="currentColor" opacity="0.75" />
        </svg>
      );

    case 'glock':
      // Glock-18 Polymer Pistol
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M17 7h27v5.2H31v3.2h-4.2l-1.8 9.2h-6.5l2.2-12.4H17V7z"
            fill="currentColor"
          />
          <rect x="31" y="12.6" width="11" height="2.2" fill="currentColor" opacity="0.72" />
        </svg>
      );

    case 'usp':
      // USP-S Silenced Tactical Pistol
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 7.5h22v5H23.5v3h-3.8l-1.6 9h-6l2-12H11V7.5z"
            fill="currentColor"
          />
          <rect x="33" y="8" width="20" height="4.4" rx="0.8" fill="currentColor" opacity="0.86" />
          <rect x="26" y="13" width="6" height="2.4" fill="currentColor" opacity="0.68" />
        </svg>
      );

    case 'pistol':
      // Desert Eagle .50
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 6.5h32l2 2.4v3.4H33v3.2h-5l-2 9.2h-7l2.4-12.4H15V6.5z"
            fill="currentColor"
          />
          <rect x="34" y="12.5" width="12" height="2.2" fill="currentColor" opacity="0.74" />
        </svg>
      );

    case 'duals':
      // Dual Berettas Akimbo
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 5.5h21v4.2H18v2.5h-3.5l-1.3 7.2H8.5l1.6-9.7H8V5.5z"
            fill="currentColor"
            opacity="0.72"
          />
          <path
            d="M28 10h24v4.6H39.5v2.8h-3.8l-1.5 7.8h-5.4l1.8-10.6H28V10z"
            fill="currentColor"
          />
        </svg>
      );

    case 'combat_knife':
      // M9 Bayonet Combat Knife
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path d="M10 12h14v4H10v-4z" fill="currentColor" opacity="0.78" />
          <rect x="24" y="8.5" width="3" height="11" fill="currentColor" />
          <path d="M27 11h21l8 3.5-8 2.5H27v-6z" fill="currentColor" />
          <rect x="30" y="12.3" width="14" height="1.2" fill="#0A0F18" opacity="0.45" />
        </svg>
      );

    case 'karambit':
      // Curved Talon Karambit with Finger Ring
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <circle cx="15" cy="14" r="4.8" stroke="currentColor" strokeWidth="2.6" />
          <path
            d="M19.5 12.2c5.5-2.6 11-2.8 16.5-1.2l-1.2 4.6c-4.5-1.2-9-1-14 1.2l-1.3-4.6z"
            fill="currentColor"
            opacity="0.82"
          />
          <path
            d="M36 11c7.5 1.8 14 6.5 18 13-5.5-3.2-11.5-6.2-19.2-8.4L36 11z"
            fill="currentColor"
          />
        </svg>
      );

    case 'butterfly':
      // Balisong Butterfly Knife (Open V-handles + Spear Blade)
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path d="M11 6.5l16 5.2-1.2 2.8-16.5-5.1L11 6.5z" fill="currentColor" opacity="0.85" />
          <path d="M10.5 21.5l16.5-5.1-1.2-2.8-16 5.2 0.7 2.7z" fill="currentColor" opacity="0.7" />
          <circle cx="27" cy="14" r="2.6" fill="currentColor" />
          <path d="M29.5 11.4h18.5l7.5 2.6-7.5 2.6H29.5v-5.2z" fill="currentColor" />
        </svg>
      );

    case 'pan':
      // Heavy Cast-Iron Frying Pan
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="12.2" width="18" height="3.6" rx="1" fill="currentColor" opacity="0.85" />
          <circle cx="38" cy="14" r="10.5" fill="currentColor" />
          <circle cx="38" cy="14" r="7.4" fill="#0A0F18" opacity="0.42" />
        </svg>
      );

    case 'axe':
      // Tactical Tomahawk Axe
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="13" width="38" height="3.5" rx="0.8" fill="currentColor" opacity="0.82" />
          <path d="M36 5h12c3.5 2.8 4.5 6.8 1.5 10.5H36V5z" fill="currentColor" />
          <path d="M36 10h-6l3 3.5h3V10z" fill="currentColor" opacity="0.85" />
        </svg>
      );

    case 'knife':
      // Katana Long Voxel Blade
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className} aria-hidden="true">
          <path d="M7 14.5l14-1.8.4 3L7.4 17.5 7 14.5z" fill="currentColor" opacity="0.8" />
          <rect x="21" y="9.5" width="2.6" height="9" fill="currentColor" />
          <path d="M23.6 12c12-1.4 23-2.5 34-4.2l-2.6 3.8c-10.5 1.8-21 2.8-31.4 3.4V12z" fill="currentColor" />
        </svg>
      );

    case 'grenade':
      // HE Frag Grenade
      return (
        <svg viewBox="0 0 32 28" fill="none" className={className} aria-hidden="true">
          <rect x="13" y="4" width="6" height="3.5" fill="currentColor" />
          <path d="M19 5.5h4.5l2 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
          <rect x="9.5" y="8.5" width="13" height="15" rx="4" fill="currentColor" />
          <line x1="9.5" y1="13.5" x2="22.5" y2="13.5" stroke="#0A0F18" strokeWidth="1.5" opacity="0.5" />
          <line x1="9.5" y1="18.5" x2="22.5" y2="18.5" stroke="#0A0F18" strokeWidth="1.5" opacity="0.5" />
        </svg>
      );

    case 'c4':
      // Tactical C4 Explosive Pack
      return (
        <svg viewBox="0 0 32 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="8" width="22" height="14" rx="1.5" fill="currentColor" opacity="0.88" />
          <rect x="8" y="10.5" width="7" height="6" fill="#0A0F18" opacity="0.65" />
          <rect x="17" y="10.5" width="7" height="4" fill="#22C55E" />
          <circle cx="20.5" cy="18" r="2" fill="#EF4444" />
        </svg>
      );
  }
};
