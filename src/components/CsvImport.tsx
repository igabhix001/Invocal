import { useRef, useState } from "react";
import { Upload, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface CsvImportProps {
  listId: string;
  onComplete: () => void;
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
  { key: "firstName", label: "First Name", column: "first_name", required: true },
  { key: "lastName", label: "Last Name", column: "last_name" },
  { key: "phone", label: "Phone", column: "phone", required: true },
  { key: "email", label: "Email", column: "email" },
  { key: "childName", label: "Child Name", column: "child_name" },
  { key: "childAge", label: "Child Age", column: "child_age" },
  { key: "childGender", label: "Child Gender", column: "child_gender" },
  { key: "city", label: "City", column: "city" },
  { key: "state", label: "State", column: "state" },
  { key: "address", label: "Address", column: "address" },
  { key: "reason", label: "Reason", column: "reason" },
  { key: "consent", label: "Consent", column: "consent" },
  { key: "status", label: "Status", column: "status" },
  { key: "reached", label: "Reached", column: "reached" },
  { key: "interested", label: "Interested", column: "interested" },
  { key: "timePreference", label: "Time Preference", column: "time_preference" },
  { key: "followUp", label: "Follow Up", column: "follow_up" },
  { key: "note", label: "Note", column: "note" },
  { key: "source", label: "Source", column: "source" },
  { key: "companyName", label: "Company Name", column: "company_name" },
  { key: "title", label: "Title", column: "title" },
  { key: "website", label: "Website", column: "website" },
  { key: "companyType", label: "Company Type", column: "company_type" },
  { key: "companyState", label: "Company State", column: "company_state" },
  { key: "linkedinUrl", label: "LinkedIn URL", column: "linkedin_url" },
  { key: "directPhone2", label: "Direct Phone 2", column: "direct_phone_2" },
] as const;

const SKIP = "__skip__";

const normalizePhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return "+1" + digits;
  if (digits.length === 11 && digits.startsWith("1")) return "+" + digits;
  if (digits.length > 10 && !digits.startsWith("+")) return "+" + digits;
  return raw.startsWith("+") ? raw : "+" + digits;
};

const isValidPhone = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
};

const CsvImport = ({ listId, onComplete }: CsvImportProps) => {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [customFields, setCustomFields] = useState<{ csvIndex: number; name: string; enabled: boolean }[]>([]);
  const [importing, setImporting] = useState(false);
  const [validationWarnings, setValidationWarnings] = useState<{ duplicates: number; invalidPhones: number; duplicateRows: Set<number> }>({ duplicates: 0, invalidPhones: 0, duplicateRows: new Set() });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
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

      // Auto-map standard fields
      const autoMap: Record<string, string> = {};
      const mappedIndices = new Set<number>();

      LEAD_FIELDS.forEach((f) => {
        const lower = f.label.toLowerCase().replace(/\s+/g, "");
        const colName = f.column.toLowerCase();
        const match = headers.findIndex(
          (h) => {
            const norm = h.toLowerCase().replace(/\s+/g, "");
            const snake = h.toLowerCase().trim();
            return norm === lower ||
              norm.includes(lower) ||
              norm === f.key.toLowerCase() ||
              norm.includes(f.key.toLowerCase()) ||
              snake === colName ||
              snake.includes(colName);
          }
        );
        if (match >= 0) {
          autoMap[f.key] = String(match);
          mappedIndices.add(match);
        } else {
          autoMap[f.key] = SKIP;
        }
      });
      setMapping(autoMap);

      // Detect unmapped columns as custom field candidates
      const extras = headers
        .map((h, i) => ({ csvIndex: i, name: h, enabled: true }))
        .filter((_, i) => !mappedIndices.has(i));
      setCustomFields(extras);
      setValidationWarnings({ duplicates: 0, invalidPhones: 0, duplicateRows: new Set() });

      setOpen(true);

      // Run validation after dialog opens
      const phoneIdx = autoMap.phone !== SKIP ? Number(autoMap.phone) : -1;
      if (phoneIdx >= 0) {
        // Check for invalid phones in CSV
        let invalidCount = 0;
        rows.forEach((row) => {
          const phone = row[phoneIdx] || "";
          if (phone && !isValidPhone(phone)) invalidCount++;
        });

        // Check for duplicates against existing leads
        const csvPhones = rows.map((row) => normalizePhone(row[phoneIdx] || "")).filter(Boolean);
        const uniquePhones = [...new Set(csvPhones)];
        let dupCount = 0;
        const dupRows = new Set<number>();

        if (uniquePhones.length > 0) {
          // Query existing leads for matching phones (check in batches)
          const BATCH = 100;
          const existingPhones = new Set<string>();
          for (let i = 0; i < uniquePhones.length; i += BATCH) {
            const batch = uniquePhones.slice(i, i + BATCH);
            const { data } = await supabase.from("leads").select("phone").in("phone", batch);
            (data || []).forEach((d) => existingPhones.add(d.phone));
          }
          rows.forEach((row, idx) => {
            const normalized = normalizePhone(row[phoneIdx] || "");
            if (existingPhones.has(normalized)) {
              dupCount++;
              dupRows.add(idx);
            }
          });
        }

        // Also check for intra-CSV duplicates
        const seenInCsv = new Set<string>();
        rows.forEach((row, idx) => {
          const normalized = normalizePhone(row[phoneIdx] || "");
          if (seenInCsv.has(normalized)) {
            dupCount++;
            dupRows.add(idx);
          }
          seenInCsv.add(normalized);
        });

        setValidationWarnings({ duplicates: dupCount, invalidPhones: invalidCount, duplicateRows: dupRows });
      }
    };
    reader.readAsText(file);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleConfirm = async () => {
    if (!user) return;
    if (mapping.firstName === SKIP || mapping.phone === SKIP) {
      toast.error("First Name and Phone are required mappings.");
      return;
    }

    setImporting(true);
    try {
      const get = (row: string[], key: string) => {
        const idx = mapping[key];
        if (!idx || idx === SKIP) return "";
        return row[Number(idx)] || "";
      };

      // Filter out duplicate rows if user chose to skip them
      const rowsToImport = csvRows.filter((_, idx) => !validationWarnings.duplicateRows.has(idx));

      // 1. Create leads with normalized phones
      const leadsToInsert = rowsToImport.map((cols) => {
        const rawPhone = get(cols, "phone");
        return {
          first_name: get(cols, "firstName"),
          last_name: get(cols, "lastName"),
          phone: isValidPhone(rawPhone) ? normalizePhone(rawPhone) : rawPhone,
          email: get(cols, "email"),
          child_name: get(cols, "childName"),
          child_age: get(cols, "childAge"),
          child_gender: get(cols, "childGender"),
          city: get(cols, "city"),
          state: get(cols, "state"),
          address: get(cols, "address"),
          company_name: get(cols, "companyName"),
          title: get(cols, "title"),
          website: get(cols, "website"),
          company_type: get(cols, "companyType"),
          company_state: get(cols, "companyState"),
          linkedin_url: get(cols, "linkedinUrl"),
          direct_phone_2: get(cols, "directPhone2"),
          reason: get(cols, "reason"),
          consent: get(cols, "consent") ? get(cols, "consent").toUpperCase() === "TRUE" : true,
          status: get(cols, "status") || "Waiting",
          reached: get(cols, "reached"),
          interested: get(cols, "interested"),
          time_preference: get(cols, "timePreference"),
          follow_up: get(cols, "followUp"),
          note: get(cols, "note"),
          source: get(cols, "source") || "csv_upload",
          user_id: user.id,
        };
      });

      const { data: insertedLeads, error: leadsErr } = await supabase
        .from("leads")
        .insert(leadsToInsert)
        .select("id");
      if (leadsErr) throw leadsErr;

      // 2. Create list_members
      const membersToInsert = (insertedLeads || []).map((l) => ({
        list_id: listId,
        lead_id: l.id,
      }));
      const { data: insertedMembers, error: membersErr } = await supabase
        .from("list_members")
        .insert(membersToInsert)
        .select("id");
      if (membersErr) throw membersErr;

      // 3. Handle custom fields
      const enabledCustom = customFields.filter((cf) => cf.enabled);
      // Deduplicate by field name (keep first occurrence) to avoid upsert conflicts
      const seenNames = new Set<string>();
      const dedupedCustom = enabledCustom.filter((cf) => {
        if (seenNames.has(cf.name)) return false;
        seenNames.add(cf.name);
        return true;
      });
      if (dedupedCustom.length > 0 && insertedMembers) {
        // Create custom field definitions
        const fieldsToInsert = dedupedCustom.map((cf, i) => ({
          list_id: listId,
          field_name: cf.name,
          field_order: i,
        }));

        const { data: createdFields, error: fieldsErr } = await supabase
          .from("list_custom_fields")
          .upsert(fieldsToInsert, { onConflict: "list_id,field_name" })
          .select("id, field_name");
        if (fieldsErr) throw fieldsErr;

        // Create custom values for each member
        const fieldMap = new Map((createdFields || []).map((f) => [f.field_name, f.id]));
        const valuesToInsert: { list_member_id: string; field_id: string; value: string }[] = [];

        insertedMembers.forEach((member, rowIdx) => {
          const seenFieldIds = new Set<string>();
          dedupedCustom.forEach((cf) => {
            const fieldId = fieldMap.get(cf.name);
            if (fieldId && !seenFieldIds.has(fieldId)) {
              seenFieldIds.add(fieldId);
              valuesToInsert.push({
                list_member_id: member.id,
                field_id: fieldId,
                value: csvRows[rowIdx]?.[cf.csvIndex] || "",
              });
            }
          });
        });

        if (valuesToInsert.length > 0) {
          const { error: valsErr } = await supabase
            .from("list_member_custom_values")
            .insert(valuesToInsert);
          if (valsErr) throw valsErr;
        }
      }

      toast.success(`Imported ${insertedLeads?.length || 0} contacts`);
      setOpen(false);
      setCsvHeaders([]);
      setCsvRows([]);
      setMapping({});
      setCustomFields([]);
      onComplete();
    } catch (err: any) {
      toast.error(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const previewRows = csvRows.slice(0, 3);

  const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = '/templates/contacts-template.csv';
    link.download = 'contacts-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Template downloaded! Fill it out and import.");
  };

  return (
    <>
      <input ref={inputRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
      <Button variant="outline" size="sm" className="gap-2" onClick={() => inputRef.current?.click()}>
        <Upload className="h-4 w-4" />
        Import CSV
      </Button>

      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setCsvHeaders([]); setCsvRows([]); setCustomFields([]); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Map CSV Columns</DialogTitle>
            <DialogDescription>
              {csvRows.length} rows detected. Match your CSV columns to contact fields.
            </DialogDescription>
          </DialogHeader>

          {/* Download Template Alert */}
          <Alert className="bg-muted/50">
            <FileText className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span className="text-sm">Need a template? Download our standard CSV format.</span>
              <Button variant="outline" size="sm" className="ml-2 gap-1" onClick={downloadTemplate}>
                <Download className="h-3 w-3" />
                Template
              </Button>
            </AlertDescription>
          </Alert>

          {/* Validation warnings */}
          {(validationWarnings.duplicates > 0 || validationWarnings.invalidPhones > 0) && (
            <div className="rounded-lg border border-[hsl(var(--status-warning,45_93%_47%))]/30 bg-[hsl(var(--status-warning,45_93%_47%))]/5 p-3 space-y-1">
              <p className="text-sm font-medium text-[hsl(var(--status-warning,45_93%_47%))]">⚠️ Validation Warnings</p>
              {validationWarnings.duplicates > 0 && (
                <p className="text-xs text-muted-foreground">
                  <strong>{validationWarnings.duplicates}</strong> duplicate phone numbers found (will be skipped on import).
                </p>
              )}
              {validationWarnings.invalidPhones > 0 && (
                <p className="text-xs text-muted-foreground">
                  <strong>{validationWarnings.invalidPhones}</strong> rows have invalid phone numbers. Phones will be auto-formatted to E.164 where possible.
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Standard Fields</p>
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

          {customFields.length > 0 && (
            <div className="space-y-3 border-t pt-4 mt-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Extra Columns → Custom Fields</p>
              <p className="text-xs text-muted-foreground">These CSV columns don't match standard fields. Enable them to save as custom fields on this list.</p>
              {customFields.map((cf, i) => (
                <div key={cf.csvIndex} className="flex items-center gap-3">
                  <Checkbox
                    checked={cf.enabled}
                    onCheckedChange={(v) =>
                      setCustomFields((prev) => prev.map((x, j) => j === i ? { ...x, enabled: !!v } : x))
                    }
                  />
                  <Input
                    value={cf.name}
                    onChange={(e) =>
                      setCustomFields((prev) => prev.map((x, j) => j === i ? { ...x, name: e.target.value } : x))
                    }
                    className="flex-1 h-8"
                  />
                  <span className="text-xs text-muted-foreground shrink-0">from "{csvHeaders[cf.csvIndex]}"</span>
                </div>
              ))}
            </div>
          )}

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
                      {customFields.filter(cf => cf.enabled).map(cf => (
                        <TableHead key={cf.csvIndex} className="text-xs whitespace-nowrap text-primary">{cf.name}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row, ri) => (
                      <TableRow key={ri}>
                        {LEAD_FIELDS.filter((f) => mapping[f.key] !== SKIP).map((f) => (
                          <TableCell key={f.key} className="text-xs py-1">{row[Number(mapping[f.key])] || ""}</TableCell>
                        ))}
                        {customFields.filter(cf => cf.enabled).map(cf => (
                          <TableCell key={cf.csvIndex} className="text-xs py-1">{row[cf.csvIndex] || ""}</TableCell>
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
            <Button onClick={handleConfirm} disabled={importing}>
              {importing ? "Importing..." : `Import ${csvRows.length} Rows`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CsvImport;
