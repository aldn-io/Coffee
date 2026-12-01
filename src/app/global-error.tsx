"use client";

import { useEffect } from "react";
import { MessageScreen } from "@/components/MessageScreen";
import "./globals.css";
import { LOCALE, t } from "@/i18n";

/**
 * The root layout itself failed: this replaces it, so it brings its own <html> and styles
 * (system fonts: the layout's fonts are not loaded here).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang={LOCALE}>
      <body>
        <title>{t.titles.error}</title>
        <MessageScreen
          label={t.screens.errorLabel}
          title={t.screens.errorHeading}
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
              {t.screens.retry}
            </button>
          }
        >
          {t.screens.fatalBody}
        </MessageScreen>
      </body>
    </html>
  );
}
