
import { AppState, User } from './types';
import { api } from './clientApi';
import { INITIAL_PRODUCTS, INITIAL_HERO, INITIAL_FOOTER, INITIAL_HEADER, INITIAL_THEME, INITIAL_HOME_SECTIONS, INITIAL_CATEGORIES, INITIAL_NAV_MENUS, INITIAL_CUSTOM_PAGES, INITIAL_DISCOUNT } from './constants';

export const MASTER_ADMIN: User = {
  id: 'master-1',
  name: 'Master Admin',
  email: 'admin@upoharluxe.com',
  role: 'admin',
  password: 'admin'
};

export const getDefaultState = (): AppState => ({
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  orders: [],
  incompleteOrders: [],
  expenses: [],
  employees: [],
  adminUsers: [MASTER_ADMIN],
  customers: [],
  chatSessions: [],
  attendance: [],
  payroll: [],
  blogPosts: [],
  currentUser: null,
  hero: INITIAL_HERO,
  header: INITIAL_HEADER,
  footer: INITIAL_FOOTER,
  theme: INITIAL_THEME,
  homeSections: INITIAL_HOME_SECTIONS,
  tracking: { fbPixelId: '', fbAccessToken: '', fbTestCode: '', gtmId: '', gtmServerUrl: '', tiktokId: '', isEnabled: false },
  steadfast: { apiKey: '', secretKey: '', isEnabled: false },
  pathao: { clientId: '', clientSecret: '', username: '', password: '', storeId: '', isEnabled: false },
  carrybee: { clientId: '', clientSecret: '', clientContext: '', storeId: '', mode: 'sandbox', isEnabled: false },
  discount: INITIAL_DISCOUNT,
  customPages: INITIAL_CUSTOM_PAGES,
  navMenus: INITIAL_NAV_MENUS,
  customLandings: []
});

export const getDb = async (): Promise<AppState> => {
  try {
    const remote = await api.fetchState();
    const base = getDefaultState();

    if (!remote) return base;

    const merged: AppState = {
      ...base,
      ...remote,
      adminUsers: Array.isArray(remote.adminUsers) ? remote.adminUsers : base.adminUsers,
      customers: Array.isArray(remote.customers) ? remote.customers : [],
      products: Array.isArray(remote.products) ? remote.products : base.products,
      categories: Array.isArray(remote.categories) ? remote.categories : base.categories,
      orders: Array.isArray(remote.orders) ? remote.orders : [],
      incompleteOrders: Array.isArray(remote.incompleteOrders) ? remote.incompleteOrders : [],
      expenses: Array.isArray(remote.expenses) ? remote.expenses : [],
      employees: Array.isArray(remote.employees) ? remote.employees : [],
      chatSessions: Array.isArray(remote.chatSessions) ? remote.chatSessions : [],
      customLandings: Array.isArray(remote.customLandings) ? remote.customLandings : [],
      discount: remote.discount || base.discount
    };

    if (!merged.adminUsers.some(u => u.email === MASTER_ADMIN.email)) {
      merged.adminUsers = [MASTER_ADMIN, ...merged.adminUsers];
    }

    return merged;
  } catch (error) {
    console.error("Critical DB Failure, reverting to defaults:", error);
    return getDefaultState();
  }
};

export const saveDb = async (state: AppState) => {
  try {
    await api.syncFullState(state);
  } catch (error) {
    console.error("DB Save Error:", error);
  }
};
