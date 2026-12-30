import type { AppId } from "@/bridge/workspace";
import { APP_LIST } from "./appList";

export function AppIcon({ app }: { app: AppId }) {
  const Icon = APP_LIST.find((one) => one.id === app)!.icon;
  return <Icon className="app-icon" data-app={app} strokeWidth={1.7} aria-hidden />;
}
