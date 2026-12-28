"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) {
      toast.error("Supabase is not configured. Add credentials to .env.local to send password recovery emails.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setSent(true);
      toast.success("Password recovery link sent to your email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen leather-surface flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8">
        <SemesterWalletLogo size="md" showSubtitle stacked />
      </Link>
      <Card className="w-full max-w-md border-ivory-200/20 shadow-leather">
        <CardHeader className="text-center">
          <CardTitle className="font-display text-3xl uppercase tracking-wider">
            Recover Password
          </CardTitle>
          <CardDescription>
            We will send a secure one-time recovery link to your registered email address.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="text-center space-y-4 py-4">
              <MailCheck className="mx-auto h-10 w-10 text-champagne" />
              <p className="text-sm text-foreground">
                Check <strong>{email}</strong> for your password reset link.
              </p>
              <Link href="/auth/login">
                <Button variant="ivory" className="w-full">Back to Sign In</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgot-email">Registered Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                />
              </div>
              <Button type="submit" variant="ivory" className="w-full" disabled={loading}>
                {loading ? "Sending link..." : "Send Recovery Link"}
              </Button>
              <Link href="/auth/login" className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground pt-2">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
