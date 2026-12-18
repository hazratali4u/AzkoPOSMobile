import React, { useEffect, useState } from 'react';
import { useUser } from '../UserContext';
import { API_BASE_URL, apiFetch } from '../api';
import '../css/HomePage.css';
import ShopPage from './ShopPage';
import PartyPage from './PartyPage';
import UserPage from './UserPage';
import ExpenseHeadPage from './ExpenseHeadPage';
import ExpenseEntryPage from './ExpenseEntryPage';
import CustomerReceiptPage from './CustomerReceiptPage';
import SupplierPaymentPage from './SupplierPaymentPage';
import RptDocumentWisePage from './rptDocumentWisePage';
import RptStockPage from './rptStockPage';
import RptExpensePage from './rptExpensePage';
import RptCustomerLedgerPage from './rptCustomerLedgerPage';
import CompanyPage from './CompanyPage';
import ModelPage from './ModelPage';
import RamRomPage from './RamRomPage';
import PurchasePage from './PurchasePage';
import POSPage from './POSPage';

const menuIcons = {
  1: 'mdi-settings',
  2: 'mdi-view-dashboard-outline',
  3: 'mdi-swap-horizontal',
  4: 'mdi-file-document-outline',
  5: 'mdi-chart-bar',
  6: 'mdi-store-outline',
};

function buildNavigation(menus) {
  if (!Array.isArray(menus)) {
    return [];
  }

  return menus
    .filter((menu) => Number(menu.menuType) === 1 && Number(menu.menuParentID) === 0)
    .map((parent) => {
      const pages = menus
        .filter((menu) => Number(menu.menuType) === 2 && Number(menu.menuParentID) === Number(parent.menuID))
        .map((menu) => ({ id: menu.menuID, title: menu.menuName }));
      const userIndex = pages.findIndex((page) => page.title === 'User');
      const partyIndex = pages.findIndex((page) => page.title === 'Party');

      if (userIndex !== -1 && partyIndex !== -1 && partyIndex < userIndex) {
        const [partyPage] = pages.splice(partyIndex, 1);
        pages.splice(userIndex, 0, partyPage);
      }

      return {
        id: parent.menuID,
        title: parent.menuName,
        icon: menuIcons[parent.menuID] || 'mdi-view-grid-outline',
        pages,
      };
    })
    .filter((group) => group.pages.length > 0);
}

const dashboardSeries = [
  { key: 'purchases', label: 'Purchase', color: '#ff3ca6' },
  { key: 'expenses', label: 'Expenses', color: '#3f50f6' },
  { key: 'sales', label: 'Sales', color: '#ffab2d' },
];

function makeChartPoints(data, key, maxValue, width = 700, height = 205, inset = 12) {
  const plotWidth = width - inset * 2;
  const plotHeight = height - inset * 2;
  return data.map((item, index) => {
    const x = inset + (index * plotWidth) / Math.max(data.length - 1, 1);
    const y = height - inset - (item[key] / maxValue) * plotHeight;
    return `${x},${y}`;
  }).join(' ');
}

function makeSparklinePoints(data, key) {
  const maxValue = Math.max(...data.map((item) => item[key]), 1);
  return data.map((item, index) => {
    const x = (index * 80) / Math.max(data.length - 1, 1);
    const y = 38 - (item[key] / maxValue) * 34;
    return `${x},${y}`;
  }).join(' ');
}

const isValidAmount = (value) => (
  value != null
  && value !== ''
  && Number.isFinite(Number(value))
);

const toSlug = (value) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function Dashboard() {
  const user = useUser();
  const [dashboardData, setDashboardData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isActive = true;

    async function loadDashboard() {
      if (!user || typeof user.connString !== 'string' || !user.connString.trim()) {
        setLoadError('Unable to load dashboard data. Please sign in again.');
        setIsLoading(false);
        return;
      }

      try {
        const response = await apiFetch(`${API_BASE_URL}/Dashboard/GetDashboardData?TypeID=1`, {
          method: 'GET',
          headers: { ConnectionString: user.connString },
        });
        if (!response.ok) {
          throw new Error(`Dashboard request failed with status ${response.status}.`);
        }

        const data = await response.json();
        const validRows = (rows, field) => Array.isArray(rows) && rows.every((row) => (
          row
          && typeof row.dayName === 'string'
          && isValidAmount(row[field])
        ));
        if (
          !data
          || !validRows(data.purchase, 'totalPurchase')
          || !validRows(data.sale, 'totalSale')
          || !validRows(data.expense, 'totalExpense')
          || !data.summary
          || !isValidAmount(data.summary.totalSales)
          || !isValidAmount(data.summary.totalPurchase)
          || !isValidAmount(data.summary.totalExpense)
        ) {
          throw new Error('Dashboard response is invalid.');
        }

        if (isActive) {
          setDashboardData(data);
          setLoadError('');
        }
      } catch (error) {
        if (isActive) {
          setLoadError(error instanceof Error
            ? `Unable to load dashboard data. ${error.message}`
            : 'Unable to load dashboard data. Please try again.');
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      isActive = false;
    };
  }, [user]);

  const salesByDay = new Map((dashboardData?.sale || []).map((item) => [item.dayName, Number(item.totalSale)]));
  const expensesByDay = new Map((dashboardData?.expense || []).map((item) => [item.dayName, Number(item.totalExpense)]));
  const weeklyData = (dashboardData?.purchase || []).map((item) => ({
    day: item.dayName,
    sales: salesByDay.get(item.dayName) || 0,
    purchases: Number(item.totalPurchase),
    expenses: expensesByDay.get(item.dayName) || 0,
  }));
  const maxAmount = Math.max(...weeklyData.flatMap((item) => [item.sales, item.purchases, item.expenses]), 0);
  const maxValue = Math.ceil(maxAmount / 1000) * 1000 || 1;
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const today = weeklyData.find((item) => item.day === todayName);
  const formatAmount = (amount) => `PKR ${Number(amount || 0).toLocaleString('en-US', {
    maximumFractionDigits: 0,
  })}`;
  const summaryCards = [
    { label: 'Today Sales', className: 'sales', key: 'sales' },
    { label: 'Today Purchase', className: 'purchase', key: 'purchases' },
    { label: 'Today Expenses', className: 'expense', key: 'expenses' },
  ];

  return (
    <>
      <div className="dashboard-heading">
        <h1 aria-label="Welcome to AzkoPOS">Welcome to AzkoPOS! <span>a software by AzkoIT.</span></h1>
      </div>

      <div className="dashboard-layout">
        <section className="metric-grid" aria-label="Weekly totals">
          <article className="metric-card metric-sales">
            <div className="metric-topline">
              <div><p>Sales</p><strong>{dashboardData ? formatAmount(dashboardData.summary.totalSales) : '—'}</strong></div>
              <i className="mdi mdi-basket metric-icon" aria-hidden="true" />
            </div>
            <h6>Last 7 days</h6>
          </article>
          <article className="metric-card metric-purchases">
            <div className="metric-topline">
              <div><p>Purchase</p><strong>{dashboardData ? formatAmount(dashboardData.summary.totalPurchase) : '—'}</strong></div>
              <i className="mdi mdi-cube-outline metric-icon" aria-hidden="true" />
            </div>
            <h6>Last 7 days</h6>
          </article>
          <article className="metric-card metric-expenses">
            <div className="metric-topline">
              <div><p>Expenses</p><strong>{dashboardData ? formatAmount(dashboardData.summary.totalExpense) : '—'}</strong></div>
              <i className="mdi mdi-briefcase-outline metric-icon" aria-hidden="true" />
            </div>
            <h6>Last 7 days</h6>
          </article>
        </section>

        <section className="activity-section" aria-label="Sales, purchases, and expenses">
          {isLoading && <p className="dashboard-status" aria-live="polite">Loading dashboard data...</p>}
          {loadError && <p className="dashboard-load-error" role="alert">{loadError}</p>}
          <div className="today-grid">
            {summaryCards.map((card) => (
              <article className="today-card" key={card.className}>
                <p>{card.label}</p>
                <div className="today-card-content">
                  <strong>{dashboardData ? formatAmount(today ? today[card.key] : 0) : '—'}</strong>
                  <svg className={`today-spark spark-${card.className}`} viewBox="0 0 80 40" role="img" aria-label={`${card.label} trend`}>
                    <polyline points={makeSparklinePoints(weeklyData, card.key)} />
                  </svg>
                </div>
              </article>
            ))}
          </div>

          <div className="dashboard-chart" role="img" aria-label="Weekly purchase, expense, and sales chart">
            <svg viewBox="0 0 760 265" preserveAspectRatio="none" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((line) => {
                const y = 12 + (line * 205) / 4;
                return <line className="dashboard-chart-grid" key={line} x1="80" x2="748" y1={y} y2={y} />;
              })}
              {[0, 1, 2, 3, 4].map((line) => (
                <text className="dashboard-chart-y-label" key={line} x="0" y={16 + (line * 205) / 4}>
                  {`PKR ${Math.round((maxValue * (4 - line)) / 4).toLocaleString('en-US')}`}
                </text>
              ))}
              {dashboardSeries.map((series) => (
                <polyline
                  className={`dashboard-chart-line chart-line-${series.key}`}
                  key={series.key}
                  points={makeChartPoints(weeklyData, series.key, maxValue, 668, 205, 0)}
                  transform="translate(80 12)"
                />
              ))}
              {weeklyData.map((item, index) => {
                const x = 80 + (index * 668) / Math.max(weeklyData.length - 1, 1);
                return <text className="dashboard-chart-x-label" key={item.day} x={x} y="250" textAnchor="middle">{item.day.slice(0, 3)}</text>;
              })}
            </svg>
          </div>
          <div className="chart-legend">
            {dashboardSeries.map((series) => (
              <span key={series.key}><i className={`legend-${series.key}`} />{series.label}</span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function HomePage({ pathname, onNavigate, onLogout }) {
  const user = useUser();
  const navigation = buildNavigation(user && user.menus);
  const activeEntry = navigation
    .flatMap((group) => group.pages.map((page) => ({ group, page })))
    .find(({ group, page }) => pathname === `/${toSlug(group.title)}/${toSlug(page.title)}`);
  const activePage = pathname === '/dashboard' ? 'Dashboard' : activeEntry?.page.title || 'Dashboard';
  const pageComponents = {
    party: PartyPage,
    shop: ShopPage,
    user: UserPage,
    'expense head': ExpenseHeadPage,
    'expense entry': ExpenseEntryPage,
    'customer receipt': CustomerReceiptPage,
    'supplier payment': SupplierPaymentPage,
    'document wise report': RptDocumentWisePage,
    'stock report': RptStockPage,
    'expense report': RptExpensePage,
    'customer ledger': RptCustomerLedgerPage,
    company: CompanyPage,
    model: ModelPage,
    ramrom: RamRomPage,
    purchase: PurchasePage,
    pos: POSPage,
  };
  const PageComponent = pageComponents[activePage.toLowerCase()];
  const employeeName = user && user.employeeName ? user.employeeName : 'Admin User';
  const roleLabel = user && user.roleID != null ? `Role ${user.roleID}` : 'Administrator';
  const [expandedMenu, setExpandedMenu] = useState(activeEntry?.group.title || '');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarMini, setSidebarMini] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    if (activeEntry) {
      setExpandedMenu(activeEntry.group.title);
    }
  }, [activeEntry?.group.title, pathname]);

  const toggleNavigation = () => {
    if (window.innerWidth <= 900) {
      setMobileMenuOpen(!mobileMenuOpen);
      return;
    }
    setSidebarMini(!sidebarMini);
  };

  const selectPage = (page, group) => {
    if (!page) {
      onNavigate('/dashboard');
    } else {
      onNavigate(`/${toSlug(group.title)}/${toSlug(page.title)}`);
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className={`home-page-shell${sidebarMini ? ' is-sidebar-mini' : ''}`}>
      <button className={`sidebar-backdrop${mobileMenuOpen ? ' is-visible' : ''}`} aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} />
      <aside className={`home-sidebar${mobileMenuOpen ? ' is-open' : ''}`}>
        <div className="sidebar-brand">
          <img className="sidebar-brand-logo" src="/assets/images/logo.png" alt="AzkoPOS" />
          <img className="sidebar-brand-mini" src="/assets/images/logo-small.png" alt="AzkoPOS" />
          <h4 className="visually-hidden">AzkoPOS</h4>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <button className={`nav-link${activePage === 'Dashboard' ? ' is-active' : ''}`} title="Dashboard" onClick={() => selectPage(null)}>
            <i className="mdi mdi-home nav-icon" aria-hidden="true" /><span className="nav-title">Dashboard</span>
          </button>
          {navigation.map((group) => (
            <div className="nav-group" key={group.id}>
              <button className={`nav-link${group.pages.some((page) => page.title === activePage) ? ' is-active' : ''}`} title={group.title} aria-expanded={expandedMenu === group.title} onClick={() => setExpandedMenu(expandedMenu === group.title ? '' : group.title)}>
                <i className={`mdi ${group.icon} nav-icon`} aria-hidden="true" /><span className="nav-title">{group.title}</span><i className={`mdi mdi-chevron-down nav-chevron${expandedMenu === group.title ? ' is-expanded' : ''}`} aria-hidden="true" />
              </button>
              {expandedMenu === group.title && <div className="sub-menu">{group.pages.map((page) => <button className={`sub-nav-link${activePage === page.title ? ' is-active' : ''}`} key={page.id} onClick={() => selectPage(page, group)}>{page.title}</button>)}</div>}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom"><span className="online-indicator" /><span>All systems operational</span></div>
      </aside>

      <div className="home-main-area">
        <header className="home-topbar">
          <div className="topbar-left">
            <img className="mobile-brand-logo" src="/assets/images/logo-small.png" alt="AzkoPOS" />
            <button className="menu-toggle" aria-label={mobileMenuOpen ? 'Close navigation' : 'Toggle navigation'} aria-expanded={mobileMenuOpen} onClick={toggleNavigation}>☰</button>
          </div>
          <div className="topbar-profile-wrap">
            <button className="topbar-profile" aria-label={`Open ${employeeName} menu`} aria-expanded={profileOpen} onClick={() => setProfileOpen(!profileOpen)}>
              <img className="profile-avatar" src="/assets/images/faces-clipart/pic-3.png" alt="" />
              <span className="profile-details"><strong>{employeeName}</strong><small>{roleLabel}</small></span>
              <span className="profile-chevron">⌄</span>
            </button>
            {profileOpen && <div className="profile-menu"><button onClick={onLogout}>Sign out</button></div>}
          </div>
        </header>
        <main className="home-main">
          {activePage === 'Dashboard'
            ? <Dashboard />
            : PageComponent
              ? <PageComponent key={activeEntry?.page.id} />
              : <div className="section-page" role="alert">
                Page for {activePage} has not been created yet.
              </div>}
        </main>
        <footer className="home-footer"><span>Copyright © AzkoIT 2025</span></footer>
      </div>
    </div>
  );
}

export default HomePage;
