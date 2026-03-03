import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Lead } from "@/components/LeadsTable";
import { toast } from "sonner";

interface CsvImportProps {
  onImport: (leads: Omit<Lead, "id">[]) => void;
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

const LEAD_FIELDS = [
  { key: "firstName", label: "First Name", required: true },
  { key: "lastName", label: "Last Name" },
  { key: "phone", label: "Phone", required: true },
  { key: "reason", label: "Reason" },
  { key: "consent", label: "Consent" },
  { key: "status", label: "Status" },
  { key: "reached", label: "Reached" },
  { key: "interested", label: "Interested" },
  { key: "timePreference", label: "Time Preference" },
  { key: "followUp", label: "Follow Up" },
  { key: "note", label: "Note" },
] as const;

const SKIP = "__skip__";

const CsvImport = ({ onImport }: CsvImportProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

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

      const headers = parseCsvLine(lines[0]);
      const rows = lines.slice(1).map(parseCsvLine);
      setCsvHeaders(headers);
      setCsvRows(rows);

      // Auto-map by fuzzy match
      const autoMap: Record<string, string> = {};
      LEAD_FIELDS.forEach((f) => {
        const lower = f.label.toLowerCase().replace(/\s+/g, "");
        const match = headers.findIndex((h) => h.toLowerCase().replace(/\s+/g, "").includes(lower) || h.toLowerCase().replace(/\s+/g, "").includes(f.key.toLowerCase()));
        autoMap[f.key] = match >= 0 ? String(match) : SKIP;
      });
      setMapping(autoMap);
      setOpen(true);
    };
    reader.readAsText(file);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleConfirm = () => {
    if (mapping.firstName === SKIP || mapping.phone === SKIP) {
      toast.error("First Name and Phone are required mappings.");
      return;
    }

    const leads: Omit<Lead, "id">[] = csvRows.map((cols) => {
      const get = (key: string) => {
        const idx = mapping[key];
        if (!idx || idx === SKIP) return "";
        return cols[Number(idx)] || "";
      };
      return {
        firstName: get("firstName"),
        lastName: get("lastName"),
        phone: get("phone"),
        reason: get("reason"),
        consent: get("consent") ? get("consent").toUpperCase() === "TRUE" : true,
        status: get("status") || "Waiting to be called",
        reached: get("reached"),
        interested: get("interested"),
        timePreference: get("timePreference"),
        followUp: get("followUp"),
        note: get("note"),
      };
    });

    onImport(leads);
    setOpen(false);
    setCsvHeaders([]);
    setCsvRows([]);
    setMapping({});
  };

  const previewRows = csvRows.slice(0, 3);

  return (
    <>
      <input ref={inputRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
      <Button variant="outline" size="sm" className="gap-2" onClick={() => inputRef.current?.click()}>
        <Upload className="h-4 w-4" />
        Import CSV
      </Button>

      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setCsvHeaders([]); setCsvRows([]); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Map CSV Columns</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Match your CSV columns to lead fields. {csvRows.length} rows detected.</p>

          <div className="space-y-3 max-h-[50vh] overflow-auto">
            {LEAD_FIELDS.map((f) => (
              <div key={f.key} className="flex items-center gap-3">
                <Label className="w-32 text-right text-sm shrink-0">
                  {f.label}{"required" in f && f.required && <span className="text-destructive ml-0.5">*</span>}
                </Label>
                <Select value={mapping[f.key] || SKIP} onValueChange={(v) => setMapping((prev) => ({ ...prev, [f.key]: v }))}>
                  <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SKIP}>— Skip —</SelectItem>
                    {csvHeaders.map((h, i) => (
                      <SelectItem key={i} value={String(i)}>{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>

          {previewRows.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-medium text-muted-foreground mb-1">Preview (first 3 rows)</p>
              <div className="overflow-auto rounded border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {LEAD_FIELDS.filter((f) => mapping[f.key] !== SKIP).map((f) => (
                        <TableHead key={f.key} className="text-xs whitespace-nowrap">{f.label}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row, ri) => (
                      <TableRow key={ri}>
                        {LEAD_FIELDS.filter((f) => mapping[f.key] !== SKIP).map((f) => (
                          <TableCell key={f.key} className="text-xs py-1">{row[Number(mapping[f.key])] || ""}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleConfirm}>Import {csvRows.length} Rows</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CsvImport;
