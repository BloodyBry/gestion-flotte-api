import { Navigate, Outlet } from "react-router-dom";

export default function RequireRole({ session, role }) {
    if (session.utilisateur.role !== role) {
        return <Navigate to="/403" replace />;
    }

    return <Outlet />;
} 