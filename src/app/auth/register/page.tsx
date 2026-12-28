"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "@/components/providers/AppProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { saveProfile } = useApp();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    universityName: "",
    collegeName: "",
    degreeName: "B.Tech",
    branchName: "",
    admissionYear: new Date().getFullYear(),
    currentSemester: 1,
    totalSemesters: 8,
    regulationCode: "R22",
    studentIdNumber: "",
  });
  const [loading, setLoading] = useState(false);
  const configured = isSupabaseConfigured();

  const update = (k: keyof typeof form, v: string | number) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match. Please check both fields using the eye icon.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      // Save non-sensitive onboarding academic profile locally so student can immediately use tools (never saves password!)
      await saveProfile({
        id: "current",
        email: form.email.trim(),
        fullName: form.fullName.trim(),
        role: "student",
        universityName: form.universityName.trim(),
        collegeName: form.collegeName.trim(),
        degreeName: form.degreeName.trim(),
        branchName: form.branchName.trim(),
        regulationCode: form.regulationCode.trim(),
        admissionYear: Number(form.admissionYear),
        currentSemester: Number(form.currentSemester),
        totalSemesters: Number(form.totalSemesters),
        studentIdNumber: form.studentIdNumber.trim() || undefined,
        onboardingCompleted: true,
        contributionPoints: 0,
      });
      toast.success(
        "Academic profile saved locally for offline tools. Configure Supabase to create a verified cloud account (password was NOT stored)."
      );
      router.push("/dashboard");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard`,
          data: {
            full_name: form.fullName.trim(),
          },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (data.user) {
        await supabase
          .from("profiles")
          .update({
            full_name: form.fullName.trim(),
            university_name: form.universityName.trim(),
            college_name: form.collegeName.trim(),
            degree_name: form.degreeName.trim(),
            branch_name: form.branchName.trim(),
            regulation_code: form.regulationCode.trim(),
            admission_year: Number(form.admissionYear),
            current_semester: Number(form.currentSemester),
            total_semesters: Number(form.totalSemesters),
            student_id_number: form.studentIdNumber.trim() || null,
            onboarding_completed: true,
          })
          .eq("id", data.user.id);
      }
      toast.success("Account created! Check your email inbox to verify your address.");
      router.push("/auth/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen leather-surface flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-6">
        <SemesterWalletLogo size="md" showSubtitle stacked />
      </Link>

      <Card className="w-full max-w-2xl border-ivory-200/20 shadow-leather">
        <CardHeader className="text-center">
          <CardTitle className="font-display text-3xl uppercase tracking-wider">
            Create Student Account
          </CardTitle>
          <CardDescription>
            Personalise Semester Wallet for your university, regulation, branch, and batch.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!configured && (
            <div className="mb-5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100 flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
              <span>
                Supabase is unconfigured. Submitting saves your academic profile details locally
                for offline personalisation — your password is NEVER saved in localStorage or
                IndexedDB.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reg-name">Full Name</Label>
                <Input id="reg-name" required value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Your full name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-email">Email Address</Label>
                <Input id="reg-email" type="email" required value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@college.edu" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-pass">Password (min 8 chars)</Label>
                <PasswordInput id="reg-pass" required value={form.password} onChange={(e) => update("password", e.target.value)} placeholder="Create a strong password" label="Registration password" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-confirm">Confirm Password</Label>
                <PasswordInput id="reg-confirm" required value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} placeholder="Re-enter password" label="Confirm password" />
              </div>
            </div>

            <div className="border-t border-border pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="reg-uni">University</Label>
                <Input id="reg-uni" required value={form.universityName} onChange={(e) => update("universityName", e.target.value)} placeholder="e.g., JNTU Hyderabad" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-college">College</Label>
                <Input id="reg-college" required value={form.collegeName} onChange={(e) => update("collegeName", e.target.value)} placeholder="Your college name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-degree">Degree</Label>
                <Input id="reg-degree" required value={form.degreeName} onChange={(e) => update("degreeName", e.target.value)} placeholder="B.Tech, B.Sc, M.Tech..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-branch">Branch / Department</Label>
                <Input id="reg-branch" required value={form.branchName} onChange={(e) => update("branchName", e.target.value)} placeholder="CSE, ECE, Mechanical..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-year">Admission Year</Label>
                <Input id="reg-year" type="number" min={2010} max={2035} required value={form.admissionYear} onChange={(e) => update("admissionYear", Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-reg">Academic Regulation</Label>
                <Input id="reg-reg" required value={form.regulationCode} onChange={(e) => update("regulationCode", e.target.value)} placeholder="R22, R23, CBCS..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-sem">Current Semester</Label>
                <Input id="reg-sem" type="number" min={1} max={12} required value={form.currentSemester} onChange={(e) => update("currentSemester", Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reg-total-sem">Total Semesters in Programme</Label>
                <Input id="reg-total-sem" type="number" min={2} max={12} required value={form.totalSemesters} onChange={(e) => update("totalSemesters", Number(e.target.value))} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="reg-id">Student ID / Roll Number (Optional)</Label>
                <Input id="reg-id" value={form.studentIdNumber} onChange={(e) => update("studentIdNumber", e.target.value)} placeholder="Optional institutional ID" />
              </div>
            </div>

            <Button type="submit" variant="ivory" className="w-full h-12" disabled={loading}>
              {loading ? "Creating account..." : "Create My Semester Wallet"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/auth/login" className="text-champagne hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
