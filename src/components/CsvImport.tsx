import { useRef } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

interface CsvImportProps {
  onImport: (leads: Lead[]) => void;
}

const parseCsvLine = (line: string): string[] => {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

const CsvImport = ({ onImport }: CsvImportProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        toast.error("CSV must have a header row and at least one data row.");
        return;
      }

      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ""));

      const firstNameIdx = headers.findIndex((h) => h.includes("first"));
      const lastNameIdx = headers.findIndex((h) => h.includes("last"));
      const phoneIdx = headers.findIndex((h) => h.includes("phone"));
      const reasonIdx = headers.findIndex((h) => h.includes("reason"));
      const consentIdx = headers.findIndex((h) => h.includes("consent"));

      if (firstNameIdx === -1 || phoneIdx === -1) {
        toast.error("CSV must have at least 'First Name' and 'Phone' columns.");
        return;
      }

      const leads: Lead[] = lines.slice(1).map((line, i) => {
        const cols = parseCsvLine(line);
        return {
          id: Date.now() + i,
          firstName: cols[firstNameIdx] || "",
          lastName: lastNameIdx >= 0 ? cols[lastNameIdx] || "" : "",
          phone: cols[phoneIdx] || "",
          reason: reasonIdx >= 0 ? cols[reasonIdx] || "" : "",
          consent: consentIdx >= 0 ? cols[consentIdx]?.toUpperCase() === "TRUE" : true,
          status: "Waiting to be called",
          reached: "",
          interested: "",
          timePreference: "",
          followUp: "",
          note: "",
        };
      });

      onImport(leads);
      toast.success(`Imported ${leads.length} leads from CSV`);
    };
    reader.readAsText(file);
    // Reset input
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={handleFile}
      />
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-4 w-4" />
        Import CSV
      </Button>
    </>
  );
};

export default CsvImport;
