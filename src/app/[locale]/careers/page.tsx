import { permanentRedirect } from "next/navigation";

/**
 * No job board: careers pages exist per business only (/careers/[slug]).
 * The old address goes to the business site.
 */
export default function Page() {
  permanentRedirect("/");
}
