import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Settings2, Plus, Trash2, ChevronUp, ChevronDown, GripVertical } from "lucide-react";
import type { ColumnDef } from "@/components/ColumnVisibilityToggle";

interface ManageFieldsDialogProps {
  columns: ColumnDef[];
  visible: Set<string>;
  onChange: (visible: Set<string>) => void;
  /** Column display order (array of keys). If provided, reordering is enabled. */
  columnOrder?: string[];
  onColumnOrderChange?: (order: string[]) => void;
  /** If provided, enables creating/deleting custom fields */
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

  // Build ordered list of columns for display
  const orderedColumns = columnOrder
    ? columnOrder.map(key => columns.find(c => c.key === key)).filter(Boolean) as ColumnDef[]
    : columns;

  // Also include any columns not in the order (safety)
  if (columnOrder) {
    const orderSet = new Set(columnOrder);
    columns.forEach(c => {
      if (!orderSet.has(c.key)) orderedColumns.push(c);
    });
  }

  const canReorder = !!columnOrder && !!onColumnOrderChange;

  const moveField = (key: string, direction: "up" | "down") => {
    if (!columnOrder || !onColumnOrderChange) return;
    const idx = columnOrder.indexOf(key);
    if (idx === -1) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= columnOrder.length) return;
    const newOrder = [...columnOrder];
    [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
    onColumnOrderChange(newOrder);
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
        <p className="text-sm text-muted-foreground">Toggle fields on or off and reorder them using the arrows.</p>
        
        <div className="space-y-0.5 max-h-[350px] overflow-y-auto pr-1">
          {orderedColumns.map((col, idx) => (
            <div
              key={col.key}
              className="flex items-center gap-1.5 px-2 py-2 rounded-md hover:bg-accent/50 transition-colors group"
            >
              {canReorder && (
                <div className="flex flex-col gap-0">
                  <button
                    className="text-muted-foreground/50 hover:text-foreground disabled:opacity-20 transition-colors p-0 h-3.5"
                    disabled={idx === 0}
                    onClick={() => moveField(col.key, "up")}
                    title="Move up"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="text-muted-foreground/50 hover:text-foreground disabled:opacity-20 transition-colors p-0 h-3.5"
                    disabled={idx === orderedColumns.length - 1}
                    onClick={() => moveField(col.key, "down")}
                    title="Move down"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <span className="text-sm font-medium flex-1">{col.label}</span>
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
              className="flex items-center justify-between px-3 py-2.5 rounded-md hover:bg-accent/50 transition-colors"
            >
              <span className="text-sm font-medium text-primary">{cf.name}</span>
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
              onChange(
                new Set(
                  columns.filter((c) => c.defaultVisible !== false).map((c) => c.key)
                )
              );
              // Also reset order
              if (onColumnOrderChange) {
                onColumnOrderChange(columns.map(c => c.key));
              }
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
