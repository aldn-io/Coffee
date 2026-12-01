"use client";

import { useEffect } from "react";
import { t } from "@/i18n";
import { PillButton } from "@/components/Buttons";
import { MessageScreen } from "@/components/MessageScreen";
import { BACK } from "@/lib/transitions";

/** Something failed while rendering a screen (database down, a bug): retry or go home. */
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessageScreen
      label={t.screens.errorLabel}
      title={t.screens.errorHeading}
      actions={
        <>
          <PillButton variant="ink" onClick={() => retry()}>
            {t.screens.retry}
          </PillButton>
          <PillButton variant="outline" href="/" transitionTypes={BACK}>
            {t.screens.backToDial}
          </PillButton>
        </>
      }
    >
      {t.screens.errorBody}
    </MessageScreen>
  );
}
