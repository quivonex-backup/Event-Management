import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function SupplierGuard() {
  const { user, loading, checkingSupplier, isApprovedSupplier, supplierCheckFailed, refreshUser } = useAuth();
  const location = useLocation();
  if (loading || checkingSupplier) return <p className="container ek-page" role="status">Checking supplier access...</p>;
  if (!user) return <Navigate replace to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} />;
  if (supplierCheckFailed) return (
    <section className="container ek-page" role="alert">
      <p>We could not verify your business approval. Please try again.</p>
      <button className="btn btn-primary" onClick={() => void refreshUser()}>Retry</button>
    </section>
  );
  if (!isApprovedSupplier) return <Navigate replace to="/customer/profile?apply=1" />;
  return <Outlet />;
}
