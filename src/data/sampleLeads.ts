import type { Lead } from "@/components/LeadsTable";

const defaults = { email: "", companyName: "", title: "", website: "", companyType: "", companyState: "", linkedinUrl: "", directPhone2: "" };

export const sampleLeads: Lead[] = [
  { ...defaults, id: "s1", firstName: "Ed", lastName: "Hill", phone: "+4917XXX", reason: "G-Wagon Test drive", consent: true, status: "Waiting", reached: "", interested: "", timePreference: "", followUp: "", note: "" },
  { ...defaults, id: "s2", firstName: "Will", lastName: "Smith", phone: "+4915XXX", reason: "A to Z car cleaning service", consent: true, status: "Waiting", reached: "", interested: "", timePreference: "", followUp: "", note: "" },
  { ...defaults, id: "s3", firstName: "Bryan", lastName: "Johnson", phone: "+4915XXX", reason: "Longevity friendly car", consent: true, status: "Waiting", reached: "", interested: "", timePreference: "", followUp: "", note: "" },
  { ...defaults, id: "s4", firstName: "Lucas", lastName: "Jones", phone: "+4969XXX", reason: "Tire rotation booking", consent: true, status: "Called", reached: "Yes", interested: "Yes", timePreference: "Morning", followUp: "2026-03-10", note: "Scheduled" },
  { ...defaults, id: "s5", firstName: "Ava", lastName: "Anderson", phone: "+4969XXX", reason: "Service follow-up", consent: true, status: "Called", reached: "Yes", interested: "Yes", timePreference: "", followUp: "", note: "" },
];
