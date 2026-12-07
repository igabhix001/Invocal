import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { resolveTenantFromDomain, getEdgeFunctionBaseUrl } from "@/lib/tenantResolver";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { format, addDays } from "date-fns";
import { toast } from "sonner";

interface BookingBranding {
  brand_name: string | null;
  logo_url: string | null;
  accent_color: string | null;
  support_email: string | null;
}

const SLOT_DURATION = 30;

const BookingPage = () => {
  const { userId } = useParams<{ userId: string }>();
  const [slots, setSlots] = useState<{ date: string; start: string; end: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string } | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState(false);
  const [bookedDetails, setBookedDetails] = useState<any>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [error, setError] = useState("");
  const [branding, setBranding] = useState<BookingBranding | null>(null);

  // Fetch branding for the user's sub-account
  useEffect(() => {
    if (!userId) return;
    // Try to find the user's sub-account and fetch branding
    const fetchBranding = async () => {
      try {
        const { data: members } = await supabase
          .from("sub_account_members")
          .select("sub_account_id")
          .eq("user_id", userId)
          .limit(1);
        if (members && members.length > 0) {
          const tenant = await resolveTenantFromDomain(members[0].sub_account_id);
          if (tenant) {
            setBranding({
              brand_name: tenant.brandName,
              logo_url: tenant.logoUrl,
              accent_color: tenant.primaryColor,
              support_email: tenant.supportEmail,
            });
          }
        }
      } catch (brandErr) {
        console.debug("Booking branding lookup skipped:", brandErr);
      }
    };
    fetchBranding();
  }, [userId]);

  const brandName = branding?.brand_name || "Book an Appointment";

  const fetchSlots = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");

    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + weekOffset * 7);
      const dateStr = format(startDate, "yyyy-MM-dd");

      const { data, error: fnErr } = await supabase.functions.invoke("check-availability", {
        body: { user_id: userId, date: dateStr, days_ahead: 7 },
      });

      if (fnErr) throw fnErr;
      setSlots(data?.slots || []);
    } catch (err: any) {
      setError("Unable to load availability. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userId, weekOffset]);

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  const availableDates = [...new Set(slots.map(s => s.date))];
  const slotsForDate = selectedDate ? slots.filter(s => s.date === selectedDate) : [];

  useEffect(() => {
    if (availableDates.length > 0 && !selectedDate) {
      setSelectedDate(availableDates[0]);
    }
  }, [availableDates, selectedDate]);

  const handleBook = async () => {
    if (!selectedSlot || !name.trim() || !phone.trim() || !userId) return;

    setBooking(true);
    try {
      // Create or resolve lead via Edge Function (works safely for unauthenticated public visitors under strict RLS)
      let resolvedLeadId: string | undefined;
      const fnBase = getEdgeFunctionBaseUrl();
      if (fnBase) {
        const leadRes = await fetch(`${fnBase}/create-lead`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
          },
          body: JSON.stringify({
            firstName: name.split(" ")[0] || name,
            lastName: name.split(" ").slice(1).join(" ") || "",
            phone,
            userId,
            status: "Waiting",
            source: "booking_page",
            reason: "Booked appointment via booking page",
          }),
        });
        const leadJson = await leadRes.json().catch(() => ({}));
        resolvedLeadId = leadJson?.lead?.id || leadJson?.leadId || undefined;
      }

      // Book the appointment
      const { data, error: bookErr } = await supabase.functions.invoke("book-appointment", {
        body: {
          user_id: userId,
          lead_id: resolvedLeadId,
          date: selectedDate,
          start_time: selectedSlot.start,
          title: `Appointment with ${name}`,
          source: "booking_page",
        },
      });

      if (bookErr) throw bookErr;
      if (data?.error) {
        if (data.code === "CONFLICT") {
          toast.error("This slot was just taken. Please choose another.");
          fetchSlots();
          return;
        }
        throw new Error(data.error);
      }

      setBooked(true);
      setBookedDetails({ date: selectedDate, time: selectedSlot.start, name });
      toast.success("Appointment booked!");
    } catch (err: any) {
      toast.error(err.message || "Booking failed");
    } finally {
      setBooking(false);
    }
  };

  if (booked && bookedDetails) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center space-y-4">
            <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
            <h2 className="text-2xl font-bold">Appointment Booked!</h2>
            <div className="space-y-2 text-muted-foreground">
              <p className="text-lg">{format(new Date(bookedDetails.date), "EEEE, MMMM d, yyyy")}</p>
              <p className="text-lg font-medium text-foreground">{bookedDetails.time} ({SLOT_DURATION} min)</p>
            </div>
            <p className="text-sm text-muted-foreground pt-4">You'll receive a confirmation shortly. See you then!</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const startOfRange = new Date();
  startOfRange.setDate(startOfRange.getDate() + weekOffset * 7);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="flex items-center gap-3 mb-1">
            {branding?.logo_url && (
              <img src={branding.logo_url} alt={brandName} className="h-8 w-8 rounded-lg object-contain" />
            )}
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              {brandName}
            </CardTitle>
          </div>
          <p className="text-sm text-muted-foreground">Select a date and time for your {SLOT_DURATION}-minute appointment</p>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <p className="text-destructive text-center py-8">{error}</p>
          ) : (
            <>
              {/* Week navigation */}
              <div className="flex items-center justify-between">
                <Button variant="ghost" size="sm" disabled={weekOffset <= 0} onClick={() => { setWeekOffset(w => w - 1); setSelectedDate(""); setSelectedSlot(null); }}>
                  <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                </Button>
                <span className="text-sm font-medium">
                  {format(startOfRange, "MMM d")} – {format(addDays(startOfRange, 6), "MMM d, yyyy")}
                </span>
                <Button variant="ghost" size="sm" onClick={() => { setWeekOffset(w => w + 1); setSelectedDate(""); setSelectedSlot(null); }}>
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>

              {/* Date selector */}
              <div className="flex gap-2 overflow-auto pb-2">
                {availableDates.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-4">No available slots this week. Try the next week.</p>
                ) : (
                  availableDates.map(date => (
                    <Button
                      key={date}
                      variant={selectedDate === date ? "default" : "outline"}
                      size="sm"
                      className="min-w-[100px] flex-col h-auto py-2"
                      onClick={() => { setSelectedDate(date); setSelectedSlot(null); }}
                    >
                      <span className="text-xs">{format(new Date(date + "T12:00:00"), "EEE")}</span>
                      <span className="text-sm font-bold">{format(new Date(date + "T12:00:00"), "MMM d")}</span>
                    </Button>
                  ))
                )}
              </div>

              {/* Time slots */}
              {selectedDate && (
                <div>
                  <p className="text-sm font-medium mb-2 flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    Available Times for {format(new Date(selectedDate + "T12:00:00"), "EEEE, MMM d")}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slotsForDate.length === 0 ? (
                      <p className="col-span-full text-muted-foreground text-sm">No slots available on this date</p>
                    ) : (
                      slotsForDate.map(slot => (
                        <Button
                          key={`${slot.start}-${slot.end}`}
                          variant={selectedSlot?.start === slot.start ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedSlot(slot)}
                        >
                          {slot.start}
                        </Button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Contact info + book */}
              {selectedSlot && (
                <div className="space-y-4 border-t pt-4">
                  <p className="text-sm font-medium">Your Information</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Full Name</Label>
                      <Input value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Phone Number</Label>
                      <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="(555) 123-4567" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      <Badge variant="secondary" className="mr-2">{SLOT_DURATION} min</Badge>
                      {format(new Date(selectedDate + "T12:00:00"), "EEE, MMM d")} at {selectedSlot.start}
                    </div>
                    <Button onClick={handleBook} disabled={booking || !name.trim() || !phone.trim()}>
                      {booking ? "Booking..." : "Confirm Booking"}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default BookingPage;
