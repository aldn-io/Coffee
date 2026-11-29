"use client";

import { useEffect } from "react";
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
      label="ERREUR"
      title="Renversé"
      actions={
        <>
          <PillButton variant="ink" onClick={() => retry()}>
            Réessayer
          </PillButton>
          <PillButton variant="outline" href="/" transitionTypes={BACK}>
            Retour au cadran
          </PillButton>
        </>
      }
    >
      Quelque chose s’est mal passé en préparant cet écran. Réessaie dans un instant.
    </MessageScreen>
  );
}
