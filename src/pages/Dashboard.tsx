import { useEffect, useState } from 'react';
import { format, subDays, startOfWeek, endOfWeek, isWithinInterval, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Activity,
  Dumbbell,
  TrendingUp,
  TrendingDown,
  PlusCircle,
  Weight,
  Flame,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Workouts, Ernaehrung, Ziele, Koerperdaten, WorkoutLogs, Uebungen } from '@/types/app';

// --- INTERFACES ---
interface DashboardData {
  workouts: Workouts[];
  ernaehrung: Ernaehrung[];
  ziele: Ziele[];
  koerperdaten: Koerperdaten[];
  workoutLogs: WorkoutLogs[];
  uebungen: Uebungen[];
}

interface KPI {
  label: string;
  value: string;
  icon: React.ReactNode;
  trend?: number;
  trendLabel?: string;
  badge?: { text: string; variant: 'default' | 'secondary' | 'destructive' | 'success' };
}

// --- MAIN COMPONENT ---
export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // --- FETCH DATA ---
  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    setLoading(true);
    setError(null);
    try {
      const [workouts, ernaehrung, ziele, koerperdaten, workoutLogs, uebungen] = await Promise.all([
        LivingAppsService.getWorkouts(),
        LivingAppsService.getErnaehrung(),
        LivingAppsService.getZiele(),
        LivingAppsService.getKoerperdaten(),
        LivingAppsService.getWorkoutLogs(),
        LivingAppsService.getUebungen(),
      ]);
      setData({ workouts, ernaehrung, ziele, koerperdaten, workoutLogs, uebungen });
    } catch (err: any) {
      setError(err?.message || 'Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  }

  // --- LOADING STATE ---
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Dashboard wird geladen...</p>
        </div>
      </div>
    );
  }

  // --- ERROR STATE ---
  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Fehler</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4">{error || 'Daten konnten nicht geladen werden'}</p>
            <Button onClick={loadDashboardData}>Erneut versuchen</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // --- COMPUTE KPIs ---
  const kpis = computeKPIs(data);
  const charts = computeCharts(data);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* HEADER */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Fitness & Ernährungs-Tracker</h1>
            <p className="text-muted-foreground mt-1">
              Übersicht über deine Fortschritte und Ziele
            </p>
          </div>
          <QuickActionDialog open={dialogOpen} onOpenChange={setDialogOpen} onSuccess={loadDashboardData} />
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi, idx) => (
            <Card key={idx}>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {kpi.label}
                </CardTitle>
                {kpi.icon}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{kpi.value}</div>
                {kpi.trend !== undefined && (
                  <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                    {kpi.trend > 0 ? (
                      <TrendingUp className="h-3 w-3 text-green-500" />
                    ) : kpi.trend < 0 ? (
                      <TrendingDown className="h-3 w-3 text-red-500" />
                    ) : null}
                    <span>{kpi.trendLabel}</span>
                  </div>
                )}
                {kpi.badge && (
                  <Badge variant={kpi.badge.variant as any} className="mt-2">
                    {kpi.badge.text}
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* CHARTS */}
        <Tabs defaultValue="nutrition" className="space-y-4">
          <TabsList>
            <TabsTrigger value="nutrition">Ernährung</TabsTrigger>
            <TabsTrigger value="training">Training</TabsTrigger>
            <TabsTrigger value="body">Körperdaten</TabsTrigger>
          </TabsList>

          {/* NUTRITION TAB */}
          <TabsContent value="nutrition" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Kalorien Trend */}
              <Card>
                <CardHeader>
                  <CardTitle>Kalorien-Trend (7 Tage)</CardTitle>
                  <CardDescription>Tägliche Kalorienaufnahme vs. Ziel</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={charts.nutritionTrend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datum" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="kalorien" stroke="#8884d8" name="Kalorien" />
                      <Line type="monotone" dataKey="ziel" stroke="#82ca9d" strokeDasharray="5 5" name="Ziel" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Makros Verteilung */}
              <Card>
                <CardHeader>
                  <CardTitle>Makronährstoff-Verteilung</CardTitle>
                  <CardDescription>Durchschnittliche Verteilung (7 Tage)</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={charts.macroDistribution}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={(entry) => `${entry.name}: ${entry.value}g`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {charts.macroDistribution.map((_entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Mahlzeiten-Übersicht */}
            <Card>
              <CardHeader>
                <CardTitle>Mahlzeiten-Verteilung (7 Tage)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={charts.mealDistribution}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="typ" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="anzahl" fill="#8884d8" name="Anzahl Mahlzeiten" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TRAINING TAB */}
          <TabsContent value="training" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Workouts pro Woche */}
              <Card>
                <CardHeader>
                  <CardTitle>Trainings-Frequenz</CardTitle>
                  <CardDescription>Letzte 4 Wochen</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={charts.workoutFrequency}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="woche" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="anzahl" fill="#82ca9d" name="Anzahl Trainings" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Trainingstypen */}
              <Card>
                <CardHeader>
                  <CardTitle>Trainingstypen-Verteilung</CardTitle>
                  <CardDescription>Letzte 30 Tage</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={charts.workoutTypes}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={(entry) => `${entry.name}: ${entry.value}`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {charts.workoutTypes.map((_entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Top Übungen */}
            <Card>
              <CardHeader>
                <CardTitle>Meist trainierte Übungen</CardTitle>
                <CardDescription>Anzahl der Sätze (letzte 30 Tage)</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={charts.topExercises} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={120} />
                    <Tooltip />
                    <Bar dataKey="saetze" fill="#8884d8" name="Anzahl Sätze" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          {/* BODY TAB */}
          <TabsContent value="body" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Gewichtsverlauf */}
              <Card>
                <CardHeader>
                  <CardTitle>Gewichtsverlauf</CardTitle>
                  <CardDescription>Letzte 30 Tage</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={charts.weightProgress}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datum" />
                      <YAxis domain={['dataMin - 2', 'dataMax + 2']} />
                      <Tooltip />
                      <Line type="monotone" dataKey="gewicht" stroke="#8884d8" name="Gewicht (kg)" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* KFA Verlauf */}
              <Card>
                <CardHeader>
                  <CardTitle>Körperfettanteil</CardTitle>
                  <CardDescription>Letzte 30 Tage</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={charts.bodyFatProgress}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datum" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="kfa" stroke="#82ca9d" name="KFA (%)" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Umfänge */}
            <Card>
              <CardHeader>
                <CardTitle>Körperumfänge (cm)</CardTitle>
                <CardDescription>Aktuellste Messung vs. Startmessung</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={charts.bodyMeasurements}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="part" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="aktuell" fill="#8884d8" name="Aktuell" />
                    <Bar dataKey="start" fill="#82ca9d" name="Start" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// --- COMPUTE KPIs ---
function computeKPIs(data: DashboardData): KPI[] {
  const today = new Date();
  const last30Days = subDays(today, 30);

  // Aktive Ziele
  const activeGoals = data.ziele.filter((z) => z.fields.status === 'aktiv');
  const goalCalories = activeGoals[0]?.fields.taeglich_kalorien || 0;
  const goalTrainingDays = activeGoals[0]?.fields.trainingstage_pro_woche || 0;

  // Workouts diese Woche
  const weekStart = startOfWeek(today, { locale: de });
  const weekEnd = endOfWeek(today, { locale: de });
  const workoutsThisWeek = data.workouts.filter((w) => {
    if (!w.fields.datum || w.fields.rest_day) return false;
    const date = parseISO(w.fields.datum);
    return isWithinInterval(date, { start: weekStart, end: weekEnd });
  }).length;

  // Kalorien heute
  const todayStr = format(today, 'yyyy-MM-dd');
  const caloriesToday = data.ernaehrung
    .filter((e) => e.fields.datum === todayStr)
    .reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);

  // Gewicht Trend
  const recentWeight = data.koerperdaten
    .filter((k) => k.fields.gewicht_kg && k.fields.datum)
    .sort((a, b) => new Date(b.fields.datum!).getTime() - new Date(a.fields.datum!).getTime())
    .slice(0, 2);
  const weightTrend =
    recentWeight.length === 2
      ? (recentWeight[0].fields.gewicht_kg! - recentWeight[1].fields.gewicht_kg!)
      : 0;

  // Gesamt Trainings letzte 30 Tage
  const totalWorkouts = data.workouts.filter((w) => {
    if (!w.fields.datum || w.fields.rest_day) return false;
    const date = parseISO(w.fields.datum);
    return date >= last30Days;
  }).length;

  return [
    {
      label: 'Trainings diese Woche',
      value: `${workoutsThisWeek} / ${goalTrainingDays}`,
      icon: <Dumbbell className="h-4 w-4 text-muted-foreground" />,
      badge:
        workoutsThisWeek >= goalTrainingDays
          ? { text: 'Ziel erreicht!', variant: 'default' }
          : undefined,
    },
    {
      label: 'Kalorien heute',
      value: `${caloriesToday} kcal`,
      icon: <Flame className="h-4 w-4 text-muted-foreground" />,
      trendLabel: goalCalories > 0 ? `Ziel: ${goalCalories} kcal` : '',
      badge:
        goalCalories > 0 && caloriesToday >= goalCalories * 0.9 && caloriesToday <= goalCalories * 1.1
          ? { text: 'Im Zielbereich', variant: 'default' }
          : undefined,
    },
    {
      label: 'Gewicht',
      value: recentWeight[0]?.fields.gewicht_kg
        ? `${recentWeight[0].fields.gewicht_kg.toFixed(1)} kg`
        : 'Keine Daten',
      icon: <Weight className="h-4 w-4 text-muted-foreground" />,
      trend: weightTrend,
      trendLabel: weightTrend !== 0 ? `${weightTrend > 0 ? '+' : ''}${weightTrend.toFixed(1)} kg` : 'Stabil',
    },
    {
      label: 'Trainings (30 Tage)',
      value: totalWorkouts.toString(),
      icon: <Activity className="h-4 w-4 text-muted-foreground" />,
      trendLabel: `${(totalWorkouts / 30 * 7).toFixed(1)} pro Woche`,
    },
  ];
}

// --- COMPUTE CHARTS ---
const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#8dd1e1', '#d084d0', '#a4de6c'];

function computeCharts(data: DashboardData) {
  const today = new Date();
  const last7Days = subDays(today, 7);
  const last30Days = subDays(today, 30);

  // Aktive Ziele
  const activeGoals = data.ziele.filter((z) => z.fields.status === 'aktiv');
  const goalCalories = activeGoals[0]?.fields.taeglich_kalorien || 2000;

  // --- NUTRITION TREND (7 days) ---
  const nutritionTrend = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(today, 6 - i);
    const dateStr = format(date, 'yyyy-MM-dd');
    const dayData = data.ernaehrung.filter((e) => e.fields.datum === dateStr);
    const kalorien = dayData.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);
    return {
      datum: format(date, 'dd.MM', { locale: de }),
      kalorien,
      ziel: goalCalories,
    };
  });

  // --- MACRO DISTRIBUTION (7 days avg) ---
  const last7DaysData = data.ernaehrung.filter((e) => {
    if (!e.fields.datum) return false;
    const date = parseISO(e.fields.datum);
    return date >= last7Days;
  });
  const totalProtein = last7DaysData.reduce((sum, e) => sum + (e.fields.protein || 0), 0);
  const totalCarbs = last7DaysData.reduce((sum, e) => sum + (e.fields.carbs || 0), 0);
  const totalFett = last7DaysData.reduce((sum, e) => sum + (e.fields.fett || 0), 0);
  const macroDistribution = [
    { name: 'Protein', value: Math.round(totalProtein / 7), color: '#8884d8' },
    { name: 'Kohlenhydrate', value: Math.round(totalCarbs / 7), color: '#82ca9d' },
    { name: 'Fett', value: Math.round(totalFett / 7), color: '#ffc658' },
  ];

  // --- MEAL DISTRIBUTION (7 days) ---
  const mealCounts: Record<string, number> = {};
  last7DaysData.forEach((e) => {
    const typ = e.fields.mahlzeit_typ || 'sonstiges';
    mealCounts[typ] = (mealCounts[typ] || 0) + 1;
  });
  const mealLabels: Record<string, string> = {
    fruehstueck: 'Frühstück',
    snack: 'Snack',
    mittagessen: 'Mittagessen',
    abendessen: 'Abendessen',
    pre_workout: 'Pre-Workout',
    post_workout: 'Post-Workout',
    sonstiges: 'Sonstiges',
  };
  const mealDistribution = Object.entries(mealCounts).map(([typ, anzahl]) => ({
    typ: mealLabels[typ] || typ,
    anzahl,
  }));

  // --- WORKOUT FREQUENCY (4 weeks) ---
  const workoutFrequency = Array.from({ length: 4 }, (_, i) => {
    const weekStart = startOfWeek(subDays(today, (3 - i) * 7), { locale: de });
    const weekEnd = endOfWeek(weekStart, { locale: de });
    const count = data.workouts.filter((w) => {
      if (!w.fields.datum || w.fields.rest_day) return false;
      const date = parseISO(w.fields.datum);
      return isWithinInterval(date, { start: weekStart, end: weekEnd });
    }).length;
    return {
      woche: `KW ${format(weekStart, 'w', { locale: de })}`,
      anzahl: count,
    };
  });

  // --- WORKOUT TYPES (30 days) ---
  const last30DaysWorkouts = data.workouts.filter((w) => {
    if (!w.fields.datum || w.fields.rest_day) return false;
    const date = parseISO(w.fields.datum);
    return date >= last30Days;
  });
  const typeCounts: Record<string, number> = {};
  last30DaysWorkouts.forEach((w) => {
    const typ = w.fields.typ || 'sonstiges';
    typeCounts[typ] = (typeCounts[typ] || 0) + 1;
  });
  const typeLabels: Record<string, string> = {
    push: 'Push',
    pull: 'Pull',
    beine: 'Beine',
    ganzkoerper: 'Ganzkörper',
    oberkoerper: 'Oberkörper',
    unterkoerper: 'Unterkörper',
    cardio: 'Cardio',
    sonstiges: 'Sonstiges',
  };
  const workoutTypes = Object.entries(typeCounts).map(([typ, value]) => ({
    name: typeLabels[typ] || typ,
    value,
  }));

  // --- TOP EXERCISES (30 days) ---
  const last30DaysLogs = data.workoutLogs.filter((log) => {
    const workout = data.workouts.find((w) => {
      const workoutId = extractRecordId(log.fields.workout);
      return workoutId && w.record_id === workoutId;
    });
    if (!workout?.fields.datum) return false;
    const date = parseISO(workout.fields.datum);
    return date >= last30Days;
  });
  const exerciseCounts: Record<string, number> = {};
  last30DaysLogs.forEach((log) => {
    const uebungId = extractRecordId(log.fields.uebung);
    if (!uebungId) return;
    exerciseCounts[uebungId] = (exerciseCounts[uebungId] || 0) + 1;
  });
  const topExercises = Object.entries(exerciseCounts)
    .map(([uebungId, saetze]) => {
      const uebung = data.uebungen.find((u) => u.record_id === uebungId);
      return {
        name: uebung?.fields.name || 'Unbekannt',
        saetze,
      };
    })
    .sort((a, b) => b.saetze - a.saetze)
    .slice(0, 5);

  // --- WEIGHT PROGRESS (30 days) ---
  const weightData = data.koerperdaten
    .filter((k) => k.fields.gewicht_kg && k.fields.datum)
    .filter((k) => {
      const date = parseISO(k.fields.datum!);
      return date >= last30Days;
    })
    .sort((a, b) => new Date(a.fields.datum!).getTime() - new Date(b.fields.datum!).getTime());
  const weightProgress = weightData.map((k) => ({
    datum: format(parseISO(k.fields.datum!), 'dd.MM', { locale: de }),
    gewicht: k.fields.gewicht_kg,
  }));

  // --- BODY FAT PROGRESS (30 days) ---
  const bodyFatData = data.koerperdaten
    .filter((k) => k.fields.kfa_geschaetzt && k.fields.datum)
    .filter((k) => {
      const date = parseISO(k.fields.datum!);
      return date >= last30Days;
    })
    .sort((a, b) => new Date(a.fields.datum!).getTime() - new Date(b.fields.datum!).getTime());
  const bodyFatProgress = bodyFatData.map((k) => ({
    datum: format(parseISO(k.fields.datum!), 'dd.MM', { locale: de }),
    kfa: k.fields.kfa_geschaetzt,
  }));

  // --- BODY MEASUREMENTS (latest vs first) ---
  const sortedMeasurements = data.koerperdaten
    .filter((k) => k.fields.datum)
    .sort((a, b) => new Date(a.fields.datum!).getTime() - new Date(b.fields.datum!).getTime());
  const firstMeasurement = sortedMeasurements[0];
  const latestMeasurement = sortedMeasurements[sortedMeasurements.length - 1];
  const bodyMeasurements = [
    {
      part: 'Brust',
      aktuell: latestMeasurement?.fields.brustumfang || 0,
      start: firstMeasurement?.fields.brustumfang || 0,
    },
    {
      part: 'Taille',
      aktuell: latestMeasurement?.fields.taillenumfang || 0,
      start: firstMeasurement?.fields.taillenumfang || 0,
    },
    {
      part: 'Hüfte',
      aktuell: latestMeasurement?.fields.hueftumfang || 0,
      start: firstMeasurement?.fields.hueftumfang || 0,
    },
    {
      part: 'Arm',
      aktuell: latestMeasurement?.fields.armumfang || 0,
      start: firstMeasurement?.fields.armumfang || 0,
    },
    {
      part: 'Bein',
      aktuell: latestMeasurement?.fields.beinumfang || 0,
      start: firstMeasurement?.fields.beinumfang || 0,
    },
  ].filter((m) => m.aktuell > 0 || m.start > 0);

  return {
    nutritionTrend,
    macroDistribution,
    mealDistribution,
    workoutFrequency,
    workoutTypes,
    topExercises,
    weightProgress,
    bodyFatProgress,
    bodyMeasurements,
  };
}

// --- QUICK ACTION DIALOG ---
interface QuickActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

function QuickActionDialog({ open, onOpenChange, onSuccess }: QuickActionDialogProps) {
  const [actionType, setActionType] = useState<'workout' | 'meal' | 'body'>('workout');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [workoutData, setWorkoutData] = useState<{
    datum: string;
    typ: 'push' | 'pull' | 'beine' | 'ganzkoerper' | 'oberkoerper' | 'unterkoerper' | 'cardio' | 'sonstiges';
    dauer_minuten: number;
    stimmung: 'schlecht' | 'okay' | 'gut' | 'brutal';
  }>({
    datum: format(new Date(), 'yyyy-MM-dd'),
    typ: 'ganzkoerper',
    dauer_minuten: 60,
    stimmung: 'gut',
  });

  const [mealData, setMealData] = useState<{
    datum: string;
    mahlzeit_typ: 'fruehstueck' | 'snack' | 'mittagessen' | 'abendessen' | 'pre_workout' | 'post_workout' | 'sonstiges';
    beschreibung: string;
    kalorien: number;
    protein: number;
    carbs: number;
    fett: number;
  }>({
    datum: format(new Date(), 'yyyy-MM-dd'),
    mahlzeit_typ: 'mittagessen',
    beschreibung: '',
    kalorien: 0,
    protein: 0,
    carbs: 0,
    fett: 0,
  });

  const [bodyData, setBodyData] = useState({
    datum: format(new Date(), 'yyyy-MM-dd'),
    gewicht_kg: 0,
    kfa_geschaetzt: 0,
  });

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    try {
      if (actionType === 'workout') {
        await LivingAppsService.createWorkout({
          ...workoutData,
          dauer_minuten: Number(workoutData.dauer_minuten),
          rest_day: false,
        });
      } else if (actionType === 'meal') {
        await LivingAppsService.createErnaehrungEntry({
          ...mealData,
          kalorien: Number(mealData.kalorien),
          protein: Number(mealData.protein),
          carbs: Number(mealData.carbs),
          fett: Number(mealData.fett),
        });
      } else if (actionType === 'body') {
        await LivingAppsService.createKoerperdatenEntry({
          ...bodyData,
          gewicht_kg: Number(bodyData.gewicht_kg),
          kfa_geschaetzt: Number(bodyData.kfa_geschaetzt) || undefined,
        });
      }
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      setError(err?.message || 'Fehler beim Speichern');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="lg">
          <PlusCircle className="mr-2 h-5 w-5" />
          Schnelleintrag
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Schnelleintrag erstellen</DialogTitle>
          <DialogDescription>Füge schnell ein Workout, eine Mahlzeit oder Körperdaten hinzu</DialogDescription>
        </DialogHeader>

        <Tabs value={actionType} onValueChange={(v) => setActionType(v as any)} className="mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="workout">Workout</TabsTrigger>
            <TabsTrigger value="meal">Mahlzeit</TabsTrigger>
            <TabsTrigger value="body">Körperdaten</TabsTrigger>
          </TabsList>

          {/* WORKOUT TAB */}
          <TabsContent value="workout" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Datum</Label>
                <Input
                  type="date"
                  value={workoutData.datum}
                  onChange={(e) => setWorkoutData({ ...workoutData, datum: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Trainingstyp</Label>
                <Select value={workoutData.typ} onValueChange={(v) => setWorkoutData({ ...workoutData, typ: v as typeof workoutData.typ })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="push">Push</SelectItem>
                    <SelectItem value="pull">Pull</SelectItem>
                    <SelectItem value="beine">Beine</SelectItem>
                    <SelectItem value="ganzkoerper">Ganzkörper</SelectItem>
                    <SelectItem value="oberkoerper">Oberkörper</SelectItem>
                    <SelectItem value="unterkoerper">Unterkörper</SelectItem>
                    <SelectItem value="cardio">Cardio</SelectItem>
                    <SelectItem value="sonstiges">Sonstiges</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Dauer (Minuten)</Label>
                <Input
                  type="number"
                  value={workoutData.dauer_minuten}
                  onChange={(e) => setWorkoutData({ ...workoutData, dauer_minuten: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Stimmung</Label>
                <Select value={workoutData.stimmung} onValueChange={(v) => setWorkoutData({ ...workoutData, stimmung: v as typeof workoutData.stimmung })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="schlecht">Schlecht</SelectItem>
                    <SelectItem value="okay">Okay</SelectItem>
                    <SelectItem value="gut">Gut</SelectItem>
                    <SelectItem value="brutal">Brutal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          {/* MEAL TAB */}
          <TabsContent value="meal" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Datum</Label>
                <Input
                  type="date"
                  value={mealData.datum}
                  onChange={(e) => setMealData({ ...mealData, datum: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Mahlzeitentyp</Label>
                <Select value={mealData.mahlzeit_typ} onValueChange={(v) => setMealData({ ...mealData, mahlzeit_typ: v as typeof mealData.mahlzeit_typ })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fruehstueck">Frühstück</SelectItem>
                    <SelectItem value="snack">Snack</SelectItem>
                    <SelectItem value="mittagessen">Mittagessen</SelectItem>
                    <SelectItem value="abendessen">Abendessen</SelectItem>
                    <SelectItem value="pre_workout">Pre-Workout</SelectItem>
                    <SelectItem value="post_workout">Post-Workout</SelectItem>
                    <SelectItem value="sonstiges">Sonstiges</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Beschreibung</Label>
                <Input
                  value={mealData.beschreibung}
                  onChange={(e) => setMealData({ ...mealData, beschreibung: e.target.value })}
                  placeholder="Was hast du gegessen?"
                />
              </div>
              <div className="space-y-2">
                <Label>Kalorien (kcal)</Label>
                <Input
                  type="number"
                  value={mealData.kalorien}
                  onChange={(e) => setMealData({ ...mealData, kalorien: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Protein (g)</Label>
                <Input
                  type="number"
                  value={mealData.protein}
                  onChange={(e) => setMealData({ ...mealData, protein: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Kohlenhydrate (g)</Label>
                <Input
                  type="number"
                  value={mealData.carbs}
                  onChange={(e) => setMealData({ ...mealData, carbs: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Fett (g)</Label>
                <Input
                  type="number"
                  value={mealData.fett}
                  onChange={(e) => setMealData({ ...mealData, fett: Number(e.target.value) })}
                />
              </div>
            </div>
          </TabsContent>

          {/* BODY TAB */}
          <TabsContent value="body" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Datum</Label>
                <Input
                  type="date"
                  value={bodyData.datum}
                  onChange={(e) => setBodyData({ ...bodyData, datum: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Gewicht (kg)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={bodyData.gewicht_kg}
                  onChange={(e) => setBodyData({ ...bodyData, gewicht_kg: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Körperfettanteil geschätzt (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={bodyData.kfa_geschaetzt}
                  onChange={(e) => setBodyData({ ...bodyData, kfa_geschaetzt: Number(e.target.value) })}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {error && (
          <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Abbrechen
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Speichert...' : 'Speichern'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
