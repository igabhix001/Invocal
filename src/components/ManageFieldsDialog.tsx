import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Settings2, Plus, Trash2 } from "lucide-react";
import type { ColumnDef } from "@/components/ColumnVisibilityToggle";

interface ManageFieldsDialogProps {
  columns: ColumnDef[];
  visible: Set<string>;
  onChange: (visible: Set<string>) => void;
  columnOrder?: string[];
  onColumnOrderChange?: (order: string[]) => void;
  customFields?: { id: string; name: string }[];
  onAddCustomField?: (name: string) => void;
  onDeleteCustomField?: (id: string) => void;
}

const ManageFieldsDialog = ({ columns, visible, onChange, columnOrder, onColumnOrderChange, customFields, onAddCustomField, onDeleteCustomField }: ManageFieldsDialogProps) => {
  const [newFieldName, setNewFieldName] = useState("");

  const toggleField = (key: string) => {
    const next = new Set(visible);
    if (next.has(key)) {
      if (next.size > 1) next.delete(key);
    } else {
      next.add(key);
    }
    onChange(next);
  };

  const handleAddField = () => {
    if (newFieldName.trim() && onAddCustomField) {
      onAddCustomField(newFieldName.trim());
      setNewFieldName("");
    }
  };

  // Build ordered list
  const orderedColumns = columnOrder
    ? columnOrder.map(key => columns.find(c => c.key === key)).filter(Boolean) as ColumnDef[]
    : columns;

  if (columnOrder) {
    const orderSet = new Set(columnOrder);
    columns.forEach(c => {
      if (!orderSet.has(c.key)) orderedColumns.push(c);
    });
  }

  const canReorder = !!columnOrder && !!onColumnOrderChange;

  const moveToPosition = (key: string, newPos: number) => {
    if (!columnOrder || !onColumnOrderChange) return;
    const clamped = Math.max(1, Math.min(newPos, columnOrder.length));
    const filtered = columnOrder.filter(k => k !== key);
    filtered.splice(clamped - 1, 0, key);
    onColumnOrderChange(filtered);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" title="Manage Fields">
          <Settings2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-muted-foreground" />
            Manage Fields
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Toggle fields and set their position number to reorder.</p>

        <div className="space-y-0.5 max-h-[400px] overflow-y-auto pr-1">
          {/* Header row */}
          {canReorder && (
            <div className="flex items-center gap-2 px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              <span className="w-10 text-center">#</span>
              <span className="flex-1">Field</span>
              <span className="w-10 text-center">Show</span>
            </div>
          )}

          {orderedColumns.map((col, idx) => (
            <div
              key={col.key}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent/50 transition-colors"
            >
              {canReorder && (
                <Input
                  type="number"
                  min={1}
                  max={orderedColumns.length}
                  value={idx + 1}
                  className="w-10 h-7 text-xs text-center px-1 tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) moveToPosition(col.key, val);
                  }}
                />
              )}
              <span className="text-sm font-medium flex-1 truncate">{col.label}</span>
              <Switch
                checked={visible.has(col.key)}
                onCheckedChange={() => toggleField(col.key)}
              />
            </div>
          ))}

          {/* Custom fields */}
          {customFields && customFields.map((cf) => (
            <div
              key={cf.id}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent/50 transition-colors"
            >
              {canReorder && <span className="w-10" />}
              <span className="text-sm font-medium text-primary flex-1 truncate">{cf.name}</span>
              <div className="flex items-center gap-2">
                <Switch
                  checked={visible.has(`custom_${cf.id}`)}
                  onCheckedChange={() => toggleField(`custom_${cf.id}`)}
                />
                {onDeleteCustomField && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive"
                    onClick={(e) => { e.stopPropagation(); onDeleteCustomField(cf.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add custom field */}
        {onAddCustomField && (
          <div className="flex gap-2 pt-2 border-t">
            <Input
              value={newFieldName}
              onChange={(e) => setNewFieldName(e.target.value)}
              placeholder="New custom field name..."
              className="flex-1 h-9 text-sm"
              onKeyDown={(e) => e.key === "Enter" && handleAddField()}
            />
            <Button size="sm" className="h-9" onClick={handleAddField} disabled={!newFieldName.trim()}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>
        )}

        <div className="flex gap-2 pt-2 border-t">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              const all = new Set(columns.map((c) => c.key));
              if (customFields) customFields.forEach(cf => all.add(`custom_${cf.id}`));
              onChange(all);
            }}
          >
            Show All
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              onChange(new Set(columns.filter((c) => c.defaultVisible !== false).map((c) => c.key)));
              if (onColumnOrderChange) onColumnOrderChange(columns.map(c => c.key));
            }}
          >
            Reset Defaults
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ManageFieldsDialog;
