import type { Metadata } from "next";
import { t } from "@/i18n";
import { PillButton } from "@/components/Buttons";
import { MessageScreen } from "@/components/MessageScreen";
import { BACK } from "@/lib/transitions";

export const metadata: Metadata = { title: t.titles.notFound };

/** A bad link, or a recipe that is gone (or someone's private draft). */
export default function NotFound() {
  return (
    <MessageScreen
      label={t.screens.notFoundLabel}
      title={t.screens.notFoundHeading}
      actions={
        <PillButton variant="ink" href="/" transitionTypes={BACK}>
          {t.screens.backToDial}
        </PillButton>
      }
    >
      {t.screens.notFoundBody}
    </MessageScreen>
  );
}
