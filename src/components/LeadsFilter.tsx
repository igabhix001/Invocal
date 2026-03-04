import { useState } from "react";
import { Search, Filter, Tag, List, Brain, CalendarDays, Activity } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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
  sourceFilter?: string;
  onSourceFilterChange?: (value: string) => void;
  aiScoreRange?: [number | null, number | null];
  onAiScoreRangeChange?: (range: [number | null, number | null]) => void;
  sentimentRange?: [number | null, number | null];
  onSentimentRangeChange?: (range: [number | null, number | null]) => void;
  dateRange?: [Date | null, Date | null];
  onDateRangeChange?: (range: [Date | null, Date | null]) => void;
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
  sourceFilter,
  onSourceFilterChange,
  aiScoreRange,
  onAiScoreRangeChange,
  sentimentRange,
  onSentimentRangeChange,
  dateRange,
  onDateRangeChange,
}: LeadsFilterProps) => {
  const [scoreMin, setScoreMin] = useState<string>(aiScoreRange?.[0]?.toString() || "");
  const [scoreMax, setScoreMax] = useState<string>(aiScoreRange?.[1]?.toString() || "");
  const [sentMin, setSentMin] = useState<string>(sentimentRange?.[0]?.toString() || "");
  const [sentMax, setSentMax] = useState<string>(sentimentRange?.[1]?.toString() || "");

  const hasScoreFilter = aiScoreRange && (aiScoreRange[0] != null || aiScoreRange[1] != null);
  const hasSentimentFilter = sentimentRange && (sentimentRange[0] != null || sentimentRange[1] != null);
  const hasDateFilter = dateRange && (dateRange[0] != null || dateRange[1] != null);

  const applyScoreFilter = () => {
    const min = scoreMin ? parseInt(scoreMin, 10) : null;
    const max = scoreMax ? parseInt(scoreMax, 10) : null;
    onAiScoreRangeChange?.([min, max]);
  };

  const clearScoreFilter = () => {
    setScoreMin("");
    setScoreMax("");
    onAiScoreRangeChange?.([null, null]);
  };

  const applySentimentFilter = () => {
    const min = sentMin ? parseInt(sentMin, 10) : null;
    const max = sentMax ? parseInt(sentMax, 10) : null;
    onSentimentRangeChange?.([min, max]);
  };

  const clearSentimentFilter = () => {
    setSentMin("");
    setSentMax("");
    onSentimentRangeChange?.([null, null]);
  };

  return (
    <div className="flex items-center gap-2 flex-1 flex-wrap">
      <div className="relative flex-1 max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search contacts..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 h-8 text-xs"
        />
      </div>

      <Select value={statusFilter} onValueChange={onStatusFilterChange}>
        <SelectTrigger className="w-[140px] h-8 text-xs">
          <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          <SelectItem value="Waiting">Waiting</SelectItem>
          <SelectItem value="Calling...">Calling</SelectItem>
          <SelectItem value="Called">Called</SelectItem>
          <SelectItem value="Failed">Failed</SelectItem>
        </SelectContent>
      </Select>

      <Select value={consentFilter} onValueChange={onConsentFilterChange}>
        <SelectTrigger className="w-[130px] h-8 text-xs">
          <SelectValue placeholder="Consent" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Consent</SelectItem>
          <SelectItem value="true">Consented</SelectItem>
          <SelectItem value="false">No Consent</SelectItem>
        </SelectContent>
      </Select>

      {onSourceFilterChange && (
        <Select value={sourceFilter || "all"} onValueChange={onSourceFilterChange}>
          <SelectTrigger className="w-[150px] h-9 text-sm">
            <Filter className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="ai_agent">AI Agent</SelectItem>
            <SelectItem value="manual">Manual</SelectItem>
            <SelectItem value="csv">CSV Import</SelectItem>
            <SelectItem value="booked">Booked (Calendar)</SelectItem>
          </SelectContent>
        </Select>
      )}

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

      {/* AI Score Range Filter */}
      {onAiScoreRangeChange && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("h-9 gap-1.5 text-sm", hasScoreFilter && "border-primary text-primary")}>
              <Brain className="h-3.5 w-3.5" />
              {hasScoreFilter ? `Score: ${aiScoreRange![0] ?? "0"}–${aiScoreRange![1] ?? "100"}` : "AI Score"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-3" align="start">
            <div className="space-y-3">
              <p className="text-xs font-medium">AI Score Range</p>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Min"
                  className="h-8 text-xs"
                  value={scoreMin}
                  onChange={(e) => setScoreMin(e.target.value)}
                />
                <span className="text-xs text-muted-foreground">—</span>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Max"
                  className="h-8 text-xs"
                  value={scoreMax}
                  onChange={(e) => setScoreMax(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="h-7 text-xs flex-1" onClick={applyScoreFilter}>Apply</Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearScoreFilter}>Clear</Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* Sentiment Range Filter */}
      {onSentimentRangeChange && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("h-9 gap-1.5 text-sm", hasSentimentFilter && "border-primary text-primary")}>
              <Activity className="h-3.5 w-3.5" />
              {hasSentimentFilter ? `Sentiment: ${sentimentRange![0] ?? "0"}–${sentimentRange![1] ?? "100"}` : "Sentiment"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-3" align="start">
            <div className="space-y-3">
              <p className="text-xs font-medium">Sentiment Range</p>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Min"
                  className="h-8 text-xs"
                  value={sentMin}
                  onChange={(e) => setSentMin(e.target.value)}
                />
                <span className="text-xs text-muted-foreground">—</span>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Max"
                  className="h-8 text-xs"
                  value={sentMax}
                  onChange={(e) => setSentMax(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="h-7 text-xs flex-1" onClick={applySentimentFilter}>Apply</Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearSentimentFilter}>Clear</Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* Date Range Filter */}
      {onDateRangeChange && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("h-9 gap-1.5 text-sm", hasDateFilter && "border-primary text-primary")}>
              <CalendarDays className="h-3.5 w-3.5" />
              {hasDateFilter
                ? `${dateRange![0] ? format(dateRange![0], "MMM d") : "…"} – ${dateRange![1] ? format(dateRange![1], "MMM d") : "…"}`
                : "Created Date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="start">
            <div className="space-y-3">
              <p className="text-xs font-medium">Filter by created date</p>
              <div className="flex gap-3">
                <div>
                  <p className="text-[10px] text-muted-foreground mb-1">From</p>
                  <Calendar
                    mode="single"
                    selected={dateRange?.[0] || undefined}
                    onSelect={(d) => onDateRangeChange([d || null, dateRange?.[1] || null])}
                    className={cn("p-2 pointer-events-auto")}
                  />
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground mb-1">To</p>
                  <Calendar
                    mode="single"
                    selected={dateRange?.[1] || undefined}
                    onSelect={(d) => onDateRangeChange([dateRange?.[0] || null, d || null])}
                    className={cn("p-2 pointer-events-auto")}
                  />
                </div>
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-xs w-full" onClick={() => onDateRangeChange([null, null])}>
                Clear dates
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
};

export default LeadsFilter;
