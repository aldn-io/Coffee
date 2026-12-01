import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { HomeLoader } from "./HomeLoader";

/** The home page: the grinder dial, with the add-coffee screen right under it (app/Home.tsx). */
export default function HomePage() {
  return (
    <Suspense fallback={<Screen fit="fixed" />}>
      <HomeLoader view="dial" />
    </Suspense>
  );
}
