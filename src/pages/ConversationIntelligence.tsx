import { useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
  LineChart, Line, CartesianGrid, AreaChart, Area,
} from "recharts";
import { Brain, TrendingUp, MessageSquare, Smile, Frown, Meh, Clock } from "lucide-react";

const COLORS = ["hsl(145 63% 42%)", "hsl(45 93% 47%)", "hsl(0 84% 60%)", "hsl(220 70% 55%)", "hsl(270 60% 55%)", "hsl(30 90% 50%)"];
const SENTIMENT_COLORS: Record<string, string> = {
  Positive: "hsl(145 63% 42%)",
  "Very Positive": "hsl(145 63% 32%)",
  "Somewhat Positive": "hsl(145 63% 52%)",
  Neutral: "hsl(45 93% 47%)",
  "Somewhat Negative": "hsl(30 90% 50%)",
  Negative: "hsl(0 84% 60%)",
  Unknown: "hsl(220 14% 60%)",
};

const ConversationIntelligence = () => {
  const { data: calls, isLoading } = useQuery({
    queryKey: ["conv-intel-calls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calls")
        .select("created_at, duration_seconds, sentiment_score, user_sentiment, detected_intent, disposition, call_successful, transcript, direction, cost, e2e_latency_ms, end_reason")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });

  const allCalls = useMemo(() => calls || [], [calls]);

  // Sentiment over time (weekly buckets)
  const sentimentTrend = useMemo(() => {
    const buckets: Record<string, { week: string; avgSentiment: number; count: number; total: number }> = {};
    allCalls.filter(c => c.sentiment_score != null).forEach(c => {
      const d = new Date(c.created_at);
      const weekStart = new Date(d); weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toISOString().slice(0, 10);
      if (!buckets[key]) buckets[key] = { week: key, avgSentiment: 0, count: 0, total: 0 };
      buckets[key].total += c.sentiment_score!;
      buckets[key].count++;
    });
    return Object.values(buckets).map(b => ({ ...b, avgSentiment: Math.round(b.total / b.count) })).sort((a, b) => a.week.localeCompare(b.week)).slice(-12);
  }, [allCalls]);

  // Intent distribution
  const intentData = useMemo(() => {
    const counts: Record<string, number> = {};
    allCalls.forEach(c => { if (c.detected_intent) counts[c.detected_intent] = (counts[c.detected_intent] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [allCalls]);

  // Sentiment breakdown
  const sentimentBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    allCalls.forEach(c => { const s = c.user_sentiment || "Unknown"; counts[s] = (counts[s] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [allCalls]);

  // Keyword extraction from transcripts
  const topKeywords = useMemo(() => {
    const words: Record<string, number> = {};
    const stopWords = new Set(["the", "a", "an", "is", "are", "was", "were", "i", "you", "we", "they", "it", "and", "or", "but", "to", "of", "in", "for", "on", "at", "by", "with", "from", "that", "this", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "can", "may", "might", "shall", "not", "no", "yes", "so", "if", "be", "been", "being", "as", "my", "your", "our", "their", "its", "me", "him", "her", "us", "them", "what", "which", "who", "when", "where", "how", "all", "each", "every", "both", "few", "more", "most", "other", "some", "such", "than", "too", "very", "just", "about", "up", "out", "into", "over", "after", "before", "between", "under", "again", "further", "then", "once", "here", "there", "why", "also", "well", "back", "even", "still", "way", "take", "come", "go", "make", "know", "get", "let", "like", "think", "say", "see", "want", "look", "give", "use", "find", "tell", "ask", "work", "call", "try", "need", "feel", "leave", "put", "mean", "keep", "help", "talk", "turn", "show", "hear", "play", "run", "move", "live", "believe", "hold", "bring", "happen", "write", "provide", "sit", "stand", "lose", "pay", "meet", "okay", "oh", "uh", "um", "yeah", "hi", "hello", "hey", "right", "sure", "thank", "thanks", "great", "good", "agent", "user"]);
    allCalls.forEach(c => {
      if (!c.transcript) return;
      c.transcript.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).forEach((w: string) => {
        if (w.length > 3 && !stopWords.has(w)) words[w] = (words[w] || 0) + 1;
      });
    });
    return Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([word, count]) => ({ word, count }));
  }, [allCalls]);

  // Disconnect reasons
  const disconnectData = useMemo(() => {
    const counts: Record<string, number> = {};
    allCalls.forEach(c => { if (c.end_reason) counts[c.end_reason] = (counts[c.end_reason] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name: name.replace(/_/g, " "), value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [allCalls]);

  // KPIs
  const avgSentiment = allCalls.filter(c => c.sentiment_score).length > 0
    ? Math.round(allCalls.filter(c => c.sentiment_score).reduce((s, c) => s + c.sentiment_score!, 0) / allCalls.filter(c => c.sentiment_score).length)
    : 0;
  const successRate = allCalls.length > 0 ? Math.round(allCalls.filter(c => c.call_successful).length / allCalls.length * 100) : 0;
  const avgDuration = allCalls.length > 0 ? Math.round(allCalls.reduce((s, c) => s + (c.duration_seconds || 0), 0) / allCalls.length) : 0;
  const withTranscript = allCalls.filter(c => c.transcript && c.transcript.length > 50).length;

  if (isLoading) {
    return (
      <DashboardLayout title="Conversation Intelligence" subtitle="AI-powered call pattern analysis">
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Conversation Intelligence" subtitle="AI-powered call pattern analysis">
      <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Avg Sentiment", value: `${avgSentiment}/100`, icon: avgSentiment >= 60 ? Smile : avgSentiment >= 40 ? Meh : Frown },
            { label: "Success Rate", value: `${successRate}%`, icon: TrendingUp },
            { label: "Avg Duration", value: `${avgDuration}s`, icon: Clock },
            { label: "Transcripts", value: String(withTranscript), icon: MessageSquare },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold font-display">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Sentiment Trend + Intent Distribution */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Brain className="h-4 w-4" /> Sentiment Trend (Weekly)</CardTitle></CardHeader>
            <CardContent>
              {sentimentTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={sentimentTrend}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="avgSentiment" stroke="hsl(145 63% 42%)" fill="hsl(145 63% 42% / 0.2)" name="Avg Sentiment" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-12">No sentiment data</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Intent Distribution</CardTitle></CardHeader>
            <CardContent>
              {intentData.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={intentData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                      {intentData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend /><Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-12">No intent data</p>}
            </CardContent>
          </Card>
        </div>

        {/* Sentiment Breakdown + Keywords */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Sentiment Breakdown</CardTitle></CardHeader>
            <CardContent>
              {sentimentBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={sentimentBreakdown} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label>
                      {sentimentBreakdown.map((d, i) => <Cell key={i} fill={SENTIMENT_COLORS[d.name] || COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend /><Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-12">No sentiment data</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Top Keywords</CardTitle></CardHeader>
            <CardContent>
              {topKeywords.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={topKeywords} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="word" tick={{ fontSize: 11 }} width={100} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" name="Mentions" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-muted-foreground py-12">No transcript data</p>}
            </CardContent>
          </Card>
        </div>

        {/* Disconnect Reasons */}
        <Card>
          <CardHeader><CardTitle className="text-sm">Disconnect Reasons</CardTitle></CardHeader>
          <CardContent>
            {disconnectData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={disconnectData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="hsl(0 84% 60%)" name="Count" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-center text-muted-foreground py-12">No disconnect data</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ConversationIntelligence;
