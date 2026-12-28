"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SemesterWalletLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      toast.error("Supabase is not configured. Configure credentials in .env.local first.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Password updated successfully.");
      router.push("/dashboard");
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
            Reset Password
          </CardTitle>
          <CardDescription>
            Choose a strong new password. Use the eye icon inside each field to verify spelling.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleReset} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cur-pass">Current Password (if logged in)</Label>
              <PasswordInput
                id="cur-pass"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Optional during recovery link flow"
                label="Current password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-pass">New Password</Label>
              <PasswordInput
                id="new-pass"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                label="New password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new-pass">Confirm New Password</Label>
              <PasswordInput
                id="confirm-new-pass"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                label="Confirm new password"
              />
            </div>
            <Button type="submit" variant="ivory" className="w-full" disabled={loading}>
              {loading ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
