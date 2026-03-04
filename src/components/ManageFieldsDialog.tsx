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
  /** If provided, enables creating/deleting custom fields */
  customFields?: { id: string; name: string }[];
  onAddCustomField?: (name: string) => void;
  onDeleteCustomField?: (id: string) => void;
}

const ManageFieldsDialog = ({ columns, visible, onChange, customFields, onAddCustomField, onDeleteCustomField }: ManageFieldsDialogProps) => {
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
        <p className="text-sm text-muted-foreground">Toggle fields on or off to control which columns appear in this view.</p>
        
        <div className="space-y-1 max-h-[350px] overflow-y-auto pr-1">
          {columns.map((col) => (
            <label
              key={col.key}
              className="flex items-center justify-between px-3 py-2.5 rounded-md hover:bg-accent/50 cursor-pointer transition-colors"
            >
              <span className="text-sm font-medium">{col.label}</span>
              <Switch
                checked={visible.has(col.key)}
                onCheckedChange={() => toggleField(col.key)}
              />
            </label>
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
            onClick={() =>
              onChange(
                new Set(
                  columns.filter((c) => c.defaultVisible !== false).map((c) => c.key)
                )
              )
            }
          >
            Reset Defaults
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ManageFieldsDialog;
