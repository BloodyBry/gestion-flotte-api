import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import AppProviders from "./app/AppProviders.jsx";
import { createAppStore } from "./app/store.js";
import { createAppQueryClient } from "./app/queryClient.js";

const store = createAppStore();
const queryClient = createAppQueryClient();

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <AppProviders store={store} queryClient={queryClient}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </AppProviders>
    </StrictMode>
);
