import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Tag, Plus } from "lucide-react";

export interface TagInfo {
  id: string;
  name: string;
  color: string;
}

interface LeadTagPickerProps {
  assignedTags: TagInfo[];
  allTags: TagInfo[];
  onToggleTag: (tagId: string, assigned: boolean) => void;
}

const colorMap: Record<string, string> = {
  blue: "bg-blue-500/15 text-blue-600 border-blue-500/20",
  red: "bg-red-500/15 text-red-600 border-red-500/20",
  green: "bg-green-500/15 text-green-600 border-green-500/20",
  yellow: "bg-yellow-500/15 text-yellow-700 border-yellow-500/20",
  purple: "bg-purple-500/15 text-purple-600 border-purple-500/20",
  pink: "bg-pink-500/15 text-pink-600 border-pink-500/20",
  orange: "bg-orange-500/15 text-orange-600 border-orange-500/20",
  gray: "bg-muted text-muted-foreground border-border",
};

const getColorClass = (color: string) => colorMap[color] || colorMap.blue;

const LeadTagPicker = ({ assignedTags, allTags, onToggleTag }: LeadTagPickerProps) => {
  const assignedIds = new Set(assignedTags.map(t => t.id));

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {assignedTags.map(tag => (
        <span
          key={tag.id}
          className={`text-[10px] px-1.5 py-0.5 rounded border ${getColorClass(tag.color)}`}
        >
          {tag.name}
        </span>
      ))}
      <Popover>
        <PopoverTrigger asChild>
          <button className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
            <Plus className="h-3 w-3" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-2" align="start">
          <p className="text-xs font-medium text-muted-foreground mb-2">Assign tags</p>
          {allTags.length === 0 && (
            <p className="text-xs text-muted-foreground">No tags yet. Create one on the Tags page.</p>
          )}
          <div className="space-y-1 max-h-48 overflow-auto">
            {allTags.map(tag => (
              <label key={tag.id} className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-accent cursor-pointer text-xs">
                <Checkbox
                  checked={assignedIds.has(tag.id)}
                  onCheckedChange={(checked) => onToggleTag(tag.id, !!checked)}
                  className="h-3.5 w-3.5"
                />
                <span className={`px-1.5 py-0.5 rounded border text-[10px] ${getColorClass(tag.color)}`}>
                  {tag.name}
                </span>
              </label>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default LeadTagPicker;
export { getColorClass };
