import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Columns } from "lucide-react";

export interface ColumnDef {
  key: string;
  label: string;
  defaultVisible?: boolean;
}

interface ColumnVisibilityToggleProps {
  columns: ColumnDef[];
  visible: Set<string>;
  onChange: (visible: Set<string>) => void;
  minimalSet?: string[];
}

const ColumnVisibilityToggle = ({ columns, visible, onChange, minimalSet }: ColumnVisibilityToggleProps) => {
  const toggleColumn = (key: string) => {
    const next = new Set(visible);
    if (next.has(key)) {
      if (next.size > 1) next.delete(key);
    } else {
      next.add(key);
    }
    onChange(next);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground">
          <Columns className="h-3.5 w-3.5" /> Columns ({visible.size}/{columns.length})
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-52 p-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium">Toggle columns</span>
          <div className="flex gap-1">
            <Button
              variant="ghost" size="sm" className="h-5 text-[10px] px-1.5"
              onClick={() => onChange(new Set(columns.map(c => c.key)))}
            >
              All
            </Button>
            {minimalSet && (
              <Button
                variant="ghost" size="sm" className="h-5 text-[10px] px-1.5"
                onClick={() => onChange(new Set(minimalSet))}
              >
                Minimal
              </Button>
            )}
          </div>
        </div>
        <div className="space-y-0.5 max-h-64 overflow-y-auto">
          {columns.map(col => (
            <label key={col.key} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-accent/50 cursor-pointer text-xs">
              <Checkbox
                checked={visible.has(col.key)}
                onCheckedChange={() => toggleColumn(col.key)}
                className="h-3.5 w-3.5"
              />
              {col.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default ColumnVisibilityToggle;

export function useColumnVisibility(columns: ColumnDef[]) {
  const [visible, setVisible] = useState<Set<string>>(
    () => new Set(columns.filter(c => c.defaultVisible !== false).map(c => c.key))
  );
  return { visible, setVisible, isVisible: (key: string) => visible.has(key) };
}
