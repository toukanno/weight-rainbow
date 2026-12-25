const notificationId = 90401;

export async function configureReminder(plugin, enabled, time, title, body) {
  if (!enabled) {
    await plugin.cancel({ notifications: [{ id: notificationId }] });
    return;
  }
  let permission = await plugin.checkPermissions();
  if (permission.display === "prompt" || permission.display === "prompt-with-rationale") {
    permission = await plugin.requestPermissions();
  }
  if (permission.display !== "granted") throw new Error("denied");
  const [hour, minute] = time.split(":").map(Number);
  // iOS replaces the pending request with the same identifier.
  await plugin.schedule({ notifications: [{
    id: notificationId, title, body, schedule: { on: { hour, minute }, repeats: true },
  }] });
}
