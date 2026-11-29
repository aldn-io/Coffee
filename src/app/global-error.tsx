"use client";

import { useEffect } from "react";
import { MessageScreen } from "@/components/MessageScreen";
import "./globals.css";

/**
 * The root layout itself failed: this replaces it, so it brings its own <html> and styles
 * (system fonts: the layout's fonts are not loaded here).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="fr">
      <body>
        <title>Erreur — Ma caféothèque</title>
        <MessageScreen
          label="ERREUR"
          title="Renversé"
          actions={
            <button
              type="button"
              onClick={() => retry()}
              style={{
                height: "var(--button-h)",
                borderRadius: "var(--r-pill)",
                border: 0,
                background: "var(--ink)",
                color: "var(--paper-raised)",
                fontWeight: 600,
                fontSize: 16,
              }}
            >
              Réessayer
            </button>
          }
        >
          L’application n’a pas pu démarrer. Réessaie dans un instant.
        </MessageScreen>
      </body>
    </html>
  );
}
