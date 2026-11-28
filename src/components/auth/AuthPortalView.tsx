"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { AlertBanner, StatusBadge } from "@/components/ui";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faUserPlus,
  faRightToBracket,
} from "@fortawesome/free-solid-svg-icons";

interface AuthInputFieldProps {
  label: string;
  type?: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
}

function AuthInputField({
  label,
  type = "text",
  placeholder,
  value,
  onChange,
}: AuthInputFieldProps) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#202124] mb-1">{label}</label>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-[#dadce0] text-xs focus:outline-none focus:ring-2 focus:ring-[#1a73e8] focus:border-transparent"
      />
    </div>
  );
}

export function AuthPortalView() {
  const router = useRouter();
  const { allPersonas, switchPersona, login, signup } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleManualSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Please enter your Kestrel corporate email address.");
      return;
    }
    if (login(email.trim())) {
      router.push("/");
    } else {
      setError("Email not recognized. Choose a pre-seeded persona below or create an account.");
    }
  };

  const handleManualSignUp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError("Please fill in both full name and corporate email.");
      return;
    }
    if (signup(name.trim(), email.trim())) {
      router.push("/");
    } else {
      setError("Failed to register. Please check your inputs.");
    }
  };

  const handleQuickPersona = (personaId: string) => {
    switchPersona(personaId);
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-[#f0f4f9] flex flex-col justify-center items-center p-4">
      <div className="flex items-center space-x-2.5 mb-6">
        <div className="w-9 h-9 rounded-xl bg-[#1a73e8] text-white flex items-center justify-center font-bold text-lg shadow-sm">
          K
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#202124] tracking-tight">Kestrel Provisions</h1>
          <p className="text-xs text-[#5f6368]">Supply Chain Control Tower · Workspace Portal</p>
        </div>
      </div>

      <div className="w-full max-w-md bg-white rounded-3xl border border-[#dadce0] shadow-sm p-8 space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-[#202124] tracking-tight">
            {mode === "signin" ? "Sign in to Control Tower" : "Create your Kestrel account"}
          </h2>
          <p className="text-xs text-[#5f6368] mt-1">
            Access real-time service metrics, cold chain telematics & financial leakage
          </p>

          <div className="flex border-b border-[#dadce0] mt-4">
            {(["signin", "signup"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError(null);
                }}
                className={`py-2 px-4 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  mode === tab
                    ? "border-[#1a73e8] text-[#1a73e8]"
                    : "border-transparent text-[#5f6368] hover:text-[#202124]"
                }`}
              >
                {tab === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>
        </div>

        {error && <AlertBanner tone="critical">{error}</AlertBanner>}

        {mode === "signin" ? (
          <form onSubmit={handleManualSignIn} className="space-y-4">
            <AuthInputField
              label="Corporate Email"
              type="email"
              placeholder="name@kestrelprovisions.com"
              value={email}
              onChange={setEmail}
            />
            <AuthInputField
              label="Password (Optional for Demo)"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={setPassword}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-colors cursor-pointer shadow-xs"
            >
              <FontAwesomeIcon icon={faRightToBracket} className="w-3.5 h-3.5" />
              <span>Continue to Tower</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleManualSignUp} className="space-y-4">
            <AuthInputField
              label="Full Name"
              placeholder="e.g. Ramesh Patel"
              value={name}
              onChange={setName}
            />
            <AuthInputField
              label="Corporate Email"
              type="email"
              placeholder="ramesh.patel@kestrelprovisions.com"
              value={email}
              onChange={setEmail}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-colors cursor-pointer shadow-xs"
            >
              <FontAwesomeIcon icon={faUserPlus} className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#e8eaed] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              1-Click Evaluator Sign-In
            </span>
            <StatusBadge label="Zero Friction" tone="info" />
          </div>

          <div className="space-y-1.5">
            {allPersonas.slice(0, 5).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleQuickPersona(p.id)}
                className="w-full flex items-center justify-between p-2 rounded-xl border border-[#e8eaed] hover:border-[#1a73e8] hover:bg-[#f8fafd] transition-all text-left cursor-pointer group"
              >
                <div className="flex items-center space-x-2.5">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-medium shadow-xs shrink-0"
                    style={{ backgroundColor: p.avatarBgColor }}
                  >
                    {p.avatarInitials}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#202124] group-hover:text-[#1a73e8] transition-colors">
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#5f6368]">{p.title}</div>
                  </div>
                </div>
                <div className="flex items-center space-x-1.5 text-xs text-[#5f6368] group-hover:text-[#1a73e8]">
                  <span className="text-[10px] font-medium uppercase tracking-wider">
                    {p.role === "SUPER_ADMIN"
                      ? "Admin"
                      : p.assignedRegion
                      ? p.assignedRegion
                      : "Commercial"}
                  </span>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="w-3 h-3 group-hover:translate-x-0.5 transition-transform"
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 text-center text-xs text-[#5f6368]">
        <span>Kestrel Provisions Private Limited · Supply Chain Intelligence</span>
      </div>
    </div>
  );
}
