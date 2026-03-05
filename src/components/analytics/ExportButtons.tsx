import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download, FileText, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

interface ExportButtonsProps {
  leads: any[];
  calls: any[];
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function toCsv(rows: Record<string, any>[], columns: { key: string; label: string }[]) {
  const header = columns.map(c => `"${c.label}"`).join(",");
  const body = rows.map(row =>
    columns.map(c => {
      const val = row[c.key] ?? "";
      return `"${String(val).replace(/"/g, '""')}"`;
    }).join(",")
  ).join("\n");
  return header + "\n" + body;
}

const leadColumns = [
  { key: "first_name", label: "First Name" },
  { key: "last_name", label: "Last Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "status", label: "Status" },
  { key: "source", label: "Source" },
  { key: "reached", label: "Reached" },
  { key: "interested", label: "Interested" },
  { key: "company_name", label: "Company" },
  { key: "created_at", label: "Created" },
];

const callColumns = [
  { key: "created_at", label: "Date" },
  { key: "direction", label: "Direction" },
  { key: "from_number", label: "From" },
  { key: "to_number", label: "To" },
  { key: "duration_seconds", label: "Duration (s)" },
  { key: "disposition", label: "Disposition" },
  { key: "detected_intent", label: "Intent" },
  { key: "cost", label: "Cost" },
  { key: "agent_name", label: "Agent" },
  { key: "call_status", label: "Status" },
  { key: "user_sentiment", label: "Sentiment" },
];

function generatePdfHtml(title: string, rows: Record<string, any>[], columns: { key: string; label: string }[]) {
  const headerRow = columns.map(c => `<th style="border:1px solid #ddd;padding:6px 8px;background:#f5f5f5;font-size:11px;text-align:left">${c.label}</th>`).join("");
  const bodyRows = rows.slice(0, 500).map(row =>
    "<tr>" + columns.map(c => `<td style="border:1px solid #eee;padding:4px 8px;font-size:10px">${row[c.key] ?? ""}</td>`).join("") + "</tr>"
  ).join("");

  return `<!DOCTYPE html><html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;margin:20px}h1{font-size:18px;margin-bottom:4px}p{font-size:11px;color:#666;margin-bottom:12px}table{border-collapse:collapse;width:100%}</style></head><body>
    <h1>${title}</h1><p>Exported on ${new Date().toLocaleDateString()} • ${rows.length} records</p>
    <table><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table>
    ${rows.length > 500 ? `<p style="margin-top:8px">Showing first 500 of ${rows.length} records</p>` : ""}
    <script>window.onload=function(){window.print()}</script></body></html>`;
}

const ExportButtons = ({ leads, calls }: ExportButtonsProps) => {
  const [exporting, setExporting] = useState(false);

  const exportCsv = (type: "leads" | "calls") => {
    setExporting(true);
    try {
      const data = type === "leads" ? leads : calls;
      const cols = type === "leads" ? leadColumns : callColumns;
      const csv = toCsv(data, cols);
      downloadFile(csv, `${type}_export_${new Date().toISOString().slice(0, 10)}.csv`, "text/csv");
      toast.success(`Exported ${data.length} ${type}`);
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = (type: "leads" | "calls") => {
    setExporting(true);
    try {
      const data = type === "leads" ? leads : calls;
      const cols = type === "leads" ? leadColumns : callColumns;
      const title = type === "leads" ? "Leads Report" : "Call History Report";
      const html = generatePdfHtml(title, data, cols);
      const win = window.open("", "_blank");
      if (win) {
        win.document.write(html);
        win.document.close();
      }
      toast.success(`PDF report generated for ${data.length} ${type}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" disabled={exporting}>
          <Download className="h-4 w-4 mr-1" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportCsv("leads")}>
          <FileSpreadsheet className="h-4 w-4 mr-2" /> Leads CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportCsv("calls")}>
          <FileSpreadsheet className="h-4 w-4 mr-2" /> Calls CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportPdf("leads")}>
          <FileText className="h-4 w-4 mr-2" /> Leads PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportPdf("calls")}>
          <FileText className="h-4 w-4 mr-2" /> Calls PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportButtons;
