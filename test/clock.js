import { vi } from "vitest";
// Exercise local calendar calculations at noon in each CI time zone.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 11, 26, 12, 0));
