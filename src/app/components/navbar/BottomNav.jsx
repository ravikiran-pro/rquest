import React from 'react';
import { useLocation, useHistory } from 'react-router-dom';
import { Badge } from 'antd';
import {
  CompassOutlined,
  ShopOutlined,
  ProfileOutlined,
  ShoppingCartOutlined,
  UserOutlined,
  SearchOutlined,
  ControlOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import ChatIcon from '../common/ChatIcon';
import { useChatStore, useCartStore } from '../../services';
import Routes from '../../routes/routes';
import { useNavSession, navMatch } from './navConfig';
import './index.css';

/**
 * Fixed bottom navigation for phones and tablets (<= 991px). Items per role:
 *   guest    Explore, Stores, Cart, Sign In
 *   customer Explore, Stores, Chat, Orders, Account
 *   owner    Dashboard, Orders, Chat, Account (My stores via the account drawer)
 *   admin    Dashboard, Console, Search, Chat, Account
 * Icons map to meaning: compass→explore, shop→stores, cart→cart, clipboard→orders,
 * dashboard grid→dashboard, sliders→console, magnifier→search, person→account/sign-in.
 * The rest of each role's menu (admin sections, delivery portal, sign out) is in the account
 * drawer opened from the header avatar.
 */
const BottomNav = () => {
  const history = useHistory();
  const location = useLocation();

  const { navRole } = useNavSession();
  const { handleChatOpen, unreadTotal } = useChatStore((state) => state);
  const { cart, openCart } = useCartStore((state) => state);

  const cartItemCount =
    cart?.items?.reduce((acc, it) => acc + (it.quantity || 1), 0) || 0;

  if (location.pathname === Routes.login || location.pathname === Routes.register) {
    return null;
  }

  const go = (to) => () => history.push(to);

  const chatItem = {
    key: 'chat',
    label: 'Chat',
    Icon: ChatIcon,
    badge: unreadTotal,
    ariaLabel: unreadTotal > 0 ? `Chat, ${unreadTotal} unread` : 'Chat',
    chatTrigger: true,
    onClick: () => handleChatOpen(null, null),
  };
  const accountItem = {
    key: 'account',
    label: 'Account',
    Icon: UserOutlined,
    active: navMatch.profile(location),
    onClick: go(Routes.profile),
  };
  const isHome = navMatch.home(location) && !navMatch.shops(location);
  const exploreItem = {
    key: 'explore',
    label: 'Explore',
    Icon: CompassOutlined,
    active: navMatch.explore(location),
    // Already on the home feed: jump back to the top instead of re-navigating
    onClick: () => (isHome ? window.scrollTo({ top: 0, behavior: 'smooth' }) : history.push(Routes.home)),
  };
  const storesItem = {
    key: 'stores',
    label: 'Stores',
    Icon: ShopOutlined,
    active: navMatch.shops(location),
    onClick: go(`${Routes.search}?mode=shops`),
  };

  let items;
  switch (navRole) {
    case 'admin':
      items = [
        {
          key: 'dashboard',
          label: 'Dashboard',
          Icon: DashboardOutlined,
          ariaLabel: 'Dashboard',
          active: navMatch.dashboard(location),
          onClick: go(Routes.dashboard),
        },
        {
          key: 'console',
          label: 'Console',
          Icon: ControlOutlined,
          ariaLabel: 'Admin console',
          active: navMatch.admin(location),
          onClick: go(Routes.admin),
        },
        {
          key: 'search',
          label: 'Search',
          Icon: SearchOutlined,
          active: navMatch.search(location),
          onClick: go(Routes.search),
        },
        chatItem,
        accountItem,
      ];
      break;
    case 'owner':
      // Dashboard is the owner's landing item; My stores stays reachable via the account drawer
      items = [
        {
          key: 'dashboard',
          label: 'Dashboard',
          Icon: DashboardOutlined,
          ariaLabel: 'Dashboard',
          active: navMatch.dashboard(location),
          onClick: go(Routes.dashboard),
        },
        {
          key: 'orders',
          label: 'Orders',
          Icon: ProfileOutlined,
          ariaLabel: 'Orders and quotes',
          active: navMatch.orders(location),
          onClick: go(Routes.orders),
        },
        chatItem,
        accountItem,
      ];
      break;
    case 'user':
      items = [
        exploreItem,
        storesItem,
        chatItem,
        {
          key: 'orders',
          label: 'Orders',
          Icon: ProfileOutlined,
          active: navMatch.orders(location),
          onClick: go(Routes.orders),
        },
        accountItem,
      ];
      break;
    default:
      items = [
        exploreItem,
        storesItem,
        {
          key: 'cart',
          label: 'Cart',
          Icon: ShoppingCartOutlined,
          badge: cartItemCount,
          ariaLabel: cartItemCount > 0 ? `Cart, ${cartItemCount} items` : 'Cart',
          onClick: () => openCart(),
        },
        {
          key: 'sign-in',
          label: 'Sign In',
          Icon: UserOutlined,
          onClick: go(Routes.login),
        },
      ];
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="Main navigation">
      {items.map(({ key, label, Icon, badge, ariaLabel, active, onClick, chatTrigger }) => (
        <button
          key={key}
          type="button"
          className={`mobile-nav-item${active ? ' active' : ''}`}
          aria-current={active ? 'page' : undefined}
          aria-label={ariaLabel}
          data-rquest-chat-trigger={chatTrigger ? 'true' : undefined}
          onClick={onClick}
        >
          <span className="mobile-nav-icon-wrap" aria-hidden="true">
            {badge ? (
              <Badge count={badge} size="small" overflowCount={99} offset={[6, -2]}>
                <Icon className="mobile-nav-icon" />
              </Badge>
            ) : (
              <Icon className="mobile-nav-icon" />
            )}
          </span>
          <span className="mobile-nav-label">{label}</span>
        </button>
      ))}
    </nav>
  );
};

export default BottomNav;
