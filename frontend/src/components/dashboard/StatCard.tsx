import { LucideIcon } from "lucide-react";
import { motion } from "framer-motion";

interface StatCardProps {
  title: string;
  value: string;
  change: string;
  changeType: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  index: number;
}

export default function StatCard({ title, value, change, changeType, icon: Icon, index }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4 }}
      className="stat-card group"
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/15 transition-colors">
          <Icon className="w-5 h-5 text-primary" />
        </div>
      </div>
      <div className="text-3xl font-bold tracking-tight text-card-foreground">{value}</div>
      <p className="text-xs mt-2">
        <span className={changeType === "positive" ? "badge-success" : changeType === "negative" ? "badge-destructive" : "badge-info"}>
          {change}
        </span>
        <span className="text-muted-foreground ml-2">vs last month</span>
      </p>
    </motion.div>
  );
}
