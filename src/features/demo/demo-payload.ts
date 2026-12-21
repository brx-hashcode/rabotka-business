import type { DemoRequestInput } from "#/lib/api/public-controller";
import { dialCode } from "#/lib/phone";

/**
 * What the backend takes (CreateDemoRequestDto), field by field: it refuses
 * any other, so the form's own names (the `botCheck` trap) never go as they
 * are. Empty optional fields are left out.
 */
export function demoPayload(v: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  country: string;
  companySize: string;
  interests: string[];
  message: string;
  botCheck: string;
}): DemoRequestInput {
  return {
    firstName: v.firstName,
    lastName: v.lastName,
    email: v.email,
    phone: `${dialCode(v.country)} ${v.phone}`,
    company: v.company,
    jobTitle: v.jobTitle || undefined,
    country: v.country,
    companySize: v.companySize || undefined,
    interests: v.interests,
    message: v.message || undefined,
    // The trap, under the name the backend knows: only a bot fills it.
    website: v.botCheck || undefined,
  };
}
