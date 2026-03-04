import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Flame, Calendar, Star, ThumbsUp, PhoneForwarded, Phone, ExternalLink } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";

interface WarmLead {
  id: string;
  first_name: string;
  last_name: string | null;
  phone: string;
  email: string | null;
  status: string;
  ai_score: number | null;
  interested: string | null;
  company_name: string | null;
  reasons: string[];
}

const WarmLeads = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Fetch leads
  const { data: leads, isLoading: leadsLoading } = useQuery({
    queryKey: ["warm-leads-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("id, first_name, last_name, phone, email, status, ai_score, interested, company_name")
        .order("ai_score", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch bookings (lead IDs with bookings)
  const { data: bookingLeadIds } = useQuery({
    queryKey: ["warm-leads-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calendar_events")
        .select("booked_by_lead_id")
        .eq("is_booking", true)
        .not("booked_by_lead_id", "is", null);
      if (error) throw error;
      return new Set((data || []).map(e => e.booked_by_lead_id));
    },
    enabled: !!user,
  });

  // Fetch warm transfer lead IDs from audit logs
  const { data: transferLeadIds } = useQuery({
    queryKey: ["warm-leads-transfers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("target")
        .ilike("action", "%warm transfer%")
        .not("target", "is", null);
      if (error) throw error;
      return new Set((data || []).map(a => a.target));
    },
    enabled: !!user,
  });

  const warmLeads = useMemo(() => {
    if (!leads) return [];
    const bookings = bookingLeadIds || new Set<string>();
    const transfers = transferLeadIds || new Set<string>();

    const result: WarmLead[] = [];

    for (const lead of leads) {
      const reasons: string[] = [];

      if (lead.ai_score != null && lead.ai_score >= 70) reasons.push("High AI Score");
      if (lead.interested?.toLowerCase() === "yes") reasons.push("Interested");
      if (bookings.has(lead.id)) reasons.push("Has Booking");
      if (transfers.has(lead.id)) reasons.push("Live Transfer");

      if (reasons.length > 0) {
        result.push({ ...lead, reasons });
      }
    }

    // Sort by number of reasons (more = warmer), then AI score
    result.sort((a, b) => {
      if (b.reasons.length !== a.reasons.length) return b.reasons.length - a.reasons.length;
      return (b.ai_score ?? 0) - (a.ai_score ?? 0);
    });

    return result;
  }, [leads, bookingLeadIds, transferLeadIds]);

  const isLoading = leadsLoading;

  const reasonIcon: Record<string, typeof Star> = {
    "High AI Score": Star,
    "Interested": ThumbsUp,
    "Has Booking": Calendar,
    "Live Transfer": PhoneForwarded,
  };

  const reasonColor: Record<string, string> = {
    "High AI Score": "bg-yellow-500/10 text-yellow-700 border-yellow-500/30",
    "Interested": "bg-green-500/10 text-green-700 border-green-500/30",
    "Has Booking": "bg-blue-500/10 text-blue-700 border-blue-500/30",
    "Live Transfer": "bg-orange-500/10 text-orange-700 border-orange-500/30",
  };

  const statCounts = useMemo(() => {
    const counts = { highScore: 0, interested: 0, booked: 0, transferred: 0 };
    for (const lead of warmLeads) {
      if (lead.reasons.includes("High AI Score")) counts.highScore++;
      if (lead.reasons.includes("Interested")) counts.interested++;
      if (lead.reasons.includes("Has Booking")) counts.booked++;
      if (lead.reasons.includes("Live Transfer")) counts.transferred++;
    }
    return counts;
  }, [warmLeads]);

  return (
    <DashboardLayout title="Warm Leads" subtitle={`${warmLeads.length} leads showing buying signals`}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Warm", value: warmLeads.length, icon: Flame, color: "text-orange-500" },
            { label: "High AI Score", value: statCounts.highScore, icon: Star, color: "text-yellow-500" },
            { label: "Interested", value: statCounts.interested, icon: ThumbsUp, color: "text-green-500" },
            { label: "Has Booking", value: statCounts.booked, icon: Calendar, color: "text-blue-500" },
            { label: "Live Transfer", value: statCounts.transferred, icon: PhoneForwarded, color: "text-orange-500" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                    <s.icon className={`h-4 w-4 ${s.color}`} />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">{s.label}</p>
                    <p className="text-xl font-bold font-display">{s.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : warmLeads.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Flame className="h-10 w-10 mx-auto text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No warm leads yet</p>
                <p className="text-xs text-muted-foreground">
                  Leads with high AI scores, marked interested, bookings, or live transfers will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>AI Score</TableHead>
                      <TableHead>Warm Signals</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {warmLeads.map((lead, idx) => (
                      <TableRow
                        key={lead.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => navigate(`/leads/${lead.id}`)}
                      >
                        <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                        <TableCell className="font-medium">
                          {lead.first_name} {lead.last_name || ""}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{lead.phone}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{lead.company_name || "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{lead.status}</Badge>
                        </TableCell>
                        <TableCell>
                          {lead.ai_score != null ? (
                            <span className={`text-sm font-semibold ${lead.ai_score >= 80 ? "text-green-600" : lead.ai_score >= 70 ? "text-yellow-600" : "text-muted-foreground"}`}>
                              {lead.ai_score}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {lead.reasons.map((r) => {
                              const Icon = reasonIcon[r] || Flame;
                              return (
                                <Badge key={r} variant="outline" className={`text-[10px] gap-1 ${reasonColor[r] || ""}`}>
                                  <Icon className="h-3 w-3" />
                                  {r}
                                </Badge>
                              );
                            })}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); navigate(`/leads/${lead.id}`); }}>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default WarmLeads;
