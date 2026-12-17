import { render } from 'solid-js/web';
import { Router, Route, Navigate, useLocation } from '@solidjs/router';
import { lazy, Show, type JSX } from 'solid-js';
import './styles.css';
import { Layout } from './components/Layout';
import { loggedIn } from './lib/api';

import Shop from './pages/Shop';
const ProductPage = lazy(() => import('./pages/Product'));
const Courses = lazy(() => import('./pages/Courses'));
const CoursePage = lazy(() => import('./pages/Course'));
const Cart = lazy(() => import('./pages/Cart'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Forgot = lazy(() => import('./pages/Forgot'));
const Terms = lazy(() => import('./pages/Terms'));
const AccountShell = lazy(() => import('./pages/account/Shell'));
const Overview = lazy(() => import('./pages/account/Overview'));
const Orders = lazy(() => import('./pages/account/Orders'));
const Library = lazy(() => import('./pages/account/Library'));
const Network = lazy(() => import('./pages/account/Network'));
const Earnings = lazy(() => import('./pages/account/Earnings'));
const Withdraw = lazy(() => import('./pages/account/Withdraw'));
const Notifications = lazy(() => import('./pages/account/Notifications'));
const Profile = lazy(() => import('./pages/account/Profile'));
const NotFound = lazy(() => import('./pages/NotFound'));

/** Old /shop links (and their ?q= / ?category= filters) now live at the root. */
function ShopRedirect() {
  const loc = useLocation();
  return <Navigate href={`/${loc.search}`} />;
}

function Private(p: { children?: JSX.Element }) {
  const loc = useLocation();
  return (
    <Show when={loggedIn()} fallback={<Navigate href={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} />}>
      {p.children}
    </Show>
  );
}

render(
  () => (
    <Router root={Layout}>
      <Route path="/" component={Shop} />
      <Route path="/shop" component={ShopRedirect} />
      <Route path="/p/:code" component={ProductPage} />
      <Route path="/courses" component={Courses} />
      <Route path="/courses/:id" component={CoursePage} />
      <Route path="/cart" component={Cart} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot" component={Forgot} />
      <Route path="/terms" component={Terms} />
      <Route
        path="/account"
        component={(p) => (
          <Private>
            <AccountShell>{p.children}</AccountShell>
          </Private>
        )}
      >
        <Route path="/" component={Overview} />
        <Route path="/orders" component={Orders} />
        <Route path="/courses" component={Library} />
        <Route path="/network" component={Network} />
        <Route path="/earnings" component={Earnings} />
        <Route path="/withdraw" component={Withdraw} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/profile" component={Profile} />
      </Route>
      <Route path="*" component={NotFound} />
    </Router>
  ),
  document.getElementById('root')!,
);
