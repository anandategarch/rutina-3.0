"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOverlayHistory } from "@/lib/rutina/overlay-history";
import { Check } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HABIT_CATEGORY_META, TIME_OF_DAY_META } from "@/components/rutina/primitives";
import { HABIT_ICONS, habitIcon, habitColor, habitIconLabel } from "@/components/rutina/habit-icons";
import { rutinaApi } from "@/lib/rutina/api";
import { invalidateAfterMutation } from "@/lib/rutina/queries";
import { cn } from "@/lib/utils";
import ConfirmDiscard from "@/components/rutina/sheets/confirm-discard";
import { FieldError, SaveErrorBanner } from "@/components/rutina/sheets/field-error";
import { SaveButton, useSaveFlow } from "@/components/rutina/save-button";
import { celebrate } from "@/components/rutina/save-pop";
import type { Habit } from "@/types/rutina";

// ============ Konstanta form ============

const DAY_CHIPS: { d: number; label: string }[] = [
  { d: 1, label: "Sen" },
  { d: 2, label: "Sel" },
  { d: 3, label: "Rab" },
  { d: 4, label: "Kam" },
  { d: 5, label: "Jum" },
  { d: 6, label: "Sab" },
  { d: 0, label: "Min" },
];

const COLOR_SWATCHES: { key: string; label: string; bg: string }[] = [
  { key: "emerald", label: "Sage", bg: "bg-garden" },
  { key: "amber", label: "Kuning", bg: "bg-gold" },
  { key: "teal", label: "Lumut tua", bg: "bg-vault" },
  { key: "rose", label: "Bata", bg: "bg-clay" },
  { key: "orange", label: "Lumut", bg: "bg-studio" },
  { key: "stone", label: "Abu", bg: "bg-secondary" },
];

interface HabitFormState {
  name: string;
  category: string;
  icon: string;
  color: string;
  scheduleType: "daily" | "custom";
  days: number[];
  timeOfDay: string;
  measured: boolean;
  unitLabel: string;
  unitTarget: string;
  unitStep: string;
  reminderTime: string;
  stackAfter: string;
}

const DEFAULT_FORM: HabitFormState = {
  name: "",
  category: "health",
  icon: "sprout",
  color: "emerald",
  scheduleType: "daily",
  days: [1, 2, 3, 4, 5],
  timeOfDay: "anytime",
  measured: false,
  unitLabel: "",
  unitTarget: "1",
  unitStep: "1",
  reminderTime: "",
  stackAfter: "",
};

// ============ Sheet ============

export default function AddHabitSheet({
  open,
  onClose,
  habit,
}: {
  open: boolean;
  onClose: () => void;
  habit?: Habit;
}) {
  const qc = useQueryClient();
  const isEdit = Boolean(habit);

  const [form, setForm] = React.useState<HabitFormState>(DEFAULT_FORM);

  // Prefill saat drawer dibuka (kunci pada id agar refetch tidak mengreset form)
  // Snapshot form awal (default atau hasil prefill edit) sebagai acuan dirty-guard.
  const habitId = habit?.id;
  const [initialForm, setInitialForm] = React.useState<HabitFormState>(DEFAULT_FORM);
  React.useEffect(() => {
    if (!open) return;
    if (habit) {
      const next: HabitFormState = {
        name: habit.name,
        category: habit.category,
        icon: habit.icon,
        color: habit.color,
        scheduleType: habit.scheduleType,
        days: habit.daysOfWeek.split(",").filter(Boolean).map(Number).filter((d) => d >= 0 && d <= 6),
        timeOfDay: habit.timeOfDay,
        measured: habit.unitTarget !== null,
        unitLabel: habit.unitLabel ?? "",
        unitTarget: habit.unitTarget !== null ? String(habit.unitTarget) : "1",
        unitStep: String(habit.unitStep),
        reminderTime: habit.reminderTime ?? "",
        stackAfter: habit.stackAfter ?? "",
      };
      setForm(next);
      setInitialForm(next);
    } else {
      setForm(DEFAULT_FORM);
      setInitialForm(DEFAULT_FORM);
    }
    setErrors({});
    // Deps sengaja hanya [open, habitId]: refetch latar bisa mengganti referensi objek
    // `habit` dan menimpa editan yang sedang berjalan (lihat komentar prefill di atas).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, habitId]);

  const set = <K extends keyof HabitFormState>(key: K, value: HabitFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // ===== Validasi inline (temuan audit UX: pesan di bawah field, bukan toast) =====
  const [errors, setErrors] = React.useState<Partial<Record<"name" | "days" | "unitTarget" | "unitStep", string>>>({});
  const clearError = (f: "name" | "days" | "unitTarget" | "unitStep") =>
    setErrors((prev) => (prev[f] ? { ...prev, [f]: undefined } : prev));

  /** Validasi angka saat blur — hanya menuduh bila isinya jelas tidak valid. */
  const numberBlur = (field: "unitTarget" | "unitStep", value: string, label: string) => () => {
    if (value.trim() === "") {
      clearError(field);
      return;
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) {
      setErrors((prev) => ({ ...prev, [field]: `${label} harus lebih dari 0` }));
    } else {
      clearError(field);
    }
  };

  /** Enter pada input teks → fokus ke input berikutnya (rantai ketik mobile, tanpa submit). */
  const enterFocusNext = (nextId: string) => (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== "Enter") return;
    ev.preventDefault();
    document.getElementById(nextId)?.focus();
  };

  // Animasi simpan: sukses ditahan ±1,1 dtk (centang tergambar) lalu lembar menutup sendiri.
  const { saved, complete } = useSaveFlow(onClose);
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      isEdit && habit ? rutinaApi.updateHabit(habit.id, payload) : rutinaApi.createHabit(payload),
    onSuccess: () => {
      celebrate({ title: "Kebiasaan tersimpan", tone: "garden" });
      invalidateAfterMutation(qc, ["habits"]);
      complete();
    },
    // Temuan audit UX: gagal simpan kini tampil sebagai banner persisten di
    // footer (SaveErrorBanner), bukan toast yang menghilang dalam 8 detik.
  });

  // ===== Dirty-guard: jangan buang input yang sudah diketik diam-diam =====
  const dirty =
    form.name !== initialForm.name ||
    form.category !== initialForm.category ||
    form.icon !== initialForm.icon ||
    form.color !== initialForm.color ||
    form.scheduleType !== initialForm.scheduleType ||
    form.timeOfDay !== initialForm.timeOfDay ||
    form.measured !== initialForm.measured ||
    form.unitLabel !== initialForm.unitLabel ||
    form.unitTarget !== initialForm.unitTarget ||
    form.unitStep !== initialForm.unitStep ||
    form.reminderTime !== initialForm.reminderTime ||
    form.stackAfter !== initialForm.stackAfter ||
    [...form.days].sort().join(",") !== [...initialForm.days].sort().join(",");
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  // audit P3 #9/#10: konfirmasi = layer tersendiri di atas sheet — Back
  // pertama menutup konfirmasi SAJA (sheet tetap terbuka), Back kedua
  // menutup sheet-nya.
  useOverlayHistory(confirmDiscard, () => setConfirmDiscard(false));
  const handleOpenChange = (o: boolean) => {
    if (!o) {
      if (saved) {
        onClose();
        return;
      }
      if (dirty && !mutation.isPending) {
        setConfirmDiscard(true);
        return;
      }
      onClose();
    }
  };

  const toggleDay = (d: number) => {
    setForm((f) => ({
      ...f,
      days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d],
    }));
  };

  // audit G2: ev dilebarkan + opsional — iframe Preview Panel disandbox TANPA
  // `allow-forms`, sehingga submisi form native (klik tombol submit maupun
  // Enter) DIBLOKIR browser sebelum event submit terbentuk → tombol Simpan
  // mati diam-diam. Tombol submit kini juga memanggil handler via onClick —
  // e.preventDefault() DI CLICK membatalkan aktivasi tombol submit (implicit
  // form submission) sehingga handler tepat berjalan 1x di konteks biasa;
  // di iframe sandbox, submit native memang tidak pernah terbentuk.
  const handleSubmit = (ev?: { preventDefault: () => void }) => {
    ev?.preventDefault();
    // audit 3-b#7: guard dobel-submit (onClick + Enter/submit bersamaan)
    if (mutation.isPending) return;
    // Temuan audit UX: kumpul semua kesalahan → tampil inline → fokus yang pertama.
    const errs: Partial<Record<"name" | "days" | "unitTarget" | "unitStep", string>> = {};
    if (!form.name.trim()) {
      errs.name = "Nama kebiasaan wajib diisi";
    }
    if (form.scheduleType === "custom" && form.days.length === 0) {
      errs.days = "Pilih minimal satu hari";
    }
    if (form.measured) {
      if (form.unitTarget.trim() !== "" && (!(Number(form.unitTarget) > 0) || !Number.isFinite(Number(form.unitTarget)))) {
        errs.unitTarget = "Target/hari harus lebih dari 0";
      }
      if (form.unitStep.trim() !== "" && (!(Number(form.unitStep) > 0) || !Number.isFinite(Number(form.unitStep)))) {
        errs.unitStep = "Langkah harus lebih dari 0";
      }
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      const firstId = errs.name
        ? "habit-name"
        : errs.days
          ? "habit-days"
          : errs.unitTarget
            ? "habit-target"
            : "habit-step";
      document.getElementById(firstId)?.focus();
      return;
    }
    setErrors({});

    const measuredOn = form.measured;
    mutation.mutate({
      name: form.name.trim(),
      category: form.category,
      icon: form.icon,
      color: form.color,
      scheduleType: form.scheduleType,
      daysOfWeek: form.scheduleType === "daily" ? [0, 1, 2, 3, 4, 5, 6] : [...form.days].sort((a, b) => a - b),
      timeOfDay: form.timeOfDay,
      unitLabel: measuredOn ? form.unitLabel.trim() || "satuan" : null,
      unitTarget: measuredOn ? Number(form.unitTarget) > 0 ? Number(form.unitTarget) : 1 : null,
      unitStep: measuredOn ? Number(form.unitStep) > 0 ? Number(form.unitStep) : 1 : 1,
      reminderTime: form.reminderTime || null,
      stackAfter: form.stackAfter.trim() || null,
    });
  };

  // Pratinjau mengikuti render kartu sesungguhnya: latar soft + ikon deep
  // (habitColor) — dulu ikon putih di atas swatch terang ("Abu") jadi tak
  // terlihat dan menyesatkan (audit visual 3.0 P2).
  const iconPreview = React.createElement(habitIcon(form.icon), {
    className: cn("h-4 w-4", habitColor(form.color).deep),
  });

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent className="max-h-[85svh]">
        <DrawerHeader className="px-4 text-left">
          <DrawerTitle className="text-base font-bold">
            {isEdit ? "Sunting Kebiasaan" : "Tanam Kebiasaan Baru"}
          </DrawerTitle>
          <DrawerDescription>
            {isEdit
              ? "Perbarui detail kebiasaan agar tetap sesuai ritmemu."
              : "Rancang kebiasaan kecil yang bisa dipanen setiap hari."}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
          <div className="overflow-y-auto scroll-thin px-4 pb-4 space-y-5">
            {/* ===== Nama ===== */}
            <div>
              <label htmlFor="habit-name" className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                Nama kebiasaan
              </label>
              <Input
                id="habit-name"
                value={form.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  clearError("name");
                }}
                placeholder="Contoh: Minum 8 gelas air"
                className="h-11 rounded-xl"
                enterKeyHint="next"
                aria-invalid={!!errors.name || undefined}
                aria-describedby={errors.name ? "habit-name-error" : undefined}
                onKeyDown={enterFocusNext(form.measured ? "habit-unit" : "habit-reminder")}
              />
              <FieldError id="habit-name-error" message={errors.name} />
            </div>

            {/* ===== Kategori ===== */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Kategori</label>
              <Select value={form.category} onValueChange={(v) => set("category", v)}>
                <SelectTrigger className="h-11 rounded-xl w-full" aria-label="Kategori">
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(HABIT_CATEGORY_META)
                    .sort((a, b) => a[1].label.localeCompare(b[1].label, "id"))
                    .map(([key, meta]) => (
                      <SelectItem key={key} value={key}>
                        {meta.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* ===== Ikon ===== */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                Ikon — pilih simbol kebiasaan
              </label>
              <div className="grid grid-cols-5 gap-2">
                {Object.keys(HABIT_ICONS).map((key) => {
                  const Ic = HABIT_ICONS[key];
                  const active = form.icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => set("icon", key)}
                      aria-label={`Ikon ${habitIconLabel(key)}`}
                      aria-pressed={active}
                      className={cn(
                        "press h-11 rounded-xl flex items-center justify-center border transition-colors",
                        active
                          ? "bg-garden-soft border-garden text-garden-deep ring-1 ring-garden"
                          : "bg-secondary border-transparent text-muted-foreground"
                      )}
                    >
                      <Ic className="h-5 w-5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ===== Warna ===== */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Warna kartu</label>
              <div className="flex items-center gap-3 flex-wrap">
                {COLOR_SWATCHES.map((c) => {
                  const active = form.color === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => set("color", c.key)}
                      aria-label={`Warna ${c.label}`}
                      aria-pressed={active}
                      className={cn(
                        "press h-11 w-11 rounded-full flex items-center justify-center ring-offset-2 ring-offset-background transition-shadow",
                        c.bg,
                        active ? "ring-2 ring-foreground/50" : "ring-0"
                      )}
                    >
                      {/* audit 1-c P2: swatch terang (secondary) membuat Check putih tak terlihat */}
                      {active && <Check className="h-4 w-4 text-foreground" strokeWidth={3} />}
                    </button>
                  );
                })}
                <span className="ml-auto flex items-center gap-2 rounded-xl bg-secondary px-3 py-2">
                  <span className={cn("h-8 w-8 rounded-lg flex items-center justify-center", habitColor(form.color).soft)}>
                    {iconPreview}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">Pratinjau</span>
                </span>
              </div>
            </div>

            {/* ===== Jadwal ===== */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Jadwal</label>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 [--r-gap:0.25rem]">
                {(
                  [
                    { key: "daily", label: "Setiap hari" },
                    { key: "custom", label: "Hari tertentu" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => set("scheduleType", opt.key)}
                    aria-pressed={form.scheduleType === opt.key}
                    className={cn(
                      "press r-inner min-h-[44px] text-sm font-bold transition-colors",
                      form.scheduleType === opt.key
                        ? "bg-card shadow-soft text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {form.scheduleType === "custom" && (
                <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                  {DAY_CHIPS.map((d) => {
                    const active = form.days.includes(d.d);
                    return (
                      <button
                        key={d.d}
                        type="button"
                        onClick={() => {
                          toggleDay(d.d);
                          clearError("days");
                        }}
                        aria-pressed={active}
                        className={cn(
                          "press min-h-[44px] min-w-[44px] flex-1 rounded-xl text-xs font-bold border transition-colors",
                          active
                            ? "bg-garden text-white border-garden"
                            : "bg-card border-border text-muted-foreground"
                        )}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <FieldError id="habit-days-error" message={errors.days} />
            </div>

            {/* ===== Waktu ===== */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Waktu pelaksanaan</label>
              <Select value={form.timeOfDay} onValueChange={(v) => set("timeOfDay", v)}>
                <SelectTrigger className="h-11 rounded-xl w-full" aria-label="Waktu pelaksanaan">
                  <SelectValue placeholder="Pilih waktu" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TIME_OF_DAY_META).map(([key, meta]) => (
                    <SelectItem key={key} value={key}>
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* ===== Habit terukur ===== */}
            <div className="rounded-xl border border-border/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">Habit terukur</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Catat progres dengan angka, misal jumlah gelas atau halaman.
                  </p>
                </div>
                <Switch
                  checked={form.measured}
                  onCheckedChange={(v) => set("measured", v)}
                  aria-label="Aktifkan habit terukur"
                />
              </div>
              {form.measured && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="col-span-3 sm:col-span-1">
                    <label htmlFor="habit-unit" className="text-xs font-semibold text-muted-foreground mb-1 block">
                      Satuan
                    </label>
                    <Input
                      id="habit-unit"
                      value={form.unitLabel}
                      onChange={(e) => set("unitLabel", e.target.value)}
                      placeholder="gelas"
                      className="h-10 rounded-lg"
                      enterKeyHint="next"
                      maxLength={24}
                      onKeyDown={enterFocusNext("habit-target")}
                    />
                  </div>
                  <div>
                    <label htmlFor="habit-target" className="text-xs font-semibold text-muted-foreground mb-1 block">
                      Target/hari
                    </label>
                    <Input
                      id="habit-target"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={form.unitTarget}
                      onChange={(e) => {
                        set("unitTarget", e.target.value);
                        clearError("unitTarget");
                      }}
                      onBlur={numberBlur("unitTarget", form.unitTarget, "Target/hari")}
                      aria-invalid={!!errors.unitTarget || undefined}
                      aria-describedby={errors.unitTarget ? "habit-target-error" : undefined}
                      className="h-10 rounded-lg tabular"
                      enterKeyHint="next"
                      onKeyDown={enterFocusNext("habit-step")}
                    />
                    <FieldError id="habit-target-error" message={errors.unitTarget} />
                  </div>
                  <div>
                    <label htmlFor="habit-step" className="text-xs font-semibold text-muted-foreground mb-1 block">
                      Langkah
                    </label>
                    <Input
                      id="habit-step"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={form.unitStep}
                      onChange={(e) => {
                        set("unitStep", e.target.value);
                        clearError("unitStep");
                      }}
                      onBlur={numberBlur("unitStep", form.unitStep, "Langkah")}
                      aria-invalid={!!errors.unitStep || undefined}
                      aria-describedby={errors.unitStep ? "habit-step-error" : undefined}
                      className="h-10 rounded-lg tabular"
                      enterKeyHint="done"
                    />
                    <FieldError id="habit-step-error" message={errors.unitStep} />
                  </div>
                </div>
              )}
            </div>

            {/* ===== Pengingat ===== */}
            <div>
              <label htmlFor="habit-reminder" className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                Pengingat (opsional)
              </label>
              <Input
                id="habit-reminder"
                type="time"
                value={form.reminderTime}
                onChange={(e) => set("reminderTime", e.target.value)}
                className="h-11 rounded-xl tabular"
              />
            </div>

            {/* ===== Habit stacking ===== */}
            <div>
              <label htmlFor="habit-stack" className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                Menumpuk kebiasaan (opsional)
              </label>
              <Textarea
                id="habit-stack"
                value={form.stackAfter}
                onChange={(e) => set("stackAfter", e.target.value)}
                placeholder="Setelah menyiram wajah…"
                rows={2}
                className="rounded-xl resize-none"
                maxLength={200}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Tuliskan pemicu: kebiasaan yang sudah ada sebelum kebiasaan ini.
              </p>
            </div>
          </div>

          {/* ===== Submit (footer sticky di luar area scroll) ===== */}
          <div className="border-t border-border/60 bg-background p-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]">
            {/* Gagal simpan tetap terlihat sampai percobaan berikutnya (audit UX). */}
            <SaveErrorBanner
              error={mutation.error}
              fallback="Gagal menyimpan kebiasaan"
              onRetry={() => handleSubmit()}
            />
            <SaveButton
              state={saved ? "success" : mutation.isPending ? "saving" : "idle"}
              label={isEdit ? "Simpan Perubahan" : "Simpan Kebiasaan"}
              onClick={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="min-h-[44px] bg-garden-deep text-white"
            />
          </div>
        </form>

        {/* Konfirmasi buang perubahan yang belum disimpan */}
        <ConfirmDiscard open={confirmDiscard} onOpenChange={setConfirmDiscard} onConfirm={onClose} />
      </DrawerContent>
    </Drawer>
  );
}
