import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "../features/ui/uiSlice.js";

export function createAppStore() {
    return configureStore({
        reducer: { ui: uiReducer }
    });
}
