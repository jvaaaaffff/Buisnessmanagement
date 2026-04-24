import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out");
    navigate("/login");
  };

  return (
    <div className="max-w-2xl">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-description">Manage your account and channel connections</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <div className="stat-card space-y-4">
          <h2 className="text-sm font-semibold text-card-foreground">Profile</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Full Name</Label>
              <Input defaultValue={user?.name || ""} className="mt-1.5" readOnly />
            </div>
            <div>
              <Label>Email</Label>
              <Input defaultValue={user?.email || ""} className="mt-1.5" readOnly />
            </div>
            <div>
              <Label>Role</Label>
              <Input defaultValue={user?.role || ""} className="mt-1.5" readOnly />
            </div>
          </div>
        </div>

        <div className="stat-card space-y-4">
          <h2 className="text-sm font-semibold text-card-foreground">Channel Connections</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
              <div>
                <p className="text-sm font-medium text-card-foreground">WooCommerce</p>
                <p className="text-xs text-muted-foreground">Configure in backend .env</p>
              </div>
              <span className="badge-info">Backend managed</span>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
              <div>
                <p className="text-sm font-medium text-card-foreground">Etsy</p>
                <p className="text-xs text-muted-foreground">Configure in backend .env</p>
              </div>
              <span className="badge-info">Backend managed</span>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <h2 className="text-sm font-semibold text-card-foreground mb-4">Account</h2>
          <Button variant="destructive" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
