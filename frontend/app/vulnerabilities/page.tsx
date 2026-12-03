import RecordBrowser from "@/components/record-browser";

export default function VulnerabilitiesPage() {
  return (
    <RecordBrowser
      title="Vulnerability Intelligence"
      subtitle="Known exploited vulnerabilities from the CISA KEV catalogue."
      fixedKind="vulnerability"
    />
  );
}