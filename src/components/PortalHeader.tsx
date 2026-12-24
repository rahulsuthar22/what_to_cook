'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCurrentUserRole } from '@/hooks/useAdminAuth';
import {
  LayoutDashboard,
  ChefHat,
  Calendar,
  ShoppingBag,
  ShieldAlert,
  LogOut,
  UtensilsCrossed,
  User,
  BarChart3,
  Sparkles,
  Film,
  Package,
  ExternalLink,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';

type ActiveMenu = 'apps' | 'profile' | null;

interface NavItem {
  name: string;
  shortName: string;
  path: string;
  icon: LucideIcon;
  accent: string;
  accentBg: string;
}

const CORE_NAV_ITEMS: NavItem[] = [
  {
    name: 'Dashboard',
    shortName: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    accent: '#ff5a36',
    accentBg: 'rgba(255, 90, 54, 0.14)',
  },
  {
    name: 'What to Cook?',
    shortName: 'Cook Now',
    path: '/recommendations',
    icon: ChefHat,
    accent: '#ff9f43',
    accentBg: 'rgba(255, 159, 67, 0.14)',
  },
  {
    name: 'My Pantry',
    shortName: 'My Pantry',
    path: '/pantry',
    icon: Package,
    accent: '#06d6a0',
    accentBg: 'rgba(6, 214, 160, 0.14)',
  },
  {
    name: 'Food Reels',
    shortName: 'Food Reels',
    path: '/reels',
    icon: Film,
    accent: '#ef476f',
    accentBg: 'rgba(239, 71, 111, 0.14)',
  },
  {
    name: 'Meal Planner',
    shortName: 'Planner',
    path: '/planner',
    icon: Calendar,
    accent: '#00b4d8',
    accentBg: 'rgba(0, 180, 216, 0.14)',
  },
  {
    name: 'Grocery List',
    shortName: 'Groceries',
    path: '/grocery',
    icon: ShoppingBag,
    accent: '#10b981',
    accentBg: 'rgba(16, 185, 129, 0.14)',
  },
  {
    name: 'Reports & Stats',
    shortName: 'Reports',
    path: '/reports',
    icon: BarChart3,
    accent: '#818cf8',
    accentBg: 'rgba(129, 140, 248, 0.14)',
  },
  {
    name: 'My Profile',
    shortName: 'Profile',
    path: '/profile',
    icon: User,
    accent: '#38bdf8',
    accentBg: 'rgba(56, 189, 248, 0.14)',
  },
  {
    name: 'Future Specs',
    shortName: 'Future',
    path: '/future',
    icon: Sparkles,
    accent: '#ffd166',
    accentBg: 'rgba(255, 209, 102, 0.14)',
  },
];

function getInitials(name?: string): string {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
}

function UserAvatar({
  avatarUrl,
  displayName,
  size,
  fontSize,
}: {
  avatarUrl?: string;
  displayName?: string;
  size: number;
  fontSize: string;
}) {
  if (avatarUrl) {
    return (
      // External OAuth avatar domains are arbitrary; unconfigured next/image would reject remote hosts.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={displayName || 'User profile'}
        referrerPolicy="no-referrer"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, var(--primary) 0%, #ff7a45 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontWeight: 700,
        fontSize,
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.02em',
      }}
    >
      {getInitials(displayName)}
    </div>
  );
}

/** Google-style 3x3 bento grid trigger icon with individual dot class hooks for hover choreography. */
function BentoGridIcon() {
  const dots = [
    [5, 5],
    [12, 5],
    [19, 5],
    [5, 12],
    [12, 12],
    [19, 12],
    [5, 19],
    [12, 19],
    [19, 19],
  ];

  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="portal-grid-svg"
    >
      {dots.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="2"
          className={`portal-grid-dot dot-${idx}`}
        />
      ))}
    </svg>
  );
}

export default function PortalHeader() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { hasAdminAccess: isAdmin, roleDisplayName } = useCurrentUserRole();
  const [menuState, setMenuState] = useState<{ menu: ActiveMenu; path: string }>({
    menu: null,
    path: pathname,
  });

  // Automatically reset menu when navigating to another route without setState-in-effect
  const activeMenu: ActiveMenu = menuState.path === pathname ? menuState.menu : null;

  const setActiveMenu = (
    updater: ActiveMenu | ((prev: ActiveMenu) => ActiveMenu)
  ) => {
    setMenuState((prev) => {
      const current = prev.path === pathname ? prev.menu : null;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { menu: next, path: pathname };
    });
  };

  const headerActionsRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAtRef = useRef<number>(0);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openMenu = (menu: Exclude<ActiveMenu, null>) => {
    clearCloseTimer();
    setActiveMenu(menu);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setActiveMenu(null);
    }, 170);
  };

  const handlePointerEnter = (
    menu: Exclude<ActiveMenu, null>,
    e: React.PointerEvent
  ) => {
    if (e.pointerType !== 'mouse') return;
    if (activeMenu !== menu) {
      hoverOpenedAtRef.current = Date.now();
    }
    openMenu(menu);
  };

  const handlePointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    scheduleClose();
  };

  const handleTriggerClick = (menu: Exclude<ActiveMenu, null>) => {
    if (activeMenu === menu && Date.now() - hoverOpenedAtRef.current < 260) {
      return;
    }
    clearCloseTimer();
    setActiveMenu((prev) => (prev === menu ? null : menu));
  };

  // Close on Escape or outside click, and clear timers on unmount
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearCloseTimer();
        setMenuState((prev) => ({ menu: null, path: prev.path }));
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        headerActionsRef.current &&
        !headerActionsRef.current.contains(e.target as Node)
      ) {
        clearCloseTimer();
        setMenuState((prev) => ({ menu: null, path: prev.path }));
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      clearCloseTimer();
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, []);

  const currentNavItem = CORE_NAV_ITEMS.find(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || 'Chef';

  return (
    <header className="portal-header">
      <div className="portal-header-inner">
        {/* Left: Brand + Current Page Indicator */}
        <div className="portal-header-brand-group">
          <Link href="/dashboard" className="portal-brand-link">
            <div className="portal-brand-badge">
              <UtensilsCrossed size={19} />
            </div>
            <div className="portal-brand-text">
              <span className="portal-brand-title">WhatToCook</span>
              <span className="portal-brand-subtitle">SMART RECIPES</span>
            </div>
          </Link>

          {currentNavItem && (
            <div className="portal-current-route-pill">
              <span
                className="portal-current-route-dot"
                style={{ backgroundColor: currentNavItem.accent }}
              />
              <span>{currentNavItem.name}</span>
            </div>
          )}
        </div>

        {/* Right: Google-Style App Grid Launcher + Profile Avatar Cluster */}
        <div className="portal-header-actions" ref={headerActionsRef}>
          {/* 9-Dot App Launcher Wrapper */}
          <div
            className="portal-popover-anchor"
            onPointerEnter={(e) => handlePointerEnter('apps', e)}
            onPointerLeave={handlePointerLeave}
          >
            <button
              type="button"
              onClick={() => handleTriggerClick('apps')}
              aria-label="WhatToCook Apps"
              aria-expanded={activeMenu === 'apps'}
              aria-haspopup="true"
              className={`portal-grid-btn ${activeMenu === 'apps' ? 'active' : ''}`}
            >
              <BentoGridIcon />
            </button>

            {/* Animated Google-Style Apps Grid Dropdown */}
            <div
              className={`portal-popover portal-apps-popover ${
                activeMenu === 'apps' ? 'open' : ''
              }`}
              role="menu"
              aria-label="Portal Navigation"
            >
              <div className="portal-apps-popover-header">
                <span>WhatToCook Apps</span>
                <span className="portal-apps-count-pill">
                  {isAdmin ? CORE_NAV_ITEMS.length + 1 : CORE_NAV_ITEMS.length} tools
                </span>
              </div>

              <div className="portal-apps-grid">
                {CORE_NAV_ITEMS.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.path || pathname.startsWith(`${item.path}/`);

                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      role="menuitem"
                      onClick={() => {
                        clearCloseTimer();
                        setActiveMenu(null);
                      }}
                      className={`portal-app-tile ${isActive ? 'active' : ''}`}
                      style={
                        {
                          '--tile-index': idx,
                          '--tile-accent': item.accent,
                          '--tile-accent-bg': item.accentBg,
                        } as React.CSSProperties
                      }
                    >
                      <div className="portal-app-tile-icon">
                        <Icon size={20} strokeWidth={2.1} />
                      </div>
                      <span className="portal-app-tile-label">{item.name}</span>
                    </Link>
                  );
                })}
              </div>

              {isAdmin && (
                <div
                  className="portal-apps-admin-footer"
                  style={{ '--tile-index': CORE_NAV_ITEMS.length } as React.CSSProperties}
                >
                  <Link
                    href="/admin"
                    role="menuitem"
                    onClick={() => {
                      clearCloseTimer();
                      setActiveMenu(null);
                    }}
                    className={`portal-admin-launcher-btn ${
                      pathname.startsWith('/admin') ? 'active' : ''
                    }`}
                  >
                    <div className="portal-admin-launcher-left">
                      <div className="portal-admin-launcher-icon">
                        <ShieldAlert size={18} />
                      </div>
                      <div className="portal-admin-launcher-text">
                        <span className="portal-admin-launcher-title">Admin Portal</span>
                        <span className="portal-admin-launcher-sub">
                          Manage recipes, users &amp; taxonomy
                        </span>
                      </div>
                    </div>
                    <ExternalLink size={15} style={{ opacity: 0.75, flexShrink: 0 }} />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Profile Avatar Logo + Account Popover */}
          {user && (
            <div
              className="portal-popover-anchor"
              onPointerEnter={(e) => handlePointerEnter('profile', e)}
              onPointerLeave={handlePointerLeave}
            >
              <button
                type="button"
                onClick={() => handleTriggerClick('profile')}
                aria-label="Account Menu"
                aria-expanded={activeMenu === 'profile'}
                aria-haspopup="true"
                className={`portal-avatar-btn ${activeMenu === 'profile' ? 'active' : ''}`}
              >
                <div className="portal-avatar-ring">
                  <UserAvatar
                    avatarUrl={user.avatarUrl}
                    displayName={user.displayName}
                    size={34}
                    fontSize="0.82rem"
                  />
                </div>
                {isAdmin && (
                  <span
                    className="portal-avatar-admin-dot"
                    title={roleDisplayName}
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Animated Google-Style Account Card */}
              <div
                className={`portal-popover portal-profile-popover ${
                  activeMenu === 'profile' ? 'open' : ''
                }`}
                role="menu"
                aria-label="User Account"
              >
                <div className="portal-profile-email-row">
                  <span className="portal-profile-email">{user.email}</span>
                  {isAdmin && (
                    <span className="portal-profile-role-badge">{roleDisplayName}</span>
                  )}
                </div>

                <div className="portal-profile-hero">
                  <div className="portal-profile-hero-avatar">
                    <UserAvatar
                      avatarUrl={user.avatarUrl}
                      displayName={user.displayName}
                      size={64}
                      fontSize="1.35rem"
                    />
                  </div>
                  <div className="portal-profile-greeting">Hi, {firstName}!</div>
                  <div className="portal-profile-fullname">{user.displayName}</div>
                  {user.dietary_preference && user.dietary_preference !== 'None' && (
                    <span className="portal-profile-diet-pill">
                      {user.dietary_preference}
                    </span>
                  )}
                </div>

                <div className="portal-profile-actions">
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => {
                      clearCloseTimer();
                      setActiveMenu(null);
                    }}
                    className="portal-profile-action-link"
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <User size={16} />
                      <span>Manage My Profile</span>
                    </span>
                    <ChevronRight size={15} style={{ opacity: 0.6 }} />
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      clearCloseTimer();
                      setActiveMenu(null);
                      logout();
                    }}
                    className="portal-profile-logout-btn"
                  >
                    <LogOut size={16} />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
