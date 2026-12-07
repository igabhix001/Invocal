import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Edit, MapPin, Clock, Save, Building2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Center {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
}

interface TimeSlot {
  time: string;
  label: string;
}

interface OrientationTimings {
  weekday_slots: TimeSlot[];
  weekend_slots: TimeSlot[];
  duration_minutes: number;
}

const OrganizationSettings = () => {
  const queryClient = useQueryClient();
  const [centerDialogOpen, setCenterDialogOpen] = useState(false);
  const [timingDialogOpen, setTimingDialogOpen] = useState(false);
  const [editingCenter, setEditingCenter] = useState<Center | null>(null);

  // Fetch centers (prefers generic 'call_centers', falls back to legacy 'thinkright_centers')
  const { data: centersData, isLoading: centersLoading } = useQuery({
    queryKey: ["call-centers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["call_centers", "thinkright_centers"]);
      
      if (error) throw error;
      const row = data?.find((r) => r.key === "call_centers") || data?.find((r) => r.key === "thinkright_centers");
      return row?.value ? JSON.parse(row.value) as Center[] : [];
    },
  });

  // Fetch default center
  const { data: defaultCenterId } = useQuery({
    queryKey: ["default-center"],
    queryFn: async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "default_center_id")
        .maybeSingle();
      return data?.value || "";
    },
  });

  // Fetch session/orientation timings (prefers 'session_timings', falls back to 'orientation_timings')
  const { data: timingsData } = useQuery({
    queryKey: ["session-timings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["session_timings", "orientation_timings"]);
      
      if (error) throw error;
      const row = data?.find((r) => r.key === "session_timings") || data?.find((r) => r.key === "orientation_timings");
      return row?.value ? JSON.parse(row.value) as OrientationTimings : null;
    },
  });

  // Save centers mutation
  const saveCentersMutation = useMutation({
    mutationFn: async (centers: Center[]) => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user?.id;

      const { error } = await supabase
        .from("app_settings")
        .upsert([
          { key: "call_centers", value: JSON.stringify(centers), updated_by: userId },
          { key: "thinkright_centers", value: JSON.stringify(centers), updated_by: userId },
        ]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["call-centers"] });
      toast.success("Centers updated successfully");
      setCenterDialogOpen(false);
      setEditingCenter(null);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update centers");
    },
  });

  // Set default center mutation
  const setDefaultCenterMutation = useMutation({
    mutationFn: async (centerId: string) => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user?.id;

      const { error } = await supabase
        .from("app_settings")
        .upsert({
          key: "default_center_id",
          value: centerId,
          updated_by: userId,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["default-center"] });
      toast.success("Default center updated");
    },
  });

  // Save timings mutation
  const saveTimingsMutation = useMutation({
    mutationFn: async (timings: OrientationTimings) => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user?.id;

      const { error } = await supabase
        .from("app_settings")
        .upsert([
          { key: "session_timings", value: JSON.stringify(timings), updated_by: userId },
          { key: "orientation_timings", value: JSON.stringify(timings), updated_by: userId },
        ]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session-timings"] });
      toast.success("Orientation timings updated");
      setTimingDialogOpen(false);
    },
  });

  const handleAddCenter = (center: Center) => {
    const centers = centersData || [];
    saveCentersMutation.mutate([...centers, center]);
  };

  const handleUpdateCenter = (center: Center) => {
    const centers = centersData || [];
    const updated = centers.map(c => c.id === center.id ? center : c);
    saveCentersMutation.mutate(updated);
  };

  const handleDeleteCenter = (centerId: string) => {
    if (!confirm("Are you sure you want to delete this center?")) return;
    const centers = centersData || [];
    saveCentersMutation.mutate(centers.filter(c => c.id !== centerId));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Organization & Branch Settings</h1>
          <p className="text-muted-foreground">
            Manage organization centers, branch locations, orientation timings, and AI agent routing
          </p>
        </div>

        <Tabs defaultValue="centers" className="space-y-4">
          <TabsList>
            <TabsTrigger value="centers" className="gap-2">
              <Building2 className="h-4 w-4" />
              Branch Locations
            </TabsTrigger>
            <TabsTrigger value="timings" className="gap-2">
              <Clock className="h-4 w-4" />
              Orientation Timings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="centers" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Branch & Center Locations</CardTitle>
                    <CardDescription>
                      Manage your organization center locations. The AI agent will auto-select the center based on lead's city.
                    </CardDescription>
                  </div>
                  <Dialog open={centerDialogOpen} onOpenChange={setCenterDialogOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={() => setEditingCenter(null)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Center
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>
                          {editingCenter ? "Edit Center" : "Add New Center"}
                        </DialogTitle>
                        <DialogDescription>
                          Add a new branch center location. This will be used by the AI agent when talking to leads.
                        </DialogDescription>
                      </DialogHeader>
                      <CenterForm
                        center={editingCenter}
                        onSubmit={(center) => {
                          if (editingCenter) {
                            handleUpdateCenter(center);
                          } else {
                            handleAddCenter(center);
                          }
                        }}
                        onCancel={() => {
                          setCenterDialogOpen(false);
                          setEditingCenter(null);
                        }}
                      />
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {centersLoading ? (
                  <p>Loading centers...</p>
                ) : !centersData || centersData.length === 0 ? (
                  <div className="text-center py-12">
                    <MapPin className="mx-auto h-12 w-12 text-muted-foreground" />
                    <p className="mt-4 text-muted-foreground">No centers configured yet</p>
                    <p className="text-sm text-muted-foreground">Add your first branch center location</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Center Name</TableHead>
                        <TableHead>City</TableHead>
                        <TableHead>Address</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Default</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {centersData.map((center) => (
                        <TableRow key={center.id}>
                          <TableCell className="font-medium">{center.name}</TableCell>
                          <TableCell>{center.city}</TableCell>
                          <TableCell className="max-w-xs truncate">{center.address}</TableCell>
                          <TableCell>{center.phone}</TableCell>
                          <TableCell>{center.email}</TableCell>
                          <TableCell>
                            {defaultCenterId === center.id ? (
                              <Badge variant="default">Default</Badge>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDefaultCenterMutation.mutate(center.id)}
                              >
                                Set Default
                              </Button>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCenter(center);
                                setCenterDialogOpen(true);
                              }}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteCenter(center.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="timings" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Orientation Timings</CardTitle>
                    <CardDescription>
                      Configure available time slots for orientation appointments. The AI agent will offer these times to prospects.
                    </CardDescription>
                  </div>
                  <Dialog open={timingDialogOpen} onOpenChange={setTimingDialogOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Timings
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl">
                      <DialogHeader>
                        <DialogTitle>Edit Orientation Timings</DialogTitle>
                        <DialogDescription>
                          Configure weekday and weekend time slots for orientations
                        </DialogDescription>
                      </DialogHeader>
                      {timingsData && (
                        <TimingsForm
                          timings={timingsData}
                          onSubmit={(timings) => saveTimingsMutation.mutate(timings)}
                          onCancel={() => setTimingDialogOpen(false)}
                        />
                      )}
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {timingsData && (
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Weekday Slots
                      </h3>
                      <div className="space-y-2">
                        {timingsData.weekday_slots.map((slot, idx) => (
                          <div key={idx} className="flex items-center gap-2 p-2 bg-muted rounded">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span>{slot.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Weekend Slots
                      </h3>
                      <div className="space-y-2">
                        {timingsData.weekend_slots.map((slot, idx) => (
                          <div key={idx} className="flex items-center gap-2 p-2 bg-muted rounded">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span>{slot.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-4 p-4 bg-muted rounded">
                  <p className="text-sm">
                    <strong>Duration:</strong> {timingsData?.duration_minutes || 90} minutes per orientation
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

// Center Form Component
const CenterForm = ({
  center,
  onSubmit,
  onCancel,
}: {
  center: Center | null;
  onSubmit: (center: Center) => void;
  onCancel: () => void;
}) => {
  const [formData, setFormData] = useState<Center>(
    center || {
      id: `center_${Date.now()}`,
      name: "",
      city: "",
      address: "",
      phone: "",
      email: "",
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.city || !formData.address) {
      toast.error("Please fill in all required fields");
      return;
    }
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Center Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Downtown Branch"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">City *</Label>
          <Input
            id="city"
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
            placeholder="New York"
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Address *</Label>
        <Textarea
          id="address"
          value={formData.address}
          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          placeholder="123 Main Street, Suite 400"
          required
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+1 (555) 000-0000"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="branch@example.com"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          <Save className="mr-2 h-4 w-4" />
          Save Center
        </Button>
      </div>
    </form>
  );
};

// Timings Form Component
const TimingsForm = ({
  timings,
  onSubmit,
  onCancel,
}: {
  timings: OrientationTimings;
  onSubmit: (timings: OrientationTimings) => void;
  onCancel: () => void;
}) => {
  const [formData, setFormData] = useState<OrientationTimings>(timings);

  const addSlot = (type: "weekday" | "weekend") => {
    const key = type === "weekday" ? "weekday_slots" : "weekend_slots";
    setFormData({
      ...formData,
      [key]: [...formData[key], { time: "10:00", label: "10:00 AM" }],
    });
  };

  const removeSlot = (type: "weekday" | "weekend", index: number) => {
    const key = type === "weekday" ? "weekday_slots" : "weekend_slots";
    setFormData({
      ...formData,
      [key]: formData[key].filter((_, i) => i !== index),
    });
  };

  const updateSlot = (type: "weekday" | "weekend", index: number, field: "time" | "label", value: string) => {
    const key = type === "weekday" ? "weekday_slots" : "weekend_slots";
    const slots = [...formData[key]];
    slots[index] = { ...slots[index], [field]: value };
    setFormData({ ...formData, [key]: slots });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(formData);
      }}
      className="space-y-6"
    >
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label>Weekday Slots</Label>
            <Button type="button" size="sm" onClick={() => addSlot("weekday")}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-2">
            {formData.weekday_slots.map((slot, idx) => (
              <div key={idx} className="flex gap-2">
                <Input
                  value={slot.time}
                  onChange={(e) => updateSlot("weekday", idx, "time", e.target.value)}
                  placeholder="14:00"
                  className="w-24"
                />
                <Input
                  value={slot.label}
                  onChange={(e) => updateSlot("weekday", idx, "label", e.target.value)}
                  placeholder="2:00 PM"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeSlot("weekday", idx)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <Label>Weekend Slots</Label>
            <Button type="button" size="sm" onClick={() => addSlot("weekend")}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-2">
            {formData.weekend_slots.map((slot, idx) => (
              <div key={idx} className="flex gap-2">
                <Input
                  value={slot.time}
                  onChange={(e) => updateSlot("weekend", idx, "time", e.target.value)}
                  placeholder="14:00"
                  className="w-24"
                />
                <Input
                  value={slot.label}
                  onChange={(e) => updateSlot("weekend", idx, "label", e.target.value)}
                  placeholder="2:00 PM"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeSlot("weekend", idx)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="duration">Orientation Duration (minutes)</Label>
        <Input
          id="duration"
          type="number"
          value={formData.duration_minutes}
          onChange={(e) =>
            setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 90 })
          }
          min="30"
          max="180"
        />
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          <Save className="mr-2 h-4 w-4" />
          Save Timings
        </Button>
      </div>
    </form>
  );
};

export default OrganizationSettings;
