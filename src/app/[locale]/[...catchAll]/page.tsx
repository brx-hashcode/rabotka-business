import { notFound } from "next/navigation";

/**
 * Any path no page has: the 404 page in the root layout (not-found.tsx),
 * with the site's look and language, instead of Next's bare one.
 */
export default function UnknownPage() {
  notFound();
}
