"use client";

import { useState, useEffect } from "react";
import {
  Settings,
  User,
  Bell,
  Monitor,
  Database,
  Check,
  RefreshCw,
  Trash2,
  Sparkles,
  X,
  Volume2,
} from "lucide-react";
import { UserSettings } from "@/lib/types";
import { updateUserSettingsAction, resetDatabaseAction } from "@/app/actions/settings-actions";
import { seedDemoDataAction } from "@/app/actions/media-actions";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";

interface SettingsDialogProps {
  initialSettings: UserSettings;
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsDialog({ initialSettings, isOpen, onClose }: SettingsDialogProps) {
  const [activeTab, setActiveTab] = useState<"profile" | "notifications" | "display" | "data">("profile");
  const [settings, setSettings] = useState<UserSettings>(initialSettings);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    setSettings(initialSettings);
  }, [initialSettings]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSaving(true);
    const res = await updateUserSettingsAction(settings);
    setIsSaving(false);
    if (res.success) {
      setSavedMsg("Settings updated successfully!");
      setTimeout(() => setSavedMsg(""), 3000);
    }
  };

  const handleSeedDemo = async () => {
    setStatusMsg("Seeding demo media library...");
    const res = await seedDemoDataAction();
    setStatusMsg(res.message || "Done!");
    setTimeout(() => setStatusMsg(""), 3000);
  };

  const handleResetClick = () => {
    setShowResetConfirm(true);
  };

  const handleConfirmReset = async () => {
    setStatusMsg("Resetting database...");
    await resetDatabaseAction();
    setStatusMsg("Database reset complete!");
    setTimeout(() => setStatusMsg(""), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-card border border-border/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-border/40 flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg leading-none">BingePulse Settings</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Configure your profile, notifications, and watch preferences</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Layout with Sidebar Navigation */}
        <div className="flex flex-1 min-h-[380px] overflow-hidden">
          {/* Tabs Sidebar */}
          <div className="w-48 border-r border-border/40 bg-muted/10 p-3 space-y-1">
            <button
              onClick={() => setActiveTab("profile")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === "profile"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-card-hover"
              }`}
            >
              <User className="w-4 h-4" /> User Profile
            </button>
            <button
              onClick={() => setActiveTab("notifications")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === "notifications"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-card-hover"
              }`}
            >
              <Bell className="w-4 h-4" /> Notifications
            </button>
            <button
              onClick={() => setActiveTab("display")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === "display"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-card-hover"
              }`}
            >
              <Monitor className="w-4 h-4" /> Display
            </button>
            <button
              onClick={() => setActiveTab("data")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeTab === "data"
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-card-hover"
              }`}
            >
              <Database className="w-4 h-4" /> Data Management
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
            {savedMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-medium flex items-center gap-2">
                <Check className="w-4 h-4" /> {savedMsg}
              </div>
            )}

            {statusMsg && (
              <div className="mb-4 p-3 rounded-xl bg-primary/15 text-primary border border-primary/30 text-xs font-medium flex items-center gap-2">
                <Sparkles className="w-4 h-4 animate-spin" /> {statusMsg}
              </div>
            )}

            {/* TAB 1: PROFILE */}
            {activeTab === "profile" && (
              <div className="space-y-5">
                <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/20 border border-border/40">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-primary to-violet-400 flex items-center justify-center text-white text-xl font-bold font-heading shadow-md">
                    {settings.user_name ? settings.user_name.charAt(0).toUpperCase() : "Y"}
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-sm">{settings.user_name}</h3>
                    <p className="text-xs text-muted-foreground">{settings.email}</p>
                    <span className="inline-block mt-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary/20 text-primary">
                      PRO Tracker Account
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={settings.user_name}
                      onChange={(e) => setSettings({ ...settings, user_name: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-card border border-border/60 rounded-xl focus:border-primary outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground mb-1">
                      Notification Email Address
                    </label>
                    <input
                      type="email"
                      value={settings.email}
                      onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-card border border-border/60 rounded-xl focus:border-primary outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: NOTIFICATIONS */}
            {activeTab === "notifications" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/40 hover:border-primary/40 transition-colors">
                  <div>
                    <span className="block text-xs font-semibold">Email Alerts</span>
                    <span className="text-[11px] text-muted-foreground">Receive upcoming episode digests via email</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.notify_email}
                    onChange={(e) => setSettings({ ...settings, notify_email: e.target.checked })}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/40 hover:border-primary/40 transition-colors">
                  <div>
                    <span className="block text-xs font-semibold">Browser Push Notifications</span>
                    <span className="text-[11px] text-muted-foreground">Desktop popups when new episodes air</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.notify_browser}
                    onChange={(e) => setSettings({ ...settings, notify_browser: e.target.checked })}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/40 hover:border-primary/40 transition-colors">
                  <div>
                    <span className="block text-xs font-semibold">Release Day Reminders</span>
                    <span className="text-[11px] text-muted-foreground">Alert exactly on release day morning</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.notify_on_release_day}
                    onChange={(e) => setSettings({ ...settings, notify_on_release_day: e.target.checked })}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Advance Warning Lead Time
                  </label>
                  <select
                    value={settings.notify_days_before}
                    onChange={(e) => setSettings({ ...settings, notify_days_before: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm bg-card border border-border/60 rounded-xl focus:border-primary outline-none"
                  >
                    <option value={1}>1 Day Before Airing</option>
                    <option value={2}>2 Days Before Airing</option>
                    <option value={3}>3 Days Before Airing</option>
                    <option value={7}>1 Week Before Airing</option>
                  </select>
                </div>
              </div>
            )}

            {/* TAB 3: DISPLAY SETTINGS */}
            {activeTab === "display" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">
                    Default Library Layout Style
                  </label>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    <button
                      onClick={() => setSettings({ ...settings, default_view: "grid" })}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        settings.default_view === "grid"
                          ? "border-primary bg-primary/10 text-foreground shadow-md shadow-primary/10"
                          : "border-border/60 bg-card text-muted-foreground hover:bg-card-hover"
                      }`}
                    >
                      <span className="block font-heading font-semibold text-xs">Grid Cards</span>
                      <span className="text-[10px] text-muted-foreground">Full poster art and backdrop previews</span>
                    </button>
                    <button
                      onClick={() => setSettings({ ...settings, default_view: "compact" })}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        settings.default_view === "compact"
                          ? "border-primary bg-primary/10 text-foreground shadow-md shadow-primary/10"
                          : "border-border/60 bg-card text-muted-foreground hover:bg-card-hover"
                      }`}
                    >
                      <span className="block font-heading font-semibold text-xs">Compact Rows</span>
                      <span className="text-[10px] text-muted-foreground">Dense text rows for high density viewing</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: DATA MANAGEMENT */}
            {activeTab === "data" && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 space-y-2">
                  <h4 className="font-heading font-semibold text-xs text-primary flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Seed Demo Library
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Populate your SQLite database with curated real-world shows like Severance, Dune Part Two, Stranger Things 5, and House of the Dragon.
                  </p>
                  <button
                    onClick={handleSeedDemo}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Seed Curated Media
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 space-y-2">
                  <h4 className="font-heading font-semibold text-xs text-destructive flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4" /> Reset Watch History
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Wipe all tracked media items, episode history, and watch progress from SQLite.
                  </p>
                  <button
                    onClick={handleResetClick}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear All Data
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-border/40 bg-muted/20 flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">SQLite DB: lib/bingepulse.db</span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-border/60 hover:bg-card-hover transition-colors"
            >
              Close
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-md shadow-primary/20"
            >
              {isSaving ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </div>
      </div>
      <ConfirmDialog
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={handleConfirmReset}
        title="Reset BingePulse Database"
        message="Are you sure you want to reset all watch history and tracked media? This will completely wipe your SQLite database. This cannot be undone."
      />
    </div>
  );
}
