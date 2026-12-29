"use client";
import type { ViewProps } from ".";
import ScheduleView from "./plan-view";

export default function Roadmap(props: ViewProps) {
  return <ScheduleView mode="lanes" {...props} />;
}
