import { Package, ArrowDownUp, ShoppingCart, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

const activities = [
  { icon: ShoppingCart, text: "New order #1284 received", time: "2 min ago", type: "order" as const },
  { icon: Package, text: "Silver Ring synced to WooCommerce", time: "15 min ago", type: "sync" as const },
  { icon: ArrowDownUp, text: "Inventory adjusted: Gold Necklace -3", time: "1 hour ago", type: "inventory" as const },
  { icon: AlertTriangle, text: "Low stock alert: Bronze Bracelet (2 left)", time: "2 hours ago", type: "alert" as const },
  { icon: Package, text: "New product created: Diamond Earrings", time: "3 hours ago", type: "sync" as const },
];

const typeColors: Record<string, string> = {
  order: "bg-success/10 text-success",
  sync: "bg-primary/10 text-primary",
  inventory: "bg-info/10 text-info",
  alert: "bg-warning/10 text-warning",
};

export default function RecentActivity() {
  return (
    <div className="stat-card">
      <h3 className="text-sm font-semibold text-card-foreground mb-1">Recent Activity</h3>
      <p className="text-xs text-muted-foreground mb-4">Latest updates across channels</p>
      <div className="space-y-4">
        {activities.map((activity, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08 }}
            className="flex items-start gap-3"
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${typeColors[activity.type]}`}>
              <activity.icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-card-foreground">{activity.text}</p>
              <p className="text-xs text-muted-foreground">{activity.time}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
