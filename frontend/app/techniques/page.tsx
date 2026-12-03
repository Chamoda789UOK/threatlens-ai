import RecordBrowser from "@/components/record-browser";

export default function TechniquesPage() {
  return (
    <RecordBrowser
      title="Attack Techniques"
      subtitle="MITRE ATT&CK techniques and sub-techniques. Filter by tactic."
      fixedKind="technique"
    />
  );
}