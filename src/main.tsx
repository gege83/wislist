import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./i18n";
import { AuthProvider } from "./context/AuthProvider";
import { LanguageProvider } from "./context/LanguageProvider";
import { FirebaseProvider } from "./context/FirebaseProvider";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FirebaseProvider>
      <AuthProvider>
        <LanguageProvider>
          <App />
        </LanguageProvider>
      </AuthProvider>
    </FirebaseProvider>
  </StrictMode>,
);
