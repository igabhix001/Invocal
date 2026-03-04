import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Settings2 } from "lucide-react";
import type { ColumnDef } from "@/components/ColumnVisibilityToggle";

interface ManageFieldsDialogProps {
  columns: ColumnDef[];
  visible: Set<string>;
  onChange: (visible: Set<string>) => void;
}

const ManageFieldsDialog = ({ columns, visible, onChange }: ManageFieldsDialogProps) => {
  const toggleField = (key: string) => {
    const next = new Set(visible);
    if (next.has(key)) {
      if (next.size > 1) next.delete(key);
    } else {
      next.add(key);
    }
    onChange(next);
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
        <div className="space-y-1 max-h-[400px] overflow-y-auto pr-1">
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
        </div>
        <div className="flex gap-2 pt-2 border-t">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onChange(new Set(columns.map((c) => c.key)))}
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
