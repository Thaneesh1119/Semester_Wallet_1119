"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient, getPersistenceMode, setPersistenceMode } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "@/components/providers/AppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refreshAll } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() =>
    typeof window !== "undefined" ? getPersistenceMode() === "persistent" : true
  );
  const [sharedDevice, setSharedDevice] = useState(false);
  const [loading, setLoading] = useState(false);
  const configured = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Please enter both your email address and password.");
      return;
    }

    const mode = sharedDevice || !rememberMe ? "session" : "persistent";
    setPersistenceMode(mode);

    const supabase = createClient();
    if (!supabase) {
      toast.error(
        "Cloud authentication requires Supabase credentials in .env.local. You can still use offline academic tools from the Dashboard."
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      await refreshAll();
      toast.success("Welcome back to Semester Wallet!");
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const mode = sharedDevice || !rememberMe ? "session" : "persistent";
    setPersistenceMode(mode);
    const supabase = createClient();
    if (!supabase) {
      toast.error("Configure Supabase credentials and Google OAuth provider to enable Google Sign-In.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard` },
    });
    if (error) toast.error(error.message);
  };

  return (
    <div className="min-h-screen leather-surface flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <SemesterWalletLogo size="lg" showSubtitle stacked />
      </Link>

      <Card className="w-full max-w-md border-ivory-200/20 shadow-leather">
        <CardHeader className="text-center">
          <CardTitle className="font-display text-3xl uppercase tracking-wider">
            Sign In
          </CardTitle>
          <CardDescription>
            Access your semesters, Academic Inheritance archives, and synced vault.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!configured && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex gap-2.5 leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
              <div>
                <strong>Supabase not configured yet.</strong> Add{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                <code className="font-mono">.env.local</code> for live cloud auth. Raw passwords
                are never stored locally.
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="ivory"
            className="w-full h-11"
            onClick={handleGoogleSignIn}
          >
            Continue with Google
          </Button>

          <div className="relative text-center text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            <span className="bg-card px-3 relative z-10">or email</span>
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-email">Email Address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-champagne hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                label="Login password"
              />
            </div>

            {/* Persistent Login Controls */}
            <div className="rounded-xl border border-border bg-background/40 p-3 space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe && !sharedDevice}
                  disabled={sharedDevice}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mt-0.5 accent-[#790B13]"
                />
                <span>
                  <span className="font-medium text-foreground">Remember Me on this device</span>
                  <span className="block text-muted-foreground">
                    Stay signed in securely after closing the browser or restarting (uses renewable
                    encrypted session tokens — never stores passwords).
                  </span>
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1 border-t border-border/60">
                <input
                  type="checkbox"
                  checked={sharedDevice}
                  onChange={(e) => {
                    setSharedDevice(e.target.checked);
                    if (e.target.checked) setRememberMe(false);
                  }}
                  className="accent-[#A61020]"
                />
                <span className="text-muted-foreground">
                  This is a shared / lab computer (disable persistent login)
                </span>
              </label>
            </div>

            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? "Signing in..." : "Sign In Securely"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
            <span>Protected sessions • Refresh-token rotation</span>
          </div>

          <div className="text-center text-xs text-muted-foreground space-y-2 pt-2 border-t border-border">
            <p>
              New to Semester Wallet?{" "}
              <Link href="/auth/register" className="text-champagne font-medium hover:underline">
                Create your account
              </Link>
            </p>
            <p>
              <Link href="/dashboard" className="hover:text-foreground underline underline-offset-4">
                Continue straight to offline academic tools →
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
