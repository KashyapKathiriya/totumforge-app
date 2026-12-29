"use client";
import type { ViewProps } from ".";
import ScheduleView from "./plan-view";

export default function GanttChart(props: ViewProps) {
  return <ScheduleView mode="rows" {...props} />;
}
