import type { Metadata } from "next";
import { PillButton } from "@/components/Buttons";
import { MessageScreen } from "@/components/MessageScreen";
import { BACK } from "@/lib/transitions";

export const metadata: Metadata = { title: "Introuvable — Ma caféothèque" };

/** A bad link, or a recipe that is gone (or someone's private draft). */
export default function NotFound() {
  return (
    <MessageScreen
      label="ERREUR 404"
      title="Introuvable"
      actions={
        <PillButton variant="ink" href="/" transitionTypes={BACK}>
          Retour au cadran
        </PillButton>
      }
    >
      Cette page n’existe pas, ou cette partition n’est plus sur la portée.
    </MessageScreen>
  );
}
