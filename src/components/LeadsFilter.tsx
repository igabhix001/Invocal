import { Search, Filter, Tag, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface TagOption {
  id: string;
  name: string;
  color: string;
}

export interface ListOption {
  id: string;
  name: string;
}

interface LeadsFilterProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  consentFilter: string;
  onConsentFilterChange: (value: string) => void;
  tagFilter?: string;
  onTagFilterChange?: (value: string) => void;
  availableTags?: TagOption[];
  listFilter?: string;
  onListFilterChange?: (value: string) => void;
  availableLists?: ListOption[];
}

const LeadsFilter = ({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  consentFilter,
  onConsentFilterChange,
  tagFilter,
  onTagFilterChange,
  availableTags,
  listFilter,
  onListFilterChange,
  availableLists,
}: LeadsFilterProps) => {
  return (
    <div className="flex items-center gap-3 flex-1 flex-wrap">
      <div className="relative flex-1 max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search contacts..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 h-9 text-sm"
        />
      </div>

      <Select value={statusFilter} onValueChange={onStatusFilterChange}>
        <SelectTrigger className="w-[160px] h-9 text-sm">
          <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          <SelectItem value="Waiting to be called">Waiting</SelectItem>
          <SelectItem value="Calling...">Calling</SelectItem>
          <SelectItem value="Called">Called</SelectItem>
          <SelectItem value="Failed">Failed</SelectItem>
        </SelectContent>
      </Select>

      <Select value={consentFilter} onValueChange={onConsentFilterChange}>
        <SelectTrigger className="w-[140px] h-9 text-sm">
          <SelectValue placeholder="Consent" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Consent</SelectItem>
          <SelectItem value="true">Consented</SelectItem>
          <SelectItem value="false">No Consent</SelectItem>
        </SelectContent>
      </Select>

      {onListFilterChange && availableLists && availableLists.length > 0 && (
        <Select value={listFilter || "all"} onValueChange={onListFilterChange}>
          <SelectTrigger className="w-[160px] h-9 text-sm">
            <List className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue placeholder="List" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Lists</SelectItem>
            {availableLists.map(l => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {onTagFilterChange && availableTags && availableTags.length > 0 && (
        <Select value={tagFilter || "all"} onValueChange={onTagFilterChange}>
          <SelectTrigger className="w-[140px] h-9 text-sm">
            <Tag className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue placeholder="Tag" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tags</SelectItem>
            {availableTags.map(t => (
              <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
};

export default LeadsFilter;
