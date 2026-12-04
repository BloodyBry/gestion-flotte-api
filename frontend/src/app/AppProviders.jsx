import { QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";

export default function AppProviders({ store, queryClient, children }) {
    return (
        <Provider store={store}>
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        </Provider>
    );
}
