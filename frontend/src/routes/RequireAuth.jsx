import { Navigate, Outlet, useLocation } from "react-router-dom";

export default function RequireAuth({ session }) {
    const location = useLocation();

    if (!session) {
        const destination =
            location.pathname + location.search + location.hash;

        return (
            <Navigate
                to="/login"
                replace
                state={{ from: destination }}
            />
        );
    }

    return <Outlet />;
}