import { render } from 'solid-js/web';
import { Route, Router } from '@solidjs/router';
import { QueryClient, QueryClientProvider } from '@tanstack/solid-query';
import { lazy } from 'solid-js';
import { ApiError } from './lib/api';
import Shell from './components/Shell';
import './styles.css';
import { startCardTables } from './lib/cardTables';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      retry: (count, e) => !(e instanceof ApiError && e.status < 500) && count < 2,
    },
  },
});

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const Withdrawals = lazy(() => import('./pages/Withdrawals'));
const Members = lazy(() => import('./pages/Members'));
const Member = lazy(() => import('./pages/Member'));
const Catalog = lazy(() => import('./pages/Catalog'));
const Ranks = lazy(() => import('./pages/Ranks'));
const Admins = lazy(() => import('./pages/Admins'));
const Notify = lazy(() => import('./pages/Notify'));
const Audit = lazy(() => import('./pages/Audit'));
const Security = lazy(() => import('./pages/Security'));

render(
  () => (
    <QueryClientProvider client={qc}>
      <Router root={Shell}>
        <Route path="/" component={Dashboard} />
        <Route path="/orders" component={Orders} />
        <Route path="/withdrawals" component={Withdrawals} />
        <Route path="/members" component={Members} />
        <Route path="/members/:id" component={Member} />
        <Route path="/catalog" component={Catalog} />
        <Route path="/ranks" component={Ranks} />
        <Route path="/admins" component={Admins} />
        <Route path="/notifications" component={Notify} />
        <Route path="/audit" component={Audit} />
        <Route path="/security" component={Security} />
        <Route path="*" component={() => <div class="empty"><b>الصفحة غير موجودة</b><a href="/">العودة إلى لوحة القيادة</a></div>} />
      </Router>
    </QueryClientProvider>
  ),
  document.getElementById('root')!,
);
startCardTables();
