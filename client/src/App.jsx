import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { lazy, Suspense, useEffect } from 'react';
import AppErrorBoundary from './components/AppErrorBoundary';
import { useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import SiteFooter from './components/SiteFooter';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import './styles/app.css';

const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const AccountHub = lazy(() => import('./pages/AccountHub'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const CreateListing = lazy(() => import('./pages/CreateListing'));
const Home = lazy(() => import('./pages/Home'));
const ListingDetail = lazy(() => import('./pages/ListingDetail'));
const Login = lazy(() => import('./pages/Login'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const OffersPage = lazy(() => import('./pages/OffersPage'));
const OrderTracking = lazy(() => import('./pages/OrderTracking'));
const ProfileDesignOptions = lazy(() => import('./pages/ProfileDesignOptions'));
const Register = lazy(() => import('./pages/Register'));
const RentalPage = lazy(() => import('./pages/RentalPage'));
const SavedListings = lazy(() => import('./pages/SavedListings'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const Storefront = lazy(() => import('./pages/Storefront'));
const StyleQuiz = lazy(() => import('./pages/StyleQuiz'));
const SwapEngine = lazy(() => import('./pages/SwapEngine'));
const TryOnStudio = lazy(() => import('./pages/TryOnStudio'));
const VaultPage = lazy(() => import('./pages/VaultPage'));

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteFallback />;
  return user ? children : <Navigate to="/login" replace />;
};

const AdminRoute = ({ children }) => {
  const { isAdmin, loading } = useAuth();
  if (loading) return <RouteFallback />;
  return isAdmin ? children : <Navigate to="/" replace />;
};

const NonAdminRoute = ({ children }) => {
  const { user, isAdmin, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (!user) return <Navigate to="/login" replace />;
  return isAdmin ? <Navigate to="/admin" replace /> : children;
};

const RouteFallback = () => (
  <main className="route-loading">
    <section>
      <span className="brand-mark">TL</span>
      <strong>Loading ThriftLoop</strong>
    </section>
  </main>
);

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
};

const AppRoutes = () => (
  <>
    <ScrollToTop />
    <Navbar />
    <Toaster position="top-right" toastOptions={{ style: { borderRadius: 8, fontSize: 14 } }} />
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/listing/:id" element={<ListingDetail />} />
        <Route path="/storefront/:id" element={<Storefront />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/create-listing" element={<PrivateRoute><CreateListing /></PrivateRoute>} />
        <Route path="/listing/:id/edit" element={<PrivateRoute><CreateListing /></PrivateRoute>} />
        <Route path="/offers" element={<PrivateRoute><OffersPage /></PrivateRoute>} />
        <Route path="/wishlist" element={<PrivateRoute><SavedListings /></PrivateRoute>} />
        <Route path="/saved" element={<PrivateRoute><SavedListings /></PrivateRoute>} />
        <Route path="/account" element={<PrivateRoute><AccountHub /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><AccountHub /></PrivateRoute>} />
        <Route path="/profile-design-options" element={<ProfileDesignOptions />} />
        <Route path="/vault" element={<NonAdminRoute><VaultPage /></NonAdminRoute>} />
        <Route path="/orders" element={<NonAdminRoute><VaultPage /></NonAdminRoute>} />
        <Route path="/swap" element={<PrivateRoute><SwapEngine /></PrivateRoute>} />
        <Route path="/try-on" element={<PrivateRoute><TryOnStudio /></PrivateRoute>} />
        <Route path="/rental/:id" element={<PrivateRoute><RentalPage /></PrivateRoute>} />
        <Route path="/chat" element={<PrivateRoute><MessagesPage /></PrivateRoute>} />
        <Route path="/chat/:id" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
        <Route path="/order/:id" element={<PrivateRoute><OrderTracking /></PrivateRoute>} />
        <Route path="/style-quiz" element={<PrivateRoute><StyleQuiz /></PrivateRoute>} />
        <Route path="/dashboard" element={<PrivateRoute><SellerDashboard /></PrivateRoute>} />
        <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    <SiteFooter />
  </>
);

const App = () => (
  <AuthProvider>
    <AppErrorBoundary>
      <NotificationProvider>
        <Router>
          <AppRoutes />
        </Router>
      </NotificationProvider>
    </AppErrorBoundary>
  </AuthProvider>
);

export default App;
