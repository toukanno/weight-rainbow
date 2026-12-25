const notificationId = 90401;

export async function configureReminder(plugin, enabled, time, title, body, options = {}) {
  const slots = Array.from({length: 48}, (_, i) => ({id: notificationId + 1 + i}));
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
  const [hour, minute] = time.split(":").map(Number);
  if (options.skipRecorded) {
    const now = options.now || new Date();
    const notifications = [];
    for (const [index, slot] of slots.entries()) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index, hour, minute);
      if (at <= now || (index === 0 && options.recorded)) continue;
      notifications.push({...slot, title, body, schedule: {at}});
    }
    await plugin.schedule({notifications});
    await plugin.cancel({notifications: [{id:notificationId}, ...(notifications.length < slots.length ? [slots[0]] : [])]});
    return notifications.map(n => n.id);
  }
  // iOS replaces the pending request with the same identifier.
  await plugin.schedule({ notifications: [{
    id: notificationId, title, body, schedule: { on: { hour, minute }, repeats: true },
  }] });
  await plugin.cancel({notifications:slots});
  return [notificationId];
}

// Compare only this app's reminder IDs. The OS may also hold unrelated requests.
export async function verifyReminders(plugin, enabled, skipRecorded, expectedIds) {
  const {notifications} = await plugin.getPending();
  const ids = new Set(notifications.map(n => n.id).filter(id => id >= notificationId && id <= notificationId + 48));
  const correct = expectedIds
    ? ids.size === expectedIds.length && expectedIds.every(id => ids.has(id))
    : !enabled ? !ids.size : skipRecorded ? ids.size > 0 && !ids.has(notificationId)
      : ids.size === 1 && ids.has(notificationId);
  if (!correct) throw Error("pending");
}
