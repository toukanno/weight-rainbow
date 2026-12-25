const notificationId = 90401;

export function usesSlots(s) {
  return !!(
    s.retryTime ||
    s.snoozeAt ||
    Number.isFinite(s.fixedOffset) ||
    s.skipRecorded ||
    s.weekendTime ||
    s.pauseThrough ||
    s.reminderDays?.length < 7
  );
}

export function upcoming(time, options = {}, limit = 48) {
  const now = options.now || new Date(),
    result = [];
  const fixed = Number.isFinite(options.fixedOffset);
  const wall = fixed ? new Date(now.getTime() - options.fixedOffset * 60000) : now;
  const year = fixed ? wall.getUTCFullYear() : wall.getFullYear(),
    month = fixed ? wall.getUTCMonth() : wall.getMonth(),
    date = fixed ? wall.getUTCDate() : wall.getDate();
  for (let i = 0; i < limit; i++) {
    const day = new Date(Date.UTC(year, month, date + i));
    const weekday = day.getUTCDay(),
      iso = day.toISOString().slice(0, 10);
    if (options.pauseThrough && iso <= options.pauseThrough) continue;
    if (options.reminderDays && !options.reminderDays.includes(weekday)) continue;
    const recorded = i === 0 && options.recorded;
    if (recorded && options.skipRecorded) continue;
    const selected = ((weekday === 0 || weekday === 6) && options.weekendTime) || time;
    const times =
      options.retryTime && !recorded && options.retryTime > selected ? [selected, options.retryTime] : [selected];
    if (!i && options.snoozeAt && options.snoozeDay === iso) {
      const later = new Date(options.snoozeAt);
      if (later > now) result.push({ index: result.length, at: later });
      continue;
    }
    for (const value of times) {
      const [hour, minute] = value.split(":").map(Number);
      const at = fixed
        ? new Date(day.getTime() + (hour * 60 + minute + options.fixedOffset) * 60000)
        : new Date(year, month, date + i, hour, minute);
      if (at > now) result.push({ index: options.retryTime ? result.length : i, at });
      if (result.length >= limit) return result;
    }
  }
  return result;
}

export async function configureReminder(plugin, enabled, time, title, body, options = {}) {
  const slots = Array.from({ length: 48 }, (_, i) => ({ id: notificationId + 1 + i }));
  if (!enabled) {
    await plugin.cancel({ notifications: [{ id: notificationId }, ...slots] });
    return [];
  }
  let permission = await plugin.checkPermissions();
  if (options.background && permission.display !== "granted") return;
  if (permission.display === "prompt" || permission.display === "prompt-with-rationale") {
    permission = await plugin.requestPermissions();
  }
  if (permission.display !== "granted") throw new Error("denied");
  const sound = options.soundOn ? { sound: "default" } : {};
  const [hour, minute] = time.split(":").map(Number);
  if (usesSlots(options)) {
    const notifications = upcoming(time, options).map(({ index, at }) => ({
      ...slots[index],
      ...sound,
      title,
      body,
      schedule: { at },
    }));
    if (notifications.length) await plugin.schedule({ notifications });
    const keep = new Set(notifications.map((n) => n.id));
    await plugin.cancel({ notifications: [{ id: notificationId }, ...slots.filter((s) => !keep.has(s.id))] });
    return [...keep];
  }
  // iOS replaces the pending request with the same identifier.
  await plugin.schedule({
    notifications: [
      {
        id: notificationId,
        ...sound,
        title,
        body,
        schedule: { on: { hour, minute }, repeats: true },
      },
    ],
  });
  await plugin.cancel({ notifications: slots });
  return [notificationId];
}

// Compare only this app's reminder IDs. The OS may also hold unrelated requests.
export async function verifyReminders(plugin, enabled, skipRecorded, expectedIds) {
  const { notifications } = await plugin.getPending();
  const ids = new Set(
    notifications.map((n) => n.id).filter((id) => id >= notificationId && id <= notificationId + 48)
  );
  const correct = expectedIds
    ? ids.size === expectedIds.length && expectedIds.every((id) => ids.has(id))
    : !enabled
    ? !ids.size
    : skipRecorded
    ? !ids.has(notificationId)
    : ids.size === 1 && ids.has(notificationId);
  if (!correct) throw Error("pending");
}
